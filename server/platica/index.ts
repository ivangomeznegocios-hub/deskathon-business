/**
 * CARRIL B: esta carpeta es tuya (junto con server/ia/real.ts y lo que cuelgues de server/ia/).
 * Exporta aquí la plática completa. Mientras falte una pieza, la columna usa su versión provisional.
 * No cambies el nombre de la exportación.
 *
 * Cada pieza recibe el núcleo y la columna de verdad; en pruebas se usan los de server/platica/memoria.ts.
 */
import { nucleo } from '../nucleo';
import { orquesta } from '../orquesta';
import type { Platica } from '../tipos';
import type { Deps } from './comun';
import { turnoGerenta } from './gerenta';
import { turnoHormiga } from './hormiga';
import { inspeccionar } from './inspectora';
import { cerrarResumen } from './resumen';

/** Se resuelve al usarse (no al importar), para no depender del orden de carga de los módulos. */
const deps = (): Deps => ({ nucleo, orquesta });

export const platica: Partial<Platica> = {
  turnoGerenta: (trabajo, entorno) => turnoGerenta(deps(), trabajo, entorno),
  turnoHormiga: (trabajo, entorno) => turnoHormiga(deps(), trabajo, entorno),
  cerrarResumen: (trabajo, entorno) => cerrarResumen(deps(), trabajo, entorno),
  inspeccionar,
};
