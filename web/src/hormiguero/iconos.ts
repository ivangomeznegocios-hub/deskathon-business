/**
 * ÍCONOS PIXEL DE ESTADO (11×11) · siempre forma + color + ícono, nunca solo color (documento §4B).
 *
 *   por_revisar  círculo punteado gris con "…"     revisando     lupa azul suave
 *   verde        círculo verde con ✓              amarillo      triángulo ámbar con !
 *   rojo         octágono coral con ✕             gris          círculo gris con ?
 *   construyendo engrane del color de la hormiga  esperando     destello ámbar ✨
 *   listo        círculo verde con ★              omitido       círculo gris con ⏸
 */
import type { Camara, ClaveRama, EstadoHormiga, Semaforo } from '../../../shared/contrato';
import { ACENTO, SEMAFORO } from './paleta';
import { grilla, mezclar, nuevosPixeles, type Paleta, type Pixeles } from './pixeles';

export type ClaveIcono =
  | 'por_revisar'
  | 'revisando'
  | 'verde'
  | 'amarillo'
  | 'rojo'
  | 'gris'
  | 'construyendo'
  | 'esperando'
  | 'listo'
  | 'omitido'
  | 'necesita';

const CIRCULO = [
  '...xxxxx...',
  '.xxxxxxxxx.',
  '.xxxxxxxxx.',
  'xxxxxxxxxxx',
  'xxxxxxxxxxx',
  'xxxxxxxxxxx',
  'xxxxxxxxxxx',
  'xxxxxxxxxxx',
  '.xxxxxxxxx.',
  '.xxxxxxxxx.',
  '...xxxxx...',
];

const CIRCULO_BORDE = [
  '...ddddd...',
  '.dd.....dd.',
  '.d.......d.',
  'd.........d',
  'd.........d',
  'd.........d',
  'd.........d',
  'd.........d',
  '.d.......d.',
  '.dd.....dd.',
  '...ddddd...',
];

const GLIFOS: Record<string, string[]> = {
  palomita: [
    '...........',
    '...........',
    '...........',
    '........w..',
    '.......ww..',
    '..w...ww...',
    '..ww.ww....',
    '...www.....',
    '....w......',
    '...........',
    '...........',
  ],
  estrella: [
    '...........',
    '.....w.....',
    '.....w.....',
    '....www....',
    '.wwwwwwwww.',
    '..wwwwwww..',
    '...wwwww...',
    '...ww.ww...',
    '..ww...ww..',
    '...........',
    '...........',
  ],
  equis: [
    '...........',
    '...........',
    '...........',
    '...w...w...',
    '....w.w....',
    '.....w.....',
    '....w.w....',
    '...w...w...',
    '...........',
    '...........',
    '...........',
  ],
  pregunta: [
    '...........',
    '...........',
    '....www....',
    '...w...w...',
    '.......w...',
    '......w....',
    '.....w.....',
    '...........',
    '.....w.....',
    '...........',
    '...........',
  ],
  pausa: [
    '...........',
    '...........',
    '...........',
    '...ww.ww...',
    '...ww.ww...',
    '...ww.ww...',
    '...ww.ww...',
    '...ww.ww...',
    '...........',
    '...........',
    '...........',
  ],
  puntos: [
    '...........',
    '...........',
    '...........',
    '...........',
    '...........',
    '..w..w..w..',
    '...........',
    '...........',
    '...........',
    '...........',
    '...........',
  ],
  lupa: [
    '...........',
    '...........',
    '...www.....',
    '..w...w....',
    '..w...w....',
    '..w...w....',
    '...www.....',
    '......ww...',
    '.......ww..',
    '...........',
    '...........',
  ],
};

const TRIANGULO = [
  '.....a.....',
  '....aaa....',
  '....awa....',
  '...aawaa...',
  '...aawaa...',
  '..aaawaaa..',
  '..aaaaaaa..',
  '.aaaawaaaa.',
  '.aaaaaaaaa.',
  'aaaaaaaaaaa',
  '...........',
];

const OCTAGONO = [
  '...rrrrr...',
  '..rrrrrrr..',
  '.rrrrrrrrr.',
  'rrrwrrrwrrr',
  'rrrrwrwrrrr',
  'rrrrrwrrrrr',
  'rrrrwrwrrrr',
  'rrrwrrrwrrr',
  '.rrrrrrrrr.',
  '..rrrrrrr..',
  '...rrrrr...',
];

const ENGRANE = [
  '...A...A...',
  '..AaA.AaA..',
  '...AaaaA...',
  '.AAaaaaaAA.',
  'AaaaA.AaaaA',
  '.AaA...AaA.',
  'AaaaA.AaaaA',
  '.AAaaaaaAA.',
  '...AaaaA...',
  '..AaA.AaA..',
  '...A...A...',
];

const DESTELLO = [
  '...........',
  '....w......',
  '....w......',
  '...www..w..',
  '.wwwwwww...',
  '...www.....',
  '....w...w..',
  '....w..www.',
  '........w..',
  '...........',
  '...........',
];

function circulo(px: Pixeles, color: string, glifo: string[] | null, borde?: string): Pixeles {
  grilla(px, CIRCULO, { x: color });
  if (borde) grilla(px, CIRCULO_BORDE, { d: borde });
  if (glifo) grilla(px, glifo, { w: '#FFFFFF' });
  return px;
}

/** Dibuja el ícono en un búfer de 11×11. `acento` es el color de la hormiga (engrane). */
export function pixelesIcono(clave: ClaveIcono, acento = '#8B5CF6'): Pixeles {
  const px = nuevosPixeles(11, 11);
  switch (clave) {
    case 'verde':
      return circulo(px, SEMAFORO.verde, GLIFOS.palomita, '#0F7A35');
    case 'listo':
      grilla(px, CIRCULO, { x: SEMAFORO.verde });
      grilla(px, CIRCULO_BORDE, { d: '#0F7A35' });
      grilla(px, GLIFOS.estrella, { w: '#FDE68A' });
      return px;
    case 'amarillo':
      grilla(px, TRIANGULO, { a: SEMAFORO.ambar, w: '#FFFFFF' });
      return px;
    case 'rojo':
      grilla(px, OCTAGONO, { r: SEMAFORO.rojo, w: '#FFFFFF' });
      return px;
    case 'gris':
    case 'necesita':
      return circulo(px, clave === 'necesita' ? SEMAFORO.ambar : SEMAFORO.gris, GLIFOS.pregunta, clave === 'necesita' ? '#A85A05' : '#6B7A90');
    case 'omitido':
      return circulo(px, '#A39A93', GLIFOS.pausa, '#7D746E');
    case 'revisando':
      return circulo(px, SEMAFORO.azulSuave, GLIFOS.lupa, '#2F78BD');
    case 'por_revisar': {
      // Contorno punteado gris, sin relleno fuerte.
      const punteado = CIRCULO_BORDE.map((fila, y) => fila.split('').map((c, x) => (c === 'd' && (x + y) % 2 === 0 ? 'd' : '.')).join(''));
      grilla(px, CIRCULO, { x: '#6E5A4C' });
      grilla(px, punteado, { d: SEMAFORO.gris });
      grilla(px, GLIFOS.puntos, { w: '#D7DDE5' });
      return px;
    }
    case 'construyendo': {
      const pal: Paleta = { a: acento, A: mezclar(acento, '#1A0C05', 0.45) };
      grilla(px, ENGRANE, pal);
      return px;
    }
    case 'esperando':
      // ✨ destellos blancos sobre círculo ámbar: "ya está, ¿te gusta?".
      grilla(px, CIRCULO, { x: SEMAFORO.ambar });
      grilla(px, CIRCULO_BORDE, { d: '#A85A05' });
      grilla(px, DESTELLO, { w: '#FFFFFF' });
      return px;
  }
}

/** Qué ícono le toca a una cámara (estado + semáforo). */
export function iconoDeCamara(c: Pick<Camara, 'estado' | 'semaforo' | 'necesita'>): ClaveIcono {
  if (c.necesita && c.estado !== 'omitido' && c.estado !== 'listo') return 'necesita';
  switch (c.estado) {
    case 'por_revisar':
      return 'por_revisar';
    case 'revisando':
      return 'revisando';
    case 'construyendo':
      return 'construyendo';
    case 'esperando_visto_bueno':
      return 'esperando';
    case 'listo':
      return 'listo';
    case 'omitido':
      return 'omitido';
    case 'semaforo':
      return c.semaforo === 'verde' ? 'verde' : c.semaforo === 'amarillo' ? 'amarillo' : c.semaforo === 'rojo' ? 'rojo' : 'gris';
  }
}

export function iconoDeSemaforo(s: Semaforo): ClaveIcono {
  return s;
}

/** Ícono del dock por estado de la hormiguita. */
export function iconoDeHormiga(e: EstadoHormiga): ClaveIcono {
  switch (e) {
    case 'trabajando':
      return 'construyendo';
    case 'te_necesita':
      return 'necesita';
    case 'listo_para_ver':
      return 'verde';
    case 'termino':
      return 'listo';
  }
}

export function acentoDe(clave: ClaveRama | 'gerenta'): string {
  return ACENTO[clave].base;
}
