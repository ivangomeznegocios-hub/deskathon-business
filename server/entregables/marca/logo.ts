/**
 * Constructora P0 · Logo (`logo`, carril E; segunda vuelta E2).
 * - Versión 1 (sin `ctx.opcionElegida`): 3 propuestas que de verdad se ven distintas, cada una con su forma,
 *   su dibujo del giro y su letra: (a) emblema (dibujo arriba, nombre abajo), (b) insignia (cuadro de color con
 *   el dibujo calado y el nombre a un lado) y (c) sello redondo (nombre en arco). Cada tarjeta enseña la versión
 *   a color, la versión en blanco sobre oscuro y cómo se ve como foto de perfil.
 * - Con `ctx.opcionElegida`: color, blanco e ícono en SVG (letras a trazos) y PNG, galería y `kit.logo`.
 * La IA solo escoge dibujo, letra y palabras; el dibujo lo hace el código, así nunca sale deforme ni con
 * letras raras. Sin IA (o si falla) se arma igual con la tabla de giros.
 */
import { z } from 'zod';
import { imagen } from '../../ia/tipos';
import { contraste, esClaro, mezclarHex, oscurecer, sanearColoresKit } from '../../render/color';
import { FAMILIAS_CATALOGO, resolverFuente, resolverFuenteCuerpo } from '../../render/fuentes';
import { GIRO_GENERAL, giroDe, type Giro } from '../../render/giros';
import { ICONOS, NOMBRES_ICONOS, type NombreIcono } from '../../render/iconos';
import { svgAPng } from '../../render/svg';
import type { Constructora, ContextoConstruccion, KitMarca, ResultadoConstruccion } from '../../tipos';
import {
  AFIRMA_COLOR_PROPIO,
  REGLAS_MARCA_COMUNES,
  coloresDetectados,
  giroDelNegocio,
  nombreNegocio,
  nombreReal,
  partesInstruccion,
  pedidoDelDueno,
  resumenNegocioConfirmado,
  slugificar,
} from './apoyo';
import { dibujarLogo, type Disposicion } from './dibujoLogo';

/** Dibujos disponibles para el logo (los mismos íconos que usa el motor de plantillas). */
export const SIMBOLOS_LOGO = NOMBRES_ICONOS as [NombreIcono, ...NombreIcono[]];

export type SimboloLogo = NombreIcono;
export type DisposicionLogo = Disposicion;

export interface ConceptoLogo {
  id: 'a' | 'b' | 'c';
  titulo: string;
  descripcion: string;
  disposicion: DisposicionLogo;
  simbolo: SimboloLogo;
  fuente: string;
  mayusculas: boolean;
  incluirSubtitulo: boolean;
  subtitulo?: string;
  /** Colores que el dueño pidió para SU logo ("en cafés"); si faltan, van los de la marca. */
  colorPrincipal?: string;
  colorAcento?: string;
  /** Dibujo hecho a la medida de lo que pidió el dueño ("un castillo con forma de I"): figuras ya saneadas, retícula 120×120. */
  dibujoPropio?: string | null;
  /** Huecos de ese dibujo (ventanas, puertas), como figuras en #000 que se recortan. */
  cortesPropios?: string | null;
}

interface ContenidoGuardadoLogo {
  pregunta: string;
  conceptos: ConceptoLogo[];
  elegida: string | null;
}

const IDS = ['a', 'b', 'c'] as const;
const DISPOSICION_POR_ID: Record<ConceptoLogo['id'], Disposicion> = { a: 'emblema', b: 'horizontal', c: 'sello' };

/** Cómo se dice cada dibujo en voz de persona (para la IA y para las descripciones). */
const DIBUJO_HUMANO: Record<NombreIcono, string> = {
  pastel_pisos: 'un pastel de pisos',
  cupcake: 'un cupcake',
  rebanada: 'una rebanada de pastel',
  batidor: 'un batidor',
  concha: 'una concha de pan dulce',
  taza: 'una taza humeante',
  grano_cafe: 'un grano de café',
  vaso_cafe: 'un vaso de café para llevar',
  campana: 'una campana de platillo',
  tazon: 'un tazón humeante',
  gorro_chef: 'un gorro de chef',
  taco: 'un taco',
  tijeras: 'unas tijeras',
  peine: 'un peine',
  espejo: 'un espejo de mano',
  frasco: 'un frasco de crema',
  playera: 'una playera',
  gancho: 'un gancho de ropa',
  carrete: 'un carrete de hilo',
  maquina_coser: 'una máquina de coser',
  maletin: 'un maletín',
  grafica: 'una gráfica que sube',
  documento: 'un documento',
  chat: 'un globo de plática',
  casa: 'una casa',
  libro: 'un libro abierto',
  camara: 'una cámara de fotos',
  tienda: 'un toldo de tienda',
  bolsa: 'una bolsa de compras',
  destello: 'un destello',
  estrella: 'una estrella',
  flor: 'una flor',
  corazon: 'un corazón con pulso',
  corazon_liso: 'un corazón',
  engrane: 'un engrane',
  llave: 'una llave de taller',
  tuerca: 'una tuerca',
  bici: 'una bici',
  rueda: 'una rueda de bici',
  auto: 'un coche',
  pesa: 'una pesa',
  guitarra: 'una guitarra',
  nota: 'una nota musical',
  audifonos: 'unos audífonos',
  laptop: 'una laptop',
  chip: 'un chip',
  cubo: 'una caja',
  hoja: 'una hoja',
  cruz: 'una cruz de salud',
  diente: 'un diente',
  huella: 'una huella de mascota',
  globos: 'unos globos de fiesta',
  personas: 'tres personas juntas',
};

/** Símbolos de la primera vuelta (contenido guardado viejo) → dibujo actual. */
const SIMBOLOS_VIEJOS: Record<string, NombreIcono | null> = {
  flor: 'flor',
  corona: 'estrella',
  diamante: 'destello',
  hoja: 'hoja',
  arco: 'casa',
  escudo: 'estrella',
  estrella: 'estrella',
  onda: 'nota',
  hexagono: 'tuerca',
  sol: 'destello',
  marco: 'cubo',
  taza: 'taza',
  monograma: null,
};

/** Letras que no sirven para un logo chico o en arco (las manuscritas solo van en el emblema). */
const MANUSCRITAS = new Set(['Pacifico', 'Caveat']);
const SOLO_MAYUSCULAS = new Set(['Bebas Neue']);
const FUENTES_LOGO = FAMILIAS_CATALOGO.filter((f) => f !== 'Inter' && f !== 'Pixelify Sans') as [string, ...string[]];

const PALABRAS_PROHIBIDAS = /\b(scraping|prompt|pipeline|api|deploy|token|backend|render|bug|svg|png|vector)/i;

function esIcono(nombre: unknown): nombre is NombreIcono {
  return typeof nombre === 'string' && Object.prototype.hasOwnProperty.call(ICONOS, nombre);
}

/** Acepta un nombre de dibujo actual, uno de la primera vuelta o nada (usa el respaldo). */
function normalizarSimbolo(nombre: unknown, respaldo: NombreIcono): NombreIcono {
  if (esIcono(nombre)) return nombre;
  if (typeof nombre === 'string' && nombre in SIMBOLOS_VIEJOS) return SIMBOLOS_VIEJOS[nombre] ?? respaldo;
  return respaldo;
}

/* ═══════════════════════════ Dibujo a la medida ═══════════════════════════ */

/** Rehacer sin decir qué cambiar (el botón sin comentario o un «otra vez»): no pide un dibujo en especial. */
const PEDIDO_SIN_DETALLE =
  /^(?:hazlo de nuevo(?: con otra propuesta distinta)?|otra vez|de nuevo|otra propuesta|otras? opci[oó]n(?:es)?|otros? logos?|dame otr[oa]s?(?: opciones| propuestas| logos)?|no me gust(?:a|an|[oó])(?: ninguno| ninguna)?)[\s.!¡]*$/i;

/**
 * Lo que pide el dueño manda: si quiere un dibujo que no está en el catálogo ("un castillo con forma de I"), la IA
 * lo dibuja con figuras sencillas y aquí se LIMPIA antes de usarlo: solo figuras básicas, solo los dos colores de
 * la marca ({A} y {B}), sin texto, sin estilos, sin enlaces ni nada que no sea geometría. Lo que no pasa, no se usa.
 */
const FIGURAS_PERMITIDAS = new Set(['path', 'rect', 'circle', 'ellipse', 'polygon', 'polyline', 'line', 'g']);
const esNumero = (v: string) => /^-?\d*\.?\d+(e-?\d+)?$/i.test(v);
const ATRIBUTOS_PERMITIDOS: Record<string, (v: string) => boolean> = {
  d: (v) => v.length <= 5000 && /^[MmLlHhVvCcSsQqTtAaZz0-9eE\s,.+-]+$/.test(v),
  points: (v) => v.length <= 2500 && /^[0-9eE\s,.+-]+$/.test(v),
  x: esNumero,
  y: esNumero,
  width: esNumero,
  height: esNumero,
  rx: esNumero,
  ry: esNumero,
  cx: esNumero,
  cy: esNumero,
  r: esNumero,
  x1: esNumero,
  y1: esNumero,
  x2: esNumero,
  y2: esNumero,
  'stroke-width': esNumero,
  opacity: esNumero,
  'stroke-linecap': (v) => /^(round|butt|square)$/.test(v),
  'stroke-linejoin': (v) => /^(round|miter|bevel)$/.test(v),
  'fill-rule': (v) => /^(evenodd|nonzero)$/.test(v),
  'clip-rule': (v) => /^(evenodd|nonzero)$/.test(v),
  transform: (v) => v.length <= 240 && /^((translate|rotate|scale|matrix|skewX|skewY)\([0-9eE\s,.+-]+\)\s*)+$/.test(v),
};
const ES_BLANCO = /^(#fff|#ffffff|white|#fefefe|#fafafa)$/i;

function limpiarFiguras(crudo: unknown, modo: 'dibujo' | 'cortes'): { figuras: string; huecos: string } | null {
  if (typeof crudo !== 'string') return null;
  let t = crudo.trim();
  if (!t || t.length > 12_000) return null;
  t = t
    .replace(/^```[a-z]*\s*|\s*```$/gi, '')
    .replace(/<\?xml[^>]*>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\/?svg[^>]*>/gi, '')
    .trim();
  const etiqueta = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:\s+[a-zA-Z_:][-a-zA-Z0-9_:.]*\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g;
  let figuras = '';
  let huecos = '';
  let cuantas = 0;
  let ultimo = 0;
  /** Por cada <g> abierto: si ya trae relleno (sus hijas lo heredan). */
  const grupos: boolean[] = [];
  let m: RegExpExecArray | null;
  while ((m = etiqueta.exec(t))) {
    if (t.slice(ultimo, m.index).trim()) return null; // texto suelto: no es solo geometría
    ultimo = m.index + m[0].length;
    const nombre = m[2].toLowerCase();
    if (!FIGURAS_PERMITIDAS.has(nombre)) return null;
    if (m[1]) {
      if (nombre === 'g' && grupos.length > 0) {
        grupos.pop();
        figuras += '</g>';
      }
      continue;
    }
    const atributos: string[] = [];
    let relleno: string | null = null;
    let conTrazo = false;
    let conAncho = false;
    const par = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let a: RegExpExecArray | null;
    while ((a = par.exec(m[3]))) {
      const clave = a[1].toLowerCase();
      const valor = (a[2] ?? a[3] ?? '').trim();
      if (clave === 'fill' || clave === 'stroke') {
        const nada = /^(none|transparent)$/i.test(valor);
        const color = nada ? 'none' : modo === 'cortes' ? '#000' : ES_BLANCO.test(valor) ? 'BLANCO' : /^\{b\}$/i.test(valor) ? '{B}' : '{A}';
        if (clave === 'fill') relleno = color;
        else {
          conTrazo = !nada;
          atributos.push(`stroke="${color === 'BLANCO' ? '{B}' : color}"`);
        }
        continue;
      }
      const valida = ATRIBUTOS_PERMITIDOS[clave];
      if (!valida) continue; // id, class, style…: se tiran
      if (!valida(valor)) return null;
      if (clave === 'stroke-width') conAncho = true;
      atributos.push(`${clave}="${valor}"`);
    }
    if (nombre === 'g') {
      if (m[4]) continue;
      if (relleno) atributos.push(`fill="${relleno === 'BLANCO' ? '{B}' : relleno}"`);
      grupos.push(Boolean(relleno) || grupos.some(Boolean));
      figuras += `<g${atributos.length ? ` ${atributos.join(' ')}` : ''}>`;
      continue;
    }
    cuantas++;
    const deLinea = nombre === 'line' || nombre === 'polyline';
    // Una figura blanca suelta en el dibujo es un hueco (ventana, puerta): se recorta de verdad.
    if (modo === 'dibujo' && relleno === 'BLANCO' && grupos.length === 0 && !conTrazo) {
      huecos += `<${nombre} ${[...atributos, 'fill="#000"'].join(' ')}/>`;
      continue;
    }
    if (relleno) atributos.push(`fill="${relleno === 'BLANCO' ? '{B}' : relleno}"`);
    else if (deLinea) atributos.push('fill="none"');
    else if (!grupos.some(Boolean)) atributos.push(`fill="${modo === 'cortes' ? '#000' : '{A}'}"`);
    if (deLinea && !conTrazo) atributos.push(`stroke="${modo === 'cortes' ? '#000' : '{A}'}"`);
    if (deLinea && !conAncho) atributos.push('stroke-width="6"', 'stroke-linecap="round"');
    figuras += `<${nombre} ${atributos.join(' ')}/>`;
  }
  if (t.slice(ultimo).trim()) return null;
  for (let i = grupos.length; i > 0; i--) figuras += '</g>';
  if (cuantas === 0 || cuantas > 70) return null;
  return { figuras, huecos };
}

/** El dibujo a la medida ya limpio (o null si no hay o no pasó la limpieza). */
export function dibujoALaMedida(dibujoCrudo: unknown, cortesCrudos: unknown): { dibujo: string; cortes: string | null } | null {
  const d = limpiarFiguras(dibujoCrudo, 'dibujo');
  if (!d || !d.figuras) return null;
  const c = limpiarFiguras(cortesCrudos, 'cortes');
  const cortes = `${d.huecos}${c?.figuras ?? ''}`;
  return { dibujo: d.figuras, cortes: cortes || null };
}

const esHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim());

/** La marca con los colores que el dueño pidió para su logo (si pidió). */
function kitDelConcepto(kit: KitMarca, concepto: ConceptoLogo): KitMarca {
  if (!esHex(concepto.colorPrincipal)) return kit;
  const primario = concepto.colorPrincipal.trim();
  return {
    ...kit,
    colores: { ...kit.colores, primario, secundario: oscurecer(primario, 0.4), acento: esHex(concepto.colorAcento) ? concepto.colorAcento.trim() : kit.colores.acento },
  };
}

function recortar(texto: string, max: number): string {
  const limpio = texto.replace(/\s+/g, ' ').replace(/^["'«“]+|["'»”]+$/g, '').trim();
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max);
  const punto = Math.max(corte.lastIndexOf('. '), corte.lastIndexOf(': '));
  if (punto > max * 0.55) return corte.slice(0, punto + 1).trim();
  const esp = corte.lastIndexOf(' ');
  return `${(esp > max * 0.5 ? corte.slice(0, esp) : corte).replace(/[,;:]$/, '')}.`;
}

/**
 * Línea chica bajo el nombre, solo con datos que ya dio el dueño: el giro (en palabras de la tabla) y la ciudad.
 * Si el giro no se reconoce y lo que dijo el dueño es corto, se usa tal cual; si no, no hay línea.
 */
const sinAcentos = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * ¿El nombre ya dice el giro? ("Pastelería Doña Chela" ya dice "Pastelería"; "Grupo Arista Consultores" ya dice
 * "Consultoría"). Cuenta si TODAS las palabras importantes del giro aparecen en el nombre (por su raíz).
 */
function nombreYaDice(nombre: string, giro: string): boolean {
  const palabrasNombre = sinAcentos(nombre).split(/[^a-z0-9ñ]+/).filter(Boolean);
  const importantes = sinAcentos(giro).split(/[^a-z0-9ñ]+/).filter((p) => p.length >= 4);
  if (importantes.length === 0) return false;
  const raiz = (p: string) => p.slice(0, Math.min(p.length, 6));
  return importantes.every((p) => palabrasNombre.some((n) => n.length >= 4 && raiz(n) === raiz(p)));
}

/** Quita de la línea de apoyo el giro que el nombre ya dice (H-39: "Pastelería Doña Chela / PASTELERÍA · PUEBLA"). */
function sinRepetirNombre(linea: string | null, nombre: string | null): string | null {
  if (!linea || !nombre) return linea;
  const partes = linea.split(/\s*[·|•—–-]\s*/).map((p) => p.trim()).filter(Boolean);
  const quedan = partes.filter((p) => !nombreYaDice(nombre, p));
  if (quedan.length === partes.length) return linea;
  return quedan.length ? quedan.join(' · ') : null;
}

function lineaApoyoBase(ctx: ContextoConstruccion, giro: Giro): string | null {
  const ciudad = ctx.negocio.ciudad?.trim() || '';
  let base = giro.clave !== 'general' ? giro.etiqueta : '';
  if (!base) {
    const dicho = (ctx.negocio.giro ?? '').trim();
    if (dicho && dicho.length <= 22) base = dicho.charAt(0).toUpperCase() + dicho.slice(1);
  }
  // La primera parte de la etiqueta ("Consultoría y servicios" → "Consultoría") cabe junto a la ciudad.
  let corta = base.split(/ y | e | · |, /)[0]?.trim() ?? '';
  const nombre = nombreReal(ctx);
  // Si el nombre ya dice el giro (el de la tabla o el que dio el dueño: "Despacho Contable Ruiz…" / "Despacho contable"),
  // abajo va solo la ciudad: otra etiqueta ("Consultoría") no agrega nada.
  const dichoPorDueno = (ctx.negocio.giro ?? '').trim();
  if (
    base &&
    nombre &&
    (nombreYaDice(nombre, base) || nombreYaDice(nombre, corta) || (dichoPorDueno.length > 0 && nombreYaDice(nombre, dichoPorDueno)))
  )
    base = corta = '';
  const partes = [base, ciudad].filter(Boolean);
  if (partes.length === 0) return null;
  const linea = partes.join(' · ');
  if (linea.length <= 30) return linea;
  const lineaCorta = [corta, ciudad].filter(Boolean).join(' · ');
  if (corta && corta !== base && lineaCorta.length <= 30) return lineaCorta;
  return base.length <= 30 && base ? base : ciudad.length <= 30 && ciudad ? ciudad : null;
}

/** Revisa la línea que propuso la IA: corta, sin números (años, teléfonos), sin lemas inventados y sin repetir el nombre. */
function lineaApoyoSegura(propuesta: string | undefined, base: string | null, nombre: string | null = null): string | null {
  const t = (propuesta ?? '').replace(/\s+/g, ' ').replace(/["“”]/g, '').trim();
  if (!t) return base;
  if (t.length > 30 || /\d|desde|calidad|mejor|tradici|garant/i.test(t) || PALABRAS_PROHIBIDAS.test(t)) return base;
  return sinRepetirNombre(t, nombre);
}

/** El nombre exacto de la familia si está en el catálogo; null si no existe. */
function fuenteDelCatalogo(nombre: string | null | undefined): string | null {
  if (!nombre) return null;
  const clave = nombre.toLowerCase().replace(/[^a-z0-9]/g, '');
  return FAMILIAS_CATALOGO.find((f) => f.toLowerCase().replace(/[^a-z0-9]/g, '') === clave) ?? null;
}

/** Tres letras distintas: la del kit para el emblema y dos alternas del giro para la insignia y el sello. */
function fuentesBase(kit: KitMarca, giro: Giro): [string, string, string] {
  const usadas: string[] = [];
  const tomar = (candidatas: string[], evitarManuscrita: boolean): string => {
    for (const c of candidatas) {
      const f = fuenteDelCatalogo(c);
      if (!f || usadas.includes(f) || f === 'Pixelify Sans' || f === 'Inter') continue;
      if (evitarManuscrita && MANUSCRITAS.has(f)) continue;
      usadas.push(f);
      return f;
    }
    const resto = ['Montserrat', 'Poppins', 'Fraunces', 'Josefin Sans', 'Oswald', 'Lora'].find((f) => !usadas.includes(f)) ?? 'Montserrat';
    usadas.push(resto);
    return resto;
  };
  const a = tomar([kit.tipografias.titulos, giro.tipografias.titulos, ...giro.alternas], false);
  const b = tomar([...giro.alternas, giro.tipografias.titulos], true);
  const c = tomar([...giro.alternas.slice(1), giro.alternas[0], giro.tipografias.titulos], true);
  return [a, b, c];
}

function textosSimulados(
  dibujos: [NombreIcono, NombreIcono, NombreIcono],
  afinado: boolean,
  coloresLeidos: boolean,
): { titulo: string; descripcion: string }[] {
  const [d1, d2, d3] = dibujos.map((d) => DIBUJO_HUMANO[d]);
  return [
    afinado
      ? {
          titulo: 'Tu nombre, más limpio',
          // "Tus colores" solo si de verdad se leyeron (H-38): si no, no sabemos cuáles son.
          descripcion: coloresLeidos
            ? `Conserva los colores que ya usas y suma ${d1}. Tu nombre se lee claro hasta en la foto de perfil.`
            : `Tu nombre ordenado y claro, con ${d1} al lado. Se lee bien hasta en la foto de perfil.`,
        }
      : {
          titulo: 'Emblema clásico',
          descripcion: `${capital(d1)} arriba y tu nombre grande abajo. Luce en tu fachada, tus cajas y tu página.`,
        },
    {
      titulo: 'Insignia moderna',
      descripcion: `${capital(d2)} en un cuadro de color junto a tu nombre. Se lee rápido en WhatsApp, redes y letreros.`,
    },
    {
      titulo: 'Sello redondo',
      descripcion: `Tu nombre en círculo con ${d3} al centro, como sello de la casa. Ideal para stickers, empaques y tu foto de perfil.`,
    },
  ];
}

function capital(t: string): string {
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function yaTieneLogoMejorable(ctx: ContextoConstruccion): boolean {
  if (ctx.negocio.perfil?.logoActualId) return true;
  if (ctx.camara.semaforo === 'amarillo') return true;
  return ctx.hallazgos.some((h) => h.semaforo === 'amarillo' && /logo|foto de perfil|letras/i.test(h.resumen));
}

/** Las 3 propuestas armadas solo con código (sin IA o si la IA falla). */
function conceptosBase(ctx: ContextoConstruccion, giro: Giro, vistos: ConceptoLogo[] | null = null): ConceptoLogo[] {
  // Al rehacer, primero los dibujos que el dueño todavía no vio: aun sin IA, no se le repite lo mismo.
  const yaVistos = new Set<NombreIcono>((vistos ?? []).map((v) => v.simbolo));
  const reserva = [...new Set<NombreIcono>([...giro.iconos, ...GIRO_GENERAL.iconos])];
  const orden = [...reserva.filter((d) => !yaVistos.has(d)), ...reserva.filter((d) => yaVistos.has(d))];
  const dibujos: [NombreIcono, NombreIcono, NombreIcono] = [orden[0] ?? giro.iconos[0], orden[1] ?? giro.iconos[1], orden[2] ?? giro.iconos[2]];
  const fuentes = fuentesBase(ctx.kit, giro);
  const textos = textosSimulados(dibujos, yaTieneLogoMejorable(ctx), coloresDetectados(ctx).length > 0);
  const sub = lineaApoyoBase(ctx, giro);
  return IDS.map((id, i) => ({
    id,
    titulo: textos[i].titulo,
    descripcion: textos[i].descripcion,
    disposicion: DISPOSICION_POR_ID[id],
    simbolo: dibujos[i],
    fuente: fuentes[i],
    mayusculas: SOLO_MAYUSCULAS.has(fuentes[i]) || (id === 'b' && /Oswald|Bebas/.test(fuentes[i])),
    incluirSubtitulo: Boolean(sub),
    subtitulo: sub ?? undefined,
  }));
}

/* ═══════════════════════════ Lo que decide la IA ═══════════════════════════ */

const EsquemaOpcionIA = z.object({
  titulo: z.string().describe('Nombre corto de la propuesta, 2 a 4 palabras, sin el nombre del negocio.'),
  descripcion: z.string().describe('Una o dos frases, máximo 130 caracteres, de tú: qué lleva y dónde luce.'),
  simbolo: z.enum(SIMBOLOS_LOGO).describe('El dibujo del logo.'),
  fuente: z.enum(FUENTES_LOGO).describe('La letra del nombre.'),
  mayusculas: z.boolean().describe('true si el nombre va todo en mayúsculas.'),
  dibujoPropio: z
    .string()
    .describe('Solo si el dueño pidió un dibujo que no está en la lista: figuras SVG sueltas (path, rect, circle, ellipse, polygon, polyline, line, g) en un lienzo de 120×120, cada una con fill="{A}" o fill="{B}". Si no hace falta, cadena vacía.'),
  cortesPropios: z.string().describe('Huecos del dibujo a la medida (ventanas, puertas, rendijas): figuras con fill="#000" que se recortan. Cadena vacía si no hay.'),
});

const EsquemaPropuestasLogo = z.object({
  pregunta: z.string().describe('Pregunta corta para el dueño, de tú, máximo 90 caracteres.'),
  colorPrincipal: z.string().describe('Solo si el dueño pidió colores para su logo: el color principal en hexadecimal (#RRGGBB), oscuro para que se lea sobre blanco. Si no pidió colores, cadena vacía.'),
  colorDetalle: z.string().describe('Solo si pidió colores: el color de detalle en hexadecimal (#RRGGBB). Si no, cadena vacía.'),
  lineaDeApoyo: z
    .string()
    .describe('Texto chico bajo el nombre (máximo 28 caracteres) SOLO con giro y ciudad confirmados, p. ej. "Pastelería · Puebla". Vacío si no hay datos.'),
  emblema: EsquemaOpcionIA,
  insignia: EsquemaOpcionIA,
  sello: EsquemaOpcionIA,
});

type PropuestasIA = z.infer<typeof EsquemaPropuestasLogo>;

function propuestasSimuladas(base: ConceptoLogo[], nombre: string): PropuestasIA {
  const aIA = (c: ConceptoLogo) => ({
    titulo: c.titulo,
    descripcion: c.descripcion,
    simbolo: c.simbolo,
    fuente: (FUENTES_LOGO as string[]).includes(c.fuente) ? c.fuente : FUENTES_LOGO[0],
    mayusculas: c.mayusculas,
    dibujoPropio: '',
    cortesPropios: '',
  });
  return {
    pregunta: `¿Cuál de estos logos va más con ${nombre}?`,
    colorPrincipal: '',
    colorDetalle: '',
    lineaDeApoyo: base[0].subtitulo ?? '',
    emblema: aIA(base[0]),
    insignia: aIA(base[1]),
    sello: aIA(base[2]),
  };
}

/** Mezcla lo que propuso la IA con la base: nada repetido, nada fuera de catálogo, textos cortos y limpios. */
function conceptosDesdeIA(
  dato: PropuestasIA,
  base: ConceptoLogo[],
  ctx: ContextoConstruccion,
  giro: Giro,
  /** Lo que el dueño ya vio y no le convenció (al rehacer): no se repite su dibujo. */
  vistos: ConceptoLogo[] | null = null,
  /** Si el dueño pidió algo: solo entonces se aceptan colores a la medida (el dibujo a la medida se acepta siempre). */
  conPedido = false,
): ConceptoLogo[] {
  const sub = lineaApoyoSegura(dato.lineaDeApoyo, lineaApoyoBase(ctx, giro), nombreReal(ctx));
  const coloresLeidos = coloresDetectados(ctx).length > 0;
  const usadosDibujo = new Set<NombreIcono>();
  const usadasLetra = new Set<string>();
  const reservaDibujos = [...giro.iconos, ...GIRO_GENERAL.iconos];
  const yaVistos = new Set<NombreIcono>((vistos ?? []).filter((v) => !v.dibujoPropio).map((v) => v.simbolo));
  const colorPrincipal = conPedido && esHex(dato.colorPrincipal) ? dato.colorPrincipal.trim() : undefined;
  const colorAcento = colorPrincipal && esHex(dato.colorDetalle) ? dato.colorDetalle.trim() : undefined;
  return [dato.emblema, dato.insignia, dato.sello].map((op, i) => {
    const b = base[i];
    const propio = dibujoALaMedida(op.dibujoPropio, op.cortesPropios);
    const deLaIA = normalizarSimbolo(op.simbolo, b.simbolo);
    let simbolo = deLaIA;
    // Con dibujo a la medida, `simbolo` es solo respaldo: no le quita su dibujo a las otras propuestas.
    if (!propio && (usadosDibujo.has(simbolo) || yaVistos.has(simbolo))) {
      simbolo = reservaDibujos.find((d) => !usadosDibujo.has(d) && !yaVistos.has(d)) ?? reservaDibujos.find((d) => !usadosDibujo.has(d)) ?? b.simbolo;
    }
    if (!propio) usadosDibujo.add(simbolo);
    // Si se cambió el dibujo que eligió la IA, su texto hablaría de otro dibujo («Un taco…» junto a un tazón):
    // título y descripción salen del dibujo que de verdad se ve.
    const cambiado = !propio && simbolo !== deLaIA;
    const delDibujo = cambiado ? textosSimulados([simbolo, simbolo, simbolo], false, coloresLeidos)[i] : null;
    let fuente = resolverFuente(op.fuente, b.fuente).familia;
    if (usadasLetra.has(fuente) || (i > 0 && MANUSCRITAS.has(fuente)) || fuente === 'Pixelify Sans' && giro.clave !== 'tecnologia') {
      fuente = [b.fuente, ...base.map((x) => x.fuente), ...giro.alternas].find((f) => !usadasLetra.has(f) && !(i > 0 && MANUSCRITAS.has(f))) ?? b.fuente;
    }
    usadasLetra.add(fuente);
    const titulo = recortar(op.titulo ?? '', 34);
    const descripcion = recortar(op.descripcion ?? '', 150);
    const textoValido = (t: string, min: number) =>
      t.length >= min && !PALABRAS_PROHIBIDAS.test(t) && (coloresLeidos || !AFIRMA_COLOR_PROPIO.test(t));
    return {
      id: b.id,
      titulo: delDibujo ? delDibujo.titulo : textoValido(titulo, 3) ? titulo.replace(/\.$/, '') : b.titulo,
      descripcion: delDibujo ? delDibujo.descripcion : textoValido(descripcion, 20) ? descripcion : b.descripcion,
      disposicion: b.disposicion,
      simbolo,
      fuente,
      mayusculas: SOLO_MAYUSCULAS.has(fuente) || Boolean(op.mayusculas),
      incluirSubtitulo: Boolean(sub),
      subtitulo: sub ?? undefined,
      ...(colorPrincipal ? { colorPrincipal, ...(colorAcento ? { colorAcento } : {}) } : {}),
      ...(propio ? { dibujoPropio: propio.dibujo, cortesPropios: propio.cortes } : {}),
    };
  });
}

/* ═══════════════════════════ Dibujo ═══════════════════════════ */

/**
 * Los 3 SVG con TODO el texto a trazos (cero `<text>`):
 * color (fondos claros), blanco (fondos oscuros o fotos) e ícono cuadrado 1024 (foto de perfil, favicon).
 */
export function renderizarSvgsLogo(
  nombre: string,
  concepto: ConceptoLogo,
  kit: KitMarca,
): { color: string; blanco: string; icono: string } {
  const c = sanearColoresKit(kitDelConcepto(kit, concepto).colores);
  const giro = giroDe(kit.estiloVisual, kit.nombre, nombre);
  const disposicion: Disposicion = ['emblema', 'horizontal', 'sello'].includes(concepto.disposicion) ? concepto.disposicion : 'emblema';
  const fuente = resolverFuente(concepto.fuente, kit.tipografias.titulos).familia;
  // Lo guardado se vuelve a limpiar antes de dibujar: aquí nunca entra nada que no sea geometría.
  const propio = concepto.dibujoPropio ? dibujoALaMedida(concepto.dibujoPropio, concepto.cortesPropios) : null;
  return dibujarLogo({
    iconoPropio: propio ? { dibujo: propio.dibujo, cortes: propio.cortes ?? undefined, nombre: 'a la medida' } : null,
    nombre: nombre.trim() || 'Tu negocio',
    // Una línea guardada antes puede repetir el giro que el nombre ya dice: se limpia al dibujar (H-39).
    subtitulo: concepto.incluirSubtitulo && concepto.subtitulo?.trim() ? sinRepetirNombre(concepto.subtitulo.trim(), nombre) : null,
    disposicion,
    icono: normalizarSimbolo(concepto.simbolo, giro.iconos[0]),
    fuenteNombre: disposicion !== 'emblema' && MANUSCRITAS.has(fuente) ? resolverFuente(giro.alternas[0], 'Montserrat').familia : fuente,
    fuenteApoyo: resolverFuenteCuerpo(kit.tipografias.cuerpo).familia,
    mayusculas: concepto.mayusculas || SOLO_MAYUSCULAS.has(fuente),
    colores: c,
  });
}

/* ═══════════════════════════ Tarjetas y miniaturas ═══════════════════════════ */

/** Mete un SVG completo dentro de otro, en la caja indicada y sin deformarlo. */
function incrustar(svg: string, x: number, y: number, w: number, h: number, id: string): string {
  const vb = svg.match(/viewBox="([^"]+)"/)?.[1] ?? '0 0 100 100';
  // Los ids internos (máscaras) se renombran para que no choquen entre versiones de la misma tarjeta.
  const interno = svg
    .replace(/^<svg[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '')
    .replace(/id="([^"]+)"/g, `id="$1-${id}"`)
    .replace(/url\(#([^)]+)\)/g, `url(#$1-${id})`);
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${vb}" preserveAspectRatio="xMidYMid meet">${interno}</svg>`;
}

function fondoOscuro(c: KitMarca['colores']): string {
  if (contraste('#FFFFFF', c.secundario) >= 7) return c.secundario;
  if (contraste('#FFFFFF', c.texto) >= 9) return mezclarHex(c.texto, c.primario, 0.18);
  return oscurecer(c.primario, 0.62);
}

/**
 * Tarjeta de presentación 960×600 (16:10, igual que el cuadro de opciones de la interfaz):
 * a la izquierda el logo a color sobre el fondo de la marca; a la derecha, en oscuro, la versión en blanco
 * y cómo se ve como foto de perfil (círculo).
 */
function tarjetaPresentacion(svgs: { color: string; blanco: string; icono: string }, kit: KitMarca, id: string): string {
  const c = sanearColoresKit(kit.colores);
  const claro = esClaro(c.fondo) ? c.fondo : '#FFFFFF';
  const oscuro = fondoOscuro(c);
  const W = 960;
  const H = 600;
  const corte = 600;
  const radioPerfil = 74;
  const cxPerfil = corte + (W - corte) / 2;
  const cyPerfil = 446;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs><clipPath id="perfil-${id}"><circle cx="${cxPerfil}" cy="${cyPerfil}" r="${radioPerfil}"/></clipPath></defs>
  <rect width="${W}" height="${H}" fill="${claro}"/>
  ${incrustar(svgs.color, 56, 70, corte - 112, H - 140, `c${id}`)}
  <rect x="${corte}" y="0" width="${W - corte}" height="${H}" fill="${oscuro}"/>
  ${incrustar(svgs.blanco, corte + 40, 44, W - corte - 80, 250, `b${id}`)}
  <rect x="${corte + 40}" y="330" width="${W - corte - 80}" height="1.5" fill="#FFFFFF" opacity="0.18"/>
  <circle cx="${cxPerfil}" cy="${cyPerfil}" r="${radioPerfil + 5}" fill="#FFFFFF" opacity="0.9"/>
  <g clip-path="url(#perfil-${id})">${incrustar(svgs.icono, cxPerfil - radioPerfil, cyPerfil - radioPerfil, radioPerfil * 2, radioPerfil * 2, `i${id}`)}</g>
</svg>`;
}

/** Miniatura 192×144 para la cámara: las caras de las propuestas (o el logo elegido) sobre el fondo de la marca. */
function miniaturaSvg(iconos: string[], kit: KitMarca, colorElegido?: string): string {
  const c = sanearColoresKit(kit.colores);
  const fondo = esClaro(c.fondo) ? c.fondo : '#FFFFFF';
  let cuerpo = `<rect width="192" height="144" fill="${fondo}"/>`;
  if (colorElegido) {
    cuerpo += incrustar(colorElegido, 14, 14, 164, 116, 'm');
  } else {
    const lado = 52;
    const gap = 9;
    const x0 = (192 - (lado * iconos.length + gap * (iconos.length - 1))) / 2;
    iconos.forEach((ic, i) => {
      cuerpo += incrustar(ic, x0 + i * (lado + gap), (144 - lado) / 2, lado, lado, `m${i}`);
    });
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="144" viewBox="0 0 192 144">${cuerpo}</svg>`;
}

/* ═══════════════════════════ Contenido guardado ═══════════════════════════ */

function leerContenidoAnterior(anterior: ContextoConstruccion['anterior'], giro: Giro): ContenidoGuardadoLogo | null {
  if (!anterior?.contenido || typeof anterior.contenido !== 'object') return null;
  const c = anterior.contenido as Partial<ContenidoGuardadoLogo>;
  if (!Array.isArray(c.conceptos) || c.conceptos.length !== 3) return null;
  const conceptos = c.conceptos.map((x, i): ConceptoLogo => {
    const o = (x ?? {}) as Partial<ConceptoLogo>;
    const id = IDS[i];
    return {
      id,
      titulo: typeof o.titulo === 'string' && o.titulo.trim() ? o.titulo : `Propuesta ${id.toUpperCase()}`,
      descripcion: typeof o.descripcion === 'string' ? o.descripcion : '',
      disposicion: DISPOSICION_POR_ID[id],
      simbolo: normalizarSimbolo(o.simbolo, giro.iconos[i]),
      fuente: typeof o.fuente === 'string' ? o.fuente : 'Montserrat',
      mayusculas: Boolean(o.mayusculas),
      incluirSubtitulo: Boolean(o.incluirSubtitulo && o.subtitulo),
      subtitulo: typeof o.subtitulo === 'string' ? o.subtitulo : undefined,
      ...(esHex(o.colorPrincipal) ? { colorPrincipal: o.colorPrincipal, ...(esHex(o.colorAcento) ? { colorAcento: o.colorAcento } : {}) } : {}),
      ...(typeof o.dibujoPropio === 'string' && o.dibujoPropio
        ? { dibujoPropio: o.dibujoPropio, cortesPropios: typeof o.cortesPropios === 'string' ? o.cortesPropios : null }
        : {}),
    };
  });
  return {
    pregunta: typeof c.pregunta === 'string' ? c.pregunta : '¿Cuál de estos logos prefieres?',
    conceptos,
    elegida: typeof c.elegida === 'string' ? c.elegida : null,
  };
}

/* ═══════════════════════════ Constructora ═══════════════════════════ */

/** Sin nombre no hay logo: no se dibuja "Tu negocio" como si fuera una marca. Se pide el nombre, sin regañar. */
async function sinNombre(ctx: ContextoConstruccion): Promise<ResultadoConstruccion> {
  const giro = giroDelNegocio(ctx);
  const iconos = [giro.iconos[0], giro.iconos[1], giro.iconos[2]];
  const svg = miniaturaSvg(
    iconos.map((ic) => dibujarLogo({ nombre: '·', subtitulo: null, disposicion: 'emblema', icono: ic, fuenteNombre: 'Montserrat', fuenteApoyo: 'Inter', mayusculas: false, colores: sanearColoresKit(ctx.kit.colores) }).icono),
    ctx.kit,
  );
  const miniatura = await ctx.archivos.guardar({ nombre: 'miniatura-logo-sin-nombre.png', mime: 'image/png', bytes: await svgAPng(svg, 192), origen: 'generado' });
  return {
    titulo: 'Tu logo, en cuanto tenga nombre',
    contenido: { pregunta: '', conceptos: [], elegida: null } satisfies ContenidoGuardadoLogo,
    vista: [
      {
        tipo: 'aviso',
        tono: 'info',
        texto: 'Tu logo lleva el nombre de tu negocio. En cuanto me lo digas, te dibujo tres propuestas para que escojas.',
      },
    ],
    archivos: [],
    miniatura,
    salidas: { descargar: false, conectar: 'no' },
    preguntas: [
      {
        texto: '¿Cómo se llama tu negocio? Con eso te dibujo tus tres logos. Si todavía no tiene nombre, no pasa nada: lo dejamos para después.',
        pide: { tipo: 'dato', texto: 'El nombre de tu negocio' },
      },
    ],
  };
}

export const construirLogo: Constructora = async (ctx): Promise<ResultadoConstruccion> => {
  if (!nombreReal(ctx)) return sinNombre(ctx);
  const nombre = nombreNegocio(ctx);
  const slug = slugificar(nombre);
  const giro = giroDelNegocio(ctx);
  const previo = leerContenidoAnterior(ctx.anterior, giro);
  // Lo que pidió el dueño (tal cual lo dijo) y, si es la vuelta de corrección, las notas de la revisión de calidad.
  const partes = partesInstruccion(ctx.instruccion);
  const pedido = (partes.delDueno ?? '').trim();
  const rondaDeCalidad = Boolean(partes.deCalidad);
  // En la vuelta de corrección, "lo anterior" es lo que se acaba de dibujar (el dueño no lo ha visto): no se evita.
  const vistos = pedido && !rondaDeCalidad && previo?.conceptos.length === 3 ? previo.conceptos : null;
  // «Hazlo de nuevo» sin decir qué cambiar no es un pedido de dibujo: va con personalidad y dibujos a la medida, como
  // la primera vez (antes se le decía a la IA que no dibujara y caía en los dibujos de siempre), sin repetir lo visto.
  const pedidoConcreto = PEDIDO_SIN_DETALLE.test(pedido) ? '' : pedido;
  const base = conceptosBase(ctx, giro, vistos);

  let pregunta: string;
  let conceptos: ConceptoLogo[];
  let avisoIA: string | null = null;

  // Si el dueño eligió una opción y no pidió rehacer desde cero, se reutilizan sus 3 propuestas
  // (las notas de la revisión de calidad no cuentan como pedido del dueño).
  if (ctx.opcionElegida && previo && !pedidoDelDueno(ctx)) {
    pregunta = previo.pregunta;
    // Una propuesta guardada antes de H-38 pudo decir "tus colores de siempre" sin haberlos leído: se cambia por la base.
    const coloresLeidos = coloresDetectados(ctx).length > 0;
    conceptos = previo.conceptos.map((c, i) =>
      !coloresLeidos && AFIRMA_COLOR_PROPIO.test(`${c.titulo} ${c.descripcion}`)
        ? { ...c, titulo: base[i]?.titulo ?? c.titulo, descripcion: base[i]?.descripcion ?? c.descripcion }
        : c,
    );
  } else {
    await ctx.avance('Bocetando tus tres logos…', 0.2);
    const COMO_SE_DIBUJA = [
      'Cómo se dibuja: figuras SVG sueltas (sin <svg>, sin <text>, sin estilos ni degradados) en un lienzo de 120×120, con el dibujo centrado y ocupando de 10 a 110 en ambos ejes. Solo estas etiquetas: path, rect, circle, ellipse, polygon, polyline, line, g. Cada figura con fill="{A}" (color principal de la marca) o fill="{B}" (color de detalle), escritos así, con llaves.',
      'Estilo del dibujo: silueta llena, gruesa y geométrica, como sello o ícono de app, que se reconozca en chico (foto de perfil). De 4 a 25 figuras; nada de líneas de menos de 4 de grosor; simétrico cuando el objeto lo sea.',
      '"cortesPropios": los huecos que se RECORTAN del dibujo (ventanas, puertas, rendijas, almenas caladas), como figuras con fill="#000". Vacío si no hay.',
    ];
    // Sin pedido también se personaliza: si el giro no tiene dibujo propio en el catálogo, los tres van a la medida;
    // si lo tiene, uno de los tres. Así dos negocios distintos no reciben el mismo logo.
    const todasALaMedida = giro.clave === 'general';
    const sistema = [
      'Eres la diseñadora de identidad de DeskANT: diseñas el logo de un negocio mexicano que ya opera y cuyo dueño no sabe de diseño.',
      REGLAS_MARCA_COMUNES,
      'Vas a proponer 3 logos. La forma de cada uno ya está decidida; tú eliges el dibujo, la letra y las palabras:',
      '1. "emblema": el dibujo arriba y el nombre grande abajo, centrado.',
      '2. "insignia": un cuadro de color con el dibujo en blanco y el nombre a un lado.',
      '3. "sello": un círculo con el nombre en arco arriba y el dibujo al centro.',
      `Dibujos disponibles (nombre exacto: qué es): ${SIMBOLOS_LOGO.map((s) => `${s}: ${DIBUJO_HUMANO[s]}`).join('; ')}.`,
      `Para este giro casi siempre funcionan: ${giro.iconos.join(', ')}. Usa otro solo si lo que vende el negocio lo pide claramente.`,
      `Letras disponibles (nombre exacto): ${FUENTES_LOGO.join(', ')}. Para este giro combinan bien: ${[giro.tipografias.titulos, ...giro.alternas].join(', ')}. Pacifico y Caveat son manuscritas: solo para el emblema.`,
      'Reglas: cada propuesta lleva un dibujo DISTINTO y una letra DISTINTA. El dibujo debe tener que ver con lo que vende el negocio, nunca genérico si hay uno del giro.',
      '"titulo": 2 a 4 palabras, sin el nombre del negocio ni comillas (p. ej. "Clásico de barrio", "Moderno y directo", "Sello artesanal").',
      '"descripcion": máximo 130 caracteres, de tú: qué dibujo lleva y dónde luce (fachada, cajas, uniformes, foto de perfil, letrero). Sin adjetivos vacíos como "innovador" o "disruptivo".',
      ...(yaTieneLogoMejorable(ctx)
        ? [
            coloresDetectados(ctx).length > 0
              ? 'El dueño ya tiene un logo que salió en amarillo: en el "emblema" respeta los colores que ya usa (vienen en los datos) y llámalo "Tu nombre, más limpio".'
              : 'El dueño ya tiene un logo que salió en amarillo: llama al "emblema" "Tu nombre, más limpio". No sabemos qué colores usa: nunca digas "tus colores de siempre" ni que respetas o conservas sus colores.',
          ]
        : []),
      '"lineaDeApoyo": solo el giro y la ciudad que vienen en los datos, máximo 28 caracteres (p. ej. "Pastelería · Puebla"). Si no hay datos claros, déjala vacía. Nunca años, teléfonos ni lemas.',
      'Nunca imites marcas conocidas.',
      ...(pedidoConcreto
        ? [
            '',
            'EL DUEÑO PIDIÓ CAMBIOS: lo que pide manda sobre el giro y sobre tu costumbre. Las 3 propuestas deben cumplirlo de forma que él lo reconozca a simple vista.',
            'DIBUJO A LA MEDIDA: si pide un dibujo o una idea que no está en la lista (p. ej. "un castillo con forma de I", "una espada", "algo medieval"), DIBÚJALO tú en "dibujoPropio" de cada propuesta. Si lo que pide sí está en la lista, o no pide dibujo, deja "dibujoPropio" y "cortesPropios" vacíos.',
            ...COMO_SE_DIBUJA,
            'Si pide que el dibujo tenga forma de una letra (p. ej. "un castillo con forma de I"), la silueta completa debe leerse a la vez como esa letra y como el objeto: para una I, una torre alta y angosta con remate ancho arriba (almenas) y base ancha abajo.',
            'Cada propuesta lleva su PROPIO dibujo a la medida, distinto de los otros dos (p. ej. uno sencillo, uno con más detalle, uno más geométrico). "simbolo" queda solo como respaldo: escoge de la lista el más parecido.',
            'Si pide colores para su logo (p. ej. "en cafés"), llena "colorPrincipal" y "colorDetalle" con hexadecimales que lo cumplan; si no los pide, déjalos vacíos.',
            'En "titulo" y "descripcion" di qué dibujaste, en sus palabras.',
          ]
        : [
            '',
            'DALE PERSONALIDAD: este logo no debe parecerse al de cualquier otro negocio. ' +
              (vistos
                ? `Ya vio otras propuestas y no le convencieron: esta vez dibuja tú, a la medida, en ${todasALaMedida ? 'las TRES propuestas' : 'AL MENOS DOS de las tres propuestas'} (en "dibujoPropio"), ideas NUEVAS que solo este negocio tendría (lo que vende, lo que dice su nombre, su oficio) y que no se parezcan a lo que ya vio; si alguna lleva un dibujo de la lista, que sea uno que no haya visto.`
                : todasALaMedida
                ? 'La lista no tiene un dibujo propio para lo que hace este negocio: en las TRES propuestas dibuja tú, a la medida, en "dibujoPropio", algo que solo él tendría (lo que vende, lo que dice su nombre, su oficio), cada una con una idea distinta.'
                : 'En UNA de las tres propuestas (la que mejor le quede) dibuja tú, a la medida, en "dibujoPropio", algo que solo este negocio tendría (su producto estrella, lo que dice su nombre, su especialidad); las otras dos llevan dibujos de la lista y dejan "dibujoPropio" y "cortesPropios" vacíos.'),
            'El dibujo a la medida sale SOLO de lo que viene en los datos (su nombre, lo que vende, a quién le vende, su ciudad): no inventes nada del negocio. En "titulo" y "descripcion" nunca digas que el dibujo se parece al dueño o a alguien («como Don Chuy en persona») ni le atribuyas rasgos (bigote, lentes, peinado) que nadie dijo.',
            ...COMO_SE_DIBUJA,
            'Donde dibujes a la medida, "simbolo" queda solo como respaldo (escoge de la lista el más parecido) y en "descripcion" di qué dibujaste. "colorPrincipal" y "colorDetalle" van vacíos: los colores son los de su marca.',
          ]),
    ].join('\n');

    const dichoAntes = (c: ConceptoLogo) => `${c.disposicion === 'horizontal' ? 'insignia' : c.disposicion}: ${c.dibujoPropio ? `un dibujo a la medida ("${c.titulo}")` : DIBUJO_HUMANO[c.simbolo]}, letra ${c.fuente}`;
    const entrada = [
      resumenNegocioConfirmado(ctx),
      `Giro reconocido: ${giro.etiqueta}.`,
      `Letra de títulos de su marca: ${ctx.kit.tipografias.titulos}.`,
      ...(pedido ? ['', `LO QUE PIDIÓ EL DUEÑO PARA SU LOGO (lo dictó de viva voz; entiende la idea aunque venga con muletillas): «${pedido}»`] : []),
      ...(vistos ? [`Propuestas que ya vio y NO le convencieron (no repitas ni su dibujo ni su letra): ${vistos.map(dichoAntes).join(' · ')}.`] : []),
      ...(rondaDeCalidad ? [`Notas de la revisión de calidad sobre lo que acabas de dibujar (aplícalas sin dejar de cumplir lo que pidió el dueño): ${partes.deCalidad}`] : []),
    ].join('\n');

    const simulado = propuestasSimuladas(base, nombre);
    try {
      const { dato } = await ctx.ia.generarEstructurado({
        rol: 'constructora',
        sistema,
        entrada,
        esquema: EsquemaPropuestasLogo,
        // Hay que dibujar: se le da cuidado y tiempo (más todavía si el dueño pidió algo).
        esfuerzo: 'medium',
        limite: Math.min(ctx.limite - 60_000, Date.now() + (pedido ? 150_000 : 110_000)),
        etiqueta: 'construir:logo',
        simulado,
      });
      pregunta = recortar(dato.pregunta ?? '', 90) || simulado.pregunta;
      if (pregunta.length < 10 || PALABRAS_PROHIBIDAS.test(pregunta)) pregunta = simulado.pregunta;
      conceptos = conceptosDesdeIA(dato, base, ctx, giro, vistos, Boolean(pedidoConcreto));
      // Los colores que el dueño pidió antes para su logo («en rojo y amarillo») se conservan si ahora solo dice
      // «Hazlo de nuevo»: no le cambian sin que lo pida.
      // (En la vuelta de corrección de calidad, «lo anterior» es lo recién dibujado: también conserva esos colores.)
      const coloresVistos = !pedidoConcreto ? (vistos ?? (rondaDeCalidad ? previo?.conceptos : null))?.find((v) => esHex(v.colorPrincipal)) : undefined;
      if (coloresVistos) {
        conceptos = conceptos.map((c) => ({
          ...c,
          colorPrincipal: coloresVistos.colorPrincipal,
          ...(esHex(coloresVistos.colorAcento) ? { colorAcento: coloresVistos.colorAcento } : {}),
        }));
      }
    } catch {
      // Sin IA a tiempo: en la vuelta de corrección se conserva lo recién dibujado; si no, las 3 propuestas se
      // arman con lo que sabemos del giro (al rehacer, con dibujos que todavía no ha visto).
      pregunta = (rondaDeCalidad && previo?.pregunta) || simulado.pregunta;
      conceptos = rondaDeCalidad && previo?.conceptos.length === 3 ? previo.conceptos : base;
      avisoIA = 'Te armamos estas propuestas con lo que ya sabemos de tu negocio. Si quieres otra idea, pide "Hazlo de nuevo" y lo afinamos.';
    }
  }

  const elegidaId = ctx.opcionElegida && conceptos.some((c) => c.id === ctx.opcionElegida) ? ctx.opcionElegida : null;

  await ctx.avance('Dibujando tus logos…', 0.55);
  const tarjetas = await Promise.all(
    conceptos.map(async (concepto) => {
      const svgs = renderizarSvgsLogo(nombre, concepto, ctx.kit);
      const pngTarjeta = await svgAPng(tarjetaPresentacion(svgs, kitDelConcepto(ctx.kit, concepto), concepto.id), 960);
      const ref = await ctx.archivos.guardar({
        nombre: `propuesta-logo-${concepto.id}-${slug}.png`,
        mime: 'image/png',
        bytes: pngTarjeta,
        origen: 'generado',
      });
      return { concepto, svgs, pngTarjeta, ref };
    }),
  );

  const opcionesVista = tarjetas.map((t) => ({
    id: t.concepto.id,
    titulo: t.concepto.titulo,
    descripcion: t.concepto.descripcion,
    imagenUrl: t.ref.url,
  }));

  // ── El dueño ya eligió: paquete completo (color, blanco e ícono, en SVG y PNG) ──
  if (elegidaId) {
    await ctx.avance('Preparando color, blanco e ícono…', 0.8);
    const elegido = tarjetas.find((t) => t.concepto.id === elegidaId) ?? tarjetas[0];
    const { color: svgColor, blanco: svgBlanco, icono: svgIcono } = elegido.svgs;
    const [pngColor, pngBlanco, pngIcono, pngMini] = await Promise.all([
      svgAPng(svgColor, 1200),
      svgAPng(svgBlanco, 1200),
      svgAPng(svgIcono, 1024),
      svgAPng(miniaturaSvg([], kitDelConcepto(ctx.kit, elegido.concepto), svgColor), 192),
    ]);
    const enc = new TextEncoder();
    const [refColorSvg, refColorPng, refBlancoSvg, refBlancoPng, refIconoSvg, refIconoPng, miniatura] = await Promise.all([
      ctx.archivos.guardar({ nombre: `logo-${slug}-color.svg`, mime: 'image/svg+xml', bytes: enc.encode(svgColor), origen: 'generado' }),
      ctx.archivos.guardar({ nombre: `logo-${slug}-color.png`, mime: 'image/png', bytes: pngColor, origen: 'generado' }),
      ctx.archivos.guardar({ nombre: `logo-${slug}-blanco.svg`, mime: 'image/svg+xml', bytes: enc.encode(svgBlanco), origen: 'generado' }),
      ctx.archivos.guardar({ nombre: `logo-${slug}-blanco.png`, mime: 'image/png', bytes: pngBlanco, origen: 'generado' }),
      ctx.archivos.guardar({ nombre: `logo-${slug}-icono.svg`, mime: 'image/svg+xml', bytes: enc.encode(svgIcono), origen: 'generado' }),
      ctx.archivos.guardar({ nombre: `logo-${slug}-icono.png`, mime: 'image/png', bytes: pngIcono, origen: 'generado' }),
      ctx.archivos.guardar({ nombre: 'miniatura-logo.png', mime: 'image/png', bytes: pngMini, origen: 'generado' }),
    ]);

    return {
      titulo: 'Tu logo listo',
      contenido: { pregunta, conceptos, elegida: elegidaId } satisfies ContenidoGuardadoLogo,
      vista: [
        {
          tipo: 'opciones',
          pregunta: 'Tu logo elegido (puedes cambiarlo cuando quieras)',
          elegida: elegidaId,
          opciones: opcionesVista,
        },
        {
          tipo: 'galeria',
          titulo: 'Tus 3 versiones, listas para usar',
          imagenes: [
            { url: refColorPng.url, alt: `Logo de ${nombre} a color`, pie: 'A color, para fondos claros', fondo: 'claro' },
            { url: refBlancoPng.url, alt: `Logo de ${nombre} en blanco`, pie: 'En blanco, para fondos oscuros y fotos', fondo: 'oscuro' },
            { url: refIconoPng.url, alt: `Ícono cuadrado de ${nombre}`, pie: 'Ícono: foto de perfil y stickers', fondo: 'cuadros' },
          ],
        },
        {
          tipo: 'aviso',
          tono: 'bien',
          texto: 'Las letras ya van dibujadas: tu logo se ve igual en la imprenta, en el celular o en la computadora, sin instalar nada.',
        },
      ],
      archivos: [refColorSvg, refColorPng, refBlancoSvg, refBlancoPng, refIconoSvg, refIconoPng],
      miniatura,
      salidas: { descargar: true, conectar: 'no' },
      kit: {
        logo: { colorId: refColorPng.id, blancoId: refBlancoPng.id, iconoId: refIconoPng.id, svg: svgColor },
      },
      inspeccion: {
        rubrica: [
          'El logo elegido es nítido, equilibrado y se lee en chico (foto de perfil).',
          'Trae versión a color, en blanco y como ícono cuadrado.',
          `El nombre "${nombre}" está bien escrito, con acentos y ñ correctos.`,
        ].join('\n'),
        material: [imagen(pngColor, 'image/png'), imagen(pngIcono, 'image/png')],
      },
    };
  }

  // ── Versión 1: 3 propuestas para elegir ──
  // También se deja la propuesta A como logo provisional, para que el manual y la página no queden vacíos.
  const baseA = tarjetas[0];
  const [pngColorA, pngBlancoA, pngIconoA, pngMini] = await Promise.all([
    svgAPng(baseA.svgs.color, 960),
    svgAPng(baseA.svgs.blanco, 960),
    svgAPng(baseA.svgs.icono, 512),
    svgAPng(miniaturaSvg(tarjetas.map((t) => t.svgs.icono), kitDelConcepto(ctx.kit, baseA.concepto)), 192),
  ]);
  const [refColorA, refBlancoA, refIconoA, miniatura] = await Promise.all([
    ctx.archivos.guardar({ nombre: `borrador-${slug}-color.png`, mime: 'image/png', bytes: pngColorA, origen: 'generado' }),
    ctx.archivos.guardar({ nombre: `borrador-${slug}-blanco.png`, mime: 'image/png', bytes: pngBlancoA, origen: 'generado' }),
    ctx.archivos.guardar({ nombre: `borrador-${slug}-icono.png`, mime: 'image/png', bytes: pngIconoA, origen: 'generado' }),
    ctx.archivos.guardar({ nombre: 'miniatura-logo-opciones.png', mime: 'image/png', bytes: pngMini, origen: 'generado' }),
  ]);

  return {
    titulo: 'Elige tu logo',
    contenido: { pregunta, conceptos, elegida: null } satisfies ContenidoGuardadoLogo,
    vista: [
      { tipo: 'opciones', pregunta, elegida: null, opciones: opcionesVista },
      {
        tipo: 'aviso',
        tono: 'info',
        texto:
          avisoIA ??
          (pedidoConcreto && conceptos.some((c) => c.dibujoPropio)
            ? 'Dibujé lo que me pediste, de tres maneras. Toca la que más te guste y te dejo listos todos sus archivos. Si todavía no es, dime qué le cambio y lo vuelvo a dibujar.'
            : conceptos.some((c) => c.dibujoPropio)
            ? 'Te dibujé propuestas pensadas solo para tu negocio. Toca la que más te guste y te dejo listos todos sus archivos. Si quieres algo en especial (un dibujo, una forma o unos colores), dímelo y lo dibujo.'
            : 'Cada tarjeta enseña tu logo a color, en blanco y como foto de perfil. Toca el que más te guste y te dejamos listos todos sus archivos.') +
          (conceptos[0]?.colorPrincipal ? ' Usé en tu logo los colores que pediste; si quieres que toda tu marca los lleve, pídeselo a Marca en «Colores y tipografías».' : ''),
      },
    ],
    archivos: tarjetas.map((t) => t.ref),
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    kit: {
      logo: { colorId: refColorA.id, blancoId: refBlancoA.id, iconoId: refIconoA.id, svg: baseA.svgs.color },
    },
    inspeccion: {
      rubrica: [
        'Las 3 propuestas se ven claramente distintas entre sí (forma, dibujo y letra) y el dibujo tiene que ver con el giro.',
        `Todas se leen bien, con buen contraste y con el nombre "${nombre}" bien escrito.`,
        'Ninguna imita marcas conocidas.',
        ...(pedidoConcreto ? [`El dueño pidió: «${pedidoConcreto}». Las 3 propuestas deben cumplirlo de forma que él lo reconozca a simple vista (dibujo y colores); un dibujo sencillo y geométrico está bien.`] : []),
      ].join('\n'),
      material: tarjetas.map((t) => imagen(t.pngTarjeta, 'image/png')),
    },
  };
};
