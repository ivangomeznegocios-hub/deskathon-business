#!/usr/bin/env node
/**
 * RECORRIDO del panel dentro de la vista previa (marco aislado + CSP de Deska), con Chrome sin ventana.
 *
 *   npm run build:panel && node scripts/panel/recorrido.mjs
 *
 * Revisa que el panel le diga "listo" a Deska; que no haya errores de consola ni bloqueos de la CSP; que los
 * enlaces salgan por deska.openUrl, copiar por clipboard.write y guardar por files.save; que con menos de
 * 760 px cambie sola a la vista de celular; que el tema oscuro de Deska no le cambie los colores; y que al
 * ocultarse se pause. Hace el recorrido de la interfaz hasta donde exista (inicio → plática → hormiguero →
 * fichas → resumen) y guarda capturas en tmp/G/recorrido/.
 *
 * Necesita Playwright, que NO es dependencia del proyecto (no lo instales en la raíz). Por ejemplo:
 *   git clone https://github.com/0xPasho/deska-panels-examples tmp/G/deska-panels-examples
 *   cd tmp/G/deska-panels-examples && npm install
 * o PLAYWRIGHT_DIR=<carpeta con node_modules/playwright>. Usa el Chrome instalado (NAVEGADOR=msedge para Edge).
 *
 * Capturas para publicar en la comunidad de Deska (solo el panel, sin el marco de la vista previa):
 *   PUBLICAR=web/panel-base/screenshots node scripts/panel/recorrido.mjs
 * deja 01-inicio, 02-hormiguero, 03-logo, 04-resumen y 05-celular (.png) en esa carpeta.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import path from 'node:path';

const raiz = process.cwd();
const dirPw = process.env.PLAYWRIGHT_DIR ?? path.join(raiz, 'tmp', 'G', 'deska-panels-examples');
let chromium;
/** Una foto que sube el dueño en la plática queda como `blob:`; al tocarla se abre dentro del panel. */
const PNG_1x1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
let paginaActual = null;
async function probarFoto(marco, frame) {
  const forma = await primerVisible(marco.locator('form.redactor'));
  if (!forma) return anotar(null, 'No encontré dónde subir una foto en la plática');
  await forma.locator('input[type="file"]').setInputFiles({ name: 'foto-pastel.png', mimeType: 'image/png', buffer: Buffer.from(PNG_1x1, 'base64') });
  if (!(await esperarQue(async () => (await forma.locator('.redactor__adjunto').count()) > 0, 5000))) return anotar(false, 'La foto no apareció en «Lo que vas a mandar»');
  await forma.locator('textarea').fill('Así se ven mis pasteles');
  await forma.getByRole('button', { name: 'Mandar', exact: true }).click({ timeout: 5000 }).catch(() => undefined);
  const abrirFoto = marco.getByRole('button', { name: 'Abrir foto-pastel.png', exact: true }).last();
  if (!(await esperarQue(() => abrirFoto.isVisible(), 8000))) {
    const salioSinFoto = await frame().evaluate(() => document.body.innerText.includes('Así se ven mis pasteles'));
    if (salioSinFoto) return anotar(null, 'La foto se mandó, pero el simulado no la pone en el mensaje (pedido al coordinador; el adaptador se prueba abajo)');
    if (paginaActual) await captura(paginaActual, 'foto-sin-aparecer');
    return anotar(false, 'El mensaje con foto no apareció en la plática');
  }
  await abrirFoto.click({ timeout: 5000 });
  const seVe = await frame()
    .waitForFunction(() => {
      const img = document.querySelector('[role="dialog"][aria-label="Tu archivo"] img');
      return !!img && img.complete && img.naturalWidth > 0;
    }, null, { timeout: 5000 })
    .then(() => true, () => false);
  anotar(seVe, 'Una foto que subió el dueño (blob:) se abre dentro del panel');
  await marco.getByRole('dialog', { name: 'Tu archivo' }).getByRole('button', { name: 'Cerrar', exact: true }).click({ timeout: 5000 }).catch(() => undefined);
}

try {
  ({ chromium } = createRequire(path.join(dirPw, 'package.json'))('playwright'));
} catch {
  console.error(`No encontré Playwright en ${dirPw}. Lee el encabezado de este archivo para instalarlo aparte.`);
  process.exit(2);
}

const PUERTO = Number(process.env.PUERTO_WEB || 5186);
const ORIGEN_PANEL = `http://127.0.0.1:${PUERTO + 1}`;
const VELOCIDAD = Number(process.env.VELOCIDAD || 6);
const capturas = path.join(raiz, 'tmp', 'G', 'recorrido');
rmSync(capturas, { recursive: true, force: true });
mkdirSync(capturas, { recursive: true });

const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
const ocupado = (puerto) =>
  new Promise((ok) => {
    const s = net.connect(puerto, '127.0.0.1');
    s.once('connect', () => {
      s.destroy();
      ok(true);
    });
    s.once('error', () => ok(false));
  });

/* ───────── Vista previa ───────── */
let servidor = null;
if (!(await ocupado(PUERTO))) {
  servidor = spawn(process.execPath, [path.join(raiz, 'scripts', 'panel', 'vista-previa', 'server.mjs'), 'panel', '--port', String(PUERTO)], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok, mal) => {
    servidor.stdout.on('data', (d) => (String(d).includes('Vista previa') ? ok() : null));
    servidor.on('exit', (c) => mal(new Error(`la vista previa se cerró (${c})`)));
  });
}

const navegador = await chromium.launch({ channel: process.env.NAVEGADOR || 'chrome', headless: true });
const resultados = [];
const problemas = [];
const anotar = (ok, que, detalle = '') => {
  resultados.push({ ok, que, detalle });
  console.log(`${ok ? '✓' : ok === null ? '·' : '✗'} ${que}${detalle ? ` — ${detalle}` : ''}`);
};

async function abrir({ ancho, alto, tema = 'dark', extra = '' } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: Math.max(1300, (ancho ?? 1100) + 360), height: Math.max(900, (alto ?? 720) + 140) } });
  const pagina = await contexto.newPage();
  pagina.on('console', (m) => {
    const url = m.location()?.url ?? '';
    if (!url.startsWith(ORIGEN_PANEL) && !/Content Security Policy|Refused to/i.test(m.text())) return;
    if (m.type() === 'error' || /Content Security Policy|Refused to/i.test(m.text())) problemas.push(`[${m.type()}] ${m.text().slice(0, 300)}`);
  });
  pagina.on('pageerror', (e) => problemas.push(`sin atrapar: ${e.message}`));
  pagina.on('requestfailed', (r) => {
    if (r.url().startsWith(ORIGEN_PANEL) || !r.url().startsWith(`http://127.0.0.1:${PUERTO}/`)) problemas.push(`pedido fallido: ${r.url().slice(0, 120)} (${r.failure()?.errorText})`);
  });
  const medidas = ancho ? `&ancho=${ancho}&alto=${alto}` : '';
  await pagina.goto(`http://127.0.0.1:${PUERTO}/?panel=hormigia&theme=${tema}&velocidad=${VELOCIDAD}&auto${medidas}${extra}`);
  await pagina.waitForFunction(() => window.__preview?.log().some((l) => l.includes('ready, init sent')), null, { timeout: 10_000 });
  const marco = pagina.frameLocator('#frame-box iframe:not(.incrustada)');
  const frame = () => pagina.frames().find((f) => f.url().startsWith(ORIGEN_PANEL));
  return { contexto, pagina, marco, frame };
}

const PUBLICAR = process.env.PUBLICAR ? path.resolve(raiz, process.env.PUBLICAR) : null;
if (PUBLICAR) mkdirSync(PUBLICAR, { recursive: true });
/** Captura solo el panel (lo que se ve en Deska), para `screenshots/` al publicar. */
async function paraPublicar(pagina, nombre) {
  if (!PUBLICAR) return;
  await esperar(400);
  await pagina.locator('#frame-box iframe:not(.incrustada)').screenshot({ path: path.join(PUBLICAR, `${nombre}.png`) });
}

let nCaptura = 0;
async function captura(pagina, nombre) {
  const archivo = path.join(capturas, `${String(++nCaptura).padStart(2, '0')}-${nombre}.png`);
  await pagina.locator('#chrome').screenshot({ path: archivo });
  return archivo;
}

/** Hace clic en el primer botón o enlace visible con alguno de esos textos. Devuelve el texto o null. */
async function clicEn(marco, textos, { exacto = false } = {}) {
  for (const texto of textos) {
    const candidatos = [
      marco.getByRole('button', { name: texto, exact: exacto }),
      marco.getByRole('link', { name: texto, exact: exacto }),
      marco.getByRole('tab', { name: texto, exact: exacto }),
    ];
    for (const c of candidatos) {
      const n = await c.count();
      for (let i = 0; i < n; i++) {
        const el = c.nth(i);
        if (await el.isVisible().catch(() => false)) {
          await el.click({ timeout: 3000 }).catch(() => undefined);
          return typeof texto === 'string' ? texto : String(texto);
        }
      }
    }
  }
  return null;
}

const hostLog = (pagina) => pagina.evaluate(() => window.__preview.log());

async function primerVisible(localizador) {
  const n = await localizador.count();
  for (let i = 0; i < n; i++) {
    const el = localizador.nth(i);
    if (await el.isVisible().catch(() => false)) return el;
  }
  return null;
}

async function esperarQue(condicion, ms = 6000) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    if (await condicion().catch(() => false)) return true;
    await esperar(250);
  }
  return false;
}

/**
 * Soluciones dentro de las fichas: «Copiar» sale por deska.clipboard.write y «Me gusta» → «Descárgalo»
 * por deska.files.save. Si es ZIP, revisa que traiga todo (en la demostración las imágenes son `data:`,
 * que la CSP del marco bloquea con fetch; el adaptador las lee en memoria).
 */
async function probarSoluciones(pagina, marco) {
  const cuantos = (que) => pagina.evaluate((q) => window.__preview[q]().length, que);
  const probadas = new Set();
  let copiado = false;
  let descargado = false;
  let zip = false;
  for (const hormiga of ['Marca', 'Redes', 'Visibilidad', 'Infraestructura']) {
    for (let vuelta = 0; vuelta < 8 && !(copiado && zip); vuelta++) {
      if (!(await clicEn(marco, [hormiga]))) break; // vuelve a la lista de cámaras de esa hormiguita
      await esperar(700);
      const lista = marco.locator('button.camara--esperando_visto_bueno');
      let camara = null;
      let nombre = '';
      for (let i = 0; i < (await lista.count()); i++) {
        const etiqueta = ((await lista.nth(i).getAttribute('aria-label').catch(() => '')) ?? '').split('.')[0].trim();
        if (!probadas.has(etiqueta) && (await lista.nth(i).isVisible().catch(() => false))) {
          camara = lista.nth(i);
          nombre = etiqueta;
          break;
        }
      }
      if (!camara) break;
      probadas.add(nombre);
      await camara.click().catch(() => undefined);
      await esperar(1000);
      if (/^Logo$/i.test(nombre)) await paraPublicar(pagina, '03-logo');

      if (!copiado) {
        const boton = await primerVisible(marco.getByRole('button', { name: /^Copiar/ }));
        if (boton) {
          const antes = await cuantos('copiado');
          await boton.click().catch(() => undefined);
          copiado = await esperarQue(async () => (await cuantos('copiado')) > antes, 3000);
          const texto = (await pagina.evaluate(() => window.__preview.copiado().at(-1) ?? '')).replace(/\s+/g, ' ').slice(0, 60);
          anotar(copiado, `«Copiar» en «${nombre}» sale por deska.clipboard.write`, copiado ? `«${texto}…»` : 'no llegó nada');
        }
      }

      // Si hay que elegir una opción (logo, colores), elige la primera; luego «Me gusta» → «Descárgalo».
      let meGusta = await primerVisible(marco.getByRole('button', { name: 'Me gusta', exact: true }));
      if (meGusta && !(await meGusta.isEnabled().catch(() => false))) {
        const opcion = await primerVisible(marco.locator('button.opcion:not([disabled])'));
        if (opcion) {
          await opcion.click().catch(() => undefined);
          await esperarQue(async () => (await meGusta.isEnabled()) === true, 4000);
        }
      }
      meGusta = await primerVisible(marco.getByRole('button', { name: 'Me gusta', exact: true }));
      if (meGusta && (await meGusta.isEnabled().catch(() => false))) {
        await meGusta.click().catch(() => undefined);
        await esperar(1500);
      }
      const baja = await primerVisible(marco.getByRole('button', { name: /^Descárgalo/ }));
      if (!baja) continue;
      const antes = await cuantos('guardados');
      await baja.click().catch(() => undefined);
      const guardo = await esperarQue(async () => (await cuantos('guardados')) > antes, 8000);
      const g = guardo ? await pagina.evaluate(() => window.__preview.guardados().at(-1)) : null;
      const esZip = /zip/.test(g?.tipo ?? '');
      if (descargado && !esZip) continue; // ya se probó un archivo suelto; buscamos un ZIP con imágenes
      let bien = guardo && g.peso > 0;
      let detalle = guardo ? `${g.nombre} (${g.tipo}, ${g.peso} B)` : 'no se guardó nada';
      if (esZip) {
        const entradas = (await pagina.evaluate(() => window.__preview.entradasZip())) ?? [];
        bien = bien && entradas.length > 1 && !entradas.some((e) => /no-se-pudo-bajar/.test(e.nombre) || e.peso === 0);
        detalle = `${g.nombre}: ${entradas.map((e) => `${e.nombre} ${e.peso} B`).join(' · ')}`;
        zip = true;
      }
      descargado = true;
      anotar(bien, `«Me gusta» → «Descárgalo» en «${nombre}» guarda con deska.files.save${esZip ? ' (ZIP con sus imágenes)' : ''}`, detalle);
      await captura(pagina, esZip ? 'solucion-zip' : 'solucion-descargada');
    }
  }
  if (!copiado) anotar(null, 'No encontré un botón «Copiar» en las fichas que abrí');
  if (!descargado) anotar(null, 'No encontré una solución lista para «Descárgalo»');
  else if (!zip) anotar(null, 'Ninguna solución que abrí se baja como ZIP con imágenes');
}

try {
  /* ───────── 1 · Panel 1100 × 720, tema oscuro de Deska ───────── */
  const { pagina, marco, frame } = await abrir();
  anotar(true, 'El panel carga en el marco aislado y llama deska.ready()');
  const html = await frame().evaluate(() => ({ esquema: getComputedStyle(document.documentElement).colorScheme, ancho: innerWidth, alto: innerHeight, fondo: getComputedStyle(document.body).backgroundColor }));
  anotar(html.esquema === 'light', 'El tema oscuro de Deska no cambia los colores', `color-scheme ${html.esquema}, fondo ${html.fondo}, ${html.ancho}×${html.alto}`);
  await captura(pagina, 'inicio');
  await paraPublicar(pagina, '01-inicio');

  const disposicion = await frame().evaluate(() => document.querySelector('.app')?.className ?? '(sin .app)');
  anotar(/app--amplio/.test(disposicion), 'A 1100 px usa la vista dividida', disposicion);

  // Escena 0 → 1
  const campo = marco.locator('textarea').first();
  if (await campo.isVisible().catch(() => false)) {
    await campo.fill('Vendo pasteles para bodas en Puebla, se llama Dulce Lupita. Mi Instagram es instagram.com/dulcelupita.demo');
    const empezo = await clicEn(marco, ['Empezar']);
    anotar(!!empezo, 'Inicio: escribe la frase y toca «Empezar»');
  } else anotar(false, 'Inicio: no encontré dónde escribir la frase');

  // Plática con la Gerenta (con ?auto se contesta sola) y bajada al hormiguero.
  const vistos = new Set();
  const inicio = Date.now();
  while (Date.now() - inicio < 70_000) {
    await esperar(2500);
    const tocado = await clicEn(marco, ['Bajar al hormiguero', 'Sí, son míos', 'Sí, es mío', 'Sí', 'Continuar', 'Seguir', 'Arrancar', '¡Vamos!', 'Empezar revisión']);
    if (tocado && !vistos.has(tocado)) {
      vistos.add(tocado);
      anotar(null, `Plática: toqué «${tocado}»`);
      await captura(pagina, `platica-${vistos.size}`);
    }
    const bajo = await frame()
      .evaluate(() => /hg-|hormiguero/i.test(document.querySelector('.app__cuerpo')?.innerHTML ?? '') && !!document.querySelector('.app--activa'))
      .catch(() => false);
    if (bajo && vistos.has('Bajar al hormiguero')) break;
  }
  await captura(pagina, 'hormiguero');
  await paraPublicar(pagina, '02-hormiguero');

  // Fichas: abre hormiguitas desde el dock.
  for (const nombre of ['Marca', 'Redes', 'Visibilidad', 'Infraestructura', 'Publicidad']) {
    const tocado = await clicEn(marco, [nombre]);
    if (tocado) {
      await esperar(1200);
      await captura(pagina, `ficha-${nombre.toLowerCase()}`);
      anotar(null, `Abrí el espacio de «${nombre}»`);
    }
  }

  await probarSoluciones(pagina, marco);
  paginaActual = pagina;
  await probarFoto(marco, frame);

  // Resumen
  await esperar(4000);
  const resumen = await clicEn(marco, ['Resumen', 'Ver resumen', 'Ver mi resumen']);
  if (resumen) {
    await esperar(1500);
    await captura(pagina, 'resumen');
    await paraPublicar(pagina, '04-resumen');
    anotar(true, 'Abrí el resumen');
    const antes = await pagina.evaluate(() => window.__preview.guardados().length);
    const descarga = await clicEn(marco, ['Descargar todo mi paquete', 'Descargar todo']);
    if (descarga) {
      const ok = await esperarQue(async () => (await pagina.evaluate(() => window.__preview.guardados().length)) > antes, 8000);
      const g = await pagina.evaluate(() => window.__preview.guardados().at(-1) ?? null);
      const entradas = ok && /zip/.test(g?.tipo ?? '') ? ((await pagina.evaluate(() => window.__preview.entradasZip())) ?? []) : [];
      const completo = entradas.length > 0 && !entradas.some((e) => /no-se-pudo-bajar/.test(e.nombre) || e.peso === 0);
      anotar(ok && completo, '«Descargar todo mi paquete» guarda el ZIP completo con deska.files.save', ok ? `${g.nombre}: ${entradas.map((e) => `${e.nombre} ${e.peso} B`).join(' · ')}` : 'no se guardó nada');
    } else anotar(null, 'Todavía no hay botón «Descargar todo» en el resumen');
  } else anotar(null, 'Todavía no encontré el botón del resumen');

  /* ───────── 2 · Adaptador dentro del marco (sin depender de la interfaz) ───────── */
  const f = frame();
  // a) Enlace externo con target _blank: la red de seguridad lo manda a deska.openUrl.
  await f.evaluate(() => {
    const a = document.createElement('a');
    a.id = 'prueba-enlace';
    a.href = 'http://example.com/de-prueba';
    a.target = '_blank';
    a.textContent = 'enlace de prueba';
    a.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483647;background:#fff;padding:8px';
    document.body.appendChild(a);
  });
  await marco.locator('#prueba-enlace').click();
  await esperar(500);
  const abiertos = await pagina.evaluate(() => window.__preview.abiertos());
  anotar(abiertos.includes('https://example.com/de-prueba'), 'Un <a target=_blank> sale por deska.openUrl (http→https) y el panel no navega', JSON.stringify(abiertos));
  const sigueAhi = await f.evaluate(() => !!document.getElementById('raiz')).catch(() => false);
  anotar(sigueAhi, 'El panel sigue conectado después del clic');

  // b) Página del paquete (landing de demostración): se muestra dentro del panel, sin marcos.
  await f.evaluate(() => {
    const a = document.getElementById('prueba-enlace');
    a.href = './demo/landing.html';
    a.removeAttribute('target');
  });
  await marco.locator('#prueba-enlace').click();
  await f
    .waitForFunction(() => [...document.querySelectorAll('[role="dialog"] div')].some((x) => x.shadowRoot?.querySelector('.pagina')), null, { timeout: 5000 })
    .catch(() => undefined);
  const capa = await f.evaluate(() => {
    const d = document.querySelector('[role="dialog"][aria-label="Vista previa de tu página"]');
    const sombra = [...(d?.querySelectorAll('div') ?? [])].map((x) => x.shadowRoot).find(Boolean);
    return { capa: !!d, texto: sombra?.querySelector('.pagina')?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 80) ?? null };
  });
  anotar(capa.capa && /Dulce Lupita/.test(capa.texto ?? ''), 'La landing de demostración se ve dentro del panel (sin <iframe>)', JSON.stringify(capa));
  await captura(pagina, 'vista-previa-landing');
  const inerteAbierta = await f.evaluate(() => document.getElementById('raiz')?.inert === true);
  await marco.getByRole('dialog', { name: 'Vista previa de tu página' }).getByRole('button', { name: 'Cerrar', exact: true }).click({ timeout: 5000 }).catch(() => undefined);
  await esperar(200);
  const inerteCerrada = await f.evaluate(() => ({ inerte: document.getElementById('raiz')?.inert, capa: !!document.querySelector('[role="dialog"][aria-label="Vista previa de tu página"]') }));
  anotar(inerteAbierta && inerteCerrada.inerte === false && !inerteCerrada.capa, 'Con la vista previa abierta, lo de atrás queda inerte; al cerrar vuelve', JSON.stringify({ abierta: inerteAbierta, ...inerteCerrada }));

  // c) mailto: no se puede abrir; avisa con el correo.
  await f.evaluate(() => {
    document.getElementById('prueba-enlace').href = 'mailto:hola@ejemplo.mx';
  });
  await marco.locator('#prueba-enlace').click();
  await esperar(300);
  const aviso = await f.evaluate(() => document.getElementById('deska-aviso')?.textContent ?? null);
  anotar(/hola@ejemplo\.mx/.test(aviso ?? ''), 'Un mailto: muestra un aviso con el correo', aviso ?? '');

  // d) Archivos propios en memoria (blob:): una foto se ve aquí; un PDF se guarda con files.save.
  await f.evaluate((png) => {
    const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
    document.getElementById('prueba-enlace').href = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
  }, PNG_1x1);
  await marco.locator('#prueba-enlace').click();
  const fotoSeVe = await f
    .waitForFunction(() => {
      const img = document.querySelector('[role="dialog"][aria-label="Tu archivo"] img');
      return !!img && img.complete && img.naturalWidth > 0;
    }, null, { timeout: 5000 })
    .then(() => true, () => false);
  anotar(fotoSeVe, 'Una foto propia en memoria (blob:) se ve dentro del panel');
  await marco.getByRole('dialog', { name: 'Tu archivo' }).getByRole('button', { name: 'Cerrar', exact: true }).click({ timeout: 5000 }).catch(() => undefined);
  await f.evaluate(() => {
    document.getElementById('prueba-enlace').href = URL.createObjectURL(new File(['%PDF-1.4'], 'menu.pdf', { type: 'application/pdf' }));
  });
  const guardadosAntes = await pagina.evaluate(() => window.__preview.guardados().length);
  await marco.locator('#prueba-enlace').click();
  const guardoPdf = await esperarQue(async () => (await pagina.evaluate(() => window.__preview.guardados().length)) > guardadosAntes, 4000);
  const pdf = await pagina.evaluate(() => window.__preview.guardados().at(-1) ?? null);
  anotar(guardoPdf && pdf?.nombre === 'menu.pdf', 'Un PDF propio en memoria (blob:) se guarda con deska.files.save', JSON.stringify(pdf));
  await f.evaluate(() => document.getElementById('prueba-enlace')?.remove());

  // d) Visibilidad: al ocultar el panel se pausan animaciones (y el sondeo).
  await pagina.evaluate(() => window.__preview.setVisibility(false));
  await esperar(300);
  const oculto = await f.evaluate(() => document.documentElement.classList.contains('deska-oculto'));
  await pagina.evaluate(() => window.__preview.setVisibility(true));
  await esperar(300);
  const visible = await f.evaluate(() => !document.documentElement.classList.contains('deska-oculto'));
  anotar(oculto && visible, 'Al ocultarse el panel se marca "oculto" y al volver se quita', `oculto=${oculto} visible=${visible}`);

  // e) Tema claro también.
  await pagina.evaluate(() => window.__preview.setTheme('light'));
  await esperar(300);
  const esquemaClaro = await f.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  anotar(esquemaClaro === 'light', 'Con el tema claro de Deska tampoco cambia', esquemaClaro);

  const log = await hostLog(pagina);
  const rechazos = log.filter((l) => /: (unknown_method|invalid_args|permission_denied)$/.test(l));
  anotar(rechazos.length === 0, 'Deska no rechazó ninguna llamada del panel', rechazos.join(' | '));

  /* ───────── 3 · Angosto (celular) ───────── */
  const angosto = await abrir({ ancho: 390, alto: 844 });
  await esperar(800);
  const clase = await angosto.frame().evaluate(() => document.querySelector('.app')?.className ?? '(sin .app)');
  anotar(/app--celular/.test(clase), 'A 390 px cambia sola a la vista de celular', clase);
  await captura(angosto.pagina, 'celular-inicio');
  await paraPublicar(angosto.pagina, '05-celular');
  const angosto2 = await abrir({ ancho: 740, alto: 720 });
  await esperar(800);
  const clase2 = await angosto2.frame().evaluate(() => document.querySelector('.app')?.className ?? '(sin .app)');
  anotar(/app--celular/.test(clase2), 'A 740 px (justo debajo de 760) también', clase2);
} catch (e) {
  anotar(false, 'El recorrido se detuvo', String(e?.message ?? e).split('\n')[0]);
} finally {
  await navegador.close();
  servidor?.kill();
}

const unicos = [...new Set(problemas)];
if (unicos.length) {
  console.log(`\n✗ ${unicos.length} problema(s) dentro del panel:`);
  for (const p of unicos) console.log(`  ${p}`);
} else console.log('\n✓ Sin errores de consola, sin bloqueos de la CSP y sin pedidos fallidos dentro del panel.');
console.log(`Capturas en ${path.relative(raiz, capturas)}`);
process.exit(unicos.length || resultados.some((r) => r.ok === false) ? 1 : 0);
