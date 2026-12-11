import { describe, expect, it } from 'vitest';
import { esImagenReducible, medidasReducidas, nombreJpg } from './imagen';

describe('medidasReducidas', () => {
  it('deja igual lo que ya es chico', () => {
    expect(medidasReducidas(800, 600)).toEqual({ ancho: 800, alto: 600 });
  });
  it('reduce el lado mayor a 1600 conservando la proporción', () => {
    expect(medidasReducidas(4032, 3024)).toEqual({ ancho: 1600, alto: 1200 });
    expect(medidasReducidas(1170, 2532)).toEqual({ ancho: 739, alto: 1600 });
  });
  it('no truena con medidas raras', () => {
    expect(medidasReducidas(0, 0)).toEqual({ ancho: 0, alto: 0 });
  });
});

describe('nombreJpg y tipos', () => {
  it('cambia la extensión a .jpg', () => {
    expect(nombreJpg('Captura de pantalla.PNG')).toBe('Captura de pantalla.jpg');
    expect(nombreJpg('foto')).toBe('foto.jpg');
  });
  it('solo reduce fotos comunes', () => {
    expect(esImagenReducible('image/png')).toBe(true);
    expect(esImagenReducible('image/gif')).toBe(false);
    expect(esImagenReducible('application/pdf')).toBe(false);
  });
});
