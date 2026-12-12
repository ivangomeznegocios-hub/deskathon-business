import { describe, expect, it, vi } from 'vitest';

// La regla es pura: no hace falta el estado ni la plataforma de verdad.
vi.mock('../../estado', () => ({ urlPropia: (r: string) => r }));
vi.mock('../../plataforma', () => ({ plataforma: { nombre: 'web', incrustar: () => null, abrirEnlace: () => undefined } }));

import { cabeCompleto } from './Sitio';

/** La zona visible de la ficha en el panel de Deska (1100 × 720): entre el encabezado y el dock. */
const zona = { top: 145, bottom: 649 };
const caja = (top: number, alto = 480) => ({ top, bottom: top + alto, height: alto });

describe('cabeCompleto (la página incrustada en Deska solo va puesta si cabe completa a la vista)', () => {
  it('completa dentro de la zona: sí', () => {
    expect(cabeCompleto(caja(157), zona)).toBe(true);
    expect(cabeCompleto(caja(145, 504), zona)).toBe(true);
  });

  it('se asoma por abajo (taparía el dock): no', () => {
    expect(cabeCompleto(caja(365), zona)).toBe(false);
  });

  it('se sale por arriba (taparía el encabezado): no', () => {
    expect(cabeCompleto(caja(25), zona)).toBe(false);
    expect(cabeCompleto(caja(-456), zona)).toBe(false);
  });

  it('un pixel de más por redondeo no la quita', () => {
    expect(cabeCompleto(caja(144, 505), zona)).toBe(true);
  });

  it('escondida (sin alto) o más alta que la zona: no', () => {
    expect(cabeCompleto({ top: 200, bottom: 200, height: 0 }, zona)).toBe(false);
    expect(cabeCompleto(caja(145, 600), zona)).toBe(false);
  });
});
