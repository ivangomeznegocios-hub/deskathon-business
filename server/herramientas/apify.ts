/**
 * LECTOR DE REDES Y GOOGLE MAPS con Apify (API REST, capa gratuita). Código, no IA.
 *
 * Actores (públicos y mantenidos; revisados el 11 dic 2026):
 *  - Instagram:   apify/instagram-profile-scraper   (perfil + ~12 publicaciones recientes)   US$0.0026 por perfil
 *  - Facebook:    apify/facebook-pages-scraper      (datos de la página)                      US$0.012 por página
 *                 apify/facebook-posts-scraper      (últimas publicaciones con fecha)          US$0.005 por publicación
 *  - TikTok:      clockworks/tiktok-profile-scraper (perfil + videos recientes)               US$0.003 por video
 *  - Google Maps: compass/crawler-google-places     (ficha + reseñas con respuesta del dueño)
 *  - Google:      apify/google-search-scraper       (búsqueda real en Google, primera página)
 *  - Anuncios:    apify/facebook-ads-scraper        (biblioteca pública de anuncios de Meta: solo el total activo) US$0.0058
 *
 * Reglas: solo lo público, sin iniciar sesión. Pocos resultados (cuesta créditos) y tiempo máximo (~60–80 s).
 * Sin APIFY_TOKEN, o si algo falla → null (la cámara va en gris pidiendo captura). Nunca lanza.
 * El token viaja en la cabecera Authorization: nunca en la dirección ni en la bitácora.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LecturaFichaGoogle, LecturaPerfil } from '../tipos';
import { decodificar, traer } from './red';
import { limpiar, parecido, telefonoMx } from './texto';

export type RedApify = 'instagram' | 'facebook' | 'tiktok';

export const ACTORES = {
  instagram: 'apify~instagram-profile-scraper',
  facebookPagina: 'apify~facebook-pages-scraper',
  facebookPublicaciones: 'apify~facebook-posts-scraper',
  tiktok: 'clockworks~tiktok-profile-scraper',
  googleMaps: 'compass~crawler-google-places',
  googleBusqueda: 'apify~google-search-scraper',
  anunciosMeta: 'apify~facebook-ads-scraper',
} as const;

/**
 * Actores que cobran por resultado: Apify pide un tope de cobro por corrida de al menos US$0.50 (es un techo; lo
 * que se cobra de verdad son centavos por los pocos resultados que pedimos).
 */
const TOPE_COBRO_USD: Record<string, number> = { [ACTORES.googleBusqueda]: 0.5, [ACTORES.anunciosMeta]: 0.5 };

/** Memoria por actor (MB): baja para que quepan varias corridas a la vez en la capa gratuita (8 GB). */
const MEMORIA: Record<string, number> = {
  [ACTORES.instagram]: 512,
  [ACTORES.facebookPagina]: 1024,
  [ACTORES.facebookPublicaciones]: 1024,
  [ACTORES.tiktok]: 1024,
  [ACTORES.googleMaps]: 2048,
  [ACTORES.googleBusqueda]: 1024,
  [ACTORES.anunciosMeta]: 1024,
};

export function hayApify(): boolean {
  return !!process.env.APIFY_TOKEN?.trim();
}

/* ───────────── Llamada a un actor ───────────── */

export type ResultadoActor<T> = { ok: true; items: T[]; ms: number } | { ok: false; motivo: string; ms: number };

const cache = new Map<string, { hasta: number; promesa: Promise<ResultadoActor<unknown>> }>();

/** Corre un actor y devuelve sus resultados. Con caché de 15 min y sin repetir corridas simultáneas iguales. */
export async function correrActor<T = Record<string, unknown>>(
  actor: string,
  entrada: Record<string, unknown>,
  /** `memoriaMb`: menos memoria para una lectura secundaria (deja lugar a las demás que corren al mismo tiempo). */
  o: { tiempoMs?: number; maxItems?: number; memoriaMb?: number } = {},
): Promise<ResultadoActor<T>> {
  const token = process.env.APIFY_TOKEN?.trim();
  if (!token) return { ok: false, motivo: 'Sin APIFY_TOKEN.', ms: 0 };
  const clave = `${actor}:${JSON.stringify(entrada)}:${o.maxItems ?? ''}`;
  const previo = cache.get(clave);
  if (previo && previo.hasta > Date.now()) return previo.promesa as Promise<ResultadoActor<T>>;
  const enDisco = leerGuardado<T>(clave);
  if (enDisco) return { ok: true, items: enDisco, ms: 0 };
  // Pruebas sin gasto: con DESKANT_APIFY_SOLO_GUARDADO=1 lo que no está guardado no se lee (queda en gris).
  if (process.env.DESKANT_APIFY_SOLO_GUARDADO === '1') return { ok: false, motivo: 'Sin lectura guardada para esta prueba.', ms: 0 };
  const promesa = (async (): Promise<ResultadoActor<T>> => {
    const inicio = Date.now();
    const total = Math.max(15_000, o.tiempoMs ?? 70_000);
    // La capa gratuita tiene un tope de memoria para corridas simultáneas: si está llena, se espera un poco y se reintenta.
    let cobro = TOPE_COBRO_USD[actor];
    for (let intento = 1; ; intento++) {
      const tiempoMs = total - (Date.now() - inicio);
      const res = await unaCorrida<T>(actor, entrada, token, tiempoMs, o.maxItems, cobro, o.memoriaMb);
      const quedan = total - (Date.now() - inicio);
      // Si el actor pide un tope de cobro mayor (hasta US$1), se repite una vez con ese tope.
      if (!res.ok && res.minimoUsd && res.minimoUsd <= 1 && cobro !== res.minimoUsd && quedan > 20_000) {
        cobro = res.minimoUsd;
        continue;
      }
      if (res.ok || !res.ocupado || intento >= 4 || quedan < 30_000) return { ok: res.ok, ...(res.ok ? { items: res.items } : { motivo: res.motivo }), ms: Date.now() - inicio } as ResultadoActor<T>;
      await new Promise((listo) => setTimeout(listo, 5_000 + Math.floor(Math.random() * 4_000)));
    }
  })();
  cache.set(clave, { hasta: Date.now() + 15 * 60_000, promesa: promesa as Promise<ResultadoActor<unknown>> });
  const res = await promesa;
  if (!res.ok) cache.delete(clave);
  else guardarEnDisco(clave, actor, entrada, res.items);
  return res;
}

/*
 * Solo para pruebas (DESKANT_APIFY_GUARDADO=<carpeta>, y DESKANT_APIFY_SOLO_GUARDADO=1 para no gastar nada): guarda cada respuesta buena y la reusa después, para no
 * gastar créditos repitiendo la misma lectura. Sin esa variable (como en producción) no se toca el disco.
 */
function archivoGuardado(clave: string): string | null {
  const carpeta = process.env.DESKANT_APIFY_GUARDADO?.trim();
  return carpeta ? join(carpeta, `${createHash('sha1').update(clave).digest('hex').slice(0, 16)}.json`) : null;
}

function leerGuardado<T>(clave: string): T[] | null {
  const ruta = archivoGuardado(clave);
  if (!ruta || !existsSync(ruta)) return null;
  try {
    const x = JSON.parse(readFileSync(ruta, 'utf8')) as { items?: T[] };
    return Array.isArray(x.items) ? x.items : null;
  } catch {
    return null;
  }
}

function guardarEnDisco(clave: string, actor: string, entrada: Record<string, unknown>, items: unknown[]): void {
  const ruta = archivoGuardado(clave);
  if (!ruta) return;
  try {
    mkdirSync(process.env.DESKANT_APIFY_GUARDADO!.trim(), { recursive: true });
    writeFileSync(ruta, JSON.stringify({ actor, entrada, guardadoEn: new Date().toISOString(), items }, null, 1));
  } catch {
    /* es solo para pruebas */
  }
}

/**
 * ¿El lector contestó que la corrida se pasó de tiempo (o se cortó)? Y su identificador, para rescatar lo ya leído.
 * Apify contesta: { error: { type: 'run-failed', message: 'Actor run did not succeed (run ID: X, status: TIMED-OUT)' } }.
 */
export function corridaVencida(respuesta: string): { vencida: boolean; corrida: string | null } {
  const vencida = /TIMED-OUT|ABORTED|timed out/i.test(respuesta);
  return { vencida, corrida: vencida ? (/run ID:\s*([A-Za-z0-9]+)/i.exec(respuesta)?.[1] ?? null) : null };
}

/** Lo que dejó guardado una corrida (aunque no haya terminado). null si no se pudo bajar. */
export async function itemsDeCorrida<T>(corrida: string, token: string, maxItems?: number): Promise<T[] | null> {
  if (!/^[A-Za-z0-9]+$/.test(corrida)) return null;
  const params = new URLSearchParams({ clean: '1', format: 'json' });
  if (maxItems) params.set('limit', String(maxItems));
  const r = await traer(`https://api.apify.com/v2/actor-runs/${corrida}/dataset/items?${params}`, {
    tiempoMs: 10_000,
    maxBytes: 10_000_000,
    cabeceras: { authorization: `Bearer ${token}`, accept: 'application/json' },
  });
  if (!r.ok || r.estado >= 400) return null;
  try {
    const dato = JSON.parse(decodificar(r)) as unknown;
    return Array.isArray(dato) ? (dato as T[]) : null;
  } catch {
    return null;
  }
}

async function unaCorrida<T>(
  actor: string,
  entrada: Record<string, unknown>,
  token: string,
  tiempoMs: number,
  maxItems: number | undefined,
  cobroUsd?: number,
  memoriaMb?: number,
): Promise<({ ok: true; items: T[] } | { ok: false; motivo: string }) & { ocupado?: boolean; minimoUsd?: number }> {
  const segundos = Math.max(10, Math.floor(tiempoMs / 1000) - 8);
  const params = new URLSearchParams({ timeout: String(segundos), memory: String(memoriaMb ?? MEMORIA[actor] ?? 1024), format: 'json', clean: '1' });
  if (maxItems) params.set('maxItems', String(maxItems));
  if (cobroUsd) params.set('maxTotalChargeUsd', String(cobroUsd));
  const r = await traer(`https://api.apify.com/v2/acts/${actor}/run-sync-get-dataset-items?${params}`, {
    metodo: 'POST',
    cuerpo: JSON.stringify(entrada),
    tiempoMs: Math.max(12_000, tiempoMs),
    maxBytes: 10_000_000,
    cabeceras: { authorization: `Bearer ${token}`, 'content-type': 'application/json', accept: 'application/json' },
  });
  if (!r.ok) return { ok: false, motivo: r.motivo === 'tiempo' ? 'El lector tardó demasiado.' : 'El lector no respondió.' };
  let dato: unknown = null;
  try {
    dato = JSON.parse(decodificar(r));
  } catch {
    /* no es JSON */
  }
  if (r.estado >= 400 || !Array.isArray(dato)) {
    const err = (dato as { error?: { type?: string; message?: string } } | null)?.error;
    const todo = `${err?.type ?? `estado ${r.estado}`} ${err?.message ?? ''}`;
    // Para saber la causa después (H-36): qué contestó el lector. Nunca lleva la llave.
    console.warn(`[apify] ${actor}: ${todo.trim().slice(0, 220)}`);
    if (/memory|concurrent/i.test(todo)) return { ok: false, motivo: 'El lector está ocupado con otras lecturas.', ocupado: true };
    // Si la corrida se pasó de tiempo, lo que alcanzó a leer sí sirve (p. ej. la ficha que ya había encontrado).
    const vencida = corridaVencida(todo);
    if (vencida.vencida) {
      const parcial = vencida.corrida ? await itemsDeCorrida<T>(vencida.corrida, token, maxItems) : null;
      if (parcial?.length) {
        console.warn(`[apify] ${actor}: se rescataron ${parcial.length} resultado(s) de la corrida que se pasó de tiempo.`);
        return { ok: true, items: parcial };
      }
      return { ok: false, motivo: 'El lector tardó demasiado.' };
    }
    if (err?.type === 'max-total-charge-usd-below-minimum') {
      const minimo = Number(/\$\s*([\d.]+)/.exec(err.message ?? '')?.[1]);
      return { ok: false, motivo: 'El lector no aceptó el tope de cobro.', minimoUsd: Number.isFinite(minimo) && minimo > 0 ? minimo : undefined };
    }
    const motivo = /usage|credit|limit|payment|quota/i.test(todo)
      ? 'Se acabaron los créditos del lector por este mes.'
      : r.estado === 408
        ? 'El lector tardó demasiado.'
        : 'El lector no pudo leer este perfil.';
    return { ok: false, motivo };
  }
  return { ok: true, items: dato as T[] };
}

/* ───────────── Formas ampliadas (se guardan como lecturas; D, E y F pueden usar lo extra) ───────────── */

export interface PublicacionLeida {
  fecha: string | null;
  texto: string | null;
  url: string | null;
  imagenId: string | null;
  meGusta: number | null;
  /** Dirección de la imagen en la red (caduca pronto: bájala con archivos.traer si la necesitas). */
  imagenUrl: string | null;
  tipo: 'foto' | 'video' | 'carrusel' | null;
  comentarios: number | null;
  fijada: boolean;
}

export interface LecturaPerfilAmplia extends LecturaPerfil {
  publicaciones: PublicacionLeida[];
  /** false = no se pudieron leer las publicaciones (no es lo mismo que "no tiene"). */
  publicacionesLeidas: boolean;
  totalPublicaciones: number | null;
  siguiendo: number | null;
  fotoPerfilUrl: string | null;
  /** Todas las ligas de su biografía. */
  enlaces: string[];
  categoria: string | null;
  esNegocio: boolean | null;
  verificada: boolean | null;
  privada: boolean | null;
  /** Historias destacadas (Instagram). */
  destacadas: number | null;
  /** Videos cortos entre las publicaciones leídas. */
  videos: number | null;
  telefono: string | null;
  correo: string | null;
  direccion: string | null;
  /** Calificación de la página (Facebook), si la muestra. */
  calificacion: number | null;
  /** Facebook: su identificador en la biblioteca de anuncios de Meta (para la liga exacta a sus anuncios). */
  idBibliotecaAnuncios?: string | null;
  /** Facebook: lo que su página dice hoy de anuncios (false = "no está publicando anuncios"; null = no se supo). */
  anunciaHoy?: boolean | null;
}

export interface LecturaFichaAmplia extends LecturaFichaGoogle {
  /** Categorías adicionales. */
  categorias: string[];
  cerradoPermanente: boolean | null;
  cerradoTemporal: boolean | null;
  /** Google ofrece "¿Es tu negocio?": la ficha no está reclamada por su dueño. */
  sinReclamar: boolean | null;
  cid: string | null;
  imagenUrl: string | null;
  /** Cuántas reseñas trae de cada estrella. */
  distribucion: { una: number; dos: number; tres: number; cuatro: number; cinco: number } | null;
  /** Lo que se buscó, si se encontró por búsqueda (no por enlace). */
  busqueda: string | null;
  /** Ciudad y estado que trae la ficha ("Cuauhtémoc, Ciudad de México" · "Cd. de México"), para compararlos con los del dueño. */
  ciudad?: string | null;
  estado?: string | null;
  codigoPostal?: string | null;
  /**
   * Por qué se tomó como suya (solo las confirmadas se guardan como lectura): "enlace del dueño", "su página la
   * enlaza", "teléfono", "página". Un parecido de nombre nunca basta.
   */
  confirmadaPor?: string[];
  /** El enlace con que se abrió (el del dueño o el de su página), para reconocerla en la siguiente revisión. */
  abiertaDesde?: string | null;
}

/* ───────────── Utilidades ───────────── */

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() && Number.isFinite(Number(v)) ? Number(v) : null);
const txt = (v: unknown, max = 0): string | null => (typeof v === 'string' && v.trim() ? limpiar(v, max) : null);
const fechaIso = (v: unknown): string | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return new Date(v > 1e12 ? v : v * 1000).toISOString();
  if (typeof v === 'string' && v.trim()) {
    const t = Date.parse(v);
    return Number.isFinite(t) ? new Date(t).toISOString() : null;
  }
  return null;
};

/** "https://www.instagram.com/dulce.lupita/?hl=es" → "dulce.lupita". */
export function usuarioDeUrl(red: RedApify | 'youtube' | 'x' | 'linkedin' | 'pinterest', url: string): string | null {
  const t = url.trim();
  if (!/^https?:\/\//i.test(t) && !t.includes('/')) return t.replace(/^@/, '') || null;
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
    const partes = u.pathname.split('/').filter(Boolean);
    if (red === 'facebook' && partes[0] === 'profile.php') return u.searchParams.get('id');
    if (red === 'facebook' && partes[0] === 'pages') return partes[partes.length - 1] ?? null;
    const p = partes[0] ?? '';
    if (red === 'tiktok' || red === 'youtube') return p.startsWith('@') ? p.slice(1) : null;
    return p ? p.replace(/^@/, '') : null;
  } catch {
    return null;
  }
}

function ordenar(p: PublicacionLeida[]): PublicacionLeida[] {
  return [...p].sort((a, b) => (Date.parse(b.fecha ?? '') || 0) - (Date.parse(a.fecha ?? '') || 0));
}

/* ───────────── Instagram ───────────── */

export function mapearInstagram(item: Record<string, any>): LecturaPerfilAmplia | null {
  if (!item || item.error || !item.username) return null;
  const posts: PublicacionLeida[] = (Array.isArray(item.latestPosts) ? item.latestPosts : []).map((p: Record<string, any>) => ({
    fecha: fechaIso(p.timestamp),
    texto: txt(p.caption, 2200),
    url: txt(p.url) ?? (p.shortCode ? `https://www.instagram.com/p/${p.shortCode}/` : null),
    imagenId: null,
    meGusta: num(p.likesCount) != null && (p.likesCount as number) >= 0 ? num(p.likesCount) : null,
    imagenUrl: txt(p.displayUrl),
    tipo: p.type === 'Video' || p.productType === 'clips' ? 'video' : p.type === 'Sidecar' ? 'carrusel' : p.type === 'Image' ? 'foto' : null,
    comentarios: num(p.commentsCount),
    fijada: !!p.isPinned,
  }));
  const ordenadas = ordenar(posts);
  const enlaces = [
    ...(Array.isArray(item.externalUrls) ? item.externalUrls.map((e: Record<string, any>) => txt(e?.url)).filter(Boolean) : []),
    ...(txt(item.externalUrl) ? [txt(item.externalUrl)] : []),
  ] as string[];
  const unicos = [...new Set(enlaces)];
  const sinFijadas = ordenadas.filter((p) => !p.fijada && p.fecha);
  return {
    red: 'instagram',
    url: `https://www.instagram.com/${item.username}/`,
    usuario: txt(item.username),
    nombre: txt(item.fullName),
    descripcion: txt(item.biography),
    seguidores: num(item.followersCount),
    enlace: unicos[0] ?? null,
    fotoPerfilId: null,
    publicaciones: ordenadas,
    ultimaPublicacion: (sinFijadas[0] ?? ordenadas.find((p) => p.fecha))?.fecha ?? null,
    comoSeLeyo: 'lector',
    leidoEn: new Date().toISOString(),
    publicacionesLeidas: !item.private && Array.isArray(item.latestPosts),
    totalPublicaciones: num(item.postsCount),
    siguiendo: num(item.followsCount),
    fotoPerfilUrl: txt(item.profilePicUrlHD) ?? txt(item.profilePicUrl),
    enlaces: unicos,
    categoria: txt(item.businessCategoryName),
    esNegocio: typeof item.isBusinessAccount === 'boolean' ? item.isBusinessAccount : null,
    verificada: typeof item.verified === 'boolean' ? item.verified : null,
    privada: typeof item.private === 'boolean' ? item.private : null,
    destacadas: num(item.highlightReelCount),
    videos: Array.isArray(item.latestPosts) ? posts.filter((p) => p.tipo === 'video').length : null,
    telefono: null,
    correo: null,
    direccion: txt(item.businessAddress?.street_address) ?? null,
    calificacion: null,
  } satisfies LecturaPerfilAmplia;
}

/* ───────────── Facebook ───────────── */

export function mapearFacebook(pagina: Record<string, any> | null, posts: Record<string, any>[] | null, url: string): LecturaPerfilAmplia | null {
  if (!pagina || pagina.error || !(pagina.title || pagina.pageName)) return null;
  const publicaciones: PublicacionLeida[] = ordenar(
    (posts ?? [])
      .filter((p) => p && !p.error && (p.url || p.postId))
      .map((p) => {
        const media = Array.isArray(p.media) ? p.media[0] : null;
        return {
          fecha: fechaIso(p.time ?? p.timestamp),
          texto: txt(p.text, 2200),
          url: txt(p.url),
          imagenId: null,
          meGusta: num(p.likes),
          imagenUrl: txt(media?.photo_image?.uri) ?? txt(media?.thumbnail) ?? txt(media?.image?.uri) ?? null,
          tipo: p.isVideo ? 'video' : Array.isArray(p.media) && p.media.length > 1 ? 'carrusel' : media ? 'foto' : null,
          comentarios: num(p.comments),
          fijada: false,
        };
      }),
  );
  const sitio = txt(pagina.website) ?? (Array.isArray(pagina.websites) ? txt(pagina.websites[0]) : null);
  const tel = txt(pagina.phone);
  return {
    red: 'facebook',
    url: txt(pagina.pageUrl) ?? txt(pagina.facebookUrl) ?? url,
    usuario: usuarioDeUrl('facebook', txt(pagina.pageUrl) ?? txt(pagina.facebookUrl) ?? url),
    nombre: txt(pagina.title) ?? txt(pagina.pageName),
    descripcion: txt(pagina.intro) ?? (Array.isArray(pagina.info) ? txt(pagina.info.join(' · '), 600) : null),
    seguidores: num(pagina.followers) ?? num(pagina.likes),
    enlace: sitio,
    fotoPerfilId: null,
    publicaciones,
    ultimaPublicacion: publicaciones.find((p) => p.fecha)?.fecha ?? null,
    comoSeLeyo: 'lector',
    leidoEn: new Date().toISOString(),
    publicacionesLeidas: posts != null,
    totalPublicaciones: null,
    siguiendo: null,
    fotoPerfilUrl: txt(pagina.profilePictureUrl) ?? txt(pagina.profilePhoto) ?? txt(pagina.profilePicture) ?? null,
    enlaces: [...new Set([sitio, ...(Array.isArray(pagina.websites) ? pagina.websites : [])].map((x) => txt(x)).filter(Boolean) as string[])],
    categoria: Array.isArray(pagina.categories) ? txt(pagina.categories.join(', ')) : txt(pagina.category),
    esNegocio: true,
    verificada: null,
    privada: false,
    destacadas: null,
    videos: posts ? publicaciones.filter((p) => p.tipo === 'video').length : null,
    telefono: tel,
    correo: txt(pagina.email),
    direccion: txt(pagina.address),
    calificacion: num(typeof pagina.rating === 'string' ? /([\d.]+)/.exec(pagina.rating)?.[1] : pagina.rating),
    idBibliotecaAnuncios: txt(pagina.pageAdLibrary?.id) ?? null,
    anunciaHoy: estadoAnuncios(pagina.ad_status),
  };
}

/** Lo que la página de Facebook dice de sus anuncios. Solo frases claras; lo demás es "no se supo". */
export function estadoAnuncios(texto: unknown): boolean | null {
  if (typeof texto !== 'string') return null;
  if (/isn['’]t currently running ads|is not currently running ads|no (est[aá] publicando|tiene) anuncios/i.test(texto)) return false;
  if (/\bis currently running ads|est[aá] publicando anuncios/i.test(texto)) return true;
  return null;
}

/* ───────────── TikTok ───────────── */

export function mapearTiktok(items: Record<string, any>[]): LecturaPerfilAmplia | null {
  const validos = items.filter((i) => i && !i.error && i.authorMeta);
  const autor = validos[0]?.authorMeta;
  if (!autor?.name) return null;
  const publicaciones = ordenar(
    validos
      .filter((i) => i.webVideoUrl || i.id)
      .map((i) => ({
        fecha: fechaIso(i.createTimeISO ?? i.createTime),
        texto: txt(i.text, 2200),
        url: txt(i.webVideoUrl),
        imagenId: null,
        meGusta: num(i.diggCount),
        imagenUrl: txt(i.videoMeta?.coverUrl),
        tipo: (i.isSlideshow ? 'carrusel' : 'video') as PublicacionLeida['tipo'],
        comentarios: num(i.commentCount),
        fijada: !!i.isPinned,
      })),
  );
  const sinFijadas = publicaciones.filter((p) => !p.fijada && p.fecha);
  const bio = txt(autor.bioLink?.link ?? autor.bioLink);
  return {
    red: 'tiktok',
    url: `https://www.tiktok.com/@${autor.name}`,
    usuario: txt(autor.name),
    nombre: txt(autor.nickName),
    descripcion: txt(autor.signature),
    seguidores: num(autor.fans),
    enlace: bio,
    fotoPerfilId: null,
    publicaciones,
    ultimaPublicacion: (sinFijadas[0] ?? publicaciones.find((p) => p.fecha))?.fecha ?? null,
    comoSeLeyo: 'lector',
    leidoEn: new Date().toISOString(),
    publicacionesLeidas: true,
    totalPublicaciones: num(autor.video),
    siguiendo: num(autor.following),
    fotoPerfilUrl: txt(autor.originalAvatarUrl) ?? txt(autor.avatar),
    enlaces: bio ? [bio] : [],
    categoria: null,
    esNegocio: null,
    verificada: typeof autor.verified === 'boolean' ? autor.verified : null,
    privada: typeof autor.privateAccount === 'boolean' ? autor.privateAccount : null,
    destacadas: null,
    videos: publicaciones.length,
    telefono: null,
    correo: null,
    direccion: null,
    calificacion: null,
  };
}

/* ───────────── Google Maps ───────────── */

export function mapearFicha(item: Record<string, any>, busqueda: string | null): LecturaFichaAmplia | null {
  if (!item || item.error || !item.title) return null;
  const horario = Array.isArray(item.openingHours)
    ? item.openingHours.map((h: Record<string, any>) => (h?.day && h?.hours ? `${h.day}: ${h.hours}` : null)).filter((x: string | null): x is string => !!x)
    : [];
  const resenas = (Array.isArray(item.reviews) ? item.reviews : []).map((r: Record<string, any>) => ({
    autor: txt(r.name) ?? 'Cliente de Google',
    estrellas: num(r.stars) ?? num(r.rating),
    texto: txt(r.text) ?? txt(r.textTranslated) ?? '',
    fecha: fechaIso(r.publishedAtDate) ?? null,
    respondida: !!txt(r.responseFromOwnerText),
    respuesta: txt(r.responseFromOwnerText),
  }));
  const d = item.reviewsDistribution;
  return {
    url: txt(item.url) ?? (item.placeId ? `https://www.google.com/maps/place/?q=place_id:${item.placeId}` : ''),
    placeId: txt(item.placeId),
    nombre: txt(item.title),
    categoria: txt(item.categoryName),
    direccion: txt(item.address),
    telefono: txt(item.phone) ?? txt(item.phoneUnformatted),
    horario: horario.length ? horario : null,
    descripcion: txt(item.description),
    sitioWeb: txt(item.website),
    calificacion: num(item.totalScore),
    totalResenas: num(item.reviewsCount),
    fotos: num(item.imagesCount),
    resenas,
    comoSeLeyo: 'lector',
    leidoEn: new Date().toISOString(),
    categorias: Array.isArray(item.categories) ? item.categories.map((c: unknown) => txt(c)).filter((x: string | null): x is string => !!x) : [],
    cerradoPermanente: typeof item.permanentlyClosed === 'boolean' ? item.permanentlyClosed : null,
    cerradoTemporal: typeof item.temporarilyClosed === 'boolean' ? item.temporarilyClosed : null,
    sinReclamar: typeof item.claimThisBusiness === 'boolean' ? item.claimThisBusiness : null,
    cid: txt(item.cid),
    imagenUrl: txt(item.imageUrl),
    distribucion: d && typeof d === 'object' ? { una: num(d.oneStar) ?? 0, dos: num(d.twoStar) ?? 0, tres: num(d.threeStar) ?? 0, cuatro: num(d.fourStar) ?? 0, cinco: num(d.fiveStar) ?? 0 } : null,
    busqueda,
    ciudad: txt(item.city),
    estado: txt(item.state),
    codigoPostal: txt(item.postalCode),
  };
}

/* ───────────── Lectores públicos ───────────── */

export interface ResultadoLectura<T> {
  lectura: T | null;
  /** Por qué no se pudo leer (en palabras), si no se pudo. */
  motivo: string | null;
}

/** Perfil público de Instagram, Facebook o TikTok. null si no hay token o no se pudo. */
export async function leerPerfil(red: RedApify, url: string, o: { tiempoMs?: number } = {}): Promise<LecturaPerfilAmplia | null> {
  return (await leerPerfilConMotivo(red, url, o)).lectura;
}

export async function leerPerfilConMotivo(red: RedApify, url: string, o: { tiempoMs?: number; publicaciones?: number } = {}): Promise<ResultadoLectura<LecturaPerfilAmplia>> {
  if (!hayApify()) return { lectura: null, motivo: 'Hoy no tengo con qué leer esta red por mi cuenta.' };
  const usuario = usuarioDeUrl(red, url);
  if (!usuario) return { lectura: null, motivo: 'No reconocí el usuario en ese enlace.' };
  const tiempoMs = o.tiempoMs ?? 75_000;
  try {
    if (red === 'instagram') {
      const r = await correrActor<Record<string, any>>(ACTORES.instagram, { usernames: [usuario], includeAboutSection: false }, { tiempoMs, maxItems: 1 });
      if (!r.ok) return { lectura: null, motivo: r.motivo };
      const item = r.items[0];
      if (!item || item.error) return { lectura: null, motivo: /not.?found|no.?exist/i.test(`${item?.error ?? ''} ${item?.errorDescription ?? ''}`) ? 'No encontré ese perfil de Instagram.' : 'Instagram no dejó leer el perfil.' };
      return { lectura: mapearInstagram(item), motivo: null };
    }
    if (red === 'facebook') {
      const direccion = /^https?:\/\//i.test(url) ? url : `https://www.facebook.com/${usuario}`;
      const [pag, posts] = await Promise.all([
        correrActor<Record<string, any>>(ACTORES.facebookPagina, { startUrls: [{ url: direccion }] }, { tiempoMs, maxItems: 1 }),
        correrActor<Record<string, any>>(ACTORES.facebookPublicaciones, { startUrls: [{ url: direccion }], resultsLimit: o.publicaciones ?? 6, captionText: false }, { tiempoMs, maxItems: o.publicaciones ?? 6 }),
      ]);
      if (!pag.ok) return { lectura: null, motivo: pag.motivo };
      const lectura = mapearFacebook(pag.items[0] ?? null, posts.ok ? posts.items : null, direccion);
      return lectura ? { lectura, motivo: null } : { lectura: null, motivo: 'Facebook no dejó leer la página.' };
    }
    const r = await correrActor<Record<string, any>>(
      ACTORES.tiktok,
      {
        profiles: [usuario],
        resultsPerPage: o.publicaciones ?? 8,
        profileScrapeSections: ['videos'],
        profileSorting: 'latest',
        excludePinnedPosts: false,
        shouldDownloadVideos: false,
        shouldDownloadCovers: false,
        shouldDownloadAvatars: false,
        shouldDownloadSlideshowImages: false,
      },
      { tiempoMs, maxItems: (o.publicaciones ?? 8) + 1 },
    );
    if (!r.ok) return { lectura: null, motivo: r.motivo };
    const lectura = mapearTiktok(r.items);
    return lectura ? { lectura, motivo: null } : { lectura: null, motivo: 'TikTok no dejó leer el perfil (o aún no tiene videos).' };
  } catch {
    return { lectura: null, motivo: 'No pude leer el perfil.' };
  }
}

/** ¿Existe ese usuario? true / false / null (no se pudo saber). Para revisarUsuario. */
export async function existePerfil(red: RedApify, usuario: string): Promise<boolean | null> {
  if (!hayApify()) return null;
  if (red === 'instagram') {
    const r = await correrActor<Record<string, any>>(ACTORES.instagram, { usernames: [usuario] }, { tiempoMs: 45_000, maxItems: 1 });
    if (!r.ok) return null;
    const item = r.items[0];
    if (!item) return false;
    if (item.username && !item.error) return true;
    return /not.?found|does.?n.?t exist|no.?exist/i.test(`${item.error ?? ''} ${item.errorDescription ?? ''}`) ? false : null;
  }
  if (red === 'tiktok') {
    const r = await correrActor<Record<string, any>>(ACTORES.tiktok, { profiles: [usuario], resultsPerPage: 1, profileScrapeSections: ['videos'] }, { tiempoMs: 45_000, maxItems: 2 });
    if (!r.ok) return null;
    if (r.items.some((i) => i?.authorMeta?.name)) return true;
    return r.items.some((i) => /not.?found|doesn.?t exist|no.?exist|10202|10221/i.test(`${i?.error ?? ''} ${i?.errorCode ?? ''} ${i?.note ?? ''}`)) ? false : null;
  }
  const r = await correrActor<Record<string, any>>(ACTORES.facebookPagina, { startUrls: [{ url: `https://www.facebook.com/${usuario}` }] }, { tiempoMs: 45_000, maxItems: 1 });
  if (!r.ok) return null;
  return r.items[0]?.title ? true : null;
}

/** Entrada de la ficha: el enlace de Maps, o nombre + ciudad para buscarla. */
export type EntradaFicha = string | { url?: string | null; nombre?: string | null; ciudad?: string | null };

/** Ficha de Google Maps con hasta 20 reseñas recientes (y si el dueño las respondió). */
export async function leerFichaGoogle(entrada: EntradaFicha, o: { tiempoMs?: number; resenas?: number } = {}): Promise<LecturaFichaAmplia | null> {
  return (await buscarFichas(entrada, { ...o, cuantas: 1 })).fichas[0] ?? null;
}

/** Como `leerFichaGoogle`, pero si se busca por nombre devuelve hasta `cuantas` candidatas (para confirmar cuál es). */
export async function buscarFichas(
  entrada: EntradaFicha,
  o: { tiempoMs?: number; resenas?: number; cuantas?: number; memoriaMb?: number } = {},
): Promise<{ fichas: LecturaFichaAmplia[]; motivo: string | null }> {
  if (!hayApify()) return { fichas: [], motivo: 'Hoy no tengo con qué leer Google Maps por mi cuenta.' };
  const e = typeof entrada === 'string' ? (/^https?:\/\//i.test(entrada.trim()) ? { url: entrada.trim() } : { nombre: entrada.trim() }) : entrada;
  const base = {
    language: 'es',
    maxReviews: o.resenas ?? 20,
    reviewsSort: 'newest',
    scrapeReviewsPersonalData: true,
    maxImages: 0,
    scrapePlaceDetailPage: true,
    maxQuestions: 0,
    includeWebResults: false,
  };
  let url = e.url?.trim() || null;
  // Las ligas cortas (maps.app.goo.gl) se abren primero para tener la dirección completa.
  if (url && /maps\.app\.goo\.gl|goo\.gl\/maps|g\.page|g\.co\//i.test(url)) {
    const r = await traer(url, { tiempoMs: 10_000, maxBytes: 200_000 });
    if (r.ok && /google\.[a-z.]+\/maps/i.test(r.url)) url = r.url;
  }
  const busqueda = !url && e.nombre ? [e.nombre, e.ciudad].filter(Boolean).join(' ') : null;
  if (!url && !busqueda) return { fichas: [], motivo: 'No tengo el nombre ni el enlace de la ficha.' };
  const cuantas = o.cuantas ?? 1;
  const r = await correrActor<Record<string, any>>(
    ACTORES.googleMaps,
    url
      ? { ...base, startUrls: [{ url }], maxCrawledPlacesPerSearch: 1 }
      : // Sin countryCode: con él, si hay menos fichas que las pedidas, el lector barre todo el país (90 búsquedas)
        // hasta pasarse de tiempo (H-36, 11 dic 2026). La ciudad ya va en la búsqueda.
        { ...base, searchStringsArray: [busqueda], maxCrawledPlacesPerSearch: cuantas },
    { tiempoMs: o.tiempoMs ?? 85_000, maxItems: cuantas, memoriaMb: o.memoriaMb },
  );
  if (!r.ok) return { fichas: [], motivo: r.motivo };
  const fichas = r.items.map((i) => mapearFicha(i, busqueda)).filter((f): f is LecturaFichaAmplia => !!f);
  return { fichas, motivo: fichas.length ? null : busqueda ? `No encontré una ficha en Google Maps al buscar "${busqueda}".` : 'Google Maps no dejó leer la ficha.' };
}

/**
 * Varias búsquedas en Google Maps en UNA sola corrida del lector (la cuenta tiene un tope de corridas al mismo tiempo),
 * p. ej. los negocios que el dueño nombró como su competencia. Sin reseñas. Cada ficha guarda en `busqueda` la búsqueda
 * de la que salió (si el lector la dice).
 */
export async function buscarVariasFichas(
  busquedas: string[],
  o: { porBusqueda?: number; tiempoMs?: number; memoriaMb?: number } = {},
): Promise<{ fichas: LecturaFichaAmplia[]; motivo: string | null }> {
  const lista = [...new Set(busquedas.map((b) => b.trim()).filter(Boolean))].slice(0, 5);
  if (!lista.length) return { fichas: [], motivo: 'No tengo nombres que buscar.' };
  if (!hayApify()) return { fichas: [], motivo: 'Hoy no tengo con qué leer Google Maps por mi cuenta.' };
  const porBusqueda = Math.max(1, Math.min(5, o.porBusqueda ?? 3));
  const r = await correrActor<Record<string, any>>(
    ACTORES.googleMaps,
    {
      language: 'es',
      maxReviews: 0,
      reviewsSort: 'newest',
      scrapeReviewsPersonalData: false,
      maxImages: 0,
      scrapePlaceDetailPage: true,
      maxQuestions: 0,
      includeWebResults: false,
      // Sin countryCode (ver buscarFichas): la ciudad ya va en cada búsqueda.
      searchStringsArray: lista,
      maxCrawledPlacesPerSearch: porBusqueda,
    },
    { tiempoMs: o.tiempoMs ?? 85_000, maxItems: lista.length * porBusqueda, memoriaMb: o.memoriaMb },
  );
  if (!r.ok) return { fichas: [], motivo: r.motivo };
  const fichas = r.items.map((i) => mapearFicha(i, typeof i?.searchString === 'string' ? i.searchString : null)).filter((f): f is LecturaFichaAmplia => !!f);
  return { fichas, motivo: fichas.length ? null : 'No encontré esos negocios en Google Maps.' };
}

/** El teléfono de una liga de WhatsApp (wa.me/52…, api.whatsapp.com/send?phone=…), a 10 dígitos. */
export function telefonoDeWhatsapp(u: string | null | undefined): string | null {
  if (!u) return null;
  const m = /(?:wa\.me\/|whatsapp\.com\/send\/?\?(?:.*&)?phone=)\+?(\d{10,13})/i.exec(u);
  return m ? telefonoMx(m[1]) : null;
}

/** Plataformas que comparten dominio entre muchos negocios: ahí también tiene que coincidir el primer tramo (el usuario). */
const DOMINIO_COMPARTIDO = /(^|\.)(facebook\.com|fb\.com|instagram\.com|tiktok\.com|youtube\.com|twitter\.com|x\.com|pinterest\.com|linkedin\.com|linktr\.ee|beacons\.ai|taplink\.cc|linkin\.bio|bio\.link|sites\.google\.com|google\.com|goo\.gl|g\.page|bit\.ly|wixsite\.com|blogspot\.com|wordpress\.com|mercadolibre\.com\.mx|wa\.me|whatsapp\.com)$/i;

function partesDeUrl(u: string): { host: string; tramo: string } | null {
  try {
    const x = new URL(/^https?:\/\//i.test(u.trim()) ? u.trim() : `https://${u.trim()}`);
    const host = x.hostname.replace(/^(www|m|mobile|web)\./i, '').toLowerCase();
    let tramo = (x.pathname.split('/').filter(Boolean)[0] ?? '').toLowerCase().replace(/^@/, '');
    if (tramo === 'profile.php') tramo = `id=${x.searchParams.get('id') ?? ''}`;
    return host ? { host, tramo } : null;
  } catch {
    return null;
  }
}

/** ¿Las dos direcciones son la misma página? (en Facebook, Instagram, Linktree… también el mismo usuario). */
export function mismoSitio(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = a ? partesDeUrl(a) : null;
  const y = b ? partesDeUrl(b) : null;
  if (!x || !y || x.host !== y.host) return false;
  if (!DOMINIO_COMPARTIDO.test(x.host)) return true;
  return !!x.tramo && x.tramo !== 'id=' && x.tramo === y.tramo;
}

/**
 * ¿Esta ficha es del negocio? Solo si coincide su TELÉFONO o su PÁGINA con datos confirmados del negocio (su
 * WhatsApp, su página, sus perfiles confirmados). Un nombre parecido nunca basta, por exacto que sea: hay muchos
 * negocios con el mismo nombre (11 dic 2026: "dulce lupita" de la CDMX se dio por la pastelería de Puebla).
 * `por` incluye "nombre" solo como dato.
 */
export function fichaCoincide(
  f: Pick<LecturaFichaGoogle, 'nombre' | 'telefono' | 'sitioWeb'>,
  d: { nombre?: string | null; telefonos?: (string | null | undefined)[]; sitios?: (string | null | undefined)[] },
): { coincide: boolean; por: string[] } {
  const por: string[] = [];
  const mios = new Set((d.telefonos ?? []).map((t) => telefonoMx(t) ?? telefonoDeWhatsapp(t)).filter((x): x is string => !!x));
  const deLaFicha = [telefonoMx(f.telefono), telefonoDeWhatsapp(f.sitioWeb)].filter((x): x is string => !!x);
  if (deLaFicha.some((t) => mios.has(t))) por.push('teléfono');
  if (f.sitioWeb && !telefonoDeWhatsapp(f.sitioWeb) && (d.sitios ?? []).some((s) => mismoSitio(s, f.sitioWeb))) por.push('página');
  if (d.nombre && f.nombre && parecido(d.nombre, f.nombre) >= 0.6) por.push('nombre');
  return { coincide: por.includes('teléfono') || por.includes('página'), por };
}

/* ───────────── Búsqueda en Google ───────────── */

export interface ResultadoBusqueda {
  consulta: string;
  /** Dirección de la búsqueda en Google (para que el dueño la repita). */
  url: string;
  resultados: { posicion: number; titulo: string; url: string; descripcion: string | null }[];
  buscadoEn: string;
}

/** Búsqueda real en Google (primera página, México, español). null si no hay token o falla. */
export async function buscarEnGoogle(consultas: string[], o: { tiempoMs?: number } = {}): Promise<ResultadoBusqueda[] | null> {
  if (!hayApify() || consultas.length === 0) return null;
  // Una corrida por búsqueda, en paralelo: dos búsquedas en una sola corrida no terminan a tiempo (~26 s cada una).
  const corridas = await Promise.all(
    consultas.slice(0, 2).map((q) =>
      correrActor<Record<string, any>>(
        ACTORES.googleBusqueda,
        // Entrada mínima: con idioma forzado (hl/lr) Google devolvió una página casi vacía (11 dic 2026).
        { queries: q, maxPagesPerQuery: 1, countryCode: 'mx', resultsPerPage: 10 },
        { tiempoMs: o.tiempoMs ?? 60_000, maxItems: 1 },
      ),
    ),
  );
  const items = corridas.flatMap((r) => (r.ok ? r.items : []));
  if (items.length === 0) return null;
  const ahora = new Date().toISOString();
  const res = items
    .filter((i) => i?.searchQuery?.term)
    .map((i) => ({
      consulta: String(i.searchQuery.term),
      url: txt(i.searchQuery.url) ?? `https://www.google.com/search?q=${encodeURIComponent(String(i.searchQuery.term))}`,
      resultados: (Array.isArray(i.organicResults) ? i.organicResults : [])
        // Ligas internas de Google ("Mapa", "Más lugares") no son resultados.
        .filter((x: Record<string, any>) => x?.url && !/^https?:\/\/(www\.)?google\.[a-z.]+\/(search|maps)\b/i.test(String(x.url)))
        .map((x: Record<string, any>, n: number) => ({ posicion: num(x.position) ?? n + 1, titulo: txt(x.title, 200) ?? '', url: String(x.url), descripcion: txt(x.description, 300) })),
      buscadoEn: ahora,
    }))
    // Una página con menos de 3 resultados es una lectura rota: no sirve para decir "no apareces".
    .filter((b) => b.resultados.length >= 3);
  return res.length ? res : null;
}

/* ───────────── Anuncios (biblioteca pública de Meta) ───────────── */

export interface AnunciosLeidos {
  /** Página de Facebook revisada. */
  pagina: string;
  /** Anuncios activos hoy en Facebook e Instagram (biblioteca pública de Meta). */
  activos: number;
  /** Para que el dueño lo vea él mismo. */
  bibliotecaUrl: string;
  leidoEn: string;
  /** De dónde salió: la biblioteca (por omisión) o lo que dice su página de Facebook. */
  segun?: 'biblioteca' | 'pagina_facebook';
}

/**
 * Liga pública a la biblioteca de anuncios de Meta (la ve cualquiera, sin cuenta): con el identificador de su
 * página, solo sus anuncios; sin él, una búsqueda por nombre (puede mostrar anuncios de otros con nombre parecido).
 */
export function bibliotecaAnunciosUrl(nombre: string, idPagina?: string | null): string {
  if (idPagina && /^\d+$/.test(idPagina)) return `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=ALL&view_all_page_id=${idPagina}&search_type=page&media_type=all`;
  return `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=MX&q=${encodeURIComponent(nombre)}&search_type=keyword_unordered`;
}

/** ¿Cuántos anuncios activos tiene su página de Facebook? Solo el total (un resultado: barato). */
export async function anunciosActivos(paginaUrl: string, nombre: string | null, o: { tiempoMs?: number } = {}): Promise<ResultadoLectura<AnunciosLeidos>> {
  if (!hayApify()) return { lectura: null, motivo: 'Hoy no tengo con qué revisar la biblioteca de anuncios por mi cuenta.' };
  const r = await correrActor<Record<string, any>>(
    ACTORES.anunciosMeta,
    { startUrls: [{ url: paginaUrl }], activeStatus: 'active', onlyTotal: true, resultsLimit: 1, includeAboutPage: false, isDetailsPerAd: false },
    { tiempoMs: o.tiempoMs ?? 60_000, maxItems: 1 },
  );
  if (!r.ok) return { lectura: null, motivo: r.motivo };
  const item = r.items[0];
  const total = item ? num(item.totalCount ?? item.total ?? item.adsCount ?? item.count) : r.items.length === 0 ? 0 : null;
  if (total == null) return { lectura: null, motivo: 'La biblioteca de anuncios no dio un total claro.' };
  const nombrePagina = txt(item?.pageInfo?.page?.name) ?? txt(item?.pageName) ?? nombre;
  const idPagina = txt(item?.pageInfo?.page?.id) ?? null;
  return { lectura: { pagina: paginaUrl, activos: total, bibliotecaUrl: bibliotecaAnunciosUrl(nombrePagina ?? paginaUrl, idPagina), leidoEn: new Date().toISOString(), segun: 'biblioteca' }, motivo: null };
}
