/**
 * CARRIL E · Motor de plantillas, fuentes, arte y utilidades de render.
 * Conserva la exportación `motorPlantillas` y su firma `MotorPlantillas` (`server/tipos.ts`):
 * la usan los carriles D (landing) y F (redes, Google y publicidad).
 */
import type { MotorPlantillas } from '../tipos';
import { obtenerArteDe } from './arte';
import { generarFotoIA } from './imagenIA';
import { DIMENSIONES_FORMATO, LISTA_PLANTILLAS, componerPlantilla } from './plantillas';
import { svgAPng } from './svg';

export const motorPlantillas: MotorPlantillas = {
  componer: componerPlantilla,
  plantillas: () => LISTA_PLANTILLAS.map((p) => ({ ...p })),
  generarFoto: generarFotoIA,
  arteDe: obtenerArteDe,
  svgAPng,
};

export {
  FUENTES,
  FAMILIAS_CATALOGO,
  FAMILIAS_CUERPO,
  resolverFuente,
  resolverFuenteCuerpo,
  parTipograficoPorGiro,
  type InfoFuente,
  type EstiloFuente,
} from './fuentes';
export { DIMENSIONES_FORMATO, LISTA_PLANTILLAS, COMPOSICIONES, TEXTURAS, semillaDeTexto, varianteCon, disenoVariado, type InfoPlantilla } from './plantillas';
export { GIROS_ARTE, resolverGiroArte, type GiroArte } from './arte';
export {
  contraste,
  esClaro,
  normalizarHex,
  sanearColoresKit,
  textoSobre,
  asegurarContraste,
  aclarar,
  oscurecer,
  mezclarHex,
} from './color';
export { svgAPng, svgAJpeg, textoATrazos } from './svg';
