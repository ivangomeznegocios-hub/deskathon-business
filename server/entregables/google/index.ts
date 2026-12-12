/**
 * CARRIL F: entregables de la hormiguita de Visibilidad (Google, reseñas, QR y búsquedas).
 * Exporta `CONSTRUCTORAS_GOOGLE` (conserva este nombre exportado).
 */
import type { TipoEntregable } from '../../../shared/contrato';
import type { Constructora } from '../../tipos';
import { construirTextoAsistentes } from './asistentes';
import { construirBusquedasObjetivo } from './busquedas';
import { construirTablaCorrecciones } from './correcciones';
import { construirFichaGoogle } from './ficha';
import { construirQrResenas } from './qr';
import { construirRespuestasResenas } from './resenas';
import { construirSeoPagina } from './seo';
import { construirComparativaCompetencia } from './competencia';
import { conDatosSeguros } from '../redes/negocio';

// Lugar, reseñas, dirección, teléfono y horario solo de una ficha de Google confirmada como del dueño (nunca
// de otra con nombre parecido). Sin nombre del negocio (H-26): nombre provisional (lo que vende), nunca
// "Tu negocio". La ficha y las búsquedas piden el nombre en su propio texto, así que no repiten el aviso general.
export const CONSTRUCTORAS_GOOGLE: Partial<Record<TipoEntregable, Constructora>> = {
  ficha_google: conDatosSeguros(construirFichaGoogle, { aviso: false }),
  respuestas_resenas: conDatosSeguros(construirRespuestasResenas, { aviso: false }),
  qr_resenas: conDatosSeguros(construirQrResenas),
  tabla_correcciones: conDatosSeguros(construirTablaCorrecciones, { aviso: false }),
  busquedas_objetivo: conDatosSeguros(construirBusquedasObjetivo, { aviso: false }),
  texto_asistentes: conDatosSeguros(construirTextoAsistentes),
  // Vuelta del dueño (habitación `visibilidad.seo`, "Que tu página salga en Google").
  seo_pagina: conDatosSeguros(construirSeoPagina),
  // Vuelta del dueño (habitación `visibilidad.competencia`, "Tu competencia").
  comparativa_competencia: conDatosSeguros(construirComparativaCompetencia, { aviso: false }),
};
