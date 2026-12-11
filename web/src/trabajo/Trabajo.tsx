/**
 * Qué se ve en el espacio de trabajo (columna del 45 % o cajón del celular):
 * resumen › ficha de cámara › espacio de una hormiguita › plática con la Gerenta.
 */
import { useEffect, useRef } from 'react';
import { esRama, type ClaveHormiga } from '../../../shared/contrato';
import { useEstado, type Vista } from '../estado';
import { Resumen } from '../resumen/Resumen';
import { EspacioGerenta, EspacioHormiga } from './Espacios';
import { Ficha } from './Ficha';

export interface Objetivo {
  hormiga: ClaveHormiga | null;
  camaraId: string | null;
  resumen: boolean;
}

export const objetivoDe = (v: Vista): Objetivo => ({ hormiga: v.hormiga, camaraId: v.camaraId, resumen: v.resumenAbierto });

export function Trabajo({ amplio, objetivo }: { amplio: boolean; objetivo: Objetivo }) {
  const estado = useEstado();
  const caja = useRef<HTMLDivElement>(null);
  const camara = objetivo.camaraId ? (estado?.camaras.find((c) => c.id === objetivo.camaraId) ?? null) : null;
  const clave = objetivo.resumen ? 'resumen' : camara ? `camara:${camara.id}` : `hormiga:${objetivo.hormiga ?? 'gerenta'}`;
  const previa = useRef(clave);

  // El dueño eligió otra cosa: el foco va al encabezado nuevo (teclado y lectores de pantalla),
  // salvo que esté escribiendo o recorriendo el dock con el teclado.
  useEffect(() => {
    if (previa.current === clave) return;
    previa.current = clave;
    const activo = document.activeElement as HTMLElement | null;
    if (activo && (activo.tagName === 'TEXTAREA' || activo.tagName === 'INPUT')) return;
    if (activo?.closest('.dock')) return;
    caja.current?.querySelector<HTMLElement>('.panel__cabeza')?.focus({ preventScroll: true });
  }, [clave]);

  if (!estado) return null;

  let contenido;
  if (objetivo.resumen) contenido = <Resumen amplio={amplio} />;
  else if (camara) contenido = <Ficha camara={camara} amplio={amplio} />;
  else if (objetivo.hormiga && esRama(objetivo.hormiga)) contenido = <EspacioHormiga clave={objetivo.hormiga} amplio={amplio} />;
  else contenido = <EspacioGerenta amplio={amplio} />;

  return (
    <div className="trabajo" ref={caja} data-vista={clave}>
      {contenido}
    </div>
  );
}
