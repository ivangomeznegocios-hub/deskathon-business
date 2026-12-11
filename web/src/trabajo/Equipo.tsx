/**
 * Escena 2 · El llamado del equipo (documento visual §5).
 * "Llamando a la hormiguita de [área]…" → ¡fum! → aparece con su motivo.
 * Las que hoy no entran van en una nota discreta con "Activarla".
 * Botón grande "Bajar al hormiguero ↓".
 */
import { useRef, useState, type CSSProperties } from 'react';
import type { EstadoNegocio } from '../../../shared/contrato';
import { ELENCO, RAMAS, type ClaveRama, type Hormiga } from '../../../shared/contrato';
import { acciones, useEstado, useVista, vista } from '../estado';
import { bajarAlHormiguero } from '../guia/Guia';
import { RetratoHormiga } from '../hormiguero';

/** Hora en que llegó cada hormiguita mientras se veía la tarjeta (para su ¡fum!). */
function useLlegadas(estado: EstadoNegocio | null): (clave: string) => boolean {
  const llegadas = useRef<Map<string, number> | null>(null);
  const llamadas = estado?.hormigas.filter((h) => h.clave !== 'gerenta' && h.activada === true) ?? [];
  if (llegadas.current === null) {
    // Las que ya estaban al abrir no se animan.
    llegadas.current = new Map(llamadas.map((h) => [h.clave, 0]));
  }
  const ahora = Date.now();
  for (const h of llamadas) if (!llegadas.current.has(h.clave)) llegadas.current.set(h.clave, ahora);
  return (clave) => ahora - (llegadas.current?.get(clave) ?? 0) < 1800;
}

export function Equipo({ amplio, compacto = false }: { amplio: boolean; compacto?: boolean }) {
  const estado = useEstado();
  const v = useVista();
  const recienLlegada = useLlegadas(estado);
  if (!estado) return null;

  const ramas = estado.hormigas.filter((h) => h.clave !== 'gerenta');
  const llamadas = ramas.filter((h) => h.activada === true).sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99));
  const fuera = ramas.filter((h) => h.activada === false);
  const todasDecididas = ramas.every((h) => h.activada !== null);
  const listo = todasDecididas || estado.negocio.etapa === 'trabajando' || estado.negocio.etapa === 'resumen';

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
          <Llegada key={h.clave} h={h} animar={recienLlegada(h.clave)} />
        ))}
        {!listo && <Llamando faltan={RAMAS.filter((r) => ramas.find((h) => h.clave === r)?.activada == null)} />}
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

function Llamando({ faltan }: { faltan: ClaveRama[] }) {
  if (faltan.length === 0) return null;
  return (
    <li className="equipo__llamando" role="status">
      <RetratoHormiga clave="gerenta" tamano={32} estado="trabajando" />
      <span>Viendo a quién más necesitas…</span>
    </li>
  );
}

function Descartadas({ fuera }: { fuera: Hormiga[] }) {
  const [activando, setActivando] = useState<string | null>(null);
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
              onClick={async () => {
                setActivando(h.clave);
                await acciones.activarHormiga(h.clave as ClaveRama);
                setActivando(null);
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
