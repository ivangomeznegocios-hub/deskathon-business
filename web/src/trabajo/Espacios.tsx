/**
 * Espacios de trabajo: el de la Gerenta (plática principal + llamado del equipo) y el de cada
 * hormiguita (sus cámaras con estado y semáforo + su mini-chat).
 */
import { useMemo } from 'react';
import { ELENCO, TEXTO_ESTADO_HORMIGA, type Camara, type ClaveRama } from '../../../shared/contrato';
import { camarasDe } from '../../../shared/reductor';
import { acciones, useEstado, useVista, vista } from '../estado';
import { estadoDeGerenta } from '../dock/Dock';
import { RetratoHormiga } from '../hormiguero';
import { Platica } from '../platica/Platica';
import { Redactor } from '../platica/Redactor';
import { IconoSiguiente } from '../ui/iconos';
import { useEnCurso } from '../ui/enCurso';
import { useLlegadas } from '../ui/llegadas';
import { FormaSemaforo, InsigniaCamara } from '../ui/Insignias';
import { Trabajando } from '../ui/Trabajando';
import { Equipo } from './Equipo';
import { CabezaPanel, Panel } from './Panel';

/* ───────────── Gerenta ───────────── */

export function EspacioGerenta({ amplio }: { amplio: boolean }) {
  const estado = useEstado();
  const v = useVista();
  const { llego } = useLlegadas(estado);
  if (!estado) return null;

  const etapa = estado.negocio.etapa;
  const hayDecididas = estado.hormigas.some((h) => h.clave !== 'gerenta' && h.activada !== null);
  const enLlamado = etapa !== 'platica' && !v.bajo;
  const est = estadoDeGerenta(estado);
  const subtitulo =
    etapa === 'platica'
      ? 'Conociendo tu negocio'
      : etapa === 'llamado'
        ? 'Llamando a tu equipo'
        : est === 'te_necesita'
          ? 'Te hizo una pregunta'
          : 'Coordina a tu equipo';

  return (
    <Panel
      etiqueta="Plática con la Gerenta"
      clave="gerenta"
      alFinal
      color={ELENCO.gerenta.color}
      cabeza={<CabezaPanel clave="gerenta" titulo="Plática con la Gerenta" subtitulo={subtitulo} alCerrar={amplio ? null : () => vista.cerrar()} textoCerrar="Bajar el cajón" />}
      pie={<Redactor hilo="gerenta" invitacion={etapa === 'platica' ? 'Escríbele a la Gerenta o pega un enlace…' : 'Pregúntale lo que quieras a la Gerenta…'} />}
    >
      {!enLlamado && hayDecididas && <Equipo amplio={amplio} compacto />}
      <Platica
        hilo="gerenta"
        despues={enLlamado && hayDecididas ? <Equipo amplio={amplio} /> : null}
        // La tarjeta del llamado crece con cada llegada: la plática la sigue (si el dueño no está leyendo arriba).
        firmaDespues={enLlamado ? `${etapa}|${estado.hormigas.filter((h) => h.activada === false || (h.activada === true && llego(h.clave))).length}` : ''}
      />
    </Panel>
  );
}

/* ───────────── Una hormiguita ───────────── */

export function EspacioHormiga({ clave, amplio }: { clave: ClaveRama; amplio: boolean }) {
  const estado = useEstado();
  const camaras = useMemo(() => (estado ? camarasDe(estado, clave) : []), [estado, clave]);
  if (!estado) return null;
  const h = estado.hormigas.find((x) => x.clave === clave);
  if (!h) return null;
  const f = ELENCO[clave];

  const subtitulo = h.activada
    ? h.estado
      ? `${TEXTO_ESTADO_HORMIGA[h.estado]}${h.estado === 'trabajando' && h.progreso != null ? ` · ${Math.round(h.progreso * 100)} %` : ''}`
      : 'Lista para trabajar'
    : h.activada === false
      ? 'Hoy no entra'
      : 'Esperando a la Gerenta';

  return (
    <Panel
      etiqueta={`Espacio de ${f.nombre}`}
      clave={`hormiga-${clave}`}
      color={f.color}
      cabeza={<CabezaPanel clave={clave} titulo={f.area} subtitulo={subtitulo} alCerrar={() => vista.cerrar()} textoCerrar={amplio ? 'Cerrar y volver con la Gerenta' : 'Bajar el cajón'} />}
      pie={h.activada ? <Redactor hilo={clave} /> : null}
    >
      {h.activada === false && <NotaDescartada clave={clave} motivo={h.motivo} />}
      {h.activada === null && (
        <p className="nota-suave">La Gerenta todavía está viendo si necesitas a {f.nombre} hoy. Si quieres, puedes llamarla tú.</p>
      )}
      {h.activada === null && <BotonActivar clave={clave} />}
      {h.activada && (
        <>
          {h.etiqueta && h.estado === 'trabajando' && <Trabajando clave={clave} texto={h.etiqueta} progreso={h.progreso} chico />}
          {h.motivo && <p className="espacio__motivo">{h.motivo}</p>}
          <section className="bloque-ficha" aria-labelledby={`camaras-${clave}`}>
            <h3 className="bloque-ficha__titulo" id={`camaras-${clave}`}>
              Sus cámaras
            </h3>
            {camaras.length === 0 ? (
              <p className="nota-suave">Va llegando a su túnel. En un momento abre sus cámaras.</p>
            ) : (
              <ListaCamaras camaras={camaras} />
            )}
          </section>
          <section className="bloque-ficha" aria-labelledby={`platica-${clave}`}>
            <h3 className="bloque-ficha__titulo" id={`platica-${clave}`}>
              Plática con {f.nombre}
            </h3>
            <Platica hilo={clave} compacta />
          </section>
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

/** Lista de cámaras de una hormiguita: estado + semáforo + frase viva + avance. */
export function ListaCamaras({ camaras }: { camaras: Camara[] }) {
  const estado = useEstado();
  return (
    <ul className="camaras">
      {camaras.map((c) => {
        const ent = c.entregableId ? estado?.entregables.find((e) => e.id === c.entregableId) : null;
        const viva = c.estado === 'revisando' || c.estado === 'construyendo' ? c.etiqueta : null;
        const detalle = viva ?? (c.necesita ? c.necesita.texto : c.estado === 'esperando_visto_bueno' && ent ? `${ent.titulo}: ¿te gusta?` : c.porque);
        return (
          <li key={c.id}>
            <button
              type="button"
              className={`camara camara--${c.estado}`}
              onClick={() => vista.abrirCamara(c.id)}
              aria-label={`${c.titulo}. ${detalle ?? ''}`}
            >
              {c.ordenAtaque != null && c.estado !== 'listo' && (
                <span className="camara__ataque" title="Orden de ataque: qué conviene resolver primero">
                  {c.ordenAtaque}
                </span>
              )}
              <span className="camara__textos">
                <span className="camara__titulo">{c.titulo}</span>
                {detalle && <span className={`camara__detalle ${viva ? 'camara__detalle--viva' : ''}`}>{detalle}</span>}
                {(c.estado === 'revisando' || c.estado === 'construyendo') && c.progreso != null && (
                  <span className="barra-avance barra-avance--chica" aria-hidden="true">
                    <span style={{ width: `${Math.max(6, c.progreso * 100)}%` }} />
                  </span>
                )}
              </span>
              <span className="camara__estado">
                <InsigniaCamara camara={c} chica />
                {c.semaforo && c.estado !== 'semaforo' && c.estado !== 'por_revisar' && c.estado !== 'revisando' && (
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
