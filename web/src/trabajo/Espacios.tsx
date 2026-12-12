/**
 * Espacios de trabajo SIN aspecto de chat (vuelta del dueño):
 *  - La Gerenta: personaje en su escritorio con su frase viva + UNA tarjeta con lo que pregunta ahora (o la
 *    lista de lo que encontró con un solo "Continuar") + su equipo + "Ver lo que hemos platicado".
 *  - Cada hormiguita: su dibujo trabajando con su avance, lo que te pregunta ahora, sus habitaciones, sus
 *    tareas y lo ya platicado plegado. Abajo, la caja para pedirle algo (con micrófono).
 */
import { useMemo, type CSSProperties } from 'react';
import { ELENCO, TEXTO_ESTADO_HORMIGA, type Camara, type ClaveRama } from '../../../shared/contrato';
import { camarasDe } from '../../../shared/reductor';
import { acciones, useEstado, vista } from '../estado';
import { RetratoHormiga } from '../hormiguero';
import { Redactor } from '../platica/Redactor';
import { EscenaHormiga, Historial, TarjetaActual, useHilo, type ModoEscena } from '../platica/Tarjetas';
import { useEnCurso } from '../ui/enCurso';
import { IconoSiguiente } from '../ui/iconos';
import { FormaSemaforo, InsigniaCamara } from '../ui/Insignias';
import { CabezaPanel, Panel } from './Panel';
import { Tareas, tareasDe } from './Tareas';

/* ───────────── Gerenta (de A5: vive en web/src/platica/Gerenta.tsx) ───────────── */

export { EspacioGerenta } from '../platica/Gerenta';

/* ───────────── Una hormiguita ───────────── */

export function EspacioHormiga({ clave, amplio }: { clave: ClaveRama; amplio: boolean }) {
  const estado = useEstado();
  const camaras = useMemo(() => (estado ? camarasDe(estado, clave) : []), [estado, clave]);
  const hilo = useHilo(clave);
  if (!estado) return null;
  const h = estado.hormigas.find((x) => x.clave === clave);
  if (!h) return null;
  const f = ELENCO[clave];
  const tareas = tareasDe(estado, clave);

  const porcentaje = h.progreso != null ? Math.round(h.progreso * 100) : null;
  const subtitulo = h.activada
    ? h.estado
      ? `${TEXTO_ESTADO_HORMIGA[h.estado]}${porcentaje != null && h.estado === 'trabajando' ? ` · ${porcentaje} %` : ''}`
      : 'Lista para trabajar'
    : h.activada === false
      ? 'Hoy no entra'
      : 'Esperando a la Gerenta';

  const trabajando = h.estado === 'trabajando' && !!h.etiqueta;
  const modo: ModoEscena = hilo.enviando || hilo.actividad || trabajando ? 'trabajando' : hilo.pregunta || h.estado === 'te_necesita' ? 'pregunta' : 'tranquila';
  const frase =
    hilo.actividad ??
    (hilo.enviando
      ? 'Leyendo lo que me dijiste'
      : trabajando
        ? h.etiqueta
        : hilo.pregunta || h.estado === 'te_necesita'
          ? 'Te necesito para algo'
          : h.estado === 'listo_para_ver'
            ? 'Tengo algo listo para que lo veas'
            : h.estado === 'termino'
              ? '¡Terminé! Si quieres algo más, pídemelo'
              : 'Aquí estoy. Pídeme lo que necesites');

  return (
    <Panel
      etiqueta={`Espacio de ${f.nombre}`}
      clave={`hormiga-${clave}`}
      color={f.color}
      cabeza={<CabezaPanel clave={clave} titulo={f.area} subtitulo={subtitulo} alCerrar={() => vista.cerrar()} textoCerrar={amplio ? 'Cerrar y ver todo el hormiguero' : 'Bajar el cajón'} />}
      pie={h.activada ? <Redactor hilo={clave} invitacion={`Pídele algo a ${f.nombre}…`} /> : null}
    >
      {h.activada === false && <NotaDescartada clave={clave} motivo={h.motivo} />}
      {h.activada === null && (
        <p className="nota-suave">La Gerenta todavía está viendo si necesitas a {f.nombre} hoy. Si quieres, puedes llamarla tú.</p>
      )}
      {h.activada === null && <BotonActivar clave={clave} />}
      {h.activada && (
        <>
          <EscenaHormiga clave={clave} modo={modo} frase={frase}>
            {porcentaje != null && (
              <span className="personaje__avance">
                <span className="barra-avance" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={porcentaje} aria-label={`Avance de ${f.nombre}`}>
                  <span style={{ width: `${Math.max(4, porcentaje)}%` }} />
                </span>
                <span className="personaje__porcentaje">{porcentaje} %</span>
              </span>
            )}
          </EscenaHormiga>
          {h.motivo && <p className="espacio__motivo">{h.motivo}</p>}
          <TarjetaActual hilo={clave} />
          <section className="bloque-ficha" aria-labelledby={`camaras-${clave}`}>
            <h3 className="bloque-ficha__titulo" id={`camaras-${clave}`}>
              Sus habitaciones
            </h3>
            {camaras.length === 0 ? (
              <p className="nota-suave">Va llegando a su túnel. En un momento abre sus habitaciones.</p>
            ) : (
              <ListaCamaras camaras={camaras} />
            )}
          </section>
          {tareas.length > 0 && <Tareas tareas={tareas} titulo="Tus tareas con ella" />}
          <Historial hilo={clave} />
        </>
      )}
    </Panel>
  );
}

function NotaDescartada({ clave, motivo }: { clave: ClaveRama; motivo: string | null }) {
  const f = ELENCO[clave];
  return (
    <div className="nota-descartada">
      <RetratoHormiga clave={clave} tamano={48} />
      <div>
        <p className="nota-descartada__texto">{motivo ?? `Hoy no llamamos a ${f.nombre}.`}</p>
        <p className="nota-suave">Si tú sí la quieres, actívala y se pone a trabajar.</p>
        <BotonActivar clave={clave} />
      </div>
    </div>
  );
}

function BotonActivar({ clave }: { clave: ClaveRama }) {
  // Sigue en "Llamándola…" hasta que llega (esta nota desaparece sola); no se vuelve a ofrecer antes (H-24).
  const [enCurso, setEnCurso] = useEnCurso();
  const llamando = enCurso === clave;
  return (
    <button
      type="button"
      className="boton boton--suave"
      disabled={llamando}
      aria-busy={llamando || undefined}
      onClick={() => {
        setEnCurso(clave);
        void acciones.activarHormiga(clave);
      }}
    >
      {llamando ? 'Llamándola…' : 'Activarla'}
    </button>
  );
}

/** Lo que se ve de un vistazo en cada habitación: "?" si te necesita, "¿Te gusta?" si está lista, estrella si quedó. */
function senal(c: Camara): { clase: string; texto: string } | null {
  if (c.necesita && c.estado !== 'listo' && c.estado !== 'omitido') return { clase: 'necesita', texto: '?' };
  if (c.estado === 'esperando_visto_bueno') return { clase: 'gusta', texto: '¿Te gusta?' };
  if (c.estado === 'listo') return { clase: 'terminada', texto: '★' };
  return null;
}

/** Habitaciones de una hormiguita: estado + semáforo + frase viva + avance. */
export function ListaCamaras({ camaras }: { camaras: Camara[] }) {
  const estado = useEstado();
  return (
    <ul className="camaras">
      {camaras.map((c) => {
        const ent = c.entregableId ? estado?.entregables.find((e) => e.id === c.entregableId) : null;
        const viva = c.estado === 'revisando' || c.estado === 'construyendo' ? c.etiqueta : null;
        const detalle = viva ?? (c.necesita ? c.necesita.texto : c.estado === 'esperando_visto_bueno' && ent ? `${ent.titulo}: ¿te gusta?` : c.porque);
        const s = senal(c);
        return (
          <li key={c.id}>
            <button
              type="button"
              className={`camara camara--${c.estado} ${c.necesita && c.estado !== 'listo' && c.estado !== 'omitido' ? 'camara--necesita' : ''}`}
              style={{ '--color-hormiga': ELENCO[c.hormiga].color } as CSSProperties}
              onClick={() => vista.abrirCamara(c.id)}
              aria-label={`${c.titulo}. ${c.estado === 'listo' ? 'Terminada. ' : ''}${detalle ?? ''}`}
            >
              {s ? (
                <span className={`camara__senal camara__senal--${s.clase}`} aria-hidden="true">
                  {s.texto}
                </span>
              ) : (
                c.ordenAtaque != null &&
                c.estado !== 'omitido' && (
                  <span className="camara__ataque" title="Qué conviene resolver primero">
                    {c.ordenAtaque}
                  </span>
                )
              )}
              <span className="camara__textos">
                <span className="camara__titulo">{c.titulo}</span>
                {detalle && <span className={`camara__detalle ${viva ? 'camara__detalle--viva' : ''}`}>{detalle}</span>}
                {(c.estado === 'revisando' || c.estado === 'construyendo') && (
                  <span className="barra-avance barra-avance--chica" aria-hidden="true">
                    <span style={{ width: `${Math.max(6, (c.progreso ?? 0.08) * 100)}%` }} />
                  </span>
                )}
              </span>
              <span className="camara__estado">
                {c.estado === 'listo' ? (
                  <span className="insignia insignia--verde insignia--chica">★ Terminada</span>
                ) : (
                  <InsigniaCamara camara={c} chica />
                )}
                {c.semaforo && c.estado !== 'semaforo' && c.estado !== 'por_revisar' && c.estado !== 'revisando' && c.estado !== 'listo' && (
                  <span className="camara__semaforo">
                    <FormaSemaforo semaforo={c.semaforo} tamano={14} conNombre />
                  </span>
                )}
              </span>
              <IconoSiguiente tamano={18} className="camara__flecha" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
