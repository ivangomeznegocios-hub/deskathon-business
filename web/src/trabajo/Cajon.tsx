/**
 * Cajón deslizable del celular (Bottom Sheet, documento visual §2B).
 * Sube al ~80 % de alto y deja asomar arriba una franja viva del hormiguero.
 * Se baja con la asa, arrastrando hacia abajo o con Escape (si no estás escribiendo).
 * El hormiguero de atrás sigue tocable: no hay velo que lo tape.
 */
import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import { prefiereQuieto } from '../ui/medida';

interface Props {
  abierto: boolean;
  alCerrar: () => void;
  children: ReactNode;
}

export function Cajon({ abierto, alCerrar, children }: Props) {
  const hoja = useRef<HTMLDivElement>(null);
  const arrastre = useRef<{ y0: number; t0: number; dy: number; id: number } | null>(null);

  // Al volver a abrir, se limpia cualquier rastro del arrastre anterior.
  useEffect(() => {
    if (abierto && hoja.current) {
      hoja.current.style.transform = '';
      hoja.current.style.transition = '';
    }
  }, [abierto]);

  // Al cerrarse, si el foco se quedó adentro (ya inerte), pasa a la hormiguita del dock que estaba
  // abierta o, si no hay, al hormiguero. Así el teclado y los lectores de pantalla no se pierden.
  const estabaAbierto = useRef(abierto);
  const ultimaDelDock = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (abierto) ultimaDelDock.current = document.querySelector<HTMLElement>('.dock [aria-current="true"]') ?? ultimaDelDock.current;
  });
  useEffect(() => {
    const cerro = estabaAbierto.current && !abierto;
    estabaAbierto.current = abierto;
    if (!cerro) return;
    const activo = document.activeElement;
    if (activo && activo !== document.body && !hoja.current?.contains(activo)) return;
    const recordada = ultimaDelDock.current?.isConnected ? ultimaDelDock.current : null;
    const destino = recordada ?? document.querySelector<HTMLElement>('.dock button');
    destino?.focus({ preventScroll: true });
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const activo = document.activeElement as HTMLElement | null;
      if (activo && (activo.tagName === 'TEXTAREA' || activo.tagName === 'INPUT')) return;
      if (!hoja.current?.contains(activo)) return;
      alCerrar();
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [abierto, alCerrar]);

  function empezar(e: PointerEvent<HTMLDivElement>) {
    if (!abierto || e.button !== 0) return;
    const objetivo = e.target as HTMLElement;
    const enAsa = objetivo.closest('.cajon__asa');
    const enCabeza = objetivo.closest('.panel__cabeza') && !objetivo.closest('button, a, input, textarea, select');
    if (!enAsa && !enCabeza) return;
    arrastre.current = { y0: e.clientY, t0: performance.now(), dy: 0, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function mover(e: PointerEvent<HTMLDivElement>) {
    const a = arrastre.current;
    if (!a || a.id !== e.pointerId || !hoja.current) return;
    a.dy = Math.max(0, e.clientY - a.y0);
    hoja.current.style.transition = 'none';
    hoja.current.style.transform = `translateY(${a.dy}px)`;
  }

  function soltar(e: PointerEvent<HTMLDivElement>) {
    const a = arrastre.current;
    arrastre.current = null;
    if (!a || a.id !== e.pointerId || !hoja.current) return;
    const velocidad = a.dy / Math.max(1, performance.now() - a.t0);
    const el = hoja.current;
    el.style.transition = prefiereQuieto() ? 'none' : '';
    if (a.dy > 110 || (a.dy > 36 && velocidad > 0.55)) {
      el.style.transform = 'translateY(105%)';
      alCerrar();
    } else {
      el.style.transform = '';
    }
  }

  return (
    <div className={`cajon ${abierto ? 'cajon--abierto' : ''}`} inert={!abierto} aria-hidden={!abierto}>
      <div
        className="cajon__hoja"
        ref={hoja}
        role="region"
        aria-label="Espacio de trabajo"
        onPointerDown={empezar}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
      >
        <div className="cajon__asa">
          <button type="button" className="cajon__asa-boton" onClick={alCerrar} aria-label="Bajar el cajón y ver el hormiguero">
            <span aria-hidden="true" />
          </button>
        </div>
        <div className="cajon__contenido">{children}</div>
      </div>
    </div>
  );
}
