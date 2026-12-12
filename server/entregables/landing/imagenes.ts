/**
 * Imágenes de la página (carril D5): qué estilo se usa, de dónde sale cada imagen y las ilustraciones propias.
 *
 * Orden de preferencia (si el dueño no eligió otra cosa):
 *   1. Las fotos del propio negocio (las que subió o las de sus perfiles confirmados).
 *   2. Fotos de uso libre de ambiente (`fotos-libres.ts`), con su crédito al pie.
 *   3. Ilustraciones propias con los colores de su marca (`server/render/arte.ts`).
 *
 * Una foto ajena nunca se presenta como producto o trabajo del negocio: va solo de ambiente (portada y fondos de
 * sección), y en las tarjetas de productos solo entran fotos del negocio que hablan de ese producto.
 */
import { arteSvg } from '../../render/arte';
import { giroDe } from '../../render/giros';
import { ESTILOS_IMAGENES, type ContenidoLanding, type EstiloImagenes, type FotoLanding, type ImagenAmbiente } from './esquema';
import { sanitizarSvgLogo } from './seguridad';

/** ¿Es un estilo válido ("fotos", "ilustraciones", "colores")? */
export function esEstiloImagenes(x: unknown): x is EstiloImagenes {
  return typeof x === 'string' && (ESTILOS_IMAGENES as readonly string[]).includes(x);
}

/** Id de la opción en "¿Cómo la prefieres?" (el mismo que usan las publicaciones y los anuncios: "estilo_fotos"…). */
export function idOpcionEstilo(estilo: EstiloImagenes): string {
  return `estilo_${estilo}`;
}

/** La opción que tocó el dueño, como estilo: acepta "estilo_fotos" y también "fotos". null si no es de estilo. */
export function estiloDeOpcion(opcion: string | null | undefined): EstiloImagenes | null {
  const limpia = (opcion ?? '').trim().replace(/^estilo_/, '');
  return esEstiloImagenes(limpia) ? limpia : null;
}

/**
 * Lo que el dueño pidió en su comentario de «Hazlo de nuevo» sobre las imágenes, si lo dijo:
 * "con dibujitos" → ilustraciones · "con fotos reales" → fotos · "sin fotos", "solo mis colores" → colores.
 */
export function estiloDelComentario(comentario: string | null | undefined): EstiloImagenes | null {
  const t = (comentario ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (!t.trim()) return null;
  if (/\b(sin|quita\w*|no quiero|ningun\w*)\b[^.]{0,20}\b(fotos?|imagen\w*|dibuj\w*|ilustraci\w*)|solo (con )?(mis |los |sus )?colores|nada mas (mis |los )?colores|minimalista/.test(t)) return 'colores';
  if (/dibuj|ilustra|caricatur|animad|tipo (comic|caricatura)/.test(t)) return 'ilustraciones';
  if (/fotos?\b|fotograf|realista|imagen(es)? real/.test(t)) return 'fotos';
  return null;
}

/** Habla de SUS fotos ("usa las fotos nuevas que te mandé", "pon mis fotos"), no de las de muestra. */
function hablaDeSusFotos(t: string): boolean {
  return /\bmis fotos\b|\blas mias\b|que (?:te )?(?:mande|envie|subi|pase)\b|que (?:te )?acabo de (?:mandar|enviar|subir|pasar)/.test(t);
}

/** El dueño pidió otras fotos de muestra ("cambia las fotos", "otras imágenes"): se busca de nuevo sin repetir. */
export function pideOtrasFotos(comentario: string | null | undefined): boolean {
  const t = (comentario ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (hablaDeSusFotos(t)) return false;
  return /\b(otras?|cambia\w*|diferentes?|distintas?|nuevas?|mejores)\b[^.]{0,25}\b(fotos?|imagen\w*)|(fotos?|imagen\w*)[^.]{0,25}\b(otras?|diferentes?|distintas?|nuevas?|mejores)\b|no me gusta\w* (las |la )?(fotos?|imagen\w*)/.test(t)
    // "con fotos de castillos", "ponle más fotos", "no tiene fotos": pide fotos de algo, o más fotos.
    || /\b(fotos?|imagen(?:es)?) (de|con|sobre) \w{3,}|\b(ponle|pon|quiero|agrega\w*|mete\w*|mas|faltan?|no tiene) (\w+ ){0,2}(fotos?|imagen(?:es)?)\b/.test(t)
    // El «Hazlo de nuevo» sin comentario: no le convenció, que tampoco le salgan las mismas fotos.
    || /otra propuesta distinta/.test(t);
}

/**
 * La instrucción SOLO pide usar sus fotos nuevas ("Usa las fotos nuevas que te acabo de mandar.", así rehace la
 * plática cuando manda fotos): se rehace con ellas sin volver a escribir los textos.
 */
export function soloPideSusFotos(instruccion: string | null | undefined): boolean {
  const t = (instruccion ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  if (!t || t.length > 120) return false;
  return /^(?:por favor,? )?(?:usa|use|pon|ponle|agrega|incluye|mete|cambia\w*)\s+(?:mis\s+|las\s+|estas\s+|tus\s+)?(?:fotos?|imagenes?)\b/.test(t) && hablaDeSusFotos(t);
}

/** Estilo con que se dibuja una página guardada (las de antes no lo traen). */
export function estiloDeContenido(c: Pick<ContenidoLanding, 'estiloImagenes' | 'fotos'>): EstiloImagenes {
  if (esEstiloImagenes(c.estiloImagenes)) return c.estiloImagenes;
  return (c.fotos ?? []).length > 0 ? 'fotos' : 'colores';
}

/** Una imagen en su lugar de la página. */
export interface ImagenEnLugar {
  src: string;
  alt: string;
  ancho: number | null;
  alto: number | null;
  delNegocio: boolean;
  /** De 0 (izquierda) a 100 (derecha): dónde está lo principal de la foto. */
  foco: number;
}

/** Lo que se ve en cada lugar de la página. */
export interface ImagenesPagina {
  estilo: EstiloImagenes;
  /** Portada con foto (del negocio o de ambiente). null = portada ilustrada o de colores. */
  portada: ImagenEnLugar | null;
  /** Foto para la sección "Nosotros". */
  nosotros: ImagenEnLugar | null;
  /** Foto de fondo para el cierre. */
  cierre: ImagenEnLugar | null;
  /** Fotos de ambiente que de verdad se ven (para el crédito al pie). */
  ambienteUsado: ImagenAmbiente[];
  /** La portada y las secciones van ilustradas. */
  ilustrada: boolean;
}

type FotoLista = FotoLanding & { src: string };
type AmbienteLista = ImagenAmbiente & { src: string };
type Candidata = ImagenEnLugar & { ambiente: ImagenAmbiente | null };

/** Reparte las imágenes por lugar según el estilo. Las fotos del negocio van primero; las de ambiente rellenan. */
export function repartirImagenes(estilo: EstiloImagenes, fotos: FotoLista[], ambiente: AmbienteLista[]): ImagenesPagina {
  const vacio: ImagenesPagina = { estilo, portada: null, nosotros: null, cierre: null, ambienteUsado: [], ilustrada: estilo === 'ilustraciones' };
  if (estilo !== 'fotos') return vacio;
  // Una foto chiquita (una miniatura de 150 px leída de una red) se vería borrosa a todo lo ancho: esa solo va en la galería.
  // Las que traen texto encima (una promoción, un precio) tampoco: esas van en la galería.
  const delNegocio: Candidata[] = fotos
    .filter((f) => (f.ancho == null || f.ancho >= 640) && !f.soloGaleria)
    .map((f) => ({ src: f.src, alt: f.alt, ancho: f.ancho ?? null, alto: f.alto ?? null, delNegocio: true, foco: f.foco ?? 50, ambiente: null }));
  // Una foto de ambiente nunca se hace pasar por del negocio, tampoco para quien usa lector de pantalla.
  const deAmbiente: Candidata[] = ambiente.map((a) => ({
    src: a.src,
    alt: a.alt ? `${a.alt} (imagen ilustrativa)` : 'Imagen ilustrativa',
    ancho: a.ancho,
    alto: a.alto,
    delNegocio: false,
    foco: a.foco ?? 50,
    ambiente: a,
  }));
  // Portada: la del negocio si hay; si no, la de ambiente más horizontal.
  const horizontal = deAmbiente.find((a) => (a.ancho ?? 0) >= (a.alto ?? 1) * 1.2) ?? deAmbiente[0] ?? null;
  const portada = delNegocio[0] ?? horizontal;
  if (!portada) return { ...vacio, ilustrada: true };
  const resto = [...delNegocio.filter((f) => f !== portada), ...deAmbiente.filter((a) => a !== portada)];
  const nosotros = resto[0] ?? null;
  const cierre = resto[1] ?? null;
  const usados = [portada, nosotros, cierre].flatMap((x) => (x?.ambiente ? [x.ambiente] : []));
  const limpio = (x: Candidata | null): ImagenEnLugar | null => (x ? { src: x.src, alt: x.alt, ancho: x.ancho, alto: x.alto, delNegocio: x.delNegocio, foco: x.foco } : null);
  return { estilo, portada: limpio(portada), nosotros: limpio(nosotros), cierre: limpio(cierre), ambienteUsado: usados, ilustrada: false };
}

/* ═══════════════════════════ Tarjetas de productos con foto del negocio ═══════════════════════════ */

const VACIAS = new Set(['para', 'con', 'sin', 'por', 'los', 'las', 'del', 'una', 'unos', 'unas', 'que', 'tus', 'sus', 'mas', 'muy', 'de', 'la', 'el', 'y', 'en', 'tu', 'mi', 'al', 'pieza', 'piezas', 'servicio', 'servicios']);

function palabras(t: string): string[] {
  return t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9ñ]+/)
    .filter((w) => w.length >= 4 && !VACIAS.has(w))
    .map((w) => w.replace(/(es|s)$/, ''));
}

/**
 * Foto del negocio que habla de ese producto (su texto en la publicación lo nombra): así la tarjeta lleva la foto
 * real de ESE producto. Si ninguna lo nombra, la tarjeta va sin foto (nunca una foto ajena ni una al azar).
 */
export function fotosParaProductos(nombres: string[], fotos: FotoLista[]): (FotoLista | null)[] {
  const usadas = new Set<string>();
  return nombres.map((nombre) => {
    const clave = palabras(nombre);
    if (clave.length === 0) return null;
    // Una foto con texto encima (una promoción con su precio) no va en la tarjeta: podría enseñar un precio que no se confirmó.
    const f = fotos.find((x) => !x.soloGaleria && !usadas.has(x.src) && palabras(x.alt).some((w) => clave.includes(w)));
    if (!f) return null;
    usadas.add(f.src);
    return f;
  });
}

/* ═══════════════════════════ Ilustraciones propias ═══════════════════════════ */

export interface ColoresIlustracion {
  fondo: string;
  primario: string;
  secundario: string;
  acento: string;
}

/**
 * Ilustración con los colores de la marca, lista para ir dentro de la página (SVG propio, decorativo, sin texto
 * ni recursos de otros sitios). `composicion`: 0 protagonista · 2 bodegón · 3 acercamiento (oscura).
 */
export function ilustracionSvg(
  giroTexto: string | (string | null | undefined)[],
  colores: ColoresIlustracion,
  composicion: 0 | 2 | 3,
  ancho: number,
  alto: number,
  clase = 'ilustracion',
): string {
  // Primero el giro que dio el dueño ("Tienda de guitarras" es música aunque su frase diga "accesorios").
  const g = Array.isArray(giroTexto) ? giroDe(...giroTexto) : giroDe(giroTexto);
  const svg = arteSvg(g.clave, composicion, colores, ancho, alto)
    .replace(/^<svg([^>]*?)\swidth="[^"]*"\sheight="[^"]*"/, '<svg$1')
    .replace(/^<svg/, `<svg class="${clase}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"`);
  return sanitizarSvgLogo(svg) ?? '';
}

/** La misma ilustración como archivo suelto (con su tamaño), para la muestra de "¿Cómo la prefieres?". */
export function svgParaArchivo(svg: string, ancho: number, alto: number): string {
  return svg.replace(/^<svg/, `<svg width="${ancho}" height="${alto}"`);
}
