/**
 * Dock · "Tus agentes en vivo" (documento visual §2.3).
 * Retrato pixel de cada hormiguita activada + la Gerenta, con su estado en tiempo real:
 *   Trabajando (engrane + mini progreso) · Te necesita (globito ámbar que pulsa)
 *   Listo para ver (✓ verde) · Terminó todo (★ dorada).
 * Un toque → vista.abrirHormiga(clave). Nunca cambia la selección por su cuenta.
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import { ELENCO, TEXTO_ESTADO_HORMIGA, type ClaveHormiga, type EstadoHormiga, type EstadoNegocio, type Hormiga } from '../../../shared/contrato';
import { useEstado, useVista, vista } from '../estado';
import { RetratoHormiga } from '../hormiguero';
import { IconoEstrella, IconoPalomita } from '../ui/iconos';

/** Estado del dock de la Gerenta: el servidor casi no lo mueve, así que se deduce de su plática. */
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

export function Dock({ amplio }: { amplio: boolean }) {
  const estado = useEstado();
  const v = useVista();
  const conocidas = useRef<Set<ClaveHormiga> | null>(null);

  const lista = estado ? hormigasDelDock(estado) : [];
  // Las que ya estaban al montar no se animan; las que llegan después hacen ¡fum!
  if (conocidas.current === null && estado) conocidas.current = new Set(lista.map((h) => h.clave));
  useEffect(() => {
    lista.forEach((h) => conocidas.current?.add(h.clave));
  });

  if (!estado) return null;

  const seleccion: ClaveHormiga | null = v.resumenAbierto ? null : (v.hormiga ?? (amplio ? 'gerenta' : null));

  return (
    <nav className="dock" aria-label="Tus agentes en vivo">
      <ul className="dock__lista">
        {lista.map((h) => {
          const est = estadoEnDock(estado, h);
          const nueva = !conocidas.current?.has(h.clave);
          const elegida = seleccion === h.clave;
          const nombre = ELENCO[h.clave].nombre;
          const textoEstado = est ? TEXTO_ESTADO_HORMIGA[est] : 'Lista para platicar';
          const progreso = est === 'trabajando' && h.clave !== 'gerenta' ? Math.max(0.06, Math.min(1, h.progreso ?? 0)) : null;
          return (
            <li key={h.clave} className={`dock__item ${nueva ? 'dock__item--nueva' : ''}`}>
              <button
                type="button"
                className={`dock__boton dock__boton--${est ?? 'quieta'} ${elegida ? 'dock__boton--elegida' : ''}`}
                style={{ '--color-hormiga': ELENCO[h.clave].color } as CSSProperties}
                aria-current={elegida ? 'true' : undefined}
                aria-label={`${nombre}: ${textoEstado}${progreso != null ? `, ${Math.round(progreso * 100)} %` : ''}`}
                title={`${nombre} · ${textoEstado}`}
                onClick={() => vista.abrirHormiga(h.clave)}
              >
                <span className="dock__retrato">
                  <RetratoHormiga clave={h.clave} tamano={amplio ? 34 : 36} estado={est} />
                  {est && <IndicadorEstado estado={est} />}
                </span>
                <span className="dock__textos">
                  <span className="dock__nombre">{nombre}</span>
                  {amplio && <span className="dock__estado">{textoEstado}</span>}
                  {progreso != null && (
                    <span className="dock__progreso" aria-hidden="true">
                      <span style={{ width: `${progreso * 100}%` }} />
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
        <IconoPalomita tamano={12} strokeWidth={3.4} />
      </span>
    );
  if (estado === 'termino')
    return (
      <span className="dock__estrella" aria-hidden="true">
        <IconoEstrella tamano={13} />
      </span>
    );
  return (
    <span className="dock__engrane" aria-hidden="true">
      <svg width="13" height="13" viewBox="0 0 20 20" focusable="false">
        <g className="engrane-gira">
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
