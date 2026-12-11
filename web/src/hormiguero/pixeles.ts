/**
 * MOTOR DE PIXELES · todo el arte del hormiguero se define como texto en el código.
 *
 *   Una grilla es un arreglo de filas; cada carácter es un color de la paleta y '.' es transparente.
 *   Las grillas se pintan en un "Pixeles" (búfer de colores) que luego se vuelve <canvas> (mundo)
 *   o rutas SVG (retratos e íconos). Sin imágenes externas.
 */

export type Paleta = Record<string, string>;

/** Búfer de pixeles: un color por celda o null (transparente). */
export interface Pixeles {
  ancho: number;
  alto: number;
  celdas: (string | null)[];
}

export function nuevosPixeles(ancho: number, alto: number): Pixeles {
  return { ancho, alto, celdas: new Array(ancho * alto).fill(null) };
}

export function punto(p: Pixeles, x: number, y: number, color: string | null): void {
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || y < 0 || x >= p.ancho || y >= p.alto) return;
  p.celdas[y * p.ancho + x] = color;
}

export function leer(p: Pixeles, x: number, y: number): string | null {
  if (x < 0 || y < 0 || x >= p.ancho || y >= p.alto) return null;
  return p.celdas[y * p.ancho + x];
}

/** Pinta una grilla de texto en (x, y). `espejo` la voltea horizontalmente. */
export function grilla(p: Pixeles, filas: readonly string[], paleta: Paleta, x = 0, y = 0, espejo = false): void {
  for (let fy = 0; fy < filas.length; fy++) {
    const fila = filas[fy];
    for (let fx = 0; fx < fila.length; fx++) {
      const ch = fila[fx];
      if (ch === '.' || ch === ' ') continue;
      const color = paleta[ch];
      if (color === undefined) continue;
      const px = espejo ? x + (fila.length - 1 - fx) : x + fx;
      punto(p, px, y + fy, color);
    }
  }
}

/** Línea de un pixel (Bresenham). */
export function linea(p: Pixeles, x0: number, y0: number, x1: number, y1: number, color: string): void {
  x0 = Math.round(x0);
  y0 = Math.round(y0);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    punto(p, x0, y0, color);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

/** Una polilínea de un pixel. */
export function trazo(p: Pixeles, puntos: readonly (readonly [number, number])[], color: string): void {
  for (let i = 1; i < puntos.length; i++) linea(p, puntos[i - 1][0], puntos[i - 1][1], puntos[i][0], puntos[i][1], color);
}

export function rect(p: Pixeles, x: number, y: number, w: number, h: number, color: string): void {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) punto(p, x + i, y + j, color);
}

/** Copia otro búfer encima (respeta transparencia). */
export function encimar(destino: Pixeles, origen: Pixeles, x: number, y: number): void {
  for (let j = 0; j < origen.alto; j++) {
    for (let i = 0; i < origen.ancho; i++) {
      const c = origen.celdas[j * origen.ancho + i];
      if (c) punto(destino, x + i, y + j, c);
    }
  }
}

/** Agrega un contorno de 1 pixel alrededor de lo pintado (para separar del fondo). */
export function contornear(p: Pixeles, color: string): Pixeles {
  const out = { ancho: p.ancho, alto: p.alto, celdas: p.celdas.slice() };
  for (let y = 0; y < p.alto; y++) {
    for (let x = 0; x < p.ancho; x++) {
      if (leer(p, x, y)) continue;
      if (leer(p, x - 1, y) || leer(p, x + 1, y) || leer(p, x, y - 1) || leer(p, x, y + 1)) out.celdas[y * p.ancho + x] = color;
    }
  }
  return out;
}

/** Gira 90°: `horario` = la cabeza que mira a la derecha queda mirando hacia abajo. */
export function girar(p: Pixeles, horario: boolean): Pixeles {
  const out = nuevosPixeles(p.alto, p.ancho);
  for (let y = 0; y < p.alto; y++) {
    for (let x = 0; x < p.ancho; x++) {
      const c = p.celdas[y * p.ancho + x];
      if (!c) continue;
      if (horario) punto(out, p.alto - 1 - y, x, c);
      else punto(out, y, p.ancho - 1 - x, c);
    }
  }
  return out;
}

export function voltear(p: Pixeles): Pixeles {
  const out = nuevosPixeles(p.ancho, p.alto);
  for (let y = 0; y < p.alto; y++) for (let x = 0; x < p.ancho; x++) out.celdas[y * p.ancho + (p.ancho - 1 - x)] = p.celdas[y * p.ancho + x];
  return out;
}

/* ───────────── A canvas (mundo) ───────────── */

function aRgba(hex: string): [number, number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) : 255;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
}

const cacheRgba = new Map<string, [number, number, number, number]>();
function rgba(hex: string) {
  let c = cacheRgba.get(hex);
  if (!c) {
    c = aRgba(hex);
    cacheRgba.set(hex, c);
  }
  return c;
}

export type LienzoChico = HTMLCanvasElement;

/** Vuelve un búfer un canvas chico (1 pixel de arte = 1 pixel del canvas). */
export function aLienzo(p: Pixeles): LienzoChico {
  const c = document.createElement('canvas');
  c.width = Math.max(1, p.ancho);
  c.height = Math.max(1, p.alto);
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const img = ctx.createImageData(c.width, c.height);
  for (let i = 0; i < p.celdas.length; i++) {
    const col = p.celdas[i];
    if (!col) continue;
    const [r, g, b, a] = rgba(col);
    img.data[i * 4] = r;
    img.data[i * 4 + 1] = g;
    img.data[i * 4 + 2] = b;
    img.data[i * 4 + 3] = a;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/* ───────────── A SVG (retratos e íconos) ───────────── */

/** Rutas SVG agrupadas por color: una <path> por color, con corridas horizontales. */
export function aRutas(p: Pixeles): { color: string; d: string }[] {
  const porColor = new Map<string, string[]>();
  for (let y = 0; y < p.alto; y++) {
    let x = 0;
    while (x < p.ancho) {
      const c = p.celdas[y * p.ancho + x];
      if (!c) {
        x++;
        continue;
      }
      let fin = x + 1;
      while (fin < p.ancho && p.celdas[y * p.ancho + fin] === c) fin++;
      const lista = porColor.get(c) ?? [];
      lista.push(`M${x} ${y}h${fin - x}v1h${-(fin - x)}z`);
      porColor.set(c, lista);
      x = fin;
    }
  }
  return [...porColor.entries()].map(([color, partes]) => ({ color, d: partes.join('') }));
}

/* ───────────── Utilidades de color ───────────── */

const cacheMezcla = new Map<string, string>();

export function mezclar(a: string, b: string, t: number): string {
  const k = Math.max(0, Math.min(1, Math.round(t * 100) / 100));
  const llave = `${a}${b}${k}`;
  const hecho = cacheMezcla.get(llave);
  if (hecho) return hecho;
  const [r1, g1, b1] = rgba(a);
  const [r2, g2, b2] = rgba(b);
  const h = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  const color = `#${h(r1 + (r2 - r1) * k)}${h(g1 + (g2 - g1) * k)}${h(b1 + (b2 - b1) * k)}`;
  if (cacheMezcla.size > 4000) cacheMezcla.clear();
  cacheMezcla.set(llave, color);
  return color;
}

/** Componentes de un color #rrggbb(aa). */
export function rgbaDe(hex: string): [number, number, number, number] {
  return rgba(hex);
}

/** Ruido determinista (mismo lugar, mismo valor): texturas que no parpadean. */
export function ruido(x: number, y: number, semilla = 1): number {
  let n = (x * 374761393 + y * 668265263 + semilla * 982451653) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  n = n ^ (n >>> 16);
  return ((n >>> 0) % 10000) / 10000;
}
