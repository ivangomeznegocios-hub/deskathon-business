#!/usr/bin/env node
/**
 * Arma lo que Vercel publica (formato "Build Output API v3") en .vercel/output:
 *
 *   static/                    la interfaz (web/dist) y /recursos (fuentes y arte, servidos directo)
 *   functions/api.func/        el servidor completo en un archivo + sus recursos (≤ 300 s por invocación)
 *   config.json                /api, /s, /l y /f van al servidor; lo demás es la interfaz
 *
 *   npm run build:vercel            compila la interfaz y arma todo
 *   npm run build:vercel -- --sin-web   reutiliza web/dist tal como está
 *
 * Vercel corre este mismo comando (vercel.json → buildCommand). Dueño: coordinador.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { empaquetarServidor } from './construir-servidor.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SALIDA = path.join(RAIZ, '.vercel', 'output');
const FUNCION = path.join(SALIDA, 'functions', 'api.func');
const ESTATICO = path.join(SALIDA, 'static');
const escribir = (archivo, dato) => writeFileSync(archivo, `${JSON.stringify(dato, null, 2)}\n`);

// 1) La interfaz
if (!process.argv.includes('--sin-web')) {
  const r = spawnSync('npx', ['vite', 'build'], { cwd: RAIZ, stdio: 'inherit', shell: true });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
if (!existsSync(path.join(RAIZ, 'web', 'dist', 'index.html'))) {
  console.error('No existe web/dist/index.html. Corre primero: npm run build');
  process.exit(1);
}

rmSync(SALIDA, { recursive: true, force: true });
mkdirSync(FUNCION, { recursive: true });
mkdirSync(ESTATICO, { recursive: true });

// 2) Lo estático: la interfaz y los recursos públicos
cpSync(path.join(RAIZ, 'web', 'dist'), ESTATICO, { recursive: true });
if (existsSync(path.join(RAIZ, 'recursos'))) cpSync(path.join(RAIZ, 'recursos'), path.join(ESTATICO, 'recursos'), { recursive: true });

// 3) El servidor: un archivo + sus recursos
const peso = await empaquetarServidor(path.join(FUNCION, 'servidor.cjs'));
writeFileSync(path.join(FUNCION, 'index.js'), "const m = require('./servidor.cjs');\nmodule.exports = m.default || m;\n");
escribir(path.join(FUNCION, 'package.json'), { type: 'commonjs' });
escribir(path.join(FUNCION, '.vc-config.json'), {
  runtime: 'nodejs22.x',
  handler: 'index.js',
  launcherType: 'Nodejs',
  shouldAddHelpers: false,
  supportsResponseStreaming: true,
  maxDuration: Number(process.env.DURACION_MAXIMA ?? 300),
});
if (existsSync(path.join(RAIZ, 'recursos'))) cpSync(path.join(RAIZ, 'recursos'), path.join(FUNCION, 'recursos'), { recursive: true });

// 4) Las rutas
const AL_SERVIDOR = '/api?__ruta=';
escribir(path.join(SALIDA, 'config.json'), {
  version: 3,
  routes: [
    // Lo compilado de la interfaz no cambia de nombre sin cambiar de contenido: se guarda un año.
    { src: '^/assets/(.*)$', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
    { src: '^/recursos/(.*)$', headers: { 'cache-control': 'public, max-age=86400', 'access-control-allow-origin': '*' }, continue: true },
    { src: '^/api$', dest: `${AL_SERVIDOR}/api` },
    { src: '^/api/(.*)$', dest: `${AL_SERVIDOR}/api/$1` },
    { src: '^/(s|l|f)/(.*)$', dest: `${AL_SERVIDOR}/$1/$2` },
    { handle: 'filesystem' },
    // Lo que no es archivo ni servidor es la interfaz (la liga privada de cada negocio vive ahí).
    { src: '^/(?!assets/|recursos/).*$', dest: '/index.html' },
  ],
});

console.log(`Listo para Vercel: .vercel/output (servidor ${(peso / 1024 / 1024).toFixed(1)} MB)`);
