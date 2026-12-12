/**
 * A4 · Imagen que se ve en grande al tocarla. Las imágenes que abren las fichas (1080 de ancho, con letras) en el
 * panel se ven al 30–60 %; tocándolas se abren sobre todo, al ancho de la pantalla (en computadora, hasta su
 * tamaño real). Es una capa de la misma página: sin ventanas nuevas, también vale en el panel de Deska.
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { IconoCerrar, IconoLupa } from '../../ui/iconos';
import { Imagen } from '../../ui/Imagen';

export function ImagenAmpliable({ src, alt }: { src: string; alt: string }) {
  const [abierta, setAbierta] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button type="button" ref={boton} className="ampliable" onClick={() => setAbierta(true)} aria-label={`Ver en grande: ${alt}`}>
        <Imagen src={src} alt={alt} />
        <span className="ampliable__lupa" aria-hidden="true">
          <IconoLupa tamano={18} />
        </span>
      </button>
      {abierta && (
        <EnGrande
          src={src}
          alt={alt}
          alCerrar={() => {
            setAbierta(false);
            boton.current?.focus();
          }}
        />
      )}
    </>
  );
}

function EnGrande({ src, alt, alCerrar }: { src: string; alt: string; alCerrar: () => void }) {
  const cerrar = useRef<HTMLButtonElement>(null);
  const alCerrarRef = useRef(alCerrar);
  alCerrarRef.current = alCerrar;

  useEffect(() => {
    cerrar.current?.focus();
    // Escape cierra la imagen (y no el panel de atrás); Tab no se sale de la capa.
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        alCerrarRef.current();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        cerrar.current?.focus();
      }
    };
    document.addEventListener('keydown', tecla, true);
    return () => document.removeEventListener('keydown', tecla, true);
  }, []);

  return createPortal(
    <div className="en-grande" role="dialog" aria-modal="true" aria-label={alt} onClick={() => alCerrarRef.current()}>
      <div className="en-grande__caja" onClick={(e) => e.stopPropagation()}>
        <Imagen src={src} alt={alt} perezosa={false} />
      </div>
      <button type="button" ref={cerrar} className="en-grande__cerrar" onClick={() => alCerrarRef.current()}>
        <IconoCerrar tamano={18} />
        Cerrar
      </button>
    </div>,
    document.body,
  );
}
