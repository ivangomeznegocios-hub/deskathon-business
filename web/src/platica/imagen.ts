/**
 * Antes de subir una foto o captura: se reduce en el navegador a máximo 1600 px y JPEG
 * (el servidor acepta hasta 4 MB por archivo). Lo que no es imagen se sube tal cual.
 */

export const LADO_MAXIMO = 1600;
export const PESO_MAXIMO = 4 * 1024 * 1024;

/** Medidas finales conservando la proporción. Pura: se prueba en imagen.test.ts. */
export function medidasReducidas(ancho: number, alto: number, maximo = LADO_MAXIMO): { ancho: number; alto: number } {
  if (ancho <= 0 || alto <= 0) return { ancho: 0, alto: 0 };
  const escala = Math.min(1, maximo / Math.max(ancho, alto));
  return { ancho: Math.max(1, Math.round(ancho * escala)), alto: Math.max(1, Math.round(alto * escala)) };
}

/** "Mi foto.PNG" → "Mi foto.jpg". */
export function nombreJpg(nombre: string): string {
  const base = nombre.replace(/\.[^./\\]+$/, '') || 'foto';
  return `${base}.jpg`;
}

export function esImagenReducible(tipo: string): boolean {
  return /^image\/(jpeg|jpg|png|webp|bmp|heic|heif|avif)$/i.test(tipo);
}

async function decodificar(archivo: Blob): Promise<{ fuente: CanvasImageSource; ancho: number; alto: number; soltar: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const mapa = await createImageBitmap(archivo);
      return { fuente: mapa, ancho: mapa.width, alto: mapa.height, soltar: () => mapa.close() };
    } catch {
      /* algunos navegadores no la entienden: se intenta con <img> */
    }
  }
  const url = URL.createObjectURL(archivo);
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('No pude abrir esa imagen.');
  }
  return { fuente: img, ancho: img.naturalWidth, alto: img.naturalHeight, soltar: () => URL.revokeObjectURL(url) };
}

function aJpeg(lienzo: HTMLCanvasElement, calidad: number): Promise<Blob | null> {
  return new Promise((resolver) => lienzo.toBlob((b) => resolver(b), 'image/jpeg', calidad));
}

/** Devuelve el archivo listo para subir, o lanza un error con un mensaje para el dueño. */
export async function prepararArchivo(archivo: File): Promise<{ blob: Blob; nombre: string; esImagen: boolean }> {
  const esImagen = archivo.type.startsWith('image/');
  if (!esImagenReducible(archivo.type)) {
    if (archivo.size > PESO_MAXIMO) throw new Error('Ese archivo pesa más de 4 MB. ¿Me mandas uno más ligero o una captura?');
    return { blob: archivo, nombre: archivo.name || 'archivo', esImagen };
  }
  try {
    const { fuente, ancho, alto, soltar } = await decodificar(archivo);
    try {
      const medidas = medidasReducidas(ancho, alto);
      const lienzo = document.createElement('canvas');
      lienzo.width = medidas.ancho;
      lienzo.height = medidas.alto;
      const ctx = lienzo.getContext('2d');
      if (!ctx) throw new Error('sin lienzo');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, medidas.ancho, medidas.alto);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(fuente, 0, 0, medidas.ancho, medidas.alto);
      for (const calidad of [0.86, 0.72, 0.58]) {
        const blob = await aJpeg(lienzo, calidad);
        if (blob && blob.size <= PESO_MAXIMO) return { blob, nombre: nombreJpg(archivo.name || 'foto'), esImagen: true };
      }
    } finally {
      soltar();
    }
  } catch {
    /* si no se pudo reducir, se intenta con el original */
  }
  if (archivo.size > PESO_MAXIMO) throw new Error('Esa foto pesa más de 4 MB y no pude achicarla. ¿Me mandas una captura?');
  return { blob: archivo, nombre: archivo.name || 'foto', esImagen: true };
}
