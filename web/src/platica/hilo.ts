/** Lecturas puras del hilo de una hormiguita (se prueban sin navegador en tarjetas.test.ts). */
import type { BotonRapido, MensajeVisible } from '../../../shared/contrato';

/** ¿Es la salida amable ("Después", "Lo veo luego", "Ahorita no")? */
export function esBotonDespues(b: BotonRapido): boolean {
  return /despu[eé]s|luego|ahorita no|m[aá]s tarde|omitir|saltar/i.test(b.texto) || /despues|omitir/.test(b.valor);
}

/** Pregunta que se contesta escribiendo, con solo un "Después" de salida ("¿A qué número te escriben?"). */
export function seContestaEscribiendo(m: MensajeVisible | null | undefined): boolean {
  return !!m && m.autor === 'hormiga' && !m.pide && m.tarjetas.length === 0 && m.botones.length > 0 && m.botones.every(esBotonDespues);
}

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
