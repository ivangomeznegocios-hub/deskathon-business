/**
 * LLEGADAS DEL LLAMADO (escena 2): una por una, cada 0.55 s, aunque el servidor las mande juntas.
 *
 * El servidor llama a cada hormiguita con una pausa, pero la interfaz pregunta cada 1.5 s y casi siempre
 * recibe a varias de golpe. Aquí cada hormiguita recién activada recibe su turno de llegada, y el
 * hormiguero (¡fum!), la tarjeta del llamado y el dock la muestran en ese mismo momento.
 *
 * Las que ya estaban activadas la primera vez que se ve el negocio (al recargar o volver a entrar) llegaron
 * "desde siempre": se ven directo, sin animación. Carril A3.
 */
import { useEffect, useState } from 'react';
import type { EstadoNegocio } from '../../../shared/contrato';

export const ESPACIO_LLEGADAS_MS = 550;
/** Cuánto dura la animación de llegada (el ¡fum! y "Llamando a la hormiguita de…"). */
export const DURA_LLEGADA_MS = 1800;

/** Reloj de las llegadas: el mismo de `requestAnimationFrame` en el navegador. */
export const relojLlegadas = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const reloj = relojLlegadas;

let negocio: string | null = null;
const horas = new Map<string, number>();
let ultima = -Infinity;

/** Olvida los turnos (para pruebas, o al cambiar de negocio). */
export function olvidarLlegadas(): void {
  negocio = null;
  horas.clear();
  ultima = -Infinity;
}

/**
 * Anota el turno de las hormiguitas recién activadas y devuelve clave → hora de llegada (reloj de
 * `performance.now()`, el mismo del ciclo de animación). 0 = ya estaba desde antes.
 */
export function registrarLlegadas(estado: EstadoNegocio | null): ReadonlyMap<string, number> {
  if (!estado) return horas;
  const activas = estado.hormigas.filter((h) => h.clave !== 'gerenta' && h.activada === true);
  if (estado.negocio.id !== negocio) {
    negocio = estado.negocio.id;
    horas.clear();
    ultima = -Infinity;
    for (const h of activas) horas.set(h.clave, 0);
    return horas;
  }
  // Si a una la desactivan, al volver a llamarla llega otra vez con su ¡fum!
  for (const clave of [...horas.keys()]) if (!activas.some((h) => h.clave === clave)) horas.delete(clave);
  const ahora = reloj();
  const nuevas = activas.filter((h) => !horas.has(h.clave)).sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99));
  for (const h of nuevas) {
    const turno = Math.max(ahora, ultima + ESPACIO_LLEGADAS_MS);
    horas.set(h.clave, turno);
    ultima = turno;
  }
  return horas;
}

/** Hora de llegada de una hormiguita (0 si ya estaba; undefined si no está llamada). */
export function horaDeLlegada(clave: string): number | undefined {
  return horas.get(clave);
}

/**
 * Para la tarjeta del llamado y el dock: ¿ya llegó? y ¿acaba de llegar (para animarla)?
 * Se vuelve a dibujar sola en cada llegada y al terminar cada animación.
 */
export function useLlegadas(estado: EstadoNegocio | null): { llego: (clave: string) => boolean; recien: (clave: string) => boolean } {
  const [, setTic] = useState(0);
  const mapa = registrarLlegadas(estado);
  const ahora = reloj();
  let proximo = Infinity;
  for (const t of mapa.values()) {
    if (t > ahora) proximo = Math.min(proximo, t);
    else if (t > 0 && t + DURA_LLEGADA_MS > ahora) proximo = Math.min(proximo, t + DURA_LLEGADA_MS);
  }
  const espera = Number.isFinite(proximo) ? Math.max(16, Math.ceil(proximo - ahora) + 16) : null;
  useEffect(() => {
    if (espera === null) return;
    const id = setTimeout(() => setTic((n) => n + 1), espera);
    return () => clearTimeout(id);
  });
  return {
    llego: (clave) => (mapa.get(clave) ?? 0) <= ahora,
    recien: (clave) => {
      const t = mapa.get(clave) ?? 0;
      return t > 0 && t <= ahora && ahora - t < DURA_LLEGADA_MS;
    },
  };
}
