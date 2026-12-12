/**
 * Medición y ajuste de texto con las métricas reales de las fuentes del catálogo (carril E).
 *
 * Satori parte las líneas por su cuenta y no avisa si el texto se sale de su caja. Aquí medimos cada
 * palabra con opentype.js (las mismas fuentes que usa satori), partimos en líneas nosotros mismos y
 * buscamos el tamaño más grande que cabe en el ancho y el alto disponibles. Las líneas se dibujan ya
 * partidas y sin volver a envolverse: nada se desborda, nada queda cortado a la mitad.
 */
import opentype from 'opentype.js';
import { leerFuenteArrayBuffer, resolverFuente } from './fuentes';
import { div, type NodoSatori } from './nodos';

const cacheFuentes = new Map<string, opentype.Font>();

function fuenteOpentype(familia: string, peso: 400 | 700): opentype.Font {
  const info = resolverFuente(familia);
  const clave = `${info.slug}-${peso}`;
  let f = cacheFuentes.get(clave);
  if (!f) {
    f = opentype.parse(leerFuenteArrayBuffer(info.familia, peso));
    cacheFuentes.set(clave, f);
  }
  return f;
}

/** Ancho en px de un texto en una sola línea. `trackingEm` es el espaciado entre letras en em. */
export function medirTexto(texto: string, familia: string, peso: 400 | 700, tamano: number, trackingEm = 0): number {
  if (!texto) return 0;
  const f = fuenteOpentype(familia, peso);
  const escala = tamano / f.unitsPerEm;
  let x = 0;
  let n = 0;
  let anterior: opentype.Glyph | null = null;
  for (const ch of texto) {
    const g = f.charToGlyph(ch);
    if (anterior) x += f.getKerningValue(anterior, g) * escala;
    x += (g.advanceWidth ?? f.unitsPerEm * 0.5) * escala;
    anterior = g;
    n++;
  }
  return x + trackingEm * tamano * n;
}

/** ¿La fuente trae este carácter? (para no dibujar cuadritos vacíos). */
export function fuenteTieneCaracter(familia: string, peso: 400 | 700, ch: string): boolean {
  const g = fuenteOpentype(familia, peso).charToGlyph(ch);
  return Boolean(g && g.index !== 0);
}

/** Quita lo que ninguna fuente del catálogo puede dibujar (emojis, flechas, símbolos raros). */
export function limpiarParaFuente(texto: string, familia: string, peso: 400 | 700): string {
  const sustituciones: Record<string, string> = {
    '→': '›', '⟶': '›', '➜': '›', '←': '‹', '★': '*', '✓': '', '✔': '', '•': '·', ' ': ' ',
  };
  let salida = '';
  for (const ch of texto.normalize('NFC')) {
    if (/\s/.test(ch)) {
      salida += ' ';
      continue;
    }
    if (fuenteTieneCaracter(familia, peso, ch)) {
      salida += ch;
      continue;
    }
    const sust = sustituciones[ch];
    if (sust !== undefined && (sust === '' || fuenteTieneCaracter(familia, peso, sust))) salida += sust;
  }
  return salida.replace(/\s+/g, ' ').trim();
}

export interface OpcionesAjuste {
  familia: string;
  peso: 400 | 700;
  anchoMax: number;
  altoMax: number;
  tamMax: number;
  tamMin: number;
  /** Interlineado como múltiplo del tamaño (1.05 títulos, 1.35 párrafos). */
  interlineado: number;
  maxLineas?: number;
  trackingEm?: number;
  mayusculas?: boolean;
  /** Reparte las palabras para que las líneas queden parejas (sin una palabra sola al final). */
  balancear?: boolean;
}

export interface TextoAjustado {
  lineas: string[];
  tamano: number;
  /** Alto de línea en px. */
  linea: number;
  alto: number;
  /** Ancho de la línea más larga en px. */
  ancho: number;
  recortado: boolean;
  familia: string;
  peso: 400 | 700;
  trackingEm: number;
}

function partirPalabra(palabra: string, medir: (s: string) => number, anchoMax: number): string[] {
  const piezas: string[] = [];
  let actual = '';
  for (const ch of palabra) {
    if (actual && medir(`${actual}${ch}-`) > anchoMax) {
      piezas.push(`${actual}-`);
      actual = ch;
    } else {
      actual += ch;
    }
  }
  if (actual) piezas.push(actual);
  return piezas;
}

function envolver(palabras: string[], anchoMax: number, medir: (s: string) => number): string[] {
  const lineas: string[] = [];
  let actual = '';
  for (const p of palabras) {
    const candidata = actual ? `${actual} ${p}` : p;
    if (!actual || medir(candidata) <= anchoMax) {
      actual = candidata;
    } else {
      lineas.push(actual);
      actual = p;
    }
  }
  if (actual) lineas.push(actual);
  return lineas;
}

/**
 * Busca el tamaño más grande (entre tamMax y tamMin) con el que el texto cabe en la caja.
 * Si ni con tamMin cabe, recorta en la última línea que entra y termina con "…".
 */
export function ajustarTexto(texto: string, o: OpcionesAjuste): TextoAjustado {
  const tracking = o.trackingEm ?? 0;
  const base = limpiarParaFuente(o.mayusculas ? texto.toLocaleUpperCase('es-MX') : texto, o.familia, o.peso);
  const vacio: TextoAjustado = { lineas: [], tamano: o.tamMin, linea: 0, alto: 0, ancho: 0, recortado: false, familia: o.familia, peso: o.peso, trackingEm: tracking };
  if (!base) return vacio;

  const anchoUtil = o.anchoMax * 0.97;
  const palabrasCrudas = base.split(' ').filter(Boolean);
  const pasoDe = (t: number) => Math.max(1, Math.round(t * 0.035));

  let elegido: { lineas: string[]; tamano: number } | null = null;
  for (let t = Math.round(o.tamMax); t >= Math.round(o.tamMin); t -= pasoDe(t)) {
    const medir = (s: string) => medirTexto(s, o.familia, o.peso, t, tracking);
    if (palabrasCrudas.some((p) => medir(p) > anchoUtil)) continue;
    const lineas = envolver(palabrasCrudas, anchoUtil, medir);
    const alto = lineas.length * t * o.interlineado;
    if (alto <= o.altoMax + 0.5 && (!o.maxLineas || lineas.length <= o.maxLineas)) {
      elegido = { lineas, tamano: t };
      break;
    }
  }

  let recortado = false;
  if (!elegido) {
    const t = Math.round(o.tamMin);
    const medir = (s: string) => medirTexto(s, o.familia, o.peso, t, tracking);
    const palabras = palabrasCrudas.flatMap((p) => (medir(p) > anchoUtil ? partirPalabra(p, medir, anchoUtil) : [p]));
    let lineas = envolver(palabras, anchoUtil, medir);
    const caben = Math.max(1, Math.min(o.maxLineas ?? 99, Math.floor((o.altoMax + 0.5) / (t * o.interlineado))));
    if (lineas.length > caben) {
      lineas = lineas.slice(0, caben);
      // Se quitan palabras completas (nunca media palabra) y no se deja "de", "y" o "para" colgando al final.
      const conectora = /^(de|del|la|las|el|los|lo|le|y|e|o|u|ni|no|a|al|en|con|sin|para|por|que|como|tu|tus|su|sus|un|una|mi|mis)$/i;
      const palabrasUltima = lineas[caben - 1].replace(/[\s.,;:¡!¿?-]+$/, '').split(' ');
      while (palabrasUltima.length > 1 && (medir(`${palabrasUltima.join(' ')}…`) > anchoUtil || conectora.test(palabrasUltima[palabrasUltima.length - 1]))) {
        palabrasUltima.pop();
      }
      let ultima = palabrasUltima.join(' ').replace(/[\s.,;:-]+$/, '');
      while (ultima.length > 1 && medir(`${ultima}…`) > anchoUtil) {
        ultima = ultima.slice(0, -1).replace(/[\s.,;:-]+$/, '');
      }
      lineas[caben - 1] = `${ultima}…`;
      recortado = true;
    }
    elegido = { lineas, tamano: t };
  }

  // Si queda una palabra cortita sola en un renglón ("Te / esperamos"), se prueba un poco más chico
  // con menos renglones (hasta 78 % del tamaño elegido).
  if (!recortado && elegido.lineas.length >= 2 && elegido.lineas.some((l) => !l.includes(' ') && l.length <= 4)) {
    const n1 = elegido.lineas.length;
    for (let t = elegido.tamano - pasoDe(elegido.tamano); t >= Math.max(o.tamMin, elegido.tamano * 0.78); t -= pasoDe(t)) {
      const medirT = (s: string) => medirTexto(s, o.familia, o.peso, t, tracking);
      const lineasT = envolver(palabrasCrudas, anchoUtil, medirT);
      if (lineasT.length < n1 && lineasT.length * t * o.interlineado <= o.altoMax + 0.5) {
        elegido = { lineas: lineasT, tamano: t };
        break;
      }
    }
  }

  let { lineas } = elegido;
  const { tamano } = elegido;
  const medir = (s: string) => medirTexto(s, o.familia, o.peso, tamano, tracking);

  if (o.balancear !== false && !recortado && lineas.length > 1) {
    const n = lineas.length;
    const palabras = lineas.join(' ').split(' ');
    let bajo = Math.max(...palabras.map(medir));
    let alto = anchoUtil;
    for (let i = 0; i < 14 && alto - bajo > 1; i++) {
      const medio = (bajo + alto) / 2;
      if (envolver(palabras, medio, medir).length <= n) alto = medio;
      else bajo = medio;
    }
    const balanceadas = envolver(palabras, alto, medir);
    if (balanceadas.length === n) lineas = balanceadas;
  }

  const ancho = Math.max(...lineas.map(medir));
  const linea = Math.round(tamano * o.interlineado * 100) / 100;
  return { lineas, tamano, linea, alto: lineas.length * linea, ancho, recortado, familia: o.familia, peso: o.peso, trackingEm: tracking };
}

export interface EstiloTexto {
  color: string;
  alinear?: 'izquierda' | 'centro' | 'derecha';
  opacidad?: number;
  /** Mayúsculas ya vienen aplicadas por `ajustarTexto`; esto solo es para el espaciado. */
  sombra?: string;
}

/** Dibuja un texto ya ajustado: una caja por línea, sin volver a partir. */
export function nodoTexto(aj: TextoAjustado, e: EstiloTexto): NodoSatori | null {
  if (aj.lineas.length === 0) return null;
  const alinear = e.alinear === 'centro' ? 'center' : e.alinear === 'derecha' ? 'flex-end' : 'flex-start';
  return div(
    {
      flexDirection: 'column',
      alignItems: alinear,
      opacity: e.opacidad,
      flexShrink: 0,
    },
    ...aj.lineas.map((l) =>
      div(
        {
          height: aj.linea,
          lineHeight: `${aj.linea}px`,
          fontFamily: aj.familia,
          fontWeight: aj.peso,
          fontSize: aj.tamano,
          letterSpacing: aj.trackingEm ? `${aj.trackingEm}em` : undefined,
          color: e.color,
          whiteSpace: 'pre',
          textShadow: e.sombra,
        },
        l,
      ),
    ),
  );
}

/**
 * Título con la última palabra resaltada con un "marcatexto" de color (detalle editorial).
 * Si la última línea es muy corta o el resaltado no contrasta, se dibuja normal.
 */
export function nodoTextoResaltado(
  aj: TextoAjustado,
  e: EstiloTexto & { fondoResalte: string; colorResalte: string },
): NodoSatori | null {
  if (aj.lineas.length === 0) return null;
  const alinear = e.alinear === 'centro' ? 'center' : e.alinear === 'derecha' ? 'flex-end' : 'flex-start';
  const ultima = aj.lineas[aj.lineas.length - 1];
  const corte = ultima.lastIndexOf(' ');
  const inicio = corte > 0 ? ultima.slice(0, corte) : '';
  const resaltada = corte > 0 ? ultima.slice(corte + 1) : ultima;
  const espacio = medirTexto(' ', aj.familia, aj.peso, aj.tamano, aj.trackingEm);
  const estiloLinea = {
    height: aj.linea,
    lineHeight: `${aj.linea}px`,
    fontFamily: aj.familia,
    fontWeight: aj.peso,
    fontSize: aj.tamano,
    letterSpacing: aj.trackingEm ? `${aj.trackingEm}em` : undefined,
    whiteSpace: 'pre',
  } as const;
  const padX = Math.round(aj.tamano * 0.12);
  return div(
    { flexDirection: 'column', alignItems: alinear, flexShrink: 0 },
    ...aj.lineas.slice(0, -1).map((l) => div({ ...estiloLinea, color: e.color }, l)),
    div(
      { flexDirection: 'row', alignItems: 'center', height: aj.linea },
      inicio ? div({ ...estiloLinea, color: e.color, marginRight: espacio }, inicio) : null,
      div(
        {
          ...estiloLinea,
          color: e.colorResalte,
          backgroundColor: e.fondoResalte,
          paddingLeft: padX,
          paddingRight: padX,
          marginLeft: -padX,
          marginRight: -padX,
          borderRadius: Math.round(aj.tamano * 0.1),
          height: Math.round(aj.linea * 0.96),
          lineHeight: `${Math.round(aj.linea * 0.96)}px`,
        },
        resaltada,
      ),
    ),
  );
}
