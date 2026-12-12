/**
 * CARRIL F: entregables de la hormiguita de Redes Sociales.
 * Exporta `CONSTRUCTORAS_REDES` (conserva este nombre exportado).
 */
import type { TipoEntregable } from '../../../shared/contrato';
import type { Constructora } from '../../tipos';
import { construirHistoriasGuiones } from './historias';
import { conDatosSeguros } from './negocio';
import { construirPerfilesRedes } from './perfiles';
import { construirRecomendacionRedes } from './recomendacion';
import { construirSemana1 } from './semana1';
import { construirUsuarioSugerido } from './usuario';

// Cada constructora solo ve la ficha de Google si está confirmada como del dueño (nunca la de otro negocio
// con nombre parecido) y, sin nombre del negocio (H-26), trabaja con uno provisional (lo que vende) y nunca
// con "Tu negocio"; las que lo muestran en imágenes o textos lo avisan.
export const CONSTRUCTORAS_REDES: Partial<Record<TipoEntregable, Constructora>> = {
  recomendacion_redes: conDatosSeguros(construirRecomendacionRedes, { aviso: false }),
  semana1: conDatosSeguros(construirSemana1),
  perfiles_redes: conDatosSeguros(construirPerfilesRedes),
  usuario_sugerido: conDatosSeguros(construirUsuarioSugerido),
  historias_guiones: conDatosSeguros(construirHistoriasGuiones),
};
