/**
 * Arranque global de vitest: entre todos los agentes, máximo dos corridas de pruebas a la vez
 * (ver scripts/turno.mjs). Si no hay lugar en 90 s, corre de todos modos.
 */
import { tomarTurno } from './turno.mjs';

export default async function alArrancar() {
  const turno = await tomarTurno('pruebas', 2, { esperaMs: 90_000, caducaMs: 6 * 60_000 });
  return () => turno.soltar();
}
