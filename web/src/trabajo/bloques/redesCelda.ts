/** Ícono de la red junto a su nombre en tablas y campos (sin nada de React ni de la plataforma: se prueba solo). */
import { redDeNombre, type Red } from '../../ui/Redes';

/**
 * Redes que nombra una celda corta ("Instagram", "Facebook e Instagram", "WhatsApp Business"): su ícono va al lado.
 * Solo si TODA la celda son nombres de redes o datos (así una frase larga no se llena de íconos).
 */
export function redesDeCelda(texto: string): Red[] {
  if (!texto || texto.length > 40) return [];
  const partes = texto
    .split(/\s*(?:,|\/|·|\by\b|\be\b)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);
  const redes = partes.map((p) => (p.length <= 22 ? redDeNombre(p) : null));
  if (redes.length === 0 || redes.some((r) => !r)) return [];
  return [...new Set(redes as Red[])];
}

/** Red de la etiqueta de un campo ("Biografía de Instagram" → Instagram). */
export function redDeEtiqueta(etiqueta: string): Red[] {
  const red = etiqueta.length <= 40 ? redDeNombre(etiqueta) : null;
  return red ? [red] : [];
}
