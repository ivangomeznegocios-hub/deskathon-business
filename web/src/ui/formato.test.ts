import { describe, expect, it } from 'vitest';
import { mensajeLlano, pesoLegible, urlCorta } from './formato';

describe('urlCorta', () => {
  it('quita https, www y la diagonal final', () => {
    expect(urlCorta('https://www.panaderiarosetta.mx/')).toBe('panaderiarosetta.mx');
    expect(urlCorta('http://instagram.com/rosetta')).toBe('instagram.com/rosetta');
  });

  it('no muestra lo que va después de "?" ni de "#" (datos para la computadora)', () => {
    const maps =
      'https://www.google.com/maps/search/?api=1&query=Panader%C3%ADa%20Rosetta%20Puebla&query_place_id=ChIJc1as';
    expect(urlCorta(maps)).toBe('google.com/maps/search');
    expect(urlCorta(maps)).not.toMatch(/\bapi\b/);
    expect(urlCorta('https://wa.me/522221234567?text=Hola')).toBe('wa.me/522221234567');
    expect(urlCorta('https://ejemplo.mx/menu#postres')).toBe('ejemplo.mx/menu');
  });

  it('muestra los acentos como letras', () => {
    expect(urlCorta('https://www.facebook.com/Panader%C3%ADaRosetta')).toBe('facebook.com/PanaderíaRosetta');
    // Un "%" suelto no rompe nada: se queda como venía.
    expect(urlCorta('https://ejemplo.mx/100%-natural')).toBe('ejemplo.mx/100%-natural');
  });

  it('recorta con "…" cuando no cabe', () => {
    const corta = urlCorta('https://www.ejemplo.mx/una/direccion/bastante/larga/de/verdad', 20);
    expect(corta).toHaveLength(20);
    expect(corta.endsWith('…')).toBe(true);
  });

  it('si solo había datos raros, no deja el texto vacío', () => {
    expect(urlCorta('https://?x=1')).not.toBe('');
  });
});

describe('pesoLegible', () => {
  it('habla en KB y MB', () => {
    expect(pesoLegible(820 * 1024)).toBe('820 KB');
    expect(pesoLegible(1.4 * 1024 * 1024)).toBe('1.4 MB');
    expect(pesoLegible(0)).toBe('');
  });
});

describe('mensajeLlano', () => {
  it('deja igual lo que ya viene en español del servidor', () => {
    expect(mensajeLlano('No pudimos conectarnos. Vuelve a intentar en un momento.')).toBe('No pudimos conectarnos. Vuelve a intentar en un momento.');
    expect(mensajeLlano('No encontramos eso que querías confirmar.')).toBe('No encontramos eso que querías confirmar.');
  });

  it('cambia lo que viene de la computadora por una frase amable', () => {
    const amable = 'Algo no salió bien. Vuelve a intentar en un momento.';
    expect(mensajeLlano('turnoGerenta is not defined')).toBe(amable);
    expect(mensajeLlano('Failed to fetch')).toBe(amable);
    expect(mensajeLlano("TypeError: Cannot read properties of undefined (reading 'id')")).toBe(amable);
    expect(mensajeLlano('Unexpected token < in JSON at position 0')).toBe(amable);
    expect(mensajeLlano('')).toBe(amable);
    expect(mensajeLlano(null)).toBe(amable);
  });
});
