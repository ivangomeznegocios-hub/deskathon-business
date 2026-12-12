/**
 * Base compartida de las plantillas (carril E): medidas por formato con zonas seguras, superficies de
 * color con contraste comprobado, firma (logo o nombre), botón con flecha dibujada, etiquetas y la
 * ranura de foto o arte. Todo el texto pasa por `ajustarTexto`: nada se sale de su caja.
 */
import type { FormatoImagen, KitMarca, PeticionPlantilla } from '../tipos';
import { reconocerArte, arteSvg, type PaletaArte } from './arte';
import {
  asegurarContraste,
  contraste,
  esClaro,
  luminancia,
  mezclarHex,
  oscurecer,
  sanearColoresKit,
  textoSobre,
} from './color';
import { resolverFuente, resolverFuenteCuerpo, type InfoFuente } from './fuentes';
import { giroSeguroDe, type Giro } from './giros';
import { iconoDocumento, type NombreIcono } from './iconos';
import { bytesADataUri, div, img, svgADataUri, type Estilo, type NodoSatori } from './nodos';
import { svgAPng } from './svg';
import { ajustarTexto, fuenteTieneCaracter, nodoTexto, type OpcionesAjuste, type TextoAjustado } from './texto';

export const DIMENSIONES: Record<FormatoImagen, { ancho: number; alto: number }> = {
  cuadrado: { ancho: 1080, alto: 1080 },
  vertical: { ancho: 1080, alto: 1350 },
  historia: { ancho: 1080, alto: 1920 },
  horizontal: { ancho: 1200, alto: 628 },
  portada: { ancho: 1640, alto: 624 },
};

/* ═══════════════════════════ Paleta y superficies ═══════════════════════════ */

export interface Paleta {
  primario: string;
  secundario: string;
  acento: string;
  fondo: string;
  texto: string;
  /** Texto principal sobre el fondo claro (≥ 7:1). */
  tinta: string;
  /** Fondo claro apenas teñido del primario. */
  suave: string;
  /** Superficie oscura de la marca. */
  oscuro: string;
  /** Primario con al menos 3:1 sobre el fondo (títulos grandes y adornos). */
  primarioLegible: string;
  /** Primario como fondo de texto blanco (≥ 4.5:1) o el original si es claro. */
  primarioBloque: string;
}

export function prepararPaleta(kit: KitMarca): Paleta {
  const c = sanearColoresKit(kit.colores);
  const oscuro = luminancia(c.secundario) < 0.06 ? c.secundario : mezclarHex(oscurecer(c.primario, 0.62), c.secundario, 0.25);
  let primarioBloque = c.primario;
  if (!esClaro(c.primario) && contraste('#FFFFFF', c.primario) < 4.5) {
    for (let k = 1; k <= 8 && contraste('#FFFFFF', primarioBloque) < 4.5; k++) primarioBloque = oscurecer(c.primario, k * 0.06);
  }
  return {
    ...c,
    tinta: asegurarContraste(c.texto, c.fondo, 7),
    suave: mezclarHex(c.fondo, c.primario, 0.07),
    oscuro: luminancia(oscuro) < 0.05 ? oscuro : oscurecer(oscuro, 0.35),
    primarioLegible: asegurarContraste(c.primario, c.fondo, 3),
    primarioBloque,
  };
}

export type Tono = 'claro' | 'suave' | 'primario' | 'oscuro';

export interface Superficie {
  tono: Tono;
  fondo: string;
  /** Texto principal. */
  tinta: string;
  /** Texto secundario (≥ 4.5:1). */
  apoyo: string;
  /** Color de énfasis: etiquetas, comillas, numerales (≥ 3:1). */
  enfasis: string;
  /** Detalle decorativo suave (círculos, líneas). */
  detalle: string;
  boton: { bg: string; fg: string };
  /** ¿El logo va en blanco? */
  logoBlanco: boolean;
}

function legibleSobre(color: string, fondo: string, minimo: number): string {
  return asegurarContraste(color, fondo, minimo);
}

export function superficie(p: Paleta, tono: Tono): Superficie {
  if (tono === 'claro' || tono === 'suave') {
    const fondo = tono === 'claro' ? p.fondo : p.suave;
    const tinta = asegurarContraste(p.tinta, fondo, 7);
    const botonBg = p.primarioBloque;
    return {
      tono,
      fondo,
      tinta,
      apoyo: legibleSobre(mezclarHex(tinta, fondo, 0.22), fondo, 4.6),
      enfasis: legibleSobre(p.primario, fondo, 3),
      detalle: mezclarHex(fondo, p.primario, 0.16),
      boton: { bg: botonBg, fg: textoSobre(botonBg, ['#FFFFFF', p.tinta], 4.5) },
      logoBlanco: false,
    };
  }
  if (tono === 'primario') {
    const fondo = p.primarioBloque;
    const tinta = textoSobre(fondo, ['#FFFFFF', p.tinta, '#111111'], 4.5);
    const tintaEsBlanca = tinta === '#FFFFFF';
    const acentoOk = contraste(p.acento, fondo) >= 2.6;
    const botonBg = tintaEsBlanca ? p.fondo : p.oscuro;
    return {
      tono,
      fondo,
      tinta,
      // Blanco suavizado solo si sobra contraste; si el primario va justo, el párrafo va en blanco pleno.
      apoyo: tintaEsBlanca ? (contraste('#FFFFFF', fondo) >= 7 ? 'rgba(255,255,255,0.86)' : '#FFFFFF') : legibleSobre(mezclarHex(tinta, fondo, 0.15), fondo, 4.5),
      enfasis: acentoOk ? p.acento : tinta,
      detalle: tintaEsBlanca ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)',
      boton: { bg: botonBg, fg: textoSobre(botonBg, [p.primarioBloque, p.tinta, '#FFFFFF'], 4.5) },
      logoBlanco: tintaEsBlanca,
    };
  }
  const fondo = p.oscuro;
  const tinta = textoSobre(fondo, ['#FFFFFF', p.fondo], 7);
  const enfasis = contraste(p.acento, fondo) >= 3 ? p.acento : legibleSobre(mezclarHex(p.primario, '#FFFFFF', 0.35), fondo, 3);
  const botonBg = contraste(p.acento, fondo) >= 2.2 ? p.acento : p.fondo;
  return {
    tono,
    fondo,
    tinta,
    apoyo: 'rgba(255,255,255,0.8)',
    enfasis,
    detalle: 'rgba(255,255,255,0.08)',
    boton: { bg: botonBg, fg: textoSobre(botonBg, [p.oscuro, '#1A1618', '#FFFFFF'], 4.5) },
    logoBlanco: true,
  };
}

/* ═══════════════════════════ Logo ═══════════════════════════ */

export interface LogoListo {
  color: string;
  /**
   * Versiones en blanco por color de fondo (solo para logos hechos aquí, que se pueden pasar a una
   * tinta sin perder forma: los huecos de los íconos son máscaras y lo "calado" se pinta del fondo).
   */
  blanco: Map<string, string> | null;
  /** Ancho ÷ alto. */
  aspecto: number;
}

const cacheLogos = new Map<string, LogoListo | null>();

function aspectoSvg(svg: string): number {
  const vb = svg.match(/viewBox\s*=\s*"([-\d.\s,]+)"/i);
  if (vb) {
    const n = vb[1].split(/[\s,]+/).map(Number);
    if (n.length === 4 && n[2] > 0 && n[3] > 0) return n[2] / n[3];
  }
  const w = Number(svg.match(/\bwidth\s*=\s*"([\d.]+)/i)?.[1]);
  const h = Number(svg.match(/\bheight\s*=\s*"([\d.]+)/i)?.[1]);
  return w > 0 && h > 0 ? w / h : 2.2;
}

function pintar(svg: string, color: string): string {
  return svg
    .replace(/(fill|stroke|stop-color)\s*=\s*"(?!none|url\()[^"]*"/gi, `$1="${color}"`)
    .replace(/(fill|stroke|stop-color)\s*:\s*(?!none|url\()[^;"]+/gi, `$1:${color}`);
}

/**
 * Pasa el logo a una sola tinta. Lo marcado con <!--hueco--> toma el color del fondo donde va
 * (p. ej. el ícono calado de una insignia) y las máscaras se conservan tal cual.
 */
export function logoAMono(svg: string, color: string, hueco = 'none'): string {
  const mascaras = svg.match(/<mask\b[\s\S]*?<\/mask>/gi) ?? [];
  const partes = svg.split(/<!--hueco-->|<!--\/hueco-->/);
  const pintado = partes.map((parte, i) => (i % 2 === 1 ? pintar(parte, hueco) : pintar(parte, color))).join('');
  let k = 0;
  return pintado.replace(/<mask\b[\s\S]*?<\/mask>/gi, () => mascaras[k++] ?? '');
}

/**
 * Versión reducida para la firma de las plantillas: sin la línea de apoyo ("PASTELERÍA · PUEBLA"), que en chico queda
 * de 4 px y no se lee. Solo aplica a logos dibujados por Marca que traen `<!--apoyo-->` y `data-caja-sin-apoyo`
 * (el recuadro sin esa línea); cualquier otro SVG se queda igual.
 */
export function logoSinApoyo(svg: string): string {
  if (!svg.includes('<!--apoyo-->')) return svg;
  const caja = /data-caja-sin-apoyo="([^"]+)"/.exec(svg)?.[1]?.trim().split(/\s+/).map(Number);
  if (!caja || caja.length !== 4 || !caja.every((n) => Number.isFinite(n)) || caja[2] <= 0 || caja[3] <= 0) return svg;
  const [x, y, w, h] = caja;
  return svg
    .replace(/<!--apoyo-->[\s\S]*?<!--\/apoyo-->/g, '')
    .replace(/<g data-sin-apoyo-dy="(-?[\d.]+)">/g, (_m, dy: string) => `<g transform="translate(0 ${dy})">`)
    .replace(/<svg\b[^>]*>/, (inicio) =>
      inicio
        .replace(/\swidth="[^"]*"/, ` width="${Math.ceil(w)}"`)
        .replace(/\sheight="[^"]*"/, ` height="${Math.ceil(h)}"`)
        .replace(/\sviewBox="[^"]*"/, ` viewBox="${x} ${y} ${w} ${h}"`),
    );
}

export async function prepararLogo(svgCompleto: string | null | undefined, fondosOscuros: string[] = []): Promise<LogoListo | null> {
  if (!svgCompleto || !svgCompleto.includes('<svg')) return null;
  const svg = logoSinApoyo(svgCompleto);
  const clave = `${fondosOscuros.join(',')}|${svg}`;
  if (cacheLogos.has(clave)) return cacheLogos.get(clave) ?? null;
  let listo: LogoListo | null = null;
  try {
    const aspecto = Math.min(6, Math.max(0.4, aspectoSvg(svg)));
    const anchoPx = Math.round(Math.min(1400, Math.max(320, 260 * aspecto)));
    const color = bytesADataUri(await svgAPng(svg, anchoPx), 'image/png');
    let blanco: Map<string, string> | null = null;
    if (/data-deskant\s*=\s*"logo"/.test(svg)) {
      blanco = new Map();
      const conHueco = svg.includes('<!--hueco-->');
      for (const fondo of conHueco ? fondosOscuros : fondosOscuros.slice(0, 1)) {
        const uri = bytesADataUri(await svgAPng(logoAMono(svg, '#FFFFFF', fondo), anchoPx), 'image/png');
        if (conHueco) blanco.set(fondo, uri);
        else for (const f of fondosOscuros) blanco.set(f, uri);
      }
      if (blanco.size === 0) blanco = null;
    }
    listo = { color, blanco, aspecto };
  } catch {
    listo = null;
  }
  if (cacheLogos.size > 40) cacheLogos.delete(cacheLogos.keys().next().value as string);
  cacheLogos.set(clave, listo);
  return listo;
}

/* ═══════════════════════════ Contexto de una pieza ═══════════════════════════ */

export interface Margenes {
  arriba: number;
  abajo: number;
  izq: number;
  der: number;
}

export interface Contexto {
  formato: FormatoImagen;
  W: number;
  H: number;
  /** Formatos apaisados (horizontal y portada). */
  ancho: boolean;
  historia: boolean;
  /** Unidad de escala: 1 en 1080 px de lado corto. */
  u: number;
  m: Margenes;
  paleta: Paleta;
  titulos: InfoFuente;
  cuerpo: InfoFuente;
  interTitulo: number;
  nombre: string;
  titulo: string;
  texto: string;
  etiqueta: string;
  llamada: string;
  variante: number;
  logo: LogoListo | null;
  /** Foto real del negocio (data URI) o null. */
  foto: string | null;
  /** Arte de ambientación a dibujar con los colores de la marca cuando no hay foto real. */
  arte: { giro: string | null; indice: number };
  giro: Giro | null;
  paletaArte: PaletaArte;
}

function mimeDe(bytes: Uint8Array, sugerido?: string): string {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return 'image/png';
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'image/jpeg';
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57) return 'image/webp';
  if (bytes[0] === 0x47 && bytes[1] === 0x49) return 'image/gif';
  return sugerido && /^image\//.test(sugerido) ? sugerido.replace('image/jpg', 'image/jpeg') : 'image/jpeg';
}

function interlineadoTitulo(f: InfoFuente): number {
  switch (f.estilo) {
    case 'display':
      return 1.02;
    case 'manuscrita':
      return 1.28;
    case 'pixel':
      return 1.15;
    case 'serif':
      return 1.1;
    default:
      return 1.08;
  }
}

function sinComillas(t: string): string {
  return t.replace(/^\s*["“”«»']+\s*/, '').replace(/\s*["“”«»']+\s*$/, '').trim();
}

export async function prepararContexto(p: PeticionPlantilla): Promise<Contexto> {
  const dims = DIMENSIONES[p.formato] ?? DIMENSIONES.cuadrado;
  const W = dims.ancho;
  const H = dims.alto;
  const ancho = W > H * 1.15;
  const historia = p.formato === 'historia';
  // Escala de lectura: la portada se ve a la mitad de su tamaño y la horizontal a ~45 %, por eso su letra es mayor.
  const u = p.formato === 'portada' ? 0.92 : p.formato === 'horizontal' ? 0.8 : Math.min(W, H) / 1080;
  const m: Margenes =
    p.formato === 'historia'
      ? { arriba: 250, abajo: 300, izq: 88, der: 88 }
      : p.formato === 'vertical'
        ? { arriba: 92, abajo: 92, izq: 84, der: 84 }
        : p.formato === 'horizontal'
          ? { arriba: 52, abajo: 52, izq: 60, der: 60 }
          : p.formato === 'portada'
            ? { arriba: 64, abajo: 64, izq: 300, der: 300 }
            : { arriba: 84, abajo: 84, izq: 84, der: 84 };
  const paleta = prepararPaleta(p.kit);
  const titulos = resolverFuente(p.kit.tipografias?.titulos, 'Plus Jakarta Sans');
  const cuerpo = resolverFuenteCuerpo(p.kit.tipografias?.cuerpo);
  // Sin nombre real (vacío o el genérico "Tu negocio") la firma no escribe ningún nombre: nunca se inventa uno.
  const nombreKit = p.kit.nombre?.trim() ?? '';
  const nombre = /^tu negocio$/i.test(nombreKit) ? '' : nombreKit;
  const kit = p.kit;
  const hayFoto = p.foto && p.foto.byteLength > 0;
  const conocido = hayFoto ? reconocerArte(p.foto) : null;
  // El estilo visual va primero: la paleta le pone el giro al frente ("tecnología · …"), y el nombre puede engañar
  // ("Clínica del Celular" no es salud).
  // La marca manda: solo si ella no dice el giro se busca en la etiqueta y el título (el texto largo no cuenta: «también
  // en el celular» ponía un chip de computadora en la muestra de una venta de miel).
  const giro = giroSeguroDe(kit.estiloVisual, kit.nombre, kit.eslogan) ?? giroSeguroDe(p.etiqueta, p.titulo);
  const foto = hayFoto && !conocido ? bytesADataUri(p.foto as Uint8Array, mimeDe(p.foto as Uint8Array, p.fotoMime)) : null;
  return {
    formato: p.formato,
    W,
    H,
    ancho,
    historia,
    u,
    m,
    paleta,
    titulos,
    cuerpo,
    interTitulo: interlineadoTitulo(titulos),
    nombre,
    titulo: sinComillas(p.titulo?.trim() || kit.eslogan?.trim() || nombre || ' '),
    texto: p.texto?.trim() ?? '',
    etiqueta: p.etiqueta?.trim() ?? '',
    llamada: p.llamada?.trim() ?? '',
    variante: Math.abs(Math.trunc(p.variante ?? 0)),
    logo: await prepararLogo(kit.logo?.svg, [paleta.primarioBloque, paleta.oscuro]),
    foto,
    arte: conocido ? { giro: conocido.giro === 'general' ? giro?.clave ?? null : conocido.giro, indice: conocido.indice } : { giro: giro?.clave ?? null, indice: Math.abs(Math.trunc(p.variante ?? 0)) },
    giro,
    paletaArte: { fondo: paleta.fondo, primario: paleta.primario, secundario: paleta.secundario, acento: paleta.acento },
  };
}

/* ═══════════════════════════ Texto ═══════════════════════════ */

export function ajustarTitulo(c: Contexto, texto: string, anchoMax: number, altoMax: number, tamMax: number, extra: Partial<OpcionesAjuste> = {}): TextoAjustado {
  const display = c.titulos.estilo === 'display';
  return ajustarTexto(texto, {
    familia: c.titulos.familia,
    peso: 700,
    anchoMax,
    altoMax,
    tamMax,
    tamMin: Math.max(20, tamMax * 0.34),
    interlineado: c.interTitulo,
    maxLineas: 6,
    trackingEm: display ? 0.01 : -0.005,
    balancear: true,
    ...extra,
  });
}

export function ajustarCuerpo(c: Contexto, texto: string, anchoMax: number, altoMax: number, tamMax: number, extra: Partial<OpcionesAjuste> = {}): TextoAjustado {
  return ajustarTexto(texto, {
    familia: c.cuerpo.familia,
    peso: 400,
    anchoMax,
    altoMax,
    tamMax,
    tamMin: Math.max(16, tamMax * 0.72),
    interlineado: 1.36,
    maxLineas: 6,
    balancear: false,
    ...extra,
  });
}

export { nodoTexto };

/* ═══════════════════════════ Piezas ═══════════════════════════ */

export function flechaSvg(color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48"><path d="M9 24h28M27 13l11 11-11 11" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

/** Botón de llamada a la acción con flecha dibujada (no depende de que la fuente traiga "→"). */
export function boton(c: Contexto, texto: string, sup: Superficie, tam: number, anchoMax: number): { nodo: NodoSatori; alto: number; ancho: number } | null {
  if (!texto) return null;
  const flecha = Math.round(tam * 0.95);
  const padX = Math.round(tam * 1.05);
  const gap = Math.round(tam * 0.5);
  const opciones = {
    familia: c.cuerpo.familia,
    peso: 700 as const,
    anchoMax: Math.max(60, anchoMax - padX * 2 - flecha - gap),
    altoMax: tam * 2.5,
    tamMax: tam,
    tamMin: tam * 0.78,
    interlineado: 1.18,
  };
  // Un botón se ve como botón en un solo renglón: primero se prueba así (con la letra hasta 78 %) y solo si
  // no cabe se parte en dos renglones.
  let aj = ajustarTexto(texto, { ...opciones, maxLineas: 1 });
  if (aj.recortado) aj = ajustarTexto(texto, { ...opciones, maxLineas: 2 });
  const padY = Math.round(tam * 0.62);
  const alto = Math.round(aj.alto + padY * 2);
  const ancho = Math.round(aj.ancho + padX * 2 + flecha + gap);
  const nodo = div(
    {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      backgroundColor: sup.boton.bg,
      borderRadius: 999,
      paddingLeft: padX,
      paddingRight: Math.round(padX * 0.85),
      height: alto,
      flexShrink: 0,
    },
    nodoTexto(aj, { color: sup.boton.fg }),
    img(svgADataUri(flechaSvg(sup.boton.fg)), flecha, flecha, { marginLeft: gap }),
  );
  return { nodo, alto, ancho };
}

/** Etiqueta en versalitas con una rayita antes (o en píldora). */
export function etiquetaNodo(
  c: Contexto,
  texto: string,
  color: string,
  tam: number,
  anchoMax: number,
  opciones: { pildora?: { bg: string; fg: string }; raya?: boolean; centrar?: boolean } = {},
): { nodo: NodoSatori; alto: number } | null {
  if (!texto) return null;
  const aj = ajustarTexto(texto, {
    familia: c.cuerpo.familia,
    peso: 700,
    anchoMax: anchoMax - (opciones.pildora ? tam * 1.6 : 0) - (opciones.raya ? tam * 2.2 : 0),
    altoMax: tam * 1.4,
    tamMax: tam,
    tamMin: tam * 0.8,
    interlineado: 1.2,
    maxLineas: 1,
    trackingEm: 0.14,
    mayusculas: true,
  });
  if (opciones.pildora) {
    const alto = Math.round(aj.alto + tam * 0.9);
    return {
      alto,
      nodo: div(
        {
          alignSelf: opciones.centrar ? 'center' : 'flex-start',
          backgroundColor: opciones.pildora.bg,
          borderRadius: 999,
          paddingLeft: Math.round(tam * 0.8),
          paddingRight: Math.round(tam * 0.66),
          height: alto,
          alignItems: 'center',
          flexShrink: 0,
        },
        nodoTexto(aj, { color: opciones.pildora.fg }),
      ),
    };
  }
  return {
    alto: aj.alto,
    nodo: div(
      { flexDirection: 'row', alignItems: 'center', alignSelf: opciones.centrar ? 'center' : 'flex-start', flexShrink: 0 },
      opciones.raya !== false ? div({ width: Math.round(tam * 1.5), height: Math.max(2, Math.round(tam * 0.14)), backgroundColor: color, marginRight: Math.round(tam * 0.6), borderRadius: 2 }) : null,
      nodoTexto(aj, { color }),
    ),
  };
}

/** Firma de la marca: logo (en color o en blanco) o, si aún no hay logo, el nombre con la letra de títulos. */
export function firma(c: Contexto, sup: Superficie, alto: number, anchoMax: number, alinear: 'izquierda' | 'centro' | 'derecha' = 'izquierda'): { nodo: NodoSatori; ancho: number; alto: number } {
  const self = alinear === 'centro' ? 'center' : alinear === 'derecha' ? 'flex-end' : 'flex-start';
  if (c.logo) {
    // Misma presencia para cualquier forma de logo: uno apilado (emblema, sello) va más alto que uno horizontal.
    let h = alto * Math.min(1.75, Math.max(0.9, Math.sqrt(3.4 / Math.max(0.3, c.logo.aspecto))));
    let w = h * c.logo.aspecto;
    if (w > anchoMax) {
      w = anchoMax;
      h = w / c.logo.aspecto;
    }
    const blanco = sup.logoBlanco && c.logo.blanco ? c.logo.blanco.get(sup.fondo) ?? (c.logo.blanco.values().next().value as string) : null;
    if (sup.logoBlanco && !blanco) {
      // Logo ajeno que no se puede pasar a blanco: va sobre una plaquita clara.
      const pad = Math.round(alto * 0.22);
      return {
        ancho: w + pad * 2,
        alto: h + pad * 2,
        nodo: div({ alignSelf: self, backgroundColor: c.paleta.fondo, borderRadius: Math.round(alto * 0.22), padding: pad, flexShrink: 0 }, img(c.logo.color, w, h)),
      };
    }
    return { ancho: w, alto: h, nodo: div({ alignSelf: self, flexShrink: 0 }, img(blanco ?? c.logo.color, w, h)) };
  }
  if (!c.nombre) return { ancho: 0, alto: 0, nodo: div({ alignSelf: self, width: 0, height: 0 }) };
  const color = sup.tono === 'claro' || sup.tono === 'suave' ? asegurarContraste(c.paleta.primarioLegible, sup.fondo, 4.5) : sup.tinta;
  const aj = ajustarTexto(c.nombre, {
    familia: c.titulos.familia,
    peso: 700,
    anchoMax,
    altoMax: alto * 1.05,
    tamMax: alto * 0.62,
    tamMin: alto * 0.4,
    interlineado: 1.12,
    maxLineas: 2,
    trackingEm: c.titulos.estilo === 'display' ? 0.03 : 0,
  });
  return {
    ancho: aj.ancho,
    alto: aj.alto,
    nodo: div({ alignSelf: self, flexShrink: 0 }, nodoTexto(aj, { color, alinear })),
  };
}

/** Foto real (recorte tipo "cover") o arte de ambientación con los colores de la marca, al tamaño exacto. */
export function ranuraVisual(c: Contexto, w: number, h: number, estilo: Estilo = {}, desplazarArte = 0, tonoArte?: 'claro' | 'oscuro'): NodoSatori {
  const ww = Math.max(8, Math.round(w));
  const hh = Math.max(8, Math.round(h));
  if (c.foto) return img(c.foto, ww, hh, estilo);
  // Composiciones: 0 protagonista (clara), 1 patrón (oscura), 2 bodegón (clara), 3 acercamiento (oscura).
  let indice = c.arte.indice + desplazarArte;
  if (tonoArte) {
    const pares = tonoArte === 'oscuro' ? [1, 3] : [0, 2];
    indice = pares[Math.abs(indice) % 2];
  }
  const svg = arteSvg(c.arte.giro, indice, c.paletaArte, ww, hh);
  return img(svgADataUri(svg), ww, hh, estilo);
}

/** Ícono del giro como marca de agua o adorno (o null si el giro no se reconoce). */
export function iconoGiro(c: Contexto, indice: number, lado: number, colores: { a: string; b: string; mono?: string }, estilo: Estilo = {}): NodoSatori | null {
  if (!c.giro) return null;
  const nombre = c.giro.iconos[indice % c.giro.iconos.length] as NombreIcono;
  return img(svgADataUri(iconoDocumento(nombre, colores, Math.round(lado))), lado, lado, estilo);
}

/** Comillas tipográficas grandes (de la letra de títulos, o dibujadas si la letra no las trae). */
export function comillas(c: Contexto, color: string, tam: number): NodoSatori {
  if (fuenteTieneCaracter(c.titulos.familia, 700, '“')) {
    return div(
      { height: Math.round(tam * 0.62), overflow: 'hidden', flexShrink: 0 },
      div({ fontFamily: c.titulos.familia, fontWeight: 700, fontSize: Math.round(tam * 1.5), lineHeight: `${Math.round(tam * 1.55)}px`, color, marginTop: Math.round(-tam * 0.18) }, '“'),
    );
  }
  const s = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="90" viewBox="0 0 120 90"><path d="M8 88V52C8 22 22 6 48 2l4 12C36 20 30 30 30 44h20v44zM68 88V52C68 22 82 6 108 2l4 12C96 20 90 30 90 44h20v44z" fill="${color}"/></svg>`;
  return img(svgADataUri(s), Math.round(tam * 0.8), Math.round(tam * 0.6));
}

/* ═══════════════════════════ Utilidades de contenido ═══════════════════════════ */

/** "1. Escríbenos 2. Elige 3. Recoge" → ["Escríbenos", "Elige", "Recoge"]. */
export function separarPasos(texto: string): string[] | null {
  const t = texto.replace(/\s+/g, ' ').trim();
  if (!t) return null;
  const marcas = [...t.matchAll(/(?:^|\s)(\d{1,2})[.)]\s+/g)];
  if (marcas.length >= 2 && marcas[0].index === 0 && Number(marcas[0][1]) === 1) {
    const pasos: string[] = [];
    for (let i = 0; i < marcas.length; i++) {
      const ini = (marcas[i].index ?? 0) + marcas[i][0].length;
      const fin = i + 1 < marcas.length ? marcas[i + 1].index ?? t.length : t.length;
      const paso = t.slice(ini, fin).trim();
      if (paso) pasos.push(paso);
    }
    if (pasos.length >= 2) return pasos.slice(0, 5);
  }
  const porLinea = texto.split(/\n|•|·|;/).map((s) => s.replace(/^\s*[-–]\s*/, '').trim()).filter(Boolean);
  if (porLinea.length >= 2 && porLinea.length <= 5 && porLinea.every((s) => s.length <= 90)) return porLinea;
  return null;
}

/** "Antes → Después" en dos partes (o null si el texto no trae las dos). */
export function separarAntesDespues(texto: string): [string, string] | null {
  const t = texto.trim();
  const partes = t.split(/\s*(?:→|->|⟶|➜|\|)\s*|\n+/).map((s) => s.trim()).filter(Boolean);
  if (partes.length >= 2) return [partes[0], partes.slice(1).join(' ')];
  const m = t.match(/antes:?\s*(.+?)\s*[.,;]?\s*despu[eé]s:?\s*(.+)/i);
  if (m) return [m[1].trim(), m[2].trim()];
  return null;
}

/** Renglones de horario: "Lunes a viernes de 9:00 a 19:00 · Sábado 10 a 14 h" → [[días, horas], …]. */
export function separarHorario(texto: string): Array<[string, string]> {
  const hora = String.raw`\d{1,2}(?::\d{2})?\s*(?:a\.?\s?m\.?|p\.?\s?m\.?|hrs?\.?|h\b)?`;
  const rango = new RegExp(`${hora}\\s*(?:a|-|–|—|hasta)\\s*${hora}`, 'i');
  const filas = texto.split(/\n|·|;|\|/).map((s) => s.trim()).filter(Boolean);
  return filas.slice(0, 6).map((f): [string, string] => {
    const m = f.match(rango);
    if (m && m.index !== undefined && m.index > 1) {
      const dias = f.slice(0, m.index).replace(/[\s:,–—-]+$/, '').replace(/\s+de$/i, '').trim();
      if (dias.length >= 2) return [dias, f.slice(m.index).trim()];
    }
    const cerrado = f.match(/^(.*?)\s*[:,-]?\s*(cerrado|descanso)\s*\.?$/i);
    if (cerrado && cerrado[1].length >= 2) return [cerrado[1].trim(), cerrado[2].charAt(0).toUpperCase() + cerrado[2].slice(1).toLowerCase()];
    return [f, ''];
  });
}

export function hexOscuroSobre(fondo: string): boolean {
  return !esClaro(fondo);
}
