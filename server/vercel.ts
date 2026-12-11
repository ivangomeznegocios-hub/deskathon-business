/**
 * ENTRADA EN VERCEL · una sola función atiende /api, /s, /l y /f (ver scripts/construir-vercel.mjs).
 *
 * Vercel manda la petición a esta función con la ruta original en `__ruta` (por si la reescribe en el
 * camino). Aquí se rearma la dirección pública completa (https y el nombre del sitio) y se le pasa a la app.
 *
 * Dueño: coordinador.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { getRequestListener } from '@hono/node-server';
import { app } from './app';

const escuchar = getRequestListener(app.fetch);

function primero(valor: string | string[] | undefined): string | undefined {
  const texto = Array.isArray(valor) ? valor[0] : valor;
  return texto?.split(',')[0]?.trim() || undefined;
}

export default function manejador(req: IncomingMessage, res: ServerResponse): unknown {
  try {
    const u = new URL(req.url ?? '/', 'http://interno');
    const ruta = u.searchParams.get('__ruta');
    if (ruta) {
      u.searchParams.delete('__ruta');
      u.pathname = ruta;
    }
    const anfitrion = primero(req.headers['x-forwarded-host']) ?? primero(req.headers.host);
    const protocolo = primero(req.headers['x-forwarded-proto']) ?? 'https';
    req.url = anfitrion && /^[a-z0-9.:-]+$/i.test(anfitrion) ? `${protocolo === 'http' ? 'http' : 'https'}://${anfitrion}${u.pathname}${u.search}` : `${u.pathname}${u.search}`;
  } catch {
    /* se queda la dirección como llegó */
  }
  return escuchar(req, res);
}
