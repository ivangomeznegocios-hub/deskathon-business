/**
 * ¿La ficha de Google que llegó es de verdad de este negocio?
 *
 * Caso grave visto en producción (11 dic): para un dueño de Puebla sin nada en internet, la revisión tomó
 * como suya la ficha de OTRO negocio con un nombre parecido (en CDMX). Con esa ficha, el QR llevaba a
 * reseñar a otro lugar, la ficha decía "reclámala como tuya" y el texto para asistentes daba una dirección
 * que nadie dio. La causa se arregla en la revisión (carril C), pero estas constructoras se defienden solas.
 *
 * Solo cuenta como suya una ficha que:
 *  - mandó el dueño en una captura, o
 *  - coincide con un enlace de Maps confirmado (activo `google_maps`) o con uno que el dueño escribió, o
 *  - se leyó por un enlace (suyo, de su página o de su plática) y no por buscar su nombre, o
 *  - salió de buscar su nombre PERO coincide por teléfono (uno que dio el dueño o que está en su página o en
 *    sus redes confirmadas) o por página (su sitio web es la página o una red confirmada del dueño).
 * Un nombre parecido nunca basta. `perfil.telefono` no sirve para confirmar: pudo copiarse de esa misma ficha.
 *
 * `conFichaPropia` envuelve una constructora: si la ficha no es suya, la constructora trabaja sin ella (sin su
 * lugar, reseñas, dirección, teléfono ni horario, y sin los hallazgos que la citan) y la ficha queda aparte en
 * `lecturas.googleSinConfirmar`, solo para avisarle al dueño y pedirle su enlace.
 */
import type { Constructora, ContextoConstruccion, LecturaFichaGoogle, LecturaPagina, PerfilNegocio } from '../../tipos';

type FichaLeida = LecturaFichaGoogle & {
  /** Lo que se buscó, si la ficha se encontró buscando el nombre (no por un enlace). Lo pone el carril C. */
  busqueda?: string | null;
  cid?: string | null;
  /** Si el carril C lo guarda: con qué coincidió ("teléfono", "página", "enlace"…). "nombre" no cuenta. */
  confirmadaPor?: string[] | null;
};

export type ComoEsSuya = 'captura' | 'activo' | 'enlace' | 'telefono' | 'pagina' | 'revision';

export interface VeredictoFicha {
  /** La ficha, solo si es suya. */
  propia: LecturaFichaGoogle | null;
  por: ComoEsSuya | null;
  /** La ficha que llegó pero no se pudo confirmar como suya. */
  descartada: LecturaFichaGoogle | null;
}

/** Dónde queda la ficha sin confirmar: dentro de `lecturas`, que viaja con cada copia del contexto. */
export const CLAVE_FICHA_SIN_CONFIRMAR = 'googleSinConfirmar';

const REDES = ['instagram', 'facebook', 'tiktok', 'youtube', 'linkedin', 'x', 'pinterest'] as const;
const RE_TELEFONO = /(?:\+?52[\s.-]*)?(?:1[\s.-]*)?(?:\(\s?\d{2,3}\s?\)|\d{2,3})[\s.-]*\d{3,4}[\s.-]*\d{4}/g;
const RE_URL = /https?:\/\/[^\s<>"'`)\]]+/gi;
/** Enlaces de Google Maps, de su ficha o de "escribir reseña". */
const RE_MAPS = /(google\.[a-z.]+\/maps|maps\.google\.|maps\.app\.goo\.gl|goo\.gl\/maps|g\.page\/|search\.google\.com\/local\/writereview|g\.co\/kgs\/)/i;
/** Sitios que comparten muchos negocios: ahí no basta el dominio, debe coincidir el perfil. */
const HOST_COMPARTIDO = /(^|\.)(facebook|fb|instagram|tiktok|youtube|linkedin|twitter|x|pinterest|wa|linktr|instagr)\.(com|me|ee|am)$/;

function sinAcentos(t: string): string {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function diezDigitos(t: string | null | undefined): string | null {
  const d = (t ?? '').replace(/\D/g, '');
  return d.length >= 10 ? d.slice(-10) : null;
}

function telefonosEn(texto: string | null | undefined): string[] {
  if (!texto) return [];
  return (texto.match(RE_TELEFONO) ?? []).map(diezDigitos).filter((d): d is string => !!d);
}

function enlacesEn(texto: string | null | undefined): string[] {
  if (!texto) return [];
  return (texto.match(RE_URL) ?? []).map((u) => u.replace(/[.,;:!?)]+$/, ''));
}

/** Lo que escribió el propio dueño: su frase y sus mensajes con esta hormiguita (no lo que dijo la IA). */
function textosDelDueno(ctx: ContextoConstruccion): string[] {
  return [ctx.negocio.frase, ...(ctx.hilo ?? []).filter((m) => m.autor === 'dueno').map((m) => m.texto)].filter(
    (t): t is string => typeof t === 'string' && t.length > 0,
  );
}

/** Enlaces de Google Maps (de su ficha o de reseñas) que el dueño escribió él mismo. */
export function enlacesMapsDelDueno(ctx: ContextoConstruccion): string[] {
  return [...new Set(textosDelDueno(ctx).flatMap(enlacesEn).filter((u) => RE_MAPS.test(u)))];
}

/** true si el enlace abre directo el cuadro de escribir reseña. */
export function esEnlaceDeResena(url: string): boolean {
  return /search\.google\.com\/local\/writereview|g\.page\/r\/[^/?#\s]+\/review/i.test(url);
}

function conProtocolo(u: string): string {
  return /^https?:\/\//i.test(u) ? u : `https://${u}`;
}

function hostDe(u: string | null | undefined): string | null {
  if (!u) return null;
  try {
    return new URL(conProtocolo(u.trim())).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return null;
  }
}

function primerTramo(u: string | null | undefined): string | null {
  if (!u) return null;
  try {
    const t = new URL(conProtocolo(u.trim())).pathname.split('/').filter(Boolean)[0];
    return t ? t.toLowerCase().replace(/^@/, '') : null;
  } catch {
    return null;
  }
}

function urlComparable(u: string): string {
  return u
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/#.*$/, '')
    .replace(/\/+$/, '');
}

/** Identificadores de una ficha dentro de un enlace de Maps: place id, cid o el par 0x…:0x… (su cid en hexadecimal). */
function idsDeEnlace(url: string | null | undefined): string[] {
  if (!url) return [];
  let t = url;
  try {
    t = decodeURIComponent(url);
  } catch {
    /* se usa tal cual */
  }
  const ids: string[] = [];
  const place = /[?&](?:placeid|place_id|query_place_id)=([A-Za-z0-9_-]{10,})/i.exec(t) ?? /!1s(ChI[A-Za-z0-9_-]{10,})/.exec(t);
  if (place) ids.push(place[1]);
  const cid = /[?&](?:cid|ludocid)=(\d{4,})/i.exec(t);
  if (cid) ids.push(cid[1]);
  const par = /0x[0-9a-f]+:(0x[0-9a-f]+)/i.exec(t);
  if (par) {
    try {
      ids.push(BigInt(par[1]).toString());
    } catch {
      /* sin cid */
    }
  }
  return ids.map((x) => x.toLowerCase());
}

/** ¿Este enlace es de esta misma ficha? (mismo enlace, mismo place id o mismo cid). */
export function mismaFicha(url: string | null | undefined, f: Pick<FichaLeida, 'url' | 'placeId'> & { cid?: string | null }): boolean {
  if (!url || !f) return false;
  if (f.url && urlComparable(url) === urlComparable(f.url)) return true;
  const enUrl = new Set(idsDeEnlace(url));
  if (enUrl.size === 0) return false;
  const deFicha = [f.placeId, f.cid, ...idsDeEnlace(f.url)].filter((x): x is string => typeof x === 'string' && x.length > 0).map((x) => x.toLowerCase());
  return deFicha.some((x) => enUrl.has(x));
}

/** Teléfonos que sí son del dueño: su WhatsApp, los que escribió él, y los de su página y sus redes confirmadas. */
function telefonosDelDueno(ctx: ContextoConstruccion): Set<string> {
  const salida = new Set<string>();
  const sumar = (...lista: (string | null | undefined)[]) => {
    for (const t of lista) {
      const d = diezDigitos(t);
      if (d) salida.add(d);
    }
  };
  sumar(ctx.negocio.whatsapp);
  for (const t of textosDelDueno(ctx)) for (const d of telefonosEn(t)) salida.add(d);
  const sitio = ctx.lecturas.sitio as (LecturaPagina & { datosNegocio?: { telefono?: string | null } | null }) | undefined;
  if (sitio && typeof sitio === 'object') sumar(...(Array.isArray(sitio.telefonos) ? sitio.telefonos : []), sitio.whatsapp, sitio.datosNegocio?.telefono);
  for (const red of REDES) {
    const p = ctx.lecturas[red] as { telefono?: string | null; descripcion?: string | null } | undefined;
    if (!p || typeof p !== 'object') continue;
    sumar(p.telefono);
    for (const d of telefonosEn(p.descripcion)) salida.add(d);
  }
  return salida;
}

/** ¿El sitio web de la ficha es la página del dueño, una red suya confirmada o su página hecha aquí? */
function paginaCoincide(ctx: ContextoConstruccion, f: FichaLeida): boolean {
  const h = hostDe(f.sitioWeb);
  if (!h || !f.sitioWeb) return false;
  const propias = [
    ...ctx.activos.filter((a) => a.tipo !== 'google_maps' && (a.confirmado ?? 'si') === 'si').map((a) => a.url),
    ctx.lecturas.sitio?.url ?? null,
    ...textosDelDueno(ctx)
      .flatMap(enlacesEn)
      .filter((u) => !RE_MAPS.test(u)),
  ];
  const coincide = propias.some((u) => {
    if (!u || hostDe(u) !== h) return false;
    if (!HOST_COMPARTIDO.test(h)) return true;
    const a = primerTramo(u);
    return !!a && a === primerTramo(f.sitioWeb);
  });
  if (coincide) return true;
  // Su página publicada aquí: el dominio lo comparten todos los negocios, así que debe ser la misma dirección.
  const sitioFicha = urlComparable(f.sitioWeb);
  return (ctx.otros ?? []).some((o) => {
    if (!o.publicadoUrl) return false;
    const propia = /^https?:\/\//i.test(o.publicadoUrl) ? o.publicadoUrl : ctx.urlPublica(o.publicadoUrl);
    return urlComparable(propia) === sitioFicha;
  });
}

/** Revisa si la ficha leída (`ctx.lecturas.google`) es del dueño. */
export function revisarFicha(ctx: ContextoConstruccion): VeredictoFicha {
  const f = ctx.lecturas.google as FichaLeida | undefined;
  if (!f || typeof f !== 'object') return { propia: null, por: null, descartada: null };
  const suya = (por: ComoEsSuya): VeredictoFicha => ({ propia: f, por, descartada: null });
  if (f.comoSeLeyo === 'captura') return suya('captura');
  if (ctx.activos.some((a) => a.tipo === 'google_maps' && (a.confirmado ?? 'si') === 'si' && mismaFicha(a.url, f))) return suya('activo');
  if (enlacesMapsDelDueno(ctx).some((u) => mismaFicha(u, f))) return suya('enlace');
  const porBusqueda = typeof f.busqueda === 'string' && f.busqueda.trim().length > 0;
  // Leída por un enlace (el suyo, el de su página o el que escribió en su plática), no por buscar su nombre.
  if (!porBusqueda) return suya('enlace');
  const confirmada = (Array.isArray(f.confirmadaPor) ? f.confirmadaPor : []).map((x) => sinAcentos(String(x)));
  if (confirmada.some((x) => /telefono|pagina|enlace|activo|captura|dueno/.test(x))) return suya('revision');
  const tel = diezDigitos(f.telefono);
  if (tel && telefonosDelDueno(ctx).has(tel)) return suya('telefono');
  if (paginaCoincide(ctx, f)) return suya('pagina');
  return { propia: null, por: null, descartada: f };
}

function comparable(t: string | null | undefined): string {
  return sinAcentos(t ?? '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function mismoTexto(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = comparable(a);
  const y = comparable(b);
  if (!x || !y) return false;
  return x === y || (x.length >= 12 && y.includes(x)) || (y.length >= 12 && x.includes(y));
}

/**
 * Copia del contexto sin la ficha que no es suya: sin `lecturas.google`, sin la dirección, el teléfono y el
 * horario que se copiaron de ella al perfil, y sin los hallazgos que la citan. Si la ficha es suya (o no hay),
 * devuelve el mismo contexto.
 */
export function contextoConFichaPropia(ctx: ContextoConstruccion): ContextoConstruccion {
  const { descartada } = revisarFicha(ctx);
  if (!descartada) return ctx;
  const perfil: PerfilNegocio = { ...ctx.negocio.perfil };
  const quitado: string[] = [];
  if (perfil.direccion && mismoTexto(perfil.direccion, descartada.direccion)) {
    delete perfil.direccion;
    quitado.push('dirección');
  }
  const tel = diezDigitos(perfil.telefono);
  if (tel && tel === diezDigitos(descartada.telefono)) {
    delete perfil.telefono;
    quitado.push('teléfono');
  }
  const horarios = Array.isArray(descartada.horario) ? descartada.horario : [];
  if (perfil.horario && horarios.length > 0 && [horarios.join('; '), horarios.join(' · '), horarios.join(', ')].some((h) => mismoTexto(perfil.horario, h))) {
    delete perfil.horario;
    quitado.push('horario');
  }
  const { google: _ajena, ...resto } = ctx.lecturas;
  const lecturas = { ...resto, [CLAVE_FICHA_SIN_CONFIRMAR]: descartada } as ContextoConstruccion['lecturas'];
  const hallazgos = (ctx.hallazgos ?? []).filter((h) => !(h.evidencias ?? []).some((e) => mismaFicha(e.url, descartada)));
  try {
    ctx.bitacora('La ficha de Google que llegó no se pudo confirmar como suya: no se usa.', {
      ficha: descartada.nombre,
      quitadoDelPerfil: quitado,
      hallazgosQueLaCitaban: (ctx.hallazgos ?? []).length - hallazgos.length,
    });
  } catch {
    /* la bitácora nunca detiene la construcción */
  }
  return { ...ctx, negocio: { ...ctx.negocio, perfil }, lecturas, hallazgos };
}

/** Envuelve una constructora para que solo vea la ficha de Google si es del dueño. */
export function conFichaPropia(fn: Constructora): Constructora {
  return async (ctx) => fn(contextoConFichaPropia(ctx));
}

/**
 * true si la revisión ya le pidió al dueño algo de su ficha (el enlace o una captura). Entonces las constructoras no
 * vuelven a preguntar lo mismo con otras palabras en la plática de Visibilidad (H-46): esperan su respuesta.
 */
export function yaSePidioLaFicha(ctx: ContextoConstruccion): boolean {
  return ctx.camaras.some((c) => (c.clave === 'visibilidad.ficha' || c.clave === 'visibilidad.resenas') && Boolean(c.necesita));
}

/** La ficha parecida que llegó y no se pudo confirmar (solo para avisarle al dueño). */
export function fichaSinConfirmar(ctx: ContextoConstruccion): LecturaFichaGoogle | null {
  const f = (ctx.lecturas as Record<string, unknown>)[CLAVE_FICHA_SIN_CONFIRMAR];
  return f && typeof f === 'object' ? (f as LecturaFichaGoogle) : null;
}

/** "Ciudad de México" de "C. 77 #34, Col. Puebla, Venustiano Carranza, 15020 Ciudad de México, CDMX". */
function zonaDe(direccion: string | null | undefined): string | null {
  if (!direccion) return null;
  const partes = direccion
    .split(',')
    .map((x) => x.replace(/\b(C\.?\s?P\.?\s*)?\d{5}\b/gi, '').replace(/\s+/g, ' ').trim())
    .filter((x) => x && !/^(m[eé]xico|mexico|mx|m[eé]x\.?)$/i.test(x) && !/\d/.test(x));
  if (partes.length === 0) return null;
  const ultima = partes[partes.length - 1];
  const esAbreviatura = ultima.length <= 5 || /\.$/.test(ultima);
  const zona = esAbreviatura && partes.length >= 2 ? partes[partes.length - 2] : ultima;
  return zona.length >= 3 && zona.length <= 40 ? zona : null;
}

/** «dulce lupita», en Ciudad de México — para hablar de la ficha parecida sin darla por suya. */
export function describirFichaParecida(f: LecturaFichaGoogle): string {
  const nombre = (f.nombre ?? '').trim();
  const zona = zonaDe(f.direccion);
  if (nombre && zona) return `«${nombre}», en ${zona}`;
  if (nombre) return `«${nombre}»`;
  return zona ? `una en ${zona}` : 'una con un nombre parecido';
}
