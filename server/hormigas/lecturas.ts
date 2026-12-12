/**
 * LECTURAS COMPARTIDAS · cada rama pide lo que necesita y aquí se lee una sola vez:
 * se reutiliza lo que ya está fresco en `ctx.lecturas`, se registran las fuentes, se bajan las imágenes
 * de los perfiles confirmados y se guarda la lectura para las constructoras (D, E y F).
 * Carril C.
 */
import type { Activo, TipoActivo } from '../../shared/contrato';
import { kitNeutro, mezclarKit } from '../nucleo/kit';
import { normalizarUrl } from '../nucleo/evidencia';
import type { KitMarca, LecturaPerfil, PerfilNegocio } from '../tipos';
import { buscarFichas, fichaCoincide, hayApify, leerPerfilConMotivo, type LecturaFichaAmplia, type LecturaPerfilAmplia, type RedApify } from '../herramientas/apify';
import { lugarDeFicha } from '../herramientas/lugares';
import { clasificarRed, leerPagina, type LecturaPaginaAmplia } from '../herramientas/pagina';
import { conTope, fechaCorta, rastro } from '../herramientas/red';
import { formatoTelefono, nombreContenido, parecido, sinAcentos, telefonoMx, telefonosEnTexto } from '../herramientas/texto';
import { nombreReal, type Revision } from './comun';

const FRESCO_MS = 6 * 3_600_000;
/** Si hoy no se puede volver a leer, una lectura de hasta 7 días sirve (y se dice de cuándo es). */
const RESPALDO_MS = 7 * 86_400_000;

function fresca(leidoEn: string | null | undefined, ms = FRESCO_MS): boolean {
  const t = leidoEn ? Date.parse(leidoEn) : NaN;
  return Number.isFinite(t) && Date.now() - t < ms;
}

function misma(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = a ? normalizarUrl(a) : null;
  const y = b ? normalizarUrl(b) : null;
  return !!x && x === y;
}

/** Identificador de una ficha en su enlace de Google Maps (cid, place_id o ftid). */
export function idDeFicha(u: string | null | undefined): string | null {
  if (!u) return null;
  const m = /[?&]cid=(\d+)/i.exec(u) ?? /query_place_id=([\w-]+)/i.exec(u) ?? /place_id[:=]([\w-]+)/i.exec(u) ?? /[?&]ftid=(0x[\da-f]+:0x[\da-f]+)/i.exec(u) ?? /!1s(0x[\da-f]+:0x[\da-f]+)/i.exec(u);
  return m ? m[1].toLowerCase() : null;
}

/**
 * ¿Dos enlaces de Google Maps son la misma ficha? Por su identificador; si no traen, por su ruta completa (dos
 * enlaces que solo cambian en "?cid=…" no son la misma ficha aunque su ruta sea igual).
 */
export function mismaFicha(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = idDeFicha(a);
  const y = idDeFicha(b);
  if (x || y) return !!x && x === y;
  return misma(a, b) && /\/.+/.test(normalizarUrl(a ?? '') ?? '') && !/google\.[a-z.]+\/maps\/search$/.test(normalizarUrl(a ?? '') ?? '');
}

/** Activos que salieron de un enlace que el dueño pegó en el chat de esta hormiguita. */
const DEL_HILO = new WeakSet<Activo>();
const hiloLeido = new WeakMap<Revision, Activo[]>();

/**
 * Enlaces de perfiles (y de su ficha de Google Maps) que el dueño pegó en el chat de esta hormiguita.
 * Lo que pega el dueño cuenta como suyo (así nace un activo del dueño): se usa en la siguiente revisión.
 */
export function enlacesDelHilo(r: Revision): Activo[] {
  const previo = hiloLeido.get(r);
  if (previo) return previo;
  const res: Activo[] = [];
  for (const m of r.ctx.hilo ?? []) {
    if (m.autor !== 'dueno') continue;
    for (const crudo of m.texto.match(/https?:\/\/[^\s<>"')]+/gi) ?? []) {
      const url = crudo.replace(/[.,;:!?]+$/, '');
      const red = clasificarRed(url);
      const tipo: TipoActivo | null = red && ['instagram', 'facebook', 'tiktok', 'youtube', 'linkedin', 'x', 'pinterest'].includes(red.red) ? (red.red as TipoActivo) : /google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps|g\.page\//i.test(url) ? 'google_maps' : null;
      if (!tipo) continue;
      const limpia = red?.url ?? url;
      const igual = (a: Activo) => (tipo === 'google_maps' ? a.tipo === 'google_maps' && (a.url === limpia || mismaFicha(a.url, limpia)) : misma(a.url, limpia));
      if (res.some((a) => a.url === limpia) || r.ctx.activos.some(igual)) continue;
      const a: Activo = { id: `hilo-${res.length + 1}`, tipo, url: limpia, origen: 'dueno', confirmado: 'si', titulo: null, descripcion: null, imagenUrl: null };
      DEL_HILO.add(a);
      res.push(a);
    }
  }
  hiloLeido.set(r, res);
  return res;
}

/** ¿Este activo salió del chat (y no de la lista confirmada)? Para citarlo como dato del dueño. */
export function esDelHilo(a: Activo): boolean {
  return DEL_HILO.has(a);
}

/** Perfiles que enlaza la página del dueño (la que confirmó como suya). */
const DE_PAGINA = new WeakSet<Activo>();
const sitioDeLaCorrida = new WeakMap<Revision, LecturaPaginaAmplia>();
const paginaLeida = new WeakMap<Revision, Activo[]>();
const REDES_PERFIL = ['instagram', 'facebook', 'tiktok', 'youtube', 'linkedin', 'x', 'pinterest'];

/**
 * Perfiles que enlaza su propia página: si no hay uno confirmado de esa red, se leen como suyos (su página
 * los presenta como suyos). Uno por red: si enlaza varios, el que más se parece a su nombre. Nunca uno que
 * el dueño dijo que no es suyo. Solo existen después de leer la página en esta corrida.
 */
export function enlacesDePagina(r: Revision): Activo[] {
  const s = sitioDeLaCorrida.get(r);
  if (!s?.abre) return [];
  const previo = paginaLeida.get(r);
  if (previo) return previo;
  const nombre = r.ctx.negocio.nombre ?? '';
  const porRed = new Map<string, { url: string; parecido: number }>();
  for (const u of s.redes) {
    const c = clasificarRed(u);
    if (!c || !REDES_PERFIL.includes(c.red)) continue;
    if (r.ctx.activos.some((a) => a.confirmado === 'no' && misma(a.url, c.url))) continue;
    const usuario = c.url.replace(/^https:\/\/(www\.)?[^/]+\//, '').replace(/[@/]/g, ' ');
    const p = nombre ? parecido(usuario, nombre) : 0;
    const antes = porRed.get(c.red);
    if (!antes || p > antes.parecido) porRed.set(c.red, { url: c.url, parecido: p });
  }
  const res: Activo[] = [];
  for (const [red, x] of porRed) {
    const a: Activo = { id: `pagina-${res.length + 1}`, tipo: red as TipoActivo, url: x.url, origen: 'encontrado', confirmado: 'si', titulo: null, descripcion: null, imagenUrl: null };
    DE_PAGINA.add(a);
    res.push(a);
  }
  paginaLeida.set(r, res);
  return res;
}

/** ¿Este perfil salió de los enlaces de su página (y no de la lista confirmada)? */
export function esDePagina(a: Activo): boolean {
  return DE_PAGINA.has(a);
}

/**
 * Activos confirmados de un tipo (+ los enlaces que el dueño pegó en el chat de esta hormiguita, + los
 * perfiles que enlaza su página cuando de esa red no hay otro).
 */
export function activosDe(r: Revision, tipos: TipoActivo | TipoActivo[]): Activo[] {
  const t = Array.isArray(tipos) ? tipos : [tipos];
  const confirmados = r.ctx.activos.filter((a) => t.includes(a.tipo) && (a.confirmado ?? 'si') === 'si');
  const delHilo = enlacesDelHilo(r).filter((a) => t.includes(a.tipo) && !confirmados.some((c) => c.tipo === a.tipo));
  const yaHay = [...confirmados, ...delHilo];
  const dePagina = enlacesDePagina(r).filter((a) => t.includes(a.tipo) && !yaHay.some((c) => c.tipo === a.tipo));
  return [...yaHay, ...dePagina];
}

/** Tiempo para una lectura, dejando margen para el agente. */
function tiempoLectura(r: Revision, deseado: number): number {
  return Math.max(10_000, Math.min(deseado, r.ctx.quedaMs() - 100_000));
}

/* ═══════════════════════════ Página ═══════════════════════════ */

export interface SitioLeido {
  activo: Activo | null;
  lectura: LecturaPaginaAmplia | null;
}

export async function asegurarSitio(r: Revision, o: { velocidad: boolean }): Promise<SitioLeido> {
  const activo = activosDe(r, 'sitio')[0] ?? null;
  if (!activo) {
    r.nota('Página: no hay una página confirmada como tuya.');
    return { activo: null, lectura: null };
  }
  const previa = r.ctx.lecturas.sitio as LecturaPaginaAmplia | undefined;
  const mismaFresca = !!previa && misma(previa.url, activo.url) && fresca(previa.leidoEn);
  // Si hace falta la velocidad, solo sirve una lectura que sí la intentó medir (no una que ni la pidió).
  const sinPedirVelocidad = !previa?.velocidadMovil && /no se pidió medir/i.test(previa?.motivoVelocidad ?? '');
  const traeVelocidad = !!previa && (previa.velocidadMovil != null || ('motivoVelocidad' in previa && !sinPedirVelocidad));
  // Una lectura que no abrió solo se reusa si ya se intentó dos veces y hace muy poco (pudo ser un tropiezo).
  const fallaConfirmada = !!previa && !previa.abre && (previa.intentos ?? 1) >= 2 && fresca(previa.leidoEn, 5 * 60_000);
  if (previa && mismaFresca && (previa.abre ? !o.velocidad || traeVelocidad : fallaConfirmada)) {
    sitioDeLaCorrida.set(r, previa);
    registrarSitio(r, previa);
    r.nota(`Página ${activo.url}: uso la lectura de hace un rato (${previa.abre ? 'abrió' : 'no abrió'}).`);
    return { activo, lectura: previa };
  }
  rastro(r.hormiga, 'sitio: empiezo a leer', activo.url);
  await r.avance(o.velocidad ? 'Midiendo tu página…' : 'Leyendo tu página…');
  rastro(r.hormiga, 'sitio: aviso de avance entregado');
  const leer = (velocidad: boolean, ms: number) => leerPagina(activo.url, { archivos: r.ctx.archivos, velocidad, tiempoMs: ms });
  let l = await leer(o.velocidad, tiempoLectura(r, o.velocidad ? 80_000 : 25_000));
  rastro(r.hormiga, 'sitio: lectura lista', l.abre ? 'abrió' : l.motivo);
  if (!l.abre && previa?.abre && mismaFresca) {
    // Hace un rato sí abrió: un tropiezo ahora no quiere decir que esté caída.
    r.nota(`Página ${activo.url}: esta vez no respondió (${l.motivo}); uso la lectura de hace un rato, que sí abrió.`);
    const usada: LecturaPaginaAmplia = { ...previa, motivoVelocidad: previa.velocidadMovil != null ? previa.motivoVelocidad : 'Esta vez no se pudo medir la velocidad.' };
    sitioDeLaCorrida.set(r, usada);
    registrarSitio(r, usada);
    return { activo, lectura: usada };
  }
  if (!l.abre && l.estadoHttp == null && r.ctx.quedaMs() > 90_000) {
    // No contestó (tiempo o red): un segundo intento antes de decir que no abre.
    r.nota(`Página ${activo.url}: no respondió (${l.motivo}); lo intento otra vez.`);
    const otra = await leer(false, tiempoLectura(r, 25_000));
    l = otra.abre ? (o.velocidad ? { ...otra, motivoVelocidad: 'Esta vez no se pudo medir la velocidad.' } : otra) : { ...otra, intentos: 2 };
  }
  sitioDeLaCorrida.set(r, l);
  registrarSitio(r, l);
  await r.guardarLectura('sitio', l);
  rastro(r.hormiga, 'sitio: lectura guardada');
  r.nota(
    l.abre
      ? `Página ${activo.url}: abrió (${l.respuestaMs ?? '?'} ms, ${l.pesoKb ?? '?'} KB). Velocidad en celular: ${l.velocidadMovil ?? `sin medir (${l.motivoVelocidad ?? 'sin dato'})`}.`
      : `Página ${activo.url}: no abrió (${l.motivo}).`,
  );
  return { activo, lectura: l };
}

function registrarSitio(r: Revision, l: LecturaPaginaAmplia): void {
  if (!l.abre) return;
  r.leida(l.url, l.titulo);
  if (l.urlFinal) r.leida(l.urlFinal, l.titulo);
  // Su página de contacto también se leyó (de ahí pueden salir teléfonos, correos o redes que se citan).
  for (const p of l.contacto?.paginas ?? []) r.leida(p, l.titulo);
}

/* ═══════════════════════════ Redes ═══════════════════════════ */

export interface RedLeida {
  red: RedApify;
  activo: Activo | null;
  lectura: LecturaPerfilAmplia | null;
  motivo: string | null;
}

const NOMBRE_RED: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok' };

/**
 * Imágenes que se bajan de cada perfil. Es la misma cantidad para todas las ramas: así, la lectura que quede
 * guardada al final (la de cualquier rama) trae siempre las mismas fotos para las constructoras.
 */
const IMAGENES: Record<RedApify, number> = { instagram: 6, facebook: 3, tiktok: 3 };

/**
 * Lee el perfil de una red. Si no hay uno confirmado y se pasa `sitio` (la lectura de su página en curso),
 * espera a la página y usa el perfil de esa red que su página enlaza.
 */
export async function asegurarRed(r: Revision, red: RedApify, o: { sitio?: Promise<unknown> } = {}): Promise<RedLeida> {
  let activo = activosDe(r, red)[0] ?? null;
  if (!activo && o.sitio) {
    await o.sitio.catch(() => undefined);
    activo = activosDe(r, red)[0] ?? null;
    if (activo) r.nota(`${NOMBRE_RED[red]}: uso el perfil que enlaza tu página (${activo.url}).`);
  }
  if (!activo) return { red, activo: null, lectura: null, motivo: 'No hay un perfil confirmado.' };
  const previa = r.ctx.lecturas[red] as LecturaPerfilAmplia | undefined;
  if (previa && fresca(previa.leidoEn) && (misma(previa.url, activo.url) || previa.comoSeLeyo === 'captura')) {
    registrarPerfil(r, previa);
    r.nota(`${NOMBRE_RED[red]}: uso la lectura de hace un rato.`);
    return { red, activo, lectura: previa, motivo: null };
  }
  // Respaldo: una lectura anterior del mismo perfil (hasta 7 días), por si hoy no se puede leer.
  const respaldo = previa && previa.comoSeLeyo !== 'captura' && misma(previa.url, activo.url) && fresca(previa.leidoEn, RESPALDO_MS) ? previa : null;
  const usarRespaldo = (motivo: string): RedLeida => {
    if (!respaldo) return { red, activo, lectura: null, motivo };
    registrarPerfil(r, respaldo);
    r.nota(`${NOMBRE_RED[red]}: hoy no se pudo volver a leer (${motivo}); uso la lectura del ${fechaCorta(new Date(respaldo.leidoEn))}.`);
    return { red, activo, lectura: respaldo, motivo: null };
  };
  if (!hayApify()) {
    r.nota(`${NOMBRE_RED[red]} (${activo.url}): hoy no tengo con qué leerlo por mi cuenta.`);
    return usarRespaldo('Hoy no pude leer tu perfil por mi cuenta.');
  }
  await r.avance(`Leyendo tu ${NOMBRE_RED[red]}…`);
  const res = await conTope(leerPerfilConMotivo(red, activo.url, { tiempoMs: tiempoLectura(r, 75_000) }), tiempoLectura(r, 80_000), { lectura: null, motivo: 'El lector tardó demasiado.' });
  if (!res.lectura) {
    r.nota(`${NOMBRE_RED[red]} (${activo.url}): no se pudo leer (${res.motivo}).`);
    return usarRespaldo(res.motivo ?? 'No se pudo leer.');
  }
  const l = res.lectura;
  await bajarImagenes(r, l, IMAGENES[red]);
  registrarPerfil(r, l);
  await r.guardarLectura(red, l as LecturaPerfil);
  r.nota(`${NOMBRE_RED[red]} (${l.url}): leído. ${l.seguidores ?? '?'} seguidores, ${l.publicaciones.length} publicaciones recientes leídas, última: ${l.ultimaPublicacion ?? 'sin fecha'}.`);
  return { red, activo, lectura: l, motivo: null };
}

/**
 * La lectura guardada de una red, solo si sigue siendo de un perfil suyo (confirmado, pegado en su chat o enlazado
 * desde su página) o salió de su propia captura. Lo que no, no se usa como suyo.
 */
export function lecturaRedVigente(r: Revision, red: RedApify): LecturaPerfilAmplia | null {
  const l = r.ctx.lecturas[red] as LecturaPerfilAmplia | undefined;
  if (!l) return null;
  if (l.comoSeLeyo === 'captura') return l;
  return activosDe(r, red).some((a) => misma(a.url, l.url)) ? l : null;
}

function registrarPerfil(r: Revision, l: LecturaPerfil): void {
  if (l.comoSeLeyo === 'captura') return;
  r.leida(l.url, l.nombre);
  for (const p of l.publicaciones) if (p.url) r.leida(p.url, null);
}

async function bajarImagenes(r: Revision, l: LecturaPerfilAmplia, cuantas: number): Promise<void> {
  const tareas: Promise<unknown>[] = [];
  if (l.fotoPerfilUrl && !l.fotoPerfilId) {
    tareas.push(
      conTope(r.ctx.archivos.traer(l.fotoPerfilUrl, `${l.red}-foto-perfil.jpg`), 15_000, null).then((a) => {
        if (a && /^image\//.test(a.mime)) l.fotoPerfilId = a.id;
      }),
    );
  }
  l.publicaciones
    .filter((p) => p.imagenUrl && !p.imagenId)
    .slice(0, cuantas)
    .forEach((p, i) => {
      tareas.push(
        conTope(r.ctx.archivos.traer(p.imagenUrl as string, `${l.red}-publicacion-${i + 1}.jpg`), 15_000, null).then((a) => {
          if (a && /^image\//.test(a.mime)) p.imagenId = a.id;
        }),
      );
    });
  await Promise.all(tareas);
}

/* ═══════════════════════════ Google Maps ═══════════════════════════ */

export interface FichaLeida {
  activo: Activo | null;
  ficha: LecturaFichaAmplia | null;
  /** Cómo se llegó a la ficha. */
  como: 'enlace' | 'busqueda' | null;
  /** Si se encontró por búsqueda: por qué creemos que es suya. */
  coincidePor: string[];
  /** Fichas parecidas que NO pudimos confirmar como suyas (para preguntarle). */
  dudosas: LecturaFichaAmplia[];
  motivo: string | null;
  /** Qué se buscó (para la evidencia de "no encontramos"). */
  busqueda: string | null;
  /** Fichas que salieron y el dueño dijo que no son suyas (para citar su respuesta). */
  negadas?: LecturaFichaAmplia[];
}

/** Claves de lecturas propias del carril C (aparte de las del contrato). */
const DESCARTADAS = 'fichasDescartadas';
/** Fichas por las que se le preguntó y el dueño dijo que no son suyas. */
const NEGADAS = 'fichasNegadas';
const ORIGEN = 'origenPerfil';

/** Va en la pregunta "¿es tuya esta ficha?" de Visibilidad: así se encuentra después lo que contestó el dueño. */
export const PREGUNTA_FICHA = 'pásame su enlace de Google Maps y la reviso';
/** `confirmadaPor` cuando el dueño contestó que sí a la pregunta por una sola ficha. */
export const DIJO_QUE_ES_SUYA = 'el dueño dijo que es suya';

/**
 * Lo que contestó el dueño a la última pregunta "¿es tuya esta ficha?" en su hilo con Visibilidad. Un "sí" o un
 * "no" sueltos solo cuentan si la pregunta iba sola y es lo primero que contestó; "es mía" o "no es mía" cuentan
 * siempre. Si pegó un enlace, eso ya lo toma `enlacesDelHilo`.
 */
export function respuestaSobreFicha(r: Revision): { que: 'si' | 'no'; pregunta: string; texto: string } | null {
  const hilo = r.ctx.hilo ?? [];
  let i = -1;
  for (let k = hilo.length - 1; k >= 0; k--) {
    if (hilo[k].autor !== 'dueno' && hilo[k].texto.includes(PREGUNTA_FICHA)) {
      i = k;
      break;
    }
  }
  if (i < 0) return null;
  const pregunta = hilo[i].texto;
  const sola = !pregunta.includes('•');
  const despues = hilo.slice(i + 1);
  const primera = despues.find((m) => m.autor === 'dueno' && m.texto.trim());
  for (const m of [...despues].reverse()) {
    if (m.autor !== 'dueno' || !m.texto.trim()) continue;
    const t = sinAcentos(m.texto).replace(/[^a-z0-9ñ\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const suelta = sola && m === primera;
    const noExplicito = /\bno (es|son) (mia|mias|mio|mios|nuestra|nuestras|nuestro|de nosotros|la mia|mi ficha|mi negocio)\b|\bno la conozco\b|\bninguna (es|son) (mia|mias|nuestra)\b|\besa no es (mia|nuestra|la mia)\b/.test(t);
    // Sueltos, solo respuestas cortas: "No", "No, ninguna"; nunca "No sé" ni "No puedo ahorita".
    const noSuelto = /^(no|nop|nope|nel|ninguna|ninguno)( (gracias|ninguna|ninguno|es|son|tengo|tengo ficha))?$/.test(t);
    if (noExplicito || (suelta && noSuelto)) return { que: 'no', pregunta, texto: m.texto };
    const siExplicito = !/\bno\b/.test(t) && /\b(es|son) (mia|mias|nuestra|nuestras|la mia|la nuestra|mi negocio)\b|\besa soy yo\b|\bsomos nosotros\b/.test(t);
    const siSuelto = /^(si|sip|claro|correcto|exacto|asi es|esa es|si es|si es esa|si esa es|si claro)( (gracias|claro))?$/.test(t);
    if (siExplicito || (suelta && siSuelto)) return { que: 'si', pregunta, texto: m.texto };
  }
  return null;
}

/** Anota fichas como ajenas (para no confirmarlas con el teléfono del perfil; con `NEGADAS`, para no volver a preguntarle). */
async function anotarDescartadas(r: Revision, fs: LecturaFichaAmplia[], clave: string = DESCARTADAS): Promise<void> {
  const antes = r.ctx.lecturas[clave];
  const lista = Array.isArray(antes) ? antes.filter((x): x is string => typeof x === 'string') : [];
  for (const f of fs) for (const k of clavesFicha(f)) if (!lista.includes(k)) lista.push(k);
  await r.guardarLectura(clave, lista.slice(-30));
}

type CampoPerfil = 'telefono' | 'direccion' | 'horario' | 'correo';

/** De dónde salió cada dato que las revisoras completaron en su perfil ("ficha", "sitio", "facebook"). */
function origenPerfil(r: Revision): Partial<Record<CampoPerfil, string>> {
  const o = r.ctx.lecturas[ORIGEN];
  return o && typeof o === 'object' ? { ...(o as Partial<Record<CampoPerfil, string>>) } : {};
}

/** Cómo reconocer una ficha aunque cambie la dirección con que se abrió. */
function clavesFicha(f: LecturaFichaAmplia): string[] {
  // Por su identificador; la dirección completa solo si no trae (sin quitarle lo de después del "?": ahí va el id,
  // y sin él todas las fichas de Google Maps tienen la misma dirección).
  const id = idDeFicha(f.url);
  const ruta = f.url && !id ? f.url.trim().toLowerCase() : null;
  return [f.placeId ? `place:${f.placeId}` : null, f.cid ? `cid:${f.cid}` : null, id ? `id:${id}` : null, ruta ? `url:${ruta}` : null].filter((x): x is string => !!x);
}

function enLista(r: Revision, f: LecturaFichaAmplia, clave: string): boolean {
  const lista = r.ctx.lecturas[clave];
  if (!Array.isArray(lista)) return false;
  return clavesFicha(f).some((k) => lista.includes(k));
}

/** Ya se había tomado como suya y resultó ajena (o el dueño dijo que no es suya). */
function descartada(r: Revision, f: LecturaFichaAmplia): boolean {
  return enLista(r, f, DESCARTADAS);
}

/** El dueño contestó que no es suya: no se le vuelve a preguntar. */
function negada(r: Revision, f: LecturaFichaAmplia): boolean {
  return enLista(r, f, NEGADAS);
}

export interface DatosConfirmados {
  nombre: string | null;
  /** Su WhatsApp, lo de su página confirmada y lo de sus perfiles confirmados. */
  telefonos: string[];
  /** El teléfono de su perfil, aparte: si se copió de una ficha de Google no sirve para confirmar otra. */
  telefonoPerfil: string | null;
  /** Su página y sus perfiles confirmados (una ficha que enlaza a ellos es suya). */
  sitios: string[];
}

/**
 * Lo que SÍ sabemos que es del negocio, para confirmar una ficha que se encontró buscando: su WhatsApp, su
 * página confirmada (teléfonos, WhatsApp, dirección web) y sus perfiles confirmados. Nunca lo que salió de otra
 * ficha de Google (sería confirmarla consigo misma).
 */
export function datosConfirmados(r: Revision, o: { telefonos?: (string | null | undefined)[]; sitios?: (string | null | undefined)[] } = {}): DatosConfirmados {
  const n = r.ctx.negocio;
  const sitio = sitioDeLaCorrida.get(r) ?? null;
  const s = sitio?.abre ? sitio : null;
  const perfiles = (['instagram', 'facebook', 'tiktok'] as const).map((red) => lecturaRedVigente(r, red)).filter((x): x is LecturaPerfilAmplia => !!x && x.comoSeLeyo !== 'captura');
  const telefonos = [
    n.whatsapp,
    ...(o.telefonos ?? []),
    s?.datosNegocio?.telefono,
    ...(s?.telefonos ?? []),
    ...(s?.enlacesWhatsapp ?? []),
    s?.whatsapp,
    ...perfiles.flatMap((p) => [p.telefono, ...telefonosEnTexto(p.descripcion ?? '')]),
  ]
    .map((t) => (typeof t === 'string' ? (telefonoMx(t) ?? (/wa\.me|whatsapp/i.test(t) ? telefonoMx(t.replace(/\D/g, '')) : null)) : null))
    .filter((x): x is string => !!x);
  // El teléfono del perfil no confirma si salió de una ficha de Google (antes del 11 dic se copiaba de fichas que
  // solo se parecían por nombre): ni si así quedó anotado, ni si es igual al de una ficha que se encontró buscando.
  const telPerfil = telefonoMx(n.perfil.telefono);
  const g = r.ctx.lecturas.google as LecturaFichaAmplia | undefined;
  const origen = origenPerfil(r).telefono;
  const copiado = origen === 'ficha' || (!origen && !!g?.busqueda && telefonoMx(g.telefono) === telPerfil);
  const sitios = [
    ...activosDe(r, ['sitio', 'instagram', 'facebook', 'tiktok', 'youtube', 'linkedin']).map((a) => a.url),
    s ? (s.urlFinal ?? s.url) : null,
    ...(o.sitios ?? []),
  ].filter((x): x is string => !!x);
  return { nombre: nombreReal(r), telefonos: [...new Set(telefonos)], telefonoPerfil: copiado ? null : telPerfil, sitios: [...new Set(sitios)] };
}

/**
 * ¿Una ficha encontrada buscando es suya? Solo si coincide su teléfono o su página con datos confirmados. Si solo
 * coincide con el teléfono de su perfil y la ficha es de otro estado (o ya se había descartado), no basta: ese
 * teléfono pudo copiarse de ella.
 */
export function confirmarFicha(r: Revision, f: LecturaFichaAmplia, d: DatosConfirmados): { suya: boolean; por: string[] } {
  const firme = fichaCoincide(f, { nombre: d.nombre, telefonos: d.telefonos, sitios: d.sitios });
  if (firme.coincide) return { suya: true, por: firme.por };
  if (!d.telefonoPerfil) return { suya: false, por: firme.por };
  const conPerfil = fichaCoincide(f, { telefonos: [d.telefonoPerfil] });
  if (!conPerfil.coincide || descartada(r, f) || lugarDeFicha(f, r.ctx.negocio.ciudad).otroEstado === true) return { suya: false, por: firme.por };
  return { suya: true, por: [...new Set(['teléfono', ...firme.por])] };
}

/** Qué hacer con la ficha que ya estaba guardada. */
type FichaGuardada = { que: 'usar'; por: string[] } | { que: 'releer' } | { que: 'descartar'; motivo: string };

function revisarFichaGuardada(r: Revision, previa: LecturaFichaAmplia, activo: Activo | null, d: DatosConfirmados): FichaGuardada {
  if (previa.comoSeLeyo === 'captura') return { que: 'usar', por: previa.confirmadaPor ?? ['tu captura'] };
  if (activo) {
    const id = idDeFicha(activo.url);
    const esLaSuya = mismaFicha(previa.abiertaDesde, activo.url) || mismaFicha(previa.url, activo.url) || (!!id && [previa.placeId, previa.cid].some((x) => !!x && x.toLowerCase() === id));
    if (esLaSuya) return { que: 'usar', por: previa.confirmadaPor ?? ['enlace del dueño'] };
    // Una que se encontró buscando y no es la de su enlace ya no se usa (aunque hoy no se pueda abrir la suya).
    return previa.busqueda ? { que: 'descartar', motivo: 'no es la ficha de tu enlace' } : { que: 'releer' };
  }
  // Se abrió con un enlace (de su página) y no buscando: sigue valiendo.
  if (!previa.busqueda) return { que: 'usar', por: previa.confirmadaPor ?? ['su página la enlaza'] };
  const c = confirmarFicha(r, previa, d);
  return c.suya ? { que: 'usar', por: c.por.filter((x) => x !== 'nombre') } : { que: 'descartar', motivo: 'ni tu teléfono ni tu página coinciden' };
}

/**
 * La ficha guardada, solo si es suya (para las ramas que no leen Google Maps, como Marca). Las que se tomaron solo
 * por el nombre no cuentan.
 */
export function fichaGuardadaSuya(r: Revision): LecturaFichaAmplia | null {
  const previa = r.ctx.lecturas.google as LecturaFichaAmplia | undefined;
  if (!previa) return null;
  const v = revisarFichaGuardada(r, previa, activosDe(r, 'google_maps')[0] ?? null, datosConfirmados(r));
  if (v.que !== 'usar') return null;
  previa.confirmadaPor = v.por;
  return previa;
}

/**
 * Una ficha que se había tomado como suya y no lo es: se borra de las lecturas (para que nadie la use), se anota
 * para no volver a confirmarla con el teléfono del perfil, y se quita del perfil lo que se copió de ella.
 */
async function descartarFicha(r: Revision, f: LecturaFichaAmplia, motivo: string): Promise<void> {
  r.nota(`Google Maps: la ficha guardada "${f.nombre ?? 'sin nombre'}" (${f.direccion ?? 'sin dirección'}) no es tuya (${motivo}): ya no la uso.`);
  await r.guardarLectura('google', undefined);
  await anotarDescartadas(r, [f]);
  // Del perfil, solo lo que se copió de ella (nunca lo que dijo el dueño).
  const p = r.ctx.negocio.perfil;
  const origen = origenPerfil(r);
  const parche: Partial<Record<CampoPerfil, null>> = {};
  if (p.direccion && f.direccion && (origen.direccion === 'ficha' || p.direccion.trim() === f.direccion.trim())) parche.direccion = null;
  if (p.horario && f.horario?.length && (origen.horario === 'ficha' || p.horario === f.horario.join('; '))) parche.horario = null;
  if (p.telefono && telefonoMx(p.telefono) && telefonoMx(p.telefono) === telefonoMx(f.telefono) && (origen.telefono === 'ficha' || lugarDeFicha(f, r.ctx.negocio.ciudad).otroEstado === true)) parche.telefono = null;
  const campos = Object.keys(parche) as CampoPerfil[];
  if (campos.length === 0) return;
  await r.guardarPerfil(parche as unknown as Partial<PerfilNegocio>);
  for (const c of campos) delete origen[c];
  await r.guardarLectura(ORIGEN, origen);
  r.nota(`Perfil: quité ${campos.join(', ')}, que se habían copiado de esa ficha.`);
}

export async function asegurarFicha(
  r: Revision,
  o: {
    buscar: boolean;
    telefonos?: (string | null | undefined)[];
    sitios?: (string | null | undefined)[];
    desdeSitio?: string[];
    /** Lecturas que conviene esperar antes de confirmar una ficha encontrada buscando (sus perfiles, con su teléfono). */
    antesDeConfirmar?: Promise<unknown>;
  },
): Promise<FichaLeida> {
  const activo = activosDe(r, 'google_maps')[0] ?? null;
  const vacia: FichaLeida = { activo, ficha: null, como: null, coincidePor: [], dudosas: [], motivo: null, busqueda: null };
  let datos = datosConfirmados(r, { telefonos: o.telefonos, sitios: o.sitios });
  const previa = r.ctx.lecturas.google as LecturaFichaAmplia | undefined;
  if (previa) {
    const v = revisarFichaGuardada(r, previa, activo, datos);
    if (v.que === 'descartar') await descartarFicha(r, previa, v.motivo);
    else if (v.que === 'usar' && fresca(previa.leidoEn)) {
      const antes = JSON.stringify(previa.confirmadaPor ?? null);
      previa.confirmadaPor = v.por;
      // Se guarda para que las constructoras (que la leen de la base) sepan por qué es suya.
      if (JSON.stringify(v.por) !== antes) await r.guardarLectura('google', previa);
      if (previa.comoSeLeyo !== 'captura') r.leida(previa.url, previa.nombre);
      r.nota('Google Maps: uso la lectura de hace un rato.');
      return { ...vacia, ficha: previa, como: previa.busqueda ? 'busqueda' : 'enlace', coincidePor: previa.busqueda ? v.por : [], busqueda: previa.busqueda ?? null };
    }
  }
  if (!hayApify()) {
    r.nota('Google Maps: hoy no tengo con qué leer tu ficha por mi cuenta.');
    return { ...vacia, motivo: 'Hoy no pude leer Google Maps por mi cuenta.' };
  }
  const n = r.ctx.negocio;
  const nombre = nombreReal(r);
  if (activo) {
    await r.avance('Abriendo tu ficha de Google…');
    const res = await conTope(buscarFichas({ url: activo.url }, { tiempoMs: tiempoLectura(r, 85_000), cuantas: 1 }), tiempoLectura(r, 90_000), { fichas: [], motivo: 'El lector tardó demasiado.' });
    const f = res.fichas[0] ?? null;
    if (!f) {
      r.nota(`Google Maps (${activo.url}): no se pudo leer (${res.motivo}).`);
      return { ...vacia, motivo: res.motivo };
    }
    f.confirmadaPor = [esDelHilo(activo) ? 'el enlace que pegaste' : 'enlace del dueño'];
    f.abiertaDesde = activo.url;
    r.leida(f.url, f.nombre);
    r.leida(activo.url, f.nombre);
    await r.guardarLectura('google', f);
    r.nota(`Google Maps: ficha "${f.nombre}" leída. ${f.calificacion ?? '?'} ★ con ${f.totalResenas ?? '?'} reseñas; ${f.resenas.length} reseñas recientes leídas.`);
    return { ...vacia, ficha: f, como: 'enlace' };
  }
  // Su propia página enlaza a Google Maps: se abre ese enlace y se confirma que la ficha es la suya (su página la
  // presenta como suya; además debe coincidir con su nombre, su teléfono o su página).
  const enlaceSitio = (o.desdeSitio ?? []).find((u) => !/\/maps\/embed|output=embed/i.test(u)) ?? null;
  if (enlaceSitio) {
    await r.avance('Abriendo tu ficha de Google…');
    const res = await conTope(buscarFichas({ url: enlaceSitio }, { tiempoMs: tiempoLectura(r, 85_000), cuantas: 1 }), tiempoLectura(r, 90_000), { fichas: [], motivo: 'El lector tardó demasiado.' });
    const f = res.fichas[0] ?? null;
    const c = f ? fichaCoincide(f, { nombre, telefonos: [...datos.telefonos, datos.telefonoPerfil], sitios: datos.sitios }) : null;
    if (f && c && (c.coincide || c.por.includes('nombre'))) {
      f.confirmadaPor = ['su página la enlaza', ...c.por];
      f.abiertaDesde = enlaceSitio;
      r.leida(f.url, f.nombre);
      await r.guardarLectura('google', f);
      r.nota(`Google Maps: abrí el enlace de tu página y la ficha "${f.nombre}" coincide por ${c.por.join(' y ')}.`);
      return { ...vacia, ficha: f, como: 'enlace', coincidePor: c.por };
    }
    if (f) r.nota(`Google Maps: el enlace de tu página lleva a "${f.nombre}", pero no coincide con tus datos.`);
  }
  if (!o.buscar || !nombre) return { ...vacia, motivo: 'No hay una ficha de Google confirmada como tuya.' };
  const busqueda = [nombre, n.ciudad].filter(Boolean).join(' ');
  await r.avance('Buscándote en Google Maps…');
  const res = await conTope(buscarFichas({ nombre, ciudad: n.ciudad }, { tiempoMs: tiempoLectura(r, 85_000), cuantas: 2 }), tiempoLectura(r, 90_000), { fichas: [], motivo: 'El lector tardó demasiado.' });
  if (res.fichas.length === 0) {
    r.nota(`Google Maps: busqué "${busqueda}" y ${res.motivo ?? 'no encontré fichas'}.`);
    // Solo es "no existe" si la búsqueda sí corrió; si el lector falló, no sabemos.
    const corrio = !!res.motivo && res.motivo.startsWith('No encontré');
    return { ...vacia, busqueda: corrio ? busqueda : null, motivo: res.motivo };
  }
  // Sus perfiles pueden traer el teléfono que confirma la ficha: se esperan un poco (casi siempre ya terminaron).
  if (o.antesDeConfirmar) {
    await conTope(o.antesDeConfirmar.catch(() => undefined), Math.max(0, Math.min(30_000, r.ctx.quedaMs() - 100_000)), undefined);
    datos = datosConfirmados(r, { telefonos: o.telefonos, sitios: o.sitios });
  }
  for (const f of res.fichas) {
    const c = confirmarFicha(r, f, datos);
    if (!c.suya) continue;
    const por = c.por.filter((x) => x !== 'nombre');
    f.confirmadaPor = por;
    r.leida(f.url, f.nombre);
    await r.guardarLectura('google', f);
    r.nota(`Google Maps: encontré "${f.nombre}" al buscar "${busqueda}" y coincide por ${por.join(' y ')}.`);
    return { ...vacia, ficha: f, como: 'busqueda', coincidePor: por, busqueda };
  }
  // Ninguna se puede confirmar: no se guarda, no llena su perfil y no se califica como suya. Solo se le pregunta por
  // las que se llaman parecido (las demás son otros negocios que salieron en la búsqueda: es como no encontrarla).
  const lista = (xs: LecturaFichaAmplia[]) => xs.map((f) => `"${f.nombre}" (${lugarDeFicha(f, n.ciudad).donde ?? f.direccion ?? 'sin dirección'})`).join(', ');
  const conSuNombre = res.fichas.filter((f) => nombreParecido(nombre, f.nombre));
  const negadas = conSuNombre.filter((f) => negada(r, f));
  let parecidas = conSuNombre.filter((f) => !negadas.includes(f));
  // Si ya se le preguntó por ellas, cuenta lo que contestó.
  const resp = parecidas.length ? respuestaSobreFicha(r) : null;
  const preguntadas = resp ? parecidas.filter((f) => !!f.nombre && resp.pregunta.includes(`"${f.nombre}"`)) : [];
  if (resp?.que === 'si' && preguntadas.length === 1 && resp.pregunta.includes('Si la ficha ') && lugarDeFicha(preguntadas[0], n.ciudad).otroEstado !== true) {
    const f = preguntadas[0];
    f.confirmadaPor = [DIJO_QUE_ES_SUYA];
    r.leida(f.url, f.nombre);
    await r.guardarLectura('google', f);
    r.nota(`Google Maps: le pregunté si "${f.nombre}" es suya y contestó "${resp.texto.slice(0, 80)}": la tomo como suya.`);
    return { ...vacia, ficha: f, como: 'busqueda', coincidePor: [DIJO_QUE_ES_SUYA], busqueda };
  }
  if (resp?.que === 'no' && preguntadas.length) {
    await anotarDescartadas(r, preguntadas);
    await anotarDescartadas(r, preguntadas, NEGADAS);
    r.nota(`Google Maps: le pregunté por ${lista(preguntadas)} y contestó "${resp.texto.slice(0, 80)}": no las tomo como suyas ni se las vuelvo a preguntar.`);
    negadas.push(...preguntadas);
    parecidas = parecidas.filter((f) => !preguntadas.includes(f));
  }
  const otras = res.fichas.filter((f) => !conSuNombre.includes(f));
  if (parecidas.length === 0) {
    r.nota(`Google Maps: al buscar "${busqueda}" no salió ninguna ficha tuya${otras.length ? ` (salieron otros negocios: ${lista(otras)})` : ''}${negadas.length ? `; ${lista(negadas)} nos dijiste que no es tuya` : ''}.`);
    return { ...vacia, busqueda, motivo: negadas.length ? 'Nos dijiste que la ficha que salió no es tuya.' : 'No encontré una ficha con tu nombre.', ...(negadas.length ? { negadas } : {}) };
  }
  r.nota(`Google Maps: al buscar "${busqueda}" salieron fichas con un nombre parecido que no puedo confirmar como tuyas (ni tu teléfono ni tu página coinciden; un nombre parecido no basta): ${lista(parecidas)}. No las tomo como tuyas.`);
  return { ...vacia, dudosas: parecidas, busqueda };
}

/** ¿Se llama parecido? (para preguntarle por ella, nunca para darla por suya). */
function nombreParecido(a: string | null, b: string | null): boolean {
  if (!a || !b) return false;
  return parecido(a, b) >= 0.6 || nombreContenido(a, b) || nombreContenido(b, a);
}

/* ═══════════════════════════ Perfil del negocio ═══════════════════════════ */

const FAMILIAS = [
  'Playfair Display', 'Poppins', 'Montserrat', 'Lora', 'Nunito', 'Bebas Neue', 'DM Serif Display', 'Inter', 'Pacifico', 'Quicksand',
  'Raleway', 'Oswald', 'Fraunces', 'Caveat', 'Libre Baskerville', 'Josefin Sans', 'Plus Jakarta Sans',
];

/** Marca detectada de la página (colores y letras que ya usa). null si no hay suficientes datos. */
export function marcaDetectada(nombre: string | null, sitio: LecturaPaginaAmplia | null): KitMarca | null {
  if (!sitio?.abre || sitio.colores.length === 0) return null;
  const base = kitNeutro(nombre);
  const [primario, secundario, acento] = sitio.colores;
  const letras = sitio.tipografias.map((t) => FAMILIAS.find((f) => f.toLowerCase() === t.toLowerCase())).filter((f): f is string => !!f);
  return mezclarKit(
    base,
    {
      colores: { ...base.colores, primario, secundario: secundario ?? base.colores.secundario, acento: acento ?? secundario ?? base.colores.acento },
      ...(letras.length ? { tipografias: { titulos: letras[0], cuerpo: letras[1] ?? letras[0] } } : {}),
    },
    'detectada',
  );
}

/**
 * Llena lo que falte del perfil con lo leído de fuentes CONFIRMADAS: su página confirmada, sus perfiles
 * confirmados (no capturas) y una ficha de Google confirmada como suya (por su enlace, por su página o por
 * coincidir su teléfono o su página; nunca una que solo se parece por nombre). Nunca pisa lo que ya había, y anota
 * de dónde salió cada dato (`origenPerfil`) para no usarlo después como si lo hubiera dicho el dueño.
 */
export async function completarPerfil(
  r: Revision,
  l: { sitio?: LecturaPaginaAmplia | null; ficha?: LecturaFichaAmplia | null; redes?: (LecturaPerfilAmplia | null)[] },
): Promise<void> {
  const p: PerfilNegocio = r.ctx.negocio.perfil;
  const parche: Partial<PerfilNegocio> = {};
  const origen = origenPerfil(r);
  // Solo perfiles suyos (los que se leyeron hoy de un activo suyo o siguen siéndolo); nunca una captura.
  const redes = (l.redes ?? []).filter((x): x is LecturaPerfilAmplia => !!x && x.comoSeLeyo !== 'captura' && activosDe(r, x.red as TipoActivo).some((a) => misma(a.url, x.url)));
  const sitio = l.sitio?.abre && activosDe(r, 'sitio').length ? l.sitio : null;
  const ficha = l.ficha && l.ficha.comoSeLeyo !== 'captura' && l.ficha.confirmadaPor?.length ? l.ficha : null;
  if (l.ficha && !ficha) r.nota('Perfil: no tomo datos de una ficha de Google que no está confirmada como tuya.');
  const fb = redes.find((x) => x.red === 'facebook') ?? null;
  const primero = (opciones: [string | null | undefined, string][]): [string, string] | null => {
    const x = opciones.find(([v]) => !!v?.trim());
    return x ? [x[0]!.trim(), x[1]] : null;
  };

  if (!p.telefono) {
    const t = primero([[telefonoMx(ficha?.telefono), 'ficha'], [telefonoMx(sitio?.datosNegocio?.telefono), 'sitio'], [telefonoMx(sitio?.telefonos[0]), 'sitio'], [telefonoMx(fb?.telefono), 'facebook']]);
    if (t) {
      parche.telefono = formatoTelefono(t[0]);
      origen.telefono = t[1];
    }
  }
  if (!p.direccion) {
    const d = primero([[ficha?.direccion, 'ficha'], [sitio?.datosNegocio?.direccion, 'sitio'], [fb?.direccion, 'facebook']]);
    if (d) {
      parche.direccion = d[0];
      origen.direccion = d[1];
    }
  }
  if (!p.horario) {
    const h = primero([[ficha?.horario?.length ? ficha.horario.join('; ') : null, 'ficha'], [sitio?.datosNegocio?.horario.length ? sitio.datosNegocio.horario.join('; ') : null, 'sitio']]);
    if (h) {
      parche.horario = h[0];
      origen.horario = h[1];
    }
  }
  if (!p.correo) {
    const c = primero([[sitio?.correos[0], 'sitio'], [fb?.correo, 'facebook']]);
    if (c) {
      parche.correo = c[0];
      origen.correo = c[1];
    }
  }
  const fotos = redes.flatMap((x) => x.publicaciones.map((pub) => pub.imagenId)).filter((x): x is string => !!x);
  if (fotos.length) {
    const todas = [...new Set([...(p.fotos ?? []), ...fotos])].slice(0, 12);
    if (todas.length !== (p.fotos ?? []).length) parche.fotos = todas;
  }
  if (!p.logoActualId) {
    const logo = sitio?.logoId ?? redes.find((x) => x.red === 'instagram')?.fotoPerfilId ?? fb?.fotoPerfilId ?? null;
    if (logo) parche.logoActualId = logo;
  }
  if (!p.marca || p.marca.origen === 'neutra') {
    const m = marcaDetectada(r.ctx.negocio.nombre, sitio);
    if (m) parche.marca = m;
  }
  if (Object.keys(parche).length === 0) return;
  await r.guardarPerfil(parche);
  if ((['telefono', 'direccion', 'horario', 'correo'] as const).some((c) => c in parche)) await r.guardarLectura(ORIGEN, origen);
  r.nota(`Perfil completado con lo leído: ${Object.keys(parche).join(', ')}.`);
}

/** Para el modelo: una lectura de perfil sin ruido. */
export function perfilParaModelo(l: LecturaPerfilAmplia | null): unknown {
  if (!l) return null;
  return {
    red: l.red,
    url: l.url,
    usuario: l.usuario,
    nombre: l.nombre,
    descripcion: l.descripcion,
    seguidores: l.seguidores,
    totalPublicaciones: l.totalPublicaciones,
    enlaces: l.enlaces?.length ? l.enlaces : l.enlace ? [l.enlace] : [],
    categoria: l.categoria,
    esNegocio: l.esNegocio,
    destacadas: l.destacadas,
    telefono: l.telefono,
    correo: l.correo,
    direccion: l.direccion,
    ultimaPublicacion: l.ultimaPublicacion,
    publicacionesLeidas: l.publicacionesLeidas,
    comoSeLeyo: l.comoSeLeyo,
    publicaciones: l.publicaciones.slice(0, 12).map((p) => ({
      fecha: p.fecha?.slice(0, 10) ?? null,
      tipo: p.tipo,
      meGusta: p.meGusta,
      comentarios: p.comentarios,
      url: p.url,
      texto: p.texto ? (p.texto.length > 280 ? `${p.texto.slice(0, 279)}…` : p.texto) : null,
      imagenId: p.imagenId,
    })),
  };
}

/** Para el modelo: la página sin ruido. */
export function sitioParaModelo(l: LecturaPaginaAmplia | null): unknown {
  if (!l) return null;
  const { textoPrincipal, medicion, ...resto } = l;
  // Lo que el código no detectó no quiere decir que no exista (en Wix, por ejemplo, el logo no viene marcado).
  const noDetectado = '(no lo detectamos con código: puede que sí exista; no digas que no lo tiene)';
  return {
    ...resto,
    ...(l.abre
      ? {
          logoUrl: l.logoUrl ?? noDetectado,
          icono: l.icono ?? noDetectado,
          imagenPrincipal: l.imagenPrincipal ?? noDetectado,
          h1: l.h1.length ? l.h1 : noDetectado,
          descripcion: l.descripcion ?? '(la página no trae la descripción que muestra Google)',
        }
      : {}),
    textoPrincipal: textoPrincipal?.slice(0, 1200) ?? null,
    medicion,
  };
}

/** Para el modelo: la ficha sin ruido (reseñas recortadas). */
export function fichaParaModelo(f: LecturaFichaAmplia | null): unknown {
  if (!f) return null;
  return { ...f, resenas: f.resenas.slice(0, 20).map((x) => ({ ...x, texto: x.texto.length > 300 ? `${x.texto.slice(0, 299)}…` : x.texto })) };
}
