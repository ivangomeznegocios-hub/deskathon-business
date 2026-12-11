/**
 * RETRATO PIXEL · busto de frente de cada hormiguita (SVG nítido a cualquier tamaño).
 * Se distingue por accesorio y color incluso a 28 px. Lo usan el dock, la ficha y el chat (carril A2).
 */
import { memo, useMemo } from 'react';
import { ELENCO, TEXTO_ESTADO_HORMIGA, type ClaveHormiga, type EstadoHormiga } from '../../../shared/contrato';
import { ACENTO } from './paleta';
import { aRutas, mezclar } from './pixeles';
import { componerBusto } from './sprites';

export interface PropsRetrato {
  clave: ClaveHormiga;
  /** Lado en px (se dibuja con pixeles nítidos). Por defecto 40. */
  tamano?: number;
  /** Para animar según el estado del dock. */
  estado?: EstadoHormiga | null;
  className?: string;
  /** Fondo redondeado en el tono de la hormiguita (por defecto sí). */
  fondo?: boolean;
  /** Texto para lectores de pantalla. Por defecto, el nombre y su estado. Pasa '' si ya hay texto al lado. */
  etiqueta?: string;
}

const cacheRutas = new Map<string, { color: string; d: string }[]>();

function rutasBusto(clave: ClaveHormiga, feliz: boolean, antenasArriba: boolean) {
  const llave = `${clave}|${feliz}|${antenasArriba}`;
  let r = cacheRutas.get(llave);
  if (!r) {
    r = aRutas(componerBusto(clave, { feliz, antenasArriba }));
    cacheRutas.set(llave, r);
  }
  return r;
}

/** Fondo: cuadro de esquinas pixeladas en el tono claro de su color. */
function rutaFondo(): string {
  // 16×16 con esquinas recortadas de 2 pixeles.
  return 'M2 0h12v1h1v1h1v12h-1v1h-1v1h-12v-1h-1v-1h-1v-12h1v-1h1z';
}

export const RetratoHormiga = memo(function RetratoHormiga({ clave, tamano = 40, estado = null, className, fondo = true, etiqueta }: PropsRetrato) {
  const tono = ACENTO[clave];
  const normal = rutasBusto(clave, false, false);
  // Segundo cuadro del bucle: antenas arriba (trabajando / te necesita) u ojitos felices (listo / terminó).
  const alterno = useMemo(() => {
    if (estado === 'trabajando' || estado === 'te_necesita') return rutasBusto(clave, false, true);
    if (estado === 'listo_para_ver' || estado === 'termino') return rutasBusto(clave, true, false);
    return null;
  }, [clave, estado]);

  const texto = etiqueta ?? `${ELENCO[clave].nombre}${estado ? `: ${TEXTO_ESTADO_HORMIGA[estado]}` : ''}`;
  const clases = ['hg-retrato', estado ? `hg-retrato--${estado}` : '', className ?? ''].filter(Boolean).join(' ');

  return (
    <svg
      className={clases}
      width={tamano}
      height={tamano}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      role={texto ? 'img' : undefined}
      aria-label={texto || undefined}
      aria-hidden={texto ? undefined : true}
      focusable="false"
    >
      {fondo && <path d={rutaFondo()} fill={mezclar(tono.base, '#FFFFFF', 0.78)} />}
      {fondo && <path d="M2 15h12v1h-12z" fill={mezclar(tono.base, '#FFFFFF', 0.45)} />}
      <g className={alterno ? 'hg-retrato__a' : undefined}>
        {normal.map((r) => (
          <path key={r.color} d={r.d} fill={r.color} />
        ))}
      </g>
      {alterno && (
        <g className="hg-retrato__b">
          {alterno.map((r) => (
            <path key={r.color} d={r.d} fill={r.color} />
          ))}
        </g>
      )}
    </svg>
  );
});
