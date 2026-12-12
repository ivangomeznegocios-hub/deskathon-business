#!/usr/bin/env node
/**
 * DEMOSTRACIÓN ESTÁTICA · la interfaz con el negocio de ejemplo (VITE_SIMULADO=1), SIN servidor, lista para
 * cualquier hospedaje estático dentro de una subcarpeta (GitHub Pages: https://<usuario>.github.io/deskathon-business/).
 *
 *   node scripts/local/demo.mjs                                    → tmp/L/demo/  (base /deskathon-business/)
 *   node scripts/local/demo.mjs --base /otra/ --salida tmp/L/otra
 *
 * Usa opciones de línea de Vite (no edita vite.config.ts). Agrega `.nojekyll` (GitHub Pages sirve tal cual) y
 * `404.html` (= index.html). Al final revisa lo compilado: nada debe apuntar a /api, /f, /s, /l, /recursos ni a
 * otra ruta absoluta fuera de la base. Para verla funcionando: node scripts/local/probar-demo.mjs. Carril L.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { RAIZ } from './preparar.mjs';

const arg = (nombre, defecto) => {
  const i = process.argv.indexOf(`--${nombre}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : defecto;
};

/** Rutas absolutas sospechosas dentro de lo compilado (fuera de la base). */
export function revisarRutas(carpeta, base) {
  const hallazgos = [];
  const patron = /(["'`(]|url\()\s*(\/(?:api|f|s|l|recursos|assets|demo|fonts?)\/[^"'`)\s]*)/g;
  const recorrer = (dir) => {
    for (const nombre of readdirSync(dir)) {
      const ruta = path.join(dir, nombre);
      if (statSync(ruta).isDirectory()) recorrer(ruta);
      else if (/\.(js|css|html)$/.test(nombre)) {
        const texto = readFileSync(ruta, 'utf8');
        for (const m of texto.matchAll(patron)) {
          const ref = m[2];
          if (ref.startsWith(base)) continue;
          const contexto = texto.slice(Math.max(0, m.index - 60), m.index + 80).replace(/\s+/g, ' ');
          hallazgos.push({ archivo: path.relative(carpeta, ruta), ref, contexto });
        }
      }
    }
  };
  recorrer(carpeta);
  return hallazgos;
}

export function construirDemo({ base = '/deskathon-business/', salida = path.join(RAIZ, 'tmp', 'L', 'demo') } = {}) {
  const baseLimpia = `/${base.replace(/^\/+|\/+$/g, '')}/`.replace(/^\/\/$/, '/');
  const vite = path.join(RAIZ, 'node_modules', 'vite', 'bin', 'vite.js');
  const r = spawnSync(process.execPath, [vite, 'build', '--base', baseLimpia, '--outDir', salida, '--emptyOutDir', '--logLevel', 'warn'], {
    cwd: RAIZ,
    env: { ...process.env, VITE_SIMULADO: '1', VITE_API: '' },
    stdio: ['ignore', 'inherit', 'inherit'],
    windowsHide: true,
  });
  if (r.status !== 0 || !existsSync(path.join(salida, 'index.html'))) throw new Error('No se pudo compilar la demostración (vite build falló).');
  writeFileSync(path.join(salida, '.nojekyll'), '');
  copyFileSync(path.join(salida, 'index.html'), path.join(salida, '404.html'));
  return { salida, base: baseLimpia, sospechosas: revisarRutas(salida, baseLimpia) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const salida = path.resolve(RAIZ, arg('salida', path.join('tmp', 'L', 'demo')));
  const { base, sospechosas } = construirDemo({ base: arg('base', '/deskathon-business/'), salida });
  console.log(`Demostración lista en ${path.relative(RAIZ, salida)} (base ${base}).`);
  if (sospechosas.length) {
    console.log(`OJO: ${sospechosas.length} referencia(s) absoluta(s) fuera de la base:`);
    for (const s of sospechosas.slice(0, 20)) console.log(`  ${s.archivo}: ${s.ref}   …${s.contexto}…`);
  } else console.log('Sin rutas absolutas fuera de la base en lo compilado.');
}
