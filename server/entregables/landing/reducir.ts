/**
 * Fotos del dueño más ligeras para su página (carril D5): una foto de celular pesa 3 a 6 MB y la portada tardaría
 * en cargar. Se achica a 1280 px por el lado mayor (calidad 80), respetando cómo se tomó (la orientación que guarda
 * el celular). Solo JPEG; si no hace falta o no se puede, devuelve null y se usa la original.
 */
import { decode, encode } from 'jpeg-js';
import { medidasJpeg } from './fotos-libres';

const LADO_MAX = 1280;
/** Debajo de esto no se toca (ya es ligera y del tamaño justo). */
const PESO_OK = 420 * 1024;

/** Orientación que guardó la cámara (etiqueta 0x0112 de Exif): 1 normal, 3 de cabeza, 6 y 8 giradas. */
export function orientacionExif(b: Uint8Array): number {
  if (b.byteLength < 12 || b[0] !== 0xff || b[1] !== 0xd8) return 1;
  let i = 2;
  while (i + 4 < b.byteLength && b[i] === 0xff) {
    const marca = b[i + 1];
    const largo = (b[i + 2] << 8) | b[i + 3];
    if (marca === 0xda || largo < 2) break;
    if (marca === 0xe1 && b[i + 4] === 0x45 && b[i + 5] === 0x78 && b[i + 6] === 0x69 && b[i + 7] === 0x66) {
      const tiff = i + 10;
      const le = b[tiff] === 0x49;
      const u16 = (p: number) => (le ? b[p] | (b[p + 1] << 8) : (b[p] << 8) | b[p + 1]);
      const u32 = (p: number) => (le ? (b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24)) >>> 0 : ((b[p] << 24) | (b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3]) >>> 0);
      const ifd = tiff + u32(tiff + 4);
      if (ifd + 2 > b.byteLength) return 1;
      const n = u16(ifd);
      for (let k = 0; k < n; k++) {
        const e = ifd + 2 + k * 12;
        if (e + 12 > b.byteLength) break;
        if (u16(e) === 0x0112) {
          const v = u16(e + 8);
          return v >= 1 && v <= 8 ? v : 1;
        }
      }
      return 1;
    }
    i += 2 + largo;
  }
  return 1;
}

/** Achica por promedio de caja (rápido y sin bordes dentados). */
function achicar(datos: Uint8Array, ancho: number, alto: number, escala: number): { datos: Uint8Array; ancho: number; alto: number } {
  const w = Math.max(1, Math.round(ancho * escala));
  const h = Math.max(1, Math.round(alto * escala));
  const salida = new Uint8Array(w * h * 4);
  const paso = Math.max(1, Math.floor(1 / escala / 2));
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor(y / escala);
    const y1 = Math.min(alto, Math.max(y0 + 1, Math.floor((y + 1) / escala)));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor(x / escala);
      const x1 = Math.min(ancho, Math.max(x0 + 1, Math.floor((x + 1) / escala)));
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let yy = y0; yy < y1; yy += paso) {
        for (let xx = x0; xx < x1; xx += paso) {
          const i = (yy * ancho + xx) * 4;
          r += datos[i];
          g += datos[i + 1];
          b += datos[i + 2];
          n++;
        }
      }
      const o = (y * w + x) * 4;
      salida[o] = r / n;
      salida[o + 1] = g / n;
      salida[o + 2] = b / n;
      salida[o + 3] = 255;
    }
  }
  return { datos: salida, ancho: w, alto: h };
}

/** Gira la imagen según su orientación de cámara (3: 180°, 6: 90° a la derecha, 8: 90° a la izquierda). */
function enderezar(img: { datos: Uint8Array; ancho: number; alto: number }, orientacion: number): { datos: Uint8Array; ancho: number; alto: number } {
  if (orientacion !== 3 && orientacion !== 6 && orientacion !== 8) return img;
  const { datos, ancho: w, alto: h } = img;
  const giro = orientacion === 3;
  const W = giro ? w : h;
  const H = giro ? h : w;
  const salida = new Uint8Array(W * H * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [nx, ny] = orientacion === 3 ? [w - 1 - x, h - 1 - y] : orientacion === 6 ? [h - 1 - y, x] : [y, w - 1 - x];
      const de = (y * w + x) * 4;
      const a = (ny * W + nx) * 4;
      salida[a] = datos[de];
      salida[a + 1] = datos[de + 1];
      salida[a + 2] = datos[de + 2];
      salida[a + 3] = 255;
    }
  }
  return { datos: salida, ancho: W, alto: H };
}

/**
 * La foto lista para la página: ≤ 1280 px por lado y derecha. null si ya está bien (ligera, chica y sin girar) o si
 * no se pudo leer (entonces se usa la original).
 */
export function fotoParaPagina(bytes: Uint8Array, mime: string): { bytes: Uint8Array; ancho: number; alto: number } | null {
  if (!/^image\/jpe?g$/i.test(mime)) return null;
  const medidas = medidasJpeg(bytes);
  if (!medidas) return null;
  const orientacion = orientacionExif(bytes);
  const lado = Math.max(medidas.ancho, medidas.alto);
  const girada = orientacion === 3 || orientacion === 6 || orientacion === 8;
  if (bytes.byteLength <= PESO_OK && lado <= 1600 && !girada) return null;
  // Las de más de 40 megapixeles no se leen aquí (memoria): se usa la original.
  if (medidas.ancho * medidas.alto > 40_000_000) return null;
  try {
    const img = decode(bytes, { useTArray: true, maxResolutionInMP: 41, maxMemoryUsageInMB: 700 });
    const escala = Math.min(1, LADO_MAX / Math.max(img.width, img.height));
    const chica = escala < 1 ? achicar(img.data, img.width, img.height, escala) : { datos: img.data, ancho: img.width, alto: img.height };
    const derecha = enderezar(chica, orientacion);
    const salida = new Uint8Array(encode({ data: derecha.datos, width: derecha.ancho, height: derecha.alto }, 80).data);
    // Si por algo pesara más que la original y no había que girarla, se queda la original.
    if (!girada && salida.byteLength >= bytes.byteLength) return null;
    return { bytes: salida, ancho: derecha.ancho, alto: derecha.alto };
  } catch {
    return null;
  }
}
