/**
 * Utilidades de color y contraste WCAG 2.1 (carril E).
 * Garantizan que cualquier texto compuesto sobre colores de marca sea legible.
 */

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface HSL {
  h: number;
  s: number;
  l: number;
}

export function normalizarHex(hex: string | null | undefined, respaldo = '#1F3A5F'): string {
  if (!hex) return respaldo;
  const limpio = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(limpio)) {
    const [a, b, c] = limpio;
    return `#${a}${a}${b}${b}${c}${c}`.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(limpio)) {
    return `#${limpio}`.toUpperCase();
  }
  return respaldo.toUpperCase();
}

export function hexARgb(hex: string): RGB {
  const n = normalizarHex(hex).slice(1);
  return {
    r: parseInt(n.slice(0, 2), 16),
    g: parseInt(n.slice(2, 4), 16),
    b: parseInt(n.slice(4, 6), 16),
  };
}

export function rgbAHex({ r, g, b }: RGB): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}

export function rgbAHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  else if (max === gn) h = ((bn - rn) / d + 2) / 6;
  else h = ((rn - gn) / d + 4) / 6;
  return { h: h * 360, s, l };
}

export function hslARgb({ h, s, l }: HSL): RGB {
  const hn = (((h % 360) + 360) % 360) / 360;
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };
  return {
    r: Math.round(hue2rgb(hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(hn) * 255),
    b: Math.round(hue2rgb(hn - 1 / 3) * 255),
  };
}

export function luminancia(hex: string): number {
  const { r, g, b } = hexARgb(hex);
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** Relación de contraste WCAG 2.1 (1 a 21). */
export function contraste(hexA: string, hexB: string): number {
  const l1 = luminancia(hexA);
  const l2 = luminancia(hexB);
  const claro = Math.max(l1, l2);
  const oscuro = Math.min(l1, l2);
  return (claro + 0.05) / (oscuro + 0.05);
}

export function esClaro(hex: string): boolean {
  return luminancia(hex) > 0.36;
}

export function mezclarHex(hexA: string, hexB: string, pesoB: number): string {
  const a = hexARgb(hexA);
  const b = hexARgb(hexB);
  const t = Math.max(0, Math.min(1, pesoB));
  return rgbAHex({
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  });
}

export function aclarar(hex: string, proporcion: number): string {
  return mezclarHex(hex, '#FFFFFF', proporcion);
}

export function oscurecer(hex: string, proporcion: number): string {
  return mezclarHex(hex, '#0F0F12', proporcion);
}

export function hexARgba(hex: string, alfa: number): string {
  const { r, g, b } = hexARgb(hex);
  const a = Math.max(0, Math.min(1, alfa));
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
}

/**
 * Devuelve un color de texto con contraste suficiente sobre `fondo`.
 * Prueba primero los candidatos de la marca y si ninguno alcanza `minimo`, usa blanco o tinta oscura.
 */
export function textoSobre(fondo: string, candidatos: string[] = [], minimo = 4.5): string {
  for (const c of candidatos) {
    const norm = normalizarHex(c);
    if (contraste(norm, fondo) >= minimo) return norm;
  }
  const blanco = '#FFFFFF';
  const tinta = '#1A1618';
  return contraste(blanco, fondo) >= contraste(tinta, fondo) ? blanco : tinta;
}

/**
 * Ajusta un color (aclarándolo u oscureciéndolo) hasta lograr el contraste mínimo sobre `fondo`.
 */
export function asegurarContraste(color: string, fondo: string, minimo = 4.5): string {
  const actual = normalizarHex(color);
  const base = normalizarHex(fondo);
  if (contraste(actual, base) >= minimo) return actual;

  const haciaOscuro = luminancia(base) > 0.3;
  const meta = haciaOscuro ? '#141112' : '#FFFFFF';
  for (let paso = 1; paso <= 12; paso++) {
    const probado = mezclarHex(actual, meta, paso / 12);
    if (contraste(probado, base) >= minimo) return probado;
  }
  return textoSobre(base, [], minimo);
}

/** Asegura que una paleta de 5 colores del KitMarca tenga contraste real en fondo/texto y botones. */
export function sanearColoresKit(colores: {
  primario: string;
  secundario: string;
  acento: string;
  fondo: string;
  texto: string;
}): { primario: string; secundario: string; acento: string; fondo: string; texto: string } {
  const primario = normalizarHex(colores.primario, '#1F3A5F');
  const secundario = normalizarHex(colores.secundario, oscurecer(primario, 0.45));
  const acento = normalizarHex(colores.acento, '#D97706');
  let fondo = normalizarHex(colores.fondo, '#FFFDF9');
  // Si el fondo quedó demasiado intermedio, llévalo a un lienzo limpio y luminoso
  if (luminancia(fondo) < 0.72) {
    fondo = aclarar(fondo, 0.85);
  }
  const texto = asegurarContraste(normalizarHex(colores.texto, '#231F20'), fondo, 7.0);
  return { primario, secundario, acento, fondo, texto };
}
