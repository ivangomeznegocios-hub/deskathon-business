/** Utilidades puras de archivos (sin pantalla): se prueban en `datos.test.ts`. */

/**
 * Convierte una dirección `data:` en archivo sin pasar por `fetch` (en el panel de Deska la CSP no deja
 * hacer `fetch('data:…')`). Lo demás (archivos propios "/f/…") sí se baja con fetch.
 */
export function datosABlob(url: string): Blob {
  const coma = url.indexOf(',');
  const cabeza = url.slice(5, coma);
  const datos = url.slice(coma + 1);
  const tipo = cabeza.split(';')[0] || 'text/plain';
  if (/;base64/i.test(cabeza)) {
    const binario = atob(datos);
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
    return new Blob([bytes], { type: tipo });
  }
  return new Blob([decodeURIComponent(datos)], { type: tipo });
}
