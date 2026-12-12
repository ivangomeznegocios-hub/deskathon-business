#!/usr/bin/env node
/**
 * PREPARAR · deja lista la COPIA CONGELADA que corre «Probar en mi compu».
 *
 *   node scripts/local/preparar.mjs
 *
 *   1) Compila la interfaz (vite build, la de siempre: habla con su propio servidor, sin modo simulado).
 *   2) Empaqueta el servidor (server/local.ts → servidor.cjs; mismas opciones que scripts/construir-servidor.mjs).
 *   3) Copia recursos/ (fuentes, arte, wasm: se leen al correr con rutaRecurso()).
 *
 * Todo queda en .datos/mi-compu/copias/<fecha-hora>/ (fuera de git) y .datos/mi-compu/actual.txt apunta a la
 * nueva. Una copia que esté corriendo no se toca: la nueva se usa la siguiente vez que se abra el lanzador.
 * Los datos del dueño (.datos/mi-compu/datos) tampoco se tocan. PGlite queda fuera del paquete: se resuelve de
 * node_modules de la raíz. Se guardan las dos copias más nuevas; las demás se borran.
 *
 * No toca web/dist, panel/ ni .vercel/. Carril L.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
/** Casa de «Probar en mi compu»: copias, datos y registro. Fuera de git (.datos/ está ignorada). */
export const CASA = path.join(RAIZ, '.datos', 'mi-compu');
const COPIAS = path.join(CASA, 'copias');
const PUNTERO = path.join(CASA, 'actual.txt');

/** Carpeta de la copia vigente, o null si todavía no hay una completa. */
export function copiaActual() {
  try {
    const nombre = readFileSync(PUNTERO, 'utf8').trim();
    const carpeta = path.join(COPIAS, nombre);
    if (nombre && completa(carpeta)) return carpeta;
  } catch {
    /* sin puntero */
  }
  return null;
}

function completa(carpeta) {
  return ['servidor.cjs', 'copia.json', path.join('web', 'index.html'), path.join('recursos', 'fuentes')].every((p) => existsSync(path.join(carpeta, p)));
}

function marca(fecha = new Date()) {
  const d = (n) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}${d(fecha.getMonth() + 1)}${d(fecha.getDate())}-${d(fecha.getHours())}${d(fecha.getMinutes())}${d(fecha.getSeconds())}`;
}

/** Solo lectura: de qué versión del código sale la copia. */
function versionDelCodigo() {
  const git = (args) => spawnSync('git', args, { cwd: RAIZ, encoding: 'utf8', windowsHide: true });
  const log = git(['log', '-1', '--format=%h %s']);
  const estado = git(['status', '--porcelain']);
  return {
    commit: log.status === 0 ? log.stdout.trim().slice(0, 140) : null,
    cambiosSinCommit: estado.status === 0 ? estado.stdout.split(/\r?\n/).filter(Boolean).length : null,
  };
}

/** Empaqueta server/local.ts en un .cjs (como scripts/construir-servidor.mjs, con otra entrada). */
async function empaquetar(salida) {
  const { build } = await import('esbuild');
  await build({
    absWorkingDir: RAIZ,
    entryPoints: ['server/local.ts'],
    outfile: salida,
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'cjs',
    // pg-native y pg-cloudflare son opcionales de `pg`; PGlite (los datos en disco) se resuelve de node_modules.
    external: ['pg-native', 'pg-cloudflare', '@electric-sql/pglite'],
    define: { 'import.meta.url': '__urlDelArchivo' },
    banner: {
      js: [
        "const __urlDelArchivo = require('node:url').pathToFileURL(__filename).href;",
        // Los archivos de apoyo y la interfaz viajan junto a este archivo.
        "process.env.RAIZ_RECURSOS = process.env.RAIZ_RECURSOS || require('node:path').join(__dirname, 'recursos');",
        "process.env.LOCAL_WEB = process.env.LOCAL_WEB || require('node:path').join(__dirname, 'web');",
      ].join('\n'),
    },
    legalComments: 'none',
    minify: false,
    sourcemap: false,
    logLevel: 'warning',
    logOverride: { 'empty-import-meta': 'silent' },
  });
  return statSync(salida).size;
}

/** Borra copias viejas (deja la vigente y la anterior). Si alguna está en uso, se queda para otra vez. */
function limpiarViejas(vigente) {
  let nombres = [];
  try {
    nombres = readdirSync(COPIAS);
  } catch {
    return;
  }
  const completas = nombres.filter((n) => /^\d{8}-\d{6}$/.test(n)).sort().reverse();
  const guardar = new Set([vigente, ...completas.filter((n) => n !== vigente).slice(0, 1)]);
  for (const n of nombres) {
    const carpeta = path.join(COPIAS, n);
    const armandoViejo = n.endsWith('.armando') && Date.now() - statSync(carpeta).mtimeMs > 60 * 60_000;
    if ((/^\d{8}-\d{6}$/.test(n) && !guardar.has(n)) || armandoViejo) {
      try {
        rmSync(carpeta, { recursive: true, force: true });
      } catch {
        /* en uso: se borra la próxima vez */
      }
    }
  }
}

/**
 * Arma una copia nueva y la deja como vigente. Devuelve su carpeta.
 * `decir` recibe frases llanas de avance (la ventana del dueño las muestra).
 */
export async function preparar({ decir = (t) => console.log(t) } = {}) {
  const inicio = Date.now();
  const nombre = marca();
  const armando = path.join(COPIAS, `${nombre}.armando`);
  rmSync(armando, { recursive: true, force: true });
  mkdirSync(armando, { recursive: true });

  decir('1 de 3 · Armando la pantalla…');
  const vite = path.join(RAIZ, 'node_modules', 'vite', 'bin', 'vite.js');
  // La interfaz de siempre: habla con su propio servidor (mismo origen) y nunca en modo simulado.
  const env = { ...process.env, VITE_SIMULADO: '', VITE_API: '' };
  const r = spawnSync(process.execPath, [vite, 'build', '--outDir', path.join(armando, 'web'), '--emptyOutDir', '--logLevel', 'warn'], {
    cwd: RAIZ,
    env,
    stdio: ['ignore', 'inherit', 'inherit'],
    windowsHide: true,
  });
  if (r.status !== 0 || !existsSync(path.join(armando, 'web', 'index.html'))) {
    rmSync(armando, { recursive: true, force: true });
    throw new Error('No se pudo armar la pantalla (vite build falló; el detalle está arriba).');
  }

  decir('2 de 3 · Armando el servidor…');
  const peso = await empaquetar(path.join(armando, 'servidor.cjs'));

  decir('3 de 3 · Copiando letras y dibujos…');
  cpSync(path.join(RAIZ, 'recursos'), path.join(armando, 'recursos'), { recursive: true });

  const version = versionDelCodigo();
  writeFileSync(
    path.join(armando, 'copia.json'),
    `${JSON.stringify({ preparada: new Date().toISOString(), ...version, servidorMB: Number((peso / 1024 / 1024).toFixed(1)) }, null, 2)}\n`,
  );

  const final = path.join(COPIAS, nombre);
  renameSync(armando, final);
  writeFileSync(`${PUNTERO}.nuevo`, `${nombre}\n`);
  renameSync(`${PUNTERO}.nuevo`, PUNTERO);
  limpiarViejas(nombre);
  decir(`Copia lista en ${Math.round((Date.now() - inicio) / 1000)} s (${path.relative(RAIZ, final)}).`);
  return final;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const carpeta = await preparar();
    const info = JSON.parse(readFileSync(path.join(carpeta, 'copia.json'), 'utf8'));
    console.log(`Código: ${info.commit ?? '¿?'}${info.cambiosSinCommit ? ` (+${info.cambiosSinCommit} archivos sin commit)` : ''}`);
    try {
      const r = await fetch('http://127.0.0.1:8800/api/salud', { signal: AbortSignal.timeout(1200) });
      if (r.ok) console.log('OJO: «Probar en mi compu» está abierto con la copia anterior. Ciérralo y ábrelo otra vez para usar esta.');
    } catch {
      /* no está abierto */
    }
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
