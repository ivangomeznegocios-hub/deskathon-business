#!/usr/bin/env node
/**
 * Revisa tipos y muestra SOLO los errores de las carpetas que le pases.
 *   npm run tipos:carril -- web/src/hormiguero
 *   npm run tipos:carril -- server/entregables/landing server/rutas/publico.ts
 * Así el trabajo a medias de otro carril no te estorba.
 */
import { spawnSync } from 'node:child_process';

const carpetas = process.argv.slice(2).map((c) => c.replace(/\\/g, '/').replace(/\/$/, ''));
if (carpetas.length === 0) {
  console.error('Dime qué carpetas revisar. Ejemplo: npm run tipos:carril -- web/src/hormiguero');
  process.exit(2);
}

const r = spawnSync('npx', ['tsc', '--noEmit', '--pretty', 'false'], { encoding: 'utf8', shell: true });
const lineas = `${r.stdout ?? ''}${r.stderr ?? ''}`.split(/\r?\n/);

const mias = [];
let incluir = false;
for (const linea of lineas) {
  const inicio = /^(.+?)\(\d+,\d+\): error TS\d+/.exec(linea);
  if (inicio) incluir = carpetas.some((c) => inicio[1].replace(/\\/g, '/').startsWith(c));
  if (incluir && linea.trim()) mias.push(linea);
}

if (mias.length === 0) {
  console.log(`Sin errores de tipos en: ${carpetas.join(', ')}`);
  process.exit(0);
}
console.log(mias.join('\n'));
console.log(`\n${mias.filter((l) => /error TS\d+/.test(l)).length} error(es) en: ${carpetas.join(', ')}`);
process.exit(1);
