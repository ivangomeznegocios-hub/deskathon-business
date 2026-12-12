/**
 * Íconos de la capa moderna (tarjetas, chat, fichas). SVG en línea: nada remoto.
 * Todos heredan el color del texto (`currentColor`) y se ocultan a lectores de pantalla:
 * el botón que los lleva siempre tiene su texto o `aria-label`.
 */
import type { ReactNode, SVGProps } from 'react';

type Props = Omit<SVGProps<SVGSVGElement>, 'children'> & { tamano?: number };

function Icono({ tamano = 20, children, ...resto }: Props & { children: ReactNode }) {
  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...resto}
    >
      {children}
    </svg>
  );
}

export const IconoPalomita = (p: Props) => (
  <Icono {...p}>
    <path d="M4.5 12.5l4.8 4.8L19.5 7" />
  </Icono>
);

export const IconoCerrar = (p: Props) => (
  <Icono {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icono>
);

export const IconoAtras = (p: Props) => (
  <Icono {...p}>
    <path d="M15 5l-7 7 7 7" />
  </Icono>
);

export const IconoSiguiente = (p: Props) => (
  <Icono {...p}>
    <path d="M9 5l7 7-7 7" />
  </Icono>
);

export const IconoAbajo = (p: Props) => (
  <Icono {...p}>
    <path d="M12 4v15M6 13l6 6 6-6" />
  </Icono>
);

export const IconoClip = (p: Props) => (
  <Icono {...p}>
    <path d="M20 11.5l-7.6 7.6a5 5 0 01-7.1-7.1l8.1-8.1a3.4 3.4 0 014.8 4.8l-8.1 8.1a1.7 1.7 0 01-2.4-2.4l7.4-7.4" />
  </Icono>
);

export const IconoEnviar = (p: Props) => (
  <Icono {...p}>
    <path d="M4 12l16-8-6 16-2.5-6.5z" />
    <path d="M11.5 13.5L20 4" />
  </Icono>
);

export const IconoCopiar = (p: Props) => (
  <Icono {...p}>
    <rect x="9" y="9" width="11" height="11" rx="2.5" />
    <path d="M15 9V6.5A2.5 2.5 0 0012.5 4h-6A2.5 2.5 0 004 6.5v6A2.5 2.5 0 006.5 15H9" />
  </Icono>
);

export const IconoDescargar = (p: Props) => (
  <Icono {...p}>
    <path d="M12 4v11M7 10.5l5 5 5-5" />
    <path d="M4.5 17.5v1A1.5 1.5 0 006 20h12a1.5 1.5 0 001.5-1.5v-1" />
  </Icono>
);

export const IconoExterno = (p: Props) => (
  <Icono {...p}>
    <path d="M14 4h6v6M20 4l-9 9" />
    <path d="M18 14v4.5A1.5 1.5 0 0116.5 20h-11A1.5 1.5 0 014 18.5v-11A1.5 1.5 0 015.5 6H10" />
  </Icono>
);

export const IconoPausa = (p: Props) => (
  <Icono {...p}>
    <path d="M9 6v12M15 6v12" />
  </Icono>
);

export const IconoPlay = (p: Props) => (
  <Icono {...p}>
    <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
  </Icono>
);

export const IconoRehacer = (p: Props) => (
  <Icono {...p}>
    <path d="M19.5 12a7.5 7.5 0 11-2.4-5.5" />
    <path d="M19.5 4.5v4h-4" />
  </Icono>
);

export const IconoLupa = (p: Props) => (
  <Icono {...p}>
    <circle cx="10.5" cy="10.5" r="6" />
    <path d="M15 15l5 5" />
  </Icono>
);

export const IconoEngrane = (p: Props) => (
  <Icono {...p}>
    <circle cx="12" cy="12" r="3.2" />
    <path d="M12 2.8v2.6M12 18.6v2.6M21.2 12h-2.6M5.4 12H2.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8M18.5 18.5l-1.8-1.8M7.3 7.3L5.5 5.5" />
  </Icono>
);

export const IconoEscudo = (p: Props) => (
  <Icono {...p}>
    <path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z" />
    <path d="M9.5 9.5l5 5M14.5 9.5l-5 5" />
  </Icono>
);

export const IconoFoco = (p: Props) => (
  <Icono {...p}>
    <path d="M9 18h6M10 21h4" />
    <path d="M12 3a6 6 0 00-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0012 3z" />
  </Icono>
);

export const IconoCalendario = (p: Props) => (
  <Icono {...p}>
    <rect x="4" y="5" width="16" height="15" rx="2.5" />
    <path d="M4 10h16M8.5 3v4M15.5 3v4" />
  </Icono>
);

export const IconoCaja = (p: Props) => (
  <Icono {...p}>
    <path d="M4 8l8-4 8 4v8l-8 4-8-4z" />
    <path d="M4 8l8 4 8-4M12 12v8" />
  </Icono>
);

export const IconoFoto = (p: Props) => (
  <Icono {...p}>
    <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
    <circle cx="9" cy="10" r="1.8" />
    <path d="M20.5 16l-5-5-8 8" />
  </Icono>
);

export const IconoArchivo = (p: Props) => (
  <Icono {...p}>
    <path d="M14 3.5H7.5A2 2 0 005.5 5.5v13a2 2 0 002 2h9a2 2 0 002-2V8z" />
    <path d="M14 3.5V8h4.5" />
  </Icono>
);

export const IconoEnlace = (p: Props) => (
  <Icono {...p}>
    <path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1" />
    <path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" />
  </Icono>
);

export const IconoEstrella = ({ tamano = 20, ...resto }: Props) => (
  <svg width={tamano} height={tamano} viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...resto}>
    <path
      d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"
      fill="currentColor"
    />
  </svg>
);

export const IconoAsesor = (p: Props) => (
  <Icono {...p}>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" />
  </Icono>
);

export const IconoMicrofono = (p: Props) => (
  <Icono {...p}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3M9 21h6" />
  </Icono>
);

export const IconoAlto = ({ tamano = 20, ...resto }: Props) => (
  <svg width={tamano} height={tamano} viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...resto}>
    <rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor" />
  </svg>
);

export const IconoCandado = (p: Props) => (
  <Icono {...p}>
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
    <path d="M8 10.5V8a4 4 0 018 0v2.5" />
  </Icono>
);

export const IconoTarea = (p: Props) => (
  <Icono {...p}>
    <rect x="4" y="4" width="16" height="16" rx="3.5" />
    <path d="M8.5 12.5l2.4 2.4 4.8-5.4" />
  </Icono>
);
