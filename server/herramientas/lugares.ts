/**
 * ¿EN QUÉ ESTADO QUEDA? · para comparar la ciudad que dio el dueño con la de una ficha de Google Maps que se
 * encontró buscando ("salió una en la Ciudad de México"). Código puro, sin red. Carril C.
 *
 * Ojo con las colonias: "Col. Puebla, Venustiano Carranza, 15020 Ciudad de México, CDMX" está en la Ciudad de
 * México, no en Puebla. Por eso en una dirección solo se miran los últimos tramos (ciudad y estado) y el campo
 * "estado" que trae la ficha.
 */
import { sinAcentos } from './texto';

export interface EstadoMx {
  clave: string;
  /** Cómo se le dice al dueño: "la Ciudad de México", "Jalisco". */
  nombre: string;
  /** Nombres completos que se reconocen en cualquier texto. */
  frases: string[];
  /** Abreviaturas: solo valen como tramo completo ("Pue.", "N.L.", "Méx."), nunca dentro de una frase. */
  abreviaturas: string[];
  /** Ciudades y municipios conocidos (sin los que se repiten en varios estados). */
  ciudades: string[];
}

export const ESTADOS_MX: EstadoMx[] = [
  { clave: 'ags', nombre: 'Aguascalientes', frases: ['aguascalientes'], abreviaturas: ['ags'], ciudades: [] },
  { clave: 'bc', nombre: 'Baja California', frases: ['baja california'], abreviaturas: ['bc', 'b c'], ciudades: ['tijuana', 'mexicali', 'ensenada', 'rosarito', 'tecate'] },
  { clave: 'bcs', nombre: 'Baja California Sur', frases: ['baja california sur'], abreviaturas: ['bcs', 'b c s'], ciudades: ['los cabos', 'cabo san lucas', 'san jose del cabo', 'loreto'] },
  { clave: 'camp', nombre: 'Campeche', frases: ['campeche'], abreviaturas: ['camp'], ciudades: ['ciudad del carmen'] },
  { clave: 'chis', nombre: 'Chiapas', frases: ['chiapas'], abreviaturas: ['chis'], ciudades: ['tuxtla gutierrez', 'san cristobal de las casas', 'tapachula', 'comitan'] },
  { clave: 'chih', nombre: 'Chihuahua', frases: ['chihuahua'], abreviaturas: ['chih'], ciudades: ['ciudad juarez', 'cd juarez', 'delicias', 'hidalgo del parral'] },
  { clave: 'coah', nombre: 'Coahuila', frases: ['coahuila', 'coahuila de zaragoza'], abreviaturas: ['coah'], ciudades: ['saltillo', 'torreon', 'monclova', 'piedras negras'] },
  { clave: 'col', nombre: 'Colima', frases: ['colima'], abreviaturas: [], ciudades: ['manzanillo', 'tecoman', 'villa de alvarez'] },
  {
    clave: 'cdmx',
    nombre: 'la Ciudad de México',
    frases: ['ciudad de mexico', 'cdmx', 'cd de mexico', 'cdad de mexico', 'cd mx', 'distrito federal', 'mexico df', 'mexico d f', 'mexico city', 'df'],
    abreviaturas: ['cdmx', 'df', 'd f', 'cd de mexico', 'cdad de mexico', 'cd mx'],
    ciudades: ['coyoacan', 'iztapalapa', 'azcapotzalco', 'iztacalco', 'xochimilco', 'tlahuac', 'cuajimalpa', 'milpa alta', 'tlalpan', 'magdalena contreras', 'polanco'],
  },
  { clave: 'dgo', nombre: 'Durango', frases: ['durango'], abreviaturas: ['dgo'], ciudades: ['gomez palacio'] },
  { clave: 'gto', nombre: 'Guanajuato', frases: ['guanajuato'], abreviaturas: ['gto'], ciudades: ['leon', 'irapuato', 'celaya', 'salamanca', 'san miguel de allende', 'silao'] },
  { clave: 'gro', nombre: 'Guerrero', frases: ['guerrero'], abreviaturas: ['gro'], ciudades: ['acapulco', 'chilpancingo', 'zihuatanejo', 'iguala', 'taxco'] },
  { clave: 'hgo', nombre: 'Hidalgo', frases: ['hidalgo'], abreviaturas: ['hgo'], ciudades: ['pachuca', 'tulancingo'] },
  { clave: 'jal', nombre: 'Jalisco', frases: ['jalisco'], abreviaturas: ['jal'], ciudades: ['guadalajara', 'zapopan', 'tlaquepaque', 'tonala', 'tlajomulco', 'puerto vallarta', 'lagos de moreno', 'tepatitlan', 'chapala'] },
  {
    clave: 'mex',
    nombre: 'el Estado de México',
    frases: ['estado de mexico', 'edo de mexico', 'edomex', 'edo mex'],
    abreviaturas: ['mex', 'edo mex', 'edomex', 'estado de mexico', 'edo de mexico'],
    ciudades: ['toluca', 'naucalpan', 'tlalnepantla', 'ecatepec', 'nezahualcoyotl', 'atizapan', 'huixquilucan', 'metepec', 'cuautitlan izcalli', 'texcoco', 'chalco', 'coacalco', 'tecamac', 'ixtapaluca', 'valle de bravo', 'chimalhuacan', 'tultitlan', 'zumpango', 'interlomas'],
  },
  { clave: 'mich', nombre: 'Michoacán', frases: ['michoacan'], abreviaturas: ['mich'], ciudades: ['morelia', 'uruapan', 'zamora', 'patzcuaro', 'zitacuaro'] },
  { clave: 'mor', nombre: 'Morelos', frases: ['morelos'], abreviaturas: ['mor'], ciudades: ['cuernavaca', 'cuautla', 'jiutepec', 'temixco', 'tepoztlan'] },
  { clave: 'nay', nombre: 'Nayarit', frases: ['nayarit'], abreviaturas: ['nay'], ciudades: ['tepic', 'bahia de banderas', 'nuevo vallarta', 'sayulita'] },
  { clave: 'nl', nombre: 'Nuevo León', frases: ['nuevo leon'], abreviaturas: ['nl', 'n l'], ciudades: ['monterrey', 'san pedro garza garcia', 'san nicolas de los garza', 'apodaca', 'santa catarina', 'escobedo'] },
  { clave: 'oax', nombre: 'Oaxaca', frases: ['oaxaca'], abreviaturas: ['oax'], ciudades: ['juchitan', 'salina cruz', 'huatulco', 'puerto escondido', 'tuxtepec'] },
  { clave: 'pue', nombre: 'Puebla', frases: ['puebla'], abreviaturas: ['pue'], ciudades: ['cholula', 'san andres cholula', 'san pedro cholula', 'atlixco', 'tehuacan', 'san martin texmelucan', 'teziutlan', 'huauchinango'] },
  { clave: 'qro', nombre: 'Querétaro', frases: ['queretaro'], abreviaturas: ['qro'], ciudades: ['san juan del rio', 'corregidora', 'juriquilla'] },
  { clave: 'qroo', nombre: 'Quintana Roo', frases: ['quintana roo'], abreviaturas: ['q roo', 'qroo', 'q r'], ciudades: ['cancun', 'playa del carmen', 'chetumal', 'tulum', 'cozumel', 'bacalar'] },
  { clave: 'slp', nombre: 'San Luis Potosí', frases: ['san luis potosi'], abreviaturas: ['slp', 's l p'], ciudades: ['soledad de graciano sanchez', 'ciudad valles'] },
  { clave: 'sin', nombre: 'Sinaloa', frases: ['sinaloa'], abreviaturas: ['sin'], ciudades: ['culiacan', 'mazatlan', 'los mochis', 'guasave'] },
  { clave: 'son', nombre: 'Sonora', frases: ['sonora'], abreviaturas: ['son'], ciudades: ['hermosillo', 'ciudad obregon', 'nogales', 'guaymas', 'navojoa'] },
  { clave: 'tab', nombre: 'Tabasco', frases: ['tabasco'], abreviaturas: ['tab'], ciudades: ['villahermosa', 'comalcalco'] },
  { clave: 'tamps', nombre: 'Tamaulipas', frases: ['tamaulipas'], abreviaturas: ['tamps'], ciudades: ['reynosa', 'matamoros', 'nuevo laredo', 'tampico', 'ciudad victoria', 'ciudad madero', 'altamira'] },
  { clave: 'tlax', nombre: 'Tlaxcala', frases: ['tlaxcala'], abreviaturas: ['tlax'], ciudades: ['apizaco', 'huamantla'] },
  { clave: 'ver', nombre: 'Veracruz', frases: ['veracruz'], abreviaturas: ['ver'], ciudades: ['xalapa', 'jalapa', 'coatzacoalcos', 'poza rica', 'boca del rio', 'orizaba', 'minatitlan'] },
  { clave: 'yuc', nombre: 'Yucatán', frases: ['yucatan'], abreviaturas: ['yuc'], ciudades: ['merida', 'valladolid', 'progreso', 'tizimin'] },
  { clave: 'zac', nombre: 'Zacatecas', frases: ['zacatecas'], abreviaturas: ['zac'], ciudades: ['fresnillo'] },
];

/** "Cd. de México" → "cd de mexico". */
export function normalizarLugar(t: string | null | undefined): string {
  return sinAcentos(String(t ?? ''))
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Frases y ciudades de todos los estados, de la más larga a la más corta ("nuevo leon" antes que "leon"). */
const FRASES: [string, EstadoMx][] = ESTADOS_MX.flatMap((e) => [...e.frases, ...e.ciudades].map((f) => [f, e] as [string, EstadoMx])).sort((a, b) => b[0].length - a[0].length);

function porAbreviatura(tramo: string): EstadoMx | null {
  const t = normalizarLugar(tramo);
  if (!t) return null;
  return ESTADOS_MX.find((e) => e.abreviaturas.includes(t)) ?? null;
}

function porFrase(texto: string): EstadoMx | null {
  const t = ` ${normalizarLugar(texto)} `;
  if (t.trim() === '') return null;
  for (const [f, e] of FRASES) if (t.includes(` ${f} `)) return e;
  return null;
}

/**
 * Estado de un texto libre (la ciudad que dio el dueño): "Puebla", "Zapopan, Jal.", "CDMX", "Monterrey".
 * null si no se reconoce ("México" solo no dice cuál).
 */
export function estadoDeTexto(texto: string | null | undefined): EstadoMx | null {
  if (!texto?.trim()) return null;
  const tramos = texto.split(/[,;/]|\s-\s/).map((x) => x.trim()).filter(Boolean);
  // Un tramo que es solo una abreviatura ("Jal.", "N.L.") manda; luego, las frases del texto completo.
  for (const tramo of [...tramos].reverse()) {
    const e = porAbreviatura(tramo);
    if (e && e.clave !== 'mex') return e;
  }
  return porFrase(texto);
}

const PAIS = /^(mexico|mx|méxico)$/;

/**
 * Estado donde queda una ficha de Google Maps: primero su campo "estado" ("Pue.", "Cd. de México"), luego su
 * ciudad, y si no, los dos últimos tramos de su dirección (nunca la colonia).
 */
export function estadoDeFicha(f: { estado?: string | null; ciudad?: string | null; direccion?: string | null }): EstadoMx | null {
  if (f.estado?.trim()) {
    const e = porAbreviatura(f.estado) ?? porFrase(f.estado);
    if (e) return e;
  }
  const tramos = (f.direccion ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter((x) => x && !PAIS.test(normalizarLugar(x)));
  for (const tramo of tramos.slice(-2).reverse()) {
    const e = porAbreviatura(tramo);
    if (e) return e;
  }
  if (f.ciudad?.trim()) {
    const e = porFrase(f.ciudad);
    if (e) return e;
  }
  // Por nombre, solo el tramo del código postal ("72000 Puebla") o el último de una dirección completa: una calle
  // ("Av. Hidalgo 5") o una colonia ("Col. Puebla") no dicen el estado.
  for (const tramo of tramos.filter((t) => /\b\d{5}\b/.test(t)).reverse()) {
    const e = porFrase(tramo.replace(/\b\d{5}\b/g, ' '));
    if (e) return e;
  }
  return tramos.length >= 3 ? porFrase(tramos[tramos.length - 1]) : null;
}

/** Ciudad de la ficha, limpia: "Heroica Puebla de Zaragoza" → "Puebla"; null si no se sabe. */
function ciudadDeFicha(f: { ciudad?: string | null }, e: EstadoMx | null): string | null {
  const c = f.ciudad?.split(',')[0]?.trim();
  if (!c) return null;
  if (e && normalizarLugar(c).includes(normalizarLugar(e.nombre.replace(/^(la|el) /i, '')))) return e.nombre.replace(/^(la|el) /i, '');
  return c;
}

export interface LugarFicha {
  /** Cómo decirle al dueño dónde queda: "la Ciudad de México", "Zapopan, Jalisco". null si no se sabe. */
  donde: string | null;
  /** true = otro estado que el que dio el dueño · false = mismo estado · null = no se puede saber. */
  otroEstado: boolean | null;
  /** true = mismo estado, pero otra ciudad · false = la misma · null = no se puede saber. */
  otraCiudad: boolean | null;
}

/** ¿Dónde queda la ficha y es otro lugar que la ciudad que dio el dueño? */
export function lugarDeFicha(f: { estado?: string | null; ciudad?: string | null; direccion?: string | null }, ciudadDueno: string | null | undefined): LugarFicha {
  const ef = estadoDeFicha(f);
  const ed = estadoDeTexto(ciudadDueno);
  const ciudad = ciudadDeFicha(f, ef);
  const donde = !ef ? ciudad : ef.clave === 'cdmx' ? ef.nombre : ciudad && normalizarLugar(ciudad) !== normalizarLugar(ef.nombre) ? `${ciudad}, ${ef.nombre.replace(/^(la|el) /i, '')}` : ef.nombre;
  if (!ef || !ed) return { donde, otroEstado: null, otraCiudad: null };
  if (ef.clave !== ed.clave) return { donde, otroEstado: true, otraCiudad: true };
  // La Ciudad de México es una sola ciudad (sus alcaldías no son "otra ciudad").
  if (ef.clave === 'cdmx' || !ciudad || !ciudadDueno) return { donde, otroEstado: false, otraCiudad: ef.clave === 'cdmx' ? false : null };
  const a = normalizarLugar(ciudad);
  const b = normalizarLugar(ciudadDueno.split(',')[0]);
  const misma = a === b || ` ${a} `.includes(` ${b} `) || ` ${b} `.includes(` ${a} `);
  return { donde, otroEstado: false, otraCiudad: !misma };
}
