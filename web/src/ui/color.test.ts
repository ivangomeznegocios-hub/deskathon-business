import { describe, expect, it } from 'vitest';
import { contraste, hexLegible, rgbDe, textoSobre } from './color';

describe('color', () => {
  it('lee colores de 3 y 6 cifras', () => {
    expect(rgbDe('#D9467A')).toEqual([217, 70, 122]);
    expect(rgbDe('fff')).toEqual([255, 255, 255]);
    expect(rgbDe('rosa')).toBeNull();
  });

  it('calcula el contraste como WCAG', () => {
    expect(contraste('#000000', '#ffffff')).toBeCloseTo(21, 0);
    expect(contraste('#231f20', '#fffdf9')).toBeGreaterThan(12);
  });

  it('elige texto oscuro en fondos claros y blanco en oscuros', () => {
    expect(textoSobre('#FFF4EC')).toBe('#231f20');
    expect(textoSobre('#5B1A3A')).toBe('#ffffff');
    expect(textoSobre('#C9973F')).toBe('#231f20');
  });

  it('deja el código legible', () => {
    expect(hexLegible('#d9467a')).toBe('#D9467A');
    expect(hexLegible('#abc')).toBe('#AABBCC');
    expect(hexLegible('rosa')).toBe('rosa');
  });
});
