/**
 * Llamada a la IA que nunca truena (carril F, segunda vuelta).
 * - Con IA real: pide la respuesta con un tope de tiempo propio (deja margen para imágenes y archivos).
 *   Si falla o se acaba el tiempo, devuelve la versión armada por código con los datos confirmados.
 * - Con IA simulada: el respaldo ES la respuesta simulada.
 * Además limpia lo que devuelve el modelo (tecnicismos, formato raro, espacios).
 */
import type { OpcionesEstructurado } from '../../ia/tipos';
import type { ContextoConstruccion } from '../../tipos';

export interface ResultadoSeguro<T> {
  dato: T;
  /** true si el contenido lo escribió la IA real. */
  deIA: boolean;
  /** true si la IA real falló y se usó el respaldo (para avisar suave). */
  fallo: boolean;
  ms: number;
  dolares: number;
}

export const AVISO_RESPALDO =
  'Esta versión la armé con lo que ya sé de tu negocio. Si quieres que la afine con más detalle, toca "Hazlo de nuevo".';

export async function generarConRespaldo<T>(
  ctx: ContextoConstruccion,
  o: Omit<OpcionesEstructurado<T>, 'simulado' | 'limite'> & {
    respaldo: () => T;
    /** Tiempo que se reserva al final del trabajo para imágenes y archivos. */
    reservaMs?: number;
    /** Tope propio para esta llamada. */
    maxMs?: number;
  },
): Promise<ResultadoSeguro<T>> {
  const t0 = Date.now();
  const reserva = o.reservaMs ?? 25_000;
  const tope = Math.min(ctx.limite - reserva, t0 + (o.maxMs ?? 150_000));
  const usarRespaldo = (fallo: boolean): ResultadoSeguro<T> => ({ dato: o.respaldo(), deIA: false, fallo, ms: Date.now() - t0, dolares: 0 });

  if (ctx.ia.modo === 'real' && tope - Date.now() < 12_000) {
    ctx.bitacora(`sin tiempo para la IA en ${o.etiqueta ?? 'construir'}: uso la versión armada por código`);
    return usarRespaldo(true);
  }
  try {
    const { dato, uso } = await ctx.ia.generarEstructurado<T>({
      rol: o.rol,
      sistema: o.sistema,
      entrada: o.entrada,
      esquema: o.esquema,
      esfuerzo: o.esfuerzo,
      maxTokens: o.maxTokens,
      etiqueta: o.etiqueta,
      limite: tope,
      simulado: o.respaldo,
    });
    const real = ctx.ia.modo === 'real';
    if (real) ctx.bitacora(`IA ${o.etiqueta ?? ''}: ${Math.round((Date.now() - t0) / 100) / 10} s · US$${uso.dolares.toFixed(3)}`);
    return { dato, deIA: real, fallo: false, ms: Date.now() - t0, dolares: uso.dolares };
  } catch (e) {
    ctx.bitacora(`la IA no terminó ${o.etiqueta ?? ''}; uso la versión armada por código`, e instanceof Error ? e.message : String(e));
    return usarRespaldo(ctx.ia.modo === 'real');
  }
}

const TECNICISMOS: [RegExp, string][] = [
  [/\bengagement\b/gi, 'interacción'],
  [/\bCTA\b/g, 'invitación'],
  [/\bcall to action\b/gi, 'invitación'],
  [/\bfeed\b/gi, 'perfil'],
  [/\bleads?\b/gi, 'interesados'],
  [/\btarget\b/gi, 'público'],
  [/\balgoritmo\b/gi, 'la red'],
  [/\bbranding\b/gi, 'marca'],
  [/\bstorytelling\b/gi, 'historia'],
  [/\bSEO\b/g, 'búsquedas'],
  [/\bkeywords?\b/gi, 'palabras clave'],
  [/\bcopy\b/gi, 'texto'],
];

/** Limpia texto del modelo: sin markdown, sin tecnicismos, sin espacios de sobra. */
export function limpiarTexto(t: string | null | undefined): string {
  if (!t) return '';
  let s = t.replace(/\r/g, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1').replace(/^#+\s+/gm, '');
  for (const [re, por] of TECNICISMOS) s = s.replace(re, por);
  return s
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Recorta en el último espacio antes del máximo y quita la puntuación colgante. Sin "…" si cabe entero. */
export function recortarFrase(t: string, max: number): string {
  const limpio = limpiarTexto(t).replace(/\s+/g, ' ');
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max);
  const espacio = corte.lastIndexOf(' ');
  const base = sinPalabraColgante((espacio > max * 0.55 ? corte.slice(0, espacio) : corte).replace(/[\s,;:.\-–—]+$/, ''));
  return `${base}…`;
}

/** Quita lo que queda colgando al final de un corte: "y", "de", "para", comas… ("Pasteles de tres leches y" → "Pasteles de tres leches"). */
export function sinPalabraColgante(t: string): string {
  let s = t.trim();
  for (let i = 0; i < 4; i++) {
    const limpio = s
      .replace(/[\s,;:·–-]+$/, '')
      .replace(/\s+(de|del|la|las|el|los|y|e|o|u|a|al|en|con|para|por|sin|que|tu|tus|su|sus|muy|más)$/i, '')
      .trim();
    if (limpio === s) break;
    s = limpio;
  }
  return s;
}

/**
 * Hashtags limpios: con #, sin espacios ni acentos, sin repetir, como máximo `max`.
 * El respaldo solo se usa para completar el mínimo.
 */
export function limpiarHashtags(lista: string[], respaldo: string[], min = 3, max = 6): string[] {
  const vistos = new Set<string>();
  const salida: string[] = [];
  const agregar = (crudo: string, tope: number) => {
    if (salida.length >= tope) return;
    const cuerpo = (crudo ?? '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/^#+/, '')
      .replace(/[^A-Za-z0-9ñÑ_]/g, '');
    if (cuerpo.length < 3 || cuerpo.length > 30) return;
    const clave = cuerpo.toLowerCase();
    if (vistos.has(clave)) return;
    vistos.add(clave);
    salida.push(`#${cuerpo}`);
  };
  for (const h of lista ?? []) agregar(h, max);
  for (const h of respaldo) agregar(h, Math.max(min, Math.min(max, salida.length)));
  return salida;
}
