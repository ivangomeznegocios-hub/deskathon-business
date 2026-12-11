/**
 * Vista previa interactiva de la página (landing o liga única) con `plataforma.incrustar`.
 * Si aquí no se puede incrustar, queda un botón "Abrir vista previa" (nunca un <iframe> propio).
 * En el panel de Deska la página se dibuja ENCIMA del contenedor: no le ponemos nada encima y se
 * quita al cerrar la ficha (el efecto devuelve la función para quitarla).
 */
import { useEffect, useRef, useState } from 'react';
import { urlPropia } from '../../estado';
import { plataforma } from '../../plataforma';
import { urlCorta } from '../../ui/formato';
import { IconoExterno } from '../../ui/iconos';
import { TituloBloque, type B } from './basicos';
import { direccionCompleta } from '../descargas';

export function BloqueSitio({ b }: { b: B<'sitio'> }) {
  const lienzo = useRef<HTMLDivElement>(null);
  const [sinVista, setSinVista] = useState(false);
  const url = urlPropia(b.url);
  const alto = Math.max(320, Math.min(b.alto ?? 560, 900));

  useEffect(() => {
    const caja = lienzo.current;
    if (!caja || !url) {
      setSinVista(true);
      return;
    }
    setSinVista(false);
    let quitar: (() => void) | null = null;
    try {
      quitar = plataforma.incrustar(caja, url);
    } catch {
      quitar = null;
    }
    if (!quitar) setSinVista(true);
    return () => {
      quitar?.();
      caja.replaceChildren();
    };
  }, [url]);

  const abrir = () => plataforma.abrirEnlace(url);
  const direccion = /^https?:\/\//i.test(b.url) ? urlCorta(b.url, 40) : urlCorta(direccionCompleta(b.url), 40);

  return (
    <section className="bloque bloque-sitio">
      <TituloBloque texto={b.titulo} />
      <div className="navegador">
        <div className="navegador__barra" aria-hidden="true">
          <span className="navegador__puntos">
            <span />
            <span />
            <span />
          </span>
          <span className="navegador__direccion">{direccion}</span>
        </div>
        <div className="navegador__lienzo" ref={lienzo} hidden={sinVista} style={{ height: `min(${alto}px, 68vh)` }} />
        {sinVista && (
          <div className="navegador__sin-vista">
            <p>Aquí no se puede mostrar la página dentro de la ficha, pero puedes verla completa.</p>
            <button type="button" className="boton boton--principal" onClick={abrir}>
              Abrir vista previa
              <IconoExterno tamano={18} />
            </button>
          </div>
        )}
      </div>
      {!sinVista && (
        <div className="bloque__acciones">
          <button type="button" className="boton boton--chico boton--fantasma" onClick={abrir}>
            Verla en grande
            <IconoExterno tamano={16} />
          </button>
        </div>
      )}
    </section>
  );
}
