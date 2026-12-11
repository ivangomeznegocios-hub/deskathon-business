/**
 * Escena 2 · El llamado del equipo (documento visual §5).
 * "Llamando a la hormiguita de [área]…" → ¡fum! → aparece con su motivo.
 * Las que hoy no entran van en una nota discreta con "Activarla".
 * Botón grande "Bajar al hormiguero ↓".
 */
import type { CSSProperties } from 'react';
import { ELENCO, RAMAS, type ClaveRama, type Hormiga } from '../../../shared/contrato';
import { acciones, useEstado, useVista, vista } from '../estado';
import { bajarAlHormiguero } from '../guia/Guia';
import { RetratoHormiga } from '../hormiguero';
import { useEnCurso } from '../ui/enCurso';
import { useLlegadas } from '../ui/llegadas';

export function Equipo({ amplio, compacto = false }: { amplio: boolean; compacto?: boolean }) {
  const estado = useEstado();
  const v = useVista();
  // Aunque el servidor las mande juntas, llegan una por una (los mismos turnos que el hormiguero y el dock).
  const { llego, recien } = useLlegadas(estado);
  if (!estado) return null;

  const ramas = estado.hormigas.filter((h) => h.clave !== 'gerenta');
  const activadas = ramas.filter((h) => h.activada === true).sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99));
  const llamadas = activadas.filter((h) => llego(h.clave));
  const porLlegar = activadas.filter((h) => !llego(h.clave));
  const fuera = ramas.filter((h) => h.activada === false);
  const todasDecididas = ramas.every((h) => h.activada !== null);
  const listo = (todasDecididas || estado.negocio.etapa === 'trabajando' || estado.negocio.etapa === 'resumen') && porLlegar.length === 0;

  if (compacto) {
    return (
      <section className="equipo equipo--compacto tarjeta" aria-label="Tu equipo de hoy">
        <h3 className="equipo__titulo">Tu equipo de hoy</h3>
        <ul className="equipo__fila">
          {llamadas.map((h) => (
            <li key={h.clave}>
              <button type="button" className="equipo__mini" onClick={() => vista.abrirHormiga(h.clave)} title={h.motivo ?? undefined}>
                <RetratoHormiga clave={h.clave} tamano={32} estado={h.estado} />
                <span>{ELENCO[h.clave].nombre}</span>
              </button>
            </li>
          ))}
        </ul>
        {fuera.length > 0 && <Descartadas fuera={fuera} />}
      </section>
    );
  }

  return (
    <section className="equipo tarjeta" aria-label="El llamado de tu equipo">
      <h3 className="equipo__titulo">{listo ? 'Tu equipo de hoy' : 'Llamando a tu equipo…'}</h3>
      <ul className="equipo__lista">
        {llamadas.map((h) => (
          <Llegada key={h.clave} h={h} animar={recien(h.clave)} />
        ))}
        {!listo && <Llamando siguiente={porLlegar[0]?.clave as ClaveRama | undefined} faltan={RAMAS.filter((r) => ramas.find((h) => h.clave === r)?.activada == null)} />}
      </ul>
      {fuera.length > 0 && <Descartadas fuera={fuera} />}
      {listo && !v.bajo && (
        <button type="button" className="boton boton--principal boton--grande equipo__bajar" onClick={() => bajarAlHormiguero(amplio)}>
          Bajar al hormiguero ↓
        </button>
      )}
    </section>
  );
}

function Llegada({ h, animar }: { h: Hormiga; animar: boolean }) {
  const f = ELENCO[h.clave];
  return (
    <li className={`equipo__hormiga ${animar ? 'equipo__hormiga--llega' : ''}`} style={{ '--color-hormiga': f.color } as CSSProperties}>
      {animar && (
        <p className="equipo__anuncio" aria-hidden="true">
          Llamando a la hormiguita de {f.area}…
        </p>
      )}
      <button type="button" className="equipo__boton" onClick={() => vista.abrirHormiga(h.clave)}>
        <span className="equipo__retrato">
          {animar && <span className="fum" aria-hidden="true" />}
          <RetratoHormiga clave={h.clave} tamano={44} estado={h.estado} />
        </span>
        <span className="equipo__textos">
          <span className="equipo__nombre">{f.nombre}</span>
          {h.motivo && <span className="equipo__motivo">{h.motivo}</span>}
        </span>
      </button>
    </li>
  );
}

function Llamando({ siguiente, faltan }: { siguiente?: ClaveRama; faltan: ClaveRama[] }) {
  if (!siguiente && faltan.length === 0) return null;
  return (
    <li className="equipo__llamando" role="status">
      <RetratoHormiga clave="gerenta" tamano={32} estado="trabajando" />
      <span>{siguiente ? `Llamando a la hormiguita de ${ELENCO[siguiente].area}…` : 'Viendo a quién más necesitas…'}</span>
    </li>
  );
}

function Descartadas({ fuera }: { fuera: Hormiga[] }) {
  // "Llamándola…" hasta que llega (su renglón desaparece solo); no se vuelve a ofrecer antes (H-24).
  const [activando, setActivando] = useEnCurso();
  return (
    <div className="equipo__fuera">
      <p className="equipo__fuera-titulo">Hoy no entran</p>
      <ul>
        {fuera.map((h) => (
          <li key={h.clave} className="equipo__descartada">
            <button type="button" className="equipo__descartada-quien" onClick={() => vista.abrirHormiga(h.clave)} aria-label={`Ver por qué no entra ${ELENCO[h.clave].nombre}`}>
              <RetratoHormiga clave={h.clave} tamano={28} />
            </button>
            <p className="equipo__descartada-motivo">{h.motivo ?? `Hoy no llamamos a ${ELENCO[h.clave].nombre}.`}</p>
            <button
              type="button"
              className="boton boton--chico boton--suave"
              disabled={activando === h.clave}
              aria-busy={activando === h.clave || undefined}
              onClick={() => {
                setActivando(h.clave);
                void acciones.activarHormiga(h.clave as ClaveRama);
              }}
            >
              {activando === h.clave ? 'Llamándola…' : 'Activarla'}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
