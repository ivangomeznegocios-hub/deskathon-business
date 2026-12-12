/**
 * Resumen (escena 6): calificación Antes → Ahora con desglose por hormiguita, palabras de la Gerenta, "¿Qué
 * sigue?" (seguir con las hormiguitas, hablar con una persona, programar la próxima revisión), la descarga de
 * UNA sola página con todo, orden de ataque, alertas, competencia y "Esto lo ve un asesor".
 * El resumen no es el final: invita a seguir y deja a la mano a cada hormiguita.
 * Al abrirlo pide el cierre a la Gerenta si aún no existe.
 */
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import {
  ELENCO,
  HORMIGAS,
  RAMAS,
  type Alerta,
  type AsesorItem,
  type Camara,
  type CierreResumen,
  type ClaveHormiga,
  type Competidor,
  type EstadoNegocio,
} from '../../../shared/contrato';
import { ordenDeAtaque } from '../../../shared/reductor';
import { acciones, urlPropia, useEstado, vista } from '../estado';
import { RetratoHormiga } from '../hormiguero';
import { plataforma } from '../plataforma';
import { CabezaPanel, Panel } from '../trabajo/Panel';
import { fechaCorta, nombreArchivo, urlCorta } from '../ui/formato';
import { IconoAsesor, IconoCalendario, IconoDescargar, IconoEscudo, IconoExterno, IconoPalomita, IconoSiguiente } from '../ui/iconos';
import { InsigniaCamara } from '../ui/Insignias';
import { Trabajando } from '../ui/Trabajando';
import { tonoDeTexto } from '../ui/color';
import { balance, fraseBalance, ventaja, TEXTO_VENTAJA } from './competencia';
import { armarPaginaResumen } from './pagina';
import { PLAZOS, claveMemoria, diasQueFaltan, enlaceGoogle, enlaceOutlook, fechaLarga, fechaRevision, normalizarFecha, type Plazo } from './seguimiento';

export function Resumen({ amplio }: { amplio: boolean }) {
  const estado = useEstado();
  const pedido = useRef(false);
  const etapa = estado?.negocio.etapa;
  const sinCierre = !!estado && estado.cierre === null;
  const revision = useProximaRevision(estado);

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
      <QueSigue estado={estado} revision={revision} />
      <Descargar estado={estado} proximaRevision={revision.fecha} />
      <Competidores competidores={estado.competidores} />
      <OrdenDeAtaque camaras={ordenDeAtaque(estado)} />
      <Alertas alertas={estado.alertas} camaras={estado.camaras} />
      <Asesor items={estado.asesor} />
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
          <span className="nota-final__de">de 100</span>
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

/* ───────────── Liga privada para volver ───────────── */

/**
 * Liga privada para volver a este negocio (H-31). Solo si es una dirección https que sirva desde otro lugar:
 * la web publicada, o el servidor del panel de Deska. En pruebas locales no le serviría a nadie.
 */
function ligaParaVolver(id: string): string | null {
  const origen = plataforma.nombre === 'web' ? (globalThis.location?.origin ?? '') : plataforma.origenApi;
  if (!/^https:\/\/[^/]+$/.test(origen)) return null;
  return `${origen}/?n=${encodeURIComponent(id)}`;
}

/* ───────────── Próxima revisión (acuerdo F) ───────────── */

interface Revision {
  fecha: string | null;
  guardando: boolean;
  fallo: boolean;
  programar(fecha: string | null): Promise<void>;
}

/** La fecha guardada en el servidor (`Negocio.proximaRevision`); los negocios de antes no traen el campo. */
function fechaDelEstado(estado: EstadoNegocio | null): string | null {
  return normalizarFecha(estado?.negocio.proximaRevision ?? null);
}

function useProximaRevision(estado: EstadoNegocio | null): Revision {
  const id = estado?.negocio.id ?? null;
  const delEstado = fechaDelEstado(estado);
  const [local, setLocal] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    if (!id) return;
    let vivo = true;
    void plataforma
      .leer(claveMemoria(id))
      .then((v) => {
        if (vivo) setLocal(normalizarFecha(v));
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [id]);

  async function programar(fecha: string | null) {
    if (!id) return;
    setGuardando(true);
    setFallo(false);
    setLocal(fecha);
    try {
      // Se guarda en el servidor (acuerdo F); la memoria local es solo el respaldo de este equipo.
      const ok = await acciones.programarRevision(fecha);
      await plataforma.guardar(claveMemoria(id), fecha).catch(() => undefined);
      if (!ok) setFallo(true);
    } catch {
      setFallo(true);
    } finally {
      setGuardando(false);
    }
  }

  return { fecha: delEstado ?? local, guardando, fallo, programar };
}

/* ───────────── ¿Qué sigue? ───────────── */

function QueSigue({ estado, revision }: { estado: EstadoNegocio; revision: Revision }) {
  const id = useId();
  const activas = RAMAS.filter((r) => estado.hormigas.find((h) => h.clave === r)?.activada);
  const contacto = estado.cierre?.contactoAsesor ?? null;

  return (
    <section className="sigue" aria-labelledby={id}>
      <h3 className="sigue__titulo" id={id}>
        ¿Qué sigue?
      </h3>
      <p className="sigue__intro">Esto no se acaba aquí: tus hormiguitas siguen disponibles para pedirles más, mejorar lo que ya hicieron o empezar algo nuevo.</p>

      <div className="sigue__bloque">
        <button type="button" className="boton boton--principal boton--grande boton--ancho" onClick={() => vista.cerrarResumen()}>
          Seguir trabajando con mis hormiguitas
        </button>
        {activas.length > 0 && (
          <ul className="sigue__equipo" aria-label="Pídele más a cada hormiguita">
            {activas.map((r) => {
              const e = ELENCO[r];
              const camaras = estado.camaras.filter((c) => c.hormiga === r);
              const hechas = camaras.filter((c) => c.estado === 'listo').length;
              const porVer = camaras.filter((c) => c.estado === 'esperando_visto_bueno').length;
              const tuyas = (estado.tareas ?? []).filter((t) => t.hormiga === r && (t.estado === 'pendiente' || t.estado === 'despues')).length;
              return (
                <li key={r} className="sigue__hormiga" style={{ '--color-hormiga': e.color } as CSSProperties}>
                  <RetratoHormiga clave={r} tamano={36} etiqueta="" />
                  <span className="sigue__nombre">
                    <strong>{e.nombre}</strong>
                    <span>
                      {hechas} de {camaras.length} terminadas{porVer > 0 ? ` · ${porVer} para ver` : ''}{tuyas > 0 ? ` · ${tuyas} ${tuyas === 1 ? 'tarea tuya' : 'tareas tuyas'}` : ''}
                    </span>
                  </span>
                  <button type="button" className="boton boton--chico boton--suave" onClick={() => vista.abrirHormiga(r)} aria-label={`Pídele más a ${e.nombre}`}>
                    Pídele más
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {contacto && (
        <div className="sigue__bloque">
          <button type="button" className="boton boton--grande boton--ancho sigue__asesor" onClick={() => plataforma.abrirEnlace(contacto.url)}>
            <IconoAsesor tamano={20} />
            Hablar con una persona de Punto Empresarios
            <IconoExterno tamano={16} />
          </button>

        </div>
      )}

      <ProximaRevision negocio={estado.negocio.nombre || 'mi negocio'} id={estado.negocio.id} revision={revision} />
    </section>
  );
}

function ProximaRevision({ negocio, id, revision }: { negocio: string; id: string; revision: Revision }) {
  const [cambiar, setCambiar] = useState(false);
  const fecha = revision.fecha;
  const faltan = fecha ? diasQueFaltan(fecha, new Date()) : null;
  const elegir = !fecha || cambiar;

  return (
    <div className="sigue__bloque revision" role="group" aria-label="Programar mi próxima revisión">
      <p className="revision__titulo">
        <IconoCalendario tamano={20} />
        Programar mi próxima revisión
      </p>
      {elegir ? (
        <div className="revision__plazos">
          {PLAZOS.map((p) => (
            <button
              key={p.dias}
              type="button"
              className="boton boton--suave"
              disabled={revision.guardando}
              onClick={() => {
                setCambiar(false);
                void revision.programar(fechaRevision(new Date(), p.dias as Plazo));
              }}
            >
              {p.texto}
            </button>
          ))}
          {fecha && (
            <button type="button" className="boton boton--fantasma" onClick={() => setCambiar(false)}>
              Dejarla como estaba
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="revision__fecha" aria-live="polite">
            Tu próxima revisión: <strong>{fechaLarga(fecha)}</strong>
            {faltan !== null && faltan >= 0 && <span> ({faltan === 0 ? 'hoy' : faltan === 1 ? 'mañana' : `en ${faltan} días`})</span>}
          </p>
          <div className="revision__plazos">
            <button type="button" className="boton boton--chico" onClick={() => plataforma.abrirEnlace(enlaceGoogle({ negocio, fecha, liga: ligaParaVolver(id) }))}>
              Agregar a mi calendario de Google
              <IconoExterno tamano={15} />
            </button>
            <button type="button" className="boton boton--chico" onClick={() => plataforma.abrirEnlace(enlaceOutlook({ negocio, fecha, liga: ligaParaVolver(id) }))}>
              Agregar a Outlook
              <IconoExterno tamano={15} />
            </button>
            <button type="button" className="boton boton--chico boton--fantasma" onClick={() => setCambiar(true)}>
              Cambiar la fecha
            </button>
          </div>
        </>
      )}
      <p className="sigue__nota">
        No te mandamos recordatorios por nuestra cuenta: la fecha queda guardada aquí y en tu calendario si la agregas.
        {revision.fallo && ' Esta vez no se pudo guardar; inténtalo otra vez en un momento.'}
      </p>
    </div>
  );
}

/* ───────────── Descargar mi resumen (una sola página) ───────────── */

/** Dirección completa para el archivo descargado: http(s) o imagen incrustada; nada más. */
function absoluta(ruta: string | null | undefined): string | null {
  const u = urlPropia(ruta);
  if (!u) return null;
  if (/^data:image\//i.test(u)) return u;
  try {
    const x = new URL(u, globalThis.location?.href);
    return /^https?:$/.test(x.protocol) ? x.href : null;
  } catch {
    return null;
  }
}

function Descargar({ estado, proximaRevision }: { estado: EstadoNegocio; proximaRevision: string | null }) {
  const retratos = useRef<HTMLDivElement>(null);
  const [paso, setPaso] = useState<'listo' | 'armando' | 'hecho' | 'fallo'>('listo');

  async function descargar() {
    setPaso('armando');
    try {
      const svgs: Partial<Record<ClaveHormiga, string>> = {};
      retratos.current?.querySelectorAll<HTMLElement>('[data-clave]').forEach((el) => {
        svgs[el.dataset.clave as ClaveHormiga] = el.innerHTML;
      });
      const html = armarPaginaResumen({
        estado,
        generadoEn: new Date(),
        liga: ligaParaVolver(estado.negocio.id),
        proximaRevision,
        retratos: svgs,
        url: absoluta,
      });
      const nombre = `resumen-${nombreArchivo(estado.negocio.nombre || 'mi-negocio')}.html`;
      await plataforma.guardarArchivo(new Blob([html], { type: 'text/html;charset=utf-8' }), nombre);
      setPaso('hecho');
    } catch {
      setPaso('fallo');
    }
  }

  return (
    <section className="finales" aria-label="Llévate tu resumen">
      <button type="button" className="boton boton--grande boton--ancho" onClick={descargar} disabled={paso === 'armando'}>
        <IconoDescargar tamano={20} />
        <span aria-live="polite">{paso === 'armando' ? 'Armando tu resumen…' : paso === 'hecho' ? 'Descargar otra vez mi resumen' : 'Descargar mi resumen'}</span>
      </button>
      {paso === 'hecho' && <p className="finales__nota">Listo: revisa tus descargas. Es una sola página: ábrela en tu navegador y, si quieres, imprímela o guárdala como PDF con su botón.</p>}
      {paso === 'listo' && <p className="finales__nota">Una sola página con todo esto, que puedes ver sin internet, imprimir o guardar como PDF.</p>}
      {paso === 'fallo' && <p className="finales__nota">No se pudo guardar esta vez. Inténtalo otra vez en un momento.</p>}
      {/* Retratos para la página descargada (mismos dibujos, sin animación). */}
      <div ref={retratos} hidden aria-hidden="true">
        {HORMIGAS.map((c) => (
          <span key={c} data-clave={c}>
            <RetratoHormiga clave={c} tamano={52} etiqueta="" />
          </span>
        ))}
      </div>
    </section>
  );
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
                    Con {ELENCO[c.hormiga].nombre}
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
                      Arreglarlo con {ELENCO[camara.hormiga].nombre}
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

/* ───────────── Competencia: una tarjeta por competidor ───────────── */

function Competidores({ competidores }: { competidores: Competidor[] }) {
  const id = useId();
  if (competidores.length === 0) return null;
  return (
    <section className="resumen-seccion" aria-labelledby={id}>
      <h3 className="bloque-ficha__titulo" id={id}>
        Cómo vas contra tu competencia
      </h3>
      <p className="nota-suave">Solo con lo que ellos muestran en público, con su fuente. Si quieres que revisemos a otro, pídeselo a Visibilidad.</p>
      <ul className="competidores">
        {competidores.slice(0, 3).map((c) => {
          const frase = fraseBalance(balance(c));

          return (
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
              {frase && <p className="competidor__balance">{frase}</p>}
              {c.comparativa.length > 0 && (
                <ul className="versus" aria-label={`Comparación con ${c.nombre}`}>
                  {c.comparativa.map((f, i) => {
                    const v = ventaja(f);
                    return (
                      <li key={i} className={`versus__fila ${v ? `versus__fila--${v}` : ''}`}>
                        <span className="versus__aspecto">
                          {f.aspecto}
                          {v && <span className="versus__ventaja">{TEXTO_VENTAJA[v]}</span>}
                        </span>
                        <span className="versus__lado">
                          <span className="versus__quien">Ellos</span>
                          {f.ellos}
                        </span>
                        <span className="versus__lado versus__lado--tu">
                          <span className="versus__quien">Tú</span>
                          {f.tu}
                        </span>
                      </li>
                    );
                  })}
                </ul>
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
          );
        })}
      </ul>
    </section>
  );
}

/* ───────────── Esto lo ve un asesor ───────────── */

function Asesor({ items }: { items: AsesorItem[] }) {
  const id = useId();
  if (items.length === 0) return null;
  return (
    <section className="asesor" aria-labelledby={id}>
      <h3 className="asesor__titulo" id={id}>
        <span className="asesor__icono" aria-hidden="true">
          <IconoAsesor tamano={20} />
        </span>
        Esto lo ve un asesor de Punto Empresarios
      </h3>
      <p className="asesor__nota">Son temas que se resuelven mejor platicando con una persona. Aquí te los dejamos anotados.</p>
      <ul className="asesor__lista">
        {items.map((a) => (
          <li key={a.id}>
            <strong>{a.tema}</strong>
            <span>{a.nota}</span>
          </li>
        ))}
      </ul>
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
      <p className="confirmar__texto">Antes, descarga tu resumen de {negocio} para llevarte todo lo que ya está hecho.</p>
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
