/**
 * Medidas del CONTENEDOR (no de la ventana): el panel de Deska se puede redimensionar
 * y la interfaz debe cambiar de disposición según el espacio real que tiene.
 */
import { useLayoutEffect, useState, type RefObject } from 'react';

export interface Medida {
  ancho: number;
  alto: number;
}

/** Desde este ancho se usa la vista dividida 55 % / 45 %. */
export const ANCHO_DIVIDIDA = 760;

export function useMedida(ref: RefObject<HTMLElement | null>): Medida {
  const [medida, setMedida] = useState<Medida>(() => ({
    ancho: typeof window === 'undefined' ? 1024 : window.innerWidth,
    alto: typeof window === 'undefined' ? 768 : window.innerHeight,
  }));

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => {
      const ancho = el.clientWidth;
      const alto = el.clientHeight;
      setMedida((m) => (m.ancho === ancho && m.alto === alto ? m : { ancho, alto }));
    };
    medir();
    // La ventana también avisa (navegadores sin ResizeObserver o páginas que vuelven de estar ocultas).
    window.addEventListener('resize', medir);
    const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(medir);
    observador?.observe(el);
    return () => {
      window.removeEventListener('resize', medir);
      observador?.disconnect();
    };
  }, [ref]);

  return medida;
}

/**
 * ¿Hay que quitar el movimiento? Ya no: el dueño quiere las animaciones SIEMPRE (vuelta del dueño). Ni el
 * "Modo tranquilo" (ya no existe) ni la preferencia del sistema las apagan. Se queda la función para que
 * nadie que la use se rompa.
 */
export function prefiereQuieto(): boolean {
  return false;
}
