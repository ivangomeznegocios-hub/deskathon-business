/**
 * Un búfer de pixeles dibujado en un <canvas> chico y ampliado sin suavizado.
 * Útil para la galería y para piezas sueltas (no para el mundo: ese tiene su propio lienzo).
 */
import { useEffect, useRef } from 'react';
import type { Pixeles } from './pixeles';
import { aLienzo } from './pixeles';

export function LienzoPixeles({ pixeles, escala = 3, className, titulo }: { pixeles: Pixeles; escala?: number; className?: string; titulo?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = pixeles.ancho;
    c.height = pixeles.alto;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(aLienzo(pixeles), 0, 0);
  }, [pixeles]);
  return (
    <canvas
      ref={ref}
      className={className}
      title={titulo}
      aria-hidden="true"
      style={{ width: pixeles.ancho * escala, height: pixeles.alto * escala, imageRendering: 'pixelated' }}
    />
  );
}
