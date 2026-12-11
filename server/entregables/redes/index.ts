/**
 * CARRIL F: entregables de la hormiguita de Redes Sociales.
 * Exporta `CONSTRUCTORAS_REDES` (conserva este nombre exportado).
 */
import type { TipoEntregable } from '../../../shared/contrato';
import type { Constructora } from '../../tipos';
import { construirHistoriasGuiones } from './historias';
import { construirPerfilesRedes } from './perfiles';
import { construirRecomendacionRedes } from './recomendacion';
import { construirSemana1 } from './semana1';
import { construirUsuarioSugerido } from './usuario';

export const CONSTRUCTORAS_REDES: Partial<Record<TipoEntregable, Constructora>> = {
  recomendacion_redes: construirRecomendacionRedes,
  semana1: construirSemana1,
  perfiles_redes: construirPerfilesRedes,
  usuario_sugerido: construirUsuarioSugerido,
  historias_guiones: construirHistoriasGuiones,
};
