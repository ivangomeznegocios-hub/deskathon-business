/**
 * CARRIL F: entregables de la hormiguita de Redes Sociales.
 * Exporta `CONSTRUCTORAS_REDES` (conserva este nombre exportado).
 */
import type { TipoEntregable } from '../../../shared/contrato';
import type { Constructora } from '../../tipos';
import { construirHistoriasGuiones } from './historias';
import { conNombreSeguro } from './negocio';
import { construirPerfilesRedes } from './perfiles';
import { construirRecomendacionRedes } from './recomendacion';
import { construirSemana1 } from './semana1';
import { construirUsuarioSugerido } from './usuario';

// Sin nombre del negocio (H-26) cada constructora trabaja con uno provisional (lo que vende) y nunca con
// "Tu negocio"; las que lo muestran en imágenes o textos lo avisan.
export const CONSTRUCTORAS_REDES: Partial<Record<TipoEntregable, Constructora>> = {
  recomendacion_redes: conNombreSeguro(construirRecomendacionRedes, { aviso: false }),
  semana1: conNombreSeguro(construirSemana1),
  perfiles_redes: conNombreSeguro(construirPerfilesRedes),
  usuario_sugerido: conNombreSeguro(construirUsuarioSugerido, { aviso: false }),
  historias_guiones: conNombreSeguro(construirHistoriasGuiones),
};
