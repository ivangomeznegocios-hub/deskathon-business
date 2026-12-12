/**
 * Carril A4 · Lo siguiente que una hormiguita tiene pendiente para el dueño (el toque del dock la abre ahí).
 * Sin componentes ni estado global: se prueba en `pendiente.test.ts`.
 */
import type { Camara, ClaveHormiga, EstadoNegocio } from '../../../shared/contrato';
import { tareasPendientes } from '../../../shared/reglas';
import { esperaRespuesta } from '../platica/hilo';

/**
 * Lo siguiente que una hormiguita tiene pendiente para el dueño: primero lo que le pide, luego lo que tiene
 * listo para ver. Si no hay nada (o su última pregunta está en la plática), se abre ella sin habitación.
 */
export function siguientePendiente(estado: EstadoNegocio, clave: ClaveHormiga): string | null {
  if (clave === 'gerenta') return null;
  const suyas = estado.camaras.filter((c) => c.hormiga === clave).sort((a, b) => a.orden - b.orden);
  // 1) Lo que una habitación te pide.
  const pide = suyas.find((c) => !!c.necesita && c.estado !== 'omitido' && c.estado !== 'listo');
  if (pide) return pide.id;
  // 2) Una pregunta en su plática (p. ej. la de su presentación): con habitación, esa; sin habitación, su espacio,
  //    donde sale "te pregunta" con sus botones (la ficha de otra habitación no la enseña; lo vio A5).
  const delHilo = estado.mensajes.filter((m) => m.hilo === clave);
  const ultimo = delHilo[delHilo.length - 1];
  if (esperaRespuesta(ultimo)) return ultimo.camaraId ?? null;
  // 3) Una tarea que ya le toca hacer al dueño (acuerdo D).
  const tarea = suyas.find((c: Camara) => c.estado !== 'esperando_visto_bueno' && c.estado !== 'construyendo' && tareasPendientes(c, estado.tareas ?? []).length > 0);
  if (tarea) return tarea.id;
  // 4) Lo que tiene listo para ver.
  return suyas.find((c) => c.estado === 'esperando_visto_bueno')?.id ?? null;
}
