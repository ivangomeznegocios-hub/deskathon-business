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
import { rutaVigente } from '../datos';

/**
 * En el panel de Deska la página incrustada se dibuja encima de TODO en el lugar del contenedor: la ficha no la
 * recorta y, al desplazarla, tapaba el encabezado y el dock. Ahí solo se pone mientras su recuadro cabe completo
 * en la zona visible de la ficha; al salirse se suelta (queda un aviso en su lugar) y al volver se pone otra vez.
 * En desarrollo, `?encima` hace lo mismo en el navegador, para probarlo sin compilar el panel.
 */
const SE_DIBUJA_ENCIMA =
  plataforma.nombre === 'deska' || (import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('encima'));

/** Tiempo que la página debe quedar completa a la vista antes de ponerla (al pasar de largo no se pone y se quita). */
const ESPERA_PONER_MS = 250;

interface Franja {
  top: number;
  bottom: number;
}

/** ¿El recuadro cabe completo en la zona visible? (1 px de holgura por redondeos). */
export function cabeCompleto(caja: Franja & { height: number }, zona: Franja): boolean {
  return caja.height > 0 && caja.top >= zona.top - 1 && caja.bottom <= zona.bottom + 1;
}

/** Zona visible de la ficha: lo que se ve de su cuerpo desplazable, recortado a la ventana. */
function zonaVisible(zona: HTMLElement | null): Franja & { height: number } {
  const alto = window.innerHeight || document.documentElement.clientHeight;
  const z = zona?.getBoundingClientRect();
  const top = Math.max(0, z?.top ?? 0);
  const bottom = Math.min(alto, z?.bottom ?? alto);
  return { top, bottom, height: Math.max(0, bottom - top) };
}

export function BloqueSitio({ b, publicadoUrl }: { b: B<'sitio'>; publicadoUrl?: string | null }) {
  const lienzo = useRef<HTMLDivElement>(null);
  const [sinVista, setSinVista] = useState(false);
  // Fuera de Deska la página siempre va puesta: su marco normal lo recorta la ficha.
  const [aLaVista, setALaVista] = useState(!SE_DIBUJA_ENCIMA);
  const [altoZona, setAltoZona] = useState<number | null>(null);
  const ruta = rutaVigente(b.url, publicadoUrl);
  const url = urlPropia(ruta);
  const alto = Math.max(320, Math.min(b.alto ?? 560, 900));
  // En Deska, nunca más alta que la zona visible de la ficha (si no, nunca cabría completa).
  const altoLienzo = SE_DIBUJA_ENCIMA && altoZona ? `${Math.max(240, Math.min(alto, altoZona - 24))}px` : `min(${alto}px, 68vh)`;

  // Deska: ¿cabe completa a la vista? Se revisa al desplazar, al cambiar de tamaño y cada rato (algo de arriba
  // puede crecer, como un plegable que se abre, sin que nada se desplace).
  useEffect(() => {
    if (!SE_DIBUJA_ENCIMA) return;
    const caja = lienzo.current;
    if (!caja) return;
    const zona = caja.closest<HTMLElement>('.panel__cuerpo');
    let cuadro = 0;
    let poner: ReturnType<typeof setTimeout> | null = null;
    const revisar = () => {
      cuadro = 0;
      const z = zonaVisible(zona);
      setAltoZona(Math.round(z.height));
      if (!cabeCompleto(caja.getBoundingClientRect(), z)) {
        // Se quita de inmediato: un instante de más ya tapa el dock.
        if (poner) clearTimeout(poner);
        poner = null;
        setALaVista(false);
      } else if (!poner) {
        poner = setTimeout(() => {
          poner = null;
          if (cabeCompleto(caja.getBoundingClientRect(), zonaVisible(zona))) setALaVista(true);
        }, ESPERA_PONER_MS);
      }
    };
    const pedir = () => {
      if (!cuadro) cuadro = requestAnimationFrame(revisar);
    };
    revisar();
    // En captura: se entera de cualquier desplazamiento (el cuerpo de la ficha, el cajón del celular o la ventana).
    window.addEventListener('scroll', pedir, { capture: true, passive: true });
    window.addEventListener('resize', pedir);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(pedir);
    ro?.observe(caja);
    if (zona) ro?.observe(zona);
    const reloj = setInterval(pedir, 400);
    return () => {
      window.removeEventListener('scroll', pedir, { capture: true });
      window.removeEventListener('resize', pedir);
      ro?.disconnect();
      clearInterval(reloj);
      if (cuadro) cancelAnimationFrame(cuadro);
      if (poner) clearTimeout(poner);
    };
  }, []);

  useEffect(() => {
    const caja = lienzo.current;
    if (!caja || !url) {
      setSinVista(true);
      return;
    }
    // En Deska, mientras no cabe completa a la vista no se pone (se dibujaría encima del encabezado o del dock).
    if (!aLaVista) return;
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
  }, [url, aLaVista]);

  const abrir = () => plataforma.abrirEnlace(url);
  const direccion = /^https?:\/\//i.test(ruta) ? urlCorta(ruta, 40) : urlCorta(direccionCompleta(ruta), 40);
  const enPausa = SE_DIBUJA_ENCIMA && !aLaVista && !sinVista;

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
        <div className="navegador__zona">
          <div className="navegador__lienzo" ref={lienzo} hidden={sinVista} style={{ height: altoLienzo }} />
          {/* Al lado del lienzo, no dentro (ahí la plataforma pone y quita la página): solo mientras no está puesta. */}
          {enPausa && (
            <div className="navegador__pausa">
              <p>Tu página aparece aquí cuando la tienes completa a la vista.</p>
              <button type="button" className="boton boton--chico boton--suave" onClick={() => lienzo.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })}>
                Mostrarla aquí
              </button>
            </div>
          )}
        </div>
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
