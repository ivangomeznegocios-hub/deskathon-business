/**
 * Qué se ve en el espacio de trabajo (columna del 45 % o cajón del celular):
 * resumen › ficha de cámara › espacio de una hormiguita › plática con la Gerenta.
 */
import { useEffect, useRef } from 'react';
import { esRama, type ClaveHormiga } from '../../../shared/contrato';
import { useEstado, type Vista } from '../estado';
import { Resumen } from '../resumen/Resumen';
import { Resguardo } from '../ui/Resguardo';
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
  let que;
  if (objetivo.resumen) [contenido, que] = [<Resumen amplio={amplio} />, 'tu resumen'];
  else if (camara) [contenido, que] = [<Ficha key={camara.id} camara={camara} amplio={amplio} />, 'esta ficha'];
  else if (objetivo.hormiga && esRama(objetivo.hormiga)) [contenido, que] = [<EspacioHormiga key={objetivo.hormiga} clave={objetivo.hormiga} amplio={amplio} />, 'este espacio'];
  else [contenido, que] = [<EspacioGerenta amplio={amplio} />, 'la plática'];

  // Si algo de este espacio falla al dibujarse, solo aquí sale el aviso (el hormiguero y el dock siguen).
  return (
    <div className="trabajo" ref={caja} data-vista={clave}>
      <Resguardo llave={clave} que={que}>
        {contenido}
      </Resguardo>
    </div>
  );
}
