/**
 * Píldora guía de la Gerenta (documento visual §2, reglas de avisos en paralelo).
 * Se actualiza suave y NUNCA roba el foco: el texto se anuncia con aria-live="polite".
 * Un toque en el botón lleva al destino que calculó el servidor (estado.guia.destino).
 */
import type { DestinoGuia } from '../../../shared/contrato';
import { estadoDeGerenta } from '../dock/Dock';
import { useEstado, useVista, vista, type Vista } from '../estado';
import { RetratoHormiga } from '../hormiguero';
import { useLlegadas } from '../ui/llegadas';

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
  const { llego } = useLlegadas(estado);
  if (!estado) return null;

  // Durante la plática el servidor no manda píldora. Si la plática con la Gerenta no está a la vista
  // (cajón cerrado en el celular, otra hormiguita o el resumen abiertos), se invita a volver a ella.
  if (estado.negocio.etapa === 'platica') {
    const gerentaVisible = !v.resumenAbierto && (v.hormiga === 'gerenta' || (amplio && v.hormiga === null));
    if (gerentaVisible) return null;
    const pregunta = estadoDeGerenta(estado) === 'te_necesita';
    return (
      <Pildora
        amplio={amplio}
        texto={pregunta ? 'Te hice una pregunta en la plática.' : 'Te espero en la plática para seguir.'}
        boton={pregunta ? 'Contestar' : 'Seguir'}
        alTocar={() => vista.abrirHormiga('gerenta')}
      />
    );
  }

  const guia = estado.guia;
  // "Tu equipo ya está listo" solo cuando terminó el llamado: todas decididas y todas ya llegaron.
  const ramas = estado.hormigas.filter((h) => h.clave !== 'gerenta');
  const hayEquipo = ramas.some((h) => h.activada === true);
  const llamadoTerminado =
    (estado.negocio.etapa !== 'llamado' || ramas.every((h) => h.activada !== null)) &&
    ramas.every((h) => h.activada !== true || llego(h.clave));
  const ofrecerBajar = !v.bajo && hayEquipo && llamadoTerminado;
  if (!guia && !ofrecerBajar) return null;

  const texto = guia?.texto ?? 'Tu equipo ya está listo. Baja al hormiguero para verlos trabajar.';
  const destino = guia?.destino ?? null;
  const mostrarBoton = !!(guia?.boton && destino && !yaEstaAbierto(destino, v, amplio));

  function ir() {
    if (!destino) return;
    if (destino.tipo === 'resumen') vista.abrirResumen();
    else vista.abrirHormiga(destino.hormiga, destino.camaraId ?? null);
  }

  if (mostrarBoton) return <Pildora amplio={amplio} texto={texto} boton={guia?.boton ?? ''} alTocar={ir} />;
  if (ofrecerBajar) return <Pildora amplio={amplio} texto={texto} boton="Bajar ↓" alTocar={() => bajarAlHormiguero(amplio)} />;
  // H-21 · Lo que pide la guía ya está abierto: no se repite (y en el celular deja más lugar a la ficha).
  if (destino && yaEstaAbierto(destino, v, amplio)) return null;
  return <Pildora amplio={amplio} texto={texto} />;
}

function Pildora({ amplio, texto, boton, alTocar }: { amplio: boolean; texto: string; boton?: string; alTocar?: () => void }) {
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
      {boton && alTocar && (
        <button type="button" className="guia__boton" onClick={alTocar}>
          {boton}
        </button>
      )}
    </div>
  );
}
