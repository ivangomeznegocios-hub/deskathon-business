import { describe, expect, it } from 'vitest';
import { HAY_MICROFONO, unirDictado } from './Microfono';
import { recortarTexto } from './Plegable';
import { redDeNombre, redDeUrl } from './Redes';

describe('micrófono: lo dictado cae en la caja', () => {
  it('sin nada escrito, empieza con mayúscula', () => {
    expect(unirDictado('', 'vendo pasteles para bodas')).toBe('Vendo pasteles para bodas');
  });

  it('se agrega después de lo escrito con un espacio', () => {
    expect(unirDictado('Vendo pasteles', 'para bodas en Puebla')).toBe('Vendo pasteles para bodas en Puebla');
    expect(unirDictado('Vendo pasteles ', '  para bodas ')).toBe('Vendo pasteles para bodas');
  });

  it('después de un punto o una pregunta, empieza otra frase con mayúscula', () => {
    expect(unirDictado('Vendo pasteles.', 'se llama dulce lupita')).toBe('Vendo pasteles. Se llama dulce lupita');
    expect(unirDictado('¿Qué tal?', 'muy bien')).toBe('¿Qué tal? Muy bien');
  });

  it('si no se entendió nada, deja lo escrito igual', () => {
    expect(unirDictado('Hola', '   ')).toBe('Hola');
  });

  it('fuera de un navegador (y en el panel de Deska) no hay micrófono', () => {
    expect(HAY_MICROFONO).toBe(false);
  });
});

describe('íconos de cada red', () => {
  it('reconoce la red por su dirección', () => {
    expect(redDeUrl('https://www.instagram.com/dulcelupita')).toBe('instagram');
    expect(redDeUrl('https://facebook.com/dulcelupita')).toBe('facebook');
    expect(redDeUrl('https://www.tiktok.com/@dulcelupita')).toBe('tiktok');
    expect(redDeUrl('https://wa.me/522221234567')).toBe('whatsapp');
    expect(redDeUrl('https://maps.app.goo.gl/abc')).toBe('google_maps');
    expect(redDeUrl('https://www.google.com/maps/place/Dulce')).toBe('google_maps');
    expect(redDeUrl('https://youtu.be/abc')).toBe('youtube');
    expect(redDeUrl('https://x.com/dulce')).toBe('x');
    expect(redDeUrl('https://dulcelupita.mx')).toBe('sitio');
    expect(redDeUrl('mailto:hola@dulcelupita.mx')).toBe('correo');
    expect(redDeUrl('')).toBe('otro');
  });

  it('reconoce la red por su nombre escrito', () => {
    expect(redDeNombre('Instagram')).toBe('instagram');
    expect(redDeNombre('Historias de Instagram')).toBe('instagram');
    expect(redDeNombre('WhatsApp Business')).toBe('whatsapp');
    expect(redDeNombre('Google Maps')).toBe('google_maps');
    expect(redDeNombre('Búsquedas de Google')).toBe('google');
    expect(redDeNombre('Tu página web')).toBe('sitio');
    expect(redDeNombre('Teléfono')).toBe('telefono');
    expect(redDeNombre('Algo que no conozco')).toBeNull();
  });
});

describe('texto plegado', () => {
  it('un texto corto se ve completo', () => {
    expect(recortarTexto('Tu logo se ve bien en todos lados.', 200)).toBeNull();
  });

  it('un texto largo se corta sin partir palabras y termina en "…"', () => {
    const largo = 'Tu página tarda en abrir en celular y no tiene un botón claro para escribirte por WhatsApp. '.repeat(6);
    const corto = recortarTexto(largo, 120);
    expect(corto).not.toBeNull();
    expect(corto!.length).toBeLessThanOrEqual(121);
    expect(corto!.endsWith('…')).toBe(true);
    expect(largo.startsWith(corto!.slice(0, -1))).toBe(true);
    expect(corto!.slice(0, -1)).not.toMatch(/\s$/);
  });
});
