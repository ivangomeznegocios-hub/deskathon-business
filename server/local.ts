/**
 * SERVIDOR LOCAL · el producto completo en UN solo puerto: la interfaz ya compilada y todo lo del servidor
 * (/api, /f, /s, /l, /recursos), con la misma `app` de server/app.ts que usa Vercel.
 *
 * Lo usan:
 *   - «Probar en mi compu» (lanzador en la raíz → scripts/local/arrancar.mjs → copia congelada en .datos/mi-compu).
 *   - El respaldo en otro servicio gratuito (respaldo/Dockerfile, ver docs/respaldo.md).
 *
 * Nunca toca la base publicada ni Vercel: antes de cargar nada quita DATABASE_URL, POSTGRES_* y VERCEL* del
 * ambiente (vengan de donde vengan) y los datos viven en disco con PGlite (DATOS_LOCALES).
 *
 * Variables (todas opcionales):
 *   LOCAL_PUERTO (o PORT)   puerto; 8800 si no hay
 *   LOCAL_HOST              127.0.0.1; 0.0.0.0 para entrar desde el celular o dentro de un contenedor
 *   LOCAL_MODO              compu | celular | nube (solo cambia lo que dice la ventana)
 *   LOCAL_WEB               carpeta con la interfaz compilada (su index.html)
 *   LOCAL_ARCHIVO_LLAVES    archivo de llaves (.env.local); lo que ya trae el ambiente gana
 *   DATOS_LOCALES           carpeta de datos (PGlite); .datos/mi-compu/datos si no hay
 *   LOCAL_REGISTRO          archivo donde van los mensajes técnicos (si no, salen en la consola)
 *   LOCAL_ABRIR=1           abre el navegador al quedar listo
 *   LOCAL_COPIA_FECHA       cuándo se preparó la copia (para decirlo en la ventana)
 *   RESPALDO_DATABASE_URL   solo en modo nube: Postgres PROPIO del respaldo (nuevo y vacío; nunca el publicado).
 *                           Sin ella, PGlite dentro del contenedor (~600 MB de memoria, se borra al reiniciar).
 *
 * Desde el código fuente (sin copia): LOCAL_WEB=<carpeta compilada> npx tsx server/local.ts
 *
 * No uses aquí import.meta ni rutas relativas al archivo: este archivo se empaqueta en un .cjs
 * (scripts/local/preparar.mjs). Carril L.
 */
import { spawn } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { format } from 'node:util';
import { getRequestListener, type HttpBindings } from '@hono/node-server';

/* ───────────── Lo que dice la ventana ───────────── */

/** Lo que lee el dueño en la ventana. Los mensajes técnicos van al registro (si hay). */
const decir = (texto = ''): void => {
  process.stdout.write(`${texto}\n`);
};

/* ───────────── Llaves y ambiente ───────────── */

/** Nunca la base publicada ni nada de Vercel, venga del archivo o del ambiente. */
const SIEMPRE_FUERA = /^(DATABASE_URL|POSTGRES_.*|VERCEL|VERCEL_.*)$/i;
/** Del archivo de llaves solo entran llaves y ajustes de la IA: lo que decide dónde viven los datos o cómo se
 *  llama el servidor a sí mismo lo pone este archivo. */
const NO_DEL_ARCHIVO = /^(DATABASE_URL|POSTGRES_.*|PG[A-Z_]*|VERCEL|VERCEL_.*|URL_PUBLICA|DATOS_LOCALES|RAIZ_RECURSOS|PUERTO_API|PUERTO_WEB|LOCAL_.*|NODE_OPTIONS|TRABAJOS_MODO|SECRETO_INTERNO)$/i;

/** Lee un archivo .env sencillo (NOMBRE=valor). No imprime nada de lo que lee. */
function leerLlaves(archivo: string | undefined): { leido: boolean; cargadas: string[] } {
  const cargadas: string[] = [];
  if (!archivo || !existsSync(archivo)) return { leido: false, cargadas };
  const texto = readFileSync(archivo, 'utf8').replace(/^﻿/, '');
  for (const linea of texto.split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(linea);
    if (!m) continue;
    const nombre = m[1];
    let valor = m[2].trim();
    const comilla = valor[0];
    if ((comilla === '"' || comilla === "'") && valor.length >= 2 && valor.endsWith(comilla)) {
      valor = valor.slice(1, -1);
      if (comilla === '"') valor = valor.replace(/\\n/g, '\n');
    } else {
      const nota = valor.search(/\s#/);
      if (nota >= 0) valor = valor.slice(0, nota).trim();
    }
    if (NO_DEL_ARCHIVO.test(nombre)) continue;
    if (nombre in process.env) continue; // lo que ya trae el ambiente gana (así se prueba con IA_SIMULADA=1)
    process.env[nombre] = valor;
    cargadas.push(nombre);
  }
  return { leido: true, cargadas };
}

function limpiarAmbiente(): void {
  for (const nombre of Object.keys(process.env)) if (SIEMPRE_FUERA.test(nombre)) delete process.env[nombre];
}

/** Los mensajes técnicos (trabajos, IA, fallas) van a un archivo: la ventana queda en español llano. */
function mandarAlRegistro(archivo: string): void {
  mkdirSync(path.dirname(archivo), { recursive: true });
  const flujo = createWriteStream(archivo, { flags: 'a' });
  flujo.on('error', () => undefined);
  const escribir =
    (nivel: string) =>
    (...partes: unknown[]): void => {
      flujo.write(`${new Date().toISOString()} ${nivel} ${format(...partes)}\n`);
    };
  console.log = escribir('info');
  console.info = escribir('info');
  console.debug = escribir('info');
  console.warn = escribir('aviso');
  console.error = escribir('falla');
}

/* ───────────── La interfaz compilada ───────────── */

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp3': 'audio/mpeg',
  '.wasm': 'application/wasm',
};

/** Lo que atiende el servidor; todo lo demás es la interfaz (como en Vercel, ver scripts/construir-vercel.mjs). */
const DEL_SERVIDOR = /^\/(api|f|s|l|recursos)(\/|$)/;

const SIN_INTERFAZ =
  '<!doctype html><html lang="es-MX"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DeskANT</title>' +
  '<body style="font-family:system-ui,sans-serif;margin:0;display:grid;place-items:center;min-height:100vh;background:#fff8ee;color:#3b2a1a"><p style="padding:24px;text-align:center;max-width:32em">Falta preparar la pantalla. Cierra esta ventana y vuelve a abrir «Probar en mi compu».</p>';

function esArchivo(ruta: string): boolean {
  try {
    return statSync(ruta).isFile();
  } catch {
    return false;
  }
}

function enviarArchivo(ruta: string, cabeza: boolean, cache: string): Response {
  const cuerpo = new Uint8Array(readFileSync(ruta));
  const headers = {
    'content-type': TIPOS[path.extname(ruta).toLowerCase()] ?? 'application/octet-stream',
    'content-length': String(cuerpo.byteLength),
    'cache-control': cache,
    'x-content-type-options': 'nosniff',
  };
  return new Response(cabeza ? null : cuerpo, { status: 200, headers });
}

function servirInterfaz(req: Request, ruta: string, web: string | null): Response {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Esa dirección no existe.', { status: 404 });
  const cabeza = req.method === 'HEAD';
  if (!web) return new Response(cabeza ? null : SIN_INTERFAZ, { status: 503, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
  let relativa = '/';
  try {
    relativa = decodeURIComponent(ruta);
  } catch {
    /* dirección mal escrita: va la interfaz */
  }
  const destino = path.resolve(web, `.${relativa}`);
  if (destino.startsWith(web + path.sep) && esArchivo(destino)) {
    // Lo compilado cambia de nombre cuando cambia su contenido: se puede guardar un año.
    const cache = relativa.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
    return enviarArchivo(destino, cabeza, cache);
  }
  // Un archivo que no existe (p. ej. /assets/viejo.js) no es la interfaz.
  if (/\.[a-z0-9]{1,12}$/i.test(relativa)) return new Response('Ese archivo no existe.', { status: 404, headers: { 'cache-control': 'no-store' } });
  // Cualquier otra dirección es la interfaz (la liga privada de cada negocio vive ahí: /?n=…).
  return enviarArchivo(path.join(web, 'index.html'), cabeza, 'no-cache');
}

/* ───────────── Puerto, navegador y direcciones ───────────── */

function escuchar(servidor: Server, puerto: number, host: string): Promise<true | string> {
  return new Promise((listo) => {
    const alFallar = (e: NodeJS.ErrnoException) => {
      servidor.off('listening', alEscuchar);
      listo(e.code ?? 'FALLA');
    };
    const alEscuchar = () => {
      servidor.off('error', alFallar);
      listo(true);
    };
    servidor.once('error', alFallar);
    servidor.once('listening', alEscuchar);
    servidor.listen(puerto, host);
  });
}

/** ¿Ya hay un DeskANT contestando en ese puerto? (Doble clic dos veces: no se abre otra copia sobre los mismos datos.) */
async function yaEstaAbierto(puerto: number): Promise<boolean> {
  try {
    const r = await fetch(`http://127.0.0.1:${puerto}/api/salud`, { signal: AbortSignal.timeout(1500) });
    const cuerpo = (await r.json().catch(() => null)) as { piezas?: unknown; version?: unknown } | null;
    return !!cuerpo && typeof cuerpo === 'object' && 'piezas' in cuerpo && 'version' in cuerpo;
  } catch {
    return false;
  }
}

function abrirNavegador(url: string): void {
  try {
    const hijo =
      process.platform === 'win32'
        ? spawn('cmd.exe', ['/d', '/c', 'start', '""', url.replace(/&/g, '^&')], { windowsVerbatimArguments: true, detached: true, stdio: 'ignore', windowsHide: true })
        : spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { detached: true, stdio: 'ignore' });
    hijo.on('error', () => undefined);
    hijo.unref();
  } catch {
    /* la ventana ya dice la dirección */
  }
}

/** Direcciones de esta compu en la red de la casa (Wi‑Fi o cable). */
function direccionesEnLaRed(): string[] {
  const salida: string[] = [];
  for (const lista of Object.values(networkInterfaces())) {
    for (const d of lista ?? []) {
      if (d.family === 'IPv4' && !d.internal && !d.address.startsWith('169.254.')) salida.push(d.address);
    }
  }
  return salida;
}

function fechaLlana(iso: string | undefined): string | null {
  if (!iso) return null;
  const f = new Date(iso);
  if (Number.isNaN(f.getTime())) return null;
  const dia = f.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
  const hora = f.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${dia} a las ${hora}`;
}

/* ───────────── Arranque ───────────── */

async function principal(): Promise<void> {
  const modo = process.env.LOCAL_MODO === 'celular' || process.env.LOCAL_MODO === 'nube' ? process.env.LOCAL_MODO : 'compu';
  const puerto = Number(process.env.LOCAL_PUERTO || process.env.PORT || 8800);
  const host = process.env.LOCAL_HOST || (modo === 'compu' ? '127.0.0.1' : '0.0.0.0');
  const enLaCompu = modo !== 'nube';

  // 1) Ambiente limpio ANTES de cargar la app: la base y el modo de trabajos se deciden al cargarla.
  const llaves = leerLlaves(process.env.LOCAL_ARCHIVO_LLAVES);
  limpiarAmbiente();
  // Respaldo en la nube (docs/respaldo.md): su PROPIA base, nueva y vacía, nunca la publicada. Va con otro nombre
  // para que nadie pegue por error la de .env.local, y solo vale en modo nube.
  const urlRespaldo = process.env.RESPALDO_DATABASE_URL?.trim() ?? '';
  const conBaseRespaldo = modo === 'nube' && /^postgres(ql)?:\/\//i.test(urlRespaldo);
  if (conBaseRespaldo) process.env.DATABASE_URL = urlRespaldo;
  if (modo === 'nube' && !process.env.URL_PUBLICA && process.env.RENDER_EXTERNAL_URL) process.env.URL_PUBLICA = process.env.RENDER_EXTERNAL_URL;
  process.env.PUERTO_API = String(puerto);
  const datos = path.resolve(process.env.DATOS_LOCALES || path.join('.datos', 'mi-compu', 'datos'));
  process.env.DATOS_LOCALES = datos;
  mkdirSync(datos, { recursive: true });
  const webCandidata = process.env.LOCAL_WEB ? path.resolve(process.env.LOCAL_WEB) : null;
  const web = webCandidata && existsSync(path.join(webCandidata, 'index.html')) ? webCandidata : null;
  const url = `http://127.0.0.1:${puerto}`;

  // 2) ¿Ya está abierto? Entonces solo se abre el navegador: dos copias sobre los mismos datos los echarían a perder.
  if (enLaCompu && (await yaEstaAbierto(puerto))) {
    decir('  DeskANT ya estaba abierto en otra ventana.');
    if (modo === 'celular') {
      decir('  Para usarlo desde el celular, cierra la otra ventana de DeskANT y vuelve a abrir este.');
      decir('  Esta ventana se cierra sola.');
      setTimeout(() => process.exit(0), 10_000);
      return;
    }
    if (process.env.LOCAL_ABRIR === '1') {
      decir(`  Te lo abro en tu navegador: ${url}`);
      abrirNavegador(url);
    } else decir(`  Ábrelo en tu navegador: ${url}`);
    decir('  Esta ventana se cierra sola.');
    setTimeout(() => process.exit(0), 6000);
    return;
  }

  if (process.env.LOCAL_REGISTRO) mandarAlRegistro(path.resolve(process.env.LOCAL_REGISTRO));
  process.on('unhandledRejection', (e) => console.error('[local] promesa sin atender:', e));
  process.on('uncaughtException', (e) => console.error('[local] falla sin atender:', e));

  // 3) La app (ya con el ambiente limpio) y el puerto. Los datos se abren después de quedarse con el puerto.
  const { app } = await import('./app');
  const atender = (req: Request, env: unknown): Response | Promise<Response> => {
    const ruta = new URL(req.url).pathname;
    if (DEL_SERVIDOR.test(ruta)) return app.fetch(req, env as HttpBindings);
    return servirInterfaz(req, ruta, web);
  };
  const servidor = createServer(getRequestListener(atender));
  const escucha = await escuchar(servidor, puerto, host);
  if (escucha !== true) {
    if (escucha === 'EADDRINUSE') {
      decir(`  No pude abrir DeskANT: otro programa ya está usando el lugar ${puerto} de esta compu.`);
      decir('  Cierra ese programa (o reinicia tu compu) y vuelve a intentar.');
    } else {
      decir(`  No pude abrir DeskANT (${escucha}). Vuelve a intentar en un momento.`);
    }
    process.exit(1);
  }

  const [{ db }, { iaEsSimulada }, { estadoDelRegistro, prepararRegistro }] = await Promise.all([import('./db'), import('./ia'), import('./registro')]);
  try {
    await db();
  } catch (e) {
    console.error('[local] no se pudieron abrir los datos', e);
    decir('  No pude abrir tus datos guardados. Cierra esta ventana y vuelve a intentar.');
    decir(`  (Carpeta: ${datos})`);
    process.exit(1);
  }
  await prepararRegistro();
  const piezas = estadoDelRegistro();

  if (!enLaCompu) {
    // En un contenedor (respaldo): líneas cortas para los registros del servicio.
    const donde = conBaseRespaldo ? 'datos en la base propia del respaldo (RESPALDO_DATABASE_URL)' : `datos dentro del contenedor, se borran al reiniciar (${datos})`;
    decir(`DeskANT listo en ${host}:${puerto} · IA ${iaEsSimulada() ? 'simulada (falta ANTHROPIC_API_KEY)' : 'real'} · ${donde}`);
    if (!web) decir('OJO: no encontré la interfaz compilada (LOCAL_WEB).');
    if (piezas.sinCargar.length) decir(`OJO, no cargaron: ${piezas.sinCargar.join(', ')} (entran provisionales)`);
    return;
  }

  decir('');
  decir('  ✔ Listo. DeskANT ya está abierto en esta compu.');
  decir('');
  decir(`     Ábrelo en tu navegador:  ${url}`);
  if (modo === 'celular') {
    const red = direccionesEnLaRed();
    if (red.length) {
      decir('     Desde tu celular (conectado al mismo Wi‑Fi que esta compu):');
      for (const ip of red) decir(`        http://${ip}:${puerto}`);
      decir('     Si Windows pregunta si dejas que Node.js use la red, elige «Permitir» (redes privadas).');
    } else decir('     No encontré la red de tu casa: conecta esta compu al Wi‑Fi y vuelve a abrir.');
  }
  decir('');
  decir('  · Todo corre aquí, en tu compu: NO gasta nada de Vercel y NO toca la base de datos publicada.');
  if (iaEsSimulada()) {
    decir(llaves.leido ? '  · La IA está en modo de práctica (así lo pediste al abrir).' : '  · La IA está en modo de práctica: no encontré tus llaves (el archivo .env.local).');
  } else decir('  · La IA es la de verdad (con tu llave): cada negocio que pruebes sí la usa.');
  decir('  · Tus negocios de prueba se guardan en esta compu y siguen ahí la próxima vez.');
  const fecha = fechaLlana(process.env.LOCAL_COPIA_FECHA);
  if (fecha) decir(`  · Esta copia se preparó el ${fecha}.`);
  if (!web) decir('  · OJO: falta preparar la pantalla (cierra y vuelve a abrir).');
  if (piezas.sinCargar.length) decir(`  · OJO: estas partes entran en versión provisional: ${piezas.sinCargar.join(', ')}.`);
  decir('');
  decir('  Para apagarlo, cierra esta ventana.');
  decir('');
  if (process.env.LOCAL_ABRIR === '1') abrirNavegador(url);
}

void principal().catch((e) => {
  console.error('[local] no arrancó', e);
  decir('  Algo no salió bien al abrir DeskANT. Cierra esta ventana y vuelve a intentar.');
  process.exit(1);
});
