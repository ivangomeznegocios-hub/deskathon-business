#!/usr/bin/env node
/**
 * Ícono del panel: una hormiguita en pixel art, hecha con código (solo cuadritos SVG, sin archivos ni
 * recursos externos). Escribe `web/panel-base/icon.svg`.
 *
 *   node scripts/panel/icono.mjs
 *
 * Cada letra del dibujo es un pixel; el punto es el cielo.
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const COLORES = {
  k: '#231F20', // contorno
  a: '#F59E0B', // ámbar (color de la Gerenta y del panel)
  h: '#FCD34D', // brillo
  s: '#B45309', // sombra
  w: '#FFFFFF', // ojo
  g: '#6BCB5B', // pasto
  G: '#4DA344', // pasto en sombra
  t: '#B87D4B', // tierra
};

// 16 × 16, mirando a la derecha.
export const DIBUJO = [
  '................',
  '..........k...k.',
  '...........k.k..',
  '...........k.k..',
  '..........kkkkk.',
  '.........khaaaak',
  '..kkkk...kaakwak',
  '.khhaak..kaaakkk',
  'khaaaaakkkaaaak.',
  'kaaaaasksskkkk..',
  'kaaaassksk......',
  '.kssssk.k.k.k...',
  '..kkkk.k..k..k..',
  'gggggggggggggggg',
  'GgGgGgGgGgGgGgGg',
  'tttttttttttttttt',
];

export function svgDelIcono(dibujo = DIBUJO) {
  const alto = dibujo.length;
  const ancho = dibujo[0].length;
  const cuadros = [];
  dibujo.forEach((fila, y) => {
    // Junta los pixeles seguidos del mismo color en un solo rectángulo.
    let x = 0;
    while (x < ancho) {
      const letra = fila[x];
      let fin = x + 1;
      while (fin < ancho && fila[fin] === letra) fin++;
      if (letra !== '.') {
        const color = COLORES[letra];
        if (!color) throw new Error(`Letra sin color en la fila ${y}: "${letra}"`);
        cuadros.push(`<rect x="${x}" y="${y}" width="${fin - x}" height="1" fill="${color}"/>`);
      }
      x = fin;
    }
  });
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" width="64" height="64" shape-rendering="crispEdges">`,
    '<title>HormigIA</title>',
    `<clipPath id="r"><rect width="${ancho}" height="${alto}" rx="3"/></clipPath>`,
    '<g clip-path="url(#r)">',
    `<rect width="${ancho}" height="${alto}" fill="#CFEFFF"/>`,
    ...cuadros,
    '</g>',
    '</svg>',
    '',
  ].join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const destino = path.join(process.cwd(), 'web', 'panel-base', 'icon.svg');
  writeFileSync(destino, svgDelIcono());
  console.log(`Ícono escrito en ${path.relative(process.cwd(), destino)}`);
}
