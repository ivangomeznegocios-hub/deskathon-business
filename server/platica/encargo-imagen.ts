/**
 * La imagen del encargo (B3; vuelta del dueño §3.7 y §5). Si lo que pidió el dueño lleva imagen (un volante, una
 * tarjeta, un cartel, una invitación…), además de los textos se lo dejamos dibujado con su marca, listo para mandar
 * por WhatsApp o imprimir: se entrega resuelto, no como instrucciones de diseño.
 *
 * - La dibuja el motor de plantillas de E (`server/render`) con sus colores y su letra.
 * - Cómo la prefiere (§5): "Con fotos reales" (las suyas), "Con ilustraciones" (dibujos de su giro) o "Solo mis
 *   colores", con el bloque `opciones` y la acción `elegir` (mismos ids que Redes, Publicidad y la página:
 *   `estilo_fotos` · `estilo_ilustraciones` · `estilo_colores`). La elección se recuerda al rehacer.
 * - Nunca inventa: en la imagen solo va texto sin corchetes. Lo que falta no se dibuja; sigue en los textos y en la
 *   pregunta de lo que falta.
 * - Si no se pudo dibujar, no pasa nada: quedan los textos y un aviso para intentarlo de nuevo.
 */
import type { ArchivoRef, BloqueVista } from '../../shared/contrato';
import { motorPlantillas } from '../render';
import type { ContextoConstruccion, FormatoImagen, ImagenCompuesta, PeticionPlantilla } from '../tipos';
import { plano } from './datos';
import { FUERA_DE_ALCANCE } from './reglas';

export type EstiloImagen = 'fotos' | 'ilustraciones' | 'colores';

export const OPCION_ESTILO: Record<EstiloImagen, string> = { fotos: 'estilo_fotos', ilustraciones: 'estilo_ilustraciones', colores: 'estilo_colores' };

/** "estilo_fotos" o "fotos" → 'fotos'. null si no es una opción de estilo. */
export function estiloDeOpcion(id: string | null | undefined): EstiloImagen | null {
  const v = id?.trim();
  if (!v) return null;
  return (Object.keys(OPCION_ESTILO) as EstiloImagen[]).find((k) => OPCION_ESTILO[k] === v || k === v) ?? null;
}

/** Lo que va escrito en la imagen. */
export interface TextoImagen {
  titulo: string;
  texto?: string | null;
  etiqueta?: string | null;
  llamada?: string | null;
}

/** Lo que se guarda en el contenido para rehacer: qué se dibujó y cómo. */
export interface ImagenGuardada extends TextoImagen {
  formato: FormatoImagen;
  estilo: EstiloImagen;
}

/**
 * ¿Lo que pidió lleva imagen? Y en qué forma: un volante o una invitación en vertical, una tarjeta o una lona a lo
 * ancho, un estado de WhatsApp como historia y UNA publicación en cuadrado. null si no lleva (o si son varias
 * publicaciones: esas son textos).
 */
export function formatoDePedido(pedido: string): FormatoImagen | null {
  const t = plano(pedido);
  // "La historia de mi negocio" es un texto; una historia PARA sus redes es imagen.
  if (/\bhistorias? (para |de |en )?(instagram|facebook|whats ?app|mis redes|tus redes)\b|\bestados? (de|para|en) (mi )?whats ?app\b/.test(t)) return 'historia';
  if (/\b(una|la|otra) (publicacion|post)\b|\bimagen (para|de) (mis |tus |su )?(redes|instagram|facebook)\b|\banuncio (para|en|de) (facebook|instagram|mis redes)\b/.test(t)) return 'cuadrado';
  if (/\b(tarjetas?|lonas?|letreros?|banners?|mantas?)\b/.test(t)) return 'horizontal';
  if (/\b(volantes?|flyers?|cartel(es)?|posters?|invitacion(es)?|afiches?|folletos?|imagen|anuncio impreso)\b/.test(t)) return 'vertical';
  return null;
}

/**
 * La forma de una imagen que el pedido no nombra, pero que la IA sí escribió (por ejemplo, para "3 publicaciones para
 * diciembre" le pone texto a una imagen que sirve para las tres): en cuadrado para sus redes, a lo alto en una historia,
 * y si no, a lo alto como un volante.
 */
export function formatoSuelto(pedido: string): FormatoImagen {
  const t = plano(pedido);
  if (/\bhistorias?\b|\bestados?\b/.test(t)) return 'historia';
  if (/\b(publicacion(es)?|posts?|redes|instagram|facebook|tik ?tok)\b/.test(t)) return 'cuadrado';
  return 'vertical';
}

/**
 * Pide algo de su logo en sí ("otra versión de mi logo", "cambia mi logo", "quiero un logo nuevo"), no una pieza con su
 * logo ("un volante con mi logo") ni un ajuste de lo que ya se le hizo ("ponle mi logo más grande"). El logo se hace en
 * su habitación «Logo» (Marca), no aquí.
 */
export function pideLogo(texto: string): boolean {
  const t = plano(texto);
  if (formatoDePedido(texto)) return false;
  return /\b(otra version|otras versiones|nueva version|otro|nuevo|cambia(r|le)?|mejora(r|le)?|redisena(r|le)?|modifica(r|le)?|hazme|haz|quiero|necesito|ocupo) (de |a )?(un |una |mi |el |tu )?logo(tipo)?s?\b/.test(t);
}

/** La fecha o la ocasión que dijo, con sus palabras ("Hazme un volante para el 10 de mayo" → "10 de mayo"), para el sello. */
export function ocasionDe(pedido: string): string | null {
  const m = /\bpara\s+(?:el\s+|la\s+|los\s+|las\s+|este\s+|esta\s+)?(d[ií]a\s+del?(?:\s+(?:la|las|los|el))?\s+\p{L}+|\d{1,2}\s+de\s+\p{L}{4,10}|navidad|a[ñn]o\s+nuevo|buen\s+fin|san\s+valent[ií]n|regreso\s+a\s+clases|halloween|posadas|semana\s+santa|vacaciones)/iu.exec(pedido);
  const t = m?.[1]?.replace(/\s+/g, ' ').trim();
  if (!t || t.length > 22) return null;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Lo pidió con palabras: "hazlo con mi foto" → 'fotos'; "con un dibujo" → 'ilustraciones'; "solo con mis colores" → 'colores'. */
export function estiloDeTexto(texto: string | null | undefined): EstiloImagen | null {
  const t = plano(texto ?? '');
  if (!t) return null;
  if (/\b(solo|nada mas|unicamente) (con )?(mis |tus |los |sus )?colores\b|\bsin (fotos?|dibujos?|ilustracion(es)?)\b/.test(t)) return 'colores';
  // Solo si lo pide ("con dibujitos", "mejor en ilustración", "Ilustraciones"), no si lo menciona ("el dibujo es…",
  // "una ilustración de un pastel"): la instrucción puede venir de la IA o de la Inspectora describiendo la imagen.
  if (
    /\b(con|en|de|usa|usar|pon|ponle|ponles|mete|metele|prefiero|mejor|quiero|lleve|sea|hazlo|hazla|hazme)\s+(?:(?:un|una|unos|unas|el|la|los|las|puros?|puras?|solo|mas|otro|otra|otros|otras|tus|mis)\s+)*(ilustracion(es)?|dibujos?|dibujit[oa]s?|caricaturas?)\b/.test(t) ||
    /^(?:con )?(ilustraciones|ilustracion|dibujos|dibujitos)$/.test(t)
  ) {
    return 'ilustraciones';
  }
  if (/\b(con|usa|pon|ponle|agrega|agregale|mete|metele) (una |la |mi |mis |las |tu |tus |esta |estas |esa |esas )?fotos?\b|\bfotos? (reales?|mias?|de mi negocio)\b/.test(t)) return 'fotos';
  return null;
}

/** "Hazme unas tarjetas", "Ahora una invitación", "Quiero otro volante": pide una pieza (no ajusta la que ya está). */
const PIDE_PIEZA = new RegExp(
  '^(?:(?:oye|ahora|y|tambien|porfa(?:vor)?|por favor|va|ok|listo|gracias|perfecto|muy bien)[,!.\\s]+)*' +
    '(?:(?:me\\s+)?(?:haces|hazme|haz|puedes hacer(?:me)?|podrias hacer(?:me)?|quiero|quisiera|necesito|ocupo|dame|me ayudas con)\\s+|(?<=^|\\s)(?=(?:un|una|unos|unas|otro|otra|otros|otras)\\s))' +
    '(?:un|una|unos|unas|otro|otra|otros|otras|\\d+)\\s+(?:[a-z]+\\s+)?' +
    '(?:volantes?|flyers?|tarjetas?|cartel(?:es)?|posters?|invitacion(?:es)?|afiches?|folletos?|lonas?|letreros?|banners?|mantas?|historias?|estados?|publicacion(?:es)?|posts?|anuncios?|ideas?|guion(?:es)?|promocion(?:es)?|videos?|reels?|menus?|catalogos?|etiquetas?|stickers?|calcomanias?)\\b',
);

/**
 * Lo que dijo ahora es OTRO trabajo, no un ajuste del que ya está: pide una pieza ("Ahora unas tarjetas") que es otra
 * distinta, o dice que quiere otra ("Hazme otro volante para Navidad"). "Hazme el volante más bonito" o "ponle letras
 * más grandes" siguen siendo ajustes.
 */
/** ¿Pide una pieza? ("Hazme un volante…", "Quiero unas tarjetas", "¿Me haces 3 publicaciones?"). No "¿quién me hace…?". */
export function pidePieza(texto: string): boolean {
  return PIDE_PIEZA.test(plano(texto).trim());
}

/** Un cambio a lo que ya está hecho: "ponle que…", "que diga…", "quítale…". */
const EDITA = /\b(que diga|que digan|ponle|ponles|pon|agrega|agregale|anade|anadele|quita|quitale|cambia|cambiale|escribe|escribele|menciona|di que)\b/;

/**
 * ¿Lo ve un asesor y no este encargo? Un tema del asesor (cobros, facturas, legal…) que NO es pedir una pieza ni
 * cambiarle algo a lo hecho: "un volante para vender más" o "ponle que es para vender más" sí se hacen; "¿cómo le hago
 * para vender más?" o "llévame las facturas", no.
 */
export function fueraDelEncargo(texto: string): boolean {
  if (!FUERA_DE_ALCANCE.test(texto)) return false;
  return !pidePieza(texto) && !formatoDePedido(texto) && !EDITA.test(plano(texto));
}

export function esOtroPedido(dicho: string, antes: string): boolean {
  const t = plano(dicho).trim();
  if (!PIDE_PIEZA.test(t)) return false;
  return /\b(otro|otra|otros|otras|nuevo|nueva|nuevos|nuevas)\b/.test(t) || nombreDeLaPieza(dicho) !== nombreDeLaPieza(antes);
}

/** Qué es, en palabras, para el título y el texto alternativo: "Tu volante", "Tu tarjeta". */
export function nombreDeLaPieza(pedido: string): string {
  const t = plano(pedido);
  const m = t.match(/\b(volante|flyer|cartel|poster|invitacion|afiche|folleto|tarjeta|lona|letrero|banner|manta|historia|estado|publicacion|post|anuncio|imagen)(?:es|s)?\b/);
  const nombres: Record<string, string> = {
    volante: 'Tu volante',
    flyer: 'Tu volante',
    cartel: 'Tu cartel',
    poster: 'Tu cartel',
    afiche: 'Tu cartel',
    invitacion: 'Tu invitación',
    folleto: 'Tu folleto',
    tarjeta: 'Tu tarjeta',
    lona: 'Tu lona',
    letrero: 'Tu letrero',
    banner: 'Tu letrero',
    manta: 'Tu manta',
    historia: 'Tu historia',
    estado: 'Tu estado de WhatsApp',
    publicacion: 'Tu publicación',
    post: 'Tu publicación',
    anuncio: 'Tu anuncio',
    imagen: 'Tu imagen',
  };
  return (m && nombres[m[1] as string]) || 'Tu imagen';
}

/** Quién dibuja: el motor de plantillas de E (y su arte por giro). Las pruebas lo cambian para no dibujar de verdad. */
export const dibujante: {
  componer: (p: PeticionPlantilla) => Promise<ImagenCompuesta>;
  arte: (giro: string, variante: number) => Promise<{ bytes: Uint8Array; mime: string } | null>;
} = {
  componer: (p) => motorPlantillas.componer(p),
  arte: (giro, variante) => motorPlantillas.arteDe(giro, variante),
};

/** Fotos que acaba de mandar en su último mensaje de esta plática (las más nuevas primero). */
export function fotosRecien(ctx: ContextoConstruccion): string[] {
  const ultimo = [...(ctx.hilo ?? [])].reverse().find((m) => m.autor === 'dueno');
  return (ultimo?.adjuntos ?? [])
    .filter((a) => /^image\//i.test(a.mime))
    .map((a) => a.id)
    .reverse();
}

/** ¿Tiene alguna foto suya para usar? (Las que dio de su negocio o la que acaba de mandar.) */
export function hayFotosSuyas(ctx: ContextoConstruccion): boolean {
  return (ctx.negocio.perfil?.fotos?.length ?? 0) > 0 || fotosRecien(ctx).length > 0;
}

/**
 * La foto para la imagen: la que acaba de mandar o, si no, la más nueva de las que dio de su negocio (las que no se
 * pueden leer se saltan). null si no hay ninguna.
 */
async function fotoDelNegocio(ctx: ContextoConstruccion): Promise<{ bytes: Uint8Array; mime: string } | null> {
  const ids = [...new Set([...fotosRecien(ctx), ...[...(ctx.negocio.perfil?.fotos ?? [])].reverse()])];
  for (const id of ids.slice(0, 6)) {
    try {
      const a = await ctx.archivos.leer(id);
      if (a && a.bytes.byteLength > 0 && /^image\/(png|jpe?g|webp)$/i.test(a.mime)) return { bytes: a.bytes, mime: a.mime };
    } catch {
      // Una foto que no se pudo leer se salta.
    }
  }
  return null;
}

/**
 * El estilo de esta versión: el que acaba de tocar en "¿Cómo lo prefieres?", el que dijo con palabras ("hazlo con mi
 * foto"), con fotos si acaba de mandar una, el de la versión anterior, el que ya prefiere para todas sus imágenes (`notas.estilo_imagenes`, lo guarda la
 * orquesta al elegir en cualquier solución) o, la primera vez, sus fotos si las hay y si no ilustraciones de su giro.
 */
export function estiloDeEstaVez(ctx: ContextoConstruccion, o: { dicho?: string | null; anterior?: EstiloImagen | null }): EstiloImagen {
  // Si acaba de mandar fotos, manda lo que él escribió con ellas ("hazlo con dibujitos") y, si no dijo nada, sus fotos:
  // la instrucción la pudo escribir la IA describiendo la imagen ("una ilustración de un pastel") sin pedir ese estilo.
  const conFotos = fotosRecien(ctx).length > 0 ? [...(ctx.hilo ?? [])].reverse().find((m) => m.autor === 'dueno') : undefined;
  return (
    estiloDeOpcion(ctx.opcionElegida) ??
    (conFotos ? (estiloDeTexto(conFotos.texto) ?? 'fotos') : null) ??
    estiloDeTexto(o.dicho) ??
    o.anterior ??
    estiloDeOpcion(ctx.negocio.perfil?.notas?.estilo_imagenes) ??
    (hayFotosSuyas(ctx) ? 'fotos' : 'ilustraciones')
  );
}

/**
 * "¿Cómo prefieres tu volante?" con las tres formas; la de esta versión ya marcada (así "Me gusta" no se apaga). Cada
 * una enseña cómo quedaría (la pantalla las dibuja como cuadritos lado a lado); la que no tiene vista previa (con fotos,
 * si no ha mandado ninguna) enseña su descripción.
 */
export function bloqueEstilo(estilo: EstiloImagen, que: string, o: { hayFotos: boolean; previas?: Partial<Record<EstiloImagen, string>> }): BloqueVista {
  const previa = (e: EstiloImagen) => (o.previas?.[e] ? { imagenUrl: o.previas[e] } : {});
  return {
    tipo: 'opciones',
    pregunta: `¿Cómo prefieres ${que.replace(/^Tu /, 'tu ')}?`,
    opciones: [
      {
        id: OPCION_ESTILO.fotos,
        titulo: 'Con fotos reales',
        descripcion: o.hayFotos ? 'Con una foto de tu negocio.' : 'Mándame una foto de tu negocio en nuestra plática y la uso.',
        ...previa('fotos'),
      },
      { id: OPCION_ESTILO.ilustraciones, titulo: 'Con ilustraciones', descripcion: 'Un dibujo de tu giro con tus colores.', ...previa('ilustraciones') },
      { id: OPCION_ESTILO.colores, titulo: 'Solo mis colores', descripcion: 'Letra grande y tus colores.', ...previa('colores') },
    ],
    elegida: OPCION_ESTILO[estilo],
  };
}

export interface ImagenDibujada {
  archivo: ArchivoRef;
  guardada: ImagenGuardada;
  /** Si pidió "con fotos" y no hay ninguna foto suya que se pueda usar. */
  sinFoto: boolean;
  /** Cómo quedaría en cada estilo (la de esta versión y las otras que se pudieron dibujar), para "¿Cómo prefieres…?". */
  previas: Partial<Record<EstiloImagen, string>>;
}

const ESTILOS: EstiloImagen[] = ['fotos', 'ilustraciones', 'colores'];

/**
 * Lo que va en la ranura de la imagen según el estilo: con fotos, la suya; con ilustraciones, el dibujo de SU giro (dicho
 * aquí: el motor no lo adivina de la marca, que puede decir "fotografía cálida" y salir una cámara; él lo vuelve a pintar
 * con sus colores); solo sus colores, nada. null también si no hay foto o dibujo.
 */
async function visualPara(ctx: ContextoConstruccion, estilo: EstiloImagen, variante: number): Promise<{ bytes: Uint8Array; mime: string } | null> {
  if (estilo === 'fotos') return fotoDelNegocio(ctx);
  const giro = [ctx.negocio.giro, ctx.negocio.frase].map((x) => x?.trim()).filter(Boolean).join(' · ');
  if (estilo === 'ilustraciones' && giro) return dibujante.arte(giro, variante).catch(() => null);
  return null;
}

/** Dibuja la pieza con lo que va en la ranura (o, sin nada, en letra grande) y la guarda. */
async function dibujarUna(
  ctx: ContextoConstruccion,
  o: { formato: FormatoImagen; texto: TextoImagen; base: string; sufijo: string; variante: number },
  visual: { bytes: Uint8Array; mime: string } | null,
  conFoto: boolean,
): Promise<ArchivoRef> {
  const peticion: PeticionPlantilla = {
    formato: o.formato,
    plantilla: visual ? 'promocion' : 'tipografia',
    kit: ctx.kit,
    titulo: o.texto.titulo,
    ...(o.texto.texto ? { texto: o.texto.texto } : {}),
    ...(o.texto.etiqueta ? { etiqueta: o.texto.etiqueta } : {}),
    ...(o.texto.llamada ? { llamada: o.texto.llamada } : {}),
    ...(visual ? { foto: visual.bytes, fotoMime: visual.mime } : {}),
    variante: o.variante,
    salida: conFoto && visual ? 'jpeg' : 'png',
  };
  const img = await dibujante.componer(peticion);
  const extension = img.mime === 'image/jpeg' ? 'jpg' : 'png';
  return ctx.archivos.guardar({ nombre: `${o.base}${o.sufijo}.${extension}`, mime: img.mime, bytes: img.bytes, origen: 'generado' });
}

/**
 * Dibuja la pieza con su marca y la guarda; después, si alcanza el tiempo, cómo quedaría en los otros dos estilos (solo
 * para enseñarlo, no se descargan). null si no se pudo (sin archivos, sin tiempo o si el motor falló): quien llama sigue
 * con los textos. Los dibujos van uno tras otro, para no gastar memoria de más.
 */
export async function dibujarEncargo(
  ctx: ContextoConstruccion,
  o: { pedido: string; formato: FormatoImagen; texto: TextoImagen; estilo: EstiloImagen },
): Promise<ImagenDibujada | null> {
  if (!ctx.archivos || !ctx.kit || ctx.quedaMs() < 45_000) return null;
  const variante = Math.max(0, (ctx.version ?? 1) - 1);
  const base = plano(nombreDeLaPieza(o.pedido).replace(/^Tu /, '')).replace(/\s+/g, '-') || 'imagen';
  const comun = { formato: o.formato, texto: o.texto, base, variante };
  let archivo: ArchivoRef;
  let sinFoto: boolean;
  try {
    const visual = await visualPara(ctx, o.estilo, variante);
    // "Con fotos" sin ninguna foto suya (o ilustraciones sin dibujo de su giro) va en letra grande, con sus colores.
    sinFoto = o.estilo === 'fotos' && !visual;
    archivo = await dibujarUna(ctx, { ...comun, sufijo: '' }, visual, o.estilo === 'fotos');
  } catch (e) {
    ctx.bitacora('encargo: no se pudo dibujar la imagen; quedan los textos', { error: (e as Error).message });
    return null;
  }
  const previas: Partial<Record<EstiloImagen, string>> = sinFoto ? { colores: archivo.url } : { [o.estilo]: archivo.url };
  for (const otro of ESTILOS) {
    if (previas[otro] || ctx.quedaMs() < 40_000) continue;
    try {
      const visual = otro === 'colores' ? null : await visualPara(ctx, otro, variante);
      // Sin foto suya (o sin dibujo de su giro) no hay vista previa: esa opción enseña su descripción.
      if (otro !== 'colores' && !visual) continue;
      previas[otro] = (await dibujarUna(ctx, { ...comun, sufijo: `-${otro}` }, visual, otro === 'fotos')).url;
    } catch {
      // Una vista previa que no salió no detiene nada.
    }
  }
  return { archivo, guardada: { ...o.texto, formato: o.formato, estilo: o.estilo }, sinFoto, previas };
}
