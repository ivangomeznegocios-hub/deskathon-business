#!/usr/bin/env node
/**
 * PROBAR · recorre «Probar en mi compu» ya abierto, con Chrome sin ventana (Playwright).
 *
 *   node scripts/local/probar.mjs                         contra http://127.0.0.1:8800
 *   node scripts/local/probar.mjs --url http://127.0.0.1:8795 --frase "…" --segundos 120
 *
 * Crea un negocio ficticio, avanza la plática con los botones que aparezcan, baja al hormiguero, abre
 * hormiguitas, recarga (el negocio debe seguir ahí) y guarda capturas en 390 × 844 y 1100 × 720 en
 * tmp/L/capturas/. Revisa que NINGUNA petición salga a Vercel ni a otro sitio que no sea el servidor local.
 * Úsalo con IA de práctica (IA_SIMULADA=1 o sin llaves): no está pensado para gastar IA de verdad.
 *
 * Necesita Playwright, que NO es dependencia del proyecto: lo toma de tmp/G/deska-panels-examples
 * (o PLAYWRIGHT_DIR=<carpeta con node_modules/playwright>). Usa el Chrome instalado. Carril L.
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { RAIZ } from './preparar.mjs';

const arg = (nombre, defecto) => {
  const i = process.argv.indexOf(`--${nombre}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : defecto;
};
const URL_BASE = arg('url', 'http://127.0.0.1:8800').replace(/\/$/, '');
const FRASE = arg('frase', 'Tengo una taquería de canasta en Tlaxcala que se llama Tacos Doña Chela, vendo por pedido para fiestas. Todavía no tengo redes.');
const SEGUNDOS = Number(arg('segundos', '100'));
const CAPTURAS = path.join(RAIZ, 'tmp', 'L', 'capturas');
mkdirSync(CAPTURAS, { recursive: true });

const dirPw = process.env.PLAYWRIGHT_DIR ?? path.join(RAIZ, 'tmp', 'G', 'deska-panels-examples');
const { chromium } = createRequire(path.join(dirPw, 'package.json'))('playwright');

const esperar = (ms) => new Promise((listo) => setTimeout(listo, ms));
const notas = [];
let fallas = 0;
function anotar(ok, texto) {
  if (ok === false) fallas++;
  const marca = ok === true ? '✔' : ok === false ? '✘' : '·';
  notas.push(`${marca} ${texto}`);
  console.log(`${marca} ${texto}`);
}

async function primerVisible(loc) {
  const n = await loc.count().catch(() => 0);
  for (let i = 0; i < n; i++) if (await loc.nth(i).isVisible().catch(() => false)) return loc.nth(i);
  return null;
}

async function clicEn(pagina, textos) {
  for (const t of textos) {
    for (const rol of ['button', 'link']) {
      const el = await primerVisible(pagina.getByRole(rol, { name: t, exact: typeof t === 'string' }));
      if (el && (await el.isEnabled().catch(() => false))) {
        await el.click({ timeout: 4000 }).catch(() => undefined);
        return String(t);
      }
    }
  }
  return null;
}

const ajenas = new Set();
function vigilarRed(pagina) {
  const base = new URL(URL_BASE);
  pagina.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol === 'data:' || u.protocol === 'blob:' || u.protocol === 'about:') return;
    if (u.host !== base.host) ajenas.add(`${u.protocol}//${u.host}`);
  });
}

const navegador = await chromium.launch({ channel: process.env.NAVEGADOR ?? 'chrome', headless: true });
try {
  // ── Celular (390 × 844): el recorrido completo ──
  const celu = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'es-MX' });
  const p = await celu.newPage();
  vigilarRed(p);
  const erroresConsola = [];
  p.on('pageerror', (e) => erroresConsola.push(String(e.message ?? e)));
  const r = await p.goto(`${URL_BASE}/`, { waitUntil: 'domcontentloaded', timeout: 20_000 });
  anotar(r?.ok() === true, `Abre ${URL_BASE}/ (${r?.status()})`);
  const campo = p.locator('textarea').first();
  await campo.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => undefined);
  await p.screenshot({ path: path.join(CAPTURAS, '01-inicio-celular.png') });
  if (!(await campo.isVisible().catch(() => false))) {
    anotar(false, 'No encontré dónde escribir la frase en el inicio');
  } else {
    await campo.fill(FRASE);
    const tocado = await clicEn(p, ['Empezar', /Empezar/]);
    anotar(!!tocado, 'Inicio: escribo la frase y toco «Empezar»');
  }

  // Liga privada del negocio (?n=…)
  await p.waitForURL(/[?&]n=/, { timeout: 20_000 }).catch(() => undefined);
  const id = new URL(p.url()).searchParams.get('n');
  anotar(!!id, `El negocio se creó y la liga lo recuerda (${id ?? 'sin ?n='})`);
  await esperar(2500);
  await p.screenshot({ path: path.join(CAPTURAS, '02-platica-celular.png') });

  // Plática: toca los botones que vayan saliendo; si solo hay caja de texto, contesta algo corto.
  const vistos = [];
  const fin = Date.now() + SEGUNDOS * 1000;
  let contestadas = 0;
  let bajo = false;
  while (Date.now() < fin) {
    await esperar(2000);
    const tocado = await clicEn(p, ['Bajar al hormiguero', /Bajar al hormiguero/, 'Sí, son míos', 'Sí, es mío', 'Continuar', 'Seguir', 'Sí', '¡Vamos!', 'Arrancar', 'Empezar revisión', 'Omitir', 'Después']);
    if (tocado) {
      vistos.push(tocado);
      if (/Bajar al hormiguero/.test(tocado)) {
        bajo = true;
        break;
      }
      continue;
    }
    const caja = await primerVisible(p.locator('form.redactor textarea, textarea'));
    if (caja && contestadas < 3 && (await caja.inputValue().catch(() => '')) === '') {
      await caja.fill(contestadas === 0 ? 'No tengo WhatsApp de negocio todavía, sigue por favor.' : 'Sigue, por favor.');
      await clicEn(p, ['Mandar', /Mandar|Enviar/]);
      contestadas++;
      vistos.push('(contesté en la caja)');
    }
  }
  anotar(vistos.length > 0, `Plática: ${vistos.join(' → ') || 'no apareció ningún botón'}`);
  await p.screenshot({ path: path.join(CAPTURAS, '03-despues-platica-celular.png') });
  anotar(bajo ? true : null, bajo ? 'Bajé al hormiguero' : 'No llegué a «Bajar al hormiguero» en el tiempo de la prueba');
  await esperar(4000);
  await p.screenshot({ path: path.join(CAPTURAS, '04-hormiguero-celular.png') });

  // Una hormiguita desde el dock
  const abierta = await clicEn(p, ['Marca', 'Redes', /Marca/]);
  if (abierta) {
    await esperar(1500);
    await p.screenshot({ path: path.join(CAPTURAS, '05-hormiguita-celular.png') });
  }
  anotar(abierta ? true : null, abierta ? `Abrí la hormiguita «${abierta}»` : 'No encontré el dock con las hormiguitas');

  // Estado en el servidor
  if (id) {
    const estado = await (await fetch(`${URL_BASE}/api/negocios/${encodeURIComponent(id)}`)).json().catch(() => null);
    const camaras = estado?.camaras ?? [];
    const porEstado = {};
    for (const c of camaras) porEstado[c.estado] = (porEstado[c.estado] ?? 0) + 1;
    anotar(!!estado?.negocio, `Servidor: etapa «${estado?.negocio?.etapa ?? '¿?'}», ${estado?.mensajes?.length ?? 0} mensajes, ${camaras.length} cámaras ${JSON.stringify(porEstado)}, ${estado?.entregables?.length ?? 0} entregables`);
  }

  // Recargar: el negocio sigue ahí (memoria del navegador + liga)
  await p.goto(`${URL_BASE}/`, { waitUntil: 'domcontentloaded' });
  await esperar(3000);
  const sigue = new URL(p.url()).searchParams.get('n') === id || (await p.locator('textarea').first().isVisible().catch(() => false)) === false;
  anotar(sigue, 'Al recargar, el negocio sigue abierto');
  await p.screenshot({ path: path.join(CAPTURAS, '06-recargado-celular.png') });
  anotar(erroresConsola.length === 0 ? true : null, `Errores de la página: ${erroresConsola.length ? erroresConsola.slice(0, 3).join(' | ') : 'ninguno'}`);
  await celu.close();

  // ── Panel ancho (1100 × 720): el mismo negocio ──
  if (id) {
    const ancho = await navegador.newContext({ viewport: { width: 1100, height: 720 }, locale: 'es-MX' });
    const q = await ancho.newPage();
    vigilarRed(q);
    await q.goto(`${URL_BASE}/?n=${encodeURIComponent(id)}`, { waitUntil: 'domcontentloaded' });
    await esperar(4000);
    await q.screenshot({ path: path.join(CAPTURAS, '07-mismo-negocio-1100.png') });
    anotar(true, 'Abrí el mismo negocio en 1100 × 720');
    await ancho.close();
  }
} finally {
  await navegador.close();
}

anotar(ajenas.size === 0, ajenas.size ? `Peticiones a OTROS sitios: ${[...ajenas].join(', ')}` : 'Ninguna petición salió de la compu (nada de Vercel ni de otros sitios)');
console.log(`\nCapturas en ${path.relative(RAIZ, CAPTURAS)} · ${fallas ? `${fallas} falla(s)` : 'sin fallas'}`);
process.exit(fallas ? 1 : 0);
