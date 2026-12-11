/**
 * Modelos por rol, esfuerzo y precios. Carril B.
 *
 * Cada rol se puede cambiar sin tocar código:
 *   IA_MODELO_GERENTA=claude-opus-5-5      IA_ESFUERZO_GERENTA=medium      IA_MAXTOKENS_GERENTA=12000
 *   (igual para REVISORA, CONSTRUCTORA, PLATICA, INSPECTORA y RAPIDA)
 *
 * Calidad por encima del costo, pero cada trabajo debe caber en ~270 s: por eso la Gerenta y el
 * mini-chat van con esfuerzo bajo (contestan ágil) y la Inspectora y las constructoras con alto.
 */
import type { Esfuerzo, RolIA } from './tipos';

export interface ConfigRol {
  modelo: string;
  esfuerzo: Esfuerzo;
  /** Tope de salida por llamada (incluye el pensamiento). */
  maxTokens: number;
}

const BASE: Record<RolIA, ConfigRol> = {
  gerenta: { modelo: 'claude-opus-5-5', esfuerzo: 'low', maxTokens: 12_000 },
  revisora: { modelo: 'claude-sonnet-5-5', esfuerzo: 'medium', maxTokens: 16_000 },
  constructora: { modelo: 'claude-opus-5-5', esfuerzo: 'high', maxTokens: 32_000 },
  platica: { modelo: 'claude-opus-5-5', esfuerzo: 'low', maxTokens: 12_000 },
  inspectora: { modelo: 'claude-opus-5-5', esfuerzo: 'high', maxTokens: 16_000 },
  rapida: { modelo: 'claude-haiku-5-5', esfuerzo: 'low', maxTokens: 4_000 },
};

const ESFUERZOS: Esfuerzo[] = ['low', 'medium', 'high', 'xhigh', 'max'];

/** Configuración vigente del rol (lee las variables de entorno en cada llamada). */
export function configDe(rol: RolIA): ConfigRol {
  const base = BASE[rol] ?? BASE.constructora;
  const clave = rol.toUpperCase();
  const modelo = process.env[`IA_MODELO_${clave}`]?.trim() || base.modelo;
  const esfuerzoEnv = process.env[`IA_ESFUERZO_${clave}`]?.trim() as Esfuerzo | undefined;
  const esfuerzo = esfuerzoEnv && ESFUERZOS.includes(esfuerzoEnv) ? esfuerzoEnv : base.esfuerzo;
  const maxEnv = Number(process.env[`IA_MAXTOKENS_${clave}`]);
  const maxTokens = Number.isFinite(maxEnv) && maxEnv >= 1024 ? Math.floor(maxEnv) : base.maxTokens;
  return { modelo, esfuerzo, maxTokens };
}

/* ───────────── Qué acepta cada modelo ───────────── */

/** Modelos de generaciones viejas que no aceptan pensamiento adaptativo ni esfuerzo. */
const VIEJOS = /claude-(3|haiku-4-5|sonnet-4-5|opus-4-5|opus-4-1|opus-4-0|sonnet-4-0|sonnet-4-2|opus-4-2)/;

export function aceptaPensamientoAdaptativo(modelo: string): boolean {
  return !VIEJOS.test(modelo);
}

export function aceptaEsfuerzo(modelo: string): boolean {
  return !VIEJOS.test(modelo);
}

/**
 * Respaldo del lado del servidor si el modelo se niega por política (beta `server-side-fallback`).
 * Solo para los modelos donde la API lo ofrece; Haiku 5.5 no tiene respaldo.
 */
export function aceptaRespaldo(modelo: string): boolean {
  return /^claude-(opus-5-5|opus-5|sonnet-5-5|fable-5-1|fable-5-2)$/.test(modelo);
}

/* ───────────── Precios (dólares por millón de tokens, tabla vigente de la API) ───────────── */

export interface Precio {
  entrada: number;
  salida: number;
  /** Lectura de caché. */
  cacheLectura: number;
}

const PRECIOS: { patron: RegExp; precio: Precio }[] = [
  { patron: /^claude-opus-5-5/, precio: { entrada: 4, salida: 20, cacheLectura: 0.2 } },
  { patron: /^claude-opus-5\b/, precio: { entrada: 5, salida: 25, cacheLectura: 0.5 } },
  { patron: /^claude-opus-4/, precio: { entrada: 5, salida: 25, cacheLectura: 0.5 } },
  { patron: /^claude-sonnet-5-5/, precio: { entrada: 2, salida: 10, cacheLectura: 0.1 } },
  { patron: /^claude-sonnet-5\b/, precio: { entrada: 2, salida: 10, cacheLectura: 0.2 } },
  { patron: /^claude-sonnet-4/, precio: { entrada: 3, salida: 15, cacheLectura: 0.3 } },
  { patron: /^claude-haiku-5-5/, precio: { entrada: 0.1, salida: 0.5, cacheLectura: 0.01 } },
  { patron: /^claude-haiku-4/, precio: { entrada: 1, salida: 5, cacheLectura: 0.1 } },
  { patron: /^claude-fable-5-2/, precio: { entrada: 8, salida: 40, cacheLectura: 0.2 } },
  { patron: /^claude-fable-5/, precio: { entrada: 10, salida: 50, cacheLectura: 0.25 } },
];

/** Si no se reconoce el modelo, se cobra como Opus 5 (mejor pasarse que quedarse corto). */
const PRECIO_DESCONOCIDO: Precio = { entrada: 5, salida: 25, cacheLectura: 0.5 };

export function precioDe(modelo: string): Precio {
  return PRECIOS.find((p) => p.patron.test(modelo))?.precio ?? PRECIO_DESCONOCIDO;
}

/** Cada búsqueda web de Anthropic: US$10 por cada 1,000. La lectura web solo cobra sus tokens. */
export const PRECIO_BUSQUEDA = 0.01;

/** Escribir en caché cuesta 1.25× la entrada (5 minutos) o 2× (1 hora). */
export const FACTOR_CACHE_5M = 1.25;
export const FACTOR_CACHE_1H = 2;
