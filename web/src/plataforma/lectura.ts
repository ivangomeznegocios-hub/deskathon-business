/**
 * Lectura local para el PANEL DE DESKA.
 *
 * En el marco aislado la CSP (`connect-src`) solo deja pedir al paquete y a los hosts de `network`, así que
 * `fetch('data:…')` y `fetch('blob:…')` se bloquean aunque el contenido ya esté en memoria (comprobado en
 * el marco). La interfaz baja así los archivos antes de guardarlos ("Descárgalo", "Descargar todo", QR).
 * Aquí esas dos clases de dirección se resuelven sin red, igual que lo haría el navegador; todo lo demás
 * pasa directo al `fetch` original. Solo se instala en el panel.
 */

/** Los `blob:` que creó esta misma página, para poder leerlos después sin red. */
const blobsPropios = new Map<string, Blob>();

const esHex = (b: number): boolean => (b >= 0x30 && b <= 0x39) || (b >= 0x41 && b <= 0x46) || (b >= 0x61 && b <= 0x66);

/** Quita el `%XX` de un texto y devuelve los bytes (como lo pide el estándar de `data:`). */
function bytesDePorcentaje(texto: string): Uint8Array {
  const entrada = new TextEncoder().encode(texto);
  const salida = new Uint8Array(entrada.length);
  let n = 0;
  for (let i = 0; i < entrada.length; i++) {
    const b = entrada[i];
    if (b === 0x25 && i + 2 < entrada.length && esHex(entrada[i + 1]) && esHex(entrada[i + 2])) {
      salida[n++] = parseInt(String.fromCharCode(entrada[i + 1], entrada[i + 2]), 16);
      i += 2;
    } else {
      salida[n++] = b;
    }
  }
  return salida.slice(0, n);
}

/** El contenido de una dirección `data:` como Blob, o null si no tiene forma válida. */
export function datosABlob(url: string): Blob | null {
  const completo = String(url ?? '');
  if (!/^data:/i.test(completo)) return null;
  const gato = completo.indexOf('#'); // como el navegador: lo que va después de "#" no es contenido
  const texto = gato < 0 ? completo : completo.slice(0, gato);
  const coma = texto.indexOf(',');
  if (coma < 0) return null;
  const partes = texto
    .slice(5, coma)
    .split(';')
    .map((p) => p.trim());
  const base64 = partes.length > 1 && partes[partes.length - 1].toLowerCase() === 'base64';
  if (base64) partes.pop();
  if (!partes[0]) partes[0] = 'text/plain';
  const tipo = partes.filter(Boolean).join(';');
  const cuerpo = texto.slice(coma + 1);
  if (!base64) return new Blob([bytesDePorcentaje(cuerpo) as BlobPart], { type: tipo });
  try {
    const limpio = new TextDecoder().decode(bytesDePorcentaje(cuerpo)).replace(/[\t\n\f\r ]+/g, '');
    const binario = atob(limpio);
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
    return new Blob([bytes as BlobPart], { type: tipo });
  } catch {
    return null;
  }
}

/** El contenido de una dirección `data:` o de un `blob:` creado en esta página; null si no está en memoria. */
export function blobLocal(url: string): Blob | null {
  const texto = String(url ?? '');
  if (/^data:/i.test(texto)) return datosABlob(texto);
  if (/^blob:/i.test(texto)) return blobsPropios.get(texto) ?? null;
  return null;
}

function respuestaDe(blob: Blob): Response {
  return new Response(blob, { status: 200, headers: { 'Content-Type': blob.type || 'application/octet-stream' } });
}

function direccionDe(entrada: unknown): string | null {
  if (typeof entrada === 'string') return entrada;
  if (typeof URL !== 'undefined' && entrada instanceof URL) return entrada.href;
  if (typeof Request !== 'undefined' && entrada instanceof Request) return entrada.url;
  return null;
}

function metodoDe(entrada: unknown, opciones?: RequestInit): string {
  if (opciones?.method) return opciones.method.toUpperCase();
  if (typeof Request !== 'undefined' && entrada instanceof Request) return entrada.method.toUpperCase();
  return 'GET';
}

let instalada = false;

/** Envuelve `fetch` y `URL.createObjectURL` una sola vez. */
export function instalarLecturaLocal(): void {
  const g = globalThis as { fetch?: typeof fetch };
  const original = g.fetch;
  if (instalada || typeof original !== 'function') return;
  instalada = true;

  const crear = URL.createObjectURL;
  const revocar = URL.revokeObjectURL;
  if (typeof crear === 'function') {
    URL.createObjectURL = function crearDireccion(objeto: Blob | MediaSource): string {
      const url = crear.call(URL, objeto);
      if (typeof Blob !== 'undefined' && objeto instanceof Blob) blobsPropios.set(url, objeto);
      return url;
    };
  }
  if (typeof revocar === 'function') {
    URL.revokeObjectURL = function soltarDireccion(url: string): void {
      blobsPropios.delete(String(url));
      revocar.call(URL, url);
    };
  }

  g.fetch = function pedir(entrada: RequestInfo | URL, opciones?: RequestInit): Promise<Response> {
    const url = direccionDe(entrada);
    if (url && metodoDe(entrada, opciones) === 'GET') {
      if (/^data:/i.test(url)) {
        const blob = datosABlob(url);
        return blob ? Promise.resolve(respuestaDe(blob)) : Promise.reject(new TypeError('Failed to fetch'));
      }
      const propio = /^blob:/i.test(url) ? blobsPropios.get(url) : undefined;
      if (propio) return Promise.resolve(respuestaDe(propio));
    }
    return original.call(globalThis, entrada, opciones);
  } as typeof fetch;
}
