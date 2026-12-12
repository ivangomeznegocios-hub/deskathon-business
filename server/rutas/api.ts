/**
 * RUTAS DE LA API · exactamente las del contrato (shared/contrato.ts).
 * Los cuerpos llegan como texto (la interfaz manda text/plain para no pedir permiso previo desde el panel
 * de Deska), así que aquí se leen con `cuerpo()`. Dueño: coordinador.
 */
import { Hono, type Context } from 'hono';
import { BOTON_CONTINUAR, ELENCO, esHormiga, esRama, type AccionCamara, type AccionEntregable, type CambioTarea, type EnvioMensaje, type Paquete, type Salud } from '../../shared/contrato';
import { db } from '../db';
import { iaEsSimulada } from '../ia';
import {
  ErrorNucleo,
  cambiarTarea,
  confirmarActivo,
  confirmarVarios,
  contarNegociosDesde,
  crearNegocio,
  fechaDeRevision,
  guardarMensajeDueno,
  leerEventos,
  noExiste,
  nucleo,
  programarRevision,
  quedanRenglonesSinContestar,
} from '../nucleo';
import { accionCamara, accionEntregable, alCambiarTarea, orquesta, pedirEncargo, refrescarRevisiones } from '../orquesta';
import { estadoDelRegistro } from '../registro';
import { correrUno, resumenDeTrabajos, secretoInterno, vigilar } from '../trabajos';

export const rutasApi = new Hono();

const VERSION = '0.1.0';
const PESO_MAXIMO_SUBIDA = 4.4 * 1024 * 1024;
const TIPOS_PERMITIDOS = /^(image\/(png|jpe?g|webp|gif|heic|heif)|application\/pdf|text\/plain|text\/csv)$/;

async function cuerpo<T>(c: Context): Promise<T> {
  const texto = await c.req.text();
  if (!texto.trim()) return {} as T;
  try {
    const dato = JSON.parse(texto);
    if (!dato || typeof dato !== 'object') throw new Error('no es un objeto');
    return dato as T;
  } catch {
    throw new ErrorNucleo('cuerpo_invalido', 'No entendimos lo que mandaste. Vuelve a intentar.', 400);
  }
}

/** Enlaces que el dueño escribió dentro de su frase. */
function enlacesEnTexto(texto: string): string[] {
  const encontrados = texto.match(/\b(?:https?:\/\/|www\.)[^\s,;()<>"']+|\b[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.(?:com\.mx|com|mx|net|org|shop|store|app|co|io|me|page|link)\b(?:\/[^\s,;()<>"']*)?/gi) ?? [];
  return encontrados.map((e) => e.replace(/[.)\]]+$/, ''));
}

const ok = { ok: true };

/* ───────────── Negocio ───────────── */

rutasApi.post('/negocios', async (c) => {
  const { frase, enlaces } = await cuerpo<{ frase?: unknown; enlaces?: unknown }>(c);
  const texto = String(frase ?? '').trim().slice(0, 800);
  if (texto.length < 3) throw new ErrorNucleo('falta_frase', 'Cuéntame en una frase a qué se dedica tu negocio.', 400);
  const tope = Number(process.env.TOPE_NEGOCIOS_DIA ?? 60);
  if ((await contarNegociosDesde(Date.now() - 24 * 3600 * 1000)) >= tope) {
    throw new ErrorNucleo('tope_diario', 'Hoy ya atendimos a muchos negocios. Vuelve mañana y con gusto te ayudamos.', 429);
  }
  const lista = [...(Array.isArray(enlaces) ? enlaces.map((e) => String(e)) : []), ...enlacesEnTexto(texto)];
  const { id, estado } = await crearNegocio({ frase: texto, enlaces: lista });
  await orquesta.turno(id, 'gerenta');
  return c.json({ id, estado });
});

rutasApi.get('/negocios/:id', async (c) => {
  const id = c.req.param('id');
  const estado = await nucleo.leerEstado(id);
  await vigilar(id);
  return c.json(estado);
});

rutasApi.get('/negocios/:id/eventos', async (c) => {
  const id = c.req.param('id');
  const desde = Math.max(0, Math.floor(Number(c.req.query('desde') ?? 0)) || 0);
  const r = await leerEventos(id, desde);
  if (!r) throw noExiste();
  await vigilar(id);
  return c.json(r);
});

/* ───────────── Plática ───────────── */

rutasApi.post('/negocios/:id/mensajes', async (c) => {
  const id = c.req.param('id');
  const m = await cuerpo<Partial<EnvioMensaje>>(c);
  if (!m.hilo || !esHormiga(m.hilo)) throw new ErrorNucleo('hilo_invalido', 'No supimos a quién iba tu mensaje.', 400);
  const texto = String(m.texto ?? '').trim().slice(0, 4000);
  const adjuntos = Array.isArray(m.adjuntos) ? m.adjuntos.map((a) => String(a)).slice(0, 8) : [];
  if (!texto && adjuntos.length === 0) throw new ErrorNucleo('mensaje_vacio', 'Escribe algo o adjunta una foto.', 400);
  const boton = typeof m.boton === 'string' ? m.boton : null;
  const camaraId = typeof m.camaraId === 'string' ? m.camaraId : null;
  const mensaje = await guardarMensajeDueno(id, { hilo: m.hilo, texto, adjuntos, camaraId, boton });
  // Lo que le pide a una hormiguita en su "Trabajo personalizado" se pone en obra aquí (por regla, una sola vez);
  // su plática solo contesta.
  if (!boton) await pedirEncargo(id, m.hilo, texto, camaraId);
  await orquesta.turno(id, m.hilo);
  return c.json({ mensaje });
});

rutasApi.post('/negocios/:id/activos/:activoId', async (c) => {
  const id = c.req.param('id');
  const { confirmado, turno } = await cuerpo<{ confirmado?: unknown; turno?: unknown }>(c);
  if (confirmado !== 'si' && confirmado !== 'no') throw new ErrorNucleo('respuesta_invalida', 'Dinos si es tuyo o no.', 400);
  const activo = await confirmarActivo(id, c.req.param('activoId'), confirmado);
  if (!activo) throw new ErrorNucleo('no_existe', 'No encontramos eso que querías confirmar.', 404);
  const estado = await nucleo.leerEstado(id);
  // Algo suyo confirmado después de cerrar la apertura: lo que se revisó sin eso se revisa otra vez.
  if (confirmado === 'si') await refrescarRevisiones(id);
  // Con la lista y su "Continuar" (`turno: false`), a la Gerenta la despierta el "Continuar", no cada renglón.
  // Tarjeta por tarjeta (como antes), la Gerenta sigue cuando ya contestaste todas, no en cada toque.
  if (turno === false) return c.json(ok);
  if (!quedanRenglonesSinContestar(estado)) await orquesta.turno(id, 'gerenta');
  return c.json(ok);
});

/**
 * El "Continuar" de la lista de la Gerenta en UNA sola llamada (acuerdo A): contesta los renglones que el dueño tocó
 * (los que no tocó no se mandan) y, si `continuar` no es false, deja su "Continuar" en el hilo de la Gerenta.
 */
rutasApi.post('/negocios/:id/lista', async (c) => {
  const id = c.req.param('id');
  const { respuestas, continuar } = await cuerpo<{ respuestas?: unknown; continuar?: unknown }>(c);
  const lista = (Array.isArray(respuestas) ? respuestas : [])
    .map((r) => (r && typeof r === 'object' ? (r as { activoId?: unknown; confirmado?: unknown }) : {}))
    .filter((r): r is { activoId: string; confirmado: 'si' | 'no' } => typeof r.activoId === 'string' && (r.confirmado === 'si' || r.confirmado === 'no'));
  if (lista.length > 0) await confirmarVarios(id, lista);
  else await nucleo.leerEstado(id); // existe
  if (lista.some((r) => r.confirmado === 'si')) await refrescarRevisiones(id);
  if (continuar === false) return c.json({ mensaje: null });
  const mensaje = await guardarMensajeDueno(id, { hilo: 'gerenta', texto: 'Continuar', boton: BOTON_CONTINUAR });
  await orquesta.turno(id, 'gerenta');
  return c.json({ mensaje });
});

rutasApi.post('/negocios/:id/archivos', async (c) => {
  const id = c.req.param('id');
  await nucleo.leerEstado(id); // existe
  let forma: Record<string, unknown>;
  try {
    forma = await c.req.parseBody();
  } catch {
    throw new ErrorNucleo('archivo_invalido', 'No pudimos recibir ese archivo. Vuelve a intentar.', 400);
  }
  const archivo = forma.archivo;
  if (!(archivo instanceof File)) throw new ErrorNucleo('falta_archivo', 'No llegó ningún archivo.', 400);
  if (archivo.size === 0) throw new ErrorNucleo('archivo_vacio', 'Ese archivo llegó vacío. Prueba con otro.', 400);
  if (archivo.size > PESO_MAXIMO_SUBIDA) throw new ErrorNucleo('muy_pesado', 'Ese archivo pesa demasiado. Prueba con una foto más ligera.', 413);
  const mime = (archivo.type || 'application/octet-stream').split(';')[0].trim().toLowerCase();
  if (!TIPOS_PERMITIDOS.test(mime)) throw new ErrorNucleo('tipo_no_permitido', 'Por ahora solo recibimos fotos, capturas de pantalla y PDF.', 415);
  const nombre = String(forma.nombre ?? archivo.name ?? 'archivo');
  const ref = await nucleo.archivos(id).guardar({ nombre, mime, bytes: new Uint8Array(await archivo.arrayBuffer()), origen: 'dueno' });
  return c.json(ref);
});

/* ───────────── Hormigas, cámaras y entregables ───────────── */

rutasApi.post('/negocios/:id/hormigas/:clave/activar', async (c) => {
  const clave = c.req.param('clave');
  if (!esRama(clave)) throw new ErrorNucleo('no_existe', 'No conocemos a esa hormiguita.', 404);
  await orquesta.activarAMano(c.req.param('id'), clave);
  return c.json(ok);
});

rutasApi.post('/negocios/:id/entregables/:eid/accion', async (c) => {
  const a = await cuerpo<AccionEntregable>(c);
  await accionEntregable(c.req.param('id'), c.req.param('eid'), a);
  return c.json(ok);
});

rutasApi.post('/negocios/:id/camaras/:cid/accion', async (c) => {
  const a = await cuerpo<AccionCamara>(c);
  await accionCamara(c.req.param('id'), c.req.param('cid'), a);
  return c.json(ok);
});

/* ───────────── Tareas del dueño y seguimiento ───────────── */

rutasApi.post('/negocios/:id/tareas/:tid', async (c) => {
  const id = c.req.param('id');
  const cambio = await cuerpo<CambioTarea>(c);
  const tarea = await cambiarTarea(id, c.req.param('tid'), cambio);
  await alCambiarTarea(id, tarea);
  return c.json(ok);
});

rutasApi.post('/negocios/:id/seguimiento', async (c) => {
  const id = c.req.param('id');
  const { proximaRevision } = await cuerpo<{ proximaRevision?: unknown }>(c);
  const fecha = fechaDeRevision(proximaRevision);
  if (fecha === undefined) throw new ErrorNucleo('fecha_invalida', 'No entendimos esa fecha. Elige un día en el calendario.', 400);
  await programarRevision(id, fecha);
  return c.json(ok);
});

rutasApi.post('/negocios/:id/resumen', async (c) => {
  const id = c.req.param('id');
  await nucleo.leerEstado(id);
  await orquesta.solicitarResumen(id);
  return c.json(ok);
});

rutasApi.get('/negocios/:id/paquete', async (c) => {
  const estado = await nucleo.leerEstado(c.req.param('id'));
  const limpio = (t: string) => t.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Archivos';
  const usadas = new Set<string>();
  const archivos: Paquete['archivos'] = [];
  for (const e of estado.entregables) {
    if (e.version === 0) continue;
    const carpeta = `${limpio(ELENCO[e.hormiga].nombre)}/${limpio(e.titulo)}`;
    for (const a of e.archivos) {
      let ruta = `${carpeta}/${limpio(a.nombre)}`;
      for (let n = 2; usadas.has(ruta.toLowerCase()); n++) ruta = `${carpeta}/${n}-${limpio(a.nombre)}`;
      usadas.add(ruta.toLowerCase());
      archivos.push({ ruta, url: a.url, peso: a.peso });
    }
  }
  const paquete: Paquete = { nombre: `${estado.negocio.slug ?? 'mi-negocio'}-deskant`, archivos };
  return c.json(paquete);
});

/* ───────────── Salud e internas ───────────── */

rutasApi.get('/salud', async (c) => {
  let datos: Salud['datos'] | 'sin_conectar' = 'sin_conectar';
  let detalle: string | null = null;
  try {
    datos = (await db()).tipo;
  } catch (e) {
    detalle = e instanceof Error ? e.message.slice(0, 200) : 'No se pudo abrir la base de datos.';
  }
  const salud = { ok: datos !== 'sin_conectar', version: VERSION, ia: iaEsSimulada() ? 'simulada' : 'real', datos, hora: new Date().toISOString(), piezas: estadoDelRegistro(), ...(detalle ? { detalle } : {}) };
  return c.json(salud, datos === 'sin_conectar' ? 503 : 200);
});

function exigirSecreto(c: Context): void {
  const llave = c.req.header('x-deskant-interno') ?? '';
  if (llave !== secretoInterno()) throw new ErrorNucleo('no_permitido', 'No permitido.', 403);
}

rutasApi.post('/interno/trabajos/correr', async (c) => {
  exigirSecreto(c);
  const { negocioId } = await cuerpo<{ negocioId?: string }>(c);
  if (!negocioId) throw new ErrorNucleo('falta_negocio', 'Falta el negocio.', 400);
  // Esta llamada no contesta hasta que el trabajo termina (hasta ~270 s): así la invocación sigue viva.
  const tomo = await correrUno(negocioId);
  return c.json({ tomo });
});

rutasApi.get('/interno/costo/:id', async (c) => {
  exigirSecreto(c);
  return c.json(await resumenDeTrabajos(c.req.param('id')));
});
