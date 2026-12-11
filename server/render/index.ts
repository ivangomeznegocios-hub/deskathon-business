/**
 * CARRIL E: esta carpeta es tuya. Conserva la exportación `motorPlantillas` y su tipo (server/tipos.ts):
 * la usan los carriles D y F para sus imágenes.
 */
import type { MotorPlantillas } from '../tipos';

const pendiente = (): never => {
  throw new Error('El motor de plantillas todavía no está listo (carril E).');
};

export const motorPlantillas: MotorPlantillas = {
  componer: async () => pendiente(),
  plantillas: () => [],
  generarFoto: async () => null,
  arteDe: async () => null,
  svgAPng: async () => pendiente(),
};
