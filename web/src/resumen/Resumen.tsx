/**
 * Resumen (escena 6): calificación Antes → Ahora con desglose por hormiguita, orden de ataque,
 * alertas de riesgo (caja coral con escudo), 3 competidores, "Esto lo ve un asesor de Punto
 * Empresarios" (azul neutro, sin semáforo), palabras de cierre y los botones finales.
 * Disponible siempre desde la barra. Al abrirlo pide el cierre a la Gerenta si aún no existe.
 */
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { ELENCO, type Alerta, type AsesorItem, type Camara, type CierreResumen, type Competidor, type EstadoNegocio } from '../../../shared/contrato';
import { ordenDeAtaque } from '../../../shared/reductor';
import { acciones, useEstado, vista } from '../estado';
import { RetratoHormiga } from '../hormiguero';
import { plataforma } from '../plataforma';
import { CabezaPanel, Panel } from '../trabajo/Panel';
import { fechaCorta, nombreArchivo, urlCorta } from '../ui/formato';
import { IconoAsesor, IconoCalendario, IconoCaja, IconoEscudo, IconoExterno, IconoPalomita, IconoSiguiente } from '../ui/iconos';
import { InsigniaCamara } from '../ui/Insignias';
import { Trabajando } from '../ui/Trabajando';
import { tonoDeTexto } from '../ui/color';
import { calendarioRevision } from './ics';

export function Resumen({ amplio }: { amplio: boolean }) {
  const estado = useEstado();
  const pedido = useRef(false);
  const etapa = estado?.negocio.etapa;
  const sinCierre = !!estado && estado.cierre === null;

  // Al abrirlo: si la Gerenta aún no escribe el cierre, se lo pedimos (una sola vez por apertura).
  useEffect(() => {
    if (pedido.current || !sinCierre || !etapa || etapa === 'platica') return;
    pedido.current = true;
    void acciones.pedirResumen();
  }, [sinCierre, etapa]);

  if (!estado) return null;
  const negocio = estado.negocio.nombre || 'Tu negocio';

  return (
    <Panel
      etiqueta="Tu resumen"
      clave="resumen"
      color={ELENCO.gerenta.color}
      cabeza={
        <CabezaPanel
          clave="gerenta"
          titulo="Tu resumen"
          subtitulo={`${negocio} · ${fechaCorta(new Date().toISOString())}`}
          alCerrar={() => vista.cerrarResumen()}
          textoCerrar={amplio ? 'Cerrar el resumen' : 'Cerrar el resumen y bajar el cajón'}
        />
      }
    >
      <Calificacion estado={estado} />
      <Cierre cierre={estado.cierre} actividad={estado.actividad.gerenta ?? null} etapa={estado.negocio.etapa} />
      <OrdenDeAtaque camaras={ordenDeAtaque(estado)} />
      <Alertas alertas={estado.alertas} camaras={estado.camaras} />
      <Competidores competidores={estado.competidores} />
      <Asesor items={estado.asesor} contacto={estado.cierre?.contactoAsesor ?? null} />
      <Finales negocio={negocio} id={estado.negocio.id} />
      <OtroNegocio negocio={negocio} />
    </Panel>
  );
}

/* ───────────── Calificación Antes → Ahora ───────────── */

function Calificacion({ estado }: { estado: EstadoNegocio }) {
  const id = useId();
  const { antes, ahora, desglose, faltaRevisar } = estado.puntaje;
  const subio = antes !== null && ahora !== null ? ahora - antes : null;
  const ramas = desglose.filter((d) => estado.hormigas.find((h) => h.clave === d.hormiga)?.activada !== false);

  let frase: string;
  if (ahora === null) frase = 'Todavía estamos revisando. En cuanto terminen tus hormiguitas, aquí ves tu calificación.';
  else if (subio !== null && subio > 0) frase = `Subiste ${subio} ${subio === 1 ? 'punto' : 'puntos'} con lo que ya aprobaste, descargaste o publicaste.`;
  else frase = 'Cada solución que apruebes, descargues o publiques te sube puntos.';

  return (
    <section className="resumen-seccion" aria-labelledby={id}>
      <h3 className="bloque-ficha__titulo" id={id}>
        Tu calificación
      </h3>
      <div className="nota-final" role="img" aria-label={`Antes ${antes ?? 'sin medir'}, ahora ${ahora ?? 'sin medir'} de 100`}>
        <span className="nota-final__caja">
          <span className="nota-final__rotulo">Antes</span>
          <strong className="nota-final__numero nota-final__numero--antes">{antes ?? '--'}</strong>
        </span>
        <span className="nota-final__flecha" aria-hidden="true">
          <IconoSiguiente tamano={26} />
        </span>
        <span className="nota-final__caja nota-final__caja--ahora">
          <span className="nota-final__rotulo">Ahora</span>
          <strong className="nota-final__numero">{ahora ?? '--'}</strong>
          <span className="nota-final__de">/100</span>
        </span>
      </div>
      <p className="resumen__frase">{frase}</p>
      {faltaRevisar > 0 && (
        <p className="nota-suave">
          {faltaRevisar === 1 ? 'Una cosa no cuenta todavía' : `${faltaRevisar} cosas no cuentan todavía`} porque nos falta tu captura.
        </p>
      )}
      {ramas.length > 0 && (
        <ul className="desglose" aria-label="Por hormiguita">
          {ramas.map((d) => {
            const e = ELENCO[d.hormiga];
            return (
              <li key={d.hormiga} className="desglose__fila" style={{ '--color-hormiga': e.color } as CSSProperties}>
                <button type="button" className="desglose__boton" onClick={() => vista.abrirHormiga(d.hormiga)} aria-label={`${e.nombre}: antes ${d.antes ?? 'sin medir'}, ahora ${d.ahora ?? 'sin medir'} de 100. Abrir su espacio.`}>
                  <RetratoHormiga clave={d.hormiga} tamano={30} />
                  <span className="desglose__nombre">{e.nombre}</span>
                  <span className="desglose__barra" aria-hidden="true">
                    <span className="desglose__antes" style={{ width: `${d.antes ?? 0}%` }} />
                    <span className="desglose__ahora" style={{ width: `${d.ahora ?? 0}%` }} />
                  </span>
                  <span className="desglose__numeros" aria-hidden="true">
                    {d.antes ?? '--'} → <strong>{d.ahora ?? '--'}</strong>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ───────────── Palabras de cierre de la Gerenta ───────────── */

function Cierre({ cierre, actividad, etapa }: { cierre: CierreResumen | null; actividad: string | null; etapa: string }) {
  if (cierre) {
    return (
      <section className="cierre" aria-label="Palabras de la Gerenta">
        <span className="cierre__retrato" aria-hidden="true">
          <RetratoHormiga clave="gerenta" tamano={44} estado="termino" etiqueta="" />
        </span>
        <div className="cierre__cuerpo">
          <span className="cierre__autor">La Gerenta</span>
          <p>{cierre.texto}</p>
        </div>
      </section>
    );
  }
  if (etapa === 'platica') {
    return <p className="nota-suave">Cuando terminemos de platicar y tu equipo revise todo, aquí te dejo mis palabras de cierre.</p>;
  }
  return <Trabajando clave="gerenta" texto={actividad ?? 'Preparando tu resumen'} />;
}

/* ───────────── Orden de ataque ───────────── */

const VISIBLES = 5;

function OrdenDeAtaque({ camaras }: { camaras: Camara[] }) {
  const id = useId();
  const [todas, setTodas] = useState(false);
  if (camaras.length === 0) return null;
  const lista = todas ? camaras : camaras.slice(0, VISIBLES);
  return (
    <section className="resumen-seccion" aria-labelledby={id}>
      <h3 className="bloque-ficha__titulo" id={id}>
        Qué conviene resolver primero
      </h3>
      <ol className="ataque">
        {lista.map((c) => {
          const hecho = c.estado === 'listo';
          return (
            <li key={c.id}>
              <button type="button" className={`ataque__fila ${hecho ? 'ataque__fila--hecha' : ''}`} onClick={() => vista.abrirCamara(c.id)}>
                <span className="ataque__numero" aria-hidden="true">
                  {hecho ? <IconoPalomita tamano={16} /> : c.ordenAtaque}
                </span>
                <span className="ataque__textos">
                  <span className="solo-lector">{c.ordenAtaque}. </span>
                  <strong>{c.titulo}</strong>
                  <span className="ataque__quien" style={{ color: tonoDeTexto(ELENCO[c.hormiga].color) }}>
                    {ELENCO[c.hormiga].nombre}
                  </span>
                </span>
                <InsigniaCamara camara={c} chica />
                <IconoSiguiente tamano={18} className="ataque__flecha" />
              </button>
            </li>
          );
        })}
      </ol>
      {camaras.length > VISIBLES && (
        <button type="button" className="boton boton--fantasma resumen__mas" onClick={() => setTodas((t) => !t)} aria-expanded={todas}>
          {todas ? 'Ver solo las primeras' : `Ver las ${camaras.length - VISIBLES} restantes`}
        </button>
      )}
    </section>
  );
}

/* ───────────── Alertas de riesgo ───────────── */

function Alertas({ alertas, camaras }: { alertas: Alerta[]; camaras: Camara[] }) {
  const id = useId();
  if (alertas.length === 0) {
    return (
      <p className="resumen__sin-alertas">
        <IconoEscudo tamano={18} />
        No encontramos alertas de riesgo.
      </p>
    );
  }
  return (
    <section className="alertas-riesgo" aria-labelledby={id}>
      <h3 className="alertas-riesgo__titulo" id={id}>
        <span className="alertas-riesgo__escudo" aria-hidden="true">
          <IconoEscudo tamano={20} />
        </span>
        Alertas de riesgo
      </h3>
      <ul className="alertas-riesgo__lista">
        {alertas.map((a) => {
          const camara = a.camaraId ? camaras.find((c) => c.id === a.camaraId) : null;
          return (
            <li key={a.id} className="alerta-riesgo">
              <strong>{a.titulo}</strong>
              <p>{a.texto}</p>
              {(camara || a.fuenteUrl) && (
                <div className="alerta-riesgo__botones">
                  {camara && (
                    <button type="button" className="boton boton--chico" onClick={() => vista.abrirCamara(camara.id)}>
                      Ver cómo arreglarlo
                    </button>
                  )}
                  {a.fuenteUrl && (
                    <button type="button" className="boton boton--chico boton--fantasma" onClick={() => plataforma.abrirEnlace(a.fuenteUrl!)}>
                      Ver la fuente
                      <IconoExterno tamano={15} />
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ───────────── Competidores ───────────── */

function Competidores({ competidores }: { competidores: Competidor[] }) {
  const id = useId();
  if (competidores.length === 0) return null;
  return (
    <section className="resumen-seccion" aria-labelledby={id}>
      <h3 className="bloque-ficha__titulo" id={id}>
        Cómo vas contra tu competencia
      </h3>
      <p className="nota-suave">Solo con lo que ellos muestran en público, con su fuente.</p>
      <ul className="competidores">
        {competidores.slice(0, 3).map((c) => (
          <li key={c.id} className="competidor">
            <div className="competidor__cabeza">
              <span className="competidor__inicial" aria-hidden="true">
                {Array.from(c.nombre.trim())[0]?.toUpperCase()}
              </span>
              <span className="competidor__textos">
                <strong>{c.nombre}</strong>
                <span>{c.descripcion}</span>
              </span>
            </div>
            {c.comparativa.length > 0 && (
              <table className="comparativa">
                <caption className="solo-lector">Comparación con {c.nombre}</caption>
                <thead>
                  <tr>
                    <th scope="col">
                      <span className="solo-lector">Qué</span>
                    </th>
                    <th scope="col">Ellos</th>
                    <th scope="col">Tú</th>
                  </tr>
                </thead>
                <tbody>
                  {c.comparativa.map((f, i) => (
                    <tr key={i}>
                      <th scope="row">{f.aspecto}</th>
                      <td>{f.ellos}</td>
                      <td className="comparativa__tu">{f.tu}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="competidor__botones">
              {c.url && (
                <button type="button" className="boton boton--chico boton--suave" onClick={() => plataforma.abrirEnlace(c.url!)}>
                  Ver su página
                  <IconoExterno tamano={15} />
                </button>
              )}
              <button type="button" className="boton boton--chico boton--fantasma" onClick={() => plataforma.abrirEnlace(c.fuenteUrl)}>
                Fuente: {urlCorta(c.fuenteUrl, 26)}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ───────────── Esto lo ve un asesor ───────────── */

function Asesor({ items, contacto }: { items: AsesorItem[]; contacto: CierreResumen['contactoAsesor'] }) {
  const id = useId();
  if (items.length === 0 && !contacto) return null;
  return (
    <section className="asesor" aria-labelledby={id}>
      <h3 className="asesor__titulo" id={id}>
        <span className="asesor__icono" aria-hidden="true">
          <IconoAsesor tamano={20} />
        </span>
        Esto lo ve un asesor de Punto Empresarios
      </h3>
      <p className="asesor__nota">Son temas que se resuelven mejor platicando con una persona. Aquí te los dejamos anotados.</p>
      {items.length > 0 && (
        <ul className="asesor__lista">
          {items.map((a) => (
            <li key={a.id}>
              <strong>{a.tema}</strong>
              <span>{a.nota}</span>
            </li>
          ))}
        </ul>
      )}
      {contacto && (
        <button type="button" className="boton asesor__boton" onClick={() => plataforma.abrirEnlace(contacto.url)}>
          {contacto.texto}
          <IconoExterno tamano={16} />
        </button>
      )}
    </section>
  );
}

/* ───────────── Botones finales ───────────── */

/**
 * Liga privada para volver a este negocio desde el calendario (H-31). Solo en la web publicada (https): en
 * el panel de Deska se vuelve desde Deska y en pruebas locales la dirección no le serviría a nadie.
 */
function ligaParaVolver(id: string): string | null {
  const origen = globalThis.location?.origin ?? '';
  if (plataforma.nombre !== 'web' || !/^https:\/\//.test(origen)) return null;
  return `${origen}/?n=${encodeURIComponent(id)}`;
}

function Finales({ negocio, id }: { negocio: string; id: string }) {
  const [paquete, setPaquete] = useState<'listo' | 'armando' | 'hecho' | 'vacio'>('listo');
  const [revision, setRevision] = useState<'listo' | 'hecho' | 'fallo'>('listo');

  async function descargarPaquete() {
    setPaquete('armando');
    const ok = await acciones.descargarPaquete();
    setPaquete(ok ? 'hecho' : 'vacio');
  }

  async function programarRevision() {
    try {
      const ics = calendarioRevision({ negocio, direccion: ligaParaVolver(id) });
      await plataforma.guardarArchivo(new Blob([ics], { type: 'text/calendar;charset=utf-8' }), `revision-mensual-${nombreArchivo(negocio)}.ics`);
      setRevision('hecho');
    } catch {
      setRevision('fallo');
    }
  }

  return (
    <section className="finales" aria-label="Llévatelo">
      <button type="button" className="boton boton--principal boton--grande boton--ancho" onClick={descargarPaquete} disabled={paquete === 'armando'}>
        <IconoCaja tamano={20} />
        <span aria-live="polite">{paquete === 'armando' ? 'Armando tu paquete…' : paquete === 'hecho' ? 'Descargar otra vez mi paquete' : 'Descargar todo mi paquete'}</span>
      </button>
      {paquete === 'hecho' && <p className="finales__nota">Listo: revisa tus descargas. Ahí viene todo lo que te dejamos hecho, en una carpeta por hormiguita.</p>}
      {paquete === 'vacio' && <p className="finales__nota">Todavía no hay nada listo para llevarte. Aprueba alguna solución y vuelve a intentarlo.</p>}
      <button type="button" className="boton boton--suave boton--grande boton--ancho" onClick={programarRevision}>
        <IconoCalendario tamano={20} />
        Programar revisión mensual
      </button>
      {revision === 'hecho' && (
        <p className="finales__nota">
          Listo: abre el archivo que se descargó y agrégalo a tu calendario. Te avisa cada mes
          {ligaParaVolver(id) ? ' y trae tu liga privada para volver a tu negocio (no la compartas).' : '.'}
        </p>
      )}
      {revision === 'fallo' && <p className="finales__nota">No se pudo guardar esta vez. Inténtalo otra vez en un momento.</p>}
    </section>
  );
}

/* ───────────── Revisar otro negocio (con confirmación dentro del resumen) ───────────── */

function OtroNegocio({ negocio }: { negocio: string }) {
  const [confirmar, setConfirmar] = useState(false);
  if (!confirmar) {
    return (
      <button type="button" className="boton boton--fantasma resumen__otro" onClick={() => setConfirmar(true)}>
        Revisar otro negocio
      </button>
    );
  }
  return (
    <div className="confirmar confirmar--neutro" role="group" aria-label="Revisar otro negocio">
      <p className="confirmar__titulo">¿Empezamos con otro negocio?</p>
      <p className="confirmar__texto">Antes, descarga tu paquete de {negocio} para llevarte todo lo que ya está hecho.</p>
      <div className="confirmar__botones">
        <button type="button" className="boton boton--principal" onClick={() => void acciones.empezarDeNuevo()}>
          Sí, empezar otro
        </button>
        <button type="button" className="boton boton--fantasma" onClick={() => setConfirmar(false)}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
