import { encode } from 'jpeg-js';
import { describe, expect, it } from 'vitest';
import { medidasJpeg } from './fotos-libres';
import { fotoParaPagina, orientacionExif } from './reducir';

function jpeg(ancho: number, alto: number): Uint8Array {
  const datos = Buffer.alloc(ancho * alto * 4);
  for (let i = 0; i < datos.length; i += 4) datos.set([200, (i / 4) % 255, 60, 255], i);
  return new Uint8Array(encode({ data: datos, width: ancho, height: alto }, 85).data);
}

/** Mete un segmento Exif con la orientación dada justo después del inicio del JPEG. */
function conOrientacion(b: Uint8Array, orientacion: number): Uint8Array {
  const tiff = [0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, 0x00, 0x01, 0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, orientacion, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00];
  const cuerpo = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00, ...tiff];
  const largo = cuerpo.length + 2;
  const app1 = [0xff, 0xe1, largo >> 8, largo & 255, ...cuerpo];
  const salida = new Uint8Array(b.byteLength + app1.length);
  salida.set(b.subarray(0, 2), 0);
  salida.set(app1, 2);
  salida.set(b.subarray(2), 2 + app1.length);
  return salida;
}

describe('fotos del dueño más ligeras para su página', () => {
  it('una foto grande se achica a 1280 px por el lado mayor', () => {
    const grande = jpeg(2000, 1500);
    const r = fotoParaPagina(grande, 'image/jpeg');
    expect(r).not.toBeNull();
    expect(r!.ancho).toBe(1280);
    expect(r!.alto).toBe(960);
    expect(medidasJpeg(r!.bytes)).toEqual({ ancho: 1280, alto: 960 });
  });

  it('una foto chica y ligera se queda como está; lo que no es JPEG, también', () => {
    expect(fotoParaPagina(jpeg(800, 600), 'image/jpeg')).toBeNull();
    expect(fotoParaPagina(jpeg(800, 600), 'image/png')).toBeNull();
    expect(fotoParaPagina(new Uint8Array([1, 2, 3]), 'image/jpeg')).toBeNull();
  });

  it('respeta cómo se tomó la foto (la orientación que guarda el celular)', () => {
    const girada = conOrientacion(jpeg(1000, 600), 6);
    expect(orientacionExif(girada)).toBe(6);
    expect(orientacionExif(jpeg(10, 10))).toBe(1);
    const r = fotoParaPagina(girada, 'image/jpeg');
    // Se guarda ya derecha: lo ancho pasa a ser lo alto.
    expect(r).toMatchObject({ ancho: 600, alto: 1000 });
  });
});
