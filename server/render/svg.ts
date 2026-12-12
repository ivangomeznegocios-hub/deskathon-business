/**
 * Conversión SVG → PNG / JPEG con `@resvg/resvg-wasm` + `jpeg-js`,
 * y conversión de texto a trazos SVG con `opentype.js` (carril E).
 * Todo en JavaScript puro y leyendo `recursos/wasm/resvg.wasm` con `leerRecurso`.
 */
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import jpeg from 'jpeg-js';
import opentype from 'opentype.js';
import { leerRecurso } from '../nucleo/recursos';
import { leerFuenteArrayBuffer, resolverFuente } from './fuentes';

let wasmListo: Promise<void> | null = null;

/** Inicializa `@resvg/resvg-wasm` una sola vez por proceso desde `recursos/wasm/resvg.wasm`. */
export async function iniciarResvg(): Promise<void> {
  if (!wasmListo) {
    wasmListo = (async () => {
      const bytes = leerRecurso('wasm/resvg.wasm');
      await initWasm(bytes);
    })();
  }
  await wasmListo;
}

/** Convierte un SVG en PNG nítido del ancho indicado. */
export async function svgAPng(svg: string, ancho: number): Promise<Uint8Array> {
  await iniciarResvg();
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: Math.max(16, Math.round(ancho)) },
  });
  const render = resvg.render();
  return new Uint8Array(render.asPng());
}

/** Convierte un SVG en JPEG de buena calidad (compone alfa sobre fondo blanco si hubiera transparencia). */
export async function svgAJpeg(svg: string, ancho: number, calidad = 86): Promise<Uint8Array> {
  await iniciarResvg();
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: Math.max(16, Math.round(ancho)) },
  });
  const render = resvg.render();
  const pixeles = render.pixels;
  const rgba = new Uint8Array(pixeles.length);
  for (let i = 0; i < pixeles.length; i += 4) {
    const a = pixeles[i + 3] / 255;
    if (a >= 0.999) {
      rgba[i] = pixeles[i];
      rgba[i + 1] = pixeles[i + 1];
      rgba[i + 2] = pixeles[i + 2];
      rgba[i + 3] = 255;
    } else {
      const inv = 1 - a;
      rgba[i] = Math.round(pixeles[i] * a + 255 * inv);
      rgba[i + 1] = Math.round(pixeles[i + 1] * a + 255 * inv);
      rgba[i + 2] = Math.round(pixeles[i + 2] * a + 255 * inv);
      rgba[i + 3] = 255;
    }
  }
  const codificado = jpeg.encode({ data: rgba, width: render.width, height: render.height }, calidad);
  return new Uint8Array(codificado.data);
}

const cacheOpentype = new Map<string, opentype.Font>();

function cargarOpentype(familia: string, peso: 400 | 700): opentype.Font {
  const info = resolverFuente(familia);
  const clave = `${info.slug}-${peso}`;
  let fuente = cacheOpentype.get(clave);
  if (!fuente) {
    const ab = leerFuenteArrayBuffer(info.familia, peso);
    fuente = opentype.parse(ab);
    cacheOpentype.set(clave, fuente);
  }
  return fuente;
}

export interface TrazoTexto {
  d: string;
  ancho: number;
  alto: number;
  xMin: number;
  yMin: number;
  xMax: number;
  yMax: number;
  lineaBase: number;
}

/** Un comando de ruta de `opentype.js` (M, L, C, Q o Z, en coordenadas absolutas). */
interface ComandoRuta {
  type: string;
  x?: number;
  y?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
}

/**
 * Escribe una ruta de `opentype.js` en forma compacta: coordenadas relativas, `decimales` cifras, sin ceros de sobra
 * y con `h`/`v` para las rectas. Cada punto se redondea en una cuadrícula fija (no contra el punto anterior), así el
 * error no se acumula a lo largo de la letra. Un logo con nombre largo pesa casi la mitad y cabe en la página, que
 * acepta logos de hasta 45 000 caracteres.
 */
export function rutaCompacta(comandos: readonly ComandoRuta[], decimales = 1): string {
  const p = 10 ** decimales;
  const q = (v: number | undefined) => Math.round((v ?? 0) * p);
  const txt = (k: number) => {
    const s = String(k / p);
    return s.startsWith('0.') ? s.slice(1) : s.startsWith('-0.') ? `-${s.slice(2)}` : s;
  };
  const nums = (ks: number[]) => ks.map((k, i) => (i > 0 && k >= 0 ? ` ${txt(k)}` : txt(k))).join('');
  let d = '';
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  for (const c of comandos) {
    if (c.type === 'Z') {
      d += 'z';
      cx = sx;
      cy = sy;
      continue;
    }
    const x = q(c.x);
    const y = q(c.y);
    if (c.type === 'M') {
      d += `m${nums([x - cx, y - cy])}`;
      sx = x;
      sy = y;
    } else if (c.type === 'L') {
      if (x === cx && y === cy) continue;
      d += y === cy ? `h${txt(x - cx)}` : x === cx ? `v${txt(y - cy)}` : `l${nums([x - cx, y - cy])}`;
    } else if (c.type === 'C') {
      d += `c${nums([q(c.x1) - cx, q(c.y1) - cy, q(c.x2) - cx, q(c.y2) - cy, x - cx, y - cy])}`;
    } else if (c.type === 'Q') {
      d += `q${nums([q(c.x1) - cx, q(c.y1) - cy, x - cx, y - cy])}`;
    } else {
      continue;
    }
    cx = x;
    cy = y;
  }
  return d;
}

/**
 * Quita lo que la letra no sabe dibujar (emojis, símbolos raros): sin esto salía un cuadrito vacío en el logo
 * ("Tacos ▯ El Primo"). También quita los espacios que queden dobles.
 */
export function soloConGlifo(texto: string, fuente: opentype.Font): string {
  const limpio = [...texto].filter((ch) => /\s/.test(ch) || fuente.charToGlyph(ch).index !== 0).join('');
  return limpio === texto ? texto : limpio.replace(/\s{2,}/g, ' ').trim();
}

/**
 * Convierte texto a trazos SVG (`d`) con `opentype.js` usando `charToGlyph` + kerning,
 * evitando errores de tablas GSUB avanzadas en algunas fuentes de Fontsource.
 * El SVG resultante no depende de ninguna fuente instalada en el equipo del dueño.
 */
export function textoATrazos(
  texto: string,
  familia: string,
  peso: 400 | 700,
  tamano: number,
  opciones: { tracking?: number; decimales?: number } = {},
): TrazoTexto {
  const fuente = cargarOpentype(familia, peso);
  texto = soloConGlifo(texto, fuente);
  const escala = tamano / fuente.unitsPerEm;
  const tracking = opciones.tracking ?? 0;
  const decimales = opciones.decimales ?? 1;

  const rutaTotal = new opentype.Path();
  let x = 0;
  let anterior: opentype.Glyph | null = null;

  for (const ch of texto) {
    const glifo = fuente.charToGlyph(ch);
    if (anterior) {
      x += fuente.getKerningValue(anterior, glifo) * escala;
    }
    const rutaGlifo = glifo.getPath(x, 0, tamano);
    for (const cmd of rutaGlifo.commands) {
      rutaTotal.commands.push(cmd);
    }
    const avance = (glifo.advanceWidth ?? fuente.unitsPerEm * 0.5) * escala;
    x += avance + tracking;
    anterior = glifo;
  }

  const caja = rutaTotal.getBoundingBox();
  const xMin = Number.isFinite(caja.x1) ? caja.x1 : 0;
  const yMin = Number.isFinite(caja.y1) ? caja.y1 : -tamano * 0.75;
  const xMax = Number.isFinite(caja.x2) ? caja.x2 : Math.max(1, x);
  const yMax = Number.isFinite(caja.y2) ? caja.y2 : tamano * 0.2;

  return {
    d: rutaCompacta(rutaTotal.commands, decimales),
    ancho: Math.max(1, xMax - xMin),
    alto: Math.max(1, yMax - yMin),
    xMin,
    yMin,
    xMax,
    yMax,
    lineaBase: -yMin,
  };
}

/** Convierte un SVG de texto a un `<path>` trasladado para centrarlo en `(cx, cy)` dentro de un `anchoMax`. */
export function pathTextoCentrado(
  texto: string,
  familia: string,
  peso: 400 | 700,
  tamanoDeseado: number,
  cx: number,
  cy: number,
  anchoMax: number,
  fill: string,
  tracking = 0,
): { svg: string; anchoFinal: number; altoFinal: number; escalaAplicada: number } {
  const trazo = textoATrazos(texto, familia, peso, tamanoDeseado, { tracking });
  const escala = trazo.ancho > anchoMax ? anchoMax / trazo.ancho : 1;
  const anchoFinal = trazo.ancho * escala;
  const altoFinal = trazo.alto * escala;
  const tx = cx - anchoFinal / 2 - trazo.xMin * escala;
  const ty = cy - altoFinal / 2 - trazo.yMin * escala;
  const transform =
    escala === 1
      ? `translate(${tx.toFixed(2)}, ${ty.toFixed(2)})`
      : `translate(${tx.toFixed(2)}, ${ty.toFixed(2)}) scale(${escala.toFixed(4)})`;
  return {
    svg: `<path d="${trazo.d}" fill="${fill}" transform="${transform}"/>`,
    anchoFinal,
    altoFinal,
    escalaAplicada: escala,
  };
}

/** Convierte un texto a `<path>` alineado a la izquierda en `(x, cy)` dentro de un `anchoMax`. */
export function pathTextoIzquierda(
  texto: string,
  familia: string,
  peso: 400 | 700,
  tamanoDeseado: number,
  x: number,
  cy: number,
  anchoMax: number,
  fill: string,
  tracking = 0,
): { svg: string; anchoFinal: number; altoFinal: number } {
  const trazo = textoATrazos(texto, familia, peso, tamanoDeseado, { tracking });
  const escala = trazo.ancho > anchoMax ? anchoMax / trazo.ancho : 1;
  const anchoFinal = trazo.ancho * escala;
  const altoFinal = trazo.alto * escala;
  const tx = x - trazo.xMin * escala;
  const ty = cy - altoFinal / 2 - trazo.yMin * escala;
  const transform =
    escala === 1
      ? `translate(${tx.toFixed(2)}, ${ty.toFixed(2)})`
      : `translate(${tx.toFixed(2)}, ${ty.toFixed(2)}) scale(${escala.toFixed(4)})`;
  return {
    svg: `<path d="${trazo.d}" fill="${fill}" transform="${transform}"/>`,
    anchoFinal,
    altoFinal,
  };
}

/**
 * Texto a trazos sobre un arco (para sellos). `radio` es el de la línea base: arriba las letras crecen
 * hacia afuera; abajo (`abajo: true`) se leen derechas y crecen hacia el centro. Centro en (0, 0).
 */
export function textoEnArco(
  texto: string,
  familia: string,
  peso: 400 | 700,
  tamano: number,
  opciones: { radio: number; abajo?: boolean; tracking?: number; fill: string; decimales?: number },
): { svg: string; grados: number } {
  const fuente = cargarOpentype(familia, peso);
  texto = soloConGlifo(texto, fuente);
  const escala = tamano / fuente.unitsPerEm;
  const tracking = opciones.tracking ?? 0;
  const glifos: { g: opentype.Glyph; ancho: number; kern: number }[] = [];
  let anterior: opentype.Glyph | null = null;
  for (const ch of texto) {
    const g = fuente.charToGlyph(ch);
    const kern = anterior ? fuente.getKerningValue(anterior, g) * escala : 0;
    glifos.push({ g, ancho: (g.advanceWidth ?? fuente.unitsPerEm * 0.5) * escala, kern });
    anterior = g;
  }
  const largo = glifos.reduce((s, x, i) => s + x.ancho + x.kern + (i < glifos.length - 1 ? tracking : 0), 0);
  const r = opciones.radio;
  const total = largo / r;
  let s = 0;
  const partes: string[] = [];
  for (let i = 0; i < glifos.length; i++) {
    const { g, ancho, kern } = glifos[i];
    s += kern;
    const centro = s + ancho / 2;
    const ang = opciones.abajo ? total / 2 - centro / r : -total / 2 + centro / r;
    const ruta = g.getPath(-ancho / 2, opciones.abajo ? r : -r, tamano);
    const d = rutaCompacta(ruta.commands, opciones.decimales ?? 1);
    if (d) partes.push(`<path d="${d}" fill="${opciones.fill}" transform="rotate(${((ang * 180) / Math.PI).toFixed(3)})"/>`);
    s += ancho + tracking;
  }
  return { svg: partes.join(''), grados: (total * 180) / Math.PI };
}
