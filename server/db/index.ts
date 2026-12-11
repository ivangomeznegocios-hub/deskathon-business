/**
 * Base de datos · una sola puerta para Postgres.
 *
 *   Con DATABASE_URL (o POSTGRES_URL): Postgres de verdad (Neon en producción).
 *   Sin ella: PGlite, un Postgres que vive dentro del proceso (en memoria, o en disco con DATOS_LOCALES).
 *
 * Reglas para que el mismo SQL corra en los dos:
 *   - JSON: manda siempre texto y conviértelo en la consulta →  $1::text::jsonb  (usa `j(valor)`).
 *   - Fechas: texto ISO o milisegundos en DOUBLE PRECISION. Nada de BIGINT ni TIMESTAMP.
 *   - Dentro de `tx`, usa SOLO la conexión que recibes.
 *
 * Dueño: coordinador.
 */
import { attachDatabasePool, waitUntil } from '@vercel/functions';
import { ESQUEMA } from './esquema';

export interface Conexion {
  consultar<T = Record<string, any>>(sql: string, parametros?: unknown[]): Promise<T[]>;
}

export interface BaseDatos extends Conexion {
  tipo: 'postgres' | 'local';
  /** Transacción: todo o nada. Usa solo la conexión que te llega. */
  tx<T>(hacer: (c: Conexion) => Promise<T>): Promise<T>;
}

/** JSON listo para un parámetro `$n::text::jsonb`. */
export function j(valor: unknown): string {
  return JSON.stringify(valor ?? null);
}

let abierta: Promise<BaseDatos> | null = null;

export function db(): Promise<BaseDatos> {
  if (!abierta) {
    abierta = abrir().catch((e) => {
      abierta = null;
      throw e;
    });
  }
  return abierta;
}

export function urlDeDatos(): string | null {
  // Solo vale una dirección de Postgres: si ahí quedó pegada otra cosa por error, se ignora.
  const url = [process.env.DATABASE_URL, process.env.POSTGRES_URL].find((u) => !!u && /^postgres(ql)?:\/\//i.test(u.trim()));
  return url ? url.trim() : null;
}

async function abrir(): Promise<BaseDatos> {
  const url = urlDeDatos();
  if (!url && process.env.VERCEL) throw new Error('Falta DATABASE_URL: conecta la base de datos (Neon) al proyecto en Vercel.');
  return url ? abrirPostgres(url) : abrirLocal();
}

async function abrirPostgres(url: string): Promise<BaseDatos> {
  const pg = await import('pg');
  const Pool = (pg as any).Pool ?? (pg as any).default.Pool;
  const pool = new Pool({
    connectionString: url,
    max: Number(process.env.PG_MAX ?? 4),
    idleTimeoutMillis: 8_000,
    connectionTimeoutMillis: 12_000,
  });
  // Un cliente inactivo que se cae no debe tumbar el proceso.
  pool.on('error', () => {});
  // En Vercel la instancia se congela entre invocaciones: así suelta sus conexiones inactivas antes de
  // congelarse (y no quedan colgadas ni rotas al despertar). Fuera de Vercel no hace nada. Carril P.
  try {
    attachDatabasePool(pool);
  } catch (e) {
    console.error('[db] no se pudo atar el grupo de conexiones a la invocación', e);
  }

  const base: BaseDatos = {
    tipo: 'postgres',
    async consultar(sql, parametros = []) {
      const r = await pool.query(sql, parametros as any[]);
      return r.rows;
    },
    tx<T>(hacer: (c: Conexion) => Promise<T>): Promise<T> {
      const corrida = (async (): Promise<T> => {
        const cliente = await pool.connect();
        // Mientras la transacción tiene la conexión, `pg` no escucha si esta se cae: un corte de la base a media
        // transacción tumbaba el proceso entero (evento 'error' sin escucha). Carril P.
        let caida: Error | undefined;
        const alCaer = (e: Error) => {
          caida = e;
        };
        cliente.on('error', alCaer);
        try {
          // Si la instancia se congela a media transacción (Vercel), la base suelta el renglón del negocio a los
          // 30 s en vez de dejarlo tomado hasta que despierte. SET LOCAL sirve con el pooler de Neon. Carril P.
          await cliente.query("BEGIN; SET LOCAL idle_in_transaction_session_timeout = '30s'");
          const resultado = await hacer({
            async consultar(sql, parametros = []) {
              const r = await cliente.query(sql, parametros as any[]);
              return r.rows;
            },
          });
          await cliente.query('COMMIT');
          return resultado;
        } catch (e) {
          await cliente.query('ROLLBACK').catch(() => {});
          throw e;
        } finally {
          cliente.removeListener('error', alCaer);
          cliente.release(caida);
        }
      })();
      // Una transacción lanzada sin esperar (p. ej. la actividad de una hormiguita) no debe quedar a medias si la
      // respuesta sale antes: la invocación sigue viva hasta que termine. Fuera de Vercel no hace nada. Carril P.
      try {
        waitUntil(corrida.catch(() => undefined));
      } catch {
        /* sin contexto de Vercel */
      }
      return corrida;
    },
  };
  await aplicarEsquema(base);
  return base;
}

async function abrirLocal(): Promise<BaseDatos> {
  const { PGlite } = await import('@electric-sql/pglite');
  const carpeta = process.env.DATOS_LOCALES;
  const lite = carpeta ? new PGlite(carpeta) : new PGlite();
  await lite.exec(ESQUEMA);
  return {
    tipo: 'local',
    async consultar(sql, parametros = []) {
      const r = await lite.query(sql, parametros as any[]);
      return r.rows as any[];
    },
    tx(hacer) {
      return lite.transaction(async (t) =>
        hacer({
          async consultar(sql, parametros = []) {
            const r = await t.query(sql, parametros as any[]);
            return r.rows as any[];
          },
        }),
      ) as Promise<any>;
    },
  };
}

/**
 * Cada arranque en frío de Vercel pasa por aquí. Primero se revisa con UNA consulta si ya está todo (tablas,
 * índices y columnas agregadas) y solo si falta algo se aplica. Repetirlo siempre costaba 16 viajes a la base y
 * candados: un CREATE INDEX, aunque ya exista, toma un candado SHARE sobre su tabla que choca con las escrituras.
 * Y en una base vacía (el primer despliegue), varias invocaciones creando las mismas tablas a la vez tronaban con
 * "duplicate key value violates unique constraint pg_type_typname_nsp_index": por eso se aplica dentro de una
 * transacción con candado consultivo (sirve también con el pooler de Neon). Carril P.
 * Las sentencias van una por una: el modo "pooler" de Neon no acepta varias en un solo envío con parámetros.
 */
async function aplicarEsquema(base: BaseDatos): Promise<void> {
  const sentencias = ESQUEMA.split(';')
    .map((s) => s.trim())
    .filter(Boolean);
  const relaciones = [...ESQUEMA.matchAll(/CREATE\s+(?:UNIQUE\s+)?(?:TABLE|INDEX)\s+IF\s+NOT\s+EXISTS\s+(\w+)/gi)].map((m) => m[1].toLowerCase());
  const columnas = [...ESQUEMA.matchAll(/ALTER\s+TABLE\s+(\w+)\s+ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\s+(\w+)/gi)].map((m) => `${m[1]}.${m[2]}`.toLowerCase());
  // Si aparece otra clase de sentencia, no hay forma barata de saber si ya está: se aplica siempre (con candado).
  const todasReconocidas = sentencias.every((s) => /^(CREATE\s+(UNIQUE\s+)?(TABLE|INDEX)\s+IF\s+NOT\s+EXISTS|ALTER\s+TABLE\s+\w+\s+ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS)\s/i.test(s));
  if (todasReconocidas) {
    const [hay] = await base.consultar<{ r: number; c: number }>(
      `SELECT (SELECT count(*)::int FROM pg_class k JOIN pg_namespace e ON e.oid = k.relnamespace WHERE e.nspname = current_schema() AND k.relname = ANY($1::text[])) AS r,
              (SELECT count(*)::int FROM information_schema.columns WHERE table_schema = current_schema() AND (table_name || '.' || column_name) = ANY($2::text[])) AS c`,
      [relaciones, columnas],
    );
    if (Number(hay?.r) >= relaciones.length && Number(hay?.c) >= columnas.length) return;
  }
  await base.tx(async (c) => {
    await c.consultar('SELECT pg_advisory_xact_lock(4415161)');
    for (const s of sentencias) await c.consultar(s);
  });
}
