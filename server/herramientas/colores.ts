/**
 * Colores: los que una página declara en su CSS, los dominantes de una imagen (JPEG, PNG o SVG) y su nombre.
 * Funciones puras (sin red). Carril C.
 */
import { decode as decodificarJpeg } from 'jpeg-js';
import { unzlibSync } from 'fflate';

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export function hexARgb(hex: string): Rgb | null {
  let h = hex.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.split('').map((c) => c + c).join('');
  if (/^[0-9a-f]{8}$/i.test(h)) h = h.slice(0, 6);
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
}

export function rgbAHex({ r, g, b }: Rgb): string {
  const d = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${d(r)}${d(g)}${d(b)}`.toUpperCase();
}

/** Luminancia relativa 0–1 (WCAG). */
export function luminancia({ r, g, b }: Rgb): number {
  const c = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

/** Contraste WCAG entre dos colores (1–21). */
export function contraste(a: string, b: string): number | null {
  const A = hexARgb(a);
  const B = hexARgb(b);
  if (!A || !B) return null;
  const [l1, l2] = [luminancia(A), luminancia(B)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Saturación 0–1 (HSL). */
export function saturacion({ r, g, b }: Rgb): number {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const l = (max + min) / 2;
  if (max === min) return 0;
  return l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min);
}

/** ¿Es un color "de marca"? (ni casi blanco, ni casi negro, ni gris). */
export function esColorDeMarca(hex: string): boolean {
  const c = hexARgb(hex);
  if (!c) return false;
  const l = luminancia(c);
  return l > 0.02 && l < 0.9 && saturacion(c) > 0.18;
}

/** Distancia simple entre colores (0–441). */
export function distancia(a: Rgb, b: Rgb): number {
  return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2);
}

const NOMBRADOS: Record<string, string> = {
  white: '#FFFFFF', black: '#000000', red: '#FF0000', blue: '#0000FF', green: '#008000', yellow: '#FFFF00', orange: '#FFA500',
  purple: '#800080', pink: '#FFC0CB', gray: '#808080', grey: '#808080', navy: '#000080', teal: '#008080', maroon: '#800000',
  gold: '#FFD700', brown: '#A52A2A', crimson: '#DC143C', coral: '#FF7F50', salmon: '#FA8072', tomato: '#FF6347',
};

/** Colores declarados en un CSS, del más usado al menos usado. Las variables con nombre de marca pesan más. */
/**
 * Colores que pone la plataforma o un botón ajeno, no el negocio: azul de Wix, azules de WordPress y Shopify,
 * y los colores de Facebook, WhatsApp, Instagram, YouTube y TikTok (de sus botones y widgets).
 */
const COLORES_AJENOS = new Set([
  '#116DFF', '#0C6EFC', '#3899EC', '#4EB7F5', '#2F5DFF', '#384AD3', '#2271B1', '#135E96', '#0073AA', '#007CBA', '#5C6AC4', '#008060', '#1877F2', '#3B5998', '#4267B2',
  '#25D366', '#128C7E', '#075E54', '#E1306C', '#C13584', '#833AB4', '#FD1D1D', '#F77737', '#FF0000', '#FE2C55', '#25F4EE', '#1DA1F2', '#0A66C2', '#E60023',
]);

export function coloresDeCss(css: string, max = 8): { hex: string; veces: number }[] {
  const cuenta = new Map<string, number>();
  const sumar = (hex: string | null, peso = 1) => {
    if (!hex) return;
    const h = rgbAHex(hexARgb(hex) ?? { r: 0, g: 0, b: 0 });
    if (!hexARgb(hex) || COLORES_AJENOS.has(h)) return;
    cuenta.set(h, (cuenta.get(h) ?? 0) + peso);
  };
  // Paleta del tema de Wix: --color_16 … --color_35 ("r,g,b"), que es la que eligió el negocio.
  for (const m of css.matchAll(/--color_(\d{1,2})\s*:\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*[;}]/g)) {
    const n = Number(m[1]);
    if (n < 11 || n > 35) continue;
    sumar(rgbAHex({ r: Number(m[2]), g: Number(m[3]), b: Number(m[4]) }), n >= 16 ? 4 : 1);
  }
  // Declaraciones de color: propiedad: valor;
  for (const m of css.matchAll(/(--[\w-]+|color|background(?:-color)?|border(?:-[a-z]+)?-color|border|fill|stroke|outline-color)\s*:\s*([^;}{]+)/gi)) {
    const prop = m[1].toLowerCase();
    const valor = m[2];
    const peso = /^--.*(primar|brand|marca|accent|acento|principal|main|secondary|secundari|theme)/.test(prop) ? 6 : prop.startsWith('--wp--preset') ? 0.3 : 1;
    for (const h of valor.matchAll(/#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})\b/gi)) sumar(`#${h[1]}`, peso);
    for (const r of valor.matchAll(/rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})(?:[\s,/]+([\d.]+%?))?\s*\)/gi)) {
      const alfa = r[4] ? (r[4].endsWith('%') ? Number(r[4].slice(0, -1)) / 100 : Number(r[4])) : 1;
      if (alfa < 0.5) continue;
      sumar(rgbAHex({ r: Number(r[1]), g: Number(r[2]), b: Number(r[3]) }), peso);
    }
    for (const w of valor.matchAll(/\b([a-z]+)\b/gi)) {
      const n = NOMBRADOS[w[1].toLowerCase()];
      if (n && !/^(transparent|inherit|initial|currentcolor)$/i.test(w[1])) sumar(n, peso * 0.5);
    }
  }
  return [...cuenta.entries()]
    .map(([hex, veces]) => ({ hex, veces }))
    .sort((a, b) => b.veces - a.veces)
    .slice(0, max);
}

/** Junta colores muy parecidos (el más usado representa al grupo). */
export function agrupar(colores: { hex: string; veces: number }[], umbral = 38): { hex: string; veces: number }[] {
  const grupos: { hex: string; rgb: Rgb; veces: number }[] = [];
  for (const c of colores) {
    const rgb = hexARgb(c.hex);
    if (!rgb) continue;
    const g = grupos.find((x) => distancia(x.rgb, rgb) < umbral);
    if (g) g.veces += c.veces;
    else grupos.push({ hex: c.hex, rgb, veces: c.veces });
  }
  return grupos.sort((a, b) => b.veces - a.veces).map(({ hex, veces }) => ({ hex, veces }));
}

/** Colores dominantes de una imagen JPEG (cuantizados). null si no se puede leer. */
export function coloresDeJpeg(bytes: Uint8Array, max = 5): { hex: string; proporcion: number }[] | null {
  try {
    const img = decodificarJpeg(bytes, { useTArray: true, maxMemoryUsageInMB: 256, maxResolutionInMP: 40 });
    const { width, height, data } = img;
    const paso = Math.max(1, Math.floor(Math.sqrt((width * height) / 12_000)));
    const cubetas = new Map<number, { r: number; g: number; b: number; n: number }>();
    let total = 0;
    for (let y = 0; y < height; y += paso) {
      for (let x = 0; x < width; x += paso) {
        const i = (y * width + x) * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const k = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
        const c = cubetas.get(k) ?? { r: 0, g: 0, b: 0, n: 0 };
        c.r += r;
        c.g += g;
        c.b += b;
        c.n++;
        cubetas.set(k, c);
        total++;
      }
    }
    if (total === 0) return null;
    const lista = [...cubetas.values()]
      .map((c) => ({ hex: rgbAHex({ r: c.r / c.n, g: c.g / c.n, b: c.b / c.n }), veces: c.n }))
      .sort((a, b) => b.veces - a.veces);
    return agrupar(lista, 48)
      .slice(0, max)
      .map((c) => ({ hex: c.hex, proporcion: Math.round((c.veces / total) * 100) / 100 }));
  } catch {
    return null;
  }
}

/** ¿Los bytes son un JPEG? */
export function esJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/* ───────────── Logos en PNG y SVG ───────────── */

/** ¿Los bytes son un PNG? */
export function esPng(bytes: Uint8Array): boolean {
  return bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
}

/** Pixeles RGBA de un PNG (sin entrelazar, hasta 25 MP). null si no se puede. */
export function decodificarPng(bytes: Uint8Array): { width: number; height: number; data: Uint8Array } | null {
  try {
    if (!esPng(bytes)) return null;
    const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let i = 8;
    let width = 0;
    let height = 0;
    let prof = 0;
    let tipo = 0;
    let entrelazado = 0;
    let paleta: Uint8Array | null = null;
    let transparencia: Uint8Array | null = null;
    const trozos: Uint8Array[] = [];
    while (i + 8 <= bytes.length) {
      const largo = vista.getUint32(i);
      const nombre = String.fromCharCode(bytes[i + 4], bytes[i + 5], bytes[i + 6], bytes[i + 7]);
      const cuerpo = bytes.subarray(i + 8, i + 8 + largo);
      if (nombre === 'IHDR') {
        width = vista.getUint32(i + 8);
        height = vista.getUint32(i + 12);
        prof = bytes[i + 16];
        tipo = bytes[i + 17];
        entrelazado = bytes[i + 20];
      } else if (nombre === 'PLTE') paleta = cuerpo;
      else if (nombre === 'tRNS') transparencia = cuerpo;
      else if (nombre === 'IDAT') trozos.push(cuerpo);
      else if (nombre === 'IEND') break;
      i += 12 + largo;
    }
    const canales = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number>)[tipo];
    if (!width || !height || entrelazado || width * height > 25_000_000 || !canales || ![1, 2, 4, 8, 16].includes(prof)) return null;
    const junto = new Uint8Array(trozos.reduce((n, t) => n + t.length, 0));
    let p = 0;
    for (const t of trozos) {
      junto.set(t, p);
      p += t.length;
    }
    const crudo = unzlibSync(junto);
    const bitsPixel = canales * prof;
    const bpp = Math.max(1, bitsPixel >> 3);
    const fila = Math.ceil((width * bitsPixel) / 8);
    if (crudo.length < height * (fila + 1)) return null;
    let actual = new Uint8Array(fila);
    let previa = new Uint8Array(fila);
    const data = new Uint8Array(width * height * 4);
    const escala = prof < 8 ? 255 / ((1 << prof) - 1) : 1;
    const muestra = (k: number): number => {
      if (prof === 8) return actual[k];
      if (prof === 16) return actual[k * 2];
      const porByte = 8 / prof;
      return (actual[Math.floor(k / porByte)] >> ((porByte - 1 - (k % porByte)) * prof)) & ((1 << prof) - 1);
    };
    for (let y = 0; y < height; y++) {
      const base = y * (fila + 1);
      const filtro = crudo[base];
      for (let x = 0; x < fila; x++) {
        const v = crudo[base + 1 + x];
        const a = x >= bpp ? actual[x - bpp] : 0;
        const b = previa[x];
        const c = x >= bpp ? previa[x - bpp] : 0;
        let r = v;
        if (filtro === 1) r = v + a;
        else if (filtro === 2) r = v + b;
        else if (filtro === 3) r = v + ((a + b) >> 1);
        else if (filtro === 4) {
          const pa = Math.abs(b - c);
          const pb = Math.abs(a - c);
          const pc = Math.abs(a + b - 2 * c);
          r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
        }
        actual[x] = r & 0xff;
      }
      for (let x = 0; x < width; x++) {
        const o = (y * width + x) * 4;
        if (tipo === 3) {
          const idx = muestra(x);
          data[o] = paleta?.[idx * 3] ?? 0;
          data[o + 1] = paleta?.[idx * 3 + 1] ?? 0;
          data[o + 2] = paleta?.[idx * 3 + 2] ?? 0;
          data[o + 3] = transparencia && idx < transparencia.length ? transparencia[idx] : 255;
        } else if (tipo === 0 || tipo === 4) {
          const g = Math.round(muestra(x * canales) * escala);
          data[o] = g;
          data[o + 1] = g;
          data[o + 2] = g;
          data[o + 3] = tipo === 4 ? Math.round(muestra(x * canales + 1) * escala) : 255;
        } else {
          data[o] = Math.round(muestra(x * canales) * escala);
          data[o + 1] = Math.round(muestra(x * canales + 1) * escala);
          data[o + 2] = Math.round(muestra(x * canales + 2) * escala);
          data[o + 3] = tipo === 6 ? Math.round(muestra(x * canales + 3) * escala) : 255;
        }
      }
      const t = previa;
      previa = actual;
      actual = t;
    }
    return { width, height, data };
  } catch {
    return null;
  }
}

/** Colores dominantes de pixeles RGBA (sin contar lo transparente). */
function dominantes(data: Uint8Array, width: number, height: number, max: number): { hex: string; proporcion: number }[] | null {
  const paso = Math.max(1, Math.floor(Math.sqrt((width * height) / 12_000)));
  const cubetas = new Map<number, { r: number; g: number; b: number; n: number }>();
  let total = 0;
  for (let y = 0; y < height; y += paso) {
    for (let x = 0; x < width; x += paso) {
      const i = (y * width + x) * 4;
      if (data[i + 3] < 128) continue;
      const k = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
      const c = cubetas.get(k) ?? { r: 0, g: 0, b: 0, n: 0 };
      c.r += data[i];
      c.g += data[i + 1];
      c.b += data[i + 2];
      c.n++;
      cubetas.set(k, c);
      total++;
    }
  }
  if (total === 0) return null;
  const lista = [...cubetas.values()].map((c) => ({ hex: rgbAHex({ r: c.r / c.n, g: c.g / c.n, b: c.b / c.n }), veces: c.n })).sort((a, b) => b.veces - a.veces);
  return agrupar(lista, 48)
    .slice(0, max)
    .map((c) => ({ hex: c.hex, proporcion: Math.round((c.veces / total) * 100) / 100 }));
}

/** Colores dominantes de un PNG (lo transparente no cuenta). */
export function coloresDePng(bytes: Uint8Array, max = 5): { hex: string; proporcion: number }[] | null {
  const img = decodificarPng(bytes);
  return img ? dominantes(img.data, img.width, img.height, max) : null;
}

/** Colores que declara un SVG (rellenos, trazos y degradados). */
export function coloresDeSvg(texto: string, max = 5): { hex: string; proporcion: number }[] | null {
  const css = texto.replace(/(fill|stroke|stop-color)\s*=\s*["']([^"']+)["']/gi, ' $1:$2; ');
  const c = coloresDeCss(css, 16);
  if (!c.length) return null;
  const total = c.reduce((n, x) => n + x.veces, 0);
  return agrupar(c, 48)
    .slice(0, max)
    .map((x) => ({ hex: x.hex, proporcion: Math.round((x.veces / total) * 100) / 100 }));
}

/** Colores dominantes de una imagen (JPEG, PNG o SVG). null si el formato no se puede leer. */
export function coloresDeImagen(bytes: Uint8Array, mime = '', max = 5): { hex: string; proporcion: number }[] | null {
  if (esJpeg(bytes)) return coloresDeJpeg(bytes, max);
  if (esPng(bytes)) return coloresDePng(bytes, max);
  const inicio = new TextDecoder('utf-8').decode(bytes.subarray(0, 400)).trimStart();
  if (/svg/i.test(mime) || /^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg\b/i.test(inicio)) return coloresDeSvg(new TextDecoder('utf-8').decode(bytes), max);
  return null;
}

/* ───────────── Nombres de colores ───────────── */

function hsl({ r, g, b }: Rgb): { h: number; s: number; l: number } {
  const [x, y, z] = [r / 255, g / 255, b / 255];
  const max = Math.max(x, y, z);
  const min = Math.min(x, y, z);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === x ? (y - z) / d + (y < z ? 6 : 0) : max === y ? (z - x) / d + 2 : (x - y) / d + 4;
  h *= 60;
  return { h, s, l };
}

/** Nombre sencillo de un color en español ("rojo", "dorado", "azul cielo"). */
export function nombreColor(hex: string): string {
  const c = hexARgb(hex);
  if (!c) return hex;
  const { h, s, l } = hsl(c);
  if (l < 0.12) return 'negro';
  if (l > 0.94 && s < 0.5) return 'blanco';
  if (s < 0.12) return l > 0.7 ? 'gris claro' : l < 0.3 ? 'gris oscuro' : 'gris';
  if (h >= 15 && h < 55 && l > 0.78) return 'crema';
  if (h >= 15 && h < 55 && l > 0.7 && s < 0.6) return 'beige';
  if (h >= 10 && h < 50 && l < 0.4) return 'café';
  if (h >= 35 && h < 55 && l >= 0.4 && l <= 0.72) return s >= 0.45 ? 'dorado' : 'café claro';
  if (h < 12 || h >= 345) return l < 0.3 ? 'vino' : l > 0.75 ? 'rosa' : 'rojo';
  if (h < 35) return l > 0.7 ? 'durazno' : 'naranja';
  if (h < 68) return 'amarillo';
  if (h < 160) return l < 0.3 ? 'verde oscuro' : h < 90 && l > 0.5 ? 'verde limón' : 'verde';
  if (h < 192) return 'turquesa';
  if (h < 250) return l < 0.3 ? 'azul marino' : h < 210 && l > 0.55 ? 'azul cielo' : 'azul';
  if (h < 290) return l > 0.7 ? 'lila' : 'morado';
  if (h < 320) return l < 0.3 ? 'morado oscuro' : 'fucsia';
  return l < 0.3 ? 'vino' : s > 0.6 && l < 0.55 ? 'fucsia' : 'rosa';
}

/** Nombres de varios colores, sin repetir ("rojo, dorado y azul cielo"). */
export function nombresDeColores(hexes: string[]): string[] {
  return [...new Set(hexes.map(nombreColor))];
}

/** Ancho y alto de una imagen leyendo solo su encabezado (PNG, JPEG, GIF, WebP). null si no se reconoce. */
export function medidasDeImagen(bytes: Uint8Array): { ancho: number; alto: number; formato: 'png' | 'jpeg' | 'gif' | 'webp' } | null {
  try {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (esPng(bytes) && bytes.length >= 24) return { ancho: v.getUint32(16), alto: v.getUint32(20), formato: 'png' };
    if (bytes.length > 10 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return { ancho: v.getUint16(6, true), alto: v.getUint16(8, true), formato: 'gif' };
    if (bytes.length > 30 && String.fromCharCode(...bytes.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP') {
      const tipo = String.fromCharCode(...bytes.subarray(12, 16));
      if (tipo === 'VP8 ') return { ancho: v.getUint16(26, true) & 0x3fff, alto: v.getUint16(28, true) & 0x3fff, formato: 'webp' };
      if (tipo === 'VP8L') {
        const b = v.getUint32(21, true);
        return { ancho: (b & 0x3fff) + 1, alto: ((b >> 14) & 0x3fff) + 1, formato: 'webp' };
      }
      if (tipo === 'VP8X') return { ancho: 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16)), alto: 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16)), formato: 'webp' };
      return null;
    }
    if (esJpeg(bytes)) {
      let i = 2;
      while (i + 9 < bytes.length) {
        if (bytes[i] !== 0xff) {
          i++;
          continue;
        }
        const marca = bytes[i + 1];
        if (marca >= 0xc0 && marca <= 0xcf && marca !== 0xc4 && marca !== 0xc8 && marca !== 0xcc) return { alto: v.getUint16(i + 5), ancho: v.getUint16(i + 7), formato: 'jpeg' };
        if (marca === 0xd8 || marca === 0x01 || (marca >= 0xd0 && marca <= 0xd7)) {
          i += 2;
          continue;
        }
        i += 2 + v.getUint16(i + 2);
      }
    }
    return null;
  } catch {
    return null;
  }
}
