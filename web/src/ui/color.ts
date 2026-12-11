/** Cuentas de color para las vistas previas (paleta, muestras). Funciones puras: color.test.ts. */

/** "#d9467a" o "#abc" → [r, g, b] en 0–255. null si no es un color hexadecimal. */
export function rgbDe(hex: string): [number, number, number] | null {
  const limpio = hex.trim().replace(/^#/, '');
  const largo = /^[0-9a-f]{3}$/i.test(limpio) ? limpio.replace(/./g, (c) => c + c) : limpio;
  if (!/^[0-9a-f]{6}$/i.test(largo)) return null;
  return [0, 2, 4].map((i) => parseInt(largo.slice(i, i + 2), 16)) as [number, number, number];
}

/** Luminancia relativa (WCAG 2.x). */
export function luminancia([r, g, b]: [number, number, number]): number {
  const canal = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

/** Contraste entre dos colores (1 a 21). */
export function contraste(a: string, b: string): number {
  const ra = rgbDe(a);
  const rb = rgbDe(b);
  if (!ra || !rb) return 1;
  const [claro, oscuro] = [luminancia(ra), luminancia(rb)].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
}

/** Texto que se lee mejor encima de ese fondo: casi negro o blanco. */
export function textoSobre(fondo: string): '#231f20' | '#ffffff' {
  return contraste(fondo, '#231f20') >= contraste(fondo, '#ffffff') ? '#231f20' : '#ffffff';
}

/** Código en mayúsculas y con "#": "#D9467A". Si no es un color, lo deja como venía. */
export function hexLegible(hex: string): string {
  const rgb = rgbDe(hex);
  if (!rgb) return hex;
  return `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

/**
 * El color de una hormiguita, oscurecido para usarlo como TEXTO sobre las tarjetas claras
 * (62 % del color + negro: contraste ≥ 5:1 con los 6 colores del elenco).
 */
export function tonoDeTexto(color: string): string {
  return `color-mix(in srgb, ${color} 62%, black)`;
}
