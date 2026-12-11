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

  const base: BaseDatos = {
    tipo: 'postgres',
    async consultar(sql, parametros = []) {
      const r = await pool.query(sql, parametros as any[]);
      return r.rows;
    },
    async tx(hacer) {
      const cliente = await pool.connect();
      try {
        await cliente.query('BEGIN');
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
        cliente.release();
      }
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

/** Las sentencias van una por una: el modo "pooler" de Neon no acepta varias en un solo envío con parámetros. */
async function aplicarEsquema(base: BaseDatos): Promise<void> {
  const sentencias = ESQUEMA.split(';')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const s of sentencias) await base.consultar(s);
}
