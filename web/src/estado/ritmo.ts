/**
 * RITMO DEL SONDEO · cada cuánto le pregunta la pantalla al servidor. Funciones puras (pruebas en ritmo.test.ts).
 *
 * Lo publicado paga cada pregunta. Una pestaña donde no pasa nada debe costar casi nada y una donde las
 * hormiguitas trabajan debe sentirse igual de viva que siempre:
 *   - Algo vivo (revisando, construyendo, alguien pensando, la Gerenta por contestar) → cada 1.5 s.
 *   - Recién hubo una acción del dueño o llegó una novedad → cada 1.5 s un rato (20 s).
 *   - Quieto → cada vez más espaciado: 3 s, 6 s, 15 s, 30 s y, pasado un cuarto de hora, 60 s.
 *   - Oculto: hay navegadores que avisan MAL que no se ve (el integrado de Deska y el panel de Deska pueden
 *     decir «oculto» mientras el dueño mira a las hormiguitas), así que oculto NUNCA congela de golpe:
 *       · con algo vivo, o con novedades en los últimos 3 min → cada 8 s (la red de seguridad de siempre);
 *       · quieto más de 3 min → la misma escalera, pero nunca más seguido que cada 30 s (60 s pasado el cuarto de hora);
 *       · quieto desde hace más de 30 min → ahora sí en pausa (una pestaña olvidada no pregunta para siempre).
 *     Al volver a verse o al tocar la pantalla se pone al día de inmediato con la foto completa.
 *   - Con fallos → más despacio (hasta 10 s) y, al reconectar, foto completa.
 *   - Simulado (sin servidor) → cada 300 ms, como siempre.
 *
 * Dueño: carril AH. Lo usa `index.ts`; nadie más lo necesita.
 */
import type { EstadoNegocio } from '../../../shared/contrato';

export const SIMULADO_MS = 300;
export const RAPIDO_MS = 1500;

/** Después de una acción del dueño o de una novedad se sigue preguntando rápido este rato, aunque no se vea nada vivo. */
export const VENTANA_RAPIDA_MS = 20_000;
/** Algo vivo pero sin novedades este rato: se pregunta un poco más despacio (3 s). */
const VIVO_SIN_NOVEDAD_MS = 60_000;
/** Algo "vivo" que lleva este rato sin una sola novedad ya no cuenta como vivo (no se queda rápido para siempre). */
export const VIVO_MAXIMO_MS = 5 * 60_000;
/** El último mensaje de una plática es del dueño: cuenta como "por contestar" este rato. */
export const POR_CONTESTAR_MS = 5 * 60_000;
/** Foto completa de red de seguridad: muy de vez en cuando (en simulado, como antes). */
export const FOTO_CADA_MS = 5 * 60_000;
export const FOTO_SIMULADO_MS = 20_000;

/** Oculto con algo vivo: la red de seguridad (por si el navegador dice «oculto» y sí se ve). */
export const OCULTO_VIVO_MS = 8000;
/** Oculto y con novedades hace menos de este rato: también cada 8 s, aunque no se vea nada vivo (entre un trabajo y el siguiente puede no haber nada «vivo», y es esta pregunta la que empuja la fila del servidor si se atoró). */
export const OCULTO_RECIENTE_MS = 3 * 60_000;
/** Oculto y quieto: nunca más seguido que esto. */
export const OCULTO_MINIMO_MS = 30_000;
/** Oculto y quieto más de este rato: en pausa hasta que se vea o se toque. */
export const OCULTO_PAUSA_MS = 30 * 60_000;

/** Escalones de quietud: [desde cuántos ms sin novedades, cada cuánto se pregunta]. */
export const ESCALONES: readonly (readonly [number, number])[] = [
  [0, RAPIDO_MS],
  [VENTANA_RAPIDA_MS, 3000],
  [60_000, 6000],
  [3 * 60_000, 15_000],
  [8 * 60_000, 30_000],
  [15 * 60_000, 60_000],
];

export interface EntradaRitmo {
  simulado: boolean;
  /** ¿Se está viendo la pantalla? */
  visible: boolean;
  /** `hayAlgoVivo(estado)`. */
  vivo: boolean;
  /** Desde la última acción del dueño o la última novedad del servidor (lo más reciente). */
  msDesdeNovedad: number;
  /** Preguntas seguidas que fallaron. */
  fallos: number;
}

/** Cuántos ms esperar para la siguiente pregunta, o null para quedarse en pausa (oculto y quieto mucho rato). */
export function esperaSiguiente(e: EntradaRitmo): number | null {
  if (e.simulado) return Math.min(SIMULADO_MS * (1 + e.fallos), 10_000);
  const quieto = Math.max(0, e.msDesdeNovedad);
  const vivo = e.vivo && quieto < VIVO_MAXIMO_MS;
  let espera: number;
  if (!e.visible) {
    if (vivo || quieto < OCULTO_RECIENTE_MS) espera = OCULTO_VIVO_MS;
    else if (quieto > OCULTO_PAUSA_MS) return null;
    else espera = Math.max(OCULTO_MINIMO_MS, escalon(quieto));
  } else if (vivo) espera = quieto < VIVO_SIN_NOVEDAD_MS ? RAPIDO_MS : 3000;
  else espera = escalon(quieto);
  // Con fallos se espera más (como antes), pero nunca más rápido de lo que pide la quietud.
  const conFallos = e.fallos > 0 ? Math.min(RAPIDO_MS * (1 + e.fallos), 10_000) : 0;
  return Math.max(espera, conFallos);
}

function escalon(quieto: number): number {
  return ESCALONES.reduce((elegida, [desde, ms]) => (quieto >= desde ? ms : elegida), RAPIDO_MS);
}

/** ¿Esta pregunta trae la foto completa del estado en vez de solo lo nuevo? */
export function tocaFoto(e: { simulado: boolean; hayEstado: boolean; msDesdeFoto: number; pedida: boolean }): boolean {
  if (!e.hayEstado || e.pedida) return true;
  return e.msDesdeFoto >= (e.simulado ? FOTO_SIMULADO_MS : FOTO_CADA_MS);
}

/**
 * ¿Hay algo pasando que el dueño querría ver al momento? Hormiguitas revisando o construyendo, la Inspectora
 * revisando, alguien con su frase viva ("Pensando…"), el equipo entrando, o un mensaje del dueño todavía sin
 * respuesta. OJO: `Hormiga.estado === 'trabajando'` no sirve aquí, porque también vale mientras espera turno.
 */
export function hayAlgoVivo(estado: EstadoNegocio, ahoraMs: number): boolean {
  if (estado.negocio?.etapa === 'llamado') return true;
  if (estado.camaras?.some((c) => c.estado === 'revisando' || c.estado === 'construyendo')) return true;
  if (estado.entregables?.some((x) => x.estado === 'construyendo' || x.estado === 'en_revision')) return true;
  if (Object.values(estado.actividad ?? {}).some((t) => typeof t === 'string' && t.trim() !== '')) return true;
  // El último mensaje de cada plática: si es del dueño y es reciente, alguien está por contestarle.
  const ultimoPorHilo = new Map<string, EstadoNegocio['mensajes'][number]>();
  for (const m of estado.mensajes ?? []) ultimoPorHilo.set(m.hilo, m);
  for (const m of ultimoPorHilo.values()) {
    if (m.autor !== 'dueno') continue;
    const hace = ahoraMs - Date.parse(m.creadoEn);
    if (hace < POR_CONTESTAR_MS) return true; // NaN (fecha rara) no cuenta
  }
  return false;
}
