/**
 * Íconos pixel de estado como SVG nítido (para el dock, la ficha, el resumen…). Mismos dibujos que
 * ve el dueño en el hormiguero: forma + color + ícono.
 */
import { memo } from 'react';
import { TEXTO_ESTADO_CAMARA, TEXTO_ESTADO_HORMIGA, TEXTO_SEMAFORO, type Camara, type ClaveHormiga, type EstadoHormiga, type Semaforo } from '../../../shared/contrato';
import { ACENTO } from './paleta';
import { aRutas } from './pixeles';
import { iconoDeCamara, iconoDeHormiga, pixelesIcono, type ClaveIcono } from './iconos';

const cache = new Map<string, { color: string; d: string }[]>();

function rutas(clave: ClaveIcono, acento?: string) {
  const llave = `${clave}|${acento ?? ''}`;
  let r = cache.get(llave);
  if (!r) {
    r = aRutas(pixelesIcono(clave, acento));
    cache.set(llave, r);
  }
  return r;
}

interface PropsBase {
  tamano?: number;
  className?: string;
  /** Texto para lectores de pantalla. '' si ya hay texto visible al lado. */
  etiqueta?: string;
}

export const IconoPixel = memo(function IconoPixel({ icono, acento, tamano = 22, className, etiqueta = '' }: PropsBase & { icono: ClaveIcono; acento?: string }) {
  return (
    <svg
      className={['hg-icono', className ?? ''].filter(Boolean).join(' ')}
      width={tamano}
      height={tamano}
      viewBox="0 0 11 11"
      shapeRendering="crispEdges"
      role={etiqueta ? 'img' : undefined}
      aria-label={etiqueta || undefined}
      aria-hidden={etiqueta ? undefined : true}
      focusable="false"
    >
      {rutas(icono, acento).map((r) => (
        <path key={r.color} d={r.d} fill={r.color} />
      ))}
    </svg>
  );
});

/** Insignia de semáforo: verde ✓ círculo · amarillo ! triángulo · rojo ✕ octágono · gris ? círculo. */
export function IconoSemaforo({ semaforo, ...resto }: PropsBase & { semaforo: Semaforo }) {
  return <IconoPixel icono={semaforo} etiqueta={resto.etiqueta ?? TEXTO_SEMAFORO[semaforo]} tamano={resto.tamano} className={resto.className} />;
}

/** Ícono del estado de una cámara (los 9 estados del documento + "te necesita"). */
export function IconoCamara({ camara, hormiga, ...resto }: PropsBase & { camara: Pick<Camara, 'estado' | 'semaforo' | 'necesita'>; hormiga?: ClaveHormiga }) {
  const icono = iconoDeCamara(camara);
  const texto = camara.estado === 'semaforo' && camara.semaforo ? TEXTO_SEMAFORO[camara.semaforo] : TEXTO_ESTADO_CAMARA[camara.estado];
  return <IconoPixel icono={icono} acento={hormiga ? ACENTO[hormiga].base : undefined} etiqueta={resto.etiqueta ?? texto} tamano={resto.tamano} className={resto.className} />;
}

/** Ícono del dock: ⚙ trabajando (en su color) · ? te necesita · ✓ listo para ver · ★ terminó todo. */
export function IconoEstadoHormiga({ estado, hormiga, ...resto }: PropsBase & { estado: EstadoHormiga; hormiga: ClaveHormiga }) {
  return <IconoPixel icono={iconoDeHormiga(estado)} acento={ACENTO[hormiga].base} etiqueta={resto.etiqueta ?? TEXTO_ESTADO_HORMIGA[estado]} tamano={resto.tamano} className={resto.className} />;
}
