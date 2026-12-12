/**
 * CARRIL D: este archivo es tuyo. Sitios públicos del negocio:
 *   GET /s/borrador/:entregableId   borrador privado de la landing (vista previa)
 *   GET /s/:slug                    landing publicada (solo con la confirmación final del dueño)
 *   GET /s/:slug/cotizador          solo el cotizador publicado, para insertarlo en la página propia del dueño
 *   GET /s/borrador/:id/cotizador   vista previa de ese cotizador
 *   GET /l/borrador/:entregableId   borrador de la liga única
 *   GET /l/:slug                    liga única publicada
 *   GET /recursos/fuentes/:archivo  fuentes locales .woff2/.woff para las landings
 *
 * La app monta este enrutador en la raíz (`app.route('/', rutasPublicas)`).
 * No cambies el nombre de la exportación `rutasPublicas`.
 */
import { Hono, type Context } from 'hono';
import { dibujarLanding, dibujarLigaUnica, dibujarPagina404 } from '../entregables/landing';
import type { ContenidoLanding, ContenidoLigaUnica } from '../entregables/landing';
import { cabecerasSeguridadHtml } from '../entregables/landing/seguridad';
import { nucleo as nucleoReal } from '../nucleo';
import { hayRecurso, leerRecurso } from '../nucleo/recursos';
import type { Nucleo, SitioGuardado } from '../tipos';

export type NucleoPublico = Pick<Nucleo, 'leerPublicado' | 'leerBorrador'>;
export type ProveedorNucleoPublico = () => Promise<NucleoPublico | null> | NucleoPublico | null;

let nucleoRegistrado: NucleoPublico | null = null;

/** Permite inyectar otro núcleo si alguna prueba o integración lo requiere. */
export function registrarNucleoPublico(nucleo: NucleoPublico): void {
  nucleoRegistrado = nucleo;
}

function resolverNucleoPorDefecto(): NucleoPublico {
  return nucleoRegistrado ?? nucleoReal;
}

function parsearVersion(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 1000) return undefined;
  return n;
}

function esContenidoLanding(x: unknown): x is ContenidoLanding {
  if (!x || typeof x !== 'object') return false;
  const o = x as Record<string, unknown>;
  return Boolean(o.seo && o.heroe && o.queHacemos && o.cotizador && o.contacto && o.avisoPrivacidad);
}

function esContenidoLiga(x: unknown): x is ContenidoLigaUnica {
  if (!x || typeof x !== 'object') return false;
  const o = x as Record<string, unknown>;
  return typeof o.nombre === 'string' && typeof o.subtitulo === 'string' && Array.isArray(o.enlaces);
}

function responderHtml(c: Context, html: string, estado: 200 | 404 | 503, borrador: boolean, incrustable = false): Response {
  const headers = cabecerasSeguridadHtml({ borrador, incrustable });
  for (const [clave, valor] of Object.entries(headers)) {
    c.header(clave, valor);
  }
  return c.body(html, estado);
}

function urlCanonicaDe(c: Context, ruta: string): string | null {
  try {
    const origen = new URL(c.req.url).origin;
    return `${origen}${ruta}`;
  } catch {
    return null;
  }
}

function renderizarSitio(
  c: Context,
  sitio: SitioGuardado | null,
  esperado: 'landing' | 'liga_unica',
  borrador: boolean,
  rutaPublica: string | null,
  soloCotizador = false,
): Response {
  if (!sitio) {
    return responderHtml(c, dibujarPagina404(borrador ? 'borrador' : esperado), 404, true);
  }
  // Doble candado: nunca publicar en /s/:slug o /l/:slug algo sin confirmación final
  if (!borrador && !sitio.publicado) {
    return responderHtml(c, dibujarPagina404(esperado), 404, true);
  }
  if (sitio.tipo !== esperado) {
    return responderHtml(c, dibujarPagina404(borrador ? 'borrador' : esperado), 404, true);
  }

  const urlCanonico = rutaPublica ? urlCanonicaDe(c, rutaPublica) : null;

  if (esperado === 'landing') {
    if (!esContenidoLanding(sitio.contenido)) {
      return responderHtml(c, dibujarPagina404(borrador ? 'borrador' : 'landing'), 404, true);
    }
    const html = dibujarLanding(sitio.contenido, sitio.kit, sitio.negocio, { borrador, urlCanonico, soloCotizador });
    return responderHtml(c, html, 200, borrador, soloCotizador);
  }

  if (!esContenidoLiga(sitio.contenido)) {
    return responderHtml(c, dibujarPagina404(borrador ? 'borrador' : 'liga_unica'), 404, true);
  }
  const html = dibujarLigaUnica(sitio.contenido, sitio.kit, sitio.negocio, { borrador, urlCanonico });
  return responderHtml(c, html, 200, borrador);
}

/**
 * Red de seguridad: si la base no contesta o una página guardada trae algo inesperado, el visitante ve una página
 * amable ("Vuelve a intentarlo en un momento") y no un error del servidor. No se guarda en caché.
 */
async function conRedDeSeguridad(c: Context, armar: () => Promise<Response>): Promise<Response> {
  try {
    return await armar();
  } catch (err) {
    console.error('[publico] no se pudo mostrar', c.req.path, String(err).slice(0, 300));
    return responderHtml(c, dibujarPagina404('no_disponible'), 503, true);
  }
}

/** Construye un enrutador Hono con un proveedor de `Nucleo` (útil para pruebas y servidor demo). */
export function crearRutasPublicas(obtenerNucleo: ProveedorNucleoPublico): Hono {
  const router = new Hono();

  /* ── Fuentes locales para landings y ligas únicas (sin recursos remotos) ── */
  router.get('/recursos/fuentes/:archivo', (c) => {
    const archivo = c.req.param('archivo');
    if (!/^[a-z0-9-]+\.(woff2|woff)$/i.test(archivo)) {
      return c.text('No encontrado', 404);
    }
    const relativa = `fuentes/${archivo}`;
    if (!hayRecurso(relativa)) {
      return c.text('No encontrado', 404);
    }
    const bytes = leerRecurso(relativa);
    const mime = archivo.toLowerCase().endsWith('.woff2') ? 'font/woff2' : 'font/woff';
    return new Response(new Uint8Array(bytes), {
      status: 200,
      headers: {
        'Content-Type': mime,
        'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
        'Access-Control-Allow-Origin': '*',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  });

  /* ── Borrador privado de landing: GET /s/borrador/:entregableId ── */
  router.get('/s/borrador/:entregableId', (c) => conRedDeSeguridad(c, async () => {
    const nucleo = await obtenerNucleo();
    if (!nucleo) return responderHtml(c, dibujarPagina404('borrador'), 404, true);
    const id = c.req.param('entregableId');
    const version = parsearVersion(c.req.query('v'));
    const sitio = await nucleo.leerBorrador(id, version);
    return renderizarSitio(c, sitio, 'landing', true, null);
  }));

  /* ── Vista previa del cotizador solo: GET /s/borrador/:entregableId/cotizador ── */
  router.get('/s/borrador/:entregableId/cotizador', (c) => conRedDeSeguridad(c, async () => {
    const nucleo = await obtenerNucleo();
    if (!nucleo) return responderHtml(c, dibujarPagina404('borrador'), 404, true);
    const sitio = await nucleo.leerBorrador(c.req.param('entregableId'), parsearVersion(c.req.query('v')));
    return renderizarSitio(c, sitio, 'landing', true, null, true);
  }));

  /* ── Cotizador publicado, para insertarlo en otra página: GET /s/:slug/cotizador ── */
  router.get('/s/:slug/cotizador', (c) => conRedDeSeguridad(c, async () => {
    const nucleo = await obtenerNucleo();
    if (!nucleo) return responderHtml(c, dibujarPagina404('landing'), 404, true);
    const slug = c.req.param('slug').trim().toLowerCase();
    const sitio = await nucleo.leerPublicado(slug, 'landing');
    return renderizarSitio(c, sitio, 'landing', false, `/s/${encodeURIComponent(slug)}/cotizador`, true);
  }));

  /* ── Landing publicada: GET /s/:slug ── */
  router.get('/s/:slug', (c) => conRedDeSeguridad(c, async () => {
    const nucleo = await obtenerNucleo();
    if (!nucleo) return responderHtml(c, dibujarPagina404('landing'), 404, true);
    const slug = c.req.param('slug').trim().toLowerCase();
    const sitio = await nucleo.leerPublicado(slug, 'landing');
    return renderizarSitio(c, sitio, 'landing', false, `/s/${encodeURIComponent(slug)}`);
  }));

  /* ── Borrador privado de liga única: GET /l/borrador/:entregableId ── */
  router.get('/l/borrador/:entregableId', (c) => conRedDeSeguridad(c, async () => {
    const nucleo = await obtenerNucleo();
    if (!nucleo) return responderHtml(c, dibujarPagina404('borrador'), 404, true);
    const id = c.req.param('entregableId');
    const version = parsearVersion(c.req.query('v'));
    const sitio = await nucleo.leerBorrador(id, version);
    return renderizarSitio(c, sitio, 'liga_unica', true, null);
  }));

  /* ── Liga única publicada: GET /l/:slug ── */
  router.get('/l/:slug', (c) => conRedDeSeguridad(c, async () => {
    const nucleo = await obtenerNucleo();
    if (!nucleo) return responderHtml(c, dibujarPagina404('liga_unica'), 404, true);
    const slug = c.req.param('slug').trim().toLowerCase();
    const sitio = await nucleo.leerPublicado(slug, 'liga_unica');
    return renderizarSitio(c, sitio, 'liga_unica', false, `/l/${encodeURIComponent(slug)}`);
  }));

  return router;
}

export const rutasPublicas = crearRutasPublicas(resolverNucleoPorDefecto);
