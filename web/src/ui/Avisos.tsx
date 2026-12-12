/**
 * Avisos suaves: nunca un modal, nunca roban el foco, se cierran solos.
 *  - `sesion.error`  → aviso que se va solo (acciones.quitarError()).
 *  - evento `aviso`  → aviso del servidor con botón "Ver" si apunta a una hormiguita o cámara.
 *  - `sesion.sinConexion` → franja discreta bajo la barra.
 */
import { useEffect, useRef, useState } from 'react';
import { ELENCO, type ClaveHormiga } from '../../../shared/contrato';
import { acciones, alEvento, useSesion, vista } from '../estado';
import { mensajeLlano } from './formato';
import { IconoCerrar } from './iconos';

interface AvisoLocal {
  id: number;
  tono: 'info' | 'problema';
  texto: string;
  hormiga: ClaveHormiga | null;
  camaraId: string | null;
}

const DURA_MS = 7000;

export function Avisos({ mostrarError = true }: { mostrarError?: boolean }) {
  const sesion = useSesion();
  const [avisos, setAvisos] = useState<AvisoLocal[]>([]);
  const siguiente = useRef(1);

  useEffect(
    () =>
      alEvento((ev) => {
        if (ev.tipo !== 'aviso') return;
        const id = siguiente.current++;
        setAvisos((lista) => [...lista.slice(-2), { id, ...ev.datos }]);
        setTimeout(() => setAvisos((lista) => lista.filter((a) => a.id !== id)), DURA_MS + 2000);
      }),
    [],
  );

  useEffect(() => {
    if (!sesion.error) return;
    const reloj = setTimeout(() => acciones.quitarError(), DURA_MS);
    return () => clearTimeout(reloj);
  }, [sesion.error]);

  const quitar = (id: number) => setAvisos((lista) => lista.filter((a) => a.id !== id));

  return (
    <div className="avisos" role="status" aria-live="polite" aria-atomic="false">
      {mostrarError && sesion.error && (
        <div className="aviso aviso--problema" key="error">
          <p className="aviso__texto">{mensajeLlano(sesion.error)}</p>
          <button type="button" className="aviso__cerrar" onClick={() => acciones.quitarError()} aria-label="Cerrar aviso">
            <IconoCerrar tamano={18} />
          </button>
        </div>
      )}
      {avisos.map((a) => (
        <div className={`aviso aviso--${a.tono}`} key={a.id}>
          <p className="aviso__texto">{a.texto}</p>
          {(a.camaraId || a.hormiga) && (
            <button
              type="button"
              className="aviso__ir"
              onClick={() => {
                if (a.camaraId) vista.abrirCamara(a.camaraId);
                else if (a.hormiga) vista.abrirHormiga(a.hormiga);
                quitar(a.id);
              }}
            >
              Ver{a.hormiga ? ` con ${ELENCO[a.hormiga].nombre}` : ''}
            </button>
          )}
          <button type="button" className="aviso__cerrar" onClick={() => quitar(a.id)} aria-label="Cerrar aviso">
            <IconoCerrar tamano={18} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function FranjaSinConexion() {
  const sesion = useSesion();
  if (!sesion.sinConexion) return null;
  return (
    <div className="sin-conexion" role="status">
      Se fue la conexión. Tus hormiguitas siguen trabajando; en cuanto vuelva, te pongo al día.
    </div>
  );
}
