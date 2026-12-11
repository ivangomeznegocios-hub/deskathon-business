#!/usr/bin/env node
/**
 * MODO FRÍO · la función empaquetada para Vercel, atendiendo CADA petición en un proceso nuevo.
 *
 * Arma la función con el mismo empaquetador que `npm run build:vercel` (scripts/construir-servidor.mjs),
 * la deja en tmp/P/funcion/api.func con sus recursos y la sirve en http://127.0.0.1:8793 como Vercel:
 *   /api, /api/*, /s/*, /l/*, /f/*  →  /api?__ruta=…  (una sola función)
 *   lo demás                         →  la interfaz compilada (web/dist), si existe
 * Cada petición cae en un proceso que nunca atendió otra (pruebas/frio/trabajador.cjs): nada en memoria
 * sobrevive entre peticiones, igual que entre invocaciones de Vercel. Las llamadas internas que despachan
 * cada trabajo llegan aquí mismo (URL_PUBLICA) y también corren cada una en su proceso. Si quien llama se
 * va, la invocación sigue (como en Vercel, que no cancela por omisión).
 *
 *   node pruebas/frio/servidor.mjs                     arma y sirve (necesita DATABASE_URL)
 *   --puerto=8793  --listos=2  --modo=nuevo|azar  --procesos=3 (azar)  --sin-armar  --paquete=<api.func>
 *
 * Mientras corre: GET /__frio/estado (cuentas) · POST /__frio/matar-trabajo?patron=[revisar:infraestructura]
 * (mata el proceso que imprima ese texto: un trabajo a medias, para probar al vigilante) o ?tras=8000 (la
 * siguiente invocación de un trabajo, a los 8 s). Bitácora: tmp/P/frio.log.
 */
import { fork } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, createReadStream, createWriteStream, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const bandera = (n) => process.argv.includes(`--${n}`);

const PUERTO = Number(arg('puerto', process.env.PUERTO_FRIO ?? 8793));
const MODO = arg('modo', 'nuevo');
const LISTOS = Math.max(1, Number(arg('listos', 1)));
/** Tope de procesos vivos a la vez (la máquina es compartida): lo que pase espera turno, nada se pierde. */
const MAX_VIVOS = Math.max(3, Number(arg('max-vivos', 5)));
const PROCESOS = Math.max(1, Number(arg('procesos', 3)));
const DURACION_S = Number(process.env.DURACION_MAXIMA ?? 300);
const CARPETA = path.join(RAIZ, 'tmp', 'P', 'funcion');
const FUNCION = path.join(CARPETA, 'api.func');
const ESTATICO = path.join(RAIZ, 'web', 'dist');
const ORIGEN = `http://127.0.0.1:${PUERTO}`;

if (!process.env.DATABASE_URL) {
  console.error('Falta DATABASE_URL (Postgres de verdad). Arráncalo con: node pruebas/frio/base.mjs iniciar');
  process.exit(1);
}
mkdirSync(path.join(RAIZ, 'tmp', 'P'), { recursive: true });
const bitacora = createWriteStream(path.join(RAIZ, 'tmp', 'P', 'frio.log'), { flags: 'a' });
const hora = () => new Date().toISOString().slice(11, 23);
const anotar = (linea) => bitacora.write(`${hora()} ${linea}\n`);

/* ───────────── 1) Armar la función, igual que construir-vercel.mjs (paso 3) ───────────── */

async function armar() {
  const desde = arg('paquete');
  rmSync(CARPETA, { recursive: true, force: true });
  mkdirSync(FUNCION, { recursive: true });
  if (desde) {
    cpSync(desde, FUNCION, { recursive: true });
    return statSync(path.join(FUNCION, 'servidor.cjs')).size;
  }
  const { empaquetarServidor } = await import(pathToFileURL(path.join(RAIZ, 'scripts', 'construir-servidor.mjs')).href);
  // Los carriles siguen editando: si alguno está a medio cambio y no compila, se reintenta un rato.
  let peso = 0;
  for (let intento = 1; ; intento++) {
    try {
      peso = await empaquetarServidor(path.join(FUNCION, 'servidor.cjs'));
      break;
    } catch (e) {
      const tope = Number(arg('reintentos', 12));
      if (intento >= tope) throw e;
      console.error(`No compiló (intento ${intento} de ${tope}); reintento en 20 s. ${String(e.message).split('\n')[0]}`);
      await new Promise((r) => setTimeout(r, 20_000));
    }
  }
  writeFileSync(path.join(FUNCION, 'index.js'), "const m = require('./servidor.cjs');\nmodule.exports = m.default || m;\n");
  writeFileSync(path.join(FUNCION, 'package.json'), `${JSON.stringify({ type: 'commonjs' }, null, 2)}\n`);
  if (existsSync(path.join(RAIZ, 'recursos'))) cpSync(path.join(RAIZ, 'recursos'), path.join(FUNCION, 'recursos'), { recursive: true });
  return peso;
}

/* ───────────── 2) Procesos de función ───────────── */

const SECRETO = process.env.SECRETO_INTERNO || randomBytes(24).toString('hex');
const entorno = {
  ...process.env,
  VERCEL: '1',
  VERCEL_ENV: 'production',
  VERCEL_REGION: 'dev1',
  VERCEL_URL: `127.0.0.1:${PUERTO}`,
  URL_PUBLICA: ORIGEN,
  SECRETO_INTERNO: SECRETO,
  TOPE_NEGOCIOS_DIA: process.env.TOPE_NEGOCIOS_DIA ?? '1000',
  FRIO_FUNCION: FUNCION,
  FRIO_UNA: MODO === 'nuevo' ? '1' : '0',
  FRIO_DURACION_S: String(DURACION_S),
};
delete entorno.PUERTO_API;
delete entorno.DATOS_LOCALES;

const cuentas = { procesos: 0, peticiones: 0, internas: 0, vivos: 0, maxVivos: 0, escrituras: [], mayusculas: [], noCargo: [], tronaron: [], agotados: 0, matados: 0, estados: {}, cargaMs: [], memoriaMB: [], esperaMs: [], duenoMs: [] };
const listos = [];
const esperando = [];
let arrancando = 0;
let armado = null;
let matarSiguiente = null;
let matarPatron = null;

function crearProceso() {
  let hijo;
  try {
    // Generación joven chica: la máquina es compartida y la memoria virtual escasea.
    hijo = fork(path.join(RAIZ, 'pruebas', 'frio', 'trabajador.cjs'), [], { env: entorno, cwd: FUNCION, stdio: ['ignore', 'pipe', 'pipe', 'ipc'], execArgv: ['--max-semi-space-size=4'] });
  } catch (e) {
    return noSeCreo(e);
  }
  hijo.on('error', (e) => anotar(`[${hijo.pid ?? '?'}] error del proceso: ${e.message}`));
  if (!hijo.pid) return noSeCreo(new Error('sin pid'));
  cuentas.procesos++;
  cuentas.vivos++;
  cuentas.maxVivos = Math.max(cuentas.maxVivos, cuentas.vivos);
  const p = { hijo, pid: hijo.pid, puerto: 0, usado: false, listo: false };
  const eco = (flujo) => (trozo) => {
    for (const l of String(trozo).split(/\r?\n/)) {
      if (!l.trim()) continue;
      bitacora.write(`${hora()} [${hijo.pid}${flujo}] ${l}\n`);
      if (matarPatron && l.includes(matarPatron)) {
        matarPatron = null;
        cuentas.matados++;
        anotar(`[${hijo.pid}] MATADO A PROPÓSITO a media tarea (vio "${l.slice(0, 80)}")`);
        hijo.kill('SIGKILL');
      }
    }
  };
  hijo.stdout.on('data', eco(''));
  hijo.stderr.on('data', eco('!'));
  hijo.on('message', (m) => {
    if (m.tipo === 'listo') {
      p.puerto = m.puerto;
      p.listo = true;
      if (MODO === 'nuevo') arrancando--;
      cuentas.cargaMs.push(m.cargaMs);
      cuentas.memoriaMB.push(m.memoriaMB);
      entregar(p);
    } else if (m.tipo === 'escritura') {
      cuentas.escrituras.push(`${m.nombre} ${m.ruta} ← ${m.pila}`);
      anotar(`[${hijo.pid}] DISCO DE SOLO LECTURA: ${m.nombre} ${m.ruta} ← ${m.pila}`);
    } else if (m.tipo === 'mayusculas') {
      cuentas.mayusculas.push(`${m.ruta} ← ${m.pila}`);
      anotar(`[${hijo.pid}] MAYÚSCULAS (en Linux no existe): ${m.ruta} ← ${m.pila}`);
    } else if (m.tipo === 'no_cargo') {
      cuentas.noCargo.push(m.error);
      anotar(`[${hijo.pid}] LA FUNCIÓN NO CARGÓ: ${m.error}`);
    } else if (m.tipo === 'trono') {
      cuentas.tronaron.push(m.error);
      anotar(`[${hijo.pid}] TRONÓ: ${m.error}`);
    } else if (m.tipo === 'fin' && m.conWaitUntil > 0) {
      // nada: el proceso se va solo
    }
  });
  hijo.on('exit', (codigo, senal) => {
    cuentas.vivos--;
    if (!p.listo && MODO === 'nuevo') arrancando--;
    if (codigo && codigo !== 0) anotar(`[${hijo.pid}] terminó con código ${codigo}${senal ? ` (${senal})` : ''}`);
    const i = listos.indexOf(p);
    if (i >= 0) listos.splice(i, 1);
    if (MODO === 'azar' && !cerrando) setTimeout(crearProceso, 200);
    else reponer();
  });
  return p;
}

/** No se pudo crear un proceso (memoria): se reintenta en un momento, sin tumbar el servidor. */
function noSeCreo(e) {
  cuentas.sinCrear = (cuentas.sinCrear ?? 0) + 1;
  anotar(`NO SE PUDO CREAR UN PROCESO (${e.code ?? e.message}); reintento en 2 s`);
  if (MODO === 'nuevo') arrancando--;
  setTimeout(() => (MODO === 'azar' ? crearProceso() : reponer()), 2000);
  return null;
}

function entregar(p) {
  if (MODO === 'azar') return listos.push(p);
  const quien = esperando.shift();
  if (quien) quien(p);
  else listos.push(p);
}

function reponer() {
  // Uno de reserva siempre listo, sin pasar del tope de procesos vivos.
  while (MODO === 'nuevo' && !cerrando && listos.length + arrancando < LISTOS + esperando.length && cuentas.vivos < MAX_VIVOS) {
    arrancando++;
    if (crearProceso() === null) break;
  }
}
/**
 * El dueño va primero en la fila de procesos (`primero`). En Vercel nada se forma: el tope de procesos es
 * solo de esta máquina, y así no se mide como lentitud del servidor lo que es espera de aquí.
 */
function tomarProceso(primero = false) {
  if (MODO === 'azar') {
    if (listos.length === 0) return new Promise((r) => (primero ? esperando.unshift(r) : esperando.push(r)));
    return Promise.resolve(listos[Math.floor(Math.random() * listos.length)]);
  }
  const p = listos.shift();
  const promesa = p ? Promise.resolve(p) : new Promise((r) => (primero ? esperando.unshift(r) : esperando.push(r)));
  reponer();
  return promesa;
}

/** Los trabajos usan como mucho MAX_VIVOS − 1 procesos: siempre queda uno para lo que pide el dueño. */
let internasEnCurso = 0;
const internasEnFila = [];
async function lugarParaTrabajo() {
  while (MODO === 'nuevo' && internasEnCurso >= MAX_VIVOS - 1) await new Promise((r) => internasEnFila.push(r));
  internasEnCurso++;
  let soltado = false;
  return () => {
    if (soltado) return;
    soltado = true;
    internasEnCurso--;
    internasEnFila.shift()?.();
  };
}

/* ───────────── 3) El "Vercel" de mentiritas ───────────── */

const A_LA_FUNCION = /^\/(api|s|l|f)(\/|$)/;
let cerrando = false;

function estadoFrio() {
  const prom = (xs) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
  const p95 = (xs) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * 0.95))] : 0);
  return {
    modo: MODO,
    procesos: cuentas.procesos,
    vivos: cuentas.vivos,
    maxVivos: cuentas.maxVivos,
    peticiones: cuentas.peticiones,
    internas: cuentas.internas,
    internasVacias: cuentas.internasVacias ?? 0,
    porEstado: cuentas.estados,
    cargaMsPromedio: prom(cuentas.cargaMs),
    memoriaMBPromedio: prom(cuentas.memoriaMB),
    esperaMsPromedio: prom(cuentas.esperaMs),
    duenoMsPromedio: prom(cuentas.duenoMs),
    duenoMsP95: p95(cuentas.duenoMs),
    agotados: cuentas.agotados,
    sinCrear: cuentas.sinCrear ?? 0,
    matados: cuentas.matados,
    escrituras: cuentas.escrituras,
    mayusculas: cuentas.mayusculas,
    noCargo: cuentas.noCargo,
    tronaron: cuentas.tronaron,
  };
}

function servirEstatico(u, res) {
  const pedido = path.normalize(decodeURIComponent(u.pathname)).replace(/^([/\\])+/, '');
  for (const base of [ESTATICO, RAIZ]) {
    const archivo = path.join(base, pedido);
    const permitido = base === ESTATICO ? archivo.startsWith(ESTATICO) : pedido.startsWith(`recursos${path.sep}`);
    if (pedido && permitido && existsSync(archivo) && statSync(archivo).isFile()) return createReadStream(archivo).pipe(res);
  }
  const indice = path.join(ESTATICO, 'index.html');
  if (existsSync(indice)) return createReadStream(indice).pipe(res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }));
  res.writeHead(404).end('Sin interfaz compilada (web/dist).');
}

const servidor = http.createServer(async (req, res) => {
  const u = new URL(req.url, ORIGEN);
  if (u.pathname === '/__frio/estado') return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(estadoFrio()));
  if (u.pathname === '/__frio/matar-trabajo' && req.method === 'POST') {
    if (u.searchParams.get('patron')) {
      matarPatron = u.searchParams.get('patron');
      anotar(`armado: muere el proceso que imprima "${matarPatron}"`);
    } else {
      matarSiguiente = Number(u.searchParams.get('tras') ?? 8000);
      anotar(`armado: la siguiente invocación de un trabajo muere a los ${matarSiguiente} ms`);
    }
    return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: true }));
  }
  if (!A_LA_FUNCION.test(u.pathname)) return servirEstatico(u, res);

  const interna = u.pathname === '/api/interno/trabajos/correr';
  cuentas.peticiones++;
  if (interna) cuentas.internas++;
  // Igual que config.json de construir-vercel.mjs: todo cae en /api con la ruta original en __ruta.
  u.searchParams.set('__ruta', u.pathname);
  const destino = `/api?${u.searchParams.toString()}`;
  const inicio = Date.now();
  // El cuerpo se lee completo aquí: si quien llama se va (su proceso termina), la invocación sigue igual.
  const trozos = [];
  for await (const t of req) trozos.push(t);
  const cuerpo = Buffer.concat(trozos);
  const soltar = interna ? await lugarParaTrabajo() : () => {};
  const p = await tomarProceso(!interna);
  p.usado = true;
  if (MODO === 'nuevo') p.hijo.once('exit', soltar);
  // Lo que esperó aquí por un proceso libre (límite de esta máquina; en Vercel no existe) va aparte.
  const espera = Date.now() - inicio;
  cuentas.esperaMs.push(espera);
  const tomado = Date.now();

  let reloj = null;
  if (MODO === 'nuevo') {
    reloj = setTimeout(() => {
      cuentas.agotados++;
      anotar(`[${p.pid}] SE ACABÓ EL TIEMPO (${DURACION_S} s): ${req.method} ${u.pathname}`);
      p.hijo.kill();
    }, (DURACION_S + 3) * 1000);
    p.hijo.once('exit', () => clearTimeout(reloj));
    if (interna && matarSiguiente != null) {
      const tras = matarSiguiente;
      matarSiguiente = null;
      setTimeout(() => {
        cuentas.matados++;
        anotar(`[${p.pid}] MATADO A PROPÓSITO a los ${tras} ms (trabajo a medias)`);
        p.hijo.kill('SIGKILL');
      }, tras);
    }
  }

  const cabeceras = { ...req.headers, 'content-length': String(cuerpo.length), host: `127.0.0.1:${PUERTO}`, 'x-forwarded-host': `127.0.0.1:${PUERTO}`, 'x-forwarded-proto': 'http', 'x-forwarded-for': req.socket.remoteAddress ?? '127.0.0.1', 'x-vercel-id': `dev1::${randomBytes(6).toString('hex')}` };
  delete cabeceras['transfer-encoding'];
  delete cabeceras.connection;
  const arriba = http.request({ host: '127.0.0.1', port: p.puerto, method: req.method, path: destino, headers: cabeceras, agent: false }, (r) => {
    const clave = `${r.statusCode}`;
    cuentas.estados[clave] = (cuentas.estados[clave] ?? 0) + 1;
    if (!res.destroyed) res.writeHead(r.statusCode ?? 502, r.headers);
    let respuesta = '';
    r.on('data', (trozo) => {
      if (interna && respuesta.length < 200) respuesta += trozo;
      if (!res.destroyed) res.write(trozo);
    });
    r.on('end', () => {
      if (!res.destroyed) res.end();
      soltar();
      // Una llamada interna que no encontró nada que correr es una invocación desperdiciada.
      if (interna && /"tomo"\s*:\s*false/.test(respuesta)) cuentas.internasVacias = (cuentas.internasVacias ?? 0) + 1;
      const ms = Date.now() - tomado;
      if (!interna) cuentas.duenoMs.push(ms);
      anotar(`[${p.pid}] ${req.method} ${u.pathname}${u.search.replace(/[?&]__ruta=[^&]*/, '')} → ${r.statusCode} en ${ms} ms${espera > 50 ? ` (antes esperó ${espera} ms un proceso libre)` : ''}`);
    });
  });
  arriba.on('error', (e) => {
    soltar();
    cuentas.estados.cortada = (cuentas.estados.cortada ?? 0) + 1;
    anotar(`[${p.pid}] ${req.method} ${u.pathname} → sin respuesta (${e.message}) en ${Date.now() - tomado} ms`);
    if (!res.headersSent && !res.destroyed) res.writeHead(502, { 'content-type': 'application/json' }).end('{"error":{"codigo":"cortada","mensaje":"La función se cortó."}}');
  });
  // Si quien llama se va, la invocación NO se cancela (Vercel no cancela por omisión).
  arriba.end(cuerpo);
});
servidor.requestTimeout = 0;
servidor.headersTimeout = 0;

async function principal() {
  if (!bandera('sin-armar') || !existsSync(path.join(FUNCION, 'index.js'))) {
    const t0 = Date.now();
    const peso = await armar();
    console.log(`Función armada en ${Math.round((Date.now() - t0) / 1000)} s (${(peso / 1048576).toFixed(1)} MB): tmp/P/funcion/api.func`);
  }
  armado = true;
  if (MODO === 'azar') for (let i = 0; i < PROCESOS; i++) crearProceso();
  else reponer();
  servidor.listen(PUERTO, '127.0.0.1', () => {
    console.log(`Modo frío (${MODO === 'nuevo' ? 'un proceso nuevo por petición' : `${PROCESOS} procesos al azar`}) en ${ORIGEN} · bitácora tmp/P/frio.log`);
    anotar(`── arranque: modo ${MODO}, puerto ${PUERTO} ──`);
  });
}

function cerrar() {
  if (cerrando) return;
  cerrando = true;
  anotar(`── cierre: ${JSON.stringify(estadoFrio())} ──`);
  servidor.close();
  for (const p of listos) p.hijo.kill();
  setTimeout(() => process.exit(0), 300);
}
process.on('SIGINT', cerrar);
process.on('SIGTERM', cerrar);
process.on('message', (m) => m === 'cerrar' && cerrar());
process.on('disconnect', cerrar);

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
