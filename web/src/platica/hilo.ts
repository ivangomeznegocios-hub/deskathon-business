/** Lecturas puras del hilo de una hormiguita (se prueban sin navegador en tarjetas.test.ts). */
import type { MensajeVisible } from '../../../shared/contrato';

/** Lo que la hormiguita dijo después de lo último del dueño (lo "de ahora"). */
export function bloqueActual(mensajes: MensajeVisible[]): MensajeVisible[] {
  let i = mensajes.length;
  while (i > 0 && mensajes[i - 1].autor === 'hormiga') i--;
  return mensajes.slice(i);
}

/** ¿Este mensaje espera algo del dueño (elegir, confirmar o mandar algo)? */
export function esperaRespuesta(m: MensajeVisible | null | undefined): boolean {
  return !!m && m.autor === 'hormiga' && (m.botones.length > 0 || m.tarjetas.length > 0 || !!m.pide);
}
