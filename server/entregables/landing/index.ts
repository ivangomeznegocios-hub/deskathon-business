/**
 * CARRIL D: esta carpeta es tuya.
 * Exporta aquí una constructora por tipo de entregable. La columna las llama; no cambies el nombre de la exportación.
 */
import type { TipoEntregable } from '../../../shared/contrato';
import type { Constructora } from '../../tipos';
import { construirLanding } from './constructora';
import { construirDominios } from './dominios';
import { construirLigaUnica } from './liga-unica';

export const CONSTRUCTORAS_LANDING: Partial<Record<TipoEntregable, Constructora>> = {
  landing: construirLanding,
  liga_unica: construirLigaUnica,
  dominios: construirDominios,
};

export { dibujarLanding, dibujarPagina404 } from './dibujar';
export { dibujarLigaUnica } from './liga-unica';
export type { ContenidoDominios, ContenidoLanding, ContenidoLigaUnica } from './esquema';
