import { describe, expect, it } from 'vitest';
import { detectarEnlaces } from './enlaces';

describe('detectarEnlaces', () => {
  it('encuentra direcciones con y sin https', () => {
    expect(detectarEnlaces('Vendo pasteles, mi insta es instagram.com/dulcelupita y mi face https://facebook.com/dulce.')).toEqual([
      'https://instagram.com/dulcelupita',
      'https://facebook.com/dulce',
    ]);
  });

  it('acepta www y dominios de México', () => {
    expect(detectarEnlaces('Mi página: www.dulcelupita.mx, y la tienda dulcelupita.com.mx')).toEqual([
      'https://www.dulcelupita.mx',
      'https://dulcelupita.com.mx',
    ]);
  });

  it('reconoce ligas cortas de mapas y WhatsApp', () => {
    expect(detectarEnlaces('Estoy en maps.app.goo.gl/AbC123 y wa.me/5212221234567')).toEqual([
      'https://maps.app.goo.gl/AbC123',
      'https://wa.me/5212221234567',
    ]);
  });

  it('no confunde correos, precios ni frases', () => {
    expect(detectarEnlaces('Escríbeme a hola@dulce.com. Cuesta 3.50 pesos. Vendo pasteles.Me encanta')).toEqual([]);
  });

  it('quita paréntesis y signos del final y no repite', () => {
    expect(detectarEnlaces('(instagram.com/x) y otra vez https://instagram.com/x/ ¡y tiktok.com/@dulce!')).toEqual([
      'https://instagram.com/x',
      'https://tiktok.com/@dulce',
    ]);
  });

  it('respeta paréntesis que sí son parte de la dirección', () => {
    expect(detectarEnlaces('mira https://es.wikipedia.org/wiki/Pastel_(comida)')).toEqual(['https://es.wikipedia.org/wiki/Pastel_(comida)']);
  });

  it('sin texto no hay enlaces', () => {
    expect(detectarEnlaces('')).toEqual([]);
    expect(detectarEnlaces('Vendo pasteles para bodas')).toEqual([]);
  });
});
