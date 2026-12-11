import { describe, expect, it } from 'vitest';
import type { ClaveRama } from '../../../shared/contrato';
import { camarasDemo } from '../../../shared/ejemplo';
import { calcularMapa, escalaPara, estratoDe, type Rect } from './escenario';

const TODAS: ClaveRama[] = ['marca', 'redes', 'visibilidad', 'publicidad', 'infraestructura'];

function ramas(claves: ClaveRama[]) {
  return claves.map((clave, i) => ({ clave, orden: i, camaras: camarasDemo(clave) }));
}

function seEncima(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

const TAMANOS: [number, number][] = [
  [320, 560],
  [390, 700],
  [390, 844],
  [605, 660],
  [792, 680],
  [1100, 900],
  [1500, 900],
];

describe('disposición del hormiguero', () => {
  it('cada cámara tiene su lugar, dentro del mundo y sin encimarse (celular, panel y escritorio)', () => {
    for (const [ancho, alto] of TAMANOS) {
      const entrada = ramas(TODAS);
      const mapa = calcularMapa({ anchoCss: ancho, altoCss: alto, inicio: false, ramas: entrada });
      const total = entrada.reduce((s, r) => s + r.camaras.length, 0);
      expect(mapa.camaras.size, `${ancho}×${alto}`).toBe(total);
      const salas = [...mapa.camaras.values()].map((u) => u.sala);
      const nidos = mapa.ramas.map((r) => r.nido);
      for (const s of [...salas, ...nidos]) {
        expect(s.x, `${ancho}×${alto}`).toBeGreaterThanOrEqual(0);
        expect(s.x + s.w).toBeLessThanOrEqual(mapa.ancho);
        expect(s.y).toBeGreaterThan(mapa.suelo);
        expect(s.y + s.h).toBeLessThanOrEqual(mapa.alto);
        // Ni sobre el túnel central.
        expect(s.x + s.w <= mapa.pozo.x0 || s.x >= mapa.pozo.x1).toBe(true);
      }
      const todas = [...salas, ...nidos];
      for (let i = 0; i < todas.length; i++) for (let j = i + 1; j < todas.length; j++) expect(seEncima(todas[i], todas[j]), `${ancho}×${alto} ${i}/${j}`).toBe(false);
    }
  });

  it('el área táctil de cada cámara mide al menos 44 px', () => {
    for (const [ancho, alto] of TAMANOS) {
      const mapa = calcularMapa({ anchoCss: ancho, altoCss: alto, inicio: false, ramas: ramas(TODAS) });
      for (const u of mapa.camaras.values()) {
        expect(u.sala.w * mapa.escala).toBeGreaterThanOrEqual(44);
        expect(u.sala.h * mapa.escala).toBeGreaterThanOrEqual(44);
      }
      // La hormiguita mide 24 pixeles de arte.
      expect(24 * mapa.escala).toBeGreaterThanOrEqual(44);
    }
  });

  it('las ramas bajan en orden de llamada y se reparten en los 3 estratos', () => {
    expect([0, 1, 2, 3, 4].map((i) => estratoDe(i, 5))).toEqual([0, 0, 1, 1, 2]);
    expect([0, 1, 2, 3].map((i) => estratoDe(i, 4))).toEqual([0, 0, 1, 2]);
    expect([0, 1, 2].map((i) => estratoDe(i, 3))).toEqual([0, 1, 2]);
    expect(estratoDe(0, 1)).toBe(0);
    const mapa = calcularMapa({ anchoCss: 605, altoCss: 660, inicio: false, ramas: ramas(TODAS) });
    const ys = mapa.ramas.map((r) => r.y0);
    expect([...ys].sort((a, b) => a - b)).toEqual(ys);
    expect(new Set(mapa.ramas.map((r) => r.estrato))).toEqual(new Set([0, 1, 2]));
  });

  it('celular: una cámara por lado; panel: dos o más', () => {
    expect(calcularMapa({ anchoCss: 390, altoCss: 844, inicio: false, ramas: ramas(TODAS) }).porLado).toBe(1);
    expect(calcularMapa({ anchoCss: 605, altoCss: 660, inicio: false, ramas: ramas(TODAS) }).porLado).toBeGreaterThanOrEqual(2);
    expect(escalaPara(390)).toBe(2);
    expect(escalaPara(605)).toBe(2);
    expect(escalaPara(900)).toBe(3);
  });

  it('sin túneles el mundo mide justo la vista (nada que desplazar en las escenas 0 a 2)', () => {
    for (const [ancho, alto] of [...TAMANOS, [390, 250] as [number, number]]) {
      const mapa = calcularMapa({ anchoCss: ancho, altoCss: alto, inicio: true, ramas: [] });
      expect(mapa.alto * mapa.escala).toBeLessThanOrEqual(alto + mapa.escala);
    }
  });

  it('con túneles se puede bajar: la vista de abajo cabe en el mundo', () => {
    const mapa = calcularMapa({ anchoCss: 605, altoCss: 660, inicio: false, ramas: ramas(['marca']) });
    expect(mapa.alto).toBeGreaterThanOrEqual(mapa.vistaAbajo + mapa.altoVista);
  });
});
