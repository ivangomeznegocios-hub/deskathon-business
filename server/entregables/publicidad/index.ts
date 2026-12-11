/**
 * CARRIL F: esta carpeta es tuya.
 * Exporta aquí una constructora por tipo de entregable. La columna las llama; no cambies el nombre de la exportación.
 */
import type { TipoEntregable } from '../../../shared/contrato';
import type { Constructora } from '../../tipos';

export const CONSTRUCTORAS_PUBLICIDAD: Partial<Record<TipoEntregable, Constructora>> = {};
