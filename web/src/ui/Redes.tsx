/**
 * ÍCONOS DE CADA RED · dibujados aquí mismo (SVG en línea, nada remoto), para que el dueño reconozca de un
 * vistazo de qué red se habla: Instagram, Facebook, TikTok, WhatsApp, Google… Van con su nombre al lado o
 * con `etiqueta` para lectores de pantalla.
 */
import { useId } from 'react';
import type { TipoActivo } from '../../../shared/contrato';

export type Red = TipoActivo | 'google' | 'threads' | 'correo' | 'telefono' | 'direccion' | 'horario';

/** Adivina la red por la dirección (solo para dibujar su ícono). */
export function redDeUrl(url: string | null | undefined): Red {
  const u = (url ?? '').toLowerCase();
  if (!u) return 'otro';
  if (u.startsWith('mailto:')) return 'correo';
  if (u.startsWith('tel:')) return 'telefono';
  if (/instagram\.com|instagr\.am/.test(u)) return 'instagram';
  if (/facebook\.com|fb\.com|fb\.me|m\.me\//.test(u)) return 'facebook';
  if (/tiktok\.com/.test(u)) return 'tiktok';
  if (/youtube\.com|youtu\.be/.test(u)) return 'youtube';
  if (/linkedin\.com/.test(u)) return 'linkedin';
  if (/threads\.net|threads\.com/.test(u)) return 'threads';
  if (/(^|\/\/|\.)(x|twitter)\.com/.test(u)) return 'x';
  if (/pinterest\./.test(u)) return 'pinterest';
  if (/wa\.me|whatsapp\.com|api\.whatsapp/.test(u)) return 'whatsapp';
  if (/google\.[a-z.]+\/maps|maps\.google|maps\.app\.goo\.gl|goo\.gl\/maps|g\.page/.test(u)) return 'google_maps';
  if (/google\.[a-z.]+\/search|google\.[a-z.]+\/?$|business\.google/.test(u)) return 'google';
  if (/mercadolibre|amazon\.|etsy\.|shopify|tiendanube|marketplace/.test(u)) return 'marketplace';
  return 'sitio';
}

/** Adivina la red por su nombre escrito ("Instagram", "Historias de Instagram", "Google Maps"…). */
export function redDeNombre(nombre: string | null | undefined): Red | null {
  const n = (nombre ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
  if (!n) return null;
  if (/instagram|\big\b|reels?/.test(n)) return 'instagram';
  if (/facebook|\bfb\b/.test(n)) return 'facebook';
  if (/tiktok/.test(n)) return 'tiktok';
  if (/youtube|shorts/.test(n)) return 'youtube';
  if (/linkedin/.test(n)) return 'linkedin';
  if (/threads/.test(n)) return 'threads';
  if (/whats/.test(n)) return 'whatsapp';
  if (/maps|mapa|ficha de google|perfil de negocio/.test(n)) return 'google_maps';
  if (/google/.test(n)) return 'google';
  if (/pinterest/.test(n)) return 'pinterest';
  if (/^x$|twitter|\bx \(/.test(n)) return 'x';
  if (/pagina|sitio|web/.test(n)) return 'sitio';
  if (/correo|mail/.test(n)) return 'correo';
  if (/telefono|llamad/.test(n)) return 'telefono';
  return null;
}

export const NOMBRE_RED: Record<Red, string> = {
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
  google: 'Google',
  threads: 'Threads',
  correo: 'Correo',
  telefono: 'Teléfono',
  direccion: 'Dirección',
  horario: 'Horario',
};

interface Props {
  red: Red | string | null | undefined;
  tamano?: number;
  /** Texto para lectores de pantalla; sin él, el ícono es decorativo (el nombre va al lado). */
  etiqueta?: string;
  className?: string;
}

const LETRA = { fontFamily: 'var(--fuente)', fontWeight: 800 } as const;

export function IconoRed({ red, tamano = 24, etiqueta, className }: Props) {
  const clave = (red && red in NOMBRE_RED ? red : (redDeNombre(red as string) ?? 'otro')) as Red;
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <svg
      className={['icono-red', `icono-red--${clave}`, className ?? ''].filter(Boolean).join(' ')}
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      role={etiqueta ? 'img' : undefined}
      aria-label={etiqueta || undefined}
      aria-hidden={etiqueta ? undefined : true}
      focusable="false"
    >
      {dibujo(clave, id)}
    </svg>
  );
}

function dibujo(red: Red, id: string) {
  switch (red) {
    case 'instagram':
      return (
        <>
          <defs>
            <linearGradient id={`ig-${id}`} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="#F9A23B" />
              <stop offset="0.45" stopColor="#E1306C" />
              <stop offset="1" stopColor="#7B3FE4" />
            </linearGradient>
          </defs>
          <rect x="1" y="1" width="22" height="22" rx="6.5" fill={`url(#ig-${id})`} />
          <rect x="5.5" y="5.5" width="13" height="13" rx="4" fill="none" stroke="#fff" strokeWidth="1.9" />
          <circle cx="12" cy="12" r="3.1" fill="none" stroke="#fff" strokeWidth="1.9" />
          <circle cx="16.1" cy="7.9" r="1.1" fill="#fff" />
        </>
      );
    case 'facebook':
      return (
        <>
          <circle cx="12" cy="12" r="11" fill="#1877F2" />
          <path d="M13.3 20.5v-6.4h2.2l.4-2.7h-2.6V9.8c0-.8.3-1.3 1.4-1.3h1.3V6.1c-.4-.1-1.2-.2-2.1-.2-2.1 0-3.4 1.2-3.4 3.5v2h-2.3v2.7h2.3v6.4z" fill="#fff" />
        </>
      );
    case 'tiktok':
      return (
        <>
          <rect x="1" y="1" width="22" height="22" rx="6" fill="#111" />
          <path d="M13.6 5.2h2.2c.2 1.6 1.2 2.7 2.8 2.9v2.2c-1.1 0-2.1-.3-2.9-.9v4.9a4 4 0 11-4-4h.4v2.3h-.4a1.8 1.8 0 101.9 1.8z" fill="#25F4EE" transform="translate(-0.7 -0.5)" />
          <path d="M13.6 5.2h2.2c.2 1.6 1.2 2.7 2.8 2.9v2.2c-1.1 0-2.1-.3-2.9-.9v4.9a4 4 0 11-4-4h.4v2.3h-.4a1.8 1.8 0 101.9 1.8z" fill="#FE2C55" transform="translate(0.7 0.5)" />
          <path d="M13.6 5.2h2.2c.2 1.6 1.2 2.7 2.8 2.9v2.2c-1.1 0-2.1-.3-2.9-.9v4.9a4 4 0 11-4-4h.4v2.3h-.4a1.8 1.8 0 101.9 1.8z" fill="#fff" />
        </>
      );
    case 'youtube':
      return (
        <>
          <rect x="1" y="4.5" width="22" height="15" rx="4.5" fill="#FF0000" />
          <path d="M10 8.8v6.4l5.6-3.2z" fill="#fff" />
        </>
      );
    case 'linkedin':
      return (
        <>
          <rect x="1" y="1" width="22" height="22" rx="4.5" fill="#0A66C2" />
          <rect x="5.4" y="9.6" width="2.9" height="8.4" fill="#fff" />
          <circle cx="6.85" cy="6.6" r="1.7" fill="#fff" />
          <path d="M10.4 9.6h2.8v1.2c.4-.8 1.4-1.4 2.7-1.4 2.4 0 2.9 1.5 2.9 3.6V18h-2.9v-4.4c0-1-.1-2-1.3-2s-1.4.9-1.4 1.9V18h-2.8z" fill="#fff" />
        </>
      );
    case 'x':
      return (
        <>
          <rect x="1" y="1" width="22" height="22" rx="6" fill="#111" />
          <path d="M6.5 6h3.4l2.6 3.6L15.5 6h1.8l-4 4.7L18 18h-3.4l-2.9-4-3.4 4H6.5l4.3-5z" fill="#fff" />
        </>
      );
    case 'threads':
      return (
        <>
          <rect x="1" y="1" width="22" height="22" rx="6" fill="#111" />
          <text x="12" y="16.6" textAnchor="middle" fontSize="13" fill="#fff" style={LETRA}>
            @
          </text>
        </>
      );
    case 'pinterest':
      return (
        <>
          <circle cx="12" cy="12" r="11" fill="#E60023" />
          <text x="12.3" y="17.4" textAnchor="middle" fontSize="15" fill="#fff" style={LETRA}>
            P
          </text>
        </>
      );
    case 'whatsapp':
      return (
        <>
          <path d="M12 1.5a10.5 10.5 0 00-9.1 15.7L1.5 22.5l5.5-1.4A10.5 10.5 0 1012 1.5z" fill="#25D366" />
          <path
            d="M8.6 6.9c.2 0 .5 0 .7.5l.9 2.1c.1.2.1.4 0 .6l-.6.8c-.1.2-.2.3 0 .6.5.9 1.3 1.9 2.6 2.6.3.2.5.1.6 0l.8-1c.2-.2.4-.2.6-.1l2 .9c.3.1.4.3.4.5 0 .9-.6 1.9-1.6 2.1-.8.2-1.9.2-4.1-1-1.9-1.1-3.3-3-3.7-3.8-.4-.8-.9-2.3.3-3.6.3-.2.6-.2.9-.2z"
            fill="#fff"
          />
        </>
      );
    case 'google_maps':
      return (
        <>
          <path d="M12 1.5a7.5 7.5 0 00-7.5 7.5c0 5.4 7.5 13.5 7.5 13.5s7.5-8.1 7.5-13.5A7.5 7.5 0 0012 1.5z" fill="#EA4335" />
          <path d="M4.9 6.6L12 9l-5.4 6.3C5.3 13.3 4.5 11 4.5 9c0-.9.1-1.7.4-2.4z" fill="#FBBC04" opacity="0.95" />
          <circle cx="12" cy="9" r="2.8" fill="#fff" />
        </>
      );
    case 'google':
      return (
        <>
          <circle cx="12" cy="12" r="11" fill="#fff" stroke="#e5e7eb" />
          <path d="M18.6 12.2c0-.5 0-.9-.1-1.3H12v2.5h3.7a3.2 3.2 0 01-1.4 2.1v1.7h2.3c1.3-1.2 2-3 2-5z" fill="#4285F4" />
          <path d="M12 19c1.9 0 3.4-.6 4.6-1.7l-2.3-1.7c-.6.4-1.4.7-2.3.7-1.8 0-3.3-1.2-3.8-2.8H5.8v1.8A7 7 0 0012 19z" fill="#34A853" />
          <path d="M8.2 13.5a4.2 4.2 0 010-2.9V8.8H5.8a7 7 0 000 6.4z" fill="#FBBC04" />
          <path d="M12 7.8c1 0 1.9.4 2.6 1l2-2A7 7 0 005.8 8.8l2.4 1.8C8.7 9 10.2 7.8 12 7.8z" fill="#EA4335" />
        </>
      );
    case 'marketplace':
      return (
        <>
          <rect x="1" y="1" width="22" height="22" rx="6" fill="#F59E0B" />
          <path d="M6.5 9h11l-.9 9.2a1 1 0 01-1 .8H8.4a1 1 0 01-1-.8z" fill="#fff" />
          <path d="M9.3 9.5V8a2.7 2.7 0 015.4 0v1.5" fill="none" stroke="#fff" strokeWidth="1.7" />
        </>
      );
    case 'sitio':
      return (
        <>
          <circle cx="12" cy="12" r="11" fill="#0EA5E9" />
          <g fill="none" stroke="#fff" strokeWidth="1.5">
            <circle cx="12" cy="12" r="7" />
            <ellipse cx="12" cy="12" rx="3" ry="7" />
            <path d="M5 12h14M6.2 8.4h11.6M6.2 15.6h11.6" />
          </g>
        </>
      );
    case 'correo':
      return (
        <>
          <rect x="1" y="4" width="22" height="16" rx="4" fill="#64748B" />
          <path d="M4.5 8l7.5 5.2L19.5 8" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
        </>
      );
    case 'telefono':
      return (
        <>
          <circle cx="12" cy="12" r="11" fill="#10B981" />
          <path
            d="M8.4 6.2c.3 0 .6.1.7.5l.9 2.2c.1.3 0 .5-.1.7l-.7.8c.6 1.3 1.6 2.4 3 3.1l.8-.8c.2-.2.5-.3.8-.1l2.1.9c.3.1.5.4.4.8-.2 1.3-1.2 2.2-2.4 2.2-3.9-.3-7-3.4-7.3-7.3 0-1.2.9-2.2 2.2-2.4z"
            fill="#fff"
          />
        </>
      );
    case 'direccion':
      return (
        <>
          <circle cx="12" cy="12" r="11" fill="#B45309" />
          <path d="M12 5.5a4.6 4.6 0 00-4.6 4.6c0 3.4 4.6 8.4 4.6 8.4s4.6-5 4.6-8.4A4.6 4.6 0 0012 5.5z" fill="#fff" />
          <circle cx="12" cy="10.1" r="1.8" fill="#B45309" />
        </>
      );
    case 'horario':
      return (
        <>
          <circle cx="12" cy="12" r="11" fill="#7C3AED" />
          <circle cx="12" cy="12" r="6.6" fill="none" stroke="#fff" strokeWidth="1.8" />
          <path d="M12 8.2V12l2.6 1.8" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    default:
      return (
        <>
          <circle cx="12" cy="12" r="11" fill="#94A3B8" />
          <g fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round">
            <path d="M10.6 13.4a3 3 0 004.2 0l2.2-2.2a3 3 0 00-4.2-4.2l-.7.7" />
            <path d="M13.4 10.6a3 3 0 00-4.2 0L7 12.8a3 3 0 004.2 4.2l.7-.7" />
          </g>
        </>
      );
  }
}
