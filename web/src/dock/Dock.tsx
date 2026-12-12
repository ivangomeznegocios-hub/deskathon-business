/**
 * Dock · "Tus agentes en vivo" (documento visual §2.3, con la vuelta del dueño).
 * Retrato pixel de cada hormiguita activada + la Gerenta, con su luz y su porcentaje en tiempo real:
 *   Te necesita → luz ámbar que parpadea y "?" · Lista para ver → luz verde que brilla y ✓
 *   Trabajando → engrane que gira y su retrato se mueve · Terminó → estrella dorada.
 * Un toque → baja al hormiguero, va a su túnel y abre lo siguiente que tiene pendiente para ti.
 * Las animaciones van siempre (nada las apaga).
 */
import { useEffect, type CSSProperties } from 'react';
import { ELENCO, TEXTO_ESTADO_HORMIGA, type Camara, type ClaveHormiga, type EstadoHormiga, type EstadoNegocio, type Hormiga } from '../../../shared/contrato';
import { avanceEquipo } from '../barra/avance';
import { leerVista, useEstado, useVista, vista } from '../estado';
import { RetratoHormiga } from '../hormiguero';
import { siguientePendiente } from './pendiente';
import { colaDe, presentandoAhora, sincronizarPresentacion, usePresentacion, type EstadoPresentacion } from '../hormiguero/presentacion';
import { useLlegadas } from '../ui/llegadas';
import '../estilos/fijos.css';

/** Estado del dock de la Gerenta: el servidor casi no lo mueve, así que se deduce de su plática. */
/** Nombres cortos para el dock del celular (el completo va en la etiqueta para lectores). */
const NOMBRE_CORTO: Partial<Record<ClaveHormiga, string>> = { infraestructura: 'Infra' };

export function estadoDeGerenta(estado: EstadoNegocio): EstadoHormiga | null {
  const propia = estado.hormigas.find((h) => h.clave === 'gerenta');
  const suyos = estado.mensajes.filter((m) => m.hilo === 'gerenta');
  const ultimo = suyos[suyos.length - 1];
  const pregunta =
    !!ultimo &&
    ultimo.autor === 'hormiga' &&
    (ultimo.botones.length > 0 || ultimo.tarjetas.some((t) => t.estado === 'pendiente') || !!ultimo.pide);
  if (pregunta || propia?.estado === 'te_necesita') return 'te_necesita';
  if (estado.actividad.gerenta) return 'trabajando';
  if (propia?.estado === 'listo_para_ver') return 'listo_para_ver';
  if (estado.negocio.etapa === 'resumen' && estado.cierre) return 'termino';
  return null;
}

export function estadoEnDock(estado: EstadoNegocio, h: Hormiga): EstadoHormiga | null {
  return h.clave === 'gerenta' ? estadoDeGerenta(estado) : h.estado;
}

export function hormigasDelDock(estado: EstadoNegocio): Hormiga[] {
  const gerenta = estado.hormigas.filter((h) => h.clave === 'gerenta');
  const ramas = estado.hormigas
    .filter((h) => h.clave !== 'gerenta' && h.activada === true)
    .sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99));
  return [...gerenta, ...ramas];
}

/**
 * Vuelta del dueño ("que se vayan presentando y desbloqueando poco a poco"): mientras la Gerenta platica, en el
 * dock solo está ella (aunque ya haya llamado a alguien temprano); después, cada hormiguita entra al dock cuando le
 * toca presentarse. Hasta leer lo guardado de la presentación, solo la Gerenta (así nadie aparece y se esconde).
 */
export function yaSeVe(estado: EstadoNegocio, pres: EstadoPresentacion, clave: ClaveHormiga, presentando: ClaveHormiga | null): boolean {
  if (clave === 'gerenta') return true;
  if (estado.negocio.etapa === 'platica') return false;
  if (!pres.cargada || pres.negocioId !== estado.negocio.id) return false;
  return clave === presentando || !(colaDe(estado, pres) as ClaveHormiga[]).includes(clave);
}

// La regla vive en ./pendiente (sin componentes, para probarla); se reexporta aquí por compatibilidad.
export { siguientePendiente } from './pendiente';

/** El toque del dock (y de la bandera de la Gerenta): baja, va a su túnel y abre lo pendiente. */
export function irConHormiga(estado: EstadoNegocio, clave: ClaveHormiga): void {
  const v = leerVista();
  if (!v.bajo && estado.negocio.etapa !== 'platica') vista.bajar();
  vista.abrirHormiga(clave, siguientePendiente(estado, clave));
}

export function Dock({ amplio }: { amplio: boolean }) {
  const estado = useEstado();
  const v = useVista();
  // Cada hormiguita aparece en su turno del llamado (una por una, aunque el servidor las mande juntas);
  // las que ya estaban al entrar no se animan.
  const { llego, recien } = useLlegadas(estado);
  // Presentación de una en una: la que se presenta se ilumina aquí también (así se aprende que se tocan), y al
  // terminar ("¡Ya las conoces!") el dock hace una ola.
  const pres = usePresentacion();
  // También desde aquí (no depende de que el hormiguero esté montado); si ya se leyó, no hace nada.
  useEffect(() => sincronizarPresentacion(estado), [estado]);
  const presentando = presentandoAhora(estado, pres);

  const lista = estado ? hormigasDelDock(estado).filter((h) => llego(h.clave) && yaSeVe(estado, pres, h.clave, presentando)) : [];

  if (!estado) return null;

  const seleccion: ClaveHormiga | null = v.resumenAbierto ? null : (v.hormiga ?? (amplio ? 'gerenta' : null));
  const { porHormiga } = avanceEquipo(estado);

  return (
    <nav className="dock" aria-label="Tus agentes en vivo">
      <ul className={`dock__lista ${pres.final ? 'dock__lista--ola' : ''}`}>
        {lista.map((h, i) => {
          const est = estadoEnDock(estado, h);
          const nueva = recien(h.clave);
          const elegida = seleccion === h.clave;
          const nombre = ELENCO[h.clave].nombre;
          // En el celular, el nombre corto para que todos quepan con letra que se lea (13 px).
          const nombreVisible = amplio ? nombre : (NOMBRE_CORTO[h.clave] ?? nombre);
          const textoEstado = est ? TEXTO_ESTADO_HORMIGA[est] : 'Lista para platicar';
          const porcentaje = h.clave === 'gerenta' ? null : (porHormiga[h.clave] ?? 0);
          return (
            <li
              key={h.clave}
              className={`dock__item ${nueva ? 'dock__item--nueva' : ''} ${presentando === h.clave ? 'dock__item--presentando' : ''}`}
              style={{ '--i': i } as CSSProperties}
            >
              <button
                type="button"
                className={`dock__boton dock__boton--${est ?? 'quieta'} ${elegida ? 'dock__boton--elegida' : ''}`}
                style={{ '--color-hormiga': ELENCO[h.clave].color } as CSSProperties}
                aria-current={elegida ? 'true' : undefined}
                aria-label={`${nombre}: ${textoEstado}${porcentaje != null ? `, lleva ${porcentaje} %` : ''}`}
                title={`${nombre} · ${textoEstado}${porcentaje != null ? ` · ${porcentaje} %` : ''}`}
                onClick={() => irConHormiga(estado, h.clave)}
              >
                <span className="dock__retrato">
                  <span className="dock__luz" aria-hidden="true" />
                  <RetratoHormiga clave={h.clave} tamano={amplio ? 34 : 36} estado={est} />
                  {est && <IndicadorEstado estado={est} />}
                  {!amplio && porcentaje != null && (
                    <span className="dock__pastilla" aria-hidden="true">
                      {porcentaje}%
                    </span>
                  )}
                </span>
                <span className="dock__textos">
                  <span className="dock__nombre">
                    {nombreVisible}
                    {amplio && porcentaje != null && <span className="dock__porcentaje">{porcentaje} %</span>}
                  </span>
                  {amplio && <span className="dock__estado">{textoEstado}</span>}
                  {amplio && porcentaje != null && (
                    <span className="dock__progreso" aria-hidden="true">
                      <span style={{ width: `${Math.max(4, porcentaje)}%` }} />
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function IndicadorEstado({ estado }: { estado: EstadoHormiga }) {
  if (estado === 'te_necesita')
    return (
      <span className="dock__globito" aria-hidden="true">
        ?
      </span>
    );
  if (estado === 'listo_para_ver')
    return (
      <span className="dock__listo" aria-hidden="true">
        <svg width="12" height="12" viewBox="0 0 24 24" focusable="false">
          <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  if (estado === 'termino')
    return (
      <span className="dock__estrella" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 24 24" focusable="false">
          <path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.6L12 17.2l-5.9 3.2 1.3-6.6-4.9-4.5 6.6-.8z" fill="currentColor" />
        </svg>
      </span>
    );
  return (
    <span className="dock__engrane" aria-hidden="true">
      <svg width="13" height="13" viewBox="0 0 20 20" focusable="false">
        <g className="dock__engrane-gira">
          <circle cx="10" cy="10" r="4" fill="none" stroke="currentColor" strokeWidth="2.6" />
          <path
            d="M10 1.8v2.6M10 15.6v2.6M18.2 10h-2.6M4.4 10H1.8M15.8 4.2l-1.8 1.8M6 14l-1.8 1.8M15.8 15.8L14 14M6 6L4.2 4.2"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </span>
  );
}
