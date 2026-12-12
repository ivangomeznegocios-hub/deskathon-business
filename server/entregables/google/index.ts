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
import { conNombreSeguro } from '../redes/negocio';

// Sin nombre del negocio (H-26): nombre provisional (lo que vende), nunca "Tu negocio". La ficha y las
// búsquedas piden el nombre en su propio texto, así que no repiten el aviso general.
export const CONSTRUCTORAS_GOOGLE: Partial<Record<TipoEntregable, Constructora>> = {
  ficha_google: conNombreSeguro(construirFichaGoogle, { aviso: false }),
  respuestas_resenas: conNombreSeguro(construirRespuestasResenas, { aviso: false }),
  qr_resenas: conNombreSeguro(construirQrResenas),
  tabla_correcciones: conNombreSeguro(construirTablaCorrecciones, { aviso: false }),
  busquedas_objetivo: conNombreSeguro(construirBusquedasObjetivo, { aviso: false }),
  texto_asistentes: conNombreSeguro(construirTextoAsistentes),
};
