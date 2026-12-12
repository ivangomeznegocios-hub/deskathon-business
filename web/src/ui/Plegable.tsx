/**
 * Texto largo, plegado (vuelta del dueño: "mucho texto"). Se ve lo primero y lo demás queda detrás de
 * "Ver todo"; nada se pierde.
 */
import { useState, type ReactNode } from 'react';

/** Recorta en el último espacio antes del límite (sin partir palabras). null si cabe completo. */
export function recortarTexto(texto: string, limite: number): string | null {
  const limpio = texto.trim();
  if (limpio.length <= limite + 40) return null;
  const corte = limpio.lastIndexOf(' ', limite);
  return `${limpio.slice(0, corte > limite * 0.6 ? corte : limite).replace(/[\s,;:.–-]+$/, '')}…`;
}

interface PropsTexto {
  texto: string;
  limite?: number;
  className?: string;
  /** Cómo se dibuja el texto (p. ej. con enlaces tocables). */
  dibujar?: (texto: string) => ReactNode;
}

export function TextoPlegado({ texto, limite = 220, className, dibujar }: PropsTexto) {
  const [todo, setTodo] = useState(false);
  const corto = recortarTexto(texto, limite);
  const visible = !corto || todo ? texto : corto;
  return (
    <div className={['plegado', className ?? ''].filter(Boolean).join(' ')}>
      {dibujar ? dibujar(visible) : <p className="plegado__texto">{visible}</p>}
      {corto && (
        <button type="button" className="plegado__mas" aria-expanded={todo} onClick={() => setTodo((t) => !t)}>
          {todo ? 'Ver menos' : 'Ver todo'}
        </button>
      )}
    </div>
  );
}

interface PropsDesplegable {
  titulo: ReactNode;
  children: ReactNode;
  className?: string;
  inicial?: boolean;
}

/** Sección plegada con su título tocable ("Ver el detalle", "Ver lo que hemos platicado"). */
export function Desplegable({ titulo, children, className, inicial = false }: PropsDesplegable) {
  const [abierto, setAbierto] = useState(inicial);
  return (
    <div className={['desplegable', abierto ? 'desplegable--abierto' : '', className ?? ''].filter(Boolean).join(' ')}>
      <button type="button" className="desplegable__boton" aria-expanded={abierto} onClick={() => setAbierto((a) => !a)}>
        <span className="desplegable__flecha" aria-hidden="true" />
        {titulo}
      </button>
      {abierto && <div className="desplegable__contenido">{children}</div>}
    </div>
  );
}
