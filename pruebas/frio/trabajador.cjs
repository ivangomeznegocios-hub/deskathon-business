/**
 * MODO FRÍO · un "proceso de función". Lo arranca pruebas/frio/servidor.mjs (no se corre a mano).
 *
 * Carga la función empaquetada como lo hace Vercel en un arranque en frío, atiende UNA petición y se muere
 * (o varias, en el modo "azar"). Además imita lo que en tu máquina no se nota:
 *   - Disco de solo lectura: escribir fuera de la carpeta temporal del sistema truena con EROFS.
 *   - Linux: un archivo de la función pedido con otras mayúsculas o minúsculas "no existe".
 *   - Sin node_modules: la función solo puede usar lo que trae su propio paquete.
 *   - waitUntil y el plazo de @vercel/functions (contexto de la petición, como en Vercel).
 * Todo lo que choque se reporta al servidor frío por IPC (y queda en su bitácora).
 */
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const Module = require('node:module');
const { fileURLToPath } = require('node:url');

const FUNCION = path.resolve(process.env.FRIO_FUNCION || '');
const UNA_SOLA = process.env.FRIO_UNA !== '0';
const DURACION_MS = Number(process.env.FRIO_DURACION_S || 300) * 1000;
/**
 * Lo que se pidió con waitUntil después de contestar. En Vercel puede durar hasta el plazo; aquí se corta antes
 * (1.5 s) porque lo único que lo usa es soltar las conexiones inactivas (attachDatabasePool, ~8 s) y la máquina
 * de pruebas es compartida. No esconde estado en memoria: el proceso igual muere.
 */
const ESPERA_FONDO_MS = Number(process.env.FRIO_ESPERA_FONDO_MS || 1500);
const TEMPORAL = path.resolve(os.tmpdir());

const avisar = (tipo, datos = {}) => {
  try {
    if (process.send) process.send({ tipo, ...datos });
  } catch {
    /* el servidor ya no escucha */
  }
};
const pila = () => (new Error().stack || '').split('\n').slice(3, 9).map((l) => l.trim()).join(' ← ');
const bajo = (ruta, carpeta) => {
  const a = ruta.toLowerCase();
  const b = carpeta.toLowerCase();
  return a === b || a.startsWith(b + path.sep);
};
const aRuta = (p) => {
  if (typeof p === 'string') return path.resolve(p);
  if (p instanceof URL) return path.resolve(fileURLToPath(p));
  if (Buffer.isBuffer(p)) return path.resolve(p.toString());
  return null; // descriptor numérico u otra cosa: no se revisa
};

/* ───────────── 1) Disco de solo lectura ───────────── */

function errorSoloLectura(nombre, ruta) {
  avisar('escritura', { nombre, ruta, pila: pila() });
  const e = new Error(`EROFS: read-only file system, ${nombre} '${ruta}'`);
  e.code = 'EROFS';
  e.errno = -30;
  e.syscall = nombre;
  e.path = ruta;
  return e;
}
const escribible = (p) => {
  const r = aRuta(p);
  return r === null || bajo(r, TEMPORAL);
};
const ESCRIBE = /[wa+]/;
const banderaEscribe = (f) => (typeof f === 'string' ? ESCRIBE.test(f) : typeof f === 'number' ? (f & (fs.constants.O_WRONLY | fs.constants.O_RDWR | fs.constants.O_CREAT | fs.constants.O_APPEND)) !== 0 : false);

function candado(obj, nombre, cualesRutas, modo) {
  const original = obj[nombre];
  if (typeof original !== 'function') return;
  obj[nombre] = function (...args) {
    for (const i of cualesRutas) {
      if (args[i] === undefined) continue;
      if (!escribible(args[i])) {
        const e = errorSoloLectura(nombre, String(aRuta(args[i])));
        if (modo === 'promesa') return Promise.reject(e);
        if (modo === 'callback') {
          const cb = args[args.length - 1];
          if (typeof cb === 'function') return void process.nextTick(cb, e);
        }
        throw e;
      }
    }
    return original.apply(this, args);
  };
}
for (const [nombre, rutas] of [
  ['writeFile', [0]], ['appendFile', [0]], ['mkdir', [0]], ['rm', [0]], ['rmdir', [0]], ['unlink', [0]], ['rename', [0, 1]], ['copyFile', [1]], ['cp', [1]],
  ['symlink', [1]], ['truncate', [0]], ['chmod', [0]], ['utimes', [0]], ['mkdtemp', [0]],
]) {
  candado(fs, `${nombre}Sync`, rutas, 'sincrono');
  candado(fs, nombre, rutas, 'callback');
  candado(fs.promises, nombre, rutas, 'promesa');
}
candado(fs, 'createWriteStream', [0], 'sincrono');
for (const [obj, nombre, modo] of [[fs, 'openSync', 'sincrono'], [fs, 'open', 'callback'], [fs.promises, 'open', 'promesa']]) {
  const original = obj[nombre];
  obj[nombre] = function (ruta, banderas, ...resto) {
    if (banderaEscribe(banderas) && !escribible(ruta)) {
      const e = errorSoloLectura(nombre, String(aRuta(ruta)));
      if (modo === 'promesa') return Promise.reject(e);
      if (modo === 'callback') {
        const cb = [banderas, ...resto].reverse().find((x) => typeof x === 'function');
        if (cb) return void process.nextTick(cb, e);
      }
      throw e;
    }
    return original.call(this, ruta, banderas, ...resto);
  };
}

/* ───────────── 2) Mayúsculas y minúsculas como en Linux (solo dentro de la función) ───────────── */

const realNativo = fs.realpathSync.native;
const vistos = new Map();
const unidad = (r) => r.replace(/^[a-z]:/i, (u) => u.toUpperCase());
function casoExacto(p) {
  const r = aRuta(p);
  if (r === null || !bajo(r, FUNCION)) return true;
  if (vistos.has(r)) return vistos.get(r);
  let ok = true;
  try {
    ok = unidad(realNativo(r)) === unidad(r);
  } catch {
    ok = true; // no existe: que conteste la función original
  }
  vistos.set(r, ok);
  if (!ok) avisar('mayusculas', { ruta: r, pila: pila() });
  return ok;
}
function noExiste(nombre, p) {
  const e = new Error(`ENOENT: no such file or directory, ${nombre} '${String(aRuta(p))}'`);
  e.code = 'ENOENT';
  e.errno = -2;
  e.syscall = nombre;
  e.path = String(aRuta(p));
  return e;
}
for (const nombre of ['readFile', 'stat', 'lstat', 'readdir', 'access', 'open', 'opendir']) {
  for (const [obj, n, modo] of [[fs, `${nombre}Sync`, 'sincrono'], [fs, nombre, 'callback'], [fs.promises, nombre, 'promesa']]) {
    const original = obj[n];
    if (typeof original !== 'function') continue;
    const anterior = original;
    obj[n] = function (ruta, ...resto) {
      if (!casoExacto(ruta)) {
        const e = noExiste(n, ruta);
        if (modo === 'promesa') return Promise.reject(e);
        if (modo === 'callback') {
          const cb = resto.reverse().find((x) => typeof x === 'function');
          if (cb) return void process.nextTick(cb, e);
        }
        throw e;
      }
      return anterior.call(this, ruta, ...resto);
    };
  }
}
{
  const original = fs.existsSync;
  fs.existsSync = (ruta) => (casoExacto(ruta) ? original(ruta) : false);
  const lectura = fs.createReadStream;
  fs.createReadStream = function (ruta, ...resto) {
    if (!casoExacto(ruta)) throw noExiste('open', ruta);
    return lectura.call(this, ruta, ...resto);
  };
}

/* ───────────── 3) Sin node_modules: solo lo que trae el paquete ───────────── */

Module._nodeModulePaths = () => [path.join(FUNCION, 'node_modules')];
Module.globalPaths.length = 0;

/* ───────────── 4) Contexto de la petición (waitUntil y plazo), como en Vercel ───────────── */

const pendientes = new Set();
let plazo = Date.now() + DURACION_MS;
globalThis[Symbol.for('@vercel/request-context')] = {
  get: () => ({
    waitUntil(promesa) {
      const p = Promise.resolve(promesa).catch(() => {});
      pendientes.add(p);
      p.finally(() => pendientes.delete(p));
    },
    deadline: plazo,
    headers: {},
  }),
};

/* ───────────── 5) Cargar la función y atender ───────────── */

process.chdir(FUNCION);
const t0 = Date.now();
let manejador;
try {
  manejador = require(path.join(FUNCION, 'index.js'));
} catch (e) {
  avisar('no_cargo', { error: String(e && e.stack ? e.stack : e).slice(0, 2000) });
  process.exit(1);
}
const cargaMs = Date.now() - t0;

let atendidas = 0;
const servidor = http.createServer((req, res) => {
  atendidas++;
  if (UNA_SOLA && atendidas > 1) {
    res.writeHead(503, { 'content-type': 'text/plain' });
    return res.end('Este proceso ya atendió su petición.');
  }
  plazo = Date.now() + DURACION_MS;
  const inicio = Date.now();
  const ruta = req.url;
  res.on('close', async () => {
    avisar('respondio', { ms: Date.now() - inicio, estado: res.statusCode, ruta });
    if (!UNA_SOLA) return;
    // Como Vercel: lo que se pidió con waitUntil sigue hasta su plazo; todo lo demás muere con el proceso.
    const hasta = Math.min(plazo, Date.now() + ESPERA_FONDO_MS);
    while (pendientes.size > 0 && Date.now() < hasta) {
      await Promise.race([Promise.allSettled([...pendientes]), new Promise((r) => setTimeout(r, Math.max(10, hasta - Date.now())))]);
    }
    avisar('fin', { conWaitUntil: Date.now() - inicio });
    process.exit(0);
  });
  try {
    manejador(req, res);
  } catch (e) {
    avisar('trono', { error: String(e && e.stack ? e.stack : e).slice(0, 2000) });
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
});
servidor.requestTimeout = 0;
servidor.headersTimeout = 0;
servidor.keepAliveTimeout = 1;
servidor.listen(0, '127.0.0.1', () => avisar('listo', { puerto: servidor.address().port, cargaMs, memoriaMB: Math.round(process.memoryUsage().rss / 1048576) }));
process.on('disconnect', () => {
  if (UNA_SOLA && atendidas === 0) process.exit(0);
});
