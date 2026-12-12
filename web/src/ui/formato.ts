/** Formatos en español de México, sin tecnicismos. Funciones puras (se prueban en formato.test.ts). */
import type { TipoActivo } from '../../../shared/contrato';

const FECHA = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });

/** "11 dic 2026". Si la fecha no se entiende, la deja como venía. */
export function fechaCorta(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return FECHA.format(d).replace(/\./g, '');
}

/** "820 KB", "1.4 MB". */
export function pesoLegible(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB`;
}

/**
 * Dirección corta y legible: sin "https://", sin "www.", sin lo que va después de "?" o "#"
 * (son datos para la computadora, no para leer: "?api=1&query=…") y sin la diagonal final.
 * Las letras con acento se muestran como letras ("Panader%C3%ADa" → "Panadería").
 * Solo cambia el texto que se ve: el enlace sigue abriendo la dirección completa.
 */
export function urlCorta(url: string, maximo = 42): string {
  const original = url.trim();
  let limpia = original
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/[?#].*$/s, '')
    .replace(/\/+$/, '');
  try {
    limpia = decodeURI(limpia);
  } catch {
    // Si trae un "%" suelto, se queda como venía.
  }
  if (!limpia) limpia = original.replace(/^https?:\/\//i, '');
  return limpia.length > maximo ? `${limpia.slice(0, maximo - 1)}…` : limpia;
}

export const NOMBRE_ACTIVO: Record<TipoActivo, string> = {
  sitio: 'Página web',
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  x: 'X',
  pinterest: 'Pinterest',
  whatsapp: 'WhatsApp',
  google_maps: 'Google Maps',
  marketplace: 'Tienda en línea',
  otro: 'Enlace',
};

/** Nombre de archivo seguro: "Tu semana 1 de redes" → "tu-semana-1-de-redes". */
export function nombreArchivo(texto: string, respaldo = 'deskant'): string {
  return (
    texto
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || respaldo
  );
}

const TECNICO = [
  /\b(is not|not defined|not a function|undefined|null|TypeError|ReferenceError|SyntaxError|RangeError|Failed to fetch|NetworkError|Load failed|Unexpected token|JSON|fetch|Cannot read|status code|aborted|timeout)\b/i,
  /\bNaN\b|Error:/,
  /[{}<>]|=>/,
];

/**
 * Un problema que se le enseña al dueño, en palabras llanas: los avisos que vienen del servidor ya están en
 * español y se quedan igual; si llega algo de la computadora ("x is not defined", "Failed to fetch"), se cambia
 * por una frase amable.
 */
export function mensajeLlano(texto: string | null | undefined): string {
  const t = (texto ?? '').trim();
  if (!t || TECNICO.some((r) => r.test(t))) return 'Algo no salió bien. Vuelve a intentar en un momento.';
  return t;
}

/** Lista en español: "Marca, Redes y Visibilidad". */
export function listaHumana(partes: string[]): string {
  if (partes.length <= 1) return partes[0] ?? '';
  return `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`;
}
