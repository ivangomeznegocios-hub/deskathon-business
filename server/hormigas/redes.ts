/**
 * HORMIGUITA DE REDES · qué redes le convienen, qué publica (y si invita a comprar), cada cuánto publica,
 * perfiles completos, mismo usuario en todas e historias y video corto.
 * Lee Instagram, Facebook y TikTok confirmados (Apify) y, si no se pueden leer, pide capturas. Carril C.
 */
import type { Activo, TipoActivo } from '../../shared/contrato';
import type { FilaNegocio, Revisora } from '../tipos';
import { usuarioDeUrl, type LecturaPerfilAmplia, type PublicacionLeida } from '../herramientas/apify';
import { clasificarRed, type LecturaPaginaAmplia } from '../herramientas/pagina';
import { conTope } from '../herramientas/red';
import { diasDesde, fechaLarga, haceCuanto, miles, sinAcentos, usuarioComparable } from '../herramientas/texto';
import { revisarUsuario, usuarioValido, type EstadoUsuario, type RedConUsuario } from '../herramientas/usuario';
import { capturasParaModelo, leerCapturas, perfilDeCaptura, type CapturaLeida } from './capturas';
import { correrRevisora, ev, nombreReal, parteImagen, seguro, type DefinicionRevisora, type Dictamen, type Revision } from './comun';
import { activosDe, asegurarRed, asegurarSitio, completarPerfil, esDePagina, perfilParaModelo } from './lecturas';
import type { EvidenciaNueva } from '../tipos';

/* ═══════════════════════════ Redes que le convienen (plan §5) ═══════════════════════════ */

export type RedSocial = 'instagram' | 'facebook' | 'tiktok' | 'youtube' | 'linkedin' | 'x' | 'pinterest' | 'whatsapp';

export const NOMBRE_RED: Record<RedSocial, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  x: 'X',
  pinterest: 'Pinterest',
  whatsapp: 'WhatsApp',
};

const PORQUE: Record<RedSocial, string> = {
  instagram: 'ahí la gente mira y compara lo que se ve bonito: tus productos y tu trabajo',
  facebook: 'mucha gente en México todavía pregunta y recomienda por ahí, sobre todo en tu ciudad',
  tiktok: 'el video corto es lo que más gente nueva alcanza hoy, aunque todavía no te conozcan',
  whatsapp: 'es donde ya te escriben para pedir: con WhatsApp Business tienes catálogo y respuestas rápidas',
  youtube: 'tus videos de cómo trabajas o cómo se usa lo que vendes se siguen encontrando por meses',
  linkedin: 'ahí están las empresas y las personas que deciden las compras',
  pinterest: 'la gente busca ideas ahí antes de encargar algo hecho a su gusto',
  x: 'sirve para dar noticias al momento',
};

export interface Sugerencia {
  /** Qué tipo de negocio se reconoció (fila de la tabla del plan). */
  tipo: string;
  /** Cómo nombrarlo en una frase ("un negocio local que le vende a personas"); nunca afirma lo que el dueño no dijo. */
  uno: string;
  /** De la más importante a la menos (de 1 a 4). */
  redes: RedSocial[];
}

const ES_MEDIO = /noticia|periodic|revista|medio de comunicacion|podcast|radio|television|blog de/;
const ES_MAQUILA = /maquil|manufactur|fabrica|industrial|planta |troquel|inyeccion|metalmec|fundicion|empaque industrial/;
const ES_EMPRESAS = /consultor|despacho|contab|asesoria|agencia|software|logistica|capacitacion|reclutamiento|abogad|notari|b2b|outsourcing|ingenieria/;
const ES_A_PEDIDO = /a pedido|a la medida|personaliz|impresion 3d|\b3d\b|grabado|laser|bordad|sublimac|serigraf|artesan|manualidad|carpinter|joyeria artesanal|hecho a mano/;

/** Redes que le convienen según su giro, su tipo y a quién le vende (tabla del plan, §5). */
export function redesSugeridas(n: Pick<FilaNegocio, 'giro' | 'tipo' | 'cliente' | 'frase'> & { queVende?: string | null }): Sugerencia {
  const texto = sinAcentos(`${n.giro ?? ''} ${n.queVende ?? ''} ${n.frase ?? ''}`);
  if (ES_MEDIO.test(texto)) return { tipo: 'medio o noticias', uno: 'un medio de noticias', redes: ['facebook', 'x', 'youtube'] };
  if (ES_MAQUILA.test(texto)) return { tipo: 'maquila o manufactura', uno: 'un negocio de maquila o manufactura', redes: ['linkedin', 'facebook', 'whatsapp'] };
  if (n.cliente === 'empresas' || (n.cliente !== 'personas' && ES_EMPRESAS.test(texto))) return { tipo: 'servicio a empresas', uno: 'un negocio que le da servicio a empresas', redes: ['linkedin', 'youtube', 'whatsapp'] };
  const local = n.tipo === 'fisico' || n.tipo === 'mixto';
  if (!local && ES_A_PEDIDO.test(texto)) return { tipo: 'hecho a pedido', uno: 'un negocio que hace cosas a pedido', redes: ['instagram', 'tiktok', 'pinterest'] };
  if (n.tipo === 'en_linea') return { tipo: 'producto en línea', uno: 'un negocio que vende en línea', redes: ['instagram', 'tiktok', 'youtube', 'facebook'] };
  // Solo se afirma lo que el dueño dijo: dónde atiende (tipo) y a quién le vende (cliente).
  const aPersonas = n.cliente === 'personas' || n.cliente === 'ambos';
  const uno = local ? (aPersonas ? 'un negocio local que le vende a personas' : 'un negocio local como el tuyo') : aPersonas ? 'un negocio que le vende a personas' : 'un negocio como el tuyo';
  return { tipo: local ? 'negocio local' : 'negocio (sin saber todavía dónde atiende)', uno, redes: ['instagram', 'facebook', 'tiktok', 'whatsapp'] };
}

const ALIAS: [RegExp, RedSocial][] = [
  [/insta/, 'instagram'],
  [/face|fb/, 'facebook'],
  [/tik ?tok/, 'tiktok'],
  [/you ?tube/, 'youtube'],
  [/linked/, 'linkedin'],
  [/twitter|^x$|\bx\b/, 'x'],
  [/pinterest/, 'pinterest'],
  [/whats|wa\b/, 'whatsapp'],
];

/** "Insta", "face", "WhatsApp" → clave de red. */
export function redDeTexto(t: string): RedSocial | null {
  const s = sinAcentos(t).trim();
  for (const [re, red] of ALIAS) if (re.test(s)) return red;
  return null;
}

/* ═══════════════════════════ Datos de la corrida ═══════════════════════════ */

const TIPOS_RED: TipoActivo[] = ['instagram', 'facebook', 'tiktok', 'youtube', 'linkedin', 'x', 'pinterest', 'whatsapp'];

interface DatosRedes {
  sitio: LecturaPaginaAmplia | null;
  /** Perfiles leídos (por lector o por captura). */
  perfiles: LecturaPerfilAmplia[];
  /** Captura de la que salió cada perfil leído por captura. */
  capturaDe: Map<LecturaPerfilAmplia, string>;
  /** Perfiles confirmados que no se pudieron leer. */
  sinLeer: { red: RedSocial; url: string; motivo: string | null }[];
  /** Todas las redes confirmadas (también las que no se leen con código). */
  confirmadas: Activo[];
  capturas: CapturaLeida[];
  sugerencia: Sugerencia;
  /** Usuario principal libre u ocupado en las redes que le faltan. */
  disponibilidad: EstadoUsuario[];
}

const datos = new WeakMap<Revision, DatosRedes>();

const FRASES: Record<string, string> = {
  'redes.cuales': 'Viendo dónde te conviene estar…',
  'redes.contenido': 'Mirando tus publicaciones…',
  'redes.frecuencia': 'Contando tus publicaciones…',
  'redes.perfiles': 'Revisando tus perfiles…',
  'redes.usuario': 'Comparando tus usuarios…',
  'redes.historias': 'Buscando tus videos…',
};

function nombreRed(red: string): string {
  return NOMBRE_RED[red as RedSocial] ?? red;
}

async function leer(r: Revision): Promise<void> {
  const n = r.ctx.negocio;
  const d: DatosRedes = {
    sitio: null,
    perfiles: [],
    capturaDe: new Map(),
    sinLeer: [],
    confirmadas: activosDe(r, TIPOS_RED),
    capturas: [],
    sugerencia: redesSugeridas({ ...n, queVende: n.perfil.queVende ?? null }),
    disponibilidad: [],
  };
  datos.set(r, d);
  // Los perfiles sin confirmar esperan a la página: si ella los enlaza, se leen como suyos.
  const pagina = seguro(r, 'Página', () => asegurarSitio(r, { velocidad: false }), { activo: null, lectura: null });
  const [capturas, sitio, ig, fb, tt] = await Promise.all([
    seguro(r, 'Capturas', () => leerCapturas(r), [] as CapturaLeida[]),
    pagina,
    seguro(r, 'Instagram', () => asegurarRed(r, 'instagram', { sitio: pagina }), null),
    seguro(r, 'Facebook', () => asegurarRed(r, 'facebook', { sitio: pagina }), null),
    seguro(r, 'TikTok', () => asegurarRed(r, 'tiktok', { sitio: pagina }), null),
  ]);
  d.capturas = capturas;
  d.sitio = sitio.lectura;
  d.confirmadas = activosDe(r, TIPOS_RED);
  for (const x of [ig, fb, tt]) {
    if (!x?.activo) continue;
    if (x.lectura) {
      d.perfiles.push(x.lectura);
      continue;
    }
    const c = capturas.find((cap) => perfilDeCaptura(cap, x.activo!.url)?.red === x.red);
    const cap = c ? perfilDeCaptura(c, x.activo.url) : null;
    if (c && cap) {
      d.perfiles.push(cap);
      d.capturaDe.set(cap, c.archivo.id);
      if (!r.ctx.lecturas[x.red]) await r.guardarLectura(x.red, cap);
    } else d.sinLeer.push({ red: x.red, url: x.activo.url, motivo: x.motivo });
  }
  // Redes confirmadas que no se leen con código: se pide captura si hace falta.
  for (const a of d.confirmadas) {
    if (['youtube', 'linkedin', 'x', 'pinterest'].includes(a.tipo) && !d.sinLeer.some((x) => x.red === a.tipo)) d.sinLeer.push({ red: a.tipo as RedSocial, url: a.url, motivo: 'Esta red no la leo por mi cuenta.' });
  }
  for (const p of d.perfiles) {
    r.nota(
      `${nombreRed(p.red)}${p.comoSeLeyo === 'captura' ? ' (por tu captura)' : ''}: ${p.seguidores != null ? `${miles(p.seguidores)} seguidores` : 'seguidores sin dato'}, ${p.publicaciones.length} publicaciones recientes leídas, última ${p.ultimaPublicacion ? fechaLarga(p.ultimaPublicacion) : 'sin fecha'}.`,
    );
  }
  if (r.tiene('redes.usuario')) d.disponibilidad = await seguro(r, 'Usuarios', () => revisarDisponibilidad(r, d), []);
  await completarPerfil(r, { sitio: d.sitio, redes: d.perfiles });
}

/* ═══════════════════════════ Utilidades ═══════════════════════════ */

/** Evidencia de un perfil: el enlace leído o la captura del dueño. */
function evPerfil(d: DatosRedes, p: LecturaPerfilAmplia, cita: string): EvidenciaNueva {
  const archivo = d.capturaDe.get(p);
  return archivo ? ev.captura(`Tu captura de ${nombreRed(p.red)}`, archivo, cita) : ev.enlace(nombreRed(p.red), p.url, cita);
}

/**
 * Evidencia de una publicación suya: el enlace para "ver la fuente" y, si ya bajamos su imagen, la miniatura
 * guardada con nosotros (punto 15: que el dueño vea de qué publicación se habla sin salir de la ficha).
 */
function evPublicacion(red: string, x: PublicacionLeida, cita: string): EvidenciaNueva {
  const e = ev.enlace(nombreRed(red), x.url as string, cita);
  return x.imagenId ? { ...e, archivoId: x.imagenId } : e;
}

/**
 * ¿Se pudieron ver sus publicaciones? Las lecturas con la forma básica del contrato no traen
 * `publicacionesLeidas`: ahí cuenta si trae publicaciones.
 */
export function publicacionesVisibles(p: LecturaPerfilAmplia): boolean {
  if (p.comoSeLeyo === 'captura') return false;
  return typeof p.publicacionesLeidas === 'boolean' ? p.publicacionesLeidas : p.publicaciones.length > 0;
}

/** Publicaciones con fecha, sin las fijadas, de la más nueva a la más vieja. */
function conFecha(p: LecturaPerfilAmplia): PublicacionLeida[] {
  return p.publicaciones.filter((x) => x.fecha && !x.fijada);
}

const INVITA = new RegExp(
  [
    'p[ií]de(lo|la|los|las)?\\b', 'pedidos?\\b', 'ordena', 'encarga', 'cotiza', 'aparta', 'reserva', 'agenda', '\\bcitas?\\b', 'escr[ií]be(nos|me)?', 'm[aá]nda(nos|me)',
    'mensaje', 'inbox', '\\bdm\\b', '\\bmd\\b', 'whats', 'wa\\.me', 'll[aá]ma(nos)?', 'tel[eé]fono', 'vis[ií]ta(nos)?', 'ven a ', 'te esperamos', '(link|liga|enlace) en (la |mi )?bio',
    'c[oó]mpra', 'disponibles?\\b', 'env[ií]os?\\b', 'a domicilio', 'precio', '\\$\\s?\\d', 'informes', 'm[aá]s info', 'cont[aá]ctanos', 'sucursal', 'horario',
  ].join('|'),
  'i',
);

export function invitaAComprar(texto: string | null | undefined): boolean {
  return !!texto && INVITA.test(texto);
}

function recorte(t: string | null | undefined, n = 140): string {
  const s = (t ?? '').replace(/\s+/g, ' ').trim();
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

function lista(xs: string[]): string {
  if (xs.length <= 1) return xs.join('');
  return `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`;
}

interface RedQueTiene {
  red: RedSocial;
  url: string | null;
  como: 'confirmada' | 'dueno' | 'pagina';
}

/** Redes que tiene: confirmadas + las que enlaza su propia página + las que dijo el dueño + su WhatsApp. */
function redesQueTiene(r: Revision, d: DatosRedes): RedQueTiene[] {
  const res = new Map<RedSocial, RedQueTiene>();
  for (const a of d.confirmadas) {
    const red = a.tipo as RedSocial;
    if (!res.has(red)) res.set(red, { red, url: a.url, como: esDePagina(a) ? 'pagina' : 'confirmada' });
  }
  // Su página (confirmada como suya) enlaza a sus redes: cuentan para saber dónde está.
  if (d.sitio?.abre) {
    for (const u of d.sitio.redes) {
      const c = clasificarRed(u);
      const red = c?.red as RedSocial | undefined;
      if (red && red in NOMBRE_RED && !res.has(red)) res.set(red, { red, url: c!.url, como: 'pagina' });
    }
    if (d.sitio.whatsapp && !res.has('whatsapp')) res.set('whatsapp', { red: 'whatsapp', url: d.sitio.whatsapp, como: 'pagina' });
  }
  if (r.ctx.negocio.whatsapp && !res.has('whatsapp')) res.set('whatsapp', { red: 'whatsapp', url: null, como: 'dueno' });
  for (const t of r.ctx.negocio.perfil.redesQueUsa ?? []) {
    const red = redDeTexto(t);
    if (red && !res.has(red)) res.set(red, { red, url: null, como: 'dueno' });
  }
  return [...res.values()];
}

/* ═══════════════════════════ Dictámenes ═══════════════════════════ */

function dictamenCuales(r: Revision, d: DatosRedes): Dictamen {
  const tiene = redesQueTiene(r, d);
  const conjunto = new Set(tiene.map((t) => t.red));
  const sug = d.sugerencia.redes;
  const faltan = sug.filter((x) => !conjunto.has(x));
  const enLasQueSirven = sug.filter((x) => conjunto.has(x));
  const evidencias: EvidenciaNueva[] = [];
  for (const t of tiene.filter((x) => x.como === 'confirmada' && x.url).slice(0, 3)) {
    evidencias.push(r.citable(t.url) ? ev.enlace(nombreRed(t.red), t.url as string, `Tu perfil de ${nombreRed(t.red)}, confirmado como tuyo.`) : ev.dueno(`Nos pasaste el enlace de tu ${nombreRed(t.red)}: ${t.url}`));
  }
  const enPagina = tiene.filter((x) => x.como === 'pagina');
  const s = d.sitio;
  if (enPagina.length && s?.abre) evidencias.push(ev.enlace('Tu página', s.urlFinal ?? s.url, `Tu página enlaza a tu ${lista(enPagina.map((x) => `${nombreRed(x.red)} (${x.url})`))}.`));
  const dichas = tiene.filter((x) => x.como === 'dueno').map((x) => nombreRed(x.red));
  if (dichas.length) evidencias.push(ev.dueno(`Nos dijiste que usas ${lista(dichas)}.`));
  evidencias.push(
    ev.medicion(
      'Revisión de tus redes',
      `Revisamos tus enlaces${d.sitio?.abre ? ' y tu página' : ''} el ${r.fecha}: ${tiene.length ? `estás en ${lista(tiene.map((x) => nombreRed(x.red)))}` : 'no encontramos perfiles tuyos'}. Para ${d.sugerencia.uno} convienen ${lista(sug.map(nombreRed))}.`,
    ),
  );
  const detalle = sug.map((x) => `${conjunto.has(x) ? '✓' : '·'} ${nombreRed(x)}: ${PORQUE[x]}.`).join('\n');
  if (tiene.length === 0 && paginaSinAbrir(r, d)) return grisPorPagina('redes.cuales');
  if (enLasQueSirven.length === 0) {
    return {
      camara: 'redes.cuales',
      semaforo: 'rojo',
      resumen: tiene.length
        ? `Estás en ${lista(tiene.map((x) => nombreRed(x.red)))}, pero a ${d.sugerencia.uno} le conviene más ${lista(sug.slice(0, 3).map(nombreRed))}.`
        : `Todavía no encontramos tus redes. A ${d.sugerencia.uno} le conviene empezar por ${lista(sug.slice(0, 2).map(nombreRed))}.`,
      detalle,
      evidencias,
      firmeza: 'sugerido',
    };
  }
  const clave = sug.slice(0, 2);
  const verde = clave.every((x) => conjunto.has(x)) && faltan.length <= 1;
  if (verde) {
    return {
      camara: 'redes.cuales',
      semaforo: 'verde',
      resumen: `Estás en las redes que más le sirven a tu negocio: ${lista(enLasQueSirven.map(nombreRed))}.${faltan.length ? ` Más adelante puedes sumar ${nombreRed(faltan[0])}.` : ''}`,
      detalle,
      evidencias,
      firmeza: 'sugerido',
    };
  }
  return {
    camara: 'redes.cuales',
    semaforo: 'amarillo',
    resumen: `Ya estás en ${lista(enLasQueSirven.map(nombreRed))}; te falta ${lista(faltan.slice(0, 2).map(nombreRed))}, que a ${d.sugerencia.uno} le ayuda mucho.`,
    detalle,
    evidencias,
    firmeza: 'sugerido',
  };
}

const PIDE_FECHA = (red: string) => `Mándame una captura de tu última publicación en ${red} donde se vea la fecha`;
const PIDE_PERFIL = (red: string) => `Mándame una captura de tu perfil de ${red}, donde se vean tu foto, tu descripción, tu enlace y tus últimas publicaciones`;
const PIDE_PUBLICACIONES = PIDE_PERFIL;

/** Perfil principal sin leer, para pedirle la captura de ese. */
function principalSinLeer(d: DatosRedes): string | null {
  const orden: RedSocial[] = ['instagram', 'facebook', 'tiktok', 'linkedin', 'youtube', 'pinterest', 'x'];
  const x = orden.map((red) => d.sinLeer.find((s) => s.red === red)).find(Boolean);
  return x ? nombreRed(x.red) : null;
}

/** ¿Tiene alguna red confirmada (sin contar WhatsApp)? */
function hayRedes(d: DatosRedes): boolean {
  return d.confirmadas.some((a) => a.tipo !== 'whatsapp') || d.perfiles.length > 0;
}

/** Red que el dueño dijo que usa pero de la que no tenemos enlace confirmado (sin contar WhatsApp). */
function dichaSinEnlace(r: Revision, d: DatosRedes): RedSocial | null {
  for (const t of r.ctx.negocio.perfil.redesQueUsa ?? []) {
    const red = redDeTexto(t);
    if (red && red !== 'whatsapp' && !d.confirmadas.some((a) => a.tipo === red)) return red;
  }
  return null;
}

/** ¿Tiene página confirmada que no se pudo abrir? Ahí podrían estar sus redes: no se afirma que no tiene. */
function paginaSinAbrir(r: Revision, d: DatosRedes | undefined): boolean {
  return activosDe(r, 'sitio').length > 0 && !d?.sitio?.abre;
}

function grisPorPagina(camara: string): Dictamen {
  return {
    camara,
    semaforo: 'gris',
    resumen: 'No pude abrir tu página para ver tus redes.',
    porque: 'No pude abrir tu página para ver tus redes, y no tengo enlaces confirmados de tus perfiles.',
    evidencias: [],
    firmeza: 'sugerido',
    necesita: { tipo: 'dato', texto: 'Pásame el enlace de tus redes (Instagram, Facebook o TikTok), o una captura de tu perfil' },
  };
}

/** Sin redes confirmadas: si el dueño dijo que sí usa alguna, se le pide el enlace (gris); si no, es rojo. */
function sinRedes(r: Revision, camara: string, resumen: string): Dictamen {
  const d = datos.get(r);
  const dicha = d ? dichaSinEnlace(r, d) : null;
  if (dicha) {
    return {
      camara,
      semaforo: 'gris',
      resumen: `Nos dijiste que usas ${nombreRed(dicha)}, pero todavía no tengo el enlace de tu perfil.`,
      porque: `Nos dijiste que usas ${nombreRed(dicha)}, pero todavía no tengo el enlace de tu perfil para revisarlo.`,
      evidencias: [],
      firmeza: 'sugerido',
      necesita: { tipo: 'dato', texto: `Pásame el enlace de tu perfil de ${nombreRed(dicha)} (o una captura de tu perfil)` },
    };
  }
  if (paginaSinAbrir(r, d)) return grisPorPagina(camara);
  const s = d?.sitio?.abre ? d.sitio : null;
  return {
    camara,
    semaforo: 'rojo',
    resumen,
    detalle: 'Si ya tienes perfiles, pásame el enlace y los reviso.',
    evidencias: [
      ...(s ? [ev.enlace('Tu página', s.urlFinal ?? s.url, 'Tu página no enlaza a ningún perfil de redes.')] : []),
      ev.medicion('Revisión de tus redes', `Revisamos tus enlaces confirmados${s ? ' y tu página' : ''} el ${r.fecha}: no encontramos perfiles de redes tuyos.`),
    ],
    firmeza: 'sugerido',
  };
}

export function dictamenFrecuencia(r: Revision, d: DatosRedes): Dictamen | null {
  const hoy = r.hoy;
  const leidos = d.perfiles.filter((p) => p.ultimaPublicacion || (publicacionesVisibles(p) && p.totalPublicaciones === 0) || (p.publicacionesLeidas === true && p.publicaciones.length === 0));
  if (leidos.length === 0) {
    const red = principalSinLeer(d);
    if (red) {
      return {
        camara: 'redes.frecuencia',
        semaforo: 'gris',
        resumen: `No pude ver las fechas de tus publicaciones en ${red}.`,
        porque: `No pude ver cuándo publicaste por última vez en ${red}.`,
        evidencias: [],
        firmeza: 'firme',
        necesita: { tipo: 'captura', texto: PIDE_FECHA(red) },
      };
    }
    if (!hayRedes(d)) {
      return sinRedes(r, 'redes.frecuencia', 'No encontramos perfiles tuyos en redes: hoy nadie ve ahí lo que haces.');
    }
    return null;
  }
  const filas = leidos.map((p) => {
    const posts = conFecha(p);
    const ultima = p.ultimaPublicacion;
    const dias = diasDesde(ultima, hoy);
    const ult30 = posts.filter((x) => (diasDesde(x.fecha, hoy) ?? 999) <= 30).length;
    const todasRecientes = posts.length > 0 && posts.every((x) => (diasDesde(x.fecha, hoy) ?? 999) <= 30);
    return { p, posts, ultima, dias, ult30, todasRecientes, vacio: !ultima && (p.totalPublicaciones === 0 || (p.publicacionesLeidas === true && p.publicaciones.length === 0)) };
  });
  const conDias = filas.filter((f) => f.dias != null).sort((a, b) => (a.dias as number) - (b.dias as number));
  const mejor = conDias[0] ?? null;
  const total30 = filas.reduce((s, f) => s + f.ult30, 0);
  const algunoTodas = filas.some((f) => f.todasRecientes);
  const abandonadas = filas.filter((f) => f !== mejor && ((f.dias ?? 0) > 60 || f.vacio));

  const evidencias: EvidenciaNueva[] = [];
  if (mejor) {
    const post = mejor.posts[0];
    const cita = `Tu publicación más reciente es del ${fechaLarga(mejor.ultima as string)}.`;
    evidencias.push(post?.url && !d.capturaDe.has(mejor.p) ? evPublicacion(mejor.p.red, post, cita) : evPerfil(d, mejor.p, cita));
  }
  const leidasTexto = filas
    .filter((f) => f.posts.length)
    .map((f) => `${f.posts.length} de ${nombreRed(f.p.red)}`)
    .join(', ');
  if (leidasTexto) {
    evidencias.push(
      ev.medicion('Lectura de tus perfiles', `Leímos tus publicaciones más recientes (${leidasTexto}) el ${r.fecha}: ${total30}${algunoTodas ? ' o más' : ''} en los últimos 30 días.`),
    );
  }
  for (const f of abandonadas.slice(0, 2)) {
    evidencias.push(evPerfil(d, f.p, f.vacio ? 'El perfil no tiene publicaciones.' : `Última publicación: ${fechaLarga(f.ultima as string)}.`));
  }
  if (!mejor) {
    return {
      camara: 'redes.frecuencia',
      semaforo: 'rojo',
      resumen: `Tu ${lista(filas.map((f) => nombreRed(f.p.red)))} todavía no tiene publicaciones: quien te encuentra ahí no ve nada.`,
      evidencias,
      firmeza: 'firme',
    };
  }
  const dias = mejor.dias as number;
  const red = nombreRed(mejor.p.red);
  const hace = dias === 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`;
  // Cada red abandonada con su tiempo real (H-33: no "más de dos meses" cuando son casi 4 años).
  const detalleAbandonadas = abandonadas.length
    ? ` ${abandonadas.map((f) => (f.vacio || f.dias == null ? `Tu ${nombreRed(f.p.red)} no tiene publicaciones.` : `En ${nombreRed(f.p.red)} tu última publicación fue ${haceCuanto(f.dias)}.`)).join(' ')}`
    : '';
  // Con una captura solo se sabe la fecha de la última publicación, no cuántas van en el mes.
  const soloCaptura = filas.every((f) => d.capturaDe.has(f.p));
  if (soloCaptura && dias <= 7) {
    return {
      camara: 'redes.frecuencia',
      semaforo: 'verde',
      resumen: `Tu última publicación en ${red} fue ${hace}: vas bien. Lo ideal es mantener al menos una por semana.`,
      evidencias,
      firmeza: 'firme',
    };
  }
  if (dias <= 7 && (total30 >= 4 || algunoTodas)) {
    return {
      camara: 'redes.frecuencia',
      semaforo: abandonadas.length ? 'amarillo' : 'verde',
      resumen: abandonadas.length
        ? `En ${red} publicas seguido (la última fue ${hace}), pero otras de tus redes se ven abandonadas.`
        : `Publicas seguido: tu última publicación en ${red} fue ${hace} y llevas ${total30}${algunoTodas ? ' o más' : ''} en el último mes.`,
      detalle: detalleAbandonadas || undefined,
      evidencias,
      firmeza: 'firme',
    };
  }
  if (dias <= 30) {
    return {
      camara: 'redes.frecuencia',
      semaforo: 'amarillo',
      resumen: soloCaptura
        ? `Tu última publicación en ${red} fue ${hace}. Lo ideal es publicar al menos una vez por semana.`
        : `Publicas, pero poco: tu última publicación en ${red} fue ${hace} y en el último mes llevas ${total30}. Lo ideal es al menos una por semana.`,
      detalle: detalleAbandonadas || undefined,
      evidencias,
      firmeza: 'firme',
    };
  }
  return {
    camara: 'redes.frecuencia',
    semaforo: 'rojo',
    resumen: `Tu última publicación fue ${haceCuanto(dias)} (en ${red}): quien te visita puede pensar que ya no atiendes.`,
    detalle: detalleAbandonadas || undefined,
    evidencias,
    firmeza: 'firme',
  };
}

export function dictamenContenido(r: Revision, d: DatosRedes): Dictamen | null {
  const leidos = d.perfiles.filter((p) => publicacionesVisibles(p));
  const posts = leidos.flatMap((p) => p.publicaciones.map((x) => ({ p, x })));
  if (posts.length === 0) {
    const oculto = d.perfiles.find((p) => !publicacionesVisibles(p) && p.totalPublicaciones !== 0);
    const red = principalSinLeer(d) ?? (oculto ? nombreRed(oculto.red) : null);
    if (red && !leidos.some((p) => p.totalPublicaciones === 0)) {
      return {
        camara: 'redes.contenido',
        semaforo: 'gris',
        resumen: `No pude ver tus publicaciones en ${red}.`,
        porque: `No pude ver tus publicaciones en ${red}.`,
        evidencias: [],
        firmeza: 'sugerido',
        necesita: { tipo: 'captura', texto: PIDE_PUBLICACIONES(red) },
      };
    }
    if (leidos.length && leidos.every((p) => p.totalPublicaciones === 0)) {
      return {
        camara: 'redes.contenido',
        semaforo: 'rojo',
        resumen: 'Todavía no tienes publicaciones: quien te encuentra no ve qué vendes ni cómo pedirte.',
        evidencias: leidos.slice(0, 2).map((p) => evPerfil(d, p, 'El perfil no tiene publicaciones.')),
        firmeza: 'sugerido',
      };
    }
    if (!hayRedes(d)) {
      return sinRedes(r, 'redes.contenido', 'No encontramos publicaciones tuyas en redes: publicar es la forma más barata de que te conozcan.');
    }
    return null;
  }
  const conTexto = posts.filter(({ x }) => (x.texto ?? '').trim().length >= 15);
  const invitan = conTexto.filter(({ x }) => invitaAComprar(x.texto));
  const pct = conTexto.length ? invitan.length / conTexto.length : 0;
  const sinTexto = posts.length - conTexto.length;
  const conTipo = posts.filter(({ x }) => x.tipo != null);
  const videos = conTipo.filter(({ x }) => x.tipo === 'video').length;
  const ejemploSi = invitan.find(({ x }) => x.url);
  const ejemploNo = conTexto.find(({ x }) => x.url && !invitaAComprar(x.texto)) ?? posts.find(({ x }) => x.url && !(x.texto ?? '').trim());
  const evidencias: EvidenciaNueva[] = [
    ev.medicion(
      'Lectura de tus publicaciones',
      `De tus ${posts.length} publicaciones más recientes (leídas el ${r.fecha}), ${invitan.length} invitan a pedir, escribir o visitar${sinTexto ? ` y ${sinTexto} no tienen texto` : ''}${conTipo.length ? `; ${videos} son video` : ''}.`,
    ),
  ];
  if (ejemploNo?.x.url) evidencias.push(evPublicacion(ejemploNo.p.red, ejemploNo.x, ejemploNo.x.texto?.trim() ? `Dice: "${recorte(ejemploNo.x.texto)}" (no dice cómo pedir).` : 'Publicación sin texto.'));
  if (ejemploSi?.x.url) evidencias.push(evPublicacion(ejemploSi.p.red, ejemploSi.x, `Dice: "${recorte(ejemploSi.x.texto)}".`));
  // Hasta 3 publicaciones suyas a la vista (con miniatura si la bajamos), de la más nueva a la más vieja.
  for (const { p, x } of posts) {
    if (evidencias.filter((e) => e.tipo === 'enlace').length >= 3) break;
    if (!x.url || !x.imagenId || x === ejemploNo?.x || x === ejemploSi?.x) continue;
    evidencias.push(evPublicacion(p.red, x, `${x.fecha ? `Publicación del ${fechaLarga(x.fecha)}` : 'Publicación'}${x.texto?.trim() ? `: "${recorte(x.texto, 80)}"` : '.'}`));
  }
  const semaforo = pct >= 0.5 && sinTexto <= posts.length * 0.3 ? 'verde' : 'amarillo';
  return {
    camara: 'redes.contenido',
    semaforo,
    resumen:
      semaforo === 'verde'
        ? `Tus publicaciones dicen qué vendes y cómo pedirte: ${invitan.length} de ${conTexto.length} invitan a escribirte o comprar.`
        : invitan.length === 0
          ? 'Publicas, pero tus publicaciones casi nunca dicen cómo pedirte o dónde escribirte: se pierden clientes que ya estaban interesados.'
          : `Solo ${invitan.length} de tus ${conTexto.length} publicaciones con texto invitan a pedir o escribirte; las demás no dicen cómo comprarte.`,
    evidencias,
    firmeza: 'sugerido',
  };
}

interface Faltante {
  p: LecturaPerfilAmplia;
  falta: string[];
  tiene: string[];
  grave: boolean;
}

function revisarPerfil(p: LecturaPerfilAmplia, enLocal: boolean): Faltante {
  const falta: string[] = [];
  const tiene: string[] = [];
  const desc = (p.descripcion ?? '').trim();
  if (desc.length >= 20) tiene.push(`descripción ("${recorte(desc, 90)}")`);
  else falta.push(desc ? 'una descripción más clara (hoy es muy corta)' : 'una descripción de qué vendes');
  const enlace = p.enlaces?.length ? p.enlaces[0] : p.enlace;
  if (enlace) tiene.push(`enlace (${recorte(enlace, 60)})`);
  else if (p.red !== 'tiktok' || (p.seguidores ?? 0) >= 1000) falta.push('un enlace para pedir (WhatsApp o tu página)');
  // Solo se marca si el lector dijo explícitamente que no hay foto (las lecturas básicas no traen el dato).
  if (p.comoSeLeyo !== 'captura' && p.fotoPerfilUrl === null && !p.fotoPerfilId) falta.push('foto de perfil (tu logo)');
  if (p.red === 'instagram' && p.esNegocio === false && !p.categoria) falta.push('cambiarla a cuenta de negocio (así se ven tu categoría y tus botones de contacto)');
  if (p.red === 'facebook') {
    if (p.telefono) tiene.push(`teléfono (${p.telefono})`);
    else if (p.telefono === null) falta.push('teléfono');
    if (enLocal) {
      if (p.direccion) tiene.push('dirección');
      else if (p.direccion === null) falta.push('dirección');
    }
  }
  const grave = p.privada === true || (falta.length >= 2 && !desc);
  if (p.privada === true) falta.unshift('hacerla pública (hoy es privada y quien no te sigue no ve nada)');
  return { p, falta, tiene, grave };
}

export function dictamenPerfiles(r: Revision, d: DatosRedes): Dictamen | null {
  const enLocal = r.ctx.negocio.tipo !== 'en_linea';
  if (d.perfiles.length === 0) {
    const red = principalSinLeer(d);
    if (red) {
      return { camara: 'redes.perfiles', semaforo: 'gris', resumen: `No pude ver tu perfil de ${red}.`, porque: `No pude ver tu perfil de ${red}.`, evidencias: [], firmeza: 'sugerido', necesita: { tipo: 'captura', texto: PIDE_PERFIL(red) } };
    }
    if (hayRedes(d)) return null;
    return sinRedes(r, 'redes.perfiles', 'No encontramos perfiles tuyos en redes: te dejamos listos la descripción, la foto y el enlace para cuando los abras.');
  }
  const revisados = d.perfiles.map((p) => revisarPerfil(p, enLocal));
  const evidencias = revisados
    .slice(0, 3)
    .map((f) => evPerfil(d, f.p, `${f.tiene.length ? `Tiene: ${f.tiene.join('; ')}.` : 'Sin descripción ni enlace.'}${f.falta.length ? ` Le falta: ${f.falta.join('; ')}.` : ''}`));
  const conFaltas = revisados.filter((f) => f.falta.length);
  if (conFaltas.length === 0) {
    return { camara: 'redes.perfiles', semaforo: 'verde', resumen: `Tus perfiles de ${lista(revisados.map((f) => nombreRed(f.p.red)))} están completos: dicen qué vendes y cómo pedirte.`, evidencias, firmeza: 'sugerido' };
  }
  const peor = conFaltas.find((f) => f.grave) ?? conFaltas[0];
  return {
    camara: 'redes.perfiles',
    semaforo: conFaltas.some((f) => f.grave) ? 'rojo' : 'amarillo',
    resumen: `A tu perfil de ${nombreRed(peor.p.red)} le falta ${peor.falta[0]}${peor.falta.length > 1 ? ` y ${peor.falta.length - 1} cosa${peor.falta.length > 2 ? 's' : ''} más` : ''}.`,
    detalle: conFaltas.map((f) => `${nombreRed(f.p.red)}: falta ${f.falta.join('; ')}.`).join('\n'),
    evidencias,
    firmeza: 'sugerido',
  };
}

/** Usuario de cada red confirmada o enlazada desde su página (leído o sacado del enlace). */
function usuarios(d: DatosRedes): { red: RedSocial; usuario: string; url: string; perfil: LecturaPerfilAmplia | null; desdePagina?: boolean }[] {
  const res: { red: RedSocial; usuario: string; url: string; perfil: LecturaPerfilAmplia | null; desdePagina?: boolean }[] = [];
  for (const a of d.confirmadas) {
    if (a.tipo === 'whatsapp') continue;
    const perfil = d.perfiles.find((p) => p.red === a.tipo) ?? null;
    const u = perfil?.usuario ?? usuarioDeUrl(a.tipo as 'instagram', a.url);
    // Facebook con número de perfil ("profile.php?id=…") no tiene usuario elegido.
    if (!u || (a.tipo === 'facebook' && /^\d{6,}$/.test(u))) continue;
    if (!res.some((x) => x.red === a.tipo)) res.push({ red: a.tipo as RedSocial, usuario: u, url: perfil && !d.capturaDe.has(perfil) ? perfil.url : a.url, perfil, desdePagina: esDePagina(a) });
  }
  if (d.sitio?.abre) {
    for (const enlace of d.sitio.redes) {
      const c = clasificarRed(enlace);
      if (!c || !['instagram', 'facebook', 'tiktok', 'youtube', 'x', 'pinterest'].includes(c.red) || res.some((x) => x.red === c.red)) continue;
      const u = usuarioDeUrl(c.red as 'instagram', c.url);
      if (u && !/^\d{6,}$/.test(u)) res.push({ red: c.red as RedSocial, usuario: u, url: c.url, perfil: null, desdePagina: true });
    }
  }
  return res;
}

/** Si le faltan redes sugeridas, ¿su usuario principal está libre ahí? (mejor esfuerzo, con tope). */
async function revisarDisponibilidad(r: Revision, d: DatosRedes): Promise<EstadoUsuario[]> {
  const us = usuarios(d);
  const principal = us.find((u) => u.red === 'instagram') ?? us[0];
  if (!principal) return [];
  const tiene = new Set(us.map((u) => u.red));
  const revisables: RedConUsuario[] = ['instagram', 'facebook', 'tiktok', 'youtube', 'x', 'pinterest'];
  const objetivo = d.sugerencia.redes.filter((x): x is RedConUsuario => (revisables as string[]).includes(x) && !tiene.has(x)).filter((x) => usuarioValido(x, principal.usuario));
  if (objetivo.length === 0) return [];
  const res = await conTope(
    Promise.all(objetivo.slice(0, 3).map((red) => revisarUsuario(red, principal.usuario))),
    Math.max(8_000, Math.min(35_000, r.ctx.quedaMs() - 150_000)),
    [] as EstadoUsuario[],
  );
  for (const e of res) r.nota(`Usuario @${e.usuario} en ${nombreRed(e.red)}: ${e.estado === 'ocupado' ? 'ya existe' : e.estado === 'parece_libre' ? 'parece libre' : 'no se pudo confirmar'} (${e.url}).`);
  return res;
}

export function dictamenUsuario(r: Revision, d: DatosRedes): Dictamen | null {
  const us = usuarios(d);
  if (us.length === 0) {
    if (hayRedes(d)) return null;
    return sinRedes(
      r,
      'redes.usuario',
      nombreReal(r)
        ? 'No encontramos perfiles tuyos: te proponemos un usuario que parezca libre para que lo uses igual en todas.'
        : 'No encontramos perfiles tuyos: cuando elijas el nombre de tu negocio, buscamos un usuario libre para usarlo igual en todas.',
    );
  }
  const evidencias: EvidenciaNueva[] = us
    .slice(0, 3)
    .map((u) =>
      u.perfil && d.capturaDe.has(u.perfil)
        ? evPerfil(d, u.perfil, `Usuario: @${u.usuario}.`)
        : r.citable(u.url)
          ? ev.enlace(nombreRed(u.red), u.url, `Usuario: @${u.usuario}.`)
          : u.desdePagina && d.sitio
            ? ev.enlace('Tu página', d.sitio.urlFinal ?? d.sitio.url, `Tu página enlaza a tu ${nombreRed(u.red)}: ${u.url} (usuario @${u.usuario}).`)
            : ev.dueno(`Nos pasaste el enlace de tu ${nombreRed(u.red)}: ${u.url} (usuario @${u.usuario}).`),
    );
  const libres = d.disponibilidad.filter((e) => e.estado === 'parece_libre');
  const ocupados = d.disponibilidad.filter((e) => e.estado === 'ocupado');
  for (const e of [...libres, ...ocupados].slice(0, 2)) {
    evidencias.push(ev.medicion(`Revisión de usuario en ${nombreRed(e.red)}`, `Revisamos ${e.url} el ${r.fecha}: ${e.estado === 'ocupado' ? 'ese usuario ya existe en esa red' : 'parece libre'}.`, e.url));
  }
  const nota = libres.length ? ` En ${lista(libres.map((e) => nombreRed(e.red)))} @${libres[0].usuario} parece libre: apártalo antes que otro.` : '';
  const alertas = ocupados.length
    ? [{ tipo: 'usuario_ocupado' as const, titulo: `@${ocupados[0].usuario} ya existe en ${lista(ocupados.map((e) => nombreRed(e.red)))}`, texto: `Si ese perfil no es tuyo, alguien más ya usa tu nombre de usuario en ${lista(ocupados.map((e) => nombreRed(e.red)))}. Si sí es tuyo, pásanos el enlace.` }]
    : undefined;
  const distintos = new Set(us.map((u) => usuarioComparable(u.usuario)));
  if (us.length === 1) {
    return {
      camara: 'redes.usuario',
      semaforo: 'verde',
      resumen: `Usas @${us[0].usuario} en ${nombreRed(us[0].red)}. Cuando abras otras redes, usa ese mismo.${nota}`,
      evidencias,
      firmeza: 'sugerido',
      alertas,
    };
  }
  if (distintos.size === 1) {
    return { camara: 'redes.usuario', semaforo: 'verde', resumen: `Usas el mismo usuario en ${lista(us.map((u) => nombreRed(u.red)))}: @${us[0].usuario}. Así es fácil encontrarte.${nota}`, evidencias, firmeza: 'sugerido', alertas };
  }
  // Mayúsculas y puntos no cuentan (@PasteleriaIdeal y @pasteleriaideal son el mismo): se agrupan por usuario.
  const grupos = new Map<string, { usuario: string; redes: string[] }>();
  for (const u of us) {
    const k = usuarioComparable(u.usuario);
    const g = grupos.get(k) ?? { usuario: u.usuario, redes: [] };
    g.redes.push(nombreRed(u.red));
    grupos.set(k, g);
  }
  const orden = [...grupos.values()].sort((a, b) => b.redes.length - a.redes.length);
  const enRedes = (g: { usuario: string; redes: string[] }) => `@${g.usuario} en ${lista(g.redes)}`;
  return {
    camara: 'redes.usuario',
    semaforo: 'amarillo',
    resumen:
      orden[0].redes.length > 1
        ? `Usas ${enRedes(orden[0])}, pero ${lista(orden.slice(1).map(enRedes))}. Con uno solo te encuentran más fácil.`
        : `Usas usuarios distintos: ${orden.map(enRedes).join(', ')}. Con uno solo te encuentran más fácil.`,
    detalle: ocupados.length ? `En ${lista(ocupados.map((e) => nombreRed(e.red)))} ya existe una cuenta @${ocupados[0].usuario}: si no es tuya, cuando abras la tuya usa una variante.` : undefined,
    evidencias,
    firmeza: 'sugerido',
    alertas,
  };
}

export function dictamenHistorias(r: Revision, d: DatosRedes): Dictamen | null {
  const leidos = d.perfiles.filter((p) => publicacionesVisibles(p));
  if (leidos.length === 0) {
    const red = principalSinLeer(d);
    if (red) return { camara: 'redes.historias', semaforo: 'gris', resumen: `No pude ver tus videos en ${red}.`, porque: `No pude ver tus videos ni tus historias destacadas en ${red}.`, evidencias: [], firmeza: 'sugerido', necesita: { tipo: 'captura', texto: PIDE_PERFIL(red) } };
    if (!hayRedes(d)) return sinRedes(r, 'redes.historias', 'No encontramos videos ni historias tuyas: es lo que más gente nueva ve hoy.');
    return null;
  }
  // Las lecturas básicas no dicen si una publicación es video: ahí no se puede juzgar con código.
  if (!leidos.some((p) => p.red === 'tiktok' || p.publicaciones.some((x) => x.tipo != null))) return null;
  const tiktok = leidos.find((p) => p.red === 'tiktok');
  const ig = leidos.find((p) => p.red === 'instagram');
  const videos = leidos.reduce((s, p) => s + p.publicaciones.filter((x) => x.tipo === 'video').length, 0);
  const total = leidos.reduce((s, p) => s + p.publicaciones.length, 0);
  const videosRecientes = leidos.reduce((s, p) => s + p.publicaciones.filter((x) => x.tipo === 'video' && (diasDesde(x.fecha, r.hoy) ?? 999) <= 30).length, 0);
  const destacadas = ig?.destacadas ?? null;
  const evidencias: EvidenciaNueva[] = [];
  const recientesDe = (p: LecturaPerfilAmplia) => p.publicaciones.filter((x) => x.tipo === 'video' && (diasDesde(x.fecha, r.hoy) ?? 999) <= 30).length;
  if (ig) evidencias.push(evPerfil(d, ig, `${destacadas != null ? `Historias destacadas: ${destacadas}. ` : ''}Videos entre tus ${ig.publicaciones.length} publicaciones más recientes: ${ig.publicaciones.filter((x) => x.tipo === 'video').length} (${recientesDe(ig)} del último mes).`));
  if (tiktok) evidencias.push(evPerfil(d, tiktok, `Videos leídos: ${tiktok.publicaciones.length}; el más reciente del ${tiktok.ultimaPublicacion ? fechaLarga(tiktok.ultimaPublicacion) : 'sin fecha'}.`));
  // La cuenta completa (todas las redes leídas), para que el número del resumen tenga de dónde salir.
  evidencias.push(ev.medicion('Lectura de tus perfiles', `Leímos ${total} publicaciones recientes el ${r.fecha}: ${videos} son video, ${videosRecientes} del último mes.`));
  const detalle = 'Las historias del día solo se ven entrando a tu cuenta; revisamos tus historias destacadas y tus videos.';
  const activoEnVideo = videosRecientes >= 2 || (!!tiktok && (diasDesde(tiktok.ultimaPublicacion, r.hoy) ?? 999) <= 14);
  if (activoEnVideo && ig && destacadas === 0) {
    return {
      camara: 'redes.historias',
      semaforo: 'amarillo',
      resumen: `Publicas video corto (${videosRecientes} en el último mes), pero no tienes historias destacadas: ahí la gente ve de un vistazo tus productos, precios y cómo pedir.`,
      detalle,
      evidencias,
      firmeza: 'sugerido',
    };
  }
  if (activoEnVideo) {
    return { camara: 'redes.historias', semaforo: 'verde', resumen: `Usas video corto: ${videosRecientes} videos en el último mes${destacadas ? ` y ${destacadas} historias destacadas` : ''}.`, detalle, evidencias, firmeza: 'sugerido' };
  }
  if (videos > 0 || (destacadas ?? 0) > 0) {
    return {
      camara: 'redes.historias',
      semaforo: 'amarillo',
      resumen: `Usas poco el video corto: ${videos} de tus ${total} publicaciones recientes son video${destacadas != null ? ` y tienes ${destacadas} historias destacadas` : ''}. Es lo que más gente nueva alcanza.`,
      detalle,
      evidencias,
      firmeza: 'sugerido',
    };
  }
  return {
    camara: 'redes.historias',
    semaforo: 'rojo',
    resumen: `No encontramos videos entre tus ${total} publicaciones recientes${destacadas === 0 ? ' ni historias destacadas' : ''}: te estás perdiendo lo que más se ve hoy.`,
    detalle,
    evidencias,
    firmeza: 'sugerido',
  };
}

async function dictaminar(r: Revision): Promise<(Dictamen | null)[]> {
  const d = datos.get(r);
  if (!d) return [];
  return [
    r.tiene('redes.cuales') ? dictamenCuales(r, d) : null,
    r.tiene('redes.frecuencia') ? dictamenFrecuencia(r, d) : null,
    r.tiene('redes.contenido') ? dictamenContenido(r, d) : null,
    r.tiene('redes.perfiles') ? dictamenPerfiles(r, d) : null,
    r.tiene('redes.usuario') ? dictamenUsuario(r, d) : null,
    r.tiene('redes.historias') ? dictamenHistorias(r, d) : null,
  ];
}

/* ═══════════════════════════ Agente ═══════════════════════════ */

const CRITERIOS = `- redes.cuales: compara dónde está con lo que le conviene a su tipo de negocio (tabla de abajo). Recomienda de 1 a 4 redes, nunca "todas". Verde si está en las que más le sirven; amarillo si le falta una importante; rojo si no está en ninguna de las que le sirven. Si por su giro conviene otra red distinta a la tabla, dilo con el porqué.
  Tabla: negocio local que le vende a personas → Instagram, Facebook, TikTok, WhatsApp Business · producto en línea → Instagram, TikTok, YouTube, Facebook · servicio a empresas → LinkedIn, YouTube, WhatsApp Business · maquila o manufactura → LinkedIn, Facebook, WhatsApp Business · hecho a pedido → Instagram, TikTok, Pinterest · medio o noticias → X, Facebook, YouTube.
- redes.contenido: mira las imágenes de sus publicaciones y sus textos. ¿Se ve bien (luz, enfoque, el producto al centro)? ¿Se entiende qué vende? ¿Dice cómo pedir (WhatsApp, mensaje, enlace, precio)? Verde si casi todas se ven bien e invitan a comprar; amarillo si se ven bien pero casi no invitan a pedir, o la calidad es dispareja; rojo si casi no hay publicaciones o no muestran lo que vende. Cita 1 o 2 publicaciones (su enlace) con lo que dicen.
- redes.frecuencia: ya está medida con las fechas reales; no la cambies.
- redes.perfiles: ¿cada perfil tiene descripción clara de qué vende y dónde, foto de perfil (de preferencia su logo), enlace para pedir (WhatsApp o página) y datos de contacto? Si la foto de perfil no es un logo ni se reconoce el negocio, dilo.
- redes.usuario: ¿usa el mismo usuario en todas? Si un usuario sugerido ya existe en otra red y no sabemos si es suyo, es alerta usuario_ocupado.
- redes.historias: las historias del día no se pueden ver sin entrar a su cuenta: dilo así. Juzga por historias destacadas, videos y reels recientes, y TikTok.`;

async function agente(r: Revision) {
  const d = datos.get(r);
  if (!d) return null;
  const fotos = d.perfiles
    .flatMap((p) => p.publicaciones.filter((x) => x.imagenId).slice(0, p.red === 'instagram' ? 5 : 2).map((x) => ({ id: x.imagenId as string, etiqueta: `Publicación de ${nombreRed(p.red)} del ${x.fecha ? fechaLarga(x.fecha) : 'sin fecha'}${x.url ? ` (${x.url})` : ''}` })))
    .slice(0, 8);
  const fotosPerfil = d.perfiles.filter((p) => p.fotoPerfilId).map((p) => ({ id: p.fotoPerfilId as string, etiqueta: `Foto de perfil de ${nombreRed(p.red)}` }));
  const imagenes = (await Promise.all([...fotosPerfil, ...fotos].slice(0, 10).map((i) => parteImagen(r, i.id, i.etiqueta)))).flat();
  const enlazadas = d.sitio?.abre ? d.sitio.redes : [];
  const material = [
    {
      tipo: 'texto' as const,
      texto: `Tipo de negocio que reconocimos: ${d.sugerencia.tipo}. Redes que le convienen (en orden): ${d.sugerencia.redes.map((x) => NOMBRE_RED[x]).join(', ')}.
Redes confirmadas como suyas: ${JSON.stringify(d.confirmadas.filter((a) => !esDePagina(a)).map((a) => ({ red: a.tipo, url: a.url })))}
Perfiles que enlaza su página y que tomamos como suyos: ${JSON.stringify(d.confirmadas.filter((a) => esDePagina(a)).map((a) => ({ red: a.tipo, url: a.url })))}
Redes que dijo el dueño que usa: ${JSON.stringify(r.ctx.negocio.perfil.redesQueUsa ?? [])} · Su WhatsApp: ${r.ctx.negocio.whatsapp ?? 'sin dato'}
Redes enlazadas desde su página (no confirmadas): ${JSON.stringify(enlazadas)}
Usuario en otras redes: ${JSON.stringify(d.disponibilidad)}`,
    },
    { tipo: 'texto' as const, texto: `Perfiles leídos:\n${JSON.stringify(d.perfiles.map(perfilParaModelo))}\nPerfiles confirmados que no se pudieron leer: ${JSON.stringify(d.sinLeer)}` },
    ...imagenes,
    ...(await capturasParaModelo(r, d.capturas)),
  ];
  return { criterios: CRITERIOS, material, maxPasos: 18 };
}

const DEFINICION: DefinicionRevisora = { hormiga: 'redes', frases: FRASES, leer, dictaminar, agente };

export const revisarRedes: Revisora = async (ctx) => {
  await correrRevisora(ctx, DEFINICION);
};

/** Solo para pruebas. */
export const _redes = { datos, usuarios };
