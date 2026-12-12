/**
 * Ubicación honesta de la página y de la liga única (carril D).
 *
 * Caso real (producción, 11 dic): la página de un negocio de Puebla, cuyo dueño nunca dio dirección,
 * dijo "Visítanos en CDMX · Estamos en C. 77 #34, Col. Puebla, Venustiano Carranza, 15020, CDMX". La
 * dirección venía de una ficha de Google de OTRO negocio con nombre parecido, copiada al perfil.
 *
 * Lo que se cumple aquí aunque lo que llegue de la revisión venga mal:
 *  1. La ciudad que muestra la página es la que dio el dueño (`negocio.ciudad`), nunca una deducida.
 *  2. Una ficha de Google solo cuenta como suya si es un activo que él confirmó, si la mandó en captura,
 *     si su propia página la enlaza, o si coincide por teléfono o por página con lo que él dio. Un nombre
 *     parecido nunca basta. Lo que la revisión copió al perfil desde una ficha ajena tampoco se usa.
 *  3. Si la dirección contradice la ciudad del dueño (otro estado o código postal de otro estado), no se
 *     muestra ni dirección ni mapa, y se le pregunta al dueño.
 *  4. Los textos que escribe la IA no afirman lugares de otro estado, calles, teléfonos ni horarios que
 *     no vengan del dueño o de una fuente confirmada.
 */
import type { Activo } from '../../../shared/contrato';
import type { FilaNegocio, LecturaFichaGoogle, Lecturas } from '../../tipos';
import type { ContenidoLanding } from './esquema';

/* ═══════════════════════════ Normalización ═══════════════════════════ */

/** "Edo. Méx." → "edo mex" · "N.L." → "nl" · "C.P. 72000" → "cp 72000". */
export function normalizarLugar(texto: string | null | undefined): string {
  return (texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Los últimos 10 dígitos de un teléfono mexicano (null si no alcanza). */
export function diezDigitos(telefono: string | null | undefined): string | null {
  const d = (telefono ?? '').replace(/\D/g, '');
  return d.length >= 10 ? d.slice(-10) : null;
}

function hostDe(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(/^https?:/i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return null;
  }
}

/* ═══════════════════════════ Estados, códigos postales y ciudades ═══════════════════════════ */

interface Estado {
  clave: string;
  nombre: string;
  /** Nombres del estado como los escribe la gente. */
  nombres: string[];
  /** Como los escribe Google al final de una dirección ("Pue.", "N.L."). */
  abreviaturas: string[];
  /** Primeros dos dígitos del código postal (desde, hasta). */
  cp: [number, number];
  /** Ciudades grandes sin ambigüedad. */
  ciudades: string[];
  /** Solo para entender la ciudad que dio el dueño (alcaldías, zonas conocidas). */
  zonas?: string[];
}

const ESTADOS: Estado[] = [
  {
    clave: 'cdmx',
    nombre: 'la Ciudad de México',
    nombres: ['Ciudad de México', 'CDMX', 'Cd. de México', 'Cd. México', 'México D.F.', 'Distrito Federal'],
    abreviaturas: ['CDMX', 'D.F.', 'Cd. Mx.', 'CDMX.'],
    cp: [1, 16],
    ciudades: ['Ciudad de México', 'CDMX'],
    zonas: [
      'Coyoacán', 'Tlalpan', 'Iztapalapa', 'Azcapotzalco', 'Gustavo A. Madero', 'Iztacalco', 'Xochimilco', 'Tláhuac',
      'Magdalena Contreras', 'Cuajimalpa', 'Milpa Alta', 'Álvaro Obregón', 'Miguel Hidalgo', 'Benito Juárez', 'Cuauhtémoc',
      'Venustiano Carranza', 'Polanco', 'Condesa', 'Roma Norte', 'Roma Sur', 'Narvarte', 'Santa Fe', 'Del Valle', 'DF',
    ],
  },
  { clave: 'ags', nombre: 'Aguascalientes', nombres: ['Aguascalientes'], abreviaturas: ['Ags.'], cp: [20, 20], ciudades: ['Aguascalientes'] },
  {
    clave: 'bc',
    nombre: 'Baja California',
    nombres: ['Baja California'],
    abreviaturas: ['B.C.'],
    cp: [21, 22],
    ciudades: ['Tijuana', 'Mexicali', 'Ensenada', 'Rosarito', 'Playas de Rosarito', 'Tecate'],
  },
  {
    clave: 'bcs',
    nombre: 'Baja California Sur',
    nombres: ['Baja California Sur'],
    abreviaturas: ['B.C.S.'],
    cp: [23, 23],
    ciudades: ['Los Cabos', 'Cabo San Lucas', 'San José del Cabo'],
  },
  { clave: 'camp', nombre: 'Campeche', nombres: ['Campeche'], abreviaturas: ['Camp.'], cp: [24, 24], ciudades: ['Campeche', 'Ciudad del Carmen'] },
  {
    clave: 'coah',
    nombre: 'Coahuila',
    nombres: ['Coahuila', 'Coahuila de Zaragoza'],
    abreviaturas: ['Coah.'],
    cp: [25, 27],
    ciudades: ['Saltillo', 'Torreón', 'Monclova', 'Piedras Negras', 'Ciudad Acuña', 'Ramos Arizpe'],
  },
  { clave: 'col', nombre: 'Colima', nombres: ['Colima'], abreviaturas: [], cp: [28, 28], ciudades: ['Colima', 'Manzanillo', 'Tecomán', 'Villa de Álvarez'] },
  {
    clave: 'chis',
    nombre: 'Chiapas',
    nombres: ['Chiapas'],
    abreviaturas: ['Chis.'],
    cp: [29, 30],
    ciudades: ['Tuxtla Gutiérrez', 'San Cristóbal de las Casas', 'Tapachula', 'Comitán', 'Palenque'],
    zonas: ['Tuxtla', 'San Cristóbal'],
  },
  {
    clave: 'chih',
    nombre: 'Chihuahua',
    nombres: ['Chihuahua'],
    abreviaturas: ['Chih.'],
    cp: [31, 33],
    ciudades: ['Chihuahua', 'Ciudad Juárez', 'Cd. Juárez', 'Hidalgo del Parral'],
  },
  { clave: 'dgo', nombre: 'Durango', nombres: ['Durango'], abreviaturas: ['Dgo.'], cp: [34, 35], ciudades: ['Durango', 'Gómez Palacio', 'Ciudad Lerdo'] },
  {
    clave: 'gto',
    nombre: 'Guanajuato',
    nombres: ['Guanajuato'],
    abreviaturas: ['Gto.'],
    cp: [36, 38],
    ciudades: ['León', 'Guanajuato', 'Irapuato', 'Celaya', 'Salamanca', 'San Miguel de Allende', 'Silao', 'Dolores Hidalgo', 'Pénjamo', 'Acámbaro'],
  },
  {
    clave: 'gro',
    nombre: 'Guerrero',
    nombres: ['Guerrero'],
    abreviaturas: ['Gro.'],
    cp: [39, 41],
    ciudades: ['Acapulco', 'Chilpancingo', 'Iguala', 'Taxco', 'Zihuatanejo', 'Ixtapa'],
  },
  {
    clave: 'hgo',
    nombre: 'Hidalgo',
    nombres: ['Hidalgo'],
    abreviaturas: ['Hgo.'],
    cp: [42, 43],
    ciudades: ['Pachuca', 'Pachuca de Soto', 'Tulancingo', 'Tula de Allende', 'Tizayuca', 'Mineral de la Reforma', 'Huejutla'],
  },
  {
    clave: 'jal',
    nombre: 'Jalisco',
    nombres: ['Jalisco'],
    abreviaturas: ['Jal.'],
    cp: [44, 49],
    ciudades: [
      'Guadalajara', 'Zapopan', 'Tlaquepaque', 'San Pedro Tlaquepaque', 'Tonalá', 'Tlajomulco', 'Tlajomulco de Zúñiga',
      'Puerto Vallarta', 'Lagos de Moreno', 'Tepatitlán', 'Chapala', 'Ajijic', 'Ocotlán', 'Ciudad Guzmán',
    ],
  },
  {
    clave: 'mex',
    nombre: 'el Estado de México',
    nombres: ['Estado de México', 'Edo. de México', 'Edo. Méx.', 'Edomex'],
    abreviaturas: ['Méx.', 'Edo. Méx.', 'Edomex', 'Edo. de Méx.'],
    cp: [50, 57],
    ciudades: [
      'Toluca', 'Toluca de Lerdo', 'Metepec', 'Naucalpan', 'Naucalpan de Juárez', 'Tlalnepantla', 'Tlalnepantla de Baz', 'Ecatepec',
      'Ecatepec de Morelos', 'Nezahualcóyotl', 'Ciudad Nezahualcóyotl', 'Atizapán', 'Atizapán de Zaragoza', 'Cuautitlán',
      'Cuautitlán Izcalli', 'Huixquilucan', 'Interlomas', 'Texcoco', 'Chalco', 'Ixtapaluca', 'Tecámac', 'Coacalco', 'Nicolás Romero',
      'Valle de Bravo', 'Zumpango', 'Chimalhuacán', 'Zinacantepec', 'Ciudad Satélite', 'Tultitlán', 'Tultepec', 'Chicoloapan',
      'Teotihuacán', 'San Mateo Atenco', 'Tenancingo', 'Ixtlahuaca', 'Atlacomulco',
    ],
    zonas: ['Neza', 'Satélite', 'Izcalli', 'Lerma'],
  },
  {
    clave: 'mich',
    nombre: 'Michoacán',
    nombres: ['Michoacán'],
    abreviaturas: ['Mich.'],
    cp: [58, 61],
    ciudades: ['Morelia', 'Uruapan', 'Zamora', 'Pátzcuaro', 'Lázaro Cárdenas', 'Zitácuaro', 'Apatzingán', 'La Piedad', 'Sahuayo'],
  },
  {
    clave: 'mor',
    nombre: 'Morelos',
    nombres: ['Morelos'],
    abreviaturas: ['Mor.'],
    cp: [62, 62],
    ciudades: ['Cuernavaca', 'Cuautla', 'Jiutepec', 'Temixco', 'Tepoztlán', 'Yautepec', 'Jojutla'],
  },
  {
    clave: 'nay',
    nombre: 'Nayarit',
    nombres: ['Nayarit'],
    abreviaturas: ['Nay.'],
    cp: [63, 63],
    ciudades: ['Tepic', 'Bahía de Banderas', 'Nuevo Vallarta', 'Sayulita', 'Bucerías'],
  },
  {
    clave: 'nl',
    nombre: 'Nuevo León',
    nombres: ['Nuevo León'],
    abreviaturas: ['N.L.'],
    cp: [64, 67],
    ciudades: ['Monterrey', 'San Pedro Garza García', 'San Nicolás de los Garza', 'Apodaca', 'Santa Catarina', 'General Escobedo', 'Cadereyta'],
    zonas: ['San Pedro', 'San Nicolás', 'Escobedo'],
  },
  {
    clave: 'oax',
    nombre: 'Oaxaca',
    nombres: ['Oaxaca'],
    abreviaturas: ['Oax.'],
    cp: [68, 71],
    ciudades: ['Oaxaca', 'Oaxaca de Juárez', 'Salina Cruz', 'Juchitán', 'Huatulco', 'Puerto Escondido', 'Tuxtepec', 'Santa Cruz Xoxocotlán'],
  },
  {
    clave: 'pue',
    nombre: 'Puebla',
    nombres: ['Puebla', 'Heroica Puebla de Zaragoza', 'Puebla de Zaragoza'],
    abreviaturas: ['Pue.'],
    cp: [72, 75],
    ciudades: [
      'Puebla', 'Cholula', 'San Andrés Cholula', 'San Pedro Cholula', 'Atlixco', 'Tehuacán', 'Teziutlán', 'Huauchinango',
      'San Martín Texmelucan', 'Izúcar de Matamoros', 'Zacatlán', 'Cuetzalan',
    ],
    zonas: ['Angelópolis', 'Texmelucan'],
  },
  {
    clave: 'qro',
    nombre: 'Querétaro',
    nombres: ['Querétaro'],
    abreviaturas: ['Qro.'],
    cp: [76, 76],
    ciudades: ['Querétaro', 'Santiago de Querétaro', 'San Juan del Río', 'Juriquilla', 'Tequisquiapan'],
  },
  {
    clave: 'qroo',
    nombre: 'Quintana Roo',
    nombres: ['Quintana Roo'],
    abreviaturas: ['Q. Roo', 'Q.R.', 'Q.Roo'],
    cp: [77, 77],
    ciudades: ['Cancún', 'Playa del Carmen', 'Chetumal', 'Tulum', 'Cozumel', 'Bacalar', 'Puerto Morelos', 'Isla Mujeres'],
  },
  {
    clave: 'slp',
    nombre: 'San Luis Potosí',
    nombres: ['San Luis Potosí'],
    abreviaturas: ['S.L.P.'],
    cp: [78, 79],
    ciudades: ['San Luis Potosí', 'Ciudad Valles', 'Soledad de Graciano Sánchez', 'Matehuala'],
  },
  { clave: 'sin', nombre: 'Sinaloa', nombres: ['Sinaloa'], abreviaturas: ['Sin.'], cp: [80, 82], ciudades: ['Culiacán', 'Mazatlán', 'Los Mochis', 'Guasave'] },
  {
    clave: 'son',
    nombre: 'Sonora',
    nombres: ['Sonora'],
    abreviaturas: ['Son.'],
    cp: [83, 85],
    ciudades: ['Hermosillo', 'Ciudad Obregón', 'Nogales', 'Guaymas', 'San Luis Río Colorado', 'Navojoa', 'Puerto Peñasco'],
  },
  { clave: 'tab', nombre: 'Tabasco', nombres: ['Tabasco'], abreviaturas: ['Tab.'], cp: [86, 86], ciudades: ['Villahermosa', 'Comalcalco'] },
  {
    clave: 'tamps',
    nombre: 'Tamaulipas',
    nombres: ['Tamaulipas'],
    abreviaturas: ['Tamps.', 'Tamp.'],
    cp: [87, 89],
    ciudades: ['Reynosa', 'Nuevo Laredo', 'Tampico', 'Ciudad Victoria', 'Ciudad Madero', 'Altamira'],
  },
  { clave: 'tlax', nombre: 'Tlaxcala', nombres: ['Tlaxcala'], abreviaturas: ['Tlax.'], cp: [90, 90], ciudades: ['Tlaxcala', 'Apizaco', 'Huamantla', 'Chiautempan'] },
  {
    clave: 'ver',
    nombre: 'Veracruz',
    nombres: ['Veracruz'],
    abreviaturas: ['Ver.'],
    cp: [91, 96],
    ciudades: ['Veracruz', 'Xalapa', 'Jalapa', 'Coatzacoalcos', 'Córdoba', 'Orizaba', 'Poza Rica', 'Boca del Río', 'Minatitlán', 'Tuxpan', 'Papantla'],
  },
  { clave: 'yuc', nombre: 'Yucatán', nombres: ['Yucatán'], abreviaturas: ['Yuc.'], cp: [97, 97], ciudades: ['Mérida', 'Valladolid', 'Tizimín', 'Izamal'] },
  { clave: 'zac', nombre: 'Zacatecas', nombres: ['Zacatecas'], abreviaturas: ['Zac.'], cp: [98, 99], ciudades: ['Zacatecas', 'Fresnillo'] },
];

type ClaseTermino = 'nombre' | 'ciudad' | 'zona';
interface Termino {
  texto: string;
  estado: string;
  clase: ClaseTermino;
}

/** Palabras que también son nombres comunes o de calles: no se buscan dentro de un texto libre. */
const NO_EN_TEXTO = new Set(['hidalgo', 'morelos', 'guerrero', 'leon', 'colima', 'durango', 'campeche', 'tabasco', 'cordoba', 'df']);

const TERMINOS: Termino[] = ESTADOS.flatMap((e) => [
  ...e.nombres.map((t) => ({ texto: normalizarLugar(t), estado: e.clave, clase: 'nombre' as const })),
  ...e.ciudades.map((t) => ({ texto: normalizarLugar(t), estado: e.clave, clase: 'ciudad' as const })),
  ...(e.zonas ?? []).map((t) => ({ texto: normalizarLugar(t), estado: e.clave, clase: 'zona' as const })),
])
  .filter((t) => t.texto)
  .sort((a, b) => b.texto.length - a.texto.length);

const ABREVIATURAS: { texto: string; estado: string }[] = ESTADOS.flatMap((e) => e.abreviaturas.map((a) => ({ texto: normalizarLugar(a), estado: e.clave })))
  .filter((a) => a.texto)
  .sort((a, b) => b.texto.length - a.texto.length);

const POR_CLAVE = new Map(ESTADOS.map((e) => [e.clave, e]));

/** Nombre del estado para decírselo al dueño: "Puebla", "la Ciudad de México". */
export function nombreEstado(clave: string): string {
  return POR_CLAVE.get(clave)?.nombre ?? clave;
}

/** Busca términos completos (palabras enteras), del más largo al más corto, sin contar dos veces el mismo pedazo. */
function buscarTerminos(normalizado: string, clases: ClaseTermino[], filtro?: (t: Termino) => boolean): Termino[] {
  let resto = ` ${normalizado} `;
  const hallados: Termino[] = [];
  for (const t of TERMINOS) {
    if (!clases.includes(t.clase) || (filtro && !filtro(t))) continue;
    const aguja = ` ${t.texto} `;
    let i = resto.indexOf(aguja);
    while (i >= 0) {
      hallados.push(t);
      resto = `${resto.slice(0, i)} ${'#'.repeat(t.texto.length)} ${resto.slice(i + aguja.length)}`;
      i = resto.indexOf(aguja);
    }
  }
  return hallados;
}

function abreviaturaAlFinal(normalizado: string): string | null {
  for (const a of ABREVIATURAS) {
    if (normalizado === a.texto || normalizado.endsWith(` ${a.texto}`)) return a.estado;
  }
  return null;
}

/** Estado de la ciudad que dio el dueño ("Puebla" → pue · "Zapopan, Jal." → jal). null si no se sabe con seguridad. */
export function estadoDeCiudad(ciudad: string | null | undefined): string | null {
  const n = normalizarLugar(ciudad);
  if (!n) return null;
  const estados = new Set(buscarTerminos(n, ['nombre', 'ciudad', 'zona']).map((t) => t.estado));
  const porAbreviatura = abreviaturaAlFinal(n);
  if (porAbreviatura) estados.add(porAbreviatura);
  return estados.size === 1 ? [...estados][0] : null;
}

/** Estado de un código postal mexicano por sus dos primeros dígitos. */
export function estadoDeCp(cp: string): string | null {
  if (!/^\d{5}$/.test(cp)) return null;
  const prefijo = Number(cp.slice(0, 2));
  return ESTADOS.find((e) => prefijo >= e.cp[0] && prefijo <= e.cp[1])?.clave ?? null;
}

const INICIO_CALLE_O_COLONIA =
  /^(col|colonia|fracc|fraccionamiento|barrio|bo|unidad|u hab|conjunto|residencial|privada|priv|calle|c|av|avenida|blvd|boulevard|calz|calzada|carretera|carr|km|mz|manzana|lt|lote|local|int|interior|edificio|edif|piso|plaza|esquina|esq|entre|zona|sector|ejido|rancho|paraje|pueblo|cerrada|circuito|prolongacion|prol|andador|callejon)\b/;
const PAIS = /^(mexico|mx|republica mexicana|estados unidos mexicanos)$/;

/** Estados que se desprenden de una dirección: por su código postal, por lo que dice al final y por ciudades grandes. */
export function estadosDeDireccion(direccion: string): { cp: string | null; estados: string[] } {
  const estados = new Set<string>();
  const cps = [...direccion.matchAll(/(?<![#\d])(\d{5})(?!\d)/g)].map((m) => m[1]);
  const cp = cps.length > 0 ? cps[cps.length - 1] : null;
  const porCp = cp ? estadoDeCp(cp) : null;
  if (porCp) estados.add(porCp);

  const segmentos = direccion
    .split(/[,;\n]/)
    .map((s) => normalizarLugar(s).replace(/\b\d+[a-z]?\b/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  while (segmentos.length > 0 && PAIS.test(segmentos[segmentos.length - 1])) segmentos.pop();

  const final = segmentos[segmentos.length - 1] ?? '';
  if (final && !(segmentos.length > 1 && INICIO_CALLE_O_COLONIA.test(final))) {
    const porAbreviatura = abreviaturaAlFinal(final);
    if (porAbreviatura) estados.add(porAbreviatura);
    else {
      const enFinal = new Set(buscarTerminos(final, ['nombre', 'ciudad']).map((t) => t.estado));
      if (enFinal.size === 1) estados.add([...enFinal][0]);
    }
  }
  // Ciudades grandes en medio ("…, Zapopan, Jal."). La calle (primer pedazo) y la colonia no cuentan:
  // "Col. Puebla" es una colonia de la Ciudad de México.
  for (const s of segmentos.slice(1, -1)) {
    if (INICIO_CALLE_O_COLONIA.test(s)) continue;
    const t = TERMINOS.find((x) => x.clase === 'ciudad' && x.texto === s);
    if (t) estados.add(t.estado);
  }
  return { cp, estados: [...estados] };
}

function mencionaCiudad(direccion: string, ciudad: string): boolean {
  const c = normalizarLugar(ciudad);
  if (!c) return false;
  const segmentos = direccion.split(/[,;\n]/).map(normalizarLugar).filter(Boolean);
  return segmentos.slice(segmentos.length > 1 ? 1 : 0).some((s) => !INICIO_CALLE_O_COLONIA.test(s) && ` ${s} `.includes(` ${c} `));
}

export interface RevisionDireccion {
  /** si = cuadra con su ciudad · no = la contradice · no_se = no hay cómo saberlo (se usa si la fuente es suya). */
  coincide: 'si' | 'no' | 'no_se';
  /** Estado al que apunta la dirección, si la contradice. */
  estadoDireccion: string | null;
}

/** ¿La dirección cuadra con la ciudad que dio el dueño? */
export function revisarDireccion(direccion: string | null | undefined, ciudad: string | null | undefined): RevisionDireccion {
  if (!direccion || !direccion.trim()) return { coincide: 'no_se', estadoDireccion: null };
  const estadoCiudad = estadoDeCiudad(ciudad);
  const { estados } = estadosDeDireccion(direccion);
  if (estadoCiudad && estados.length > 0) {
    const ajeno = estados.find((e) => e !== estadoCiudad);
    return ajeno ? { coincide: 'no', estadoDireccion: ajeno } : { coincide: 'si', estadoDireccion: null };
  }
  if (ciudad && mencionaCiudad(direccion, ciudad)) return { coincide: 'si', estadoDireccion: null };
  return { coincide: 'no_se', estadoDireccion: null };
}

/* ═══════════════════════════ ¿La ficha de Google es suya? ═══════════════════════════ */

export interface FichaRevisada {
  /** La ficha, solo si es suya. */
  ficha: LecturaFichaGoogle | null;
  /** Una ficha que se leyó pero NO se pudo confirmar como suya (lo que se copió de ella tampoco se usa). */
  ajena: LecturaFichaGoogle | null;
  por: 'activo' | 'captura' | 'revision' | 'telefono' | 'pagina' | 'enlace_de_su_pagina' | null;
}

/**
 * Por qué la revisión (carril C) ya la confirmó como suya: "enlace del dueño", "su página la enlaza", "teléfono",
 * "página", "tu captura"… Un parecido de nombre nunca cuenta.
 */
function confirmadaPorRevision(g: LecturaFichaGoogle): boolean {
  const por = (g as { confirmadaPor?: unknown }).confirmadaPor;
  if (!Array.isArray(por)) return false;
  return por.some((x) => typeof x === 'string' && x.trim().length > 0 && !/^nombre/i.test(x.trim()));
}

function mismaFicha(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const limpia = (u: string) => u.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '');
  if (limpia(a) === limpia(b)) return true;
  const llave = (u: string) => /[?&](?:cid|query_place_id|place_id)=([^&#]+)/i.exec(u)?.[1]?.toLowerCase() ?? /!1s(0x[0-9a-f]+:0x[0-9a-f]+)/i.exec(u)?.[1]?.toLowerCase() ?? null;
  const ka = llave(a);
  return Boolean(ka && ka === llave(b));
}

/** Teléfonos de 10 dígitos escritos en un texto del dueño. */
function telefonosEnTexto(texto: string): string[] {
  return [...texto.matchAll(/\+?\d[\d\s().-]{8,}\d/g)].map((m) => diezDigitos(m[0])).filter((t): t is string => Boolean(t));
}

/**
 * Decide si la ficha de Google leída es del negocio. Un nombre parecido NUNCA basta: tiene que ser un activo
 * que el dueño confirmó, una captura que él mandó, la ficha que enlaza su propia página, o coincidir por
 * teléfono o por página con lo que él dio (no con lo que se copió de la misma ficha).
 */
export function revisarFichaGoogle(ctx: {
  negocio: FilaNegocio;
  activos: Activo[];
  lecturas: Lecturas;
  hilo?: { autor: string; texto: string }[];
}): FichaRevisada {
  const g = ctx.lecturas.google;
  if (!g) return { ficha: null, ajena: null, por: null };
  if (g.comoSeLeyo === 'captura') return { ficha: g, ajena: null, por: 'captura' };

  const busqueda = (g as { busqueda?: unknown }).busqueda;
  const salioDeBusqueda = typeof busqueda === 'string' && busqueda.trim().length > 0;
  const activosMaps = ctx.activos.filter((a) => a.tipo === 'google_maps' && a.confirmado === 'si');
  if (activosMaps.length > 0 && (!salioDeBusqueda || activosMaps.some((a) => mismaFicha(a.url, g.url)))) {
    return { ficha: g, ajena: null, por: 'activo' };
  }
  // La revisión ya la confirmó (por su enlace, su página, su teléfono o su captura): mismo criterio que Redes y Google.
  if (confirmadaPorRevision(g)) return { ficha: g, ajena: null, por: 'revision' };

  const sitio = ctx.lecturas.sitio as (Lecturas['sitio'] & { urlFinal?: string | null; mapas?: unknown }) | undefined;
  const telFicha = diezDigitos(g.telefono);
  if (telFicha) {
    const textoDueno = [ctx.negocio.frase, ...(ctx.hilo ?? []).filter((m) => m.autor === 'dueno').map((m) => m.texto)].join('\n');
    const suyos = new Set(
      [ctx.negocio.whatsapp, sitio?.whatsapp, ...(sitio?.telefonos ?? [])].map(diezDigitos).filter((t): t is string => Boolean(t)),
    );
    for (const t of telefonosEnTexto(textoDueno)) suyos.add(t);
    if (suyos.has(telFicha)) return { ficha: g, ajena: null, por: 'telefono' };
  }

  const sitiosConfirmados = ctx.activos.filter((a) => a.tipo === 'sitio' && a.confirmado === 'si');
  const hostFicha = hostDe(g.sitioWeb);
  if (hostFicha) {
    const hosts = new Set([...sitiosConfirmados.map((a) => a.url), sitio?.urlFinal, sitio?.url].map(hostDe).filter(Boolean));
    if (hosts.has(hostFicha)) return { ficha: g, ajena: null, por: 'pagina' };
  }

  if (!salioDeBusqueda && sitiosConfirmados.length > 0 && Array.isArray(sitio?.mapas) && sitio.mapas.length > 0) {
    return { ficha: g, ajena: null, por: 'enlace_de_su_pagina' };
  }
  return { ficha: null, ajena: g, por: null };
}

/** ¿Este dato del perfil es el que la revisión copió de una ficha ajena? */
export function copiadoDeFichaAjena(campo: 'direccion' | 'telefono' | 'horario', valor: string | null | undefined, ajena: LecturaFichaGoogle | null): boolean {
  if (!ajena || !valor || !valor.trim()) return false;
  if (campo === 'telefono') {
    const a = diezDigitos(valor);
    return Boolean(a && a === diezDigitos(ajena.telefono));
  }
  if (campo === 'horario') {
    const h = (ajena.horario ?? []).join('; ');
    return Boolean(h) && normalizarLugar(h) === normalizarLugar(valor);
  }
  const d = normalizarLugar(ajena.direccion);
  return Boolean(d) && normalizarLugar(valor) === d;
}

/** De dónde dice la revisión que salió un dato del perfil ("ficha", "sitio", "facebook"); null si no lo anotó. */
export function origenDelPerfil(lecturas: Lecturas, campo: 'direccion' | 'telefono' | 'horario'): string | null {
  const o = lecturas.origenPerfil;
  if (!o || typeof o !== 'object') return null;
  const v = (o as Record<string, unknown>)[campo];
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

/**
 * El dato del perfil, solo si se puede usar como del negocio: no si se copió de una ficha ajena (igual al de
 * ella) ni si la revisión anotó que salió de una ficha que hoy no está confirmada como suya.
 */
export function datoDelPerfil(
  campo: 'direccion' | 'telefono' | 'horario',
  valor: string | null | undefined,
  revisada: FichaRevisada,
  lecturas: Lecturas,
): string | null {
  const v = valor?.trim();
  if (!v) return null;
  if (copiadoDeFichaAjena(campo, v, revisada.ajena)) return null;
  if (origenDelPerfil(lecturas, campo) === 'ficha' && !revisada.ficha) return null;
  return v;
}

/* ═══════════════════════════ Candado para los textos ═══════════════════════════ */

export interface DatosUbicacion {
  /** La que dio el dueño. */
  ciudad: string | null;
  /** Ya revisada (null si no hay o se descartó). */
  direccion: string | null;
  /** Confirmados: WhatsApp y teléfono. */
  telefonos: (string | null | undefined)[];
  /** Confirmado. */
  horario: string[];
  /** Lo que el dueño sí dijo (frase, qué vende, plática…): ahí un lugar mencionado sí vale. */
  textoConfirmado?: string;
  /**
   * Al volver a dibujar una página ya guardada (sin la plática a la mano): solo se quita lo que de plano
   * contradice (otro estado, una calle sin dirección confirmada, "Visítanos" sin dirección).
   */
  soloContradicciones?: boolean;
}

export type ProblemaUbicacion = 'lugar' | 'direccion' | 'visita' | 'telefono' | 'horario';

const CALLE_CON_MAYUSCULA = /\b(?:Calle|Av\.|Avenida|Blvd\.?|Boulevard|Calz\.|Calzada|Carretera|Col\.|Colonia|Fracc\.|Fraccionamiento|Privada|Priv\.|Cerrada|Circuito|Prolongación|Prol\.|Andador|Callejón)\s+[A-ZÁÉÍÓÚÑ0-9]/;
const CODIGO_POSTAL = /\bC\.\s?P\.?\s?\d{5}\b/i;
const CALLE_ABREVIADA = /\bC\.\s?\d{1,3}\b/;
const ESQUINA = /\b(?:esquina con|esq\.)\s+[A-ZÁÉÍÓÚÑ]/i;
const PATRON_DIRECCION = [CALLE_CON_MAYUSCULA, /#\s?\d+/, CODIGO_POSTAL, CALLE_ABREVIADA, ESQUINA, /\bentre (?:las )?calles\b/i];
const PATRON_VISITA = /\b(visitanos|visitenos|ven a vernos|ven a visitarnos|ven a conocernos|pasa a vernos|te esperamos en)\b/;
const PATRON_HORARIO = [
  /\b\d{1,2}(?::\d{2})?\s?(?:am|pm|hrs?|horas)\b/,
  /\b\d{1,2}:\d{2}\b/,
  /\b(?:lunes|martes|miercoles|jueves|viernes|sabados?|domingos?) (?:a|al|y) (?:lunes|martes|miercoles|jueves|viernes|sabados?|domingos?)\b/,
];

/**
 * ¿El texto afirma algo de ubicación o contacto que no está confirmado? Devuelve qué (o null si está bien).
 *  - lugar: menciona una ciudad o estado que no es el del dueño ni algo que él dijo;
 *  - direccion: escribe calle, colonia, número o código postal que no son los de su dirección confirmada;
 *  - visita: invita a ir ("Visítanos") sin dirección confirmada;
 *  - telefono / horario: números de teléfono u horas que no son los confirmados.
 */
export function problemaDeUbicacion(texto: string | null | undefined, d: DatosUbicacion): ProblemaUbicacion | null {
  const crudo = (texto ?? '').trim();
  if (!crudo) return null;
  const t = normalizarLugar(crudo);
  const confirmado = ` ${normalizarLugar(d.textoConfirmado ?? '')} `;
  const ciudadDueno = normalizarLugar(d.ciudad);
  const estadoDueno = estadoDeCiudad(d.ciudad);

  for (const lugar of buscarTerminos(t, ['nombre', 'ciudad'], (x) => !NO_EN_TEXTO.has(x.texto))) {
    if (lugar.texto === ciudadDueno || confirmado.includes(` ${lugar.texto} `)) continue;
    // "Puebla" o "CDMX" para un negocio de ahí sí vale; otra ciudad del mismo estado, solo si el dueño la dijo.
    if (estadoDueno && lugar.estado === estadoDueno && (lugar.clase === 'nombre' || d.soloContradicciones)) continue;
    if (d.soloContradicciones && !estadoDueno) continue;
    return 'lugar';
  }

  if (PATRON_DIRECCION.some((p) => p.test(crudo))) {
    const calle = normalizarLugar(d.direccion?.split(/[,;\n]/)[0] ?? '');
    if (!calle || !t.includes(calle)) return 'direccion';
  }
  if (!d.direccion && PATRON_VISITA.test(t)) return 'visita';
  if (d.soloContradicciones) return null;

  const confirmados = d.telefonos.map(diezDigitos).filter((x): x is string => Boolean(x));
  for (const m of crudo.matchAll(/\+?\d[\d\s().-]{6,}\d/g)) {
    const digitos = m[0].replace(/\D/g, '');
    if (digitos.length < 8) continue;
    const ultimos = digitos.slice(-8);
    if (!confirmados.some((c) => c.endsWith(ultimos))) return 'telefono';
  }

  const conHoras = crudo.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\./g, '');
  const horario = d.horario.join(' ').toLowerCase();
  for (const p of PATRON_HORARIO) {
    const m = p.exec(conHoras);
    if (!m) continue;
    if (!horario.trim()) return 'horario';
    if ((m[0].match(/\d+/g) ?? []).some((n) => !horario.includes(n))) return 'horario';
  }
  return null;
}

const ABREVIATURA_ANTES_DE_PUNTO = /^(c|col|av|no|n[uú]m|blvd|calz|fracc|priv|prol|esq|lic|dr|dra|sr|sra|srita|mtro|mtra|ing|arq|int|ext|mz|lt|edo|m[eé]x|cd|sta|sto|gral|pte|ote|nte)$/i;

/** Parte un texto en oraciones sin cortar en "C. 77" ni en "Col. Centro". */
function oraciones(t: string): string[] {
  const partes: string[] = [];
  let inicio = 0;
  const fin = /[.!?…]+(?=\s+[A-ZÁÉÍÓÚÑ¿¡"“]|\s*$)/g;
  let m: RegExpExecArray | null;
  while ((m = fin.exec(t))) {
    const ultimaPalabra = /(\S+)$/.exec(t.slice(inicio, m.index))?.[1] ?? '';
    if (m[0] === '.' && ABREVIATURA_ANTES_DE_PUNTO.test(ultimaPalabra)) continue;
    const corte = m.index + m[0].length;
    partes.push(t.slice(inicio, corte));
    inicio = corte;
  }
  if (inicio < t.length) partes.push(t.slice(inicio));
  return partes;
}

/** Quita las oraciones que tienen un problema de ubicación; null si no queda nada. */
export function sinOracionesConProblema(texto: string | null | undefined, d: DatosUbicacion): string | null {
  const t = (texto ?? '').trim();
  if (!t) return null;
  if (!problemaDeUbicacion(t, d)) return t;
  const quedan = oraciones(t)
    .filter((o) => !problemaDeUbicacion(o, d))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
  return quedan.length >= 3 ? quedan : null;
}

/* ═══════════════════════════ Datos que el dueño escribió en su comentario ═══════════════════════════ */

export type DatoDelComentario = 'direccion' | 'whatsapp' | 'telefono' | 'horario';

const PIDE_QUITAR = /\b(quita|quitar|quitale|quitalo|quitala|quitalos|borra|borrar|borrale|elimina|eliminar|oculta|ocultar|no pongas|no pongan|no aparezca|no salga)\b/;
/** En un comentario escrito de prisa ("estamos en calle reforma 10"): palabra de calle y un número cerca. */
const CALLE_EN_MINUSCULAS = /\b(?:calle|av|avenida|blvd|boulevard|bulevar|calz|calzada|carretera|col|colonia|fracc|fraccionamiento|prolongacion|prol|callejon) [a-z0-9 ]{0,30}?\d/;
const DIRECCION_EN_COMENTARIO = [CALLE_CON_MAYUSCULA, CODIGO_POSTAL, CALLE_ABREVIADA, ESQUINA];
const HORA_DE_RELOJ = [
  /\b\d{1,2}:\d{2}\b/,
  /\b\d{1,2}\s?(?:am|pm)\b/,
  /\b(?:lunes|martes|miercoles|jueves|viernes|sabados?|domingos?) (?:a|al|y) (?:lunes|martes|miercoles|jueves|viernes|sabados?|domingos?)\b/,
];

/** Hasta 28 letras desde donde empieza, sin cortar palabras ni pasar de la coma: "av reforma 10 col centro". */
function fragmentoDesde(texto: string, inicio: number): string {
  const resto = (texto.slice(inicio, inicio + 28).split(/[,;\n]/)[0] ?? '').trim();
  return resto.length >= 28 ? resto.replace(/\s+\S*$/, '') : resto;
}

/**
 * Datos de ubicación o contacto que el dueño escribió en su comentario de «Hazlo de nuevo» ("pon que estamos
 * en Av. Reforma 10", "abrimos de 9:00 a 19:00") y que todavía no están guardados en sus datos. La página solo
 * usa datos guardados (al volver a dibujarse quitaría los demás), así que se le pide confirmarlos en el chat,
 * donde se guardan. Lo que ya escribió en esa plática no cuenta: ahí ya lo tienen. Si pide quitar algo, tampoco.
 */
export function datosDelComentarioSinGuardar(
  comentario: string | null | undefined,
  d: DatosUbicacion,
  platica: readonly string[] = [],
): DatoDelComentario[] {
  const texto = (comentario ?? '').trim();
  if (!texto) return [];
  const enPlatica = ` ${normalizarLugar(platica.join(' \n '))} `;
  const digitosPlatica = platica.map((x) => x.replace(/\D/g, ''));
  const yaLoDijo = (fragmento: string) => {
    const f = normalizarLugar(fragmento);
    return f.length >= 4 && enPlatica.includes(` ${f} `);
  };
  const confirmados = d.telefonos.map(diezDigitos).filter((x): x is string => Boolean(x));
  const calle = normalizarLugar(d.direccion?.split(/[,;\n]/)[0] ?? '');
  const horario = d.horario.join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  const faltan = new Set<DatoDelComentario>();
  for (const o of oraciones(texto)) {
    const n = normalizarLugar(o);
    if (PIDE_QUITAR.test(n)) continue;

    const conMayuscula = DIRECCION_EN_COMENTARIO.map((p) => p.exec(o)).find((m): m is RegExpExecArray => Boolean(m));
    const enMinusculas = conMayuscula ? null : CALLE_EN_MINUSCULAS.exec(n);
    if (conMayuscula || enMinusculas) {
      const fragmento = conMayuscula ? fragmentoDesde(o, conMayuscula.index) : fragmentoDesde(n, enMinusculas!.index);
      if (!(calle && n.includes(calle)) && !yaLoDijo(fragmento)) faltan.add('direccion');
    }

    for (const m of o.matchAll(/\+?\d[\d\s().-]{6,}\d/g)) {
      const digitos = m[0].replace(/\D/g, '');
      if (digitos.length < 8 || /^\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}$/.test(m[0].trim())) continue; // "20-12-2026" es una fecha
      const ultimos = digitos.slice(-8);
      if (confirmados.some((c) => c.endsWith(ultimos)) || digitosPlatica.some((x) => x.includes(ultimos))) continue;
      faltan.add(/whats|\bwa\b|wasap|guasap/.test(n) ? 'whatsapp' : 'telefono');
    }

    const conHoras = o.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\./g, '');
    for (const p of HORA_DE_RELOJ) {
      const m = p.exec(conHoras);
      if (!m) continue;
      const numeros = m[0].match(/\d+/g) ?? [];
      // Con horario guardado solo cuentan horas distintas ("Lun a Sáb" y "lunes a sábado" son lo mismo).
      const distinto = horario.trim() ? numeros.some((x) => !horario.includes(x)) : true;
      if (distinto && !yaLoDijo(m[0])) faltan.add('horario');
      break;
    }
  }
  return [...faltan];
}

/* ═══════════════════════════ Al volver a dibujar una página guardada ═══════════════════════════ */

/**
 * Lo mismo, para una página que ya estaba guardada (o publicada) antes de este candado: si su dirección
 * contradice la ciudad del dueño, o un texto afirma otro estado, una calle sin dirección confirmada o
 * "Visítanos" sin dirección, eso ya no se muestra. Así se corrige sola en cuanto se vuelve a dibujar.
 * Si no hay nada que corregir, devuelve el mismo contenido.
 */
export function sanearUbicacionLanding(contenido: ContenidoLanding, negocio: Pick<FilaNegocio, 'ciudad'>): ContenidoLanding {
  const revision = revisarDireccion(contenido.contacto.direccion, negocio.ciudad);
  const direccion = revision.coincide === 'no' ? null : contenido.contacto.direccion;
  const d: DatosUbicacion = { ciudad: negocio.ciudad, direccion, telefonos: [], horario: [], soloContradicciones: true };
  const mal = (t: string | null | undefined) => problemaDeUbicacion(t, d) !== null;
  const textos = [
    contenido.seo.titulo,
    contenido.seo.descripcion,
    contenido.heroe.etiqueta,
    contenido.heroe.titular,
    contenido.heroe.subtitulo,
    contenido.queHacemos.titulo,
    contenido.queHacemos.introduccion,
    ...contenido.queHacemos.puntos.flatMap((p) => [p.titulo, p.descripcion]),
    ...contenido.preguntasFrecuentes.items.flatMap((f) => [f.pregunta, f.respuesta]),
    contenido.contacto.titulo,
    contenido.contacto.textoInvitacion,
  ];
  if (revision.coincide !== 'no' && !textos.some(mal)) return contenido;

  const sinMal = (t: string, alterno: string) => sinOracionesConProblema(t, d) ?? alterno;
  const nombre = contenido.nombre?.trim() || contenido.heroe.titular;
  return {
    ...contenido,
    seo: { titulo: sinMal(contenido.seo.titulo, nombre), descripcion: sinMal(contenido.seo.descripcion, nombre) },
    heroe: {
      ...contenido.heroe,
      etiqueta: mal(contenido.heroe.etiqueta) ? null : contenido.heroe.etiqueta,
      titular: mal(contenido.heroe.titular) ? nombre : contenido.heroe.titular,
      subtitulo: sinMal(contenido.heroe.subtitulo, 'Escríbenos y con gusto te atendemos.'),
    },
    queHacemos: {
      ...contenido.queHacemos,
      titulo: mal(contenido.queHacemos.titulo) ? '¿Por qué elegirnos?' : contenido.queHacemos.titulo,
      introduccion: sinMal(contenido.queHacemos.introduccion, 'Cuéntanos qué necesitas y te respondemos con gusto.'),
      puntos: contenido.queHacemos.puntos.filter((p) => !mal(p.titulo) && !mal(p.descripcion)),
    },
    preguntasFrecuentes: {
      ...contenido.preguntasFrecuentes,
      items: contenido.preguntasFrecuentes.items.filter((f) => !mal(f.pregunta) && !mal(f.respuesta)),
    },
    contacto: {
      ...contenido.contacto,
      titulo: mal(contenido.contacto.titulo) ? '¿Hablamos?' : contenido.contacto.titulo,
      textoInvitacion: sinMal(contenido.contacto.textoInvitacion, 'Escríbenos y con gusto te atendemos.'),
      direccion,
      mostrarMapa: contenido.contacto.mostrarMapa && Boolean(direccion),
      urlMapa: direccion ? contenido.contacto.urlMapa : null,
    },
  };
}
