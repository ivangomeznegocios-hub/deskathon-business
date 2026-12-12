/**
 * Motor de plantillas de marca (carril E, segunda vuelta).
 *
 * 8 plantillas × 5 formatos con `satori` + `@resvg/resvg-wasm`. Reglas de diseño:
 * - Todo texto se mide con la fuente real y se ajusta a su caja (nada se desborda ni se corta a medias).
 * - Firma de la marca: el logo (en color o en blanco según el fondo) o, si aún no hay, el nombre con la
 *   letra de títulos. Nunca iniciales en un círculo.
 * - Sin foto real, la ranura de foto lleva arte ilustrado del giro con los colores de la marca.
 * - Zonas seguras: historias dejan libre arriba y abajo; portadas dejan libres orillas y esquina del perfil.
 */
import satori from 'satori';
import type { ImagenCompuesta, PeticionPlantilla } from '../tipos';
import { aclarar, asegurarContraste, contraste, esClaro, hexARgba, mezclarHex, oscurecer, textoSobre } from './color';
import { arteSvg } from './arte';
import { cargarFuentesSatori } from './fuentes';
import {
  DIMENSIONES,
  ajustarCuerpo,
  ajustarTitulo,
  boton,
  comillas,
  etiquetaNodo,
  firma,
  iconoGiro,
  prepararContexto,
  ranuraVisual,
  separarAntesDespues,
  separarHorario,
  separarPasos,
  superficie,
  type Contexto,
  type Superficie,
  type Tono,
} from './lienzo';
import { div, img, svgADataUri, type Estilo, type Hijo, type NodoSatori } from './nodos';
import { svgAJpeg, svgAPng } from './svg';
import { ajustarTexto, nodoTexto, nodoTextoResaltado, type TextoAjustado } from './texto';

export const DIMENSIONES_FORMATO = DIMENSIONES;

export interface InfoPlantilla {
  nombre: string;
  descripcion: string;
}

export const LISTA_PLANTILLAS: InfoPlantilla[] = [
  { nombre: 'foto_franja', descripcion: 'Foto protagonista con panel, velo o tarjeta de color y el mensaje encima.' },
  { nombre: 'foto_marco', descripcion: 'Foto enmarcada (arco, bloque desplazado o círculo) con aire editorial.' },
  { nombre: 'cita', descripcion: 'Frase o reseña real con comillas grandes y quién la dijo.' },
  { nombre: 'tip', descripcion: 'Consejo o pasos numerados, fáciles de leer de un vistazo.' },
  { nombre: 'promocion', descripcion: 'Invitación con sello, foto o arte y botón muy visible.' },
  { nombre: 'antes_despues', descripcion: 'Dos momentos lado a lado: antes y después.' },
  { nombre: 'fecha_horario', descripcion: 'Horario o fecha en una tarjeta tipo calendario.' },
  { nombre: 'tipografia', descripcion: 'Solo letra: título grande con un detalle de color y el ícono del giro.' },
];

/** Cuántas composiciones distintas trae cada plantilla (la plantilla usa `variante % n`). */
export const COMPOSICIONES: Readonly<Record<string, number>> = {
  foto_franja: 3,
  foto_marco: 3,
  cita: 3,
  tip: 4,
  promocion: 3,
  antes_despues: 3,
  fecha_horario: 3,
  tipografia: 5,
};

/** Texturas de fondo (`Math.floor(variante / 10) % TEXTURAS`): 0 nada, 1 círculo, 2 banda diagonal, 3 marco fino. */
export const TEXTURAS = 4;

/** Semilla estable a partir de un texto (id, slug o nombre del negocio): dos negocios no arrancan con el mismo diseño. */
export function semillaDeTexto(texto: string): number {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h % 9973;
}

/**
 * La `variante` para `componer` con la composición y la textura que se piden (las dos dimensiones de la variedad).
 * `composicion` y `textura` se toman en círculo; el resultado cumple `v % COMPOSICIONES[plantilla] === composición`.
 */
export function varianteCon(plantilla: string, composicion: number, textura = 0): number {
  const n = COMPOSICIONES[plantilla] ?? 3;
  const comp = ((Math.trunc(composicion) % n) + n) % n;
  const t = ((Math.trunc(textura) % TEXTURAS) + TEXTURAS) % TEXTURAS;
  const base = 10 * t;
  return base + ((comp - (base % n) + n) % n);
}

/**
 * Para series (la semana 1 de redes, anuncios, historias): la variante de la pieza `i` de un negocio. Con la misma
 * semilla y versión sale siempre igual; otra semilla (otro negocio) u otra versión (al rehacer) cambia composición y
 * textura. Dos piezas de la misma serie con la misma plantilla nunca comparten composición (mientras `i` no le dé la
 * vuelta a las composiciones de esa plantilla).
 *
 *   const semilla = semillaDeTexto(ctx.negocio.id);
 *   motorPlantillas.componer({ ..., plantilla: 'tip', variante: disenoVariado('tip', semilla, i, ctx.version) });
 */
export function disenoVariado(plantilla: string, semilla: number, i = 0, version = 1): number {
  const v = Math.max(0, Math.trunc(version) - 1);
  const s = Math.abs(Math.trunc(semilla));
  return varianteCon(plantilla, s + i + v, Math.floor(s / 7) + i + v);
}

/* ═══════════════════════════ Medidas y piezas comunes ═══════════════════════════ */

interface Medidas {
  tamK: number;
  tamB: number;
  tamBtn: number;
  firmaH: number;
  titMax: number;
  gap: number;
}

function medidas(c: Contexto): Medidas {
  const k = c.historia ? 1.14 : 1;
  const u = c.u * k;
  const titMax = c.historia ? 156 : c.formato === 'vertical' ? 146 : c.formato === 'cuadrado' ? 138 : 88;
  return {
    tamK: Math.max(15, Math.round(23 * u)),
    tamB: Math.max(18, Math.round(33 * u)),
    tamBtn: Math.max(17, Math.round(29 * u)),
    firmaH: Math.max(34, Math.round(62 * u)),
    titMax,
    gap: Math.round(30 * u),
  };
}

const abs = (estilo: Estilo, ...hijos: (Hijo | Hijo[])[]) => div({ position: 'absolute', ...estilo }, ...hijos);

function raiz(c: Contexto, fondo: string, ...hijos: (Hijo | Hijo[])[]): NodoSatori {
  return div({ position: 'relative', width: c.W, height: c.H, backgroundColor: fondo, overflow: 'hidden', fontFamily: c.cuerpo.familia }, texturaDeFondo(c, fondo), ...hijos);
}

/**
 * Textura de fondo, la segunda dimensión de la variedad: `variante % n` elige la composición de cada plantilla y
 * `Math.floor(variante / 10) % 4` elige esta textura (0 nada, 1 círculo grande, 2 banda diagonal, 3 marco fino
 * a todo lo ancho). Va DETRÁS de todo y es muy tenue (7 %), así que no le quita contraste al texto. Con variantes de 0 a 9
 * (lo que ya se pedía) todo se ve como antes. Ver `disenoVariado`.
 */
function texturaDeFondo(c: Contexto, fondo: string): Hijo[] {
  const t = Math.floor(c.variante / 10) % 4;
  if (t === 0 || !/^#[0-9a-f]{6}$/i.test(fondo)) return [];
  const tono = esClaro(fondo) ? hexARgba(c.paleta.primario, 0.07) : 'rgba(255,255,255,0.07)';
  const m = Math.min(c.W, c.H);
  if (t === 1) return [circulo(c.W - m * 0.5, -m * 0.32, m * 0.95, tono)];
  if (t === 2) return [abs({ left: -Math.round(c.W * 0.25), top: Math.round(c.H * 0.58), width: Math.round(c.W * 1.5), height: Math.round(m * 0.24), backgroundColor: tono, transform: 'rotate(-12deg)' })];
  // Marco fino en el margen (el contenido respeta su margen seguro, así que no lo cruza).
  const borde = Math.round(m * 0.034);
  return [
    abs({
      left: borde,
      top: borde,
      width: c.W - borde * 2,
      height: c.H - borde * 2,
      borderRadius: Math.round(m * 0.03),
      border: `${Math.max(2, Math.round(3 * c.u))}px solid ${esClaro(fondo) ? hexARgba(c.paleta.primario, 0.22) : 'rgba(255,255,255,0.22)'}`,
    }),
  ];
}

interface OpcionesBloque {
  ancho: number;
  alto: number;
  sup: Superficie;
  M: Medidas;
  alinear?: 'izquierda' | 'centro';
  titMax?: number;
  /** Resalta la última palabra del título con un marcatexto. */
  resalte?: { fondo: string; color: string } | null;
  etiqueta?: 'raya' | 'pildora' | 'no';
  pildora?: { bg: string; fg: string };
  cuerpo?: boolean;
  boton?: boolean;
  maxLineasCuerpo?: number;
  /** Fracción máxima del alto para el cuerpo. */
  fraccionCuerpo?: number;
  colorTitulo?: string;
  tituloTexto?: string;
}

/** Etiqueta + título + texto + botón, apilados y medidos: devuelve su alto exacto. */
function bloqueTexto(c: Contexto, o: OpcionesBloque): { nodo: NodoSatori; alto: number; titulo: TextoAjustado } {
  const { M, sup } = o;
  const centro = o.alinear === 'centro';
  const gapK = Math.round(M.gap * 0.75);
  const gapT = Math.round(M.gap * 0.7);
  const gapC = Math.round(M.gap * 1.05);
  const et =
    o.etiqueta !== 'no' && c.etiqueta
      ? etiquetaNodo(c, c.etiqueta, sup.enfasis, M.tamK, o.ancho, { pildora: o.etiqueta === 'pildora' ? o.pildora : undefined, raya: o.etiqueta !== 'pildora' && !centro, centrar: centro })
      : null;
  const bt = o.boton !== false && c.llamada ? boton(c, c.llamada, sup, M.tamBtn, o.ancho) : null;
  // Letras manuscritas (Pacifico, Caveat): sus colas («g», «y», «j») bajan más que su renglón y se encimaban con el
  // texto de abajo. Se les deja aire extra debajo del título, ya contado al medir (el título se ajusta a lo que queda).
  const colaManuscrita = c.titulos.estilo === 'manuscrita' ? Math.round((o.titMax ?? M.titMax) * 0.2) : 0;
  const fijo = (et ? et.alto + gapK : 0) + (bt ? bt.alto + gapC : 0) + (bt ? colaManuscrita : 0);
  // El título manda: si no cabe completo, primero se acorta el texto de apoyo (a su primera frase) y
  // si aún no cabe, se quita. Nunca se corta el título a media frase si se puede evitar.
  const textoCompleto = o.cuerpo !== false ? c.texto : '';
  const primeraFrase = textoCompleto.split(/(?<=[.!?])\s+/)[0] ?? '';
  const lineasMax = o.maxLineasCuerpo ?? 4;
  const intentos: Array<{ texto: string; lineas: number }> = [
    { texto: textoCompleto, lineas: lineasMax },
    { texto: primeraFrase, lineas: lineasMax },
    { texto: primeraFrase, lineas: Math.min(2, lineasMax) },
    { texto: '', lineas: 0 },
  ];
  let cuerpo: TextoAjustado | null = null;
  let titulo: TextoAjustado | null = null;
  let usado = fijo;
  for (let i = 0; i < intentos.length; i++) {
    const it = intentos[i];
    cuerpo = null;
    usado = fijo;
    if (it.texto && it.lineas > 0) {
      const maxC = Math.min(o.alto * (o.fraccionCuerpo ?? 0.3), M.tamB * 1.36 * it.lineas + 1);
      const aj = ajustarCuerpo(c, it.texto, o.ancho * (centro ? 1 : 0.94), maxC, M.tamB, { maxLineas: it.lineas, balancear: centro });
      if (aj.recortado && i < intentos.length - 1) continue;
      if (aj.lineas.length > 0) {
        cuerpo = aj;
        usado += aj.alto + gapT + (bt ? 0 : colaManuscrita);
      }
    }
    const altoTit = Math.max(M.titMax * 0.6, o.alto - usado);
    titulo = ajustarTitulo(c, o.tituloTexto ?? c.titulo, o.ancho, altoTit, o.titMax ?? M.titMax, { maxLineas: c.ancho ? 4 : 6 });
    if (!titulo.recortado) break;
  }
  if (!titulo) titulo = ajustarTitulo(c, o.tituloTexto ?? c.titulo, o.ancho, o.alto - fijo, o.titMax ?? M.titMax);
  const colorTit = o.colorTitulo ?? sup.tinta;
  const nodoTit = o.resalte && titulo.lineas.length > 0 && contraste(o.resalte.color, o.resalte.fondo) >= 4.5
    ? nodoTextoResaltado(titulo, { color: colorTit, alinear: o.alinear, fondoResalte: o.resalte.fondo, colorResalte: o.resalte.color })
    : nodoTexto(titulo, { color: colorTit, alinear: o.alinear });
  const alto = usado + titulo.alto;
  return {
    alto,
    titulo,
    nodo: div(
      { flexDirection: 'column', alignItems: centro ? 'center' : 'flex-start', width: o.ancho, flexShrink: 0 },
      et ? div({ marginBottom: gapK, alignSelf: centro ? 'center' : 'flex-start' }, et.nodo) : null,
      nodoTit,
      cuerpo ? div({ marginTop: gapT + colaManuscrita }, nodoTexto(cuerpo, { color: sup.apoyo, alinear: o.alinear })) : null,
      bt ? div({ marginTop: gapC + (cuerpo ? 0 : colaManuscrita), alignSelf: centro ? 'center' : 'flex-start' }, bt.nodo) : null,
    ),
  };
}

function circulo(x: number, y: number, d: number, color: string, extra: Estilo = {}): NodoSatori {
  return abs({ left: Math.round(x), top: Math.round(y), width: Math.round(d), height: Math.round(d), borderRadius: 9999, backgroundColor: color, ...extra });
}

function anillo(x: number, y: number, d: number, color: string, grosor: number, extra: Estilo = {}): NodoSatori {
  return abs({ left: Math.round(x), top: Math.round(y), width: Math.round(d), height: Math.round(d), borderRadius: 9999, border: `${Math.max(1, Math.round(grosor))}px solid ${color}`, ...extra });
}

function puntos(x: number, y: number, cols: number, filas: number, paso: number, r: number, color: string): NodoSatori {
  const s = Array.from({ length: cols * filas }, (_, i) => `<circle cx="${(i % cols) * paso + r}" cy="${Math.floor(i / cols) * paso + r}" r="${r}" fill="${color}"/>`).join('');
  const w = (cols - 1) * paso + r * 2;
  const h = (filas - 1) * paso + r * 2;
  return abs({ left: Math.round(x), top: Math.round(y) }, img(svgADataUri(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${s}</svg>`), w, h));
}

/** Resalte tipo marcatexto con buen contraste sobre la superficie. */
function resalteDe(c: Contexto, sup: Superficie): { fondo: string; color: string } {
  const p = c.paleta;
  if (sup.tono === 'claro' || sup.tono === 'suave') {
    const fondo = mezclarHex(sup.fondo, p.acento, 0.5);
    return { fondo, color: asegurarContraste(sup.tinta, fondo, 4.5) };
  }
  const fondo = contraste(p.acento, sup.fondo) >= 1.8 ? p.acento : p.fondo;
  return { fondo, color: textoSobre(fondo, [p.oscuro, p.tinta, '#111111', '#FFFFFF'], 4.5) };
}

/* ═══════════════════════════ 1 · Tipografía ═══════════════════════════ */

function plantillaTipografia(c: Contexto): NodoSatori {
  const M = medidas(c);
  const v = c.variante % 5;
  const tonos: Tono[] = ['primario', 'claro', 'oscuro', 'suave', 'oscuro'];
  const sup = superficie(c.paleta, tonos[v]);
  const p = c.paleta;
  const minWH = Math.min(c.W, c.H);
  const deco: Hijo[] = [];
  const iconoBlanco = { a: '#FFFFFF', b: '#FFFFFF', mono: '#FFFFFF' };

  if (v === 0) {
    // El dibujo grande del giro se coloca después de medir el texto (abajo): nunca debe tocar una letra.
  } else if (v === 1) {
    const d = minWH * (c.ancho ? 0.9 : 0.62);
    deco.push(circulo(c.W - d * 0.72, -d * 0.3, d, sup.detalle));
    deco.push(iconoGiro(c, 1, d * 0.34, { a: p.primarioLegible, b: p.acento }, { position: 'absolute', left: c.W - d * 0.46, top: d * 0.12 }));
  } else if (v === 2) {
    deco.push(puntos(c.W - c.m.der - minWH * 0.2, c.m.arriba * (c.historia ? 0.5 : 0.7), 6, 4, minWH * 0.034, Math.max(2, minWH * 0.0055), 'rgba(255,255,255,0.22)'));
    const lado = minWH * 0.5;
    deco.push(iconoGiro(c, 2, lado, { a: p.acento, b: p.acento, mono: p.acento }, { position: 'absolute', right: -lado * 0.22, bottom: -lado * 0.18, opacity: 0.16 }));
  } else if (v === 3) {
    const d = Math.round(minWH * (c.ancho ? 0.3 : 0.2));
    const x = c.W - c.m.der - d;
    const y = c.ancho ? c.m.arriba : c.m.arriba;
    deco.push(circulo(x, y, d, p.primarioBloque));
    deco.push(iconoGiro(c, 0, d * 0.62, iconoBlanco, { position: 'absolute', left: x + d * 0.19, top: y + d * 0.19 }) ?? circulo(x + d * 0.3, y + d * 0.3, d * 0.4, p.acento));
    deco.push(abs({ left: 0, bottom: 0, width: c.W, height: Math.round(minWH * 0.018), backgroundColor: p.acento }));
  } else {
    // Círculo de la marca en la esquina de abajo, detrás de la firma (no pisa el texto largo).
    const d = minWH * (c.ancho ? 0.62 : 0.5);
    deco.push(circulo(-d * 0.3, c.H - d * 0.36, d, p.primarioBloque, { opacity: 0.95 }));
    deco.push(anillo(-d * 0.42, c.H - d * 0.48, d * 1.24, hexARgba(p.acento, 0.5), minWH * 0.006));
    deco.push(iconoGiro(c, 1, minWH * 0.2, { a: p.acento, b: p.acento, mono: p.acento }, { position: 'absolute', right: c.m.der, top: c.m.arriba, opacity: 0.9 }));
  }

  const portada = c.formato === 'portada';
  // Con dibujo arriba a la derecha (1, 3 y 4), el texto no llega hasta debajo de él: un título largo se le encimaba.
  const dibujoArriba = v === 1 || v === 3 || v === 4;
  const anchoTexto = c.ancho ? (c.W - c.m.izq - c.m.der) * (portada ? 0.7 : 0.66) : (c.W - c.m.izq - c.m.der) * (dibujoArriba ? 0.72 : 0.92);
  const altoCaja = c.H - c.m.arriba - c.m.abajo;
  const fir = firma(c, sup, M.firmaH, anchoTexto * 0.6);
  const altoBloque = altoCaja - fir.alto - M.gap * 2.2;
  const bloque = bloqueTexto(c, {
    ancho: anchoTexto,
    alto: altoBloque,
    sup,
    M,
    resalte: v === 0 ? null : resalteDe(c, sup),
    etiqueta: 'raya',
    maxLineasCuerpo: c.ancho ? 2 : 4,
  });

  // Sangría superior del texto cuando hay que subirlo para dejarle sitio al dibujo (variante 0).
  let subir: number | null = null;
  if (v === 0) {
    // Dibujo grande del giro en la esquina de abajo, medido contra el texto ya acomodado: a la derecha del texto en
    // formatos anchos; debajo del botón en los demás. El texto queda lo más centrado posible y solo sube lo necesario
    // para que el dibujo quepa a la mitad del lado; nunca toca una letra.
    const separa = M.gap * 1.2;
    const maxLado = minWH * (c.ancho ? 0.95 : 0.66);
    const areaTop = c.m.arriba + (portada ? fir.alto + M.gap : 0);
    const areaH = altoCaja - fir.alto - (portada ? M.gap : 0);
    const holgura = Math.max(0, areaH - bloque.alto);
    let lado: number;
    if (c.ancho) {
      lado = Math.min(maxLado, (c.W - (c.m.izq + anchoTexto) - separa) / 0.86);
    } else {
      const topCentrado = areaTop + holgura / 2;
      const topParaDibujo = c.H - 0.88 * minWH * 0.5 - separa - bloque.alto;
      const top = Math.max(areaTop, Math.min(topCentrado, topParaDibujo));
      if (top < topCentrado - 1) subir = Math.round(top - areaTop);
      lado = Math.min(maxLado, (c.H - (top + bloque.alto) - separa) / 0.88);
    }
    lado = Math.max(minWH * 0.3, lado);
    deco.push(
      iconoGiro(c, 0, lado, iconoBlanco, { position: 'absolute', right: -lado * 0.14, bottom: -lado * 0.12, opacity: 0.11 }) ??
        anillo(c.W - lado * 0.7, c.H - lado * 0.7, lado, 'rgba(255,255,255,0.14)', lado * 0.08),
    );
  }

  return raiz(
    c,
    sup.fondo,
    deco,
    abs(
      { left: c.m.izq, top: c.m.arriba, width: c.W - c.m.izq - c.m.der, height: altoCaja, flexDirection: 'column', justifyContent: portada ? 'flex-start' : 'space-between' },
      portada ? div({ marginBottom: M.gap }, fir.nodo) : null,
      subir == null
        ? div({ flexGrow: 1, flexDirection: 'column', justifyContent: 'center' }, bloque.nodo)
        : div({ flexGrow: 1, flexDirection: 'column', justifyContent: 'flex-start', paddingTop: subir }, bloque.nodo),
      portada ? null : fir.nodo,
    ),
  );
}

/* ═══════════════════════════ 2 · Foto con franja ═══════════════════════════ */

function plantillaFotoFranja(c: Contexto): NodoSatori {
  const M = medidas(c);
  const v = c.variante % 3;
  const p = c.paleta;
  const portada = c.formato === 'portada';

  if (v === 0) {
    // Panel de color con la foto arriba (o a la izquierda en formatos anchos).
    const sup = superficie(p, 'primario');
    if (c.ancho) {
      const fotoW = Math.round(c.W * (portada ? 0.47 : 0.5));
      const x0 = fotoW + Math.round(48 * c.u);
      const anchoTexto = (portada ? c.W - c.m.der : c.W - c.m.der) - x0;
      const fir = firma(c, sup, M.firmaH, anchoTexto * 0.6);
      const bloque = bloqueTexto(c, { ancho: anchoTexto, alto: c.H - c.m.arriba - c.m.abajo - fir.alto - M.gap, sup, M, etiqueta: 'pildora', pildora: { bg: p.acento, fg: textoSobre(p.acento, [p.oscuro, '#FFFFFF', p.tinta], 4.5) }, maxLineasCuerpo: 2 });
      return raiz(
        c,
        sup.fondo,
        abs({ left: 0, top: 0 }, ranuraVisual(c, fotoW, c.H)),
        abs({ left: x0, top: c.m.arriba, width: anchoTexto, height: c.H - c.m.arriba - c.m.abajo, flexDirection: 'column', justifyContent: 'space-between' }, fir.nodo, bloque.nodo),
      );
    }
    const panelH = Math.round(c.H * (c.historia ? 0.5 : c.formato === 'vertical' ? 0.47 : 0.47));
    const fotoH = c.H - panelH;
    const anchoTexto = c.W - c.m.izq - c.m.der;
    const pild = { bg: p.acento, fg: textoSobre(p.acento, [p.oscuro, '#FFFFFF', p.tinta], 4.5) };
    const et = c.etiqueta ? etiquetaNodo(c, c.etiqueta, pild.fg, M.tamK, anchoTexto, { pildora: pild }) : null;
    const fir = firma(c, sup, M.firmaH * 0.9, anchoTexto * 0.42, 'derecha');
    const bt = c.llamada ? boton(c, c.llamada, sup, M.tamBtn, anchoTexto - fir.ancho - M.gap) : null;
    const filaAbajo = Math.max(fir.alto, bt?.alto ?? 0);
    const arribaPanel = fotoH + (et ? et.alto / 2 : 0) + Math.round(M.gap * 1.1);
    const abajoPanel = c.historia ? c.m.abajo : c.m.abajo * 0.85;
    const altoBloque = c.H - arribaPanel - abajoPanel - filaAbajo - M.gap;
    const bloque = bloqueTexto(c, { ancho: anchoTexto, alto: altoBloque, sup, M, etiqueta: 'no', boton: false, maxLineasCuerpo: c.historia ? 4 : 2, fraccionCuerpo: 0.34 });
    return raiz(
      c,
      sup.fondo,
      abs({ left: 0, top: 0 }, ranuraVisual(c, c.W, fotoH)),
      et ? abs({ left: c.m.izq, top: Math.round(fotoH - et.alto / 2) }, et.nodo) : null,
      abs(
        { left: c.m.izq, top: arribaPanel, width: anchoTexto, height: c.H - arribaPanel - abajoPanel, flexDirection: 'column', justifyContent: 'space-between' },
        bloque.nodo,
        div({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: anchoTexto }, bt ? bt.nodo : div({}), fir.nodo),
      ),
    );
  }

  if (v === 1) {
    // Velo: foto a sangre y degradado oscuro de la marca para leer encima.
    const sup = superficie(p, 'oscuro');
    const o = p.oscuro;
    if (c.ancho) {
      const anchoTexto = (c.W - c.m.izq - c.m.der) * (portada ? 0.62 : 0.56);
      const x0 = portada ? c.W - c.m.der - anchoTexto : c.m.izq;
      const grad = portada
        ? `linear-gradient(270deg, ${hexARgba(o, 0.95)} 0%, ${hexARgba(o, 0.82)} 45%, ${hexARgba(o, 0)} 78%)`
        : `linear-gradient(90deg, ${hexARgba(o, 0.95)} 0%, ${hexARgba(o, 0.8)} 46%, ${hexARgba(o, 0)} 80%)`;
      const fir = firma(c, sup, M.firmaH, anchoTexto * 0.6);
      const bloque = bloqueTexto(c, { ancho: anchoTexto, alto: c.H - c.m.arriba - c.m.abajo - fir.alto - M.gap, sup, M, etiqueta: 'raya', maxLineasCuerpo: 2 });
      return raiz(
        c,
        o,
        abs({ left: 0, top: 0 }, ranuraVisual(c, c.W, c.H, {}, 1, 'oscuro')),
        abs({ left: 0, top: 0, width: c.W, height: c.H, backgroundImage: grad }),
        abs({ left: x0, top: c.m.arriba, width: anchoTexto, height: c.H - c.m.arriba - c.m.abajo, flexDirection: 'column', justifyContent: 'space-between' }, fir.nodo, bloque.nodo),
      );
    }
    const anchoTexto = c.W - c.m.izq - c.m.der;
    const fir = firma(c, sup, M.firmaH, anchoTexto * 0.5);
    const altoBloque = (c.H - c.m.arriba - c.m.abajo) * (c.historia ? 0.62 : 0.6);
    const bloque = bloqueTexto(c, { ancho: anchoTexto, alto: altoBloque, sup, M, etiqueta: 'raya', maxLineasCuerpo: 3 });
    const veloH = Math.min(c.H, bloque.alto + c.m.abajo + c.H * 0.3);
    return raiz(
      c,
      o,
      abs({ left: 0, top: 0 }, ranuraVisual(c, c.W, c.H, {}, 1, 'oscuro')),
      abs({ left: 0, top: 0, width: c.W, height: Math.round(c.m.arriba + fir.alto + c.H * 0.12), backgroundImage: `linear-gradient(180deg, ${hexARgba(o, 0.6)} 0%, ${hexARgba(o, 0)} 100%)` }),
      abs({ left: 0, bottom: 0, width: c.W, height: Math.round(veloH), backgroundImage: `linear-gradient(180deg, ${hexARgba(o, 0)} 0%, ${hexARgba(o, 0.78)} 38%, ${hexARgba(o, 0.95)} 100%)` }),
      abs({ left: c.m.izq, top: c.m.arriba }, fir.nodo),
      abs({ left: c.m.izq, bottom: c.m.abajo, width: anchoTexto, flexDirection: 'column' }, bloque.nodo),
    );
  }

  // Tarjeta flotante sobre la foto.
  const sup = superficie(p, 'claro');
  if (c.ancho) {
    const cardW = Math.round((portada ? c.W - c.m.der - 820 : c.W * 0.5));
    const pad = Math.round(36 * c.u);
    const x0 = portada ? 820 : c.W - cardW - Math.round(44 * c.u);
    const cardH = c.H - Math.round(88 * c.u);
    const fir = firma(c, sup, M.firmaH * 0.9, (cardW - pad * 2) * 0.55);
    const bloque = bloqueTexto(c, { ancho: cardW - pad * 2, alto: cardH - pad * 2 - fir.alto - M.gap, sup, M, etiqueta: 'raya', maxLineasCuerpo: 2 });
    // Sin foto real, el arte va solo en la parte que la tarjeta no tapa (y con su mismo fondo).
    const fondoArte = mezclarHex(p.fondo, p.primario, 0.1);
    const visual = c.foto ? ranuraVisual(c, c.W, c.H, {}, 2) : img(svgADataUri(arteSvg(c.arte.giro, 0, c.paletaArte, Math.round(x0 + cardW * 0.25), c.H)), Math.round(x0 + cardW * 0.25), c.H);
    return raiz(
      c,
      c.foto ? p.oscuro : fondoArte,
      abs({ left: 0, top: 0 }, visual),
      abs(
        { left: x0, top: Math.round((c.H - cardH) / 2), width: cardW, height: cardH, backgroundColor: sup.fondo, borderRadius: Math.round(26 * c.u), padding: pad, flexDirection: 'column', justifyContent: 'space-between' },
        bloque.nodo,
        fir.nodo,
      ),
    );
  }
  const margen = Math.round(c.m.izq * 0.62);
  const cardW = c.W - margen * 2;
  const pad = Math.round(46 * c.u);
  const fir = firma(c, sup, M.firmaH * 0.85, (cardW - pad * 2) * 0.45);
  const maxCard = (c.H - c.m.arriba - c.m.abajo) * (c.historia ? 0.5 : 0.52);
  const bloque = bloqueTexto(c, { ancho: cardW - pad * 2, alto: maxCard - pad * 2 - fir.alto - M.gap, sup, M, etiqueta: 'raya', maxLineasCuerpo: 2, titMax: Math.round(M.titMax * 0.62) });
  const abajoCard = c.historia ? c.m.abajo : margen;
  const altoCard = bloque.alto + pad * 2 + M.gap + fir.alto;
  const fondoArte = mezclarHex(p.fondo, p.primario, 0.1);
  const altoArte = Math.round(c.H - abajoCard - altoCard * 0.62);
  const visual = c.foto ? ranuraVisual(c, c.W, c.H, {}, 2) : img(svgADataUri(arteSvg(c.arte.giro, 0, c.paletaArte, c.W, altoArte)), c.W, altoArte);
  return raiz(
    c,
    c.foto ? p.oscuro : fondoArte,
    abs({ left: 0, top: 0 }, visual),
    abs(
      { left: margen, bottom: abajoCard, width: cardW, backgroundColor: sup.fondo, borderRadius: Math.round(30 * c.u), padding: pad, flexDirection: 'column' },
      abs({ left: pad, top: 0, width: Math.round(96 * c.u), height: Math.round(8 * c.u), backgroundColor: p.acento, borderRadius: 4 }),
      bloque.nodo,
      div({ marginTop: M.gap, flexDirection: 'row', justifyContent: 'flex-end' }, fir.nodo),
    ),
  );
}

/* ═══════════════════════════ 3 · Foto enmarcada ═══════════════════════════ */

function plantillaFotoMarco(c: Contexto): NodoSatori {
  const M = medidas(c);
  const v = c.variante % 3;
  const p = c.paleta;
  const portada = c.formato === 'portada';
  const sup = superficie(p, v === 0 ? 'claro' : v === 1 ? 'suave' : 'primario');
  const minWH = Math.min(c.W, c.H);
  const columnas = c.ancho || c.formato === 'cuadrado';

  // Marco de la foto según la variante.
  const marco = (w: number, h: number): { nodo: NodoSatori; deco: Hijo[]; w: number; h: number } => {
    if (v === 0) {
      const r = Math.round(w / 2);
      return {
        w,
        h,
        nodo: ranuraVisual(c, w, h, { borderTopLeftRadius: r, borderTopRightRadius: r, borderBottomLeftRadius: Math.round(18 * c.u), borderBottomRightRadius: Math.round(18 * c.u) }),
        deco: [],
      };
    }
    if (v === 1) {
      return { w, h, nodo: ranuraVisual(c, w, h, { borderRadius: Math.round(22 * c.u) }, 1), deco: [] };
    }
    const d = Math.min(w, h);
    return { w: d, h: d, nodo: ranuraVisual(c, d, d, { borderRadius: 9999 }, 3), deco: [] };
  };

  if (columnas) {
    // Texto a la izquierda, foto a la derecha (en portada, foto a la derecha dentro de la zona segura).
    const fotoW = Math.round(c.ancho ? (portada ? 420 : c.W * 0.4) : c.W * 0.44);
    const fotoH = Math.round(c.H - c.m.arriba - c.m.abajo + (v === 0 ? 0 : 0));
    const mk = marco(fotoW, fotoH);
    const xFoto = c.W - c.m.der - mk.w + (v === 2 && !portada ? Math.round(mk.w * 0.18) : 0);
    const yFoto = Math.round((c.H - mk.h) / 2);
    const xTexto = c.m.izq;
    const anchoTexto = xFoto - xTexto - Math.round(56 * c.u);
    const fir = firma(c, sup, M.firmaH, anchoTexto * 0.7);
    const bloque = bloqueTexto(c, { ancho: anchoTexto, alto: c.H - c.m.arriba - c.m.abajo - fir.alto - M.gap * 2, sup, M, etiqueta: 'raya', maxLineasCuerpo: c.ancho ? 2 : 4 });
    const deco: Hijo[] = [];
    if (v === 0) deco.push(circulo(xFoto - mk.w * 0.2, yFoto + mk.h - mk.w * 0.5, mk.w * 0.46, hexARgba(p.acento, 0.85)));
    if (v === 1) deco.push(abs({ left: xFoto - Math.round(26 * c.u), top: yFoto + Math.round(26 * c.u), width: mk.w, height: mk.h, borderRadius: Math.round(22 * c.u), backgroundColor: p.primarioBloque }));
    if (v === 2) deco.push(anillo(xFoto - 22 * c.u, yFoto - 22 * c.u, mk.w + 44 * c.u, hexARgba(p.acento, 0.9), 5 * c.u));
    return raiz(
      c,
      sup.fondo,
      deco,
      abs({ left: xFoto, top: yFoto }, mk.nodo),
      abs(
        { left: xTexto, top: c.m.arriba, width: anchoTexto, height: c.H - c.m.arriba - c.m.abajo, flexDirection: 'column', justifyContent: portada ? 'flex-start' : 'space-between' },
        portada ? div({ marginBottom: M.gap }, fir.nodo) : null,
        div({ flexGrow: 1, flexDirection: 'column', justifyContent: 'center' }, bloque.nodo),
        portada ? null : fir.nodo,
      ),
    );
  }

  // Formatos altos: foto arriba, texto abajo.
  const anchoTexto = c.W - c.m.izq - c.m.der;
  const fotoH = Math.round((c.H - c.m.arriba - c.m.abajo) * (c.historia ? 0.5 : 0.54));
  const fotoW = v === 0 ? Math.round(anchoTexto * 0.78) : v === 1 ? anchoTexto - Math.round(26 * c.u) : fotoH;
  const mk = marco(fotoW, fotoH);
  const xFoto = v === 1 ? c.m.izq + Math.round(26 * c.u) : Math.round((c.W - mk.w) / 2);
  const yFoto = c.m.arriba;
  const centrado = v !== 1;
  const fir = firma(c, sup, M.firmaH * 0.92, anchoTexto * 0.5, centrado ? 'centro' : 'izquierda');
  const yTexto = yFoto + mk.h + Math.round(M.gap * 1.6);
  const altoTexto = c.H - c.m.abajo - yTexto;
  const bloque = bloqueTexto(c, { ancho: anchoTexto, alto: altoTexto - fir.alto - M.gap * 1.2, sup, M, etiqueta: 'raya', alinear: centrado ? 'centro' : 'izquierda', maxLineasCuerpo: 3 });
  const deco: Hijo[] = [];
  if (v === 0) deco.push(circulo(xFoto + mk.w - mk.w * 0.22, yFoto + mk.h * 0.08, mk.w * 0.3, hexARgba(p.acento, 0.9)));
  if (v === 1) deco.push(abs({ left: c.m.izq, top: yFoto + Math.round(26 * c.u), width: mk.w, height: mk.h, borderRadius: Math.round(22 * c.u), backgroundColor: p.primarioBloque }));
  if (v === 2) deco.push(anillo(xFoto - 24 * c.u, yFoto - 24 * c.u, mk.w + 48 * c.u, hexARgba(p.acento, 0.9), 5 * c.u), circulo(-minWH * 0.2, c.H - minWH * 0.3, minWH * 0.5, 'rgba(255,255,255,0.06)'));
  return raiz(
    c,
    sup.fondo,
    deco,
    abs({ left: xFoto, top: yFoto }, mk.nodo),
    abs(
      { left: c.m.izq, top: yTexto, width: anchoTexto, height: altoTexto, flexDirection: 'column', justifyContent: 'space-between', alignItems: centrado ? 'center' : 'flex-start' },
      bloque.nodo,
      fir.nodo,
    ),
  );
}

/* ═══════════════════════════ 4 · Cita ═══════════════════════════ */

function plantillaCita(c: Contexto): NodoSatori {
  const M = medidas(c);
  const v = c.variante % 3;
  const p = c.paleta;
  const sup = superficie(p, v === 0 ? 'claro' : v === 1 ? 'primario' : 'oscuro');
  const minWH = Math.min(c.W, c.H);
  const portada = c.formato === 'portada';
  const anchoCaja = c.W - c.m.izq - c.m.der;
  // En horizontal (1200×628) el dibujo del giro ocupa el lado derecho: así no queda medio lienzo vacío.
  const iconoLado = c.ancho && !portada && Boolean(c.giro);
  const anchoTexto = c.ancho ? anchoCaja * (portada ? 0.8 : iconoLado ? 0.6 : 0.84) : anchoCaja;
  const tamComillas = Math.round((c.ancho ? 150 : 230) * c.u);
  const fir = firma(c, sup, M.firmaH, anchoTexto * 0.5);
  const et = c.etiqueta ? etiquetaNodo(c, c.etiqueta, sup.enfasis, M.tamK, anchoTexto) : null;
  const autor = c.texto ? ajustarCuerpo(c, `— ${c.texto.replace(/^[-—–\s]+/, '')}`, anchoTexto, M.tamB * 2.8, M.tamB, { maxLineas: 2, peso: 700 }) : null;
  const bt = c.llamada ? boton(c, c.llamada, sup, M.tamBtn, anchoTexto) : null;
  const altoCaja = c.H - c.m.arriba - c.m.abajo;
  const fijo = (et ? et.alto + M.gap : 0) + tamComillas * 0.62 + M.gap * 0.6 + (autor ? autor.alto + M.gap : 0) + (bt ? bt.alto + M.gap : 0) + fir.alto + M.gap * 1.5;
  const serif = c.titulos.estilo === 'serif';
  const frase = ajustarTexto(c.titulo, {
    familia: c.titulos.familia,
    peso: serif ? 400 : 700,
    anchoMax: anchoTexto,
    altoMax: Math.max(80, altoCaja - fijo),
    tamMax: Math.round(c.ancho ? (portada ? 60 : 70) : c.historia ? 92 : 80),
    tamMin: Math.round((c.ancho ? 22 : 34) * (c.ancho ? 1 : 1)),
    interlineado: Math.max(1.16, c.interTitulo + 0.06),
    maxLineas: c.ancho ? 5 : 9,
  });
  const deco: Hijo[] = [];
  if (iconoLado) {
    // Círculo con su aro (1.2×) completo dentro del lienzo y sin rozar la columna de texto.
    const d = Math.round(c.H * 0.6);
    const cx = c.W - c.m.der * 0.5 - d * 0.6;
    const cy = c.H / 2;
    const claro = sup.tono === 'claro' || sup.tono === 'suave';
    deco.push(circulo(cx - d / 2, cy - d / 2, d, claro ? p.suave : 'rgba(255,255,255,0.10)'));
    deco.push(anillo(cx - d * 0.6, cy - d * 0.6, d * 1.2, claro ? hexARgba(p.acento, 0.45) : 'rgba(255,255,255,0.14)', Math.max(2, d * 0.012)));
    const colores = claro ? { a: p.primarioBloque, b: p.acento } : { a: '#FFFFFF', b: p.acento };
    deco.push(iconoGiro(c, 0, d * 0.56, colores, { position: 'absolute', left: cx - d * 0.28, top: cy - d * 0.28 }));
  } else {
    if (v === 0) deco.push(circulo(c.W - minWH * 0.36, -minWH * 0.16, minWH * 0.5, sup.detalle));
    if (v === 1) deco.push(anillo(c.W - minWH * 0.42, c.H - minWH * 0.36, minWH * 0.62, 'rgba(255,255,255,0.16)', minWH * 0.02));
    if (v === 2) deco.push(iconoGiro(c, 0, minWH * 0.42, { a: p.acento, b: p.acento, mono: p.acento }, { position: 'absolute', right: -minWH * 0.08, bottom: -minWH * 0.06, opacity: 0.14 }));
  }
  return raiz(
    c,
    sup.fondo,
    deco,
    abs(
      { left: c.m.izq, top: c.m.arriba, width: anchoCaja, height: altoCaja, flexDirection: 'column', justifyContent: 'space-between' },
      div(
        { flexDirection: 'column', flexGrow: 1, justifyContent: 'center' },
        et ? div({ marginBottom: M.gap }, et.nodo) : null,
        comillas(c, sup.enfasis, tamComillas),
        div({ marginTop: Math.round(M.gap * 0.6) }, nodoTexto(frase, { color: sup.tinta })),
        autor ? div({ marginTop: M.gap }, nodoTexto(autor, { color: sup.enfasis === sup.tinta ? sup.apoyo : sup.enfasis })) : null,
        bt ? div({ marginTop: M.gap }, bt.nodo) : null,
      ),
      fir.nodo,
    ),
  );
}

/* ═══════════════════════════ 5 · Tip / pasos ═══════════════════════════ */

function plantillaTip(c: Contexto): NodoSatori {
  const M = medidas(c);
  const v = c.variante % 4;
  const p = c.paleta;
  const tonos: Tono[] = ['claro', 'primario', 'oscuro', 'suave'];
  const sup = superficie(p, tonos[v]);
  const minWH = Math.min(c.W, c.H);
  const pasos = separarPasos(c.texto);
  const anchoCaja = c.W - c.m.izq - c.m.der;
  const altoCaja = c.H - c.m.arriba - c.m.abajo;
  const fir = firma(c, sup, M.firmaH * 0.92, anchoCaja * 0.4);
  const bt = c.llamada ? boton(c, c.llamada, sup, M.tamBtn, anchoCaja - fir.ancho - M.gap) : null;
  const filaAbajo = Math.max(fir.alto, bt?.alto ?? 0);

  const colTitulo = c.ancho ? anchoCaja * 0.42 : anchoCaja;
  const colLista = c.ancho ? anchoCaja - colTitulo - Math.round(48 * c.u) : anchoCaja;
  const altoDisponible = altoCaja - filaAbajo - M.gap * 1.6;

  // Lista (o párrafo) primero: el título toma lo que sobre.
  // Pasos cortos y pocos: más grandes (en historia sobra alto y se veían chiquitos).
  const largoMax = pasos ? Math.max(...pasos.map((t) => t.length)) : 0;
  const factorPaso = c.ancho ? 1 : (c.historia ? 1.24 : 1.06) * (pasos && pasos.length <= 4 && largoMax <= 34 ? 1.14 : 1);
  const circ = Math.round((c.ancho ? 46 : 70) * c.u * (c.historia ? 1.2 : 1) * (factorPaso > 1.2 ? 1.08 : 1));
  const tamPaso = Math.round(M.tamB * factorPaso);
  const altoLista = c.ancho ? altoDisponible : altoDisponible * (pasos ? 0.56 : 0.42);
  let lista: NodoSatori | null = null;
  let altoListaReal = 0;
  const fondoTarjeta = sup.tono === 'claro' || sup.tono === 'suave' ? (sup.tono === 'claro' ? p.suave : '#FFFFFF') : sup.tono === 'primario' ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.07)';
  const circBg = sup.tono === 'claro' || sup.tono === 'suave' ? p.primarioBloque : sup.tono === 'primario' ? p.fondo : p.acento;
  const circFg = textoSobre(circBg, ['#FFFFFF', p.tinta, p.oscuro], 4.5);
  if (pasos) {
    const n = pasos.length;
    const gapPaso = Math.round(M.gap * 0.55);
    const padPaso = Math.round(22 * c.u);
    const altoPaso = (altoLista - gapPaso * (n - 1)) / n;
    const ajustes = pasos.map((t) => ajustarCuerpo(c, t, colLista - circ - padPaso * 3, Math.max(tamPaso * 1.3, altoPaso - padPaso * 2), tamPaso, { maxLineas: 3, peso: 400 }));
    const tamComun = Math.min(...ajustes.map((a) => a.tamano));
    const finales = pasos.map((t) => ajustarCuerpo(c, t, colLista - circ - padPaso * 3, Math.max(tamPaso * 1.3, altoPaso - padPaso * 2), tamComun, { maxLineas: 3, tamMin: tamComun * 0.98, balancear: true }));
    lista = div(
      { flexDirection: 'column', width: colLista },
      ...finales.map((aj, i) =>
        div(
          { flexDirection: 'row', alignItems: 'center', backgroundColor: fondoTarjeta, borderRadius: Math.round(20 * c.u), padding: padPaso, marginTop: i === 0 ? 0 : gapPaso, minHeight: circ + padPaso * 2 },
          div(
            { width: circ, height: circ, borderRadius: 9999, backgroundColor: circBg, alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginRight: padPaso },
            div({ fontFamily: c.cuerpo.familia, fontWeight: 700, fontSize: Math.round(circ * 0.46), color: circFg, lineHeight: `${Math.round(circ * 0.6)}px` }, String(i + 1)),
          ),
          nodoTexto(aj, { color: sup.tinta }),
        ),
      ),
    );
    altoListaReal = finales.reduce((s, a) => s + Math.max(circ, a.alto) + padPaso * 2, 0) + gapPaso * (n - 1);
  } else if (c.texto) {
    const aj = ajustarCuerpo(c, c.texto, colLista - Math.round(34 * c.u), altoLista, Math.round(M.tamB * 1.12), { maxLineas: 7 });
    lista = div(
      { flexDirection: 'row', width: colLista },
      div({ width: Math.round(8 * c.u), backgroundColor: sup.enfasis, borderRadius: 4, marginRight: Math.round(26 * c.u), flexShrink: 0 }),
      nodoTexto(aj, { color: sup.tinta }),
    );
    altoListaReal = aj.alto;
  }

  const altoTitulo = c.ancho ? altoDisponible : altoDisponible - altoListaReal - M.gap * 1.4;
  const bloque = bloqueTexto(c, { ancho: colTitulo, alto: altoTitulo, sup, M, etiqueta: 'pildora', pildora: { bg: sup.boton.bg === p.fondo ? p.acento : p.acento, fg: textoSobre(p.acento, [p.oscuro, '#FFFFFF', p.tinta], 4.5) }, cuerpo: false, boton: false, titMax: Math.round(M.titMax * 0.86) });
  const deco: Hijo[] = [];
  if (v === 0) deco.push(circulo(c.W - minWH * 0.3, -minWH * 0.12, minWH * 0.42, sup.detalle));
  if (v === 1) deco.push(iconoGiro(c, 1, minWH * 0.36, { a: '#FFFFFF', b: '#FFFFFF', mono: '#FFFFFF' }, { position: 'absolute', right: -minWH * 0.05, top: -minWH * 0.05, opacity: 0.12 }));
  if (v === 2) deco.push(puntos(c.W - c.m.der - minWH * 0.16, c.m.arriba * 0.55, 5, 3, minWH * 0.032, Math.max(2, minWH * 0.005), 'rgba(255,255,255,0.25)'));
  if (v === 3) deco.push(abs({ left: 0, top: 0, width: Math.round(minWH * 0.02), height: c.H, backgroundColor: p.acento }));

  const cuerpoNodo = c.ancho
    ? div({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: anchoCaja, flexGrow: 1 }, bloque.nodo, lista)
    : div({ flexDirection: 'column', width: anchoCaja, flexGrow: 1, justifyContent: 'center' }, bloque.nodo, lista ? div({ marginTop: Math.round(M.gap * 1.4) }, lista) : null);
  return raiz(
    c,
    sup.fondo,
    deco,
    abs(
      { left: c.m.izq, top: c.m.arriba, width: anchoCaja, height: altoCaja, flexDirection: 'column', justifyContent: 'space-between' },
      cuerpoNodo,
      div({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: anchoCaja, marginTop: Math.round(M.gap * 0.6) }, bt ? bt.nodo : div({}), fir.nodo),
    ),
  );
}

/* ═══════════════════════════ 6 · Promoción / invitación ═══════════════════════════ */

function sello(c: Contexto, texto: string, d: number, bg: string, fg: string): NodoSatori {
  const aj = ajustarTexto(texto, {
    familia: c.titulos.familia,
    peso: 700,
    anchoMax: d * 0.66,
    altoMax: d * 0.5,
    tamMax: d * 0.2,
    tamMin: d * 0.09,
    interlineado: 1.05,
    maxLineas: 3,
    mayusculas: c.titulos.estilo !== 'manuscrita',
    balancear: true,
  });
  return div(
    { width: Math.round(d), height: Math.round(d), borderRadius: 9999, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', transform: 'rotate(-10deg)' },
    div({ position: 'absolute', left: Math.round(d * 0.06), top: Math.round(d * 0.06), width: Math.round(d * 0.88), height: Math.round(d * 0.88), borderRadius: 9999, border: `${Math.max(2, Math.round(d * 0.012))}px dashed ${hexARgba(fg, 0.55)}` }),
    nodoTexto(aj, { color: fg, alinear: 'centro' }),
  );
}

function plantillaPromocion(c: Contexto): NodoSatori {
  const M = medidas(c);
  const v = c.variante % 3;
  const p = c.paleta;
  const sup = superficie(p, v === 0 ? 'primario' : v === 1 ? 'oscuro' : 'claro');
  const portada = c.formato === 'portada';
  const selloBg = sup.tono === 'claro' ? p.primarioBloque : p.acento;
  const selloFg = textoSobre(selloBg, ['#FFFFFF', p.oscuro, p.tinta], 4.5);

  if (c.ancho) {
    const fotoW = Math.round(portada ? 560 : c.W * 0.44);
    const xFoto = portada ? c.W - c.m.der - fotoW + 40 : c.W - fotoW;
    const radio = portada ? Math.round(24 * c.u) : 0;
    const fotoH = portada ? c.H - c.m.arriba - c.m.abajo : c.H;
    const yFoto = portada ? c.m.arriba : 0;
    const anchoTexto = xFoto - c.m.izq - Math.round(52 * c.u);
    const fir = firma(c, sup, M.firmaH, anchoTexto * 0.6);
    const bloque = bloqueTexto(c, { ancho: anchoTexto, alto: c.H - c.m.arriba - c.m.abajo - fir.alto - M.gap, sup, M, etiqueta: 'no', maxLineasCuerpo: 2 });
    const d = Math.round(Math.min(fotoH * 0.44, 190 * c.u * 1.4));
    return raiz(
      c,
      sup.fondo,
      abs({ left: xFoto, top: yFoto }, ranuraVisual(c, fotoW, fotoH, { borderRadius: radio }, 0)),
      c.etiqueta ? abs({ left: xFoto - d * 0.5, top: yFoto + fotoH * 0.08 }, sello(c, c.etiqueta, d, selloBg, selloFg)) : null,
      abs({ left: c.m.izq, top: c.m.arriba, width: anchoTexto, height: c.H - c.m.arriba - c.m.abajo, flexDirection: 'column', justifyContent: 'space-between' }, fir.nodo, bloque.nodo),
    );
  }
  const anchoTexto = c.W - c.m.izq - c.m.der;
  const fotoH = Math.round((c.H - c.m.arriba - c.m.abajo) * (c.historia ? 0.46 : c.formato === 'vertical' ? 0.48 : 0.44));
  const radio = Math.round(30 * c.u);
  const d = Math.round(Math.min(fotoH * 0.46, 230 * c.u));
  const fir = firma(c, sup, M.firmaH * 0.92, anchoTexto * 0.45);
  const yTexto = c.m.arriba + fotoH + Math.round(M.gap * 1.3);
  const altoTexto = c.H - c.m.abajo - yTexto;
  const bloque = bloqueTexto(c, { ancho: anchoTexto, alto: altoTexto - fir.alto - M.gap, sup, M, etiqueta: 'no', maxLineasCuerpo: c.historia ? 3 : 2 });
  const deco: Hijo[] = [];
  if (v === 2) deco.push(abs({ left: 0, top: 0, width: c.W, height: Math.round(c.m.arriba + fotoH * 0.55), backgroundColor: p.suave }));
  return raiz(
    c,
    sup.fondo,
    deco,
    abs({ left: c.m.izq, top: c.m.arriba }, ranuraVisual(c, anchoTexto, fotoH, { borderRadius: radio }, 0)),
    c.etiqueta ? abs({ left: Math.round(c.W - c.m.der - d * 0.9), top: Math.round(c.historia ? c.m.arriba + d * 0.1 : c.m.arriba - d * 0.2) }, sello(c, c.etiqueta, d, selloBg, selloFg)) : null,
    abs(
      { left: c.m.izq, top: yTexto, width: anchoTexto, height: altoTexto, flexDirection: 'column', justifyContent: 'space-between' },
      bloque.nodo,
      fir.nodo,
    ),
  );
}

/* ═══════════════════════════ 7 · Antes y después ═══════════════════════════ */

function plantillaAntesDespues(c: Contexto): NodoSatori {
  const M = medidas(c);
  const v = c.variante % 3;
  const p = c.paleta;
  const sup = superficie(p, v === 1 ? 'primario' : v === 2 ? 'suave' : 'claro');
  const partes = separarAntesDespues(c.texto);
  if (!partes) return plantillaTipografia({ ...c, variante: v === 1 ? 0 : 1 });
  const anchoCaja = c.W - c.m.izq - c.m.der;
  const altoCaja = c.H - c.m.arriba - c.m.abajo;
  const fir = firma(c, sup, M.firmaH * 0.9, anchoCaja * 0.42);
  const bt = c.llamada ? boton(c, c.llamada, sup, M.tamBtn, anchoCaja - fir.ancho - M.gap) : null;
  const filaAbajo = Math.max(fir.alto, bt?.alto ?? 0);
  const lado = c.ancho || c.formato === 'cuadrado';
  const altoTitulo = lado ? altoCaja * (c.ancho ? 0.36 : 0.36) : altoCaja * 0.3;
  const bloque = bloqueTexto(c, { ancho: anchoCaja, alto: altoTitulo, sup, M, etiqueta: 'raya', cuerpo: false, boton: false, titMax: Math.round(M.titMax * 0.78), maxLineasCuerpo: 0 });
  const gapTarjetas = Math.round(40 * c.u);
  const altoTarjetas = altoCaja - bloque.alto - filaAbajo - M.gap * 2.4;
  const tw = lado ? (anchoCaja - gapTarjetas) / 2 : anchoCaja;
  const th = lado ? altoTarjetas : (altoTarjetas - gapTarjetas) / 2;
  const pad = Math.round(34 * c.u);
  const claro = sup.tono === 'claro' || sup.tono === 'suave';
  const antesBg = claro ? (sup.tono === 'suave' ? '#FFFFFF' : p.suave) : 'rgba(255,255,255,0.12)';
  const antesTinta = claro ? sup.tinta : sup.tinta;
  const despuesBg = claro ? p.primarioBloque : p.fondo;
  const despuesTinta = textoSobre(despuesBg, ['#FFFFFF', p.tinta, p.oscuro], 4.5);
  const pildora = (t: string, bg: string, fg: string) => etiquetaNodo(c, t, fg, M.tamK, tw - pad * 2, { pildora: { bg, fg } });
  const flechaLibre = lado ? Math.round(86 * c.u * 0.42) : 0;
  const tarjeta = (texto: string, bg: string, tinta: string, et: ReturnType<typeof pildora>, borde?: string) => {
    const aj = ajustarTitulo(c, texto, tw - pad * 2 - flechaLibre, th - pad * 2 - (et?.alto ?? 0) * 2 - M.gap, Math.round(M.titMax * (lado ? 0.5 : 0.56)), { tamMin: Math.max(18, M.tamB * 0.8), maxLineas: 6 });
    return div(
      { width: Math.round(tw), height: Math.round(th), backgroundColor: bg, borderRadius: Math.round(26 * c.u), padding: pad, flexDirection: 'column', border: borde },
      et ? et.nodo : null,
      div({ flexGrow: 1, flexDirection: 'column', justifyContent: 'center', paddingBottom: et ? Math.round(et.alto * 0.6) : 0 }, nodoTexto(aj, { color: tinta })),
    );
  };
  const antesEt = pildora('Antes', claro ? hexARgba(p.tinta, 0.1) : 'rgba(255,255,255,0.16)', claro ? sup.tinta : '#FFFFFF');
  const despuesEt = pildora('Después', p.acento, textoSobre(p.acento, [p.oscuro, '#FFFFFF', p.tinta], 4.5));
  const flechaD = Math.round(86 * c.u);
  const flechaBg = p.acento;
  const flechaFg = textoSobre(flechaBg, [p.oscuro, '#FFFFFF'], 3);
  const flecha = div(
    { width: flechaD, height: flechaD, borderRadius: 9999, backgroundColor: flechaBg, alignItems: 'center', justifyContent: 'center', border: `${Math.round(6 * c.u)}px solid ${sup.fondo}` },
    img(svgADataUri(`<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48"><path d="M9 24h28M27 13l11 11-11 11" fill="none" stroke="${flechaFg}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" ${lado ? '' : 'transform="rotate(90 24 24)"'}/></svg>`), Math.round(flechaD * 0.5), Math.round(flechaD * 0.5)),
  );
  const yTarjetas = c.m.arriba + bloque.alto + M.gap * 1.2;
  const tarjetas = div(
    { flexDirection: lado ? 'row' : 'column', justifyContent: 'space-between', width: anchoCaja, height: Math.round(altoTarjetas) },
    tarjeta(partes[0], antesBg, antesTinta, antesEt),
    div({ paddingLeft: 0 }, tarjeta(partes[1], despuesBg, despuesTinta, despuesEt)),
  );
  const xFlecha = lado ? c.m.izq + tw + gapTarjetas / 2 - flechaD / 2 : c.W / 2 - flechaD / 2;
  const yFlecha = lado ? yTarjetas + altoTarjetas / 2 - flechaD / 2 : yTarjetas + th + gapTarjetas / 2 - flechaD / 2;
  return raiz(
    c,
    sup.fondo,
    abs({ left: c.m.izq, top: c.m.arriba }, bloque.nodo),
    abs({ left: c.m.izq, top: Math.round(yTarjetas) }, tarjetas),
    abs({ left: Math.round(xFlecha), top: Math.round(yFlecha) }, flecha),
    abs({ left: c.m.izq, bottom: c.m.abajo, width: anchoCaja, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, bt ? bt.nodo : div({}), fir.nodo),
  );
}

/* ═══════════════════════════ 8 · Fecha u horario ═══════════════════════════ */

function plantillaFechaHorario(c: Contexto): NodoSatori {
  const M = medidas(c);
  const v = c.variante % 3;
  const p = c.paleta;
  const sup = superficie(p, v === 0 ? 'claro' : v === 1 ? 'primario' : 'oscuro');
  const minWH = Math.min(c.W, c.H);
  const anchoCaja = c.W - c.m.izq - c.m.der;
  const altoCaja = c.H - c.m.arriba - c.m.abajo;
  const fir = firma(c, sup, M.firmaH * 0.9, anchoCaja * 0.42);
  const bt = c.llamada ? boton(c, c.llamada, sup, M.tamBtn, anchoCaja - fir.ancho - M.gap) : null;
  const filaAbajo = Math.max(fir.alto, bt?.alto ?? 0);
  const colTitulo = c.ancho ? anchoCaja * 0.44 : anchoCaja;
  const cardW = c.ancho ? anchoCaja - colTitulo - Math.round(48 * c.u) : anchoCaja;
  const filas = c.texto ? separarHorario(c.texto) : [];
  const conHoras = filas.some(([, h]) => h);

  // Tarjeta tipo calendario.
  const banda = Math.round((c.ancho ? 46 : 74) * c.u);
  const pad = Math.round((c.ancho ? 26 : 40) * c.u);
  const altoCardMax = c.ancho ? altoCaja - filaAbajo - M.gap : (altoCaja - filaAbajo - M.gap * 2.6) * 0.62;
  const cardBg = sup.tono === 'claro' ? '#FFFFFF' : p.fondo;
  const cardTinta = asegurarContraste(p.tinta, cardBg, 7);
  const cardEnfasis = asegurarContraste(p.primario, cardBg, 4.5);
  const bandaBg = sup.tono === 'primario' ? p.oscuro : p.primarioBloque;
  const tamFila = Math.round(M.tamB * 1.05);
  let contenidoCard: NodoSatori;
  let altoContenido = 0;
  if (conHoras) {
    const n = filas.length;
    const altoFila = Math.min(tamFila * 2.6, (altoCardMax - banda - pad * 2) / n);
    const nodos = filas.map(([dias, horas], i) => {
      const izq = ajustarCuerpo(c, dias, (cardW - pad * 2) * 0.5, altoFila * 0.9, tamFila, { peso: 700, maxLineas: 2 });
      const der = ajustarCuerpo(c, horas, (cardW - pad * 2) * 0.48, altoFila * 0.9, tamFila, { maxLineas: 2 });
      return div(
        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: cardW - pad * 2, height: Math.round(altoFila), borderTop: i === 0 ? undefined : `${Math.max(1, Math.round(2 * c.u))}px solid ${hexARgba(cardTinta, 0.1)}` },
        nodoTexto(izq, { color: cardTinta }),
        nodoTexto(der, { color: cardEnfasis, alinear: 'derecha' }),
      );
    });
    altoContenido = altoFila * n;
    contenidoCard = div({ flexDirection: 'column' }, ...nodos);
  } else {
    const aj = ajustarCuerpo(c, c.texto || c.nombre, cardW - pad * 2, Math.max(tamFila * 2, altoCardMax - banda - pad * 2), Math.round(tamFila * 1.2), { maxLineas: 6, peso: 700 });
    altoContenido = aj.alto;
    contenidoCard = nodoTexto(aj, { color: cardTinta }) ?? div({});
  }
  const anilloD = Math.round(banda * 0.36);
  const card = div(
    { flexDirection: 'column', width: Math.round(cardW), backgroundColor: cardBg, borderRadius: Math.round(28 * c.u), overflow: 'hidden', border: sup.tono === 'claro' ? `${Math.max(1, Math.round(2 * c.u))}px solid ${hexARgba(p.primario, 0.14)}` : undefined },
    div(
      { height: banda, backgroundColor: bandaBg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
      ...[0, 1, 2, 3].map((i) => div({ width: anilloD, height: anilloD, borderRadius: 9999, backgroundColor: cardBg, marginLeft: i === 0 ? 0 : Math.round(cardW * 0.16) })),
    ),
    div({ paddingTop: pad * 0.7, paddingBottom: pad * 0.7, paddingLeft: pad, paddingRight: pad, flexDirection: 'column' }, contenidoCard),
  );
  const altoCard = banda + pad * 1.4 + altoContenido;
  const altoTitulo = c.ancho ? altoCaja - filaAbajo - M.gap : altoCaja - filaAbajo - altoCard - M.gap * 2.6;
  const bloque = bloqueTexto(c, { ancho: colTitulo, alto: altoTitulo, sup, M, etiqueta: 'raya', cuerpo: false, boton: false, titMax: Math.round(M.titMax * 0.84) });
  const deco: Hijo[] = [];
  if (v === 0) deco.push(circulo(-minWH * 0.18, c.H - minWH * 0.36, minWH * 0.5, sup.detalle));
  if (v === 1) deco.push(iconoGiro(c, 2, minWH * 0.34, { a: '#FFFFFF', b: '#FFFFFF', mono: '#FFFFFF' }, { position: 'absolute', right: -minWH * 0.04, top: -minWH * 0.04, opacity: 0.12 }));
  if (v === 2) deco.push(puntos(c.m.izq, c.H - c.m.abajo * (c.historia ? 0.7 : 0.55), 7, 2, minWH * 0.03, Math.max(2, minWH * 0.005), 'rgba(255,255,255,0.2)'));
  const cuerpo = c.ancho
    ? div({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: anchoCaja, flexGrow: 1 }, bloque.nodo, card)
    : div({ flexDirection: 'column', width: anchoCaja, flexGrow: 1, justifyContent: 'center' }, bloque.nodo, div({ marginTop: Math.round(M.gap * 1.5) }, card));
  return raiz(
    c,
    sup.fondo,
    deco,
    abs(
      { left: c.m.izq, top: c.m.arriba, width: anchoCaja, height: altoCaja, flexDirection: 'column', justifyContent: 'space-between' },
      cuerpo,
      div({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: anchoCaja, marginTop: Math.round(M.gap * 0.6) }, bt ? bt.nodo : div({}), fir.nodo),
    ),
  );
}

/* ═══════════════════════════ Selector automático y entrada ═══════════════════════════ */

const FABRICAS: Record<string, (c: Contexto) => NodoSatori> = {
  foto_franja: plantillaFotoFranja,
  foto_marco: plantillaFotoMarco,
  cita: plantillaCita,
  tip: plantillaTip,
  promocion: plantillaPromocion,
  antes_despues: plantillaAntesDespues,
  fecha_horario: plantillaFechaHorario,
  tipografia: plantillaTipografia,
};

function elegirPlantillaAuto(p: PeticionPlantilla): string {
  const etiqueta = (p.etiqueta ?? '').toLowerCase();
  const titulo = (p.titulo ?? '').toLowerCase();
  const texto = p.texto ?? '';
  const v = Math.abs(p.variante ?? 0);
  const hayFoto = Boolean(p.foto && p.foto.byteLength > 0);
  if (/antes.*despu|despu[eé]s/.test(`${etiqueta} ${titulo}`) || /→|->/.test(texto)) return 'antes_despues';
  if (/horario|abrimos|agenda|fecha/.test(`${etiqueta} ${titulo}`)) return 'fecha_horario';
  if (/tip|consejo|gu[ií]a|sab[ií]as|pasos?\b/.test(`${etiqueta} ${titulo}`) || separarPasos(texto)) return 'tip';
  if (/testimonio|rese[nñ]a|dicen|opini/.test(`${etiqueta} ${titulo}`) || /^["«“]/.test((p.titulo ?? '').trim())) return 'cita';
  if (/promo|especial|nuevo|temporada|invita|esta semana/.test(`${etiqueta} ${titulo}`)) return hayFoto && v % 2 === 1 ? 'foto_franja' : 'promocion';
  if (hayFoto) return ['foto_franja', 'foto_marco', 'promocion'][v % 3];
  return ['tipografia', 'foto_marco', 'tip', 'promocion', 'tipografia'][v % 5];
}

/** Recorte tipo "cover" nativo en resvg para las fotos reales (evita el recorte defectuoso de satori). */
function aplicarCoverNativo(svg: string, fotoUri: string | null): string {
  if (!fotoUri) return svg;
  return svg.replace(/<image\b[^>]*>/g, (tag) => (tag.includes(fotoUri) ? tag.replace('preserveAspectRatio="none"', 'preserveAspectRatio="xMidYMid slice"') : tag));
}

export async function componerPlantilla(p: PeticionPlantilla): Promise<ImagenCompuesta> {
  const c = await prepararContexto(p);
  const nombrePlantilla = p.plantilla && p.plantilla !== 'auto' && FABRICAS[p.plantilla] ? p.plantilla : elegirPlantillaAuto(p);
  const arbol = (FABRICAS[nombrePlantilla] ?? plantillaTipografia)(c);
  const fuentes = cargarFuentesSatori([c.titulos.familia, c.cuerpo.familia]);
  const svgCrudo = await satori(arbol as unknown as Parameters<typeof satori>[0], { width: c.W, height: c.H, fonts: fuentes });
  const svg = aplicarCoverNativo(svgCrudo, c.foto);
  const hayFoto = Boolean(p.foto && p.foto.byteLength > 0);
  const formatoSalida: 'png' | 'jpeg' = p.salida ?? (c.foto || hayFoto ? 'jpeg' : 'png');
  const bytes = formatoSalida === 'jpeg' ? await svgAJpeg(svg, c.W, 88) : await svgAPng(svg, c.W);
  return { bytes, mime: formatoSalida === 'jpeg' ? 'image/jpeg' : 'image/png', ancho: c.W, alto: c.H, plantilla: nombrePlantilla };
}

/** Utilidad compartida para componer cualquier árbol de satori con fuentes del catálogo. */
export async function renderizarArbolSatori(
  arbol: NodoSatori,
  ancho: number,
  alto: number,
  familias: (string | null | undefined)[],
  salida: 'png' | 'jpeg' = 'png',
): Promise<Uint8Array> {
  const fuentes = cargarFuentesSatori(familias);
  const svg = await satori(arbol as unknown as Parameters<typeof satori>[0], { width: ancho, height: alto, fonts: fuentes });
  return salida === 'jpeg' ? svgAJpeg(svg, ancho, 88) : svgAPng(svg, ancho);
}

export { div as satoriDiv, img as satoriImg, contraste, aclarar, oscurecer, hexARgba, textoSobre };
