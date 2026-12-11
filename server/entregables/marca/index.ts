/**
 * CARRIL E · Constructoras de la hormiguita de Marca.
 * Exporta `CONSTRUCTORAS_MARCA` (no cambiar el nombre de la exportación: la columna lo importa).
 */
import type { TipoEntregable } from '../../../shared/contrato';
import type { Constructora } from '../../tipos';
import { construirLogo } from './logo';
import { construirManualMarca } from './manual';
import { construirPaleta } from './paleta';
import { construirPlantillasMarca } from './plantillasMarca';
import { construirPasosRegistro } from './registro';
import { construirTextosMarca } from './textos';

export const CONSTRUCTORAS_MARCA: Partial<Record<TipoEntregable, Constructora>> = {
  paleta: construirPaleta,
  textos_marca: construirTextosMarca,
  logo: construirLogo,
  manual_marca: construirManualMarca,
  pasos_registro: construirPasosRegistro,
  plantillas: construirPlantillasMarca,
};
