/**
 * Píldora guía de la Gerenta (documento visual §2, reglas de avisos en paralelo, vuelta del dueño).
 * Se actualiza suave y NUNCA roba el foco: el texto se anuncia con aria-live="polite".
 * Un toque en el botón lleva al destino que calculó el servidor (estado.guia.destino): baja al hormiguero,
 * va al túnel de esa hormiguita y abre la habitación. Cuando alguien te necesita o tiene algo listo, la
 * píldora "llama": se ve más (color, brillo y la Gerenta con su banderita) y tocar a la Gerenta en el
 * hormiguero hace lo mismo que su botón.
 */
import { ELENCO, type DestinoGuia } from '../../../shared/contrato';
import { estadoDeGerenta } from '../dock/Dock';
import { useEstado, useVista, vista, type Vista } from '../estado';
import { RetratoHormiga } from '../hormiguero';
import { presentandoAhora, usePresentacion } from '../hormiguero/presentacion';
import { useLlegadas } from '../ui/llegadas';
import { gerentaLlama, irADestino } from './destino';
import '../estilos/fijos.css';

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
  const pres = usePresentacion();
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
        llama={pregunta}
        texto={pregunta ? 'Te hice una pregunta en la plática.' : 'Te espero en la plática para seguir.'}
        boton={pregunta ? 'Contestar' : 'Seguir'}
        alTocar={() => vista.abrirHormiga('gerenta')}
      />
    );
  }

  // Mientras el equipo se presenta, la Gerenta solo dice a quién presenta (la tarjeta está en el hormiguero).
  const presentando = presentandoAhora(estado, pres);
  if (presentando) return <Pildora amplio={amplio} llama={false} texto={`Te presento a mi equipo: ${ELENCO[presentando].nombre}.`} />;
  if (pres.final) return null;

  const guia = estado.guia;
  // "Tu equipo ya está listo" solo cuando terminó el llamado: todas decididas y todas ya llegaron.
  const ramas = estado.hormigas.filter((h) => h.clave !== 'gerenta');
  const hayEquipo = ramas.some((h) => h.activada === true);
  const llamadoTerminado =
    (estado.negocio.etapa !== 'llamado' || ramas.every((h) => h.activada !== null)) &&
    ramas.every((h) => h.activada !== true || llego(h.clave));
  const ofrecerBajar = !v.bajo && hayEquipo && llamadoTerminado;
  if (!guia && !ofrecerBajar) return null;

  const completo = guia?.texto ?? 'Tu equipo ya está listo. Baja al hormiguero para verlos trabajar.';
  // En el celular, sin "Mientras X sigue trabajando, …" (el dock ya lo enseña): así cabe en dos renglones.
  const texto = amplio ? completo : sinMientras(completo);
  const destino = guia?.destino ?? null;
  const mostrarBoton = !!(guia?.boton && destino && !yaEstaAbierto(destino, v, amplio));
  const llama = gerentaLlama(estado);

  if (mostrarBoton && destino) return <Pildora amplio={amplio} llama={llama} texto={texto} boton={guia?.boton ?? ''} alTocar={() => irADestino(estado, destino)} />;
  if (ofrecerBajar) return <Pildora amplio={amplio} llama texto={texto} boton="Bajar ↓" alTocar={() => bajarAlHormiguero(amplio)} />;
  // H-21 · Lo que pide la guía ya está abierto: no se repite (y en el celular deja más lugar a la ficha).
  if (destino && yaEstaAbierto(destino, v, amplio)) return null;
  return <Pildora amplio={amplio} llama={false} texto={texto} />;
}

function sinMientras(texto: string): string {
  const resto = texto.replace(/^Mientras [^,]+,\s*/, '');
  return resto === texto || !resto ? texto : resto.charAt(0).toUpperCase() + resto.slice(1);
}

function Pildora({ amplio, llama, texto, boton, alTocar }:{ amplio: boolean; llama: boolean; texto: string; boton?: string; alTocar?: () => void }) {
  return (
    <div className={`guia ${llama ? 'guia--llama' : ''}`} data-amplio={amplio ? '' : undefined}>
      <span className="guia__retrato" aria-hidden="true">
        <RetratoHormiga clave="gerenta" tamano={amplio ? 40 : 32} estado={llama ? 'te_necesita' : null} />
        {llama && (
          <svg className="guia__bandera" width="14" height="20" viewBox="0 0 7 10" shapeRendering="crispEdges" focusable="false">
            <rect x="0" y="0" width="1" height="10" fill="#5B3820" />
            <rect x="1" y="0" width="6" height="4" fill="#DC2626" />
            <rect x="2" y="1" width="2" height="1" fill="#FFFFFF" />
          </svg>
        )}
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
          {!boton.includes('↓') && <span aria-hidden="true"> →</span>}
        </button>
      )}
    </div>
  );
}
