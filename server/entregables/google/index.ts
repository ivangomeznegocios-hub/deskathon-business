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

export const CONSTRUCTORAS_GOOGLE: Partial<Record<TipoEntregable, Constructora>> = {
  ficha_google: construirFichaGoogle,
  respuestas_resenas: construirRespuestasResenas,
  qr_resenas: construirQrResenas,
  tabla_correcciones: construirTablaCorrecciones,
  busquedas_objetivo: construirBusquedasObjetivo,
  texto_asistentes: construirTextoAsistentes,
};
