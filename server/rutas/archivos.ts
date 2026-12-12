/**
 * ARCHIVOS · /f/<id>/<nombre> (lo que suben los dueños y lo que generan las hormiguitas) y
 * /recursos/<ruta> (fuentes y arte que viajan con el servidor). Dueño: coordinador.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { Hono } from 'hono';
import { ErrorNucleo, leerArchivoPublico } from '../nucleo';
import { rutaRecurso } from '../nucleo/recursos';

export const rutasArchivos = new Hono();

const TIPO_POR_EXTENSION: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.pdf': 'application/pdf',
  '.wasm': 'application/wasm',
};

/**
 * Un archivo abierto directo en el navegador jamás corre código con permisos de nuestro sitio:
 * así un dibujo o una página que alguien suba no puede leer nada de quien lo abra.
 */
const CANDADO = "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:";

/**
 * La red de Vercel solo guarda lo que contesta una función si trae `s-maxage` (con `max-age` solo lo guarda el
 * navegador). Un archivo `/f/<id>/…` nunca cambia (cada versión tiene su id): se guarda un año y así ver una
 * imagen ya no despierta a la función. Un 404 no trae esta cabecera y no se guarda. Carril AH.
 */
export const CACHE_ARCHIVO = 'public, max-age=31536000, s-maxage=31536000, immutable';
/** Fuentes y arte: cambian solo al publicar, y cada publicación tiene su propia memoria en la red. */
export const CACHE_RECURSO = 'public, max-age=86400, s-maxage=86400';

rutasArchivos.get('/f/:id/:nombre', async (c) => {
  const archivo = await leerArchivoPublico(c.req.param('id'));
  if (!archivo) throw new ErrorNucleo('no_existe', 'Ese archivo ya no existe.', 404);
  const cuerpo = new Uint8Array(archivo.bytes);
  return new Response(cuerpo, {
    status: 200,
    headers: {
      'content-type': archivo.mime.startsWith('text/') && !archivo.mime.includes('charset') ? `${archivo.mime}; charset=utf-8` : archivo.mime,
      'content-length': String(cuerpo.byteLength),
      'cache-control': CACHE_ARCHIVO,
      'content-security-policy': CANDADO,
      'x-content-type-options': 'nosniff',
      'cross-origin-resource-policy': 'cross-origin',
      'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(archivo.nombre)}`,
    },
  });
});

rutasArchivos.get('/recursos/*', (c) => {
  const pedido = decodeURIComponent(c.req.path.replace(/^\/recursos\//, ''));
  const raiz = path.resolve(rutaRecurso(''));
  const destino = path.resolve(raiz, pedido);
  if (!destino.startsWith(raiz + path.sep) || !existsSync(destino) || !statSync(destino).isFile()) {
    throw new ErrorNucleo('no_existe', 'Ese recurso no existe.', 404);
  }
  const cuerpo = new Uint8Array(readFileSync(destino));
  return new Response(cuerpo, {
    status: 200,
    headers: {
      'content-type': TIPO_POR_EXTENSION[path.extname(destino).toLowerCase()] ?? 'application/octet-stream',
      'content-length': String(cuerpo.byteLength),
      'cache-control': CACHE_RECURSO,
      'x-content-type-options': 'nosniff',
      'cross-origin-resource-policy': 'cross-origin',
    },
  });
});
