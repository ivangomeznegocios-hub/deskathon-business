/**
 * Catálogo de fuentes empaquetadas en `recursos/fuentes/` (carril E).
 * - `.woff` para satori, opentype.js y pdf-lib (convertido a TTF en memoria).
 * - `.woff2` para la landing pública (carril D: `/recursos/fuentes/<archivo>`).
 */
import { inflateSync } from 'node:zlib';
import { hayRecurso, leerRecurso } from '../nucleo/recursos';

export type EstiloFuente = 'serif' | 'sans' | 'display' | 'manuscrita' | 'pixel';

export interface InfoFuente {
  familia: string;
  slug: string;
  estilo: EstiloFuente;
  descripcion: string;
  giros: string[];
  pesos: (400 | 700)[];
  soloTitulos: boolean;
  woff: { 400: string; 700: string };
  woff2: { 400: string; 700: string };
}

function definirFuente(
  familia: string,
  slug: string,
  estilo: EstiloFuente,
  descripcion: string,
  giros: string[],
  opciones: { solo400?: boolean; soloTitulos?: boolean } = {},
): InfoFuente {
  const pesos: (400 | 700)[] = opciones.solo400 ? [400] : [400, 700];
  const peso700 = opciones.solo400 ? 400 : 700;
  return {
    familia,
    slug,
    estilo,
    descripcion,
    giros,
    pesos,
    soloTitulos: Boolean(opciones.soloTitulos),
    woff: { 400: `${slug}-400.woff`, 700: `${slug}-${peso700}.woff` },
    woff2: { 400: `${slug}-400.woff2`, 700: `${slug}-${peso700}.woff2` },
  };
}

const LISTA_FUENTES: InfoFuente[] = [
  definirFuente('Playfair Display', 'playfair-display', 'serif', 'Editorial y elegante, ideal para marcas con toque artesanal o sofisticado.', [
    'pasteleria', 'estetica', 'ropa', 'cafeteria', 'restaurante', 'joyeria', 'bodas',
  ]),
  definirFuente('DM Serif Display', 'dm-serif-display', 'serif', 'Serif de alto contraste con presencia cálida para titulares memorables.', [
    'restaurante', 'cafeteria', 'ropa', 'estetica', 'consultoria', 'pasteleria',
  ], { solo400: true, soloTitulos: true }),
  definirFuente('Fraunces', 'fraunces', 'serif', 'Serif orgánica y expresiva, con personalidad artesanal y cercana.', [
    'pasteleria', 'cafeteria', 'restaurante', 'salud', 'artesania',
  ]),
  definirFuente('Lora', 'lora', 'serif', 'Serif contemporánea muy legible en títulos y textos medianos.', [
    'consultoria', 'salud', 'cafeteria', 'restaurante', 'educacion', 'editorial',
  ]),
  definirFuente('Libre Baskerville', 'libre-baskerville', 'serif', 'Clásica y confiable, transmite trayectoria y seriedad.', [
    'consultoria', 'despacho', 'inmobiliaria', 'restaurante', 'salud',
  ]),
  definirFuente('Plus Jakarta Sans', 'plus-jakarta-sans', 'sans', 'Moderna, limpia y amigable; excelente legibilidad en celular.', [
    'general', 'tecnologia', 'consultoria', 'salud', 'ropa', 'servicios',
  ]),
  definirFuente('Poppins', 'poppins', 'sans', 'Geométrica, alegre y muy clara para marcas dinámicas.', [
    'estetica', 'ropa', 'tecnologia', 'restaurante', 'musica', 'general',
  ]),
  definirFuente('Montserrat', 'montserrat', 'sans', 'Urbana y versátil, con fuerza en títulos y encabezados.', [
    'ropa', 'taller', 'musica', 'tecnologia', 'consultoria', 'estetica',
  ]),
  definirFuente('Inter', 'inter', 'sans', 'Ultra legible y profesional, pensada para lectura impecable.', [
    'tecnologia', 'consultoria', 'salud', 'taller', 'general',
  ]),
  definirFuente('Nunito', 'nunito', 'sans', 'Redondeada, cálida y muy cercana para negocios familiares y de trato directo.', [
    'pasteleria', 'salud', 'cafeteria', 'educacion', 'mascotas', 'general',
  ]),
  definirFuente('Quicksand', 'quicksand', 'sans', 'Ligera y amable, con trazos suaves que invitan a acercarse.', [
    'pasteleria', 'estetica', 'salud', 'cafeteria', 'infantil',
  ]),
  definirFuente('Raleway', 'raleway', 'sans', 'Estilizada y limpia, con aire moderno para moda y diseño.', [
    'ropa', 'estetica', 'arquitectura', 'consultoria', 'musica',
  ]),
  definirFuente('Josefin Sans', 'josefin-sans', 'sans', 'Geométrica con aire boutique y retro elegante.', [
    'cafeteria', 'ropa', 'estetica', 'pasteleria', 'musica',
  ]),
  definirFuente('Bebas Neue', 'bebas-neue', 'display', 'Mayúsculas condensadas de gran impacto para promociones, música y talleres.', [
    'musica', 'taller', 'restaurante', 'tecnologia', 'deporte', 'barberia',
  ], { solo400: true, soloTitulos: true }),
  definirFuente('Oswald', 'oswald', 'display', 'Condensada, firme y directa; destaca sin ocupar demasiado ancho.', [
    'taller', 'barberia', 'restaurante', 'musica', 'tecnologia', 'manufactura',
  ], { soloTitulos: true }),
  definirFuente('Pacifico', 'pacifico', 'manuscrita', 'Caligráfica retro y alegre, para acentos dulces y cercanos.', [
    'pasteleria', 'cafeteria', 'heladeria', 'regalos',
  ], { solo400: true, soloTitulos: true }),
  definirFuente('Caveat', 'caveat', 'manuscrita', 'Manuscrita natural, ideal para notas personales y toques artesanales.', [
    'pasteleria', 'cafeteria', 'artesania', 'regalos', 'restaurante',
  ], { soloTitulos: true }),
  definirFuente('Pixelify Sans', 'pixelify-sans', 'pixel', 'Tipografía pixel retro con acento divertido para tecnología y cultura geek.', [
    'tecnologia', 'impresion3d', 'videojuegos', 'musica',
  ], { soloTitulos: true }),
];

/** Mapa principal del catálogo: nombre exacto de familia → metadatos y archivos. */
export const FUENTES: Record<string, InfoFuente> = Object.fromEntries(
  LISTA_FUENTES.map((f) => [f.familia, f]),
);

export const FAMILIAS_CATALOGO: string[] = LISTA_FUENTES.map((f) => f.familia);
export const FAMILIAS_CUERPO: string[] = LISTA_FUENTES.filter((f) => !f.soloTitulos).map((f) => f.familia);

function normalizarClave(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

const INDICE_FUENTES = new Map<string, InfoFuente>();
for (const info of LISTA_FUENTES) {
  INDICE_FUENTES.set(normalizarClave(info.familia), info);
  INDICE_FUENTES.set(normalizarClave(info.slug), info);
}

/** Resuelve cualquier variante del nombre a una fuente existente del catálogo. */
export function resolverFuente(nombre: string | null | undefined, respaldo = 'Plus Jakarta Sans'): InfoFuente {
  if (nombre) {
    const exacta = FUENTES[nombre];
    if (exacta) return exacta;
    const porIndice = INDICE_FUENTES.get(normalizarClave(nombre));
    if (porIndice) return porIndice;
  }
  return FUENTES[respaldo] ?? FUENTES['Plus Jakarta Sans'];
}

/** Garantiza que la tipografía elegida para cuerpo sea legible en párrafos. */
export function resolverFuenteCuerpo(nombre: string | null | undefined): InfoFuente {
  const f = resolverFuente(nombre, 'Plus Jakarta Sans');
  if (f.soloTitulos) return FUENTES['Plus Jakarta Sans'];
  return f;
}

const cacheAb = new Map<string, ArrayBuffer>();
const cacheTtf = new Map<string, Uint8Array>();

export function leerFuenteWoff(familia: string, peso: 400 | 700 = 400): Uint8Array {
  const info = resolverFuente(familia);
  const archivo = info.woff[peso];
  const ruta = `fuentes/${archivo}`;
  if (!hayRecurso(ruta)) {
    return leerRecurso(`fuentes/${FUENTES['Plus Jakarta Sans'].woff[peso]}`);
  }
  return leerRecurso(ruta);
}

export function leerFuenteArrayBuffer(familia: string, peso: 400 | 700 = 400): ArrayBuffer {
  const info = resolverFuente(familia);
  const clave = `${info.slug}-${peso}`;
  let ab = cacheAb.get(clave);
  if (!ab) {
    const bytes = leerFuenteWoff(info.familia, peso);
    const copia = new Uint8Array(bytes.byteLength);
    copia.set(bytes);
    ab = copia.buffer;
    cacheAb.set(clave, ab);
  }
  return ab;
}

/**
 * Descomprime WOFF1 a SFNT (TTF/OTF) en JavaScript puro para que `@pdf-lib/fontkit`
 * pueda incrustar cualquier fuente del catálogo con soporte completo de acentos y ñ.
 */
export function woffATtf(woff: Uint8Array): Uint8Array {
  const view = new DataView(woff.buffer, woff.byteOffset, woff.byteLength);
  if (woff.byteLength < 44 || view.getUint32(0, false) !== 0x774f4646) {
    return woff;
  }
  const flavor = view.getUint32(4, false);
  const numTables = view.getUint16(12, false);
  const totalSfntSize = view.getUint32(16, false);

  const out = new Uint8Array(totalSfntSize);
  const outView = new DataView(out.buffer);

  let entrySelector = 0;
  let searchRange = 1;
  while (searchRange * 2 <= numTables) {
    searchRange *= 2;
    entrySelector++;
  }
  searchRange *= 16;
  const rangeShift = numTables * 16 - searchRange;

  outView.setUint32(0, flavor, false);
  outView.setUint16(4, numTables, false);
  outView.setUint16(6, searchRange, false);
  outView.setUint16(8, entrySelector, false);
  outView.setUint16(10, rangeShift, false);

  let dataOffset = 12 + numTables * 16;
  for (let i = 0; i < numTables; i++) {
    const entryPos = 44 + i * 20;
    const tag = view.getUint32(entryPos, false);
    const offset = view.getUint32(entryPos + 4, false);
    const compLength = view.getUint32(entryPos + 8, false);
    const origLength = view.getUint32(entryPos + 12, false);
    const origChecksum = view.getUint32(entryPos + 16, false);

    const raw = woff.subarray(offset, offset + compLength);
    const tableData = compLength < origLength ? new Uint8Array(inflateSync(raw)) : raw;

    const outEntry = 12 + i * 16;
    outView.setUint32(outEntry, tag, false);
    outView.setUint32(outEntry + 4, origChecksum, false);
    outView.setUint32(outEntry + 8, dataOffset, false);
    outView.setUint32(outEntry + 12, origLength, false);

    out.set(tableData, dataOffset);
    dataOffset += (origLength + 3) & ~3;
  }
  return out;
}

export function leerFuenteTtf(familia: string, peso: 400 | 700 = 400): Uint8Array {
  const info = resolverFuente(familia);
  const clave = `${info.slug}-${peso}`;
  let ttf = cacheTtf.get(clave);
  if (!ttf) {
    ttf = woffATtf(leerFuenteWoff(info.familia, peso));
    cacheTtf.set(clave, ttf);
  }
  return ttf;
}

export interface FuenteSatori {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 700;
  style: 'normal';
}

/** Prepara el arreglo de fuentes para satori (pesos 400 y 700 por familia + respaldo). */
export function cargarFuentesSatori(familias: (string | null | undefined)[]): FuenteSatori[] {
  const unicas = new Map<string, InfoFuente>();
  for (const nombre of familias) {
    const info = resolverFuente(nombre);
    unicas.set(info.familia, info);
  }
  if (!unicas.has('Plus Jakarta Sans')) {
    unicas.set('Plus Jakarta Sans', FUENTES['Plus Jakarta Sans']);
  }

  const resultado: FuenteSatori[] = [];
  for (const info of unicas.values()) {
    resultado.push({
      name: info.familia,
      data: leerFuenteArrayBuffer(info.familia, 400),
      weight: 400,
      style: 'normal',
    });
    resultado.push({
      name: info.familia,
      data: leerFuenteArrayBuffer(info.familia, 700),
      weight: 700,
      style: 'normal',
    });
  }
  return resultado;
}

/** Sugerencia determinista de par tipográfico según el giro del negocio. */
export function parTipograficoPorGiro(giro: string | null | undefined): { titulos: string; cuerpo: string } {
  const g = normalizarClave(giro ?? '');
  if (/pastel|repost|panad|postre|dulce|boda/.test(g)) return { titulos: 'Playfair Display', cuerpo: 'Nunito' };
  if (/cafe|tostad|te|bistro/.test(g)) return { titulos: 'Fraunces', cuerpo: 'Plus Jakarta Sans' };
  if (/restaur|taco|cocin|comida|marisc|pizza|hamburg/.test(g)) return { titulos: 'DM Serif Display', cuerpo: 'Plus Jakarta Sans' };
  if (/estet|salon|belleza|unas|spa|maquill/.test(g)) return { titulos: 'Playfair Display', cuerpo: 'Quicksand' };
  if (/barber|taller|mecanic|herrer|carpint|maquil|manuf|industr/.test(g)) return { titulos: 'Oswald', cuerpo: 'Inter' };
  if (/ropa|moda|boutiq|joyer|calzad/.test(g)) return { titulos: 'Josefin Sans', cuerpo: 'Raleway' };
  if (/music|guitarr|audio|sonido|estudio/.test(g)) return { titulos: 'Bebas Neue', cuerpo: 'Montserrat' };
  if (/3d|tecnol|softw|electr|comput|digital/.test(g)) return { titulos: 'Montserrat', cuerpo: 'Inter' };
  if (/salud|dental|medic|nutric|psicol|fisio|veterin|bienest|yoga|gimn/.test(g)) return { titulos: 'Lora', cuerpo: 'Plus Jakarta Sans' };
  if (/consult|despach|contab|legal|abog|inmobil|arquit|agenc/.test(g)) return { titulos: 'Libre Baskerville', cuerpo: 'Inter' };
  return { titulos: 'Poppins', cuerpo: 'Plus Jakarta Sans' };
}
