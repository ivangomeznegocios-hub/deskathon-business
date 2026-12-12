/**
 * DISPOSICIÓN DEL HORMIGUERO · dónde va cada cosa, en pixeles de arte.
 *
 *   ┌ cielo ──────────────────────────────┐
 *   │  caseta   Gerenta  (montículo)  llegadas │  ← superficie
 *   ├ pasto ═══════════╦══════════════════┤
 *   │ [nido] ══════════╬══ [cámara] [cámara] │  ← ramal de la hormiguita orden 0 (estrato 1)
 *   │ [cámara] ════════╬══ [cámara] [cámara] │
 *   │          …       ║        …          │  ← estratos 2 y 3
 *
 * Una fila de ramal = un pasillo a la izquierda y otro a la derecha del túnel central, con cámaras
 * en forma de domo. La primera casilla izquierda del primer renglón es el nido de la hormiguita.
 * El ancho manda: en celular cabe una cámara por lado; en el panel, dos o más.
 */
import type { Camara, ClaveRama, EstadoNegocio } from '../../../shared/contrato';
import { RAMAS } from '../../../shared/contrato';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CamaraUbicada {
  id: string;
  hormiga: ClaveRama;
  /** Interior de la sala (domo). El piso es `sala.y + sala.h`. */
  sala: Rect;
  piso: number;
  /** 1 = a la derecha del túnel central, -1 = a la izquierda. */
  lado: 1 | -1;
  fila: number;
  /** Franja de texto debajo del piso. */
  texto: Rect;
  /** Dónde se para la hormiguita a trabajar (centro de sus patas) y hacia dónde mira. */
  puesto: { x: number; dir: 1 | -1 };
  /** Distancia desde el túnel central (para la animación de excavar). */
  distancia: number;
}

export interface Pasillo {
  piso: number;
  lado: 1 | -1;
  /** Extremo pegado al túnel central y extremo lejano. */
  desde: number;
  hasta: number;
  fila: number;
}

export interface RamaUbicada {
  clave: ClaveRama;
  orden: number;
  estrato: number;
  y0: number;
  y1: number;
  nido: Rect;
  nidoPiso: number;
  /** Franja con el nombre de la hormiguita, debajo del nido. */
  nidoTexto: Rect;
  pasillos: Pasillo[];
  camaras: CamaraUbicada[];
  /** Piso del renglón más hondo. */
  fondo: number;
}

export interface Superficie {
  /** Línea donde se paran las cosas de la superficie. */
  ras: number;
  entradaX: number;
  monticulo: Rect;
  caseta: Rect;
  tablero: Rect;
  gerenta: { x: number; dir: 1 | -1 };
  /** Dónde aparece cada hormiguita al ser llamada (¡fum!). */
  llegadas: { x: number; y: number }[];
  nubes: { y: number; ancho: number }[];
}

export interface Mapa {
  /** Pixeles de pantalla por pixel de arte. */
  escala: number;
  ancho: number;
  alto: number;
  /** Alto visible del contenedor, en pixeles de arte. */
  altoVista: number;
  /** Arriba del pasto. */
  cielo: number;
  /** Donde empieza la tierra (debajo del pasto). */
  suelo: number;
  pozo: { x0: number; x1: number; cx: number; arriba: number; fondo: number };
  estratos: { y0: number; y1: number }[];
  ramas: RamaUbicada[];
  camaras: Map<string, CamaraUbicada>;
  superficie: Superficie;
  /** A dónde se desplaza la vista al bajar al hormiguero (pixeles de arte). */
  vistaAbajo: number;
  /** Cuántas cámaras caben por lado en cada renglón. */
  porLado: number;
}

export const MEDIDA = {
  pozo: 26,
  pasillo: 26,
  sala: 38,
  banda: 16,
  separacion: 6,
  margen: 4,
  // A4 · Arriba de cada túnel va el letrero de su departamento (franjas de tierra de la vuelta del dueño).
  ramaArriba: 19,
  nido: 40,
  minCasilla: 50,
  salaMax: 60,
  pasto: 6,
} as const;

const FILA = MEDIDA.sala + MEDIDA.banda + MEDIDA.separacion;

export function escalaPara(anchoCss: number): number {
  if (anchoCss >= 1280) return 4;
  if (anchoCss >= 760) return 3;
  return 2;
}

/** Estrato (0, 1, 2) según el orden de llamada y cuántas ramas hay. */
export function estratoDe(indice: number, total: number): number {
  if (total <= 1) return 0;
  return Math.min(2, Math.floor((indice * 3) / total));
}

export interface EntradaMapa {
  anchoCss: number;
  altoCss: number;
  /** Escena 0: todavía no hay negocio (cielo más grande para la tarjeta de inicio). */
  inicio: boolean;
  /** Ramas con túnel, en orden de llamada, con sus cámaras. */
  ramas: { clave: ClaveRama; orden: number; camaras: Camara[] }[];
}

/** Ramas con túnel, ordenadas por `hormiga.orden`. */
export function ramasDelEstado(estado: EstadoNegocio | null): EntradaMapa['ramas'] {
  if (!estado) return [];
  const resultado: EntradaMapa['ramas'] = [];
  for (const clave of RAMAS) {
    const camaras = estado.camaras.filter((c) => c.hormiga === clave).sort((a, b) => a.orden - b.orden);
    if (camaras.length === 0) continue;
    const h = estado.hormigas.find((x) => x.clave === clave);
    resultado.push({ clave, orden: h?.orden ?? 99, camaras });
  }
  return resultado.sort((a, b) => a.orden - b.orden || RAMAS.indexOf(a.clave) - RAMAS.indexOf(b.clave));
}

export function calcularMapa(e: EntradaMapa): Mapa {
  const escala = escalaPara(e.anchoCss);
  // Hacia arriba: el sobrante (menos de un pixel de arte) lo recorta el contenedor, sin rayitas al lado.
  const ancho = Math.max(150, Math.ceil(e.anchoCss / escala));
  const altoVista = Math.max(36, Math.ceil(e.altoCss / escala));
  const M = MEDIDA;

  /* ── Cielo y superficie ── */
  // Vista chiquita (franja sobre el cajón del celular): la superficie se compacta arriba.
  const cielo = e.inicio
    ? Math.max(46, Math.round(altoVista * 0.5))
    : altoVista < 150
      ? Math.max(30, altoVista - 10)
      : Math.max(72, Math.min(170, Math.round(altoVista * 0.42)));
  const suelo = cielo + M.pasto;
  const ras = cielo + 3;
  const cx = Math.round(ancho / 2);
  const monticulo: Rect = { x: cx - 24, y: cielo - 14, w: 48, h: 16 };
  const casetaW = 30;
  const casetaX = Math.max(M.margen + 2, monticulo.x - 30 - casetaW);
  const caseta: Rect = { x: casetaX, y: ras - 30, w: casetaW, h: 30 };
  const tablero: Rect = { x: caseta.x + 4, y: caseta.y + 5, w: caseta.w - 8, h: 11 };
  const gerentaX = Math.round((caseta.x + caseta.w + monticulo.x) / 2) + 1;

  // Llegadas: a la derecha del montículo; si no caben en una fila, dos filas escalonadas.
  const zona0 = monticulo.x + monticulo.w + 12;
  const zona1 = ancho - 12;
  const caben = Math.max(1, Math.floor((zona1 - zona0) / 22) + 1);
  const llegadas: { x: number; y: number }[] = [];
  for (let i = 0; i < 5; i++) {
    if (caben >= 5) llegadas.push({ x: zona0 + i * Math.min(26, (zona1 - zona0) / 4), y: ras });
    else {
      const fila = i % 2;
      const col = Math.floor(i / 2);
      const paso = Math.min(26, (zona1 - zona0) / 2);
      llegadas.push({ x: Math.min(zona1, zona0 + col * paso + (fila ? paso / 2 : 0)), y: ras + (fila ? 2 : -3) });
    }
  }

  /* ── Casillas por lado ── */
  const pozoX0 = cx - Math.round(M.pozo / 2);
  const pozoX1 = pozoX0 + M.pozo;
  const anchoLado = Math.min(pozoX0 - M.margen, ancho - M.margen - pozoX1) - 2;
  const porLado = Math.max(1, Math.min(4, Math.floor(anchoLado / M.minCasilla)));
  const casilla = Math.floor(anchoLado / porLado);

  /* ── Ramas ── */
  const ramas: RamaUbicada[] = [];
  const camaras = new Map<string, CamaraUbicada>();
  const total = e.ramas.length;
  let y = suelo + 10;
  const estratos: { y0: number; y1: number }[] = [
    { y0: suelo, y1: suelo },
    { y0: suelo, y1: suelo },
    { y0: suelo, y1: suelo },
  ];
  let estratoActual = 0;
  estratos[0].y0 = suelo;

  e.ramas.forEach((r, i) => {
    const estrato = estratoDe(i, total);
    while (estratoActual < estrato) {
      // Frontera entre estratos: un respiro de tierra.
      estratos[estratoActual].y1 = y + 2;
      estratoActual++;
      estratos[estratoActual].y0 = y + 2;
      y += 10;
    }
    const y0 = y;
    const casillas = r.camaras.length + 1; // +1 por el nido
    const renglones = Math.max(1, Math.ceil(casillas / (porLado * 2)));
    const pisos = Array.from({ length: renglones }, (_, f) => y0 + MEDIDA.ramaArriba + M.sala + f * FILA);

    // Ubica cada cámara: por renglón, primero la derecha (cerca → lejos), luego la izquierda.
    const ubicadas: CamaraUbicada[] = [];
    const extremos: Record<string, number> = {};
    let k = 0;
    const casillaX = (lado: 1 | -1, j: number) => (lado === 1 ? pozoX1 + 2 + j * casilla : pozoX0 - 2 - (j + 1) * casilla);
    for (let f = 0; f < renglones && k < r.camaras.length; f++) {
      for (const lado of [1, -1] as const) {
        for (let j = 0; j < porLado && k < r.camaras.length; j++) {
          if (f === 0 && lado === -1 && j === 0) continue; // nido
          const c = r.camaras[k++];
          const x = casillaX(lado, j);
          // Domos separados por tierra: el pasillo los une por abajo.
          const anchoSala = Math.min(casilla - 8, M.salaMax);
          const sala: Rect = { x: x + Math.round((casilla - anchoSala) / 2), y: pisos[f] - M.sala, w: anchoSala, h: M.sala };
          const piso = pisos[f];
          const ubic: CamaraUbicada = {
            id: c.id,
            hormiga: r.clave,
            sala,
            piso,
            lado,
            fila: f,
            texto: { x: x + 1, y: piso + 2, w: casilla - 2, h: M.banda - 2 },
            puesto: { x: lado === 1 ? sala.x + 15 : sala.x + sala.w - 15, dir: lado },
            distancia: lado === 1 ? sala.x + sala.w / 2 - pozoX1 : pozoX0 - (sala.x + sala.w / 2),
          };
          ubicadas.push(ubic);
          camaras.set(c.id, ubic);
          const llave = `${f}|${lado}`;
          extremos[llave] = lado === 1 ? Math.max(extremos[llave] ?? pozoX1, sala.x + sala.w) : Math.min(extremos[llave] ?? pozoX0, sala.x);
        }
      }
    }

    // Nido: pegado al túnel central, a la izquierda del primer renglón.
    const nidoW = Math.min(M.nido, casilla - 4);
    const nido: Rect = { x: pozoX0 - 2 - nidoW, y: pisos[0] - M.sala + 6, w: nidoW, h: M.sala - 6 };
    const llaveNido = `0|-1`;
    extremos[llaveNido] = Math.min(extremos[llaveNido] ?? pozoX0, nido.x);

    const pasillos: Pasillo[] = Object.entries(extremos).map(([llave, hasta]) => {
      const [f, lado] = llave.split('|').map(Number);
      return { fila: f, lado: lado as 1 | -1, piso: pisos[f], desde: lado === 1 ? pozoX1 : pozoX0, hasta };
    });

    const y1 = pisos[renglones - 1] + M.banda + M.separacion;
    ramas.push({
      clave: r.clave,
      orden: r.orden,
      estrato,
      y0,
      y1,
      nido,
      nidoPiso: pisos[0],
      nidoTexto: { x: nido.x - 4, y: pisos[0] + 2, w: nido.w + 8, h: M.banda - 2 },
      pasillos,
      camaras: ubicadas,
      fondo: pisos[renglones - 1],
    });
    y = y1 + 2;
  });

  // Estratos vacíos: un mínimo de tierra para que siempre se vean los tres.
  const finRamas = y + 6;
  const vistaAbajo = Math.max(0, cielo - 48);
  // Abajo queda tierra de sobra: la píldora guía de A2 flota encima del hormiguero (~70 px).
  // Sin túneles todavía (escenas 0 a 2) el mundo mide justo la vista: nada que desplazar.
  const minimo = total === 0 ? altoVista : Math.max(finRamas + Math.ceil(96 / escala), vistaAbajo + altoVista, altoVista);
  if (total === 0) {
    const resto = Math.max(24, minimo - suelo);
    estratos[0] = { y0: suelo, y1: suelo + Math.round(resto * 0.36) };
    estratos[1] = { y0: estratos[0].y1, y1: suelo + Math.round(resto * 0.68) };
    estratos[2] = { y0: estratos[1].y1, y1: suelo + resto };
  } else {
    estratos[estratoActual].y1 = finRamas;
    for (let s = estratoActual + 1; s < 3; s++) {
      estratos[s] = { y0: estratos[s - 1].y1, y1: estratos[s - 1].y1 + 28 };
    }
    estratos[2].y1 = Math.max(estratos[2].y1, minimo);
  }
  const alto = Math.max(minimo, estratos[2].y1);
  estratos[2].y1 = alto;

  const fondoPozo = ramas.length ? Math.max(...ramas.map((r) => r.fondo)) + 2 : suelo + 10;

  return {
    escala,
    ancho,
    alto,
    altoVista,
    cielo,
    suelo,
    pozo: { x0: pozoX0, x1: pozoX1, cx, arriba: suelo - 2, fondo: fondoPozo },
    estratos,
    ramas,
    camaras,
    superficie: {
      ras,
      entradaX: cx,
      monticulo,
      caseta,
      tablero,
      gerenta: { x: gerentaX, dir: 1 },
      llegadas,
      nubes: [
        { y: Math.max(2, Math.min(Math.round(cielo * 0.22), cielo - 32)), ancho: 26 },
        { y: Math.max(4, Math.min(Math.round(cielo * 0.5), cielo - 26)), ancho: 20 },
      ],
    },
    vistaAbajo,
    porLado,
  };
}

/** Estrato en el que cae una altura (para el color del túnel). */
export function estratoEn(mapa: Mapa, y: number): number {
  for (let i = 0; i < 3; i++) if (y < mapa.estratos[i].y1) return i;
  return 2;
}
