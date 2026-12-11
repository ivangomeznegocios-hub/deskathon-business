#!/usr/bin/env node
/**
 * BARRIDO de usos prohibidos en el panel de Deska dentro del código de la interfaz.
 *
 *   node scripts/panel/barrido.mjs            lista archivo:línea, qué pasa y el reemplazo con plataforma.*
 *
 * No toca nada: el carril G solo lo reporta en docs/pedidos.md (el código es de A1, A2 y el coordinador).
 * Revisa todo web/src/** y, fuera de ahí, lo que la interfaz importa (por ejemplo shared/). Distingue:
 *  - lo que ENTRA al panel (se alcanza importando desde web/src/main.tsx): un uso prohibido es error;
 *  - lo que es solo de desarrollo (bancos de prueba con su propio .html): se lista, pero no cuenta.
 * Se salta web/src/plataforma (ahí vive la versión web, que sí usa esas cosas) y las pruebas.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { REGLAS } from './prohibido.mjs';

const raiz = process.cwd();
const base = path.join(raiz, 'web', 'src');
const ENTRADA = path.join(base, 'main.tsx');
const relRaiz = (archivo) => path.relative(raiz, archivo).split(path.sep).join('/');
const saltar = (archivo) => {
  const r = relRaiz(archivo);
  return r.startsWith('web/src/plataforma/') || /\.test\.tsx?$/.test(r) || r.includes('node_modules/');
};

function listar(dir) {
  const salida = [];
  for (const nombre of readdirSync(dir)) {
    const ruta = path.join(dir, nombre);
    if (statSync(ruta).isDirectory()) salida.push(...listar(ruta));
    else if (/\.(tsx?|css|html)$/.test(nombre) && !saltar(ruta)) salida.push(ruta);
  }
  return salida;
}

function resolver(desde, especificador) {
  const destino = path.resolve(path.dirname(desde), especificador.replace(/\?.*$/, ''));
  for (const c of [destino, `${destino}.ts`, `${destino}.tsx`, path.join(destino, 'index.ts'), path.join(destino, 'index.tsx')]) {
    if (existsSync(c) && statSync(c).isFile()) return c;
  }
  return null;
}

/** Archivos que entran al panel: todo lo que se importa (sin `import type`) desde la entrada. */
function alcanzables(entrada) {
  const vistos = new Set();
  const pendientes = [entrada];
  const IMPORTA = /(?:^|[^.\w])(?:import|export)\s+(type\s+)?(?:[^'";]*?\sfrom\s*)?['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;
  while (pendientes.length) {
    const archivo = pendientes.pop();
    if (vistos.has(archivo)) continue;
    vistos.add(archivo);
    if (!/\.(tsx?|jsx?|mjs)$/.test(archivo)) continue;
    const texto = readFileSync(archivo, 'utf8');
    for (const m of texto.matchAll(IMPORTA)) {
      if (m[1]) continue; // import type: no entra al paquete
      const especificador = m[2] ?? m[3];
      if (!especificador?.startsWith('.')) continue;
      const r = resolver(archivo, especificador);
      if (r) pendientes.push(r);
    }
  }
  return vistos;
}

const enPanel = existsSync(ENTRADA) ? alcanzables(ENTRADA) : new Set();
const archivos = new Set(listar(base));
for (const a of enPanel) if (!saltar(a) && /\.(tsx?|css)$/.test(a)) archivos.add(a); // p. ej. shared/

let errores = 0;
let avisos = 0;
let soloDesarrollo = 0;
for (const archivo of [...archivos].sort()) {
  const entra = enPanel.has(archivo);
  const lineas = readFileSync(archivo, 'utf8').split(/\r?\n/);
  lineas.forEach((linea, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(linea)) return; // comentarios
    for (const regla of REGLAS) {
      regla.patron.lastIndex = 0;
      if (!regla.patron.test(linea)) continue;
      if (!entra) soloDesarrollo++;
      else if (regla.nivel === 'error') errores++;
      else avisos++;
      const marca = !entra ? '·' : regla.nivel === 'error' ? '✗' : '·';
      console.log(`${marca} ${relRaiz(archivo)}:${i + 1}  ${regla.motivo}${entra ? '' : '  (solo desarrollo: no entra al panel)'}`);
      console.log(`    ${linea.trim().slice(0, 140)}`);
      if (entra) console.log(`    → ${regla.cambio}`);
    }
  });
}
console.log(
  `\n${errores} uso(s) prohibido(s) y ${avisos} aviso(s) en lo que entra al panel (${enPanel.size} archivos desde web/src/main.tsx, sin contar web/src/plataforma).` +
    (soloDesarrollo ? `\n${soloDesarrollo} en archivos solo de desarrollo, que no entran al panel (no cuentan).` : ''),
);
process.exit(errores ? 1 : 0);
