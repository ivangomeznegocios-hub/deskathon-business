/**
 * LA APP DEL SERVIDOR · una sola, para tu máquina (server/dev.ts) y para Vercel (server/vercel.ts).
 *
 *   /api/*          contrato con la interfaz (shared/contrato.ts)
 *   /f/*            archivos
 *   /recursos/*     fuentes y arte
 *   /s/* y /l/*     sitios públicos de cada negocio (carril D)
 *
 * Dueño: coordinador.
 */
import { Hono, type Context } from 'hono';
import { ErrorNucleo } from './nucleo';
import { prepararRegistro } from './registro';
import { rutasApi } from './rutas/api';
import { rutasArchivos } from './rutas/archivos';
import { fijarOrigen } from './trabajos';

export const app = new Hono();

/** La interfaz también corre dentro del panel de Deska (otro origen): la API acepta cualquier origen. No hay cookies ni sesiones. */
const CORS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-max-age': '86400',
};

/**
 * Lo que solo lee (el sondeo de la interfaz, la foto del estado, los archivos y los recursos) no necesita las
 * piezas de los carriles: así una función recién despierta contesta sin cargar la IA ni el dibujo de imágenes.
 * Los trabajos las cargan solos antes de correr (`listo` en server/registro.ts). Carril AH.
 */
const SOLO_LECTURA = /^\/(?:api\/negocios\/[^/]+(?:\/eventos)?|f\/[^/]+\/[^/]+|recursos\/.+)$/;

app.use('*', async (c, next) => {
  const anfitrion = c.req.header('x-forwarded-host') ?? c.req.header('host');
  if (anfitrion) {
    const protocolo = c.req.header('x-forwarded-proto')?.split(',')[0].trim() || new URL(c.req.url).protocol.replace(':', '');
    fijarOrigen(`${protocolo}://${anfitrion}`);
  }
  if (c.req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (!((c.req.method === 'GET' || c.req.method === 'HEAD') && SOLO_LECTURA.test(c.req.path))) await prepararRegistro();
  await next();
  for (const [nombre, valor] of Object.entries(CORS)) c.res.headers.set(nombre, valor);
  if (c.req.path.startsWith('/api/')) c.res.headers.set('cache-control', 'no-store');
});

app.route('/api', rutasApi);
app.route('/', rutasArchivos);
/**
 * Sitios públicos de cada negocio (carril D). Se cargan aparte: si ese archivo fallara al cargar, la API
 * sigue funcionando y solo los sitios avisan que vuelven en un momento.
 */
let sitios: Promise<Hono | null> | null = null;
const cargarSitios = () =>
  (sitios ??= import('./rutas/publico')
    .then((m) => m.rutasPublicas)
    .catch((e) => {
      console.error('[app] no cargaron los sitios públicos:', e);
      return null;
    }));

const AVISO_SITIO =
  '<!doctype html><html lang="es-MX"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Volvemos en un momento</title>' +
  '<body style="font-family:system-ui,sans-serif;margin:0;display:grid;place-items:center;min-height:100vh;background:#fff8ee;color:#3b2a1a"><p style="padding:24px;text-align:center">Esta página vuelve en un momento. Intenta de nuevo en un ratito.</p>';

async function sitioPublico(c: Context): Promise<Response> {
  const rutas = await cargarSitios();
  if (!rutas) return c.html(AVISO_SITIO, 503);
  return rutas.fetch(c.req.raw);
}

app.all('/s/*', sitioPublico);
app.all('/l/*', sitioPublico);

app.notFound((c) => c.json({ error: { codigo: 'no_existe', mensaje: 'Esa dirección no existe.' } }, 404, CORS));

app.onError((e, c) => {
  if (e instanceof ErrorNucleo) return c.json({ error: { codigo: e.codigo, mensaje: e.message } }, e.estadoHttp as 400, CORS);
  console.error('[app] falla sin atender:', e);
  return c.json({ error: { codigo: 'interno', mensaje: 'Algo no salió bien de nuestro lado. Vuelve a intentar en un momento.' } }, 500, CORS);
});
