/**
 * CARRIL C: esta carpeta es tuya (junto con server/herramientas/).
 * Exporta aquí una revisora por rama. La columna las llama; no cambies el nombre de la exportación.
 */
import type { ClaveRama } from '../../shared/contrato';
import type { Revisora } from '../tipos';

export const REVISORAS: Partial<Record<ClaveRama, Revisora>> = {};
