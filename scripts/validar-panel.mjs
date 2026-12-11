#!/usr/bin/env node
/**
 * Revisa el panel compilado antes de cargarlo en Deska.
 *
 *   npm run validar:panel                 revisa panel/
 *   node scripts/validar-panel.mjs otra   revisa otra carpeta
 *
 * 1. Reglas de paquete de Deska (`scripts/panel/reglas-deska.mjs`, copia del validador oficial del repo de
 *    ejemplos, al día con deska.dev): manifiesto, nombres, archivos, tamaños.
 * 2. Lo que se bloquea dentro del marco aislado, buscado en el código compilado (`scripts/panel/prohibido.mjs`):
 *    almacenamiento del navegador, eval, ventanas, marcos, portapapeles del navegador, navegación…
 * 3. El HTML: el SDK de Deska antes que todo, un solo script clásico, nada de <base>, <iframe> ni módulos.
 * 4. Recursos de otros sitios: solo se permiten los hosts https declarados en `network`/`embeds`.
 *
 * Sale con código 1 si algo falla y dice qué archivo y por qué.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { buscar, HOSTS_SIN_RED, REGLAS } from './panel/prohibido.mjs';
import { checkPanelFolder } from './panel/reglas-deska.mjs';

const carpeta = path.resolve(process.argv[2] ?? 'panel');
const nombreCarpeta = path.relative(process.cwd(), carpeta) || '.';
const errores = [];
const avisos = [];
const error = (archivo, motivo) => errores.push(`${archivo}: ${motivo}`);
const aviso = (archivo, motivo) => avisos.push(`${archivo}: ${motivo}`);

if (!existsSync(path.join(carpeta, 'panel.json'))) {
  console.error(`✗ No encontré ${nombreCarpeta}/panel.json. Compila primero: npm run build:panel`);
  process.exit(1);
}

/* 1 · Reglas de paquete de Deska */
const paquete = await checkPanelFolder(carpeta);
if (!paquete.ok) for (const e of paquete.errors) error('panel.json / paquete', e);
for (const w of paquete.warnings ?? []) aviso('panel.json', w);

let manifiesto = {};
try {
  manifiesto = JSON.parse(readFileSync(path.join(carpeta, 'panel.json'), 'utf8'));
} catch {
  /* ya lo reportó el paso 1 */
}
const declarados = new Set([...(manifiesto.network ?? []), ...(manifiesto.embeds ?? [])].map((h) => String(h).toLowerCase()));
const hostPermitido = (host) => declarados.has(host.toLowerCase());

/* Archivos de código */
function listar(dir, base = '') {
  const salida = [];
  for (const nombre of readdirSync(path.join(dir, base))) {
    if (nombre.startsWith('.')) continue;
    const rel = base ? `${base}/${nombre}` : nombre;
    if (statSync(path.join(dir, rel)).isDirectory()) salida.push(...listar(dir, rel));
    else salida.push(rel);
  }
  return salida;
}
const archivos = listar(carpeta);
const deCodigo = archivos.filter((f) => /\.(m?js|html?|css)$/i.test(f));
const externos = new Map(); // host → archivos donde aparece (enlaces, no pedidos)
let llamaReady = false;

function anotarExternos(archivo, texto) {
  for (const m of texto.matchAll(/\bhttps?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)) {
    const host = m[1].toLowerCase();
    if (HOSTS_SIN_RED.has(host) || hostPermitido(host)) continue;
    if (!externos.has(host)) externos.set(host, new Set());
    externos.get(host).add(archivo);
  }
}

function revisarJs(archivo, texto) {
  for (const { regla, fragmento } of buscar(texto, REGLAS.filter((r) => !r.soloFuente))) {
    const linea = `${regla.motivo}. En su lugar: ${regla.cambio}.  «${fragmento.slice(0, 110)}»`;
    if (regla.nivel === 'error') error(archivo, linea);
    else aviso(archivo, linea);
  }
  // Pedidos de red con dirección fija: solo a hosts declarados.
  for (const m of texto.matchAll(/\b(fetch|new\s+(?:EventSource|WebSocket))\s*\(\s*["'`]([a-z]+):\/\/([^"'`/:]+)/gi)) {
    if (m[2].toLowerCase() !== 'https' || !hostPermitido(m[3])) {
      error(archivo, `pide ${m[2]}://${m[3]} y ese sitio no está declarado en network (Deska lo bloquea)`);
    }
  }
  if (/\.ready\(\)/.test(texto)) llamaReady = true;
  anotarExternos(archivo, texto);
}

function revisarCss(archivo, texto) {
  for (const m of texto.matchAll(/@import\s+(?:url\(\s*)?["']?((?:https?:)?\/\/[^"')\s;]+)/gi)) {
    error(archivo, `@import de otro sitio (${m[1].slice(0, 60)}): las hojas de estilo van dentro del paquete`);
  }
  for (const m of texto.matchAll(/url\(\s*["']?((?:https?:)?\/\/([^/"')\s]+)[^"')\s]*)/gi)) {
    if (!/^https:/i.test(m[1]) || !hostPermitido(m[2])) error(archivo, `recurso de otro sitio en CSS (${m[1].slice(0, 70)}): va dentro del paquete`);
  }
  if (/fonts\.(googleapis|gstatic)\.com/.test(texto)) error(archivo, 'usa Google Fonts: Deska las rechaza (las fuentes van dentro del paquete)');
}

function recursoDeOtroSitio(valor) {
  const v = valor.trim();
  if (!/^(https?:)?\/\//i.test(v)) return null; // relativo, data:, blob:… se quedan en el paquete
  const m = /^(?:(https?):)?\/\/([^/?#:]+)/i.exec(v);
  if (!m) return null;
  return m[1]?.toLowerCase() === 'https' && hostPermitido(m[2]) ? null : v;
}

function revisarHtml(archivo, texto, esEntrada) {
  if (/<script\b[^>]*\btype\s*=\s*["']?module\b/i.test(texto)) error(archivo, 'tiene <script type="module">: el panel se compila como un solo app.js clásico (revisa la compilación)');
  if (/<(iframe|frame|object|embed)\b/i.test(texto)) error(archivo, 'tiene un marco (<iframe>, <object> o <embed>): en el panel están bloqueados');
  if (/<base\b/i.test(texto)) error(archivo, 'tiene <base>: el panel lo bloquea (base-uri none)');
  if (/<meta\b[^>]*http-equiv\s*=\s*["']?refresh/i.test(texto)) error(archivo, 'tiene un <meta refresh>: navegar desconecta el panel');
  if (/\btarget\s*=\s*["']?_blank/i.test(texto)) aviso(archivo, 'tiene target="_blank": en el panel no abre nada');
  if (/\bcrossorigin\b/i.test(texto)) aviso(archivo, 'tiene crossorigin: no hace falta en el panel');

  // Recursos que el navegador pide solo: src, srcset, poster, <link href> y url() en estilos.
  for (const m of texto.matchAll(/<(?!a\b)(\w+)\b[^>]*?\s(src|poster|data)\s*=\s*["']([^"']+)["']/gi)) {
    const fuera = recursoDeOtroSitio(m[3]);
    if (fuera) error(archivo, `<${m[1]} ${m[2]}="${fuera.slice(0, 70)}">: recurso de otro sitio no declarado`);
  }
  for (const m of texto.matchAll(/\ssrcset\s*=\s*["']([^"']+)["']/gi)) {
    for (const parte of m[1].split(',')) {
      const fuera = recursoDeOtroSitio(parte.trim().split(/\s+/)[0] ?? '');
      if (fuera) error(archivo, `srcset con recurso de otro sitio: ${fuera.slice(0, 70)}`);
    }
  }
  for (const m of texto.matchAll(/<link\b[^>]*\shref\s*=\s*["']([^"']+)["'][^>]*>/gi)) {
    const fuera = recursoDeOtroSitio(m[1]);
    if (fuera) error(archivo, `<link href="${fuera.slice(0, 70)}">: recurso de otro sitio no declarado`);
  }
  for (const m of texto.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) revisarCss(`${archivo} (<style>)`, m[1]);
  for (const m of texto.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)) revisarCss(`${archivo} (style=)`, m[1]);
  for (const m of texto.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)) revisarJs(`${archivo} (<script>)`, m[1]);

  if (!esEntrada) return;
  // La entrada debe cargar el SDK de Deska antes que cualquier otro script.
  const scripts = [...texto.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi)].map((m) => m[1]);
  if (!scripts.includes('/__deska/sdk.js')) error(archivo, 'no carga el SDK de Deska: falta <script src="/__deska/sdk.js"></script>');
  else if (scripts[0] !== '/__deska/sdk.js') error(archivo, 'el SDK de Deska (/__deska/sdk.js) debe cargarse antes que los demás scripts');
  for (const src of scripts) {
    if (src === '/__deska/sdk.js') continue;
    const fuera = recursoDeOtroSitio(src);
    if (fuera) error(archivo, `script de otro sitio (${fuera.slice(0, 70)}): los scripts van dentro del paquete`);
    else if (!existsSync(path.join(carpeta, path.dirname(archivo), src.split(/[?#]/)[0]))) error(archivo, `el script ${src} no está en la carpeta`);
  }
  for (const m of texto.matchAll(/<link\b[^>]*\brel\s*=\s*["']?stylesheet[^>]*\bhref\s*=\s*["']([^"']+)["']/gi)) {
    if (!recursoDeOtroSitio(m[1]) && !existsSync(path.join(carpeta, path.dirname(archivo), m[1].split(/[?#]/)[0]))) error(archivo, `la hoja de estilos ${m[1]} no está en la carpeta`);
  }
}

const entrada = manifiesto?.contributes?.panel?.entry ?? 'index.html';
for (const archivo of deCodigo) {
  const texto = readFileSync(path.join(carpeta, archivo), 'utf8');
  if (/\.m?js$/i.test(archivo)) revisarJs(archivo, texto);
  else if (/\.css$/i.test(archivo)) revisarCss(archivo, texto);
  else revisarHtml(archivo, texto, archivo === entrada);
}
if (!llamaReady) error('app.js', 'la app nunca llama deska.ready(): Deska la daría por muerta (lo hace web/src/plataforma/deska.ts)');

/* Reporte */
const host = (manifiesto.network ?? [])[0];
const modo = host ? `servidor https://${host}` : 'modo demostración (sin red)';
console.log(`Revisando ${nombreCarpeta}/ · ${manifiesto.name ?? '¿sin nombre?'} ${manifiesto.version ?? ''} · ${modo}`);
console.log(paquete.ok ? '✓ Reglas de paquete de Deska' : '✗ Reglas de paquete de Deska');
console.log(errores.length ? `✗ ${errores.length} problema(s):` : '✓ Nada prohibido para el marco aislado');
for (const e of errores) console.log(`  ✗ ${e}`);
for (const a of avisos) console.log(`  · aviso: ${a}`);
if (externos.size) {
  const lista = [...externos.keys()].sort();
  console.log(`· Enlaces a otros sitios dentro del código (${lista.length}). No son pedidos de red: se abren con deska.openUrl.`);
  console.log(`  ${lista.join(', ')}`);
}
const peso = archivos.reduce((n, f) => n + statSync(path.join(carpeta, f)).size, 0);
console.log(`· ${archivos.length} archivos, ${(peso / 1024).toFixed(0)} KB · permisos: ${(manifiesto.permissions ?? []).join(', ') || 'ninguno'} · sdk ${manifiesto.sdk}`);
if (errores.length) {
  console.log('\nEl panel NO está listo para Deska.');
  process.exit(1);
}
console.log('\nListo para cargarse en Deska (Biblioteca de paneles → Build a panel → Load a folder).');
