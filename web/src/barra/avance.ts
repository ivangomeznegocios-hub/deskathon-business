/**
 * Avance del equipo (acuerdo E de la vuelta del dueño). El cálculo vive en `shared/reglas.ts` (lo entregó K):
 * cada hormiguita llamada pesa lo mismo y su parte es el promedio de sus habitaciones
 *   por revisar 0 · revisando 15 · con semáforo 40 · construyendo 60 · esperando visto bueno 80 ·
 *   terminada u omitida 100 (una habitación en verde que no necesita nada ya cuenta completa).
 * Aquí solo se reexporta con el nombre que usan la barra y el dock.
 */
import type { EstadoNegocio } from '../../../shared/contrato';

export { avanceEquipo, avanceDeCamara as parteDeCamara, type AvanceEquipo } from '../../../shared/reglas';

/** ¿Ya hay equipo trabajando? (antes de llamar a alguien no se muestra el avance). */
export function hayEquipo(estado: EstadoNegocio): boolean {
  return estado.hormigas.some((h) => h.clave !== 'gerenta' && h.activada === true);
}
