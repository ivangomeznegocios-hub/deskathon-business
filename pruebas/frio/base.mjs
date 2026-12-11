#!/usr/bin/env node
/**
 * POSTGRES DE VERDAD para las pruebas del carril P · puerto 5544, datos en tmp/P/pgdata.
 *
 * Se parece a Neon en lo que importa: contraseña con SCRAM, SSL obligatorio (solo `hostssl`) y el
 * controlador `pg` hablándole por red. No instala nada en el sistema: usa los binarios del paquete
 * `embedded-postgres`, instalado SOLO dentro de tmp/P (nunca en la raíz del proyecto):
 *
 *   npm install --prefix tmp/P embedded-postgres@17.12.0-beta.19
 *
 *   node pruebas/frio/base.mjs iniciar     crea (si hace falta) y arranca; imprime la DATABASE_URL
 *   node pruebas/frio/base.mjs vaciar      borra y vuelve a crear las bases "deskant" y "deskant2"
 *   node pruebas/frio/base.mjs url         imprime la DATABASE_URL (con SSL verificado)
 *   node pruebas/frio/base.mjs parar
 *
 * La contraseña es de una base local de juguete (127.0.0.1), no es un secreto.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CARPETA = path.join(RAIZ, 'tmp', 'P');
const DATOS = path.join(CARPETA, 'pgdata');
const BITACORA = path.join(CARPETA, 'postgres.log');
const CERTS = path.join(CARPETA, 'certs');
const PUERTO = Number(process.env.PUERTO_BASE ?? 5544);
const USUARIO = 'deskant';
const CLAVE = 'prueba-local-5544';
const BASES = ['deskant', 'deskant2'];

function binarios() {
  const plataforma = `${os.platform() === 'win32' ? 'windows' : os.platform()}-${os.arch()}`;
  const carpeta = path.join(CARPETA, 'node_modules', '@embedded-postgres', plataforma, 'native', 'bin');
  const ext = os.platform() === 'win32' ? '.exe' : '';
  if (!existsSync(path.join(carpeta, `pg_ctl${ext}`))) {
    console.error(`No encontré los binarios de Postgres en ${carpeta}.\nInstálalos SOLO en tmp/P:  npm install --prefix tmp/P embedded-postgres@17.12.0-beta.19`);
    process.exit(1);
  }
  return { initdb: path.join(carpeta, `initdb${ext}`), pgCtl: path.join(carpeta, `pg_ctl${ext}`) };
}

export function urlDeBase(base = 'deskant') {
  const ca = path.join(CERTS, 'ca.crt').replace(/\\/g, '/');
  // verify-full con nuestra propia autoridad: igual de estricto que `sslmode=require` con pg 8 contra Neon.
  return `postgres://${USUARIO}:${CLAVE}@127.0.0.1:${PUERTO}/${base}?sslmode=verify-full&sslrootcert=${encodeURIComponent(ca)}`;
}

function certificados() {
  if (existsSync(path.join(CERTS, 'server.key'))) return true;
  mkdirSync(CERTS, { recursive: true });
  const o = (args) => execFileSync('openssl', args, { cwd: CERTS, stdio: 'pipe' });
  try {
    o(['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '30', '-subj', '/CN=Prueba P CA', '-keyout', 'ca.key', '-out', 'ca.crt']);
    writeFileSync(path.join(CERTS, 'ext.cnf'), 'subjectAltName=IP:127.0.0.1,DNS:localhost\n');
    o(['req', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=127.0.0.1', '-keyout', 'server.key', '-out', 'server.csr']);
    o(['x509', '-req', '-in', 'server.csr', '-CA', 'ca.crt', '-CAkey', 'ca.key', '-CAcreateserial', '-days', '30', '-extfile', 'ext.cnf', '-out', 'server.crt']);
    return true;
  } catch (e) {
    console.error('No pude crear certificados con openssl; la base arrancará sin SSL.', e.message);
    return false;
  }
}

function crear() {
  const { initdb } = binarios();
  const archivoClave = path.join(os.tmpdir(), `p-clave-${process.pid}`);
  writeFileSync(archivoClave, `${CLAVE}\n`);
  try {
    const r = spawnSync(initdb, [`--pgdata=${DATOS}`, '--auth=scram-sha-256', `--username=${USUARIO}`, `--pwfile=${archivoClave}`, '--encoding=UTF8', '--locale=C'], { stdio: 'inherit' });
    if (r.status !== 0) throw new Error('initdb falló');
  } finally {
    rmSync(archivoClave, { force: true });
  }
  const conSsl = certificados();
  const conf = [
    '',
    '# ── carril P ──',
    `port = ${PUERTO}`,
    "listen_addresses = '127.0.0.1'",
    'max_connections = 100',
    'shared_buffers = 64MB',
    "timezone = 'UTC'",
    ...(conSsl ? ['ssl = on', `ssl_cert_file = '${path.join(CERTS, 'server.crt').replace(/\\/g, '/')}'`, `ssl_key_file = '${path.join(CERTS, 'server.key').replace(/\\/g, '/')}'`] : []),
    // Para ver qué tarda y qué choca:
    'log_min_duration_statement = 2000',
    'log_lock_waits = on',
    'deadlock_timeout = 1s',
  ].join('\n');
  appendFileSync(path.join(DATOS, 'postgresql.conf'), `${conf}\n`);
  // Como Neon: solo conexiones con SSL y contraseña.
  writeFileSync(path.join(DATOS, 'pg_hba.conf'), conSsl ? 'hostssl all all 127.0.0.1/32 scram-sha-256\n' : 'host all all 127.0.0.1/32 scram-sha-256\n');
}

async function conectar(base) {
  const requerir = createRequire(path.join(RAIZ, 'package.json'));
  const { Client } = requerir('pg');
  const c = new Client({ connectionString: urlDeBase(base), connectionTimeoutMillis: 3000 });
  await c.connect();
  return c;
}

async function esperarLista(ms = 30_000) {
  const fin = Date.now() + ms;
  for (;;) {
    try {
      const c = await conectar('postgres');
      await c.end();
      return;
    } catch (e) {
      if (Date.now() > fin) throw e;
      await new Promise((r) => setTimeout(r, 400));
    }
  }
}

async function asegurarBases(borrar = false) {
  const c = await conectar('postgres');
  try {
    for (const b of BASES) {
      if (borrar) await c.query(`DROP DATABASE IF EXISTS ${b} WITH (FORCE)`);
      const hay = await c.query('SELECT 1 FROM pg_database WHERE datname = $1', [b]);
      if (!hay.rows.length) await c.query(`CREATE DATABASE ${b}`);
    }
  } finally {
    await c.end();
  }
}

async function iniciar() {
  if (!existsSync(path.join(DATOS, 'PG_VERSION'))) crear();
  try {
    await esperarLista(1500);
  } catch {
    const { pgCtl } = binarios();
    // Separado de esta terminal: la base sigue viva cuando este script termina.
    const hijo = spawn(pgCtl, ['start', '-D', DATOS, '-l', BITACORA, '-w', '-t', '60'], { detached: true, stdio: 'ignore', windowsHide: true });
    hijo.unref();
    await esperarLista(60_000);
  }
  await asegurarBases(false);
  console.log(`Postgres listo en 127.0.0.1:${PUERTO} (SSL obligatorio, SCRAM).`);
  console.log(`DATABASE_URL=${urlDeBase()}`);
}

async function principal() {
  const orden = process.argv[2] ?? 'iniciar';
  if (orden === 'iniciar') return iniciar();
  if (orden === 'url') return console.log(urlDeBase(process.argv[3] ?? 'deskant'));
  if (orden === 'vaciar') {
    await asegurarBases(true);
    return console.log(`Bases ${BASES.join(' y ')} vacías.`);
  }
  if (orden === 'parar') {
    const { pgCtl } = binarios();
    const r = spawnSync(pgCtl, ['stop', '-D', DATOS, '-m', 'fast', '-w'], { stdio: 'inherit' });
    return process.exit(r.status ?? 0);
  }
  console.error('Uso: node pruebas/frio/base.mjs iniciar|vaciar|url|parar');
  process.exit(2);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
