/**
 * Dirección visual de cada versión (vuelta de cierre, F6). El dueño sintió "las mismas respuestas para todo" y que al
 * rehacer "no hizo nada". Aquí se decide, para las imágenes de una versión:
 * - **El kit de esta versión**: el del dueño (colores, letras y logo que eligió) y, si al rehacer pidió otra cosa
 *   ("en tonos cafés", "más oscuro", "más divertido", "otra letra"), esos cambios encima. Lo pedido se recuerda en las
 *   versiones siguientes hasta que pida volver a sus colores.
 * - **La composición de la semana**: qué plantilla y qué variante lleva cada día. Depende del negocio (su giro, sus
 *   letras y su nombre), así que dos negocios no reciben la misma semana con otro texto; al rehacer sin pedido sale otra
 *   distinta de la anterior, y con pedido sigue el tono que pidió (divertido → color intenso; elegante → oscuro o claro).
 * Solo cambia cómo se ve: nunca toca datos del negocio.
 */
import { aclarar, esClaro, hexARgb, hslARgb, mezclarHex, normalizarHex, oscurecer, rgbAHex, rgbAHsl } from '../../render/color';
import type { ContextoConstruccion, KitMarca } from '../../tipos';
import { pedidoDelDueno } from './comun';

export type TonoVisual = 'divertido' | 'elegante' | 'serio' | 'sencillo' | 'calido' | 'moderno';
export type Superficie = 'primario' | 'claro' | 'suave' | 'oscuro';
export type Familia = 'alterna' | 'intensa' | 'luminosa' | 'nocturna';

export interface Diseno {
  plantilla: string;
  variante: number;
}

/** Lo que se guarda en el contenido de la versión para recordarlo al rehacer. */
export interface DireccionGuardada {
  familia: Familia;
  semilla: number;
  tono: TonoVisual | null;
  /** Colores pedidos por el dueño (null = los de su marca). */
  colores: KitMarca['colores'] | null;
  /** Letras pedidas por el dueño (null = las de su marca). */
  tipografias: KitMarca['tipografias'] | null;
}

export interface DireccionVisual extends DireccionGuardada {
  /** El kit con el que se dibujan las imágenes de esta versión. */
  kit: KitMarca;
  /** Lo que cambió en las imágenes por lo que pidió el dueño, dicho en corto ("tonos cafés", "letra más divertida"). */
  cambios: string[];
  /** Solo eligió una opción (por ejemplo el estilo de sus imágenes): se queda la misma composición. */
  mantenerComposicion: boolean;
  /** La familia la decidió lo que pidió (tono, más oscuro, más claro) o se mantiene: no se cambia por otra. */
  familiaFija: boolean;
}

/* ───────────── Utilidades ───────────── */

function sinAcentos(t: string): string {
  return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Número estable a partir de un texto (FNV-1a). */
export function hashTexto(t: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Pseudoaleatorio determinista (mulberry32) para elegir sin que dos corridas iguales den cosas distintas. */
function azar(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function saturar(hex: string, factor: number, luz = 0): string {
  const hsl = rgbAHsl(hexARgb(normalizarHex(hex)));
  return rgbAHex(hslARgb({ h: hsl.h, s: Math.max(0, Math.min(1, hsl.s * factor)), l: Math.max(0.08, Math.min(0.92, hsl.l + luz)) }));
}

/* ───────────── Lo que pide el dueño ───────────── */

interface ColorPedido {
  re: RegExp;
  nombre: string;
  primario: string;
  acento: string;
}

const COLORES: ColorPedido[] = [
  { re: /\b(cafe|cafes|cafecito|marron|marrones|chocolate|tierra|terracota|canela)\b/, nombre: 'tonos cafés', primario: '#6B4226', acento: '#D9A066' },
  { re: /\b(azul|azules|marino)\b/, nombre: 'tonos azules', primario: '#1F4E8C', acento: '#F2B33D' },
  { re: /\b(verde|verdes|olivo)\b/, nombre: 'tonos verdes', primario: '#2F6B4F', acento: '#E9B949' },
  { re: /\b(rojo|rojos|tinto|vino)\b/, nombre: 'tonos rojos', primario: '#A4262C', acento: '#F4C542' },
  { re: /\b(rosa|rosas|rosado|rosados|rosita|fucsia)\b/, nombre: 'tonos rosas', primario: '#C2185B', acento: '#FFC94D' },
  { re: /\b(morado|morados|lila|lilas|violeta|purpura)\b/, nombre: 'tonos morados', primario: '#5B3A8E', acento: '#F2C14E' },
  { re: /\b(naranja|naranjas|anaranjado|anaranjados|mandarina)\b/, nombre: 'tonos naranjas', primario: '#D2561A', acento: '#1F3A5F' },
  { re: /\b(amarillo|amarillos|mostaza)\b/, nombre: 'tonos amarillos', primario: '#B8860B', acento: '#2B2D42' },
  { re: /\b(dorado|dorados|oro)\b/, nombre: 'tonos dorados', primario: '#9C7A2B', acento: '#1E1E1E' },
  { re: /\b(gris|grises)\b/, nombre: 'tonos grises', primario: '#4A4F57', acento: '#E2B13C' },
  { re: /\b(negro|negros|blanco y negro)\b/, nombre: 'negro', primario: '#1C1C1C', acento: '#E2B13C' },
  { re: /\b(turquesa|aqua|menta)\b/, nombre: 'tonos turquesa', primario: '#13817A', acento: '#FF8A5B' },
];

/** ¿La palabra en `indice` viene negada ("sin rosa", "nada de azul", "quítale lo rojo", "menos café")? */
function negado(s: string, indice: number): boolean {
  const antes = s.slice(Math.max(0, indice - 28), indice);
  return /\b(sin|no|quita\w*|nada de|menos|ya no|cambia\w*)\s+(el |la |los |las |lo |tanto |tan |color |colores |tono |tonos |de )*$/.test(antes);
}

const TONOS: { tono: TonoVisual; re: RegExp; dicho: string }[] = [
  { tono: 'divertido', re: /divertid|alegre|juvenil|chistos|ludic|desenfadad|infantil|jugueton|colorid|mas vida|vivo\b|vivos\b|llamativ|fiest/, dicho: 'más alegre y con más color' },
  { tono: 'elegante', re: /elegan|sofistic|\bfin[oa]s?\b|lujo|lujos|premium|exclusiv|clasic/, dicho: 'más elegante' },
  { tono: 'serio', re: /seri[oa]s?\b|formal|profesional|confiable|corporativ/, dicho: 'más serio' },
  { tono: 'sencillo', re: /sencill|minimal|limpi|simple|sobri|menos cargad|menos adorn/, dicho: 'más sencillo' },
  { tono: 'calido', re: /calid|acogedor|artesanal|rustic|tradicional|casero|hogaren|mexican|cercan/, dicho: 'más cálido' },
  { tono: 'moderno', re: /modern|actual|urban|atrevid|impact|fuerte|con fuerza|innovador/, dicho: 'más moderno' },
];

/** Letras por tono: la primera que no sea la que ya tiene. Todas existen en el catálogo del motor. */
const LETRAS: Record<TonoVisual, KitMarca['tipografias'][]> = {
  divertido: [
    { titulos: 'Pacifico', cuerpo: 'Nunito' },
    { titulos: 'Poppins', cuerpo: 'Nunito' },
  ],
  elegante: [
    { titulos: 'Playfair Display', cuerpo: 'Raleway' },
    { titulos: 'DM Serif Display', cuerpo: 'Lora' },
  ],
  serio: [
    { titulos: 'Libre Baskerville', cuerpo: 'Inter' },
    { titulos: 'Inter', cuerpo: 'Inter' },
  ],
  sencillo: [
    { titulos: 'Inter', cuerpo: 'Inter' },
    { titulos: 'Raleway', cuerpo: 'Inter' },
  ],
  calido: [
    { titulos: 'Fraunces', cuerpo: 'Nunito' },
    { titulos: 'Caveat', cuerpo: 'Nunito' },
  ],
  moderno: [
    { titulos: 'Montserrat', cuerpo: 'Inter' },
    { titulos: 'Bebas Neue', cuerpo: 'Montserrat' },
  ],
};

const OTRAS_LETRAS: KitMarca['tipografias'][] = [
  { titulos: 'Fraunces', cuerpo: 'Nunito' },
  { titulos: 'Montserrat', cuerpo: 'Inter' },
  { titulos: 'Playfair Display', cuerpo: 'Raleway' },
  { titulos: 'Poppins', cuerpo: 'Nunito' },
  { titulos: 'Josefin Sans', cuerpo: 'Lora' },
];

export interface PedidoVisual {
  color: ColorPedido | null;
  /** Colores que pidió quitar. */
  quitar: ColorPedido[];
  tono: TonoVisual | null;
  oscuro: boolean;
  claro: boolean;
  otraLetra: boolean;
  /** "Vuelve a mis colores", "como estaba". */
  volverASuMarca: boolean;
}

/** Lo que el dueño pidió que se note en la imagen, leído de sus palabras (sin la ronda de la Inspectora). */
export function leerPedidoVisual(texto: string | null | undefined): PedidoVisual {
  const s = sinAcentos(texto ?? '');
  let color: ColorPedido | null = null;
  const quitar: ColorPedido[] = [];
  let primero = Infinity;
  for (const c of COLORES) {
    const re = new RegExp(c.re.source, 'g');
    for (let m = re.exec(s); m; m = re.exec(s)) {
      if (negado(s, m.index)) {
        if (!quitar.includes(c)) quitar.push(c);
      } else if (m.index < primero) {
        primero = m.index;
        color = c;
      }
    }
  }
  let tono: TonoVisual | null = null;
  let posTono = Infinity;
  for (const t of TONOS) {
    const m = t.re.exec(s);
    if (m && !negado(s, m.index) && m.index < posTono) {
      posTono = m.index;
      tono = t.tono;
    }
  }
  return {
    color,
    quitar,
    tono,
    oscuro: /\b(mas oscur\w*|oscur[oa]s?|fondo negro|nocturn\w*|dark)\b/.test(s) && !/\b(menos oscur|sin oscur|no tan oscur)/.test(s),
    claro: /\b(mas clar[oa]s?|mas luminos\w*|luminos\w*|pastel\w*|colores suaves|tonos suaves|mas suaves?|mas blanc\w*|menos oscur\w*)\b/.test(s),
    otraLetra: /\b(otra|otras|cambia\w* (la |las )?|diferente|distinta)\s*(letra|letras|tipografia|tipografias|fuente)\b|\b(letra|letras|tipografia|fuente) (diferente|distinta|nueva)\b/.test(s),
    volverASuMarca: /\b(mis colores|colores de (mi|la) marca|como estaba|los de antes|colores originales)\b/.test(s) && !/\bsolo (con )?mis colores\b/.test(s),
  };
}

/* ───────────── Paleta de la versión ───────────── */

function paletaDeColor(c: ColorPedido, base: KitMarca['colores']): KitMarca['colores'] {
  const p = c.primario;
  return {
    primario: p,
    secundario: oscurecer(p, 0.62),
    acento: c.acento,
    fondo: mezclarHex('#FFFDF9', p, 0.06),
    texto: esClaro(base.texto) ? '#231F20' : mezclarHex(base.texto, oscurecer(p, 0.7), 0.4),
  };
}

function cercanos(a: string, b: string): boolean {
  const x = rgbAHsl(hexARgb(normalizarHex(a)));
  const y = rgbAHsl(hexARgb(normalizarHex(b)));
  const d = Math.min(Math.abs(x.h - y.h), 360 - Math.abs(x.h - y.h));
  return d < 28 && x.s > 0.15 && y.s > 0.15;
}

function ajustarPaleta(colores: KitMarca['colores'], pv: PedidoVisual, tono: TonoVisual | null): KitMarca['colores'] {
  let c = { ...colores };
  if (pv.oscuro) {
    c = { ...c, primario: oscurecer(c.primario, 0.3), secundario: oscurecer(c.secundario, esClaro(c.secundario) ? 0.85 : 0.45), fondo: mezclarHex(c.fondo, c.primario, 0.1) };
  } else if (pv.claro) {
    c = { ...c, primario: aclarar(c.primario, 0.18), fondo: mezclarHex('#FFFFFF', c.primario, 0.04), acento: aclarar(c.acento, 0.1) };
  }
  if (tono === 'divertido' && !pv.oscuro) {
    c = { ...c, primario: saturar(c.primario, 1.35, 0.03), acento: saturar(c.acento, 1.4, 0.02) };
  } else if (tono === 'calido' && !pv.color) {
    c = { ...c, primario: mezclarHex(c.primario, '#A0522D', 0.3), fondo: mezclarHex(c.fondo, '#F6E7D2', 0.5), acento: mezclarHex(c.acento, '#E0A458', 0.35) };
  } else if ((tono === 'sencillo' || tono === 'serio') && !pv.color) {
    c = { ...c, acento: saturar(c.acento, 0.75), fondo: mezclarHex(c.fondo, '#FFFFFF', 0.6) };
  }
  return c;
}

/* ───────────── Composición de la semana ───────────── */

/** Tono del fondo de cada variante de cada plantilla del motor (server/render/plantillas.ts). */
export const SUPERFICIE_DE: Record<string, Superficie[]> = {
  tipografia: ['primario', 'claro', 'oscuro', 'suave', 'oscuro'],
  foto_franja: ['primario', 'oscuro', 'claro'],
  foto_marco: ['claro', 'suave', 'primario'],
  cita: ['claro', 'primario', 'oscuro'],
  tip: ['claro', 'primario', 'oscuro', 'suave'],
  promocion: ['primario', 'oscuro', 'claro'],
  antes_despues: ['claro', 'primario', 'suave'],
  fecha_horario: ['claro', 'primario', 'oscuro'],
};

/** Ritmo de fondos de la semana, día por día: lo que hace que la cuadrícula del perfil se vea de un negocio y no de otro. */
const RITMOS: Record<Familia, Superficie[][]> = {
  alterna: [
    ['primario', 'claro', 'oscuro', 'suave', 'primario', 'claro', 'oscuro'],
    ['oscuro', 'suave', 'primario', 'claro', 'oscuro', 'primario', 'claro'],
  ],
  intensa: [
    ['primario', 'suave', 'primario', 'claro', 'primario', 'oscuro', 'primario'],
    ['primario', 'claro', 'primario', 'oscuro', 'primario', 'suave', 'primario'],
  ],
  luminosa: [
    ['claro', 'suave', 'claro', 'oscuro', 'claro', 'suave', 'primario'],
    ['suave', 'claro', 'primario', 'claro', 'suave', 'claro', 'oscuro'],
  ],
  nocturna: [
    ['oscuro', 'claro', 'oscuro', 'primario', 'oscuro', 'suave', 'oscuro'],
    ['oscuro', 'primario', 'oscuro', 'claro', 'oscuro', 'primario', 'oscuro'],
  ],
};

const FAMILIAS: Familia[] = ['alterna', 'intensa', 'luminosa', 'nocturna'];

/** Si la plantilla no tiene el fondo que toca, el más parecido (así dos imágenes seguidas no salen las dos oscuras). */
const PARECIDO: Record<Superficie, Superficie> = { suave: 'claro', claro: 'suave', primario: 'oscuro', oscuro: 'primario' };

/** Familia que pide un tono (al rehacer con pedido). */
function familiaDeTono(tono: TonoVisual | null, pv: PedidoVisual, anterior: Familia | null): Familia | null {
  if (pv.oscuro) return 'nocturna';
  if (pv.claro) return 'luminosa';
  const opciones: Record<TonoVisual, Familia[]> = {
    divertido: ['intensa', 'alterna'],
    elegante: ['nocturna', 'luminosa'],
    serio: ['luminosa', 'nocturna'],
    sencillo: ['luminosa', 'alterna'],
    calido: ['alterna', 'intensa'],
    moderno: ['nocturna', 'intensa'],
  };
  if (!tono) return null;
  const lista = opciones[tono];
  return lista.find((f) => f !== anterior) ?? lista[0];
}

/** La familia que va con el negocio la primera vez: por sus letras, su estilo y su giro (con un toque del nombre). */
function familiaDelNegocio(kit: KitMarca, giro: string, semilla: number): Familia {
  const t = sinAcentos(`${kit.tipografias.titulos} ${kit.estiloVisual ?? ''} ${kit.voz?.tono ?? ''}`);
  const g = sinAcentos(giro);
  const pesos: Record<Familia, number> = { alterna: 1, intensa: 1, luminosa: 1, nocturna: 1 };
  if (/playfair|dm serif|baskerville|lora|elegan|sofistic|minimal|lujo/.test(t)) {
    pesos.luminosa += 2;
    pesos.nocturna += 2;
  }
  if (/pacifico|caveat|quicksand|nunito|poppins|pixel|alegre|divertid|jugueton|cercan/.test(t)) pesos.intensa += 3;
  if (/bebas|oswald|montserrat|moderno|urbano|fuerte|industrial/.test(t)) {
    pesos.nocturna += 2;
    pesos.alterna += 1;
  }
  if (/pastel|reposter|dulce|helad|cafe|flor|regalo|fiesta|infantil|juguet|mascota/.test(g)) pesos.intensa += 2;
  if (/taller|bici|mecan|barber|gimnas|tatu|herrer|carpint|construc|imprenta|3d/.test(g)) pesos.nocturna += 2;
  if (/consultor|despacho|contab|abogad|clinic|dental|medic|psicolog|salud|spa|estetic|joyer|boda/.test(g)) pesos.luminosa += 2;
  if (/maquila|textil|fabrica|industria|empresa|logistic/.test(g)) pesos.alterna += 2;
  const total = FAMILIAS.reduce((s, f) => s + pesos[f], 0);
  let r = azar(semilla)() * total;
  for (const f of FAMILIAS) {
    r -= pesos[f];
    if (r < 0) return f;
  }
  return 'alterna';
}

/**
 * Elige plantilla y variante para cada día. `opciones[i]` = las plantillas que sirven para el propósito de ese día
 * (por ejemplo, el consejo solo va en `tip`). Busca el fondo que toca según el ritmo de la familia y no repite el mismo
 * diseño dos veces en la semana.
 */
/**
 * Textura de fondo del motor (E4, 09:53): `Math.floor(variante / 10) % 4` → 0 nada, 1 círculo grande, 2 banda diagonal,
 * 3 marco fino. Cada familia prefiere las suyas. La composición sigue siendo `variante % n` (igual que antes), así que si
 * el motor no trae texturas, la imagen sale con la composición correcta y sin textura.
 */
const TEXTURAS_DE: Record<Familia, number[]> = {
  alterna: [0, 1, 2, 3],
  intensa: [1, 2, 1, 0],
  luminosa: [0, 3, 0, 3],
  nocturna: [2, 3, 0, 2],
};

/** Mismo cálculo que `varianteCon` del motor: `v % n === composicion` y `floor(v / 10) % 4 === textura`. */
export function varianteDe(plantilla: string, composicion: number, textura: number): number {
  const n = SUPERFICIE_DE[plantilla]?.length ?? 3;
  const comp = ((Math.trunc(composicion) % n) + n) % n;
  const base = 10 * (((Math.trunc(textura) % 4) + 4) % 4);
  return base + ((comp - (base % n) + n) % n);
}

/** La composición (sin la textura) de una variante. */
export function composicionDeVariante(plantilla: string, variante: number): number {
  const n = SUPERFICIE_DE[plantilla]?.length ?? 3;
  return ((Math.trunc(variante) % n) + n) % n;
}

export function elegirDisenos(opciones: string[][], familia: Familia, semilla: number): Diseno[] {
  const rnd = azar(semilla ^ 0x9e3779b9);
  const ritmos = RITMOS[familia];
  const ritmo = ritmos[Math.floor(rnd() * ritmos.length) % ritmos.length];
  const usados = new Set<string>();
  return opciones.map((lista, i) => {
    const quiere = ritmo[i % ritmo.length];
    const todos: Diseno[] = lista.flatMap((plantilla) => (SUPERFICIE_DE[plantilla] ?? ['claro']).map((_, variante) => ({ plantilla, variante })));
    const libres = todos.filter((d) => !usados.has(`${d.plantilla}:${d.variante}`));
    const base = libres.length > 0 ? libres : todos;
    const conTono = base.filter((d) => SUPERFICIE_DE[d.plantilla]?.[d.variante] === quiere);
    const conParecido = base.filter((d) => SUPERFICIE_DE[d.plantilla]?.[d.variante] === PARECIDO[quiere]);
    const pool = conTono.length > 0 ? conTono : conParecido.length > 0 ? conParecido : base;
    const elegido = pool[Math.floor(rnd() * pool.length) % pool.length] ?? { plantilla: lista[0] ?? 'tipografia', variante: 0 };
    usados.add(`${elegido.plantilla}:${elegido.variante}`);
    const texturas = TEXTURAS_DE[familia] ?? TEXTURAS_DE.alterna;
    const textura = texturas[Math.floor(rnd() * texturas.length) % texturas.length];
    return { plantilla: elegido.plantilla, variante: varianteDe(elegido.plantilla, elegido.variante, textura) };
  });
}

/**
 * Diseño para una sola imagen de una serie (anuncio 1, 2, 3; historia 1, 2, 3): el fondo sigue el ritmo de la familia
 * en esa posición y la variante sale de la semilla. Así cada negocio y cada versión cambian sin repetir la misma maqueta.
 */
export function disenoPara(opciones: string[], d: Pick<DireccionVisual, 'familia' | 'semilla'>, posicion: number): Diseno {
  const ritmos = RITMOS[d.familia] ?? RITMOS.alterna;
  const ritmo = ritmos[d.semilla % ritmos.length];
  const quiere = ritmo[posicion % ritmo.length];
  const todos: Diseno[] = opciones.flatMap((plantilla) => (SUPERFICIE_DE[plantilla] ?? ['claro']).map((_, variante) => ({ plantilla, variante })));
  const conTono = todos.filter((x) => SUPERFICIE_DE[x.plantilla]?.[x.variante] === quiere);
  const conParecido = todos.filter((x) => SUPERFICIE_DE[x.plantilla]?.[x.variante] === PARECIDO[quiere]);
  const pool = conTono.length > 0 ? conTono : conParecido.length > 0 ? conParecido : todos;
  const rnd = azar((d.semilla + Math.imul(posicion + 1, 7919)) >>> 0);
  const elegido = pool[Math.floor(rnd() * pool.length) % pool.length] ?? { plantilla: opciones[0] ?? 'tipografia', variante: 0 };
  const texturas = TEXTURAS_DE[d.familia] ?? TEXTURAS_DE.alterna;
  const textura = texturas[Math.floor(rnd() * texturas.length) % texturas.length];
  return { plantilla: elegido.plantilla, variante: varianteDe(elegido.plantilla, elegido.variante, textura) };
}

/** Cuántos días quedaron con la misma composición que antes (la textura sola no cuenta como cambio). */
export function diasIguales(a: Diseno[], b: Diseno[] | null | undefined): number {
  if (!Array.isArray(b)) return 0;
  return a.filter((d, i) => b[i] && b[i].plantilla === d.plantilla && composicionDeVariante(d.plantilla, b[i].variante) === composicionDeVariante(d.plantilla, d.variante)).length;
}

/* ───────────── Entrada ───────────── */

function guardadaDe(ctx: ContextoConstruccion): (Partial<DireccionGuardada> & { composicion?: Diseno[] }) | null {
  const c = ctx.anterior?.contenido as { direccion?: Partial<DireccionGuardada>; composicion?: Diseno[] } | null | undefined;
  if (!c || typeof c !== 'object') return null;
  return { ...(c.direccion ?? {}), composicion: Array.isArray(c.composicion) ? c.composicion : undefined };
}

/**
 * La dirección visual de esta versión. `clave` separa entregables (semana 1, historias, anuncios) para que no salgan
 * con la misma composición entre sí.
 */
export function direccionVisual(ctx: ContextoConstruccion, clave = ''): DireccionVisual {
  const pedido = pedidoDelDueno(ctx.instruccion);
  const pv = leerPedidoVisual(pedido);
  const antes = guardadaDe(ctx);
  const n = ctx.negocio;
  const identidad = `${n.nombre ?? ''}|${n.giro ?? ''}|${n.ciudad ?? ''}|${n.perfil?.queVende ?? ''}|${clave}`;
  // Si solo eligió una opción ("Solo mis colores", "Con ilustraciones"), cambia eso y nada más: misma composición.
  const mantenerComposicion = !!ctx.opcionElegida && !pedido && antes?.semilla != null && !!antes?.familia;
  // La primera versión depende solo del negocio; cada versión nueva se mueve.
  const semilla = mantenerComposicion ? (antes?.semilla as number) : (hashTexto(identidad) + Math.imul(Math.max(0, (ctx.version ?? 1) - 1), 0x2f6b4f)) >>> 0;

  // Colores: lo que pidió ahora; si no, lo que pidió antes (se recuerda); "vuelve a mis colores" lo quita.
  const cambios: string[] = [];
  let colores: KitMarca['colores'] | null = pv.volverASuMarca ? null : (antes?.colores ?? null);
  const tono: TonoVisual | null = pv.tono ?? (pv.volverASuMarca ? null : (antes?.tono ?? null));
  if (pv.color) {
    colores = paletaDeColor(pv.color, ctx.kit.colores);
    cambios.push(pv.color.nombre);
  } else if (pv.quitar.length > 0) {
    const actual = colores ?? ctx.kit.colores;
    if (pv.quitar.some((q) => cercanos(q.primario, actual.primario))) {
      // Quitó el color de base: primero el acento de su propia marca (si es un color de verdad y no el que quitó); si no,
      // otro de la lista, estable para el negocio.
      const otros = COLORES.filter((c) => !pv.quitar.includes(c) && !['negro', 'tonos grises'].includes(c.nombre) && !cercanos(c.primario, actual.primario));
      const acento = rgbAHsl(hexARgb(normalizarHex(actual.acento)));
      const deSuAcento =
        acento.s > 0.25 && !pv.quitar.some((q) => cercanos(q.primario, actual.acento))
          ? otros.filter((c) => cercanos(c.primario, actual.acento) || cercanos(c.acento, actual.acento)).find((c) => cercanos(c.primario, actual.acento))
          : undefined;
      const c = deSuAcento ?? otros[semilla % otros.length];
      colores = paletaDeColor(c, ctx.kit.colores);
      cambios.push(`sin ${pv.quitar[0].nombre.replace('tonos ', '')}: ${c.nombre}`);
    }
  }
  if (pv.oscuro || pv.claro || (pv.tono && ['divertido', 'calido', 'sencillo', 'serio'].includes(pv.tono))) {
    const ajustada = ajustarPaleta(colores ?? ctx.kit.colores, pv, pv.tono);
    if (JSON.stringify(ajustada) !== JSON.stringify(colores ?? ctx.kit.colores)) {
      colores = ajustada;
      if (pv.oscuro) cambios.push('más oscuro');
      else if (pv.claro) cambios.push('más claro');
    }
  }

  // Letras: por el tono que pidió, o "otra letra"; si no, las que ya se le habían cambiado.
  let tipografias: KitMarca['tipografias'] | null = pv.volverASuMarca ? null : (antes?.tipografias ?? null);
  const actuales = tipografias ?? ctx.kit.tipografias;
  if (pv.tono) {
    const lista = LETRAS[pv.tono];
    tipografias = lista.find((l) => l.titulos !== actuales.titulos) ?? lista[0];
    const dicho = TONOS.find((t) => t.tono === pv.tono)?.dicho;
    if (dicho) cambios.push(dicho);
  } else if (pv.otraLetra) {
    const lista = OTRAS_LETRAS.filter((l) => l.titulos !== actuales.titulos && l.titulos !== ctx.kit.tipografias.titulos);
    tipografias = lista[semilla % lista.length] ?? OTRAS_LETRAS[0];
    cambios.push('otra letra');
  }

  // Familia de composición: la que pide el tono; sin pedido, la del negocio la primera vez y otra distinta al rehacer.
  const anteriorFamilia = (antes?.familia as Familia | undefined) ?? null;
  const familiaDelPedido = familiaDeTono(pv.tono, pv, anteriorFamilia);
  let familia: Familia =
    (mantenerComposicion ? anteriorFamilia : null) ??
    familiaDelPedido ??
    (ctx.anterior && anteriorFamilia ? FAMILIAS.filter((f) => f !== anteriorFamilia)[semilla % 3] : familiaDelNegocio(ctx.kit, `${n.giro ?? ''} ${n.perfil?.queVende ?? ''}`, semilla));
  if (!FAMILIAS.includes(familia)) familia = 'alterna';

  const kit: KitMarca = {
    ...ctx.kit,
    colores: colores ?? ctx.kit.colores,
    tipografias: tipografias ?? ctx.kit.tipografias,
  };
  return { familia, semilla, tono, colores, tipografias, kit, cambios, mantenerComposicion, familiaFija: mantenerComposicion || familiaDelPedido != null };
}

/**
 * Composición de la semana (o de cualquier serie de imágenes). Si hay versión anterior, se asegura de que se note
 * distinta: que cambie el primer día (lo primero que se ve) y al menos la mitad de los días. Prueba otras semillas y,
 * si el dueño no pidió un tono, otras familias. Deja en `d` la familia y la semilla que quedaron (para guardarlas).
 */
export function composicionDe(ctx: ContextoConstruccion, d: DireccionVisual, opciones: string[][]): Diseno[] {
  const guardada = guardadaDe(ctx);
  const previa = guardada?.composicion ?? null;
  const primera = elegirDisenos(opciones, d.familia, d.semilla);
  if (!previa || d.mantenerComposicion) return primera;
  const minimo = Math.ceil(opciones.length / 2);
  const peso = (c: Diseno[]) => diasIguales(c, previa) + (diasIguales(c.slice(0, 1), previa.slice(0, 1)) > 0 ? 1.5 : 0);
  const basta = (c: Diseno[]) => opciones.length - diasIguales(c, previa) >= minimo && diasIguales(c.slice(0, 1), previa.slice(0, 1)) === 0;
  const familias = d.familiaFija ? [d.familia] : [d.familia, ...FAMILIAS.filter((f) => f !== d.familia && f !== guardada?.familia)];
  let mejor = { c: primera, f: d.familia, s: d.semilla, p: peso(primera) };
  buscar: for (const f of familias) {
    for (let k = 0; k <= 10; k++) {
      const semilla = (d.semilla + k * 7919) >>> 0;
      const c = k === 0 && f === d.familia ? primera : elegirDisenos(opciones, f, semilla);
      const p = peso(c);
      if (p < mejor.p) mejor = { c, f, s: semilla, p };
      if (basta(c)) {
        mejor = { c, f, s: semilla, p };
        break buscar;
      }
    }
  }
  d.familia = mejor.f;
  d.semilla = mejor.s;
  return mejor.c;
}

/** Aviso para la ficha cuando lo que pidió cambió las imágenes (null si no pidió nada de cómo se ve). */
export function avisoDeCambios(d: DireccionVisual): string | null {
  return d.cambios.length > 0 ? `Cambié las imágenes como me pediste: ${d.cambios.join(', ')}. Tu logo y tus datos siguen igual.` : null;
}

/** Lo que se guarda en el contenido para la próxima versión. */
export function direccionParaGuardar(d: DireccionVisual): DireccionGuardada {
  return { familia: d.familia, semilla: d.semilla, tono: d.tono, colores: d.colores, tipografias: d.tipografias };
}
