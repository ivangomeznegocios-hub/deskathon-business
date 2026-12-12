/**
 * Descargas desde las fichas. Todo se guarda con `plataforma.guardarArchivo` (en el panel de Deska no
 * existe `<a download>`).
 */
import { strToU8, zipSync } from 'fflate';
import type { Entregable } from '../../../shared/contrato';
import { acciones, urlPropia } from '../estado';
import { plataforma } from '../plataforma';
import { nombreArchivo } from '../ui/formato';
import { archivosDeBloques, textoDeBloques } from './bloques/texto';
import { datosABlob } from './datos';

const EXTENSION: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/svg+xml': 'svg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'application/pdf': 'pdf',
  'text/plain': 'txt',
  'application/zip': 'zip',
};

async function bajarBlob(url: string): Promise<Blob | null> {
  if (/^data:/i.test(url)) return datosABlob(url);
  const respuesta = await fetch(urlPropia(url));
  return respuesta.ok ? respuesta.blob() : null;
}

function extensionDe(url: string): string | null {
  const datos = /^data:([^;,]+)/i.exec(url);
  if (datos) return EXTENSION[datos[1].toLowerCase()] ?? null;
  const archivo = /\.([a-z0-9]{2,4})(?:[?#]|$)/i.exec(url);
  return archivo ? archivo[1].toLowerCase() : null;
}

/** Baja una imagen o archivo propio y lo guarda. `base` sin extensión: "qr-resenas". */
export async function guardarDesdeUrl(url: string, base: string): Promise<boolean> {
  try {
    const blob = await bajarBlob(url);
    if (!blob) return false;
    const tipo = blob.type.split(';')[0].toLowerCase();
    const extension = EXTENSION[tipo] ?? extensionDe(url) ?? 'bin';
    const nombre = /\.[a-z0-9]{2,4}$/i.test(base) ? base : `${nombreArchivo(base)}.${extension}`;
    await plataforma.guardarArchivo(blob, nombre);
    return true;
  } catch {
    return false;
  }
}

/**
 * "Descárgalo": los archivos del entregable (uno tal cual, varios en ZIP). Si la solución no trae
 * archivos, se arma aquí con lo que sí trae su vista previa: sus textos en un .txt y, si tiene
 * imágenes, todo junto en un ZIP. Cuenta como descargada.
 */
export async function descargarSolucion(e: Entregable, negocio?: string | null): Promise<boolean> {
  if (e.archivos.length > 0) return e.archivos.every((a) => /^data:/i.test(a.url)) ? guardarEnLinea(e) : acciones.descargarEntregable(e);
  try {
    const base = nombreArchivo(e.titulo);
    const texto = textoDeBloques(e.titulo, e.vista, negocio);
    const piezas = archivosDeBloques(e.vista);
    if (piezas.length === 0) {
      await plataforma.guardarArchivo(new Blob([texto], { type: 'text/plain;charset=utf-8' }), `${base}.txt`);
    } else {
      const contenido: Record<string, Uint8Array> = { [`${base}.txt`]: strToU8(texto) };
      let n = 0;
      for (const pieza of piezas) {
        try {
          const blob = await bajarBlob(pieza.url);
          if (!blob) continue;
          const extension = EXTENSION[blob.type.split(';')[0].toLowerCase()] ?? extensionDe(pieza.url) ?? 'bin';
          n += 1;
          contenido[`archivos/${String(n).padStart(2, '0')}-${nombreArchivo(pieza.nombre, 'archivo')}.${extension}`] = new Uint8Array(await blob.arrayBuffer());
        } catch {
          /* esa imagen no se pudo bajar: va lo demás */
        }
      }
      const zip = zipSync(contenido, { level: 0 });
      await plataforma.guardarArchivo(new Blob([zip as BlobPart], { type: 'application/zip' }), `${base}.zip`);
    }
    await acciones.accionEntregable(e.id, { accion: 'descargado' });
    return true;
  } catch {
    return false;
  }
}

/**
 * Archivos que vienen en línea (`data:`, como los de la demostración): se arman aquí, sin pedirlos por la
 * red, porque en el panel de Deska la CSP no deja hacer `fetch('data:…')`. Uno se guarda tal cual; varios, en ZIP.
 */
async function guardarEnLinea(e: Entregable): Promise<boolean> {
  try {
    if (e.archivos.length === 1) {
      const unico = e.archivos[0];
      await plataforma.guardarArchivo(datosABlob(unico.url), unico.nombre);
    } else {
      const contenido: Record<string, Uint8Array> = {};
      for (const a of e.archivos) contenido[a.nombre] = new Uint8Array(await datosABlob(a.url).arrayBuffer());
      const zip = zipSync(contenido, { level: 0 });
      await plataforma.guardarArchivo(new Blob([zip as BlobPart], { type: 'application/zip' }), `${nombreArchivo(e.titulo)}.zip`);
    }
    await acciones.accionEntregable(e.id, { accion: 'descargado' });
    return true;
  } catch {
    return false;
  }
}

/** Dirección completa para mostrar y copiar ("https://…/s/dulce-lupita"). */
export function direccionCompleta(ruta: string): string {
  if (/^https?:\/\//i.test(ruta)) return ruta;
  const base = plataforma.origenApi || globalThis.location?.origin || '';
  try {
    return new URL(ruta, base || undefined).href;
  } catch {
    return ruta;
  }
}
