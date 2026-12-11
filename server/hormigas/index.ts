/**
 * CARRIL C: esta carpeta es tuya (junto con server/herramientas/).
 * Exporta aquí una revisora por rama. La columna las llama; no cambies el nombre de la exportación.
 *
 * Cada revisora: lee con código (página, redes, Google, dominios) → dictamina lo medible con evidencia →
 * un agente revisor juzga lo que pide criterio (con búsqueda web y topes) → cierra TODAS sus cámaras
 * (lo que no se pudo leer queda en gris pidiendo una captura). Detalle en docs/avance/C.md.
 */
import type { ClaveRama } from '../../shared/contrato';
import type { Revisora } from '../tipos';
import { revisarInfraestructura } from './infraestructura';
import { revisarMarca } from './marca';
import { revisarPublicidad } from './publicidad';
import { revisarRedes } from './redes';
import { revisarVisibilidad } from './visibilidad';

export const REVISORAS: Partial<Record<ClaveRama, Revisora>> = {
  marca: revisarMarca,
  redes: revisarRedes,
  visibilidad: revisarVisibilidad,
  infraestructura: revisarInfraestructura,
  publicidad: revisarPublicidad,
};
