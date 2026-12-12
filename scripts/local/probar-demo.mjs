#!/usr/bin/env node
/**
 * PROBAR LA DEMOSTRACIÓN ESTÁTICA como la serviría GitHub Pages: solo la subcarpeta existe, nada más.
 *
 *   node scripts/local/probar-demo.mjs                      sirve tmp/L/demo en http://127.0.0.1:5195/deskathon-business/
 *   node scripts/local/probar-demo.mjs --puerto 5195 --base /deskathon-business/ --carpeta tmp/L/demo
 *   node scripts/local/probar-demo.mjs --solo-servir        la deja abierta para verla a mano
 *
 * Recorre con Chrome sin ventana (Playwright de tmp/G/deska-panels-examples): inicio → plática → hormiguero →
 * fichas → vista previa de la página → resumen, en 390 × 844 y 1100 × 720, y FALLA si algo se pide fuera de la
 * subcarpeta (/api, /recursos, rutas absolutas) o si algo de la subcarpeta no existe. Capturas en tmp/L/demo-capturas/.
 * Carril L.
 */
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { RAIZ } from './preparar.mjs';

const arg = (nombre, defecto) => {
  const i = process.argv.indexOf(`--${nombre}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : defecto;
};
const PUERTO = Number(arg('puerto', '5195'));
const BASE = arg('base', '/deskathon-business/');
const CARPETA = path.resolve(RAIZ, arg('carpeta', path.join('tmp', 'L', 'demo')));
const CAPTURAS = path.join(RAIZ, 'tmp', 'L', 'demo-capturas');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json' };

if (!existsSync(path.join(CARPETA, 'index.html'))) {
  console.error(`No hay demostración en ${CARPETA}. Corre antes: node scripts/local/demo.mjs`);
  process.exit(1);
}

/* ── Hospedaje estático de mentiras: solo existe la subcarpeta (como GitHub Pages) ── */
const fuera = [];
const faltan = [];
const servidor = createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const ruta = decodeURIComponent(u.pathname);
  if (ruta === BASE.replace(/\/$/, '')) {
    res.writeHead(301, { location: BASE });
    return res.end();
  }
  if (!ruta.startsWith(BASE)) {
    fuera.push(ruta);
    res.writeHead(404, { 'content-type': 'text/plain' });
    return res.end('fuera de la subcarpeta');
  }
  let archivo = path.resolve(CARPETA, `.${ruta.slice(BASE.length - 1)}`);
  if (archivo.startsWith(CARPETA) && existsSync(archivo) && statSync(archivo).isDirectory()) archivo = path.join(archivo, 'index.html');
  if (!archivo.startsWith(CARPETA) || !existsSync(archivo)) {
    faltan.push(ruta);
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(readFileSync(path.join(CARPETA, '404.html')));
  }
  res.writeHead(200, { 'content-type': TIPOS[path.extname(archivo)] ?? 'application/octet-stream' });
  res.end(readFileSync(archivo));
});
await new Promise((listo) => servidor.listen(PUERTO, '127.0.0.1', listo));
const URL_DEMO = `http://127.0.0.1:${PUERTO}${BASE}`;
console.log(`Demostración servida en ${URL_DEMO}`);
if (process.argv.includes('--solo-servir')) {
  console.log('Ciérrala con Ctrl+C.');
} else {
  await recorrer().finally(() => servidor.close());
}

async function recorrer() {
  mkdirSync(CAPTURAS, { recursive: true });
  const dirPw = process.env.PLAYWRIGHT_DIR ?? path.join(RAIZ, 'tmp', 'G', 'deska-panels-examples');
  const { chromium } = createRequire(path.join(dirPw, 'package.json'))('playwright');
  const esperar = (ms) => new Promise((listo) => setTimeout(listo, ms));
  let fallas = 0;
  const anotar = (ok, texto) => {
    if (ok === false) fallas++;
    console.log(`${ok === true ? '✔' : ok === false ? '✘' : '·'} ${texto}`);
  };
  const primerVisible = async (loc) => {
    const n = await loc.count().catch(() => 0);
    for (let i = 0; i < n; i++) if (await loc.nth(i).isVisible().catch(() => false)) return loc.nth(i);
    return null;
  };
  const clicEn = async (p, textos) => {
    for (const t of textos) {
      for (const rol of ['button', 'link', 'tab']) {
        const el = await primerVisible(p.getByRole(rol, { name: t, exact: typeof t === 'string' }));
        if (el && (await el.isEnabled().catch(() => false))) {
          await el.click({ timeout: 4000 }).catch(() => undefined);
          return String(t);
        }
      }
    }
    return null;
  };
  const ajenos = new Set();
  const errores = [];
  const vigilar = (p) => {
    p.on('request', (r) => {
      const u = new URL(r.url());
      if (['data:', 'blob:', 'about:'].includes(u.protocol)) return;
      if (u.host !== `127.0.0.1:${PUERTO}`) ajenos.add(`${u.protocol}//${u.host}`);
    });
    p.on('pageerror', (e) => errores.push(String(e.message ?? e)));
  };

  const navegador = await chromium.launch({ channel: process.env.NAVEGADOR ?? 'chrome', headless: true });
  try {
    for (const [nombre, viewport] of [
      ['celular', { width: 390, height: 844 }],
      ['panel', { width: 1100, height: 720 }],
    ]) {
      const ctx = await navegador.newContext({ viewport, locale: 'es-MX' });
      const p = await ctx.newPage();
      vigilar(p);
      const r = await p.goto(URL_DEMO, { waitUntil: 'domcontentloaded' });
      anotar(r?.ok() === true, `[${nombre}] Abre ${URL_DEMO} (${r?.status()})`);
      const campo = p.locator('textarea').first();
      await campo.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => undefined);
      await p.screenshot({ path: path.join(CAPTURAS, `${nombre}-01-inicio.png`) });
      // Lo que ven los jueces es la liga tal cual; para llegar hondo en la prueba, la plática se contesta sola.
      await p.goto(`${URL_DEMO}?auto&velocidad=5`, { waitUntil: 'domcontentloaded' });
      await campo.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => undefined);
      if (await campo.isVisible().catch(() => false)) {
        await campo.fill('Vendo pasteles para bodas en Puebla, se llama Dulce Lupita.');
        anotar(!!(await clicEn(p, ['Empezar', /Empezar/])), `[${nombre}] Escribo la frase y toco «Empezar»`);
      } else anotar(false, `[${nombre}] No encontré dónde escribir la frase`);

      const tocados = [];
      let bajo = false;
      const fin = Date.now() + 90_000;
      while (Date.now() < fin) {
        await esperar(1500);
        const t = await clicEn(p, ['Bajar al hormiguero', /Bajar al hormiguero/, 'Sí, son míos', 'Sí, es mío', 'Sí', 'Continuar', 'Seguir', '¡Vamos!', 'Arrancar', 'Empezar revisión', 'Después']);
        if (t) {
          tocados.push(t);
          if (/Bajar al hormiguero/.test(t)) {
            bajo = true;
            break;
          }
        }
      }
      anotar(bajo ? true : null, `[${nombre}] Plática: ${tocados.join(' → ') || '(sin botones)'}`);
      await esperar(3000);
      await p.screenshot({ path: path.join(CAPTURAS, `${nombre}-02-hormiguero.png`) });

      // Fichas de cada hormiguita y, si aparece, la vista previa de la página (usa demo/landing.html).
      for (const h of ['Marca', 'Redes', 'Visibilidad', 'Infraestructura']) {
        if (await clicEn(p, [h, new RegExp(`^${h}`)])) {
          await esperar(1200);
          await p.screenshot({ path: path.join(CAPTURAS, `${nombre}-03-${h.toLowerCase()}.png`) });
        }
      }
      const camara = await primerVisible(p.getByRole('button', { name: /Tu página/ }));
      if (camara) {
        await camara.click({ timeout: 4000 }).catch(() => undefined);
        await esperar(2500);
        await p.screenshot({ path: path.join(CAPTURAS, `${nombre}-04-tu-pagina.png`) });
        const marcos = p.frames().map((f) => f.url()).filter((u) => u && u !== 'about:blank' && u !== p.url());
        anotar(null, `[${nombre}] Ficha «Tu página» abierta; marcos: ${marcos.join(', ') || 'ninguno'}`);
      }
      if (await clicEn(p, ['Resumen', /Resumen/])) {
        await esperar(2000);
        await p.screenshot({ path: path.join(CAPTURAS, `${nombre}-05-resumen.png`) });
        anotar(true, `[${nombre}] Abrí el resumen`);
      }
      await ctx.close();
    }
  } finally {
    await navegador.close();
  }
  anotar(fuera.length === 0, fuera.length ? `Pidió cosas FUERA de la subcarpeta: ${[...new Set(fuera)].join(', ')}` : 'Nada se pidió fuera de la subcarpeta (ni /api ni /recursos ni rutas absolutas)');
  anotar(faltan.length === 0, faltan.length ? `Faltan archivos dentro de la subcarpeta: ${[...new Set(faltan)].join(', ')}` : 'Todo lo pedido dentro de la subcarpeta existe');
  anotar(ajenos.size === 0, ajenos.size ? `Pidió a otros sitios: ${[...ajenos].join(', ')}` : 'Ninguna petición a otros sitios');
  anotar(errores.length === 0 ? true : null, `Errores de la página: ${errores.length ? errores.slice(0, 3).join(' | ') : 'ninguno'}`);
  console.log(`\nCapturas en ${path.relative(RAIZ, CAPTURAS)} · ${fallas ? `${fallas} falla(s)` : 'sin fallas'}`);
  process.exitCode = fallas ? 1 : 0;
}
