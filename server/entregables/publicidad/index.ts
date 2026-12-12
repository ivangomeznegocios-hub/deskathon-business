/**
 * CARRIL F: entregables de la hormiguita de Publicidad.
 * Exporta `CONSTRUCTORAS_PUBLICIDAD` (conserva este nombre exportado).
 */
import type { TipoEntregable } from '../../../shared/contrato';
import type { Constructora } from '../../tipos';
import { construirAnuncios } from './anuncios';
import { conNombreSeguro } from '../redes/negocio';

export const CONSTRUCTORAS_PUBLICIDAD: Partial<Record<TipoEntregable, Constructora>> = {
  anuncios: conNombreSeguro(construirAnuncios),
};
