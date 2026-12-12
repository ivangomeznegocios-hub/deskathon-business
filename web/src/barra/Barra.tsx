/**
 * Barra superior · "El pulso de tu negocio" (documento visual §2.1).
 * Nombre del negocio + puntaje vivo 0–100 + "Modo tranquilo" + "Resumen".
 */
import { useEffect, useRef, useState } from 'react';
import type { Puntaje } from '../../../shared/contrato';
import { useEstado, useVista, vista } from '../estado';
import { plataforma } from '../plataforma';
import { IconoPausa, IconoPlay } from '../ui/iconos';
import { prefiereQuieto } from '../ui/medida';

export function Barra({ amplio }: { amplio: boolean }) {
  const estado = useEstado();
  const v = useVista();
  const nombre = estado?.negocio.nombre?.trim() || (estado ? 'Tu negocio' : null);
  const ahora = estado?.puntaje.ahora ?? null;

  // La línea bajo el nombre del panel en Deska (y el título de la pestaña en la web).
  useEffect(() => {
    const linea = nombre ? (ahora == null ? nombre : `${nombre} · ${ahora}/100`) : '';
    plataforma.ponerTitulo?.(linea);
    if (plataforma.nombre === 'web') {
      document.title = linea ? `${linea} · DeskANT` : 'DeskANT · Hormiguitas que ponen al día tu negocio';
    }
  }, [nombre, ahora]);

  return (
    <header className="barra">
      <div className="barra__marca" title="DeskANT · de Punto Empresarios Club">
        <MarcaPixel />
        {(amplio || !estado) && (
          <span className="barra__marca-texto">
            DeskANT
            {!estado && <small> · de Punto Empresarios Club</small>}
          </span>
        )}
      </div>

      {nombre && (
        <>
          {amplio && <span className="barra__separador" aria-hidden="true" />}
          <h1 className="barra__negocio" title={nombre}>
            {nombre}
          </h1>
        </>
      )}

      {estado && <PuntajeVivo puntaje={estado.puntaje} amplio={amplio} />}

      <div className="barra__botones">
        <button
          type="button"
          className={`barra__boton ${v.tranquilo ? 'barra__boton--activo' : ''}`}
          aria-pressed={v.tranquilo}
          onClick={() => vista.alternarTranquilo()}
          title={v.tranquilo ? 'Volver a mover a las hormiguitas' : 'Pausar las animaciones'}
        >
          {v.tranquilo ? <IconoPlay tamano={18} /> : <IconoPausa tamano={18} />}
          {/* En el celular, con el negocio abierto, no cabe el texto (va solo para lectores); en el inicio sí. */}
          <span className={amplio || !estado ? '' : 'solo-lector'}>Modo tranquilo</span>
        </button>
        {estado && (
          <button
            type="button"
            className={`barra__boton barra__boton--resumen ${v.resumenAbierto ? 'barra__boton--activo' : ''}`}
            aria-pressed={v.resumenAbierto}
            onClick={() => (v.resumenAbierto ? vista.cerrarResumen() : vista.abrirResumen())}
          >
            Resumen
          </button>
        )}
      </div>
    </header>
  );
}

/** Puntaje 0–100 con conteo suave y "+N" cuando sube (sin movimiento en modo tranquilo). */
function PuntajeVivo({ puntaje, amplio }: { puntaje: Puntaje; amplio: boolean }) {
  const v = useVista();
  const meta = puntaje.ahora;
  const [mostrado, setMostrado] = useState<number | null>(meta);
  const [subio, setSubio] = useState<{ n: number; clave: number } | null>(null);
  const previo = useRef<number | null>(meta);

  useEffect(() => {
    const antes = previo.current;
    previo.current = meta;
    if (meta == null) {
      setMostrado(null);
      return;
    }
    if (antes == null || meta <= antes || v.tranquilo || prefiereQuieto()) {
      setMostrado(meta);
      if (antes != null && meta > antes) setSubio({ n: meta - antes, clave: Date.now() });
      return;
    }
    setSubio({ n: meta - antes, clave: Date.now() });
    const inicio = performance.now();
    const dura = 900;
    let cuadro = 0;
    const paso = (t: number) => {
      const avance = Math.min(1, (t - inicio) / dura);
      const suave = 1 - Math.pow(1 - avance, 3);
      setMostrado(Math.round(antes + (meta - antes) * suave));
      if (avance < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta]);

  useEffect(() => {
    if (!subio) return;
    const reloj = setTimeout(() => setSubio(null), 2400);
    return () => clearTimeout(reloj);
  }, [subio]);

  const valor = mostrado ?? null;
  const segmentos = 10;
  const llenos = valor == null ? 0 : Math.round((valor / 100) * segmentos);
  const etiqueta = valor == null ? 'Salud digital: todavía la estamos midiendo' : `Salud digital: ${meta} de 100`;

  return (
    <>
      <div className={`puntaje ${subio ? 'puntaje--subio' : ''}`} role="img" aria-label={etiqueta} title={etiqueta}>
        {amplio && <span className="puntaje__rotulo">Salud</span>}
        <span className="puntaje__numero">
          {valor == null ? '--' : valor}
          <small>/100</small>
        </span>
        {amplio && (
          <span className="puntaje__barra" aria-hidden="true">
            {Array.from({ length: segmentos }, (_, i) => (
              <span key={i} className={i < llenos ? 'lleno' : ''} />
            ))}
          </span>
        )}
        {subio && (
          <span className="puntaje__sube" key={subio.clave} aria-hidden="true">
            +{subio.n}
          </span>
        )}
      </div>
      {/* El "+N" se ve pero no se lee: aquí se anuncia una sola vez, sin robar el foco. */}
      <span className="solo-lector" aria-live="polite">
        {subio && meta != null ? `Tu salud digital subió a ${meta} de 100.` : ''}
      </span>
    </>
  );
}

/** Mini hormiguita pixel de la marca (hecha en código). */
function MarcaPixel() {
  return (
    <svg className="marca-pixel" width="28" height="28" viewBox="0 0 14 14" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      <rect x="3" y="2" width="8" height="2" fill="#F59E0B" />
      <rect x="2" y="3" width="10" height="1" fill="#F59E0B" />
      <rect x="4" y="4" width="6" height="3" fill="#231F20" />
      <rect x="5" y="5" width="1" height="1" fill="#FFFFFF" />
      <rect x="8" y="5" width="1" height="1" fill="#FFFFFF" />
      <rect x="5" y="7" width="4" height="2" fill="#231F20" />
      <rect x="4" y="9" width="6" height="3" fill="#231F20" />
      <rect x="2" y="8" width="2" height="1" fill="#231F20" />
      <rect x="10" y="8" width="2" height="1" fill="#231F20" />
      <rect x="2" y="11" width="2" height="1" fill="#231F20" />
      <rect x="10" y="11" width="2" height="1" fill="#231F20" />
    </svg>
  );
}
