/**
 * CARRIL F: entregables de la hormiguita de Publicidad.
 * Exporta `CONSTRUCTORAS_PUBLICIDAD` (conserva este nombre exportado).
 * Punto 24 (Publicidad en tres): `anuncios` (los dos tipos), `anuncios_meta` (Facebook e Instagram) y
 * `anuncios_google` (búsquedas de Google) salen de la misma constructora (`construirAnunciosPara`).
 */
import type { TipoEntregable } from '../../../shared/contrato';
import type { Constructora } from '../../tipos';
import { construirAnuncios, construirAnunciosGoogle, construirAnunciosMeta } from './anuncios';
import { conDatosSeguros } from '../redes/negocio';

export const CONSTRUCTORAS_PUBLICIDAD: Partial<Record<TipoEntregable, Constructora>> = {
  anuncios: conDatosSeguros(construirAnuncios),
  anuncios_meta: conDatosSeguros(construirAnunciosMeta),
  anuncios_google: conDatosSeguros(construirAnunciosGoogle),
};
