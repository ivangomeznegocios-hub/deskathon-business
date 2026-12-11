/**
 * Archivos de apoyo del servidor (fuentes, arte, plantillas, wasm). Viven en `recursos/` y viajan
 * con el servidor al publicarlo. En el servidor NO uses import.meta ni rutas relativas al archivo:
 * usa siempre estas funciones. Dueño: coordinador.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const RAIZ = process.env.RAIZ_RECURSOS ?? path.join(process.cwd(), 'recursos');

/** rutaRecurso('fuentes/playfair-display-700.woff') → ruta completa en disco. */
export function rutaRecurso(relativa: string): string {
  return path.join(RAIZ, relativa);
}

export function hayRecurso(relativa: string): boolean {
  return existsSync(rutaRecurso(relativa));
}

const memoria = new Map<string, Uint8Array>();

/** Lee un recurso (queda en memoria para la siguiente vez). */
export function leerRecurso(relativa: string): Uint8Array {
  let bytes = memoria.get(relativa);
  if (!bytes) {
    bytes = new Uint8Array(readFileSync(rutaRecurso(relativa)));
    memoria.set(relativa, bytes);
  }
  return bytes;
}

/** Nombres de archivo dentro de una carpeta de recursos ([] si no existe). */
export function listarRecursos(carpeta: string): string[] {
  const ruta = rutaRecurso(carpeta);
  return existsSync(ruta) ? readdirSync(ruta).sort() : [];
}
