/**
 * TRABAJOS · la fila de tareas largas (plática, revisión, construcción, resumen).
 *
 * Cada trabajo corre fuera de la petición del dueño, para que siga aunque cierre el navegador:
 *   - En tu máquina: dentro del mismo proceso.
 *   - En Vercel: cada trabajo es su propia invocación (POST /api/interno/trabajos/correr), con ~270 s.
 *     Quien la recibe no contesta hasta terminar el trabajo; quien la manda no espera la respuesta.
 *     (TRABAJOS_MODO=fondo cambia a correr el trabajo en la misma invocación, después de contestar.)
 *
 * Reglas de la fila, por negocio:
 *   - Nunca corren a la vez dos trabajos del mismo "carril" (misma hormiga y mismo objetivo).
 *   - La plática no espera: tiene su propia vía. Lo pesado respeta MAX_TRABAJOS_PARALELOS (3).
 *   - Si una invocación muere, el vigilante lo nota y reintenta (máximo 2 intentos).
 *
 * Dueño: coordinador.
 */
import { createHash } from 'node:crypto';
import { waitUntil } from '@vercel/functions';
import type { ClaveHormiga } from '../../shared/contrato';
import { db, j, urlDeDatos } from '../db';
import { obtenerIA } from '../ia';
import type { IA, UsoIA } from '../ia/tipos';
import { nuevoId } from '../nucleo';
import type { EntornoTrabajo, ManejadorTrabajo, TipoTrabajo, Trabajo } from '../tipos';

const EN_VERCEL = !!process.env.VERCEL;
const EN_FONDO = process.env.TRABAJOS_MODO === 'fondo';
const MAX_PESADOS = Math.max(1, Number(process.env.MAX_TRABAJOS_PARALELOS ?? 3));
/**
 * Revisiones a la vez. Con lector de redes (Apify, capa gratuita) van de 2 en 2: así las ramas que siguen
 * reutilizan lo que ya leyeron las primeras y no se topan con el cupo. MAX_REVISIONES lo cambia.
 */
const MAX_REVISIONES = () => Math.max(1, Number(process.env.MAX_REVISIONES ?? (process.env.APIFY_TOKEN ? 2 : MAX_PESADOS)));
const CUPO = `AND (t.clase = 'platica' OR (SELECT count(*) FROM trabajo c WHERE c.negocio_id = t.negocio_id AND c.estado = 'corriendo' AND c.clase = 'pesado') < $2::int)
         AND (t.tipo <> 'revisar' OR (SELECT count(*) FROM trabajo c WHERE c.negocio_id = t.negocio_id AND c.estado = 'corriendo' AND c.tipo = 'revisar') < $3::int)`;
const SEGUNDOS_TRABAJO = Math.max(20, Number(process.env.SEGUNDOS_TRABAJO ?? 270));
const MUERTO_MS = (SEGUNDOS_TRABAJO + 60) * 1000;
export const MAX_INTENTOS = 2;

const esperar = (ms: number) => new Promise<void>((listo) => setTimeout(listo, ms));

/* ───────────── Quién corre cada tipo ───────────── */

const manejadores: Partial<Record<TipoTrabajo, ManejadorTrabajo>> = {};
const fallas: Partial<Record<TipoTrabajo, (trabajo: Trabajo, error: unknown) => Promise<void>>> = {};

export function registrarManejadores(m: Partial<Record<TipoTrabajo, ManejadorTrabajo>>): void {
  Object.assign(manejadores, m);
}

/** Qué hacer cuando un trabajo ya no tiene más intentos (dejar todo en un estado honesto y avisar suave). */
export function registrarFallas(f: Partial<Record<TipoTrabajo, (trabajo: Trabajo, error: unknown) => Promise<void>>>): void {
  Object.assign(fallas, f);
}

/* ───────────── Dirección propia y secreto interno ───────────── */

let origenVisto: string | null = null;

/** La app lo llama en cada petición: así el servidor sabe con qué dirección llamarse a sí mismo. */
export function fijarOrigen(origen: string): void {
  if (/^https?:\/\//.test(origen)) origenVisto = origen.replace(/\/$/, '');
}

export function origenPropio(): string {
  if (process.env.URL_PUBLICA) return process.env.URL_PUBLICA.replace(/\/$/, '');
  // En Vercel manda la dirección de producción (no la que diga una petición).
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (origenVisto) return origenVisto;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return `http://127.0.0.1:${process.env.PUERTO_API ?? 8787}`;
}

export function secretoInterno(): string {
  return process.env.SECRETO_INTERNO || createHash('sha256').update(`deskant:${urlDeDatos() ?? 'local'}`).digest('hex');
}

/** Deja que una promesa termine aunque la respuesta ya se haya enviado (en Vercel). */
export function mantenerVivo(promesa: Promise<unknown>): void {
  const segura = promesa.catch((e) => console.error('[trabajos] tarea de fondo falló', e));
  try {
    waitUntil(segura);
  } catch {
    /* fuera de Vercel no hace falta */
  }
}

/* ───────────── Encolar ───────────── */

export interface PeticionTrabajo {
  negocioId: string;
  tipo: TipoTrabajo;
  hormiga?: ClaveHormiga | null;
  objetivoId?: string | null;
  datos?: Record<string, unknown>;
}

function mezclarDatos(viejo: Record<string, unknown>, nuevo: Record<string, unknown>): Record<string, unknown> {
  const salida: Record<string, unknown> = { ...viejo, ...nuevo };
  // "Sin lista" significa "todas": si alguno de los dos no trae lista, gana "todas".
  if ('camaras' in viejo || 'camaras' in nuevo) {
    const a = viejo.camaras as string[] | undefined;
    const b = nuevo.camaras as string[] | undefined;
    if (a && b) salida.camaras = [...new Set([...a, ...b])];
    else delete salida.camaras;
  }
  if (Array.isArray(viejo.capturas) || Array.isArray(nuevo.capturas)) salida.capturas = [...new Set([...((viejo.capturas as string[]) ?? []), ...((nuevo.capturas as string[]) ?? [])])];
  if (typeof viejo.instruccion === 'string' && typeof nuevo.instruccion === 'string' && viejo.instruccion !== nuevo.instruccion) salida.instruccion = `${viejo.instruccion}\n${nuevo.instruccion}`;
  return salida;
}

/** Marca de tiempo que nunca se repite ni retrocede dentro del proceso: así la fila respeta el orden en que se encoló. */
let ultimaMarca = 0;
function marcaDeFila(): number {
  ultimaMarca = Math.max(Date.now(), ultimaMarca + 1);
  return ultimaMarca;
}

export async function encolar(p: PeticionTrabajo, o: { despachar?: boolean } = {}): Promise<void> {
  const carril = `${p.tipo}:${p.hormiga ?? ''}:${p.objetivoId ?? ''}`;
  const clase = p.tipo === 'gerenta' || p.tipo === 'platica' ? 'platica' : 'pesado';
  const datos = p.datos ?? {};
  const base = await db();
  await base.tx(async (c) => {
    // Candado del negocio (como en `tomar`): con Postgres de verdad, dos encolados a la vez no verían el
    // pendiente del otro y meterían dos trabajos del mismo carril (PGlite los formaba solo). Carril P.
    await c.consultar('SELECT id FROM negocio WHERE id = $1::text FOR UPDATE', [p.negocioId]);
    const esperando = await c.consultar("SELECT id, datos FROM trabajo WHERE negocio_id = $1::text AND carril = $2::text AND estado = 'pendiente' LIMIT 1 FOR UPDATE", [p.negocioId, carril]);
    if (esperando[0]) {
      await c.consultar('UPDATE trabajo SET datos = $2::text::jsonb WHERE id = $1::text', [esperando[0].id, j(mezclarDatos(esperando[0].datos ?? {}, datos))]);
      return;
    }
    await c.consultar(
      `INSERT INTO trabajo (id, negocio_id, tipo, hormiga, objetivo_id, carril, clase, datos, estado, intentos, creado)
       VALUES ($1::text, $2::text, $3::text, $4::text, $5::text, $6::text, $7::text, $8::text::jsonb, 'pendiente', 0, $9::float8)`,
      [nuevoId(14, 'tra-'), p.negocioId, p.tipo, p.hormiga ?? null, p.objetivoId ?? null, carril, clase, j(datos), marcaDeFila()],
    );
  });
  if (o.despachar !== false) await despachar(p.negocioId);
}

/* ───────────── Tomar y correr ───────────── */

function aTrabajo(f: Record<string, any>): Trabajo {
  return { id: f.id, negocioId: f.negocio_id, tipo: f.tipo, hormiga: f.hormiga ?? null, objetivoId: f.objetivo_id ?? null, datos: f.datos ?? {}, intentos: Number(f.intentos) };
}

async function tomar(negocioId: string): Promise<Trabajo | null> {
  const base = await db();
  return base.tx(async (c) => {
    // El renglón del negocio hace de candado: dos invocaciones no pueden tomar a la vez.
    const negocio = await c.consultar('SELECT id FROM negocio WHERE id = $1::text FOR UPDATE', [negocioId]);
    if (!negocio[0]) return null;
    const filas = await c.consultar(
      `SELECT t.* FROM trabajo t
       WHERE t.negocio_id = $1::text AND t.estado = 'pendiente'
         AND NOT EXISTS (SELECT 1 FROM trabajo c WHERE c.negocio_id = t.negocio_id AND c.estado = 'corriendo' AND c.carril = t.carril)
         ${CUPO}
       ORDER BY (CASE WHEN t.clase = 'platica' THEN 0 ELSE 1 END), t.creado ASC, t.id ASC
       LIMIT 1`,
      [negocioId, MAX_PESADOS, MAX_REVISIONES()],
    );
    if (!filas[0]) return null;
    await c.consultar("UPDATE trabajo SET estado = 'corriendo', tomado = $2::float8, intentos = intentos + 1 WHERE id = $1::text", [filas[0].id, Date.now()]);
    return aTrabajo({ ...filas[0], intentos: Number(filas[0].intentos) + 1 });
  });
}

function iaConCuenta(ia: IA, total: UsoIA): IA {
  const sumar = (u: UsoIA | undefined) => {
    if (!u) return;
    total.modelo = u.modelo;
    total.entrada += u.entrada;
    total.salida += u.salida;
    total.cacheLectura += u.cacheLectura;
    total.cacheEscritura += u.cacheEscritura;
    total.busquedas += u.busquedas;
    total.dolares += u.dolares;
    total.ms += u.ms;
  };
  return {
    modo: ia.modo,
    async correrAgente(o) {
      const r = await ia.correrAgente(o);
      sumar(r.uso);
      return r;
    },
    async generarEstructurado(o) {
      const r = await ia.generarEstructurado(o);
      sumar(r.uso);
      return r;
    },
    async juzgar(o) {
      const r = await ia.juzgar(o);
      sumar(r.uso);
      return r;
    },
  };
}

async function cerrar(id: string, estado: 'hecho' | 'pendiente' | 'fallo', error: string | null, uso: UsoIA): Promise<void> {
  const base = await db();
  await base.consultar('UPDATE trabajo SET estado = $2::text, error = $3::text, uso = $4::text::jsonb, terminado = $5::float8 WHERE id = $1::text', [id, estado, error, j(uso), Date.now()]);
}

async function correr(trabajo: Trabajo): Promise<void> {
  const limite = Date.now() + SEGUNDOS_TRABAJO * 1000;
  const uso: UsoIA = { modelo: '', entrada: 0, salida: 0, cacheLectura: 0, cacheEscritura: 0, busquedas: 0, dolares: 0, ms: 0 };
  const nombre = `${trabajo.tipo}${trabajo.hormiga ? `:${trabajo.hormiga}` : ''}`;
  const entorno: EntornoTrabajo = {
    ia: iaConCuenta(obtenerIA(), uso),
    limite,
    quedaMs: () => Math.max(0, limite - Date.now()),
    bitacora(mensaje, datos) {
      if (process.env.SILENCIO !== '1') console.log(`[${nombre}] ${mensaje}`, datos ?? '');
    },
  };
  const inicio = Date.now();
  try {
    const manejador = manejadores[trabajo.tipo];
    if (!manejador) throw new Error(`No hay quién atienda el trabajo "${trabajo.tipo}".`);
    await manejador(trabajo, entorno);
    await cerrar(trabajo.id, 'hecho', null, uso);
    entorno.bitacora(`terminó en ${Math.round((Date.now() - inicio) / 1000)} s · US$${uso.dolares.toFixed(3)}`);
  } catch (e) {
    const mensaje = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
    const ultimo = trabajo.intentos >= MAX_INTENTOS;
    console.error(`[${nombre}] falló (intento ${trabajo.intentos} de ${MAX_INTENTOS}): ${mensaje}`);
    await cerrar(trabajo.id, ultimo ? 'fallo' : 'pendiente', mensaje.slice(0, 900), uso).catch(() => {});
    if (ultimo) await fallas[trabajo.tipo]?.(trabajo, e).catch((x) => console.error(`[${nombre}] falló el aviso de falla`, x));
  }
}

/* ───────────── Despachar ───────────── */

/** Arranca todo lo que ya puede correr de este negocio. */
export async function despachar(negocioId: string): Promise<void> {
  if (EN_VERCEL && !EN_FONDO) return despacharRemoto(negocioId);
  for (;;) {
    const trabajo = await tomar(negocioId);
    if (!trabajo) return;
    const corrida = correr(trabajo).finally(() => despachar(negocioId).catch((e) => console.error('[trabajos] no se pudo despachar', e)));
    if (EN_VERCEL) mantenerVivo(corrida);
    else void corrida;
  }
}

/**
 * Cuántos trabajos pendientes pueden arrancar YA: su carril está libre y caben en el cupo que queda libre.
 * (Antes se contaba cada pendiente por separado contra el cupo: con 1 lugar libre y 5 en espera salían 5
 * llamadas internas y 4 no encontraban nada. En Vercel cada una es una invocación. Carril P.)
 * Con `quietaDesde`, solo cuenta si la fila del negocio no se ha movido desde entonces (nada se encoló,
 * se tomó ni terminó).
 */
async function cuantosPuedenArrancar(negocioId: string, quietaDesde?: number): Promise<number> {
  const base = await db();
  const quieta = quietaDesde != null ? 'AND NOT EXISTS (SELECT 1 FROM trabajo r WHERE r.negocio_id = t.negocio_id AND GREATEST(r.creado, COALESCE(r.tomado, 0), COALESCE(r.terminado, 0)) > $2::float8)' : '';
  const [f] = await base.consultar(
    `SELECT count(*) FILTER (WHERE t.clase = 'platica')::int AS platica,
            count(*) FILTER (WHERE t.clase <> 'platica' AND t.tipo = 'revisar')::int AS revisiones,
            count(*) FILTER (WHERE t.clase <> 'platica' AND t.tipo <> 'revisar')::int AS pesados,
            (SELECT count(*)::int FROM trabajo c WHERE c.negocio_id = $1::text AND c.estado = 'corriendo' AND c.clase = 'pesado') AS ocupados,
            (SELECT count(*)::int FROM trabajo c WHERE c.negocio_id = $1::text AND c.estado = 'corriendo' AND c.tipo = 'revisar') AS revisando
     FROM trabajo t
     WHERE t.negocio_id = $1::text AND t.estado = 'pendiente'
       AND NOT EXISTS (SELECT 1 FROM trabajo c WHERE c.negocio_id = t.negocio_id AND c.estado = 'corriendo' AND c.carril = t.carril)
       ${quieta}`,
    quietaDesde != null ? [negocioId, quietaDesde] : [negocioId],
  );
  if (!f) return 0;
  const libres = Math.max(0, MAX_PESADOS - Number(f.ocupados));
  const revisiones = Math.min(Number(f.revisiones), Math.max(0, MAX_REVISIONES() - Number(f.revisando)));
  return Number(f.platica) + Math.min(libres, revisiones + Number(f.pesados));
}

async function despacharRemoto(negocioId: string): Promise<void> {
  const cuantos = Math.min(await cuantosPuedenArrancar(negocioId), MAX_PESADOS + 2);
  if (cuantos <= 0) return;
  const url = `${origenPropio()}/api/interno/trabajos/correr`;
  const envios = Array.from({ length: cuantos }, () =>
    fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-deskant-interno': secretoInterno() }, body: JSON.stringify({ negocioId }) })
      .then((r) => {
        if (r.status >= 400) console.error(`[trabajos] la llamada interna contestó ${r.status}`);
        return r.status;
      })
      .catch((e) => {
        console.error('[trabajos] no salió la llamada interna', e);
        return 0;
      }),
  );
  // Quien recibe la llamada no contesta hasta terminar su trabajo, así que aquí NO se espera la respuesta:
  // basta un momento para que la llamada salga completa. Si algo se perdiera, el vigilante lo vuelve a empujar.
  await Promise.race([Promise.allSettled(envios), esperar(Number(process.env.ESPERA_DESPACHO_MS ?? 900))]);
}

/**
 * Lo llama la ruta interna (una invocación por trabajo): toma UN trabajo y lo corre hasta terminar.
 * Devuelve si tomó alguno. Al terminar, empuja lo que siga en la fila.
 */
export async function correrUno(negocioId: string): Promise<boolean> {
  const trabajo = await tomar(negocioId);
  if (!trabajo) return false;
  await correr(trabajo);
  await despachar(negocioId).catch((e) => console.error('[trabajos] no se pudo despachar', e));
  return true;
}

/* ───────────── Vigilante ───────────── */

const ultimaVigilancia = new Map<string, number>();
/**
 * Una fila con algo listo para arrancar y quieta este tiempo perdió su llamada interna: el vigilante la empuja.
 * En Vercel eso pasa seguido y no es una falla nuestra: su protección contra llamadas en cadena contesta 508 a
 * la cuarta llamada seguida del servidor a sí mismo (sondeo → trabajo → trabajo → trabajo → 508; visto en el
 * registro el sábado 12 de diciembre). El sondeo de la interfaz empieza una cadena nueva, así que es quien
 * rescata; por eso la espera es corta (antes 10 s de fila quieta y una vigilancia cada 8 s: cada relevo perdido
 * costaba de 10 a 18 s).
 */
const REDESPACHO_MS = Math.max(1500, Number(process.env.REDESPACHO_MS ?? 2500));
const VIGILAR_CADA_MS = Math.max(1000, Number(process.env.VIGILAR_CADA_MS ?? 2000));

/** Rescata trabajos que se quedaron a medias y empuja lo pendiente. Barato: se puede llamar en cada sondeo. */
export async function vigilar(negocioId: string, cadaMs = VIGILAR_CADA_MS): Promise<void> {
  const ahora = Date.now();
  if (ahora - (ultimaVigilancia.get(negocioId) ?? 0) < cadaMs) return;
  ultimaVigilancia.set(negocioId, ahora);
  if (ultimaVigilancia.size > 2000) ultimaVigilancia.clear();
  const base = await db();
  const muertos = await base.consultar(
    `UPDATE trabajo SET estado = CASE WHEN intentos >= $3::int THEN 'fallo' ELSE 'pendiente' END, error = 'Se quedó a medias.', terminado = $4::float8
     WHERE negocio_id = $1::text AND estado = 'corriendo' AND tomado < $2::float8
     RETURNING *`,
    [negocioId, ahora - MUERTO_MS, MAX_INTENTOS, ahora],
  );
  for (const f of muertos) {
    if (f.estado !== 'fallo') continue;
    const trabajo = aTrabajo(f);
    await fallas[trabajo.tipo]?.(trabajo, new Error('Se quedó a medias.')).catch((e) => console.error('[trabajos] falló el aviso de falla', e));
  }
  // Solo se empuja una fila QUIETA (nadie encoló, tomó ni terminó nada en REDESPACHO_MS) que ya tiene algo listo
  // para arrancar: eso es una llamada interna que se perdió. Si la fila se mueve, quien encola o termina ya despacha.
  // En Vercel cada sondeo de la interfaz puede caer en otra invocación, donde el freno en memoria de arriba no
  // sirve: sin esto, cada sondeo mandaba hasta 5 invocaciones de más mientras hubiera algo pendiente. Carril P.
  const quietaDesde = muertos.length > 0 ? undefined : ahora - REDESPACHO_MS;
  if ((await cuantosPuedenArrancar(negocioId, quietaDesde)) > 0) await despachar(negocioId);
}

/** Resumen de costo y trabajos de un negocio (para la bitácora de pruebas). */
export async function resumenDeTrabajos(negocioId: string): Promise<{ trabajos: number; fallidos: number; dolares: number; segundosIA: number; porTipo: Record<string, { n: number; dolares: number }> }> {
  const base = await db();
  const filas = await base.consultar('SELECT tipo, estado, uso FROM trabajo WHERE negocio_id = $1::text', [negocioId]);
  const salida = { trabajos: filas.length, fallidos: 0, dolares: 0, segundosIA: 0, porTipo: {} as Record<string, { n: number; dolares: number }> };
  for (const f of filas) {
    if (f.estado === 'fallo') salida.fallidos++;
    const dolares = Number(f.uso?.dolares ?? 0);
    salida.dolares += dolares;
    salida.segundosIA += Number(f.uso?.ms ?? 0) / 1000;
    const t = (salida.porTipo[f.tipo] ??= { n: 0, dolares: 0 });
    t.n++;
    t.dolares += dolares;
  }
  return salida;
}

/**
 * Revisiones que esperan turno (aún no arrancan), por hormiguita: el conjunto de cámaras (id o clave) que van a
 * revisar, o null si van a revisar todas las suyas. Sirve para no construir con datos que están por cambiar.
 */
export async function revisionesEnEspera(negocioId: string): Promise<Map<string, Set<string> | null>> {
  const base = await db();
  const filas = await base.consultar("SELECT hormiga, datos FROM trabajo WHERE negocio_id = $1::text AND tipo = 'revisar' AND estado = 'pendiente'", [negocioId]);
  const salida = new Map<string, Set<string> | null>();
  for (const f of filas) {
    if (!f.hormiga) continue;
    const camaras = Array.isArray(f.datos?.camaras) ? (f.datos.camaras as unknown[]).map(String) : null;
    const previo = salida.get(f.hormiga);
    if (previo === null || camaras === null) salida.set(f.hormiga, null);
    else salida.set(f.hormiga, new Set([...(previo ?? []), ...camaras]));
  }
  return salida;
}

/** ¿Queda algo corriendo o pendiente? (para pruebas) */
export async function hayTrabajoVivo(negocioId: string): Promise<boolean> {
  const base = await db();
  const filas = await base.consultar("SELECT 1 FROM trabajo WHERE negocio_id = $1::text AND estado IN ('pendiente', 'corriendo') LIMIT 1", [negocioId]);
  return filas.length > 0;
}
