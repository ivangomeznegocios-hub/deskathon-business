/**
 * Colores: los que una página declara en su CSS y los dominantes de una imagen JPEG.
 * Funciones puras (sin red). Carril C.
 */
import { decode as decodificarJpeg } from 'jpeg-js';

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
