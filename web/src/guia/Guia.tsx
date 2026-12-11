/**
 * Píldora guía de la Gerenta (documento visual §2, reglas de avisos en paralelo).
 * Se actualiza suave y NUNCA roba el foco: el texto se anuncia con aria-live="polite".
 * Un toque en el botón lleva al destino que calculó el servidor (estado.guia.destino).
 */
import type { DestinoGuia } from '../../../shared/contrato';
import { useEstado, useVista, vista, type Vista } from '../estado';
import { RetratoHormiga } from '../hormiguero';

function yaEstaAbierto(destino: DestinoGuia, v: Vista, amplio: boolean): boolean {
  if (destino.tipo === 'resumen') return v.resumenAbierto;
  if (v.resumenAbierto) return false;
  const hormiga = v.hormiga ?? (amplio ? 'gerenta' : null);
  if (hormiga !== destino.hormiga) return false;
  return !destino.camaraId || destino.camaraId === v.camaraId;
}

/** "Bajar al hormiguero ↓": en celular además baja el cajón para que se vea el descenso. */
export function bajarAlHormiguero(amplio: boolean): void {
  vista.bajar();
  if (!amplio) vista.cerrar();
}

export function Guia({ amplio }: { amplio: boolean }) {
  const estado = useEstado();
  const v = useVista();
  if (!estado) return null;

  const guia = estado.guia;
  const hayEquipo = estado.hormigas.some((h) => h.clave !== 'gerenta' && h.activada === true);
  const ofrecerBajar = estado.negocio.etapa !== 'platica' && !v.bajo && hayEquipo;
  if (!guia && !ofrecerBajar) return null;

  const texto = guia?.texto ?? 'Tu equipo ya está listo. Baja al hormiguero para verlos trabajar.';
  const destino = guia?.destino ?? null;
  const mostrarBoton = !!(guia?.boton && destino && !yaEstaAbierto(destino, v, amplio));

  function ir() {
    if (!destino) return;
    if (destino.tipo === 'resumen') vista.abrirResumen();
    else vista.abrirHormiga(destino.hormiga, destino.camaraId ?? null);
  }

  return (
    <div className="guia" data-amplio={amplio ? '' : undefined}>
      <span className="guia__retrato" aria-hidden="true">
        <RetratoHormiga clave="gerenta" tamano={28} />
      </span>
      <p className="guia__texto" aria-live="polite">
        <span className="guia__frase" key={texto}>
          <span className="solo-lector">La Gerenta dice: </span>
          {texto}
        </span>
      </p>
      {mostrarBoton && (
        <button type="button" className="guia__boton" onClick={ir}>
          {guia?.boton}
        </button>
      )}
      {!mostrarBoton && ofrecerBajar && (
        <button type="button" className="guia__boton" onClick={() => bajarAlHormiguero(amplio)}>
          Bajar ↓
        </button>
      )}
    </div>
  );
}
