/**
 * Semáforo y estados de cámara: SIEMPRE color + forma + ícono + texto (documento visual §4B y §6).
 *   verde    → círculo verde con ✓        "Bien"
 *   amarillo → triángulo ámbar con !      "Mejorable"
 *   rojo     → octágono coral con ✕       "Falta"
 *   gris     → círculo punteado con …     "Falta tu captura"
 */
import type { CSSProperties } from 'react';
import {
  ELENCO,
  TEXTO_ESTADO_CAMARA,
  TEXTO_SEMAFORO,
  type Camara,
  type EstadoCamara,
  type Semaforo,
} from '../../../shared/contrato';

export const COLOR_SEMAFORO: Record<Semaforo, string> = {
  verde: '#16A34A',
  amarillo: '#D97706',
  rojo: '#DC2626',
  gris: '#94A3B8',
};

/** Solo la forma (sin texto). Si va sola, lleva su nombre para lectores de pantalla. */
export function FormaSemaforo({ semaforo, tamano = 18, conNombre = false }: { semaforo: Semaforo; tamano?: number; conNombre?: boolean }) {
  const color = COLOR_SEMAFORO[semaforo];
  const accesible = conNombre ? { role: 'img' as const, 'aria-label': TEXTO_SEMAFORO[semaforo] } : { 'aria-hidden': true as const };
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 20 20" focusable="false" className="forma-semaforo" {...accesible}>
      {semaforo === 'verde' && (
        <>
          <circle cx="10" cy="10" r="9" fill={color} />
          <path d="M5.6 10.4l3 3 5.8-6.2" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {semaforo === 'amarillo' && (
        <>
          <path d="M10 1.6l8.9 15.6a1 1 0 01-.9 1.5H2a1 1 0 01-.9-1.5z" fill={color} />
          <path d="M10 7v5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="10" cy="15.2" r="1.25" fill="#fff" />
        </>
      )}
      {semaforo === 'rojo' && (
        <>
          <path d="M6.3 1h7.4L19 6.3v7.4L13.7 19H6.3L1 13.7V6.3z" fill={color} />
          <path d="M7 7l6 6M13 7l-6 6" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
      {semaforo === 'gris' && (
        <>
          <circle cx="10" cy="10" r="8.4" fill="#F1F5F9" stroke={color} strokeWidth="1.8" strokeDasharray="2.6 2.2" />
          <circle cx="6.4" cy="10" r="1.3" fill="#64748B" />
          <circle cx="10" cy="10" r="1.3" fill="#64748B" />
          <circle cx="13.6" cy="10" r="1.3" fill="#64748B" />
        </>
      )}
    </svg>
  );
}

/** `antes`: la cámara ya quedó resuelta; el semáforo se muestra como lo que había ("Antes: Falta"). */
export function InsigniaSemaforo({ semaforo, chica = false, antes = false }: { semaforo: Semaforo; chica?: boolean; antes?: boolean }) {
  return (
    <span className={`insignia insignia--${semaforo}${chica ? ' insignia--chica' : ''}${antes ? ' insignia--antes' : ''}`}>
      <FormaSemaforo semaforo={semaforo} tamano={chica ? 14 : 16} />
      {antes ? `Antes: ${TEXTO_SEMAFORO[semaforo]}` : TEXTO_SEMAFORO[semaforo]}
    </span>
  );
}

/** Ícono del estado de una cámara (§4B). */
export function FormaEstadoCamara({ camara, tamano = 18 }: { camara: Pick<Camara, 'estado' | 'semaforo' | 'hormiga'>; tamano?: number }) {
  const { estado } = camara;
  if (estado === 'semaforo' && camara.semaforo) return <FormaSemaforo semaforo={camara.semaforo} tamano={tamano} />;
  const color = ELENCO[camara.hormiga].color;
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 20 20" aria-hidden="true" focusable="false" className={`forma-estado forma-estado--${estado}`}>
      {(estado === 'por_revisar' || estado === 'semaforo') && (
        <>
          <circle cx="10" cy="10" r="8.4" fill="none" stroke="#A8A29E" strokeWidth="1.8" strokeDasharray="2.6 2.2" />
          <circle cx="6.4" cy="10" r="1.2" fill="#78716C" />
          <circle cx="10" cy="10" r="1.2" fill="#78716C" />
          <circle cx="13.6" cy="10" r="1.2" fill="#78716C" />
        </>
      )}
      {estado === 'revisando' && (
        <>
          <circle cx="10" cy="10" r="9" fill="#DBEAFE" />
          <circle cx="9" cy="9" r="3.6" fill="none" stroke="#2563EB" strokeWidth="1.9" />
          <path d="M11.8 11.8l3.4 3.4" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {estado === 'construyendo' && (
        <g className="engrane-gira">
          <circle cx="10" cy="10" r="4.2" fill="none" stroke={color} strokeWidth="2.4" />
          <path
            d="M10 1.8v2.4M10 15.8v2.4M18.2 10h-2.4M4.2 10H1.8M15.8 4.2l-1.7 1.7M5.9 14.1l-1.7 1.7M15.8 15.8l-1.7-1.7M5.9 5.9L4.2 4.2"
            stroke={color}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
      )}
      {estado === 'esperando_visto_bueno' && (
        <>
          <circle cx="10" cy="10" r="9" fill="#FEF3C7" />
          <path d="M10 3.6l1.6 4.8 4.8 1.6-4.8 1.6-1.6 4.8-1.6-4.8L3.6 10l4.8-1.6z" fill="#D97706" />
        </>
      )}
      {estado === 'listo' && (
        <>
          <circle cx="10" cy="10" r="9" fill="#16A34A" />
          <path d="M10 4.4l1.7 3.5 3.8.5-2.8 2.6.7 3.8L10 13l-3.4 1.8.7-3.8-2.8-2.6 3.8-.5z" fill="#FDE68A" />
        </>
      )}
      {estado === 'omitido' && (
        <>
          <circle cx="10" cy="10" r="9" fill="#EDE7DF" />
          <path d="M8 6.5v7M12 6.5v7" stroke="#78716C" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

const CLASE_ESTADO: Record<EstadoCamara, string> = {
  por_revisar: 'gris',
  revisando: 'azul',
  semaforo: 'gris',
  construyendo: 'obra',
  esperando_visto_bueno: 'amarillo',
  listo: 'verde',
  omitido: 'neutro',
};

/** Insignia principal de una cámara: el semáforo cuando ya está revisada; si no, su estado. */
export function InsigniaCamara({ camara, chica = false }: { camara: Pick<Camara, 'estado' | 'semaforo' | 'hormiga'>; chica?: boolean }) {
  if (camara.estado === 'semaforo' && camara.semaforo) return <InsigniaSemaforo semaforo={camara.semaforo} chica={chica} />;
  // Vuelta del dueño: lo que ya quedó se dice "Terminada", con su estrella (el contrato ya lo trae así).
  const texto = TEXTO_ESTADO_CAMARA[camara.estado];
  return (
    <span
      className={`insignia insignia--${CLASE_ESTADO[camara.estado]}${chica ? ' insignia--chica' : ''}`}
      style={camara.estado === 'construyendo' ? ({ '--color-hormiga': ELENCO[camara.hormiga].color } as CSSProperties) : undefined}
    >
      <FormaEstadoCamara camara={camara} tamano={chica ? 14 : 16} />
      {texto}
    </span>
  );
}
