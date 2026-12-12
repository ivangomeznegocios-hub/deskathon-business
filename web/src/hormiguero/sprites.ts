/**
 * EL ELENCO EN PIXEL ART · cuerpo base de hormiga (grilla 24×24) + capa de accesorio por hormiguita.
 *
 *   Cuerpo: cabeza (4 caras), tórax, abdomen y 6 patitas que se trazan según la pose.
 *   Accesorio: sombrero (encima de la cabeza), prenda (sobre el tórax) y herramienta (en la patita).
 *   Poses: parado, caminar (4 cuadros), trabajar, saludar, saltar, excavar, sentarse con cafecito…
 *
 * Todo mira a la derecha; para la izquierda se voltea el búfer completo.
 */
import type { ClaveHormiga } from '../../../shared/contrato';
import { ACENTO, APOYO, CUERPO } from './paleta';
import { grilla, linea, nuevosPixeles, punto, type Paleta, type Pixeles } from './pixeles';

export const LADO = 24;

type P2 = readonly [number, number];

/* ═══════════════════════════ Partes del cuerpo ═══════════════════════════ */

const CABEZAS = {
  lado: [
    '..ooooo..',
    '.obbbbbo.',
    'obhhbbbbo',
    'obhbwwwbo',
    'obbbwwpbo',
    'obbbwwpbo',
    'obrrbbbpo',
    '.obbbbbo.',
    '..ooooo..',
  ],
  parpadeo: [
    '..ooooo..',
    '.obbbbbo.',
    'obhhbbbbo',
    'obhbbbbbo',
    'obbbbbbbo',
    'obbbpppbo',
    'obrrbbbpo',
    '.obbbbbo.',
    '..ooooo..',
  ],
  feliz: [
    '..ooooo..',
    '.obbbbbo.',
    'obhhbbbbo',
    'obhbbpbbo',
    'obbbpbpbo',
    'obbbbbbbo',
    'obrrbbbpo',
    '.obbbbbo.',
    '..ooooo..',
  ],
  atenta: [
    '..ooooo..',
    '.obbbbbo.',
    'obhhwwpbo',
    'obhbwwpbo',
    'obbbwwwbo',
    'obbbbbbbo',
    'obrrbbbpo',
    '.obbbbbo.',
    '..ooooo..',
  ],
  frente: [
    '..ooooo..',
    '.obbbbbo.',
    'obhbbbbbo',
    'obwwbwwbo',
    'obwpbwpbo',
    'obwpbwpbo',
    'orbbbbbro',
    '.obbpbbo.',
    '..ooooo..',
  ],
  frenteFeliz: [
    '..ooooo..',
    '.obbbbbo.',
    'obhbbbbbo',
    'obbbbbbbo',
    'oppbbbppo',
    'obbbbbbbo',
    'orbpppbro',
    '.obbbbbo.',
    '..ooooo..',
  ],
} as const;

export type Cara = keyof typeof CABEZAS;

const TORAX = ['.oooo.', 'obhbbo', 'obbbbo', 'obbbbo', '.oooo.'];

const ABDOMEN = ['..oooo..', '.obbbbo.', 'obhhbbbo', 'obhbbbbo', 'obbbbbbo', 'obbbbbbo', '.obbbbo.', '..oooo..'];

const PALETA_CUERPO: Paleta = {
  o: CUERPO.contorno,
  b: CUERPO.cuerpo,
  h: CUERPO.brillo,
  w: CUERPO.ojo,
  p: CUERPO.pupila,
  r: CUERPO.chapeta,
};

/** Dónde va cada parte en la grilla 24×24 (pose base). */
const ORIGEN = { abdomen: [1, 12] as P2, torax: [8, 13] as P2, cabeza: [12, 5] as P2 };

/* ═══════════════════════════ Patitas ═══════════════════════════ */

interface Pata {
  cadera: P2;
  rodilla: P2;
  pie: P2;
  cerca: boolean;
}

// 0–2 lejanas (se dibujan detrás), 3–5 cercanas. Orden: delantera, media, trasera.
const PATAS_PARADO: Pata[] = [
  { cadera: [13, 16], rodilla: [16, 19], pie: [17, 23], cerca: false },
  { cadera: [11, 16], rodilla: [13, 20], pie: [13, 23], cerca: false },
  { cadera: [10, 16], rodilla: [9, 19], pie: [8, 23], cerca: false },
  { cadera: [12, 17], rodilla: [14, 19], pie: [15, 23], cerca: true },
  { cadera: [11, 17], rodilla: [11, 20], pie: [10, 23], cerca: true },
  { cadera: [9, 17], rodilla: [7, 19], pie: [5, 23], cerca: true },
];

const TRIPODE_A = new Set([3, 5, 1]);

function mover(p: Pata, dx: number, alza: number): Pata {
  return { ...p, rodilla: [p.rodilla[0] + dx / 2, p.rodilla[1] - alza], pie: [p.pie[0] + dx, p.pie[1] - alza] };
}

function patasCaminar(cuadro: number): Pata[] {
  const dxA = [2, 0, -2, 0][cuadro % 4];
  const alzaA = [0, 0, 0, 1][cuadro % 4];
  const dxB = [-2, 0, 2, 0][cuadro % 4];
  const alzaB = [0, 1, 0, 0][cuadro % 4];
  return PATAS_PARADO.map((p, i) => (TRIPODE_A.has(i) ? mover(p, dxA, alzaA) : mover(p, dxB, alzaB)));
}

/** La patita delantera cercana sostiene algo en `mano`. */
function conMano(base: Pata[], mano: P2, rodilla: P2): Pata[] {
  return base.map((p, i) => (i === 3 ? { cadera: [12, 16] as P2, rodilla, pie: mano, cerca: true } : p));
}

function patasEncogidas(): Pata[] {
  return [
    { cadera: [13, 16], rodilla: [15, 18], pie: [16, 20], cerca: false },
    { cadera: [11, 16], rodilla: [12, 19], pie: [13, 20], cerca: false },
    { cadera: [10, 16], rodilla: [8, 18], pie: [9, 20], cerca: false },
    { cadera: [12, 17], rodilla: [14, 18], pie: [15, 20], cerca: true },
    { cadera: [11, 17], rodilla: [10, 19], pie: [11, 20], cerca: true },
    { cadera: [9, 17], rodilla: [7, 18], pie: [6, 20], cerca: true },
  ];
}

function patasSentada(): Pata[] {
  return [
    { cadera: [13, 19], rodilla: [16, 21], pie: [18, 23], cerca: false },
    { cadera: [11, 19], rodilla: [13, 22], pie: [14, 23], cerca: false },
    { cadera: [10, 19], rodilla: [9, 22], pie: [11, 23], cerca: false },
    { cadera: [12, 20], rodilla: [15, 21], pie: [17, 19], cerca: true },
    { cadera: [11, 20], rodilla: [12, 22], pie: [15, 23], cerca: true },
    { cadera: [9, 20], rodilla: [8, 22], pie: [12, 23], cerca: true },
  ];
}

function patasExcavar(cuadro: number): Pata[] {
  const base = PATAS_PARADO.map((p) => ({ ...p }));
  const adelante = cuadro % 2 === 0;
  base[3] = { cadera: [12, 17], rodilla: [16, 18], pie: adelante ? [19, 22] : [17, 23], cerca: true };
  base[0] = { cadera: [13, 16], rodilla: [17, 18], pie: adelante ? [18, 23] : [20, 22], cerca: false };
  return base;
}

/* ═══════════════════════════ Antenas ═══════════════════════════ */

type Antenas = 'normal' | 'arriba' | 'rebote' | 'caidas';

/** [base, codo, punta] relativas a la esquina de la cabeza. */
const ANTENAS_LADO: Record<Antenas, [P2, P2, P2][]> = {
  normal: [
    [[7, 1], [9, -1], [11, -2]],
    [[6, 1], [7, -2], [9, -4]],
  ],
  arriba: [
    [[7, 1], [8, -2], [10, -4]],
    [[6, 1], [6, -2], [7, -5]],
  ],
  rebote: [
    [[7, 1], [9, -1], [11, -1]],
    [[6, 1], [7, -2], [9, -3]],
  ],
  caidas: [
    [[7, 1], [9, 0], [11, 1]],
    [[6, 1], [8, -1], [10, 0]],
  ],
};

/** De frente salen de la coronilla hacia afuera; van DEBAJO del sombrero y asoman por arriba. */
const ANTENAS_FRENTE: Record<Antenas, [P2, P2, P2][]> = {
  normal: [
    [[3, 1], [2, -3], [0, -5]],
    [[5, 1], [6, -3], [8, -5]],
  ],
  arriba: [
    [[3, 1], [3, -3], [2, -5]],
    [[5, 1], [5, -3], [6, -5]],
  ],
  rebote: [
    [[3, 1], [2, -3], [0, -4]],
    [[5, 1], [6, -3], [8, -4]],
  ],
  caidas: [
    [[3, 1], [1, -2], [-1, -2]],
    [[5, 1], [7, -2], [9, -2]],
  ],
};

/* ═══════════════════════════ Accesorios ═══════════════════════════ */

interface Capa {
  filas: readonly string[];
  /** Desplazamiento respecto a la esquina de la cabeza (sombrero) o del tórax (prenda). */
  dx: number;
  dy: number;
}

interface Herramienta {
  filas: readonly string[];
  /** Pixel de la grilla que queda en la "mano". */
  agarre: P2;
}

export interface Disfraz {
  sombreroLado: Capa | null;
  sombreroFrente: Capa | null;
  /** Se dibuja ENCIMA de las antenas (audífonos, sombreros con ala). */
  antenasDebajo: boolean;
  prenda: Capa | null;
  /** Herramienta del oficio: cuadros para el bucle de trabajo. */
  herramienta: Herramienta[];
  /** Lo que carga cuando camina (si es distinto a la herramienta). */
  carga: Herramienta | null;
  paleta: Paleta;
}

function paletaAcento(clave: ClaveHormiga): Paleta {
  const a = ACENTO[clave];
  return {
    a: a.base,
    A: a.oscuro,
    L: a.claro,
    W: APOYO.blanco,
    g: APOYO.gris,
    G: APOYO.grisOscuro,
    s: APOYO.grisClaro,
    k: APOYO.negro,
    R: APOYO.rojo,
    n: APOYO.madera,
    N: APOYO.maderaOscura,
    v: APOYO.vidrio,
    B: APOYO.ladrillo,
    O: APOYO.ladrilloOscuro,
    P: APOYO.papel,
    c: APOYO.cafe,
    y: APOYO.amarillo,
    o: CUERPO.contorno,
  };
}

const PORTAPAPELES: Herramienta = {
  filas: ['..gg..', '.nggn.', 'nPPPPn', 'nPGGPn', 'nPPPPn', 'nPGGPn', 'nPPPPn', '.nnnn.'],
  agarre: [0, 5],
};
const PORTAPAPELES_ANOTA: Herramienta = {
  filas: ['..gg..', '.nggn.', 'nPPPPn', 'nPGGPn', 'nPPPPn', 'nPGPPn', 'nPPPPn', '.nnnn.'],
  agarre: [0, 5],
};
const LUPA: Herramienta = {
  filas: ['..ggg.', '.gvvvg', '.gvWvg', '.gvvvg', '..ggg.', '.N....', 'N.....'],
  agarre: [0, 6],
};

const DISFRACES: Record<ClaveHormiga, Disfraz> = {
  gerenta: {
    sombreroLado: {
      filas: ['.....AAA....', '...AaLLaaA..', '..AaLaaaaaA.', '..aaaaaaaaa.', 'AAAAAAAAAAAA'],
      dx: -2,
      dy: -3,
    },
    sombreroFrente: {
      filas: ['....AAA....', '..AaLLaaA..', '.AaLaaaaaA.', '.aaaaaaaaa.', 'AAAAAAAAAAA'],
      dx: -1,
      dy: -3,
    },
    antenasDebajo: false,
    prenda: null,
    herramienta: [PORTAPAPELES, PORTAPAPELES_ANOTA, LUPA],
    carga: PORTAPAPELES,
    paleta: paletaAcento('gerenta'),
  },
  marca: {
    sombreroLado: {
      filas: ['.......A....', '..aaaaaaaa..', '.aLLaaaaaaaa', 'aaaaaaaaaaA.', '.AAAAAAAA...'],
      dx: -3,
      dy: -3,
    },
    sombreroFrente: {
      filas: ['......A....', '.aaaaaaaa..', 'aLLaaaaaaaa', 'aaaaaaaaaaA', '.AAAAAAAAA.'],
      dx: -1,
      dy: -3,
    },
    antenasDebajo: false,
    prenda: null,
    herramienta: [
      { filas: ['.a.', 'aLa', 'aaa', '.g.', '.g.', '.n.', '.n.', '.n.', '.N.'], agarre: [1, 6] },
      { filas: ['....La', '...aaa', '..gg..', '.nn...', 'nn....', 'N.....'], agarre: [1, 4] },
      { filas: ['aL....', 'aaa...', '..gg..', '...nn.', '....nn', '.....N'], agarre: [4, 4] },
    ],
    // Un cuadrito con su diseño (lo que va a colgar en la cámara).
    carga: { filas: ['NNNNNNN', 'NPaaPPN', 'NPaLaPN', 'NPPaaPN', 'NNNNNNN'], agarre: [3, 4] },
    paleta: paletaAcento('marca'),
  },
  redes: {
    sombreroLado: {
      filas: ['...aaaaa...', '..a.....a..', '.a.......a.', '.a.........', '.AA........', 'AaLA.......', 'AaaA.......', '.AA........'],
      dx: 0,
      dy: -2,
    },
    sombreroFrente: {
      filas: ['...aaaaa...', '..a.....a..', '.a.......a.', '.a.......a.', 'AA.......AA', 'aA.......Aa', 'aA.......Aa', 'AA.......AA'],
      dx: -1,
      dy: -2,
    },
    antenasDebajo: true,
    prenda: null,
    herramienta: [
      { filas: ['.kk....', 'kkkkkkk', 'kGsvsGk', 'kGvWvGk', 'kGsvsGk', 'kkkkkkk'], agarre: [0, 4] },
      { filas: ['.kkW...', 'kkkkkkk', 'kGsvsGk', 'kGvWvGk', 'kGsvsGk', 'kkkkkkk'], agarre: [0, 4] },
    ],
    // Una foto instantánea para su tablero.
    carga: { filas: ['PPPPPP', 'PvvvvP', 'PvyvLP', 'PaaaaP', 'PPPPPP', 'PPPPPP'], agarre: [3, 5] },
    paleta: paletaAcento('redes'),
  },
  visibilidad: {
    sombreroLado: {
      filas: ['....aaaa....', '...aLaaaa...', '..aaaaaaaa..', '..AAARAAAA..', 'AAAAAAAAAAAA'],
      dx: -2,
      dy: -4,
    },
    sombreroFrente: {
      filas: ['...aaaaa...', '..aLaaaaa..', '..aaaaaaa..', '..AAAARAA..', 'AAAAAAAAAAA'],
      dx: -1,
      dy: -4,
    },
    antenasDebajo: false,
    prenda: null,
    herramienta: [
      { filas: ['.kk.kk.', 'kvvkvvk', 'kvWkvWk', '.kk.kk.'], agarre: [0, 3] },
      { filas: ['.kk.kk.', 'kvWkvWk', 'kvvkvvk', '.kk.kk.'], agarre: [0, 3] },
      { filas: ['.R.', 'RWR', 'RRR', '.R.', '.g.', '.g.'], agarre: [1, 5] },
    ],
    carga: { filas: ['.R.', 'RWR', 'RRR', '.R.', '.g.', '.g.'], agarre: [1, 5] },
    paleta: paletaAcento('visibilidad'),
  },
  publicidad: {
    sombreroLado: {
      filas: ['..aaaaaa.....', '.aLaaaaaa....', '.aaaaaaaaAAAA', '..AAAAAAA....'],
      dx: -1,
      dy: -3,
    },
    sombreroFrente: {
      filas: ['..aaaaaaa..', '.aLaaaaaaa.', '.aaaaaaaaa.', 'AAAAAAAAAAA'],
      dx: -1,
      dy: -3,
    },
    antenasDebajo: false,
    prenda: null,
    herramienta: [
      { filas: ['......aW', '....aaaW', 'gaaaaLaW', 'gaaaaLaW', '.g..aaaW', '.g....aW'], agarre: [1, 5] },
      { filas: ['.......aW', '.....aaaW', 'gaaaaaLaW', 'gaaaaaLaW', '.g...aaaW', '.g.....aW'], agarre: [1, 5] },
    ],
    // Un cartelito de anuncio.
    carga: { filas: ['aaaaaaa', 'aWWWWLa', 'aaWWaaa', 'aaaaaaa', '...n...', '...n...'], agarre: [3, 5] },
    paleta: paletaAcento('publicidad'),
  },
  infraestructura: {
    sombreroLado: null,
    sombreroFrente: null,
    antenasDebajo: false,
    prenda: { filas: ['.AAAA.', 'AaLaaA', 'AssssA', 'AaaaaA', '.AAAA.'], dx: 0, dy: 0 },
    herramienta: [
      { filas: ['g..g', 'gggg', '.gg.', '.gg.', '.gg.', '.GG.', '.GG.'], agarre: [1, 5] },
      { filas: ['.g..g', '.gggg', '..gg.', '.gg..', 'gg...', 'GG...'], agarre: [1, 4] },
      { filas: ['BBBBBB', 'BOBBOB', 'BBBBBB'], agarre: [0, 2] },
    ],
    carga: { filas: ['BBBBBB', 'BOBBOB', 'BBBBBB'], agarre: [0, 2] },
    paleta: paletaAcento('infraestructura'),
  },
};

export function disfrazDe(clave: ClaveHormiga): Disfraz {
  return DISFRACES[clave];
}

/** A4 · Banderita roja que ondea la Gerenta cuando alguien te necesita o tiene algo listo (dos cuadros). */
const BANDERA: Herramienta[] = [
  { filas: ['RRRRRN', 'RRRWRN', 'RRRRRN', '.RRRRN', '.....N', '.....N', '.....N', '.....N'], agarre: [5, 6] },
  { filas: ['.RRRRN', 'RRWRRN', 'RRRRRN', 'RRRRRN', '.....N', '.....N', '.....N', '.....N'], agarre: [5, 6] },
];

const TAZA: Herramienta = { filas: ['PPPP.', 'PccPP', 'PPPP.', '.PP..'], agarre: [0, 2] };

/* ═══════════════════════════ Poses ═══════════════════════════ */

export type NombrePose =
  | 'parado'
  | 'caminar'
  | 'trabajar'
  | 'saludar'
  | 'esperar'
  | 'saltar'
  | 'excavar'
  | 'cafe'
  | 'asentir'
  | 'anotar'
  | 'lupa'
  | 'silbato'
  | 'senalar'
  | 'cargar'
  | 'bandera';

interface PoseResuelta {
  cara: Cara;
  dxCabeza: number;
  dyCabeza: number;
  dyCuerpo: number;
  patas: Pata[];
  antenas: Antenas;
  mano: P2 | null;
  herramienta: Herramienta | null;
  /** Algo cargado sobre la cabeza (ladrillo, logo…). */
  encima: Herramienta | null;
  /** Si el accesorio de cabeza se dibuja de frente. */
  deFrente: boolean;
}

/** Cuántos cuadros tiene cada pose (bucles a 4–6 cuadros por segundo). */
export const CUADROS: Record<NombrePose, number> = {
  parado: 4,
  caminar: 4,
  trabajar: 4,
  saludar: 2,
  esperar: 4,
  saltar: 4,
  excavar: 2,
  cafe: 2,
  asentir: 2,
  anotar: 2,
  lupa: 2,
  silbato: 2,
  senalar: 2,
  cargar: 4,
  bandera: 2,
};

function resolver(clave: ClaveHormiga, pose: NombrePose, cuadro: number): PoseResuelta {
  const d = DISFRACES[clave];
  const base: PoseResuelta = {
    cara: 'lado',
    dxCabeza: 0,
    dyCabeza: 0,
    dyCuerpo: 0,
    patas: PATAS_PARADO,
    antenas: 'normal',
    mano: null,
    herramienta: null,
    encima: null,
    deFrente: false,
  };
  const h = (i: number) => d.herramienta[Math.min(i, d.herramienta.length - 1)] ?? null;
  // En reposo y al caminar sostiene su herramienta de oficio (Visibilidad, su pin rojo).
  const llevar = clave === 'visibilidad' ? (d.carga ?? h(0)) : h(0);
  switch (pose) {
    case 'parado': {
      // Parpadea de vez en cuando y mueve las antenas.
      const parpadea = cuadro % 4 === 3;
      return { ...base, cara: parpadea ? 'parpadeo' : 'lado', antenas: cuadro % 2 ? 'rebote' : 'normal', patas: conMano(PATAS_PARADO, [16, 20], [15, 18]), mano: [16, 20], herramienta: llevar };
    }
    case 'caminar':
      return { ...base, patas: conMano(patasCaminar(cuadro), [17, 18], [15, 17]), antenas: cuadro % 2 ? 'rebote' : 'normal', mano: [17, 18], herramienta: llevar, dyCuerpo: cuadro % 2 ? -1 : 0 };
    case 'cargar':
      return { ...base, patas: patasCaminar(cuadro), antenas: cuadro % 2 ? 'rebote' : 'normal', encima: d.carga ?? llevar, dyCuerpo: cuadro % 2 ? -1 : 0 };
    case 'trabajar': {
      const alto: P2[] = [
        [17, 13],
        [18, 15],
        [17, 13],
        [18, 16],
      ];
      const mano = alto[cuadro % 4];
      const herr = clave === 'gerenta' ? h(cuadro % 2) : h(cuadro % Math.min(2, d.herramienta.length));
      return { ...base, cara: 'atenta', patas: conMano(PATAS_PARADO, mano, [15, 15]), mano, herramienta: herr, antenas: cuadro % 2 ? 'arriba' : 'normal' };
    }
    case 'anotar': {
      const mano: P2 = cuadro % 2 ? [17, 16] : [17, 15];
      return { ...base, cara: 'atenta', dyCabeza: 1, patas: conMano(PATAS_PARADO, mano, [15, 16]), mano, herramienta: cuadro % 2 ? PORTAPAPELES_ANOTA : PORTAPAPELES, antenas: 'normal' };
    }
    case 'lupa': {
      const mano: P2 = cuadro % 2 ? [18, 13] : [18, 15];
      return { ...base, cara: 'atenta', patas: conMano(PATAS_PARADO, mano, [15, 15]), mano, herramienta: LUPA, antenas: cuadro % 2 ? 'arriba' : 'normal' };
    }
    case 'silbato':
      return { ...base, cara: cuadro % 2 ? 'feliz' : 'lado', antenas: 'arriba', patas: conMano(PATAS_PARADO, [19, 12], [16, 13]), mano: [19, 12], herramienta: null };
    case 'bandera': {
      // Brazo arriba con la banderita por detrás de la cabeza (la tela ondea hacia atrás); sonríe a ratos.
      const mano: P2 = [9, 10];
      return { ...base, cara: cuadro % 2 ? 'feliz' : 'atenta', antenas: 'arriba', patas: conMano(PATAS_PARADO, mano, [11, 13]), mano, herramienta: BANDERA[cuadro % 2] ?? null };
    }
    case 'senalar':
      return { ...base, cara: 'lado', antenas: cuadro % 2 ? 'arriba' : 'normal', patas: conMano(PATAS_PARADO, [20, 18 + (cuadro % 2)], [17, 16]), mano: null, herramienta: null };
    case 'asentir':
      return { ...base, cara: cuadro % 2 ? 'feliz' : 'lado', dyCabeza: cuadro % 2 ? 1 : 0, antenas: cuadro % 2 ? 'rebote' : 'normal', patas: conMano(PATAS_PARADO, [16, 20], [15, 18]), mano: [16, 20], herramienta: llevar };
    case 'saludar': {
      const mano: P2 = cuadro % 2 ? [17, 11] : [18, 13];
      return { ...base, cara: 'frente', deFrente: true, patas: conMano(PATAS_PARADO, mano, [15, 14]), mano: null, antenas: cuadro % 2 ? 'arriba' : 'normal' };
    }
    case 'esperar': {
      // Deja la herramienta, mira al dueño y mueve una patita.
      const arriba = cuadro % 4 < 2;
      const mano: P2 = arriba ? [17, 11] : [18, 13];
      return { ...base, cara: cuadro % 4 === 3 ? 'frenteFeliz' : 'frente', deFrente: true, patas: conMano(PATAS_PARADO, mano, [15, 14]), antenas: arriba ? 'arriba' : 'normal' };
    }
    case 'saltar': {
      const fase = cuadro % 4;
      if (fase === 0) return { ...base, cara: 'feliz', dyCuerpo: 1, patas: patasEncogidas().map((p) => ({ ...p, pie: [p.pie[0], 23] as P2, rodilla: [p.rodilla[0], p.rodilla[1] + 2] as P2 })), antenas: 'caidas', deFrente: false };
      if (fase === 1) return { ...base, cara: 'frenteFeliz', deFrente: true, dyCuerpo: -4, patas: patasEncogidas(), antenas: 'arriba' };
      if (fase === 2) return { ...base, cara: 'frenteFeliz', deFrente: true, dyCuerpo: -3, patas: patasEncogidas(), antenas: 'arriba' };
      return { ...base, cara: 'feliz', antenas: 'rebote' };
    }
    case 'excavar':
      return { ...base, cara: 'atenta', dxCabeza: 1, dyCabeza: 2, patas: patasExcavar(cuadro), antenas: cuadro % 2 ? 'rebote' : 'normal' };
    case 'cafe':
      return { ...base, cara: cuadro % 2 ? 'feliz' : 'lado', dyCuerpo: 3, patas: patasSentada(), mano: [17, 19], herramienta: TAZA, antenas: 'caidas' };
  }
}

/* ═══════════════════════════ Compositor ═══════════════════════════ */

function dibujarAntenas(px: Pixeles, cx: number, cy: number, lista: [P2, P2, P2][]): void {
  for (const [b, c, t] of lista) {
    linea(px, cx + b[0], cy + b[1], cx + c[0], cy + c[1], CUERPO.contorno);
    linea(px, cx + c[0], cy + c[1], cx + t[0], cy + t[1], CUERPO.contorno);
    // Bolita en la punta.
    punto(px, cx + t[0] + 1, cy + t[1], CUERPO.contorno);
    punto(px, cx + t[0], cy + t[1] - 1, CUERPO.contorno);
  }
}

function dibujarPata(px: Pixeles, p: Pata, dy: number): void {
  const color = p.cerca ? CUERPO.contorno : CUERPO.patasLejos;
  // La cadera sube con el cuerpo; el pie se queda en el piso salvo que la pose lo mueva.
  linea(px, p.cadera[0], p.cadera[1] + dy, p.rodilla[0], p.rodilla[1] + Math.min(dy, 0) / 2, color);
  linea(px, p.rodilla[0], p.rodilla[1] + Math.min(dy, 0) / 2, p.pie[0], p.pie[1] + (dy > 0 ? 0 : Math.round(dy * 0.6)), color);
}

function dibujarHerramienta(px: Pixeles, h: Herramienta, en: P2, paleta: Paleta): void {
  grilla(px, h.filas, paleta, en[0] - h.agarre[0], en[1] - h.agarre[1]);
}

/** Compone un cuadro de la hormiguita mirando a la derecha. */
export function componer(clave: ClaveHormiga, pose: NombrePose, cuadro: number): Pixeles {
  const px = nuevosPixeles(LADO, LADO);
  const d = DISFRACES[clave];
  const r = resolver(clave, pose, cuadro);
  const dy = r.dyCuerpo;

  // Patitas lejanas, detrás de todo.
  r.patas.filter((p) => !p.cerca).forEach((p) => dibujarPata(px, p, dy));

  // Abdomen y tórax.
  grilla(px, ABDOMEN, PALETA_CUERPO, ORIGEN.abdomen[0], ORIGEN.abdomen[1] + dy);
  grilla(px, TORAX, PALETA_CUERPO, ORIGEN.torax[0], ORIGEN.torax[1] + dy);
  if (d.prenda) grilla(px, d.prenda.filas, { ...d.paleta, o: CUERPO.contorno }, ORIGEN.torax[0] + d.prenda.dx, ORIGEN.torax[1] + d.prenda.dy + dy);

  // Patitas cercanas.
  r.patas.filter((p) => p.cerca).forEach((p) => dibujarPata(px, p, dy));

  // Cabeza.
  const cx = ORIGEN.cabeza[0] + r.dxCabeza;
  const cy = ORIGEN.cabeza[1] + r.dyCabeza + dy;
  grilla(px, CABEZAS[r.cara], PALETA_CUERPO, cx, cy);

  const antenas = (r.deFrente ? ANTENAS_FRENTE : ANTENAS_LADO)[r.antenas];
  const sombrero = r.deFrente ? d.sombreroFrente : d.sombreroLado;
  const antenasPrimero = d.antenasDebajo || r.deFrente;
  if (antenasPrimero) dibujarAntenas(px, cx, cy, antenas);
  if (sombrero) grilla(px, sombrero.filas, d.paleta, cx + sombrero.dx, cy + sombrero.dy);
  if (!antenasPrimero) dibujarAntenas(px, cx, cy, antenas);

  // Herramienta y carga.
  if (r.herramienta && r.mano) dibujarHerramienta(px, r.herramienta, [r.mano[0], r.mano[1] + dy], d.paleta);
  if (r.encima) dibujarHerramienta(px, r.encima, [cx + 2, cy - 4], d.paleta);
  return px;
}

/* ═══════════════════════════ Retrato (busto de frente, 16×16) ═══════════════════════════ */

const BUSTO_CABEZA = [
  '...oooo...',
  '.oobbbboo.',
  'obhbbbbbbo',
  'obwwbbwwbo',
  'obwpbbwpbo',
  'obwpbbwpbo',
  'orbbbbbbro',
  '.obbppbbo.',
  '..oooooo..',
];

const BUSTO_FELIZ = [
  '...oooo...',
  '.oobbbboo.',
  'obhbbbbbbo',
  'obbpbbpbbo',
  'obpbpbpbpo',
  'obbbbbbbbo',
  'orbbbbbbro',
  '.obbppbbo.',
  '..oooooo..',
];

const BUSTO_HOMBROS = ['...oooooo...', '..obbbbbbo..', '.obbhbbbbbo.'];

interface Busto {
  sombrero: Capa | null;
  antenas: boolean;
  /** Sobre los hombros (chaleco, correa…). */
  pecho: Capa | null;
  /** Herramienta chiquita en la esquina. */
  insignia: Capa | null;
}

const BUSTOS: Record<ClaveHormiga, Busto> = {
  gerenta: {
    sombrero: { filas: ['....AAAA....', '..AaLLaaaA..', '.AaLaaaaaaA.', '.aaaaaaaaaa.', 'AAAAAAAAAAAA'], dx: -1, dy: -4 },
    antenas: true,
    pecho: null,
    insignia: { filas: ['.gg.', 'nPPn', 'nPGn', 'nPPn', 'nnnn'], dx: 11, dy: 10 },
  },
  marca: {
    sombrero: { filas: ['........A...', '..aaaaaaaa..', '.aLLaaaaaaaa', 'aaaaaaaaaaaA', '.AAAAAAAAA..'], dx: -2, dy: -4 },
    antenas: true,
    pecho: null,
    insignia: { filas: ['...aa', '..aLa', '.gg..', 'nn...', 'N....'], dx: 11, dy: 10 },
  },
  redes: {
    sombrero: { filas: ['...aaaaaa...', '..a......a..', '.a........a.', '.a........a.', 'AA........AA', 'aA........Aa', 'aA........Aa', 'AA........AA'], dx: -1, dy: -3 },
    antenas: true,
    pecho: null,
    insignia: { filas: ['.kk..', 'kkkkk', 'kGvGk', 'kkkkk'], dx: 11, dy: 11 },
  },
  visibilidad: {
    sombrero: { filas: ['...aaaaaa...', '..aLaaaaaa..', '..aaaaaaaa..', '..AAAAARAA..', 'AAAAAAAAAAAA'], dx: -1, dy: -5 },
    antenas: true,
    pecho: { filas: ['.kk.kk.', 'kvkkvk.', '.kk.kk.'], dx: 5, dy: 13 },
    insignia: null,
  },
  publicidad: {
    sombrero: { filas: ['...aaaaaa...', '..aLaaaaaa..', '..aaaaaaaa..', '.AAAAAAAAAA.', 'AAAAAAAAAAAA'], dx: -1, dy: -4 },
    antenas: true,
    pecho: null,
    insignia: { filas: ['...aW', '.aaaW', 'gaLaW', '.aaaW', '...aW'], dx: 11, dy: 10 },
  },
  infraestructura: {
    sombrero: null,
    antenas: true,
    pecho: { filas: ['...AAAAAA...', '..AaaLaaaA..', '.AsssssssssA'], dx: 2, dy: 13 },
    insignia: { filas: ['g.g', 'ggg', '.g.', '.g.', '.G.'], dx: 12, dy: 10 },
  },
};

/** Busto de frente para el dock, la ficha y el chat. `feliz` cierra los ojitos. */
export function componerBusto(clave: ClaveHormiga, opciones: { feliz?: boolean; antenasArriba?: boolean } = {}): Pixeles {
  const px = nuevosPixeles(16, 16);
  const b = BUSTOS[clave];
  const d = DISFRACES[clave];
  const hx = 3;
  const hy = 5;
  grilla(px, BUSTO_HOMBROS, PALETA_CUERPO, 2, 13);
  if (b.pecho) grilla(px, b.pecho.filas, { ...d.paleta, o: CUERPO.contorno }, b.pecho.dx, b.pecho.dy);
  grilla(px, opciones.feliz ? BUSTO_FELIZ : BUSTO_CABEZA, PALETA_CUERPO, hx, hy);
  const antenas = () => {
    // Salen de la coronilla y asoman por encima del sombrero, abiertas hacia los lados.
    const arriba = opciones.antenasArriba;
    const alto = b.sombrero ? 5 : 4;
    linea(px, hx + 3, hy + 1, hx + 2, hy - 2, CUERPO.contorno);
    linea(px, hx + 2, hy - 2, hx + (arriba ? 2 : 0), hy - alto, CUERPO.contorno);
    linea(px, hx + 6, hy + 1, hx + 7, hy - 2, CUERPO.contorno);
    linea(px, hx + 7, hy - 2, hx + (arriba ? 7 : 9), hy - alto, CUERPO.contorno);
  };
  if (b.antenas) antenas();
  if (b.sombrero) grilla(px, b.sombrero.filas, d.paleta, hx + b.sombrero.dx, hy + b.sombrero.dy);
  if (b.insignia) grilla(px, b.insignia.filas, d.paleta, b.insignia.dx, b.insignia.dy);
  return px;
}
