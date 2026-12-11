/**
 * Regenera el paquete de arte ilustrado de `recursos/arte/<giro>/01..04.jpg` (carril E).
 * Uso: npx tsx server/render/generarArte.ts [--hoja]   (--hoja arma además tmp/E2/hoja-arte.png)
 *
 * Son ilustraciones de ambientación con la paleta típica de cada giro: sin texto, sin marcas, sin
 * personas. Dentro de `componer` se vuelven a dibujar con los colores de la marca del negocio.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { rutaRecurso } from '../nucleo/recursos';
import { VARIANTES_ARTE, arteSvg, paletaArteDeGiro } from './arte';
import { GIRO_GENERAL, GIROS } from './giros';
import { svgAJpeg, svgAPng } from './svg';

async function main() {
  const hoja = process.argv.includes('--hoja');
  const giros = [...GIROS, GIRO_GENERAL];
  const miniaturas: string[] = [];
  let total = 0;
  for (const g of giros) {
    const carpeta = rutaRecurso(`arte/${g.clave}`);
    mkdirSync(carpeta, { recursive: true });
    for (const viejo of readdirSync(carpeta)) if (/\.(jpe?g|png)$/i.test(viejo)) rmSync(path.join(carpeta, viejo));
    for (let i = 0; i < VARIANTES_ARTE; i++) {
      const svg = arteSvg(g.clave, i, paletaArteDeGiro(g), 1080, 1080);
      const jpg = await svgAJpeg(svg, 1080, 82);
      writeFileSync(path.join(carpeta, `${String(i + 1).padStart(2, '0')}.jpg`), jpg);
      total += jpg.byteLength;
      if (hoja) miniaturas.push(`<image href="data:image/jpeg;base64,${Buffer.from(jpg).toString('base64')}" x="${(miniaturas.length % 8) * 200}" y="${Math.floor(miniaturas.length / 8) * 200}" width="196" height="196"/>`);
    }
    console.log(`${g.clave.padEnd(14)} listo`);
  }
  console.log(`\n${giros.length * VARIANTES_ARTE} ilustraciones · ${(total / 1024 / 1024).toFixed(2)} MB en total`);
  if (hoja) {
    const filas = Math.ceil(miniaturas.length / 8);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="${filas * 200}"><rect width="1600" height="${filas * 200}" fill="#fff"/>${miniaturas.join('')}</svg>`;
    mkdirSync('tmp/E2', { recursive: true });
    writeFileSync('tmp/E2/hoja-arte.png', await svgAPng(svg, 1600));
    console.log('Hoja de contacto: tmp/E2/hoja-arte.png');
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
