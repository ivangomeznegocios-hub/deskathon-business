/**
 * Ficha de una cámara: siempre los mismos 4 bloques (documento visual, escena 5).
 *   1. Encabezado: retrato + nombre del elemento + insignia de semáforo (forma + color + texto).
 *   2. Qué encontramos, con su evidencia (fuente, fecha, cita, captura, enlace).
 *   3. Tu solución ya hecha: el dibujante genérico de bloques.
 *   4. Acciones claras.   + La plática con esa hormiguita (mismo componente, con camaraId).
 */
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ELENCO, type Camara, type Entregable, type Evidencia, type Hallazgo, type PeticionDueno } from '../../../shared/contrato';
import { entregableDe, hallazgosDe } from '../../../shared/reductor';
import { acciones, urlPropia, useEstado, vista } from '../estado';
import { plataforma } from '../plataforma';
import { Peticion, Platica } from '../platica/Platica';
import { Redactor } from '../platica/Redactor';
import { BotonCopiar } from '../ui/Copiar';
import { fechaCorta, listaHumana, urlCorta } from '../ui/formato';
import { IconoDescargar, IconoEstrella, IconoExterno, IconoLupa, IconoPalomita, IconoPausa, IconoPlay, IconoRehacer } from '../ui/iconos';
import { Imagen } from '../ui/Imagen';
import { FormaSemaforo, InsigniaCamara, InsigniaSemaforo } from '../ui/Insignias';
import { Trabajando } from '../ui/Trabajando';
import { Bloques, faltaElegir } from './bloques/Bloques';
import { descargarSolucion, direccionCompleta } from './descargas';
import { usePospuestas } from './memoria';
import { CabezaPanel, Panel } from './Panel';

const EN_OBRA = new Set<Entregable['estado']>(['pendiente', 'construyendo', 'en_revision']);

export function Ficha({ camara, amplio }: { camara: Camara; amplio: boolean }) {
  const estado = useEstado();
  if (!estado) return null;
  const entregable = entregableDe(estado, camara);
  const hallazgos = hallazgosDe(estado, camara.id);
  const elenco = ELENCO[camara.hormiga];
  const companeras = entregable ? estado.camaras.filter((c) => c.entregableId === entregable.id && c.id !== camara.id) : [];

  return (
    <Panel
      etiqueta={`Ficha: ${camara.titulo}`}
      clave={`camara-${camara.id}`}
      color={elenco.color}
      cabeza={
        <CabezaPanel
          clave={camara.hormiga}
          titulo={camara.titulo}
          subtitulo={<EstadoFicha camara={camara} entregable={entregable} />}
          atras={{ texto: elenco.nombre, alTocar: () => vista.abrirHormiga(camara.hormiga) }}
          alCerrar={() => vista.cerrar()}
          textoCerrar={amplio ? 'Cerrar la ficha y volver con la Gerenta' : 'Bajar el cajón'}
        />
      }
    >
      <QueEncontramos camara={camara} hallazgos={hallazgos} />
      <TuSolucion camara={camara} entregable={entregable} companeras={companeras} negocio={estado.negocio.nombre} />
      <Acciones camara={camara} entregable={entregable} negocio={estado.negocio.nombre} />
      <section className="bloque-ficha" aria-labelledby={`platica-ficha-${camara.id}`}>
        <h3 className="bloque-ficha__titulo" id={`platica-ficha-${camara.id}`}>
          Plática con {elenco.nombre}
        </h3>
        <Platica hilo={camara.hormiga} camaraId={camara.id} compacta />
        <Redactor hilo={camara.hormiga} camaraId={camara.id} invitacion={`Pídele a ${elenco.nombre} un ajuste o mándale una foto…`} />
      </section>
    </Panel>
  );
}

/* ───────────── 1 · Encabezado ───────────── */

function EstadoFicha({ camara, entregable }: { camara: Camara; entregable: Entregable | null }) {
  const publicado = entregable?.estado === 'publicado';
  // H-19 · Ya resuelta: el semáforo dice lo que había ("Antes: Falta"); el gris (no se pudo medir) ya no se
  // muestra, porque la solución quedó de todos modos.
  const resuelta = camara.estado === 'listo' || publicado || entregable?.estado === 'aprobado';
  const semaforo = camara.semaforo && !(resuelta && camara.semaforo === 'gris') ? camara.semaforo : null;
  return (
    <span className="ficha__estado">
      {semaforo && <InsigniaSemaforo semaforo={semaforo} chica antes={resuelta && semaforo !== 'verde'} />}
      {(!camara.semaforo || camara.estado !== 'semaforo') &&
        (publicado ? (
          <span className="insignia insignia--verde insignia--chica">
            <IconoEstrella tamano={13} />
            Publicado
          </span>
        ) : (
          <InsigniaCamara camara={camara} chica />
        ))}
    </span>
  );
}

/* ───────────── 2 · Qué encontramos ───────────── */

const PIDE_CAPTURA: PeticionDueno = {
  tipo: 'captura',
  texto: 'No pudimos verlo por nuestra cuenta. Si nos mandas una captura de pantalla, lo revisamos con eso.',
};

function QueEncontramos({ camara, hallazgos }: { camara: Camara; hallazgos: Hallazgo[] }) {
  const id = useId();
  const pospuestas = usePospuestas();
  const nombre = ELENCO[camara.hormiga].nombre;
  const pide = camara.estado === 'omitido' ? null : (camara.necesita ?? (camara.semaforo === 'gris' ? PIDE_CAPTURA : null));
  // Sin `necesita` la petición es de la pantalla (cámara en gris): su "Después" no toca al servidor, y si ya
  // la dejó para después o la solución ya quedó, se recuerda sin insistir.
  const local = !camara.necesita;
  const calma = local && (pospuestas.has(camara.id) || camara.estado === 'listo');

  let contenido;
  if (camara.estado === 'por_revisar') {
    contenido = <p className="ficha__nota">Todavía no le toca. {nombre} la revisa en cuanto termine lo que está haciendo.</p>;
  } else if (camara.estado === 'revisando' && hallazgos.length === 0) {
    contenido = <Trabajando clave={camara.hormiga} texto={camara.etiqueta ?? 'Revisando con calma'} progreso={camara.progreso} />;
  } else if (hallazgos.length > 0) {
    contenido = (
      <ul className="hallazgos">
        {hallazgos.map((h) => (
          <HallazgoFicha key={h.id} h={h} />
        ))}
      </ul>
    );
  } else if (camara.porque) {
    contenido = <p className="ficha__texto">{camara.porque}</p>;
  } else {
    contenido = <p className="ficha__nota">Aquí va a aparecer lo que {nombre} encuentre, con su fuente.</p>;
  }

  return (
    <section className="bloque-ficha" aria-labelledby={id}>
      <h3 className="bloque-ficha__titulo" id={id}>
        Qué encontramos
      </h3>
      {contenido}
      {pide && <Peticion key={local ? 'local' : 'servidor'} pide={pide} hilo={camara.hormiga} camaraId={camara.id} activa local={local} pospuesta={calma} />}
    </section>
  );
}

function HallazgoFicha({ h }: { h: Hallazgo }) {
  return (
    <li className={`hallazgo hallazgo--${h.semaforo}`}>
      <div className="hallazgo__cabeza">
        <FormaSemaforo semaforo={h.semaforo} tamano={22} conNombre />
        <p className="hallazgo__resumen">{h.resumen}</p>
      </div>
      {h.detalle && <p className="hallazgo__detalle">{h.detalle}</p>}
      {h.evidencias.length > 0 && (
        <ul className="evidencias" aria-label="De dónde lo sacamos">
          {h.evidencias.map((e) => (
            <EvidenciaFicha key={e.id} e={e} />
          ))}
        </ul>
      )}
    </li>
  );
}

const ORIGEN: Record<Evidencia['tipo'], string> = {
  enlace: 'Lo leímos en',
  captura: 'Captura de',
  dato_del_dueno: 'Dato tuyo',
  medicion: 'Lo medimos en',
};

function EvidenciaFicha({ e }: { e: Evidencia }) {
  const fecha = fechaCorta(e.tomadoEn);
  const fuente = e.tipo === 'dato_del_dueno' ? e.fuente || ORIGEN.dato_del_dueno : `${ORIGEN[e.tipo]} ${e.fuente}`;
  return (
    <li className="evidencia">
      <p className="evidencia__fuente">
        <IconoLupa tamano={15} />
        <span>
          {fuente}
          {fecha && (
            <>
              {' · '}
              <time dateTime={e.tomadoEn}>{fecha}</time>
            </>
          )}
        </span>
      </p>
      {e.cita && <blockquote className="evidencia__cita">“{e.cita}”</blockquote>}
      {e.archivoUrl && (
        <div className="evidencia__captura">
          <Imagen src={e.archivoUrl} alt={`Captura: ${e.fuente}`} />
        </div>
      )}
      {e.url && (
        <button type="button" className="boton boton--chico boton--fantasma evidencia__enlace" onClick={() => plataforma.abrirEnlace(e.url!)}>
          Ver la fuente
          <span className="evidencia__direccion">{urlCorta(e.url, 30)}</span>
          <IconoExterno tamano={15} />
        </button>
      )}
    </li>
  );
}

/* ───────────── 3 · Tu solución ya hecha ───────────── */

interface PropsSolucion {
  camara: Camara;
  entregable: Entregable | null;
  companeras: Camara[];
  negocio: string | null;
}

function TuSolucion({ camara, entregable, companeras, negocio }: PropsSolucion) {
  const id = useId();
  const nombre = ELENCO[camara.hormiga].nombre;
  const enObra = camara.estado === 'construyendo' || (!!entregable && EN_OBRA.has(entregable.estado));
  const puedeElegir = !!entregable && (entregable.estado === 'listo' || entregable.estado === 'aprobado') && camara.estado !== 'omitido';

  let contenido;
  if (enObra) {
    const otraVersion = !!entregable && entregable.version > 0;
    contenido = (
      <>
        <Trabajando
          clave={camara.hormiga}
          texto={camara.etiqueta ?? (entregable?.estado === 'en_revision' ? 'Revisando que quede perfecto' : otraVersion ? 'Haciendo una versión nueva' : 'Preparando tu solución')}
          progreso={camara.progreso}
        />
        <p className="ficha__nota">
          {otraVersion ? `Está haciendo la versión ${entregable!.version + 1}.` : 'Cuando esté lista, aparece aquí.'} Mientras, puedes ver a las demás hormiguitas.
        </p>
      </>
    );
  } else if (entregable && entregable.vista.length > 0) {
    contenido = (
      <>
        {companeras.length > 0 && (
          <p className="ficha__compartida">
            Esta misma solución también resuelve: {listaHumana(companeras.map((c) => `«${c.titulo}»`))}.
          </p>
        )}
        <Bloques
          bloques={entregable.vista}
          llave={`${entregable.id}:${entregable.version}`}
          contexto={{
            negocio,
            alElegir: puedeElegir ? (opcion) => void acciones.accionEntregable(entregable.id, { accion: 'elegir', opcion }) : undefined,
            publicadoUrl: entregable.estado === 'publicado' ? entregable.publicadoUrl : null,
          }}
        />
        <Version entregable={entregable} />
      </>
    );
  } else if (camara.semaforo === 'verde') {
    contenido = (
      <p className="ficha__bien">
        <IconoPalomita tamano={18} />
        Esto ya está bien. No hace falta cambiar nada.
      </p>
    );
  } else if (camara.estado === 'por_revisar' || camara.estado === 'revisando') {
    contenido = <p className="ficha__nota">Cuando {nombre} termine de revisar, aquí aparece tu solución ya hecha.</p>;
  } else if (camara.estado === 'omitido') {
    contenido = <p className="ficha__nota">Lo dejaste para después. Aquí se queda guardado para cuando quieras.</p>;
  } else {
    contenido = <p className="ficha__nota">{nombre} todavía no prepara una solución para esto.</p>;
  }

  return (
    <section className="bloque-ficha bloque-ficha--solucion" aria-labelledby={id}>
      <h3 className="bloque-ficha__titulo" id={id}>
        Tu solución ya hecha
      </h3>
      {contenido}
    </section>
  );
}

/**
 * H-16 · Huella del contenido de cada versión que se vio en esta visita (sin direcciones de archivos, que
 * cambian aunque el contenido sea el mismo). Si la versión nueva salió igual a la anterior, se dice.
 */
const huellas = new Map<string, Map<number, string>>();

function salioIgual(e: Entregable): boolean {
  if (e.estado !== 'listo' && e.estado !== 'aprobado' && e.estado !== 'publicado') return false;
  let porVersion = huellas.get(e.id);
  if (!porVersion) huellas.set(e.id, (porVersion = new Map()));
  const huella = JSON.stringify(e.vista, (k, v) => (/url$/i.test(k) ? undefined : v));
  porVersion.set(e.version, huella);
  return porVersion.get(e.version - 1) === huella;
}

function Version({ entregable }: { entregable: Entregable }) {
  const vigente = entregable.versiones.find((v) => v.numero === entregable.version);
  const igual = salioIgual(entregable);
  if (entregable.version <= 1 && !vigente?.comentarioDueno) return null;
  const nombre = ELENCO[entregable.hormiga]?.nombre ?? 'tu hormiguita';
  return (
    <>
      <p className="ficha__version">
        Versión {entregable.version}
        {vigente?.comentarioDueno ? <> · con lo que pediste: “{vigente.comentarioDueno}”</> : null}
      </p>
      {igual && (
        <p className="ficha__version ficha__version--igual" role="status">
          Esta versión quedó igual a la anterior. Si quieres otro cambio, cuéntaselo a {nombre} con otras palabras en su plática.
        </p>
      )}
    </>
  );
}

/* ───────────── 4 · Acciones ───────────── */

function Acciones({ camara, entregable, negocio }: { camara: Camara; entregable: Entregable | null; negocio: string | null }) {
  const id = useId();
  const caja = useRef<HTMLElement>(null);
  const [enviando, setEnviando] = useState<string | null>(null);
  const [rehacer, setRehacer] = useState(false);
  const [comentario, setComentario] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const [descarga, setDescarga] = useState<'listo' | 'bajando' | 'hecho' | 'fallo'>('listo');
  // La versión también cuenta: con el servidor real la versión nueva puede llegar de golpe (sin que se vea
  // el "construyendo" de en medio) y aun así hay que cerrar lo que estaba abierto.
  const fase = camara.estado === 'omitido' ? 'omitido' : `${entregable?.estado ?? camara.estado}:${entregable?.version ?? 0}`;
  const anterior = useRef(fase);

  // Cambió la fase (aprobó, se rehízo, se publicó): se limpian los pasos abiertos y, si el foco se
  // quedó en un botón que ya no existe, pasa al primer botón de las acciones nuevas.
  useEffect(() => {
    if (anterior.current === fase) return;
    const versionNueva = anterior.current.split(':')[1] !== fase.split(':')[1];
    anterior.current = fase;
    setEnviando(null);
    setRehacer(false);
    setConfirmar(false);
    setDescarga('listo');
    if (versionNueva) setComentario('');
    const activo = document.activeElement;
    if (!activo || activo === document.body) caja.current?.querySelector<HTMLElement>('button:not(:disabled)')?.focus({ preventScroll: true });
  }, [fase]);

  async function hacer(clave: string, accion: () => Promise<void>) {
    setEnviando(clave);
    try {
      await accion();
    } finally {
      setEnviando((actual) => (actual === clave ? null : actual));
    }
  }

  const despues = () =>
    hacer('despues', () => (entregable && !EN_OBRA.has(entregable.estado) ? acciones.accionEntregable(entregable.id, { accion: 'despues' }) : acciones.accionCamara(camara.id, { accion: 'omitir' })));

  const retomar = () =>
    hacer('retomar', () => (entregable ? acciones.accionEntregable(entregable.id, { accion: 'retomar' }) : acciones.accionCamara(camara.id, { accion: 'retomar' })));

  function mandarRehacer(e: FormEvent) {
    e.preventDefault();
    if (!entregable) return;
    const texto = comentario.trim();
    void hacer('rehacer', async () => {
      await acciones.accionEntregable(entregable.id, texto ? { accion: 'hazlo_de_nuevo', comentario: texto } : { accion: 'hazlo_de_nuevo' });
      // Se cierra el campo: la hormiguita ya está en ello aunque la versión nueva tarde. El comentario se
      // guarda hasta que llega la versión nueva (si no se pudo pedir, al volver a abrir sigue ahí).
      setRehacer(false);
    });
  }

  async function descargar() {
    if (!entregable) return;
    setDescarga('bajando');
    const ok = await descargarSolucion(entregable, negocio);
    setDescarga(ok ? 'hecho' : 'fallo');
  }

  let contenido;
  if (camara.estado === 'omitido') {
    contenido = (
      <>
        <p className="acciones__nota">Lo dejaste para después. Sin prisa: aquí sigue cuando quieras.</p>
        <button type="button" className="boton boton--principal boton--grande boton--ancho" onClick={retomar} disabled={enviando === 'retomar'}>
          <IconoPlay tamano={18} />
          Retomar
        </button>
      </>
    );
  } else if (!entregable || EN_OBRA.has(entregable.estado)) {
    // Revisando o construyendo: solo la salida amable.
    if (camara.estado === 'listo' || (camara.estado === 'semaforo' && camara.semaforo === 'verde')) return null;
    contenido = (
      <button type="button" className="boton boton--fantasma acciones__despues" onClick={despues} disabled={enviando === 'despues'}>
        <IconoPausa tamano={16} />
        Dejar para después
      </button>
    );
  } else if (entregable.estado === 'listo') {
    const bloqueado = faltaElegir(entregable.vista);
    contenido = (
      <>
        <p className="acciones__pregunta">¿Te gusta cómo quedó?</p>
        <div className="acciones__principales">
          <button
            type="button"
            className="boton boton--si boton--grande"
            disabled={bloqueado || enviando !== null}
            aria-describedby={bloqueado ? `${id}-ayuda` : undefined}
            onClick={() => hacer('me_gusta', () => acciones.accionEntregable(entregable.id, { accion: 'me_gusta' }))}
          >
            <IconoPalomita tamano={18} />
            Me gusta
          </button>
          <button type="button" className="boton boton--suave boton--grande" aria-expanded={rehacer} aria-controls={`${id}-rehacer`} onClick={() => setRehacer((r) => !r)}>
            <IconoRehacer tamano={18} />
            Hazlo de nuevo
          </button>
        </div>
        {bloqueado && (
          <p className="acciones__ayuda" id={`${id}-ayuda`}>
            Primero elige una de las opciones de arriba.
          </p>
        )}
        {rehacer && <FormaRehacer id={`${id}-rehacer`} comentario={comentario} alCambiar={setComentario} alMandar={mandarRehacer} alCancelar={() => setRehacer(false)} ocupado={enviando === 'rehacer'} />}
        <button type="button" className="boton boton--fantasma acciones__despues" onClick={despues} disabled={enviando !== null}>
          <IconoPausa tamano={16} />
          Dejar para después
        </button>
      </>
    );
  } else {
    // Aprobado o publicado: descargar y, si aplica, publicar con confirmación final.
    const publicado = entregable.estado === 'publicado';
    const conectar = entregable.salidas.conectar;
    contenido = (
      <>
        <p className="acciones__hecho" role="status">
          <IconoEstrella tamano={18} />
          {publicado ? '¡Ya está publicado!' : entregable.descargado ? 'Listo. Ya lo descargaste.' : '¡Listo! Ya es tuyo.'}
        </p>
        {publicado && entregable.publicadoUrl && <Publicado ruta={entregable.publicadoUrl} />}
        <div className="acciones__principales acciones__principales--columna">
          {entregable.salidas.descargar && (
            <button type="button" className="boton boton--principal boton--grande" onClick={descargar} disabled={descarga === 'bajando'}>
              <IconoDescargar tamano={18} />
              <span aria-live="polite">{descarga === 'bajando' ? 'Preparando tu archivo…' : descarga === 'hecho' || entregable.descargado ? 'Descárgalo otra vez' : 'Descárgalo'}</span>
            </button>
          )}
          {conectar === 'publicar' && !publicado && !confirmar && (
            <button type="button" className="boton boton--si boton--grande" onClick={() => setConfirmar(true)} aria-expanded={false} aria-controls={`${id}-confirmar`}>
              Conéctate y lo publicamos
            </button>
          )}
          {conectar === 'pronto' && (
            <button type="button" className="boton boton--grande boton--pronto" disabled>
              Conéctate y lo publicamos
              <span className="boton__pronto">Muy pronto</span>
            </button>
          )}
        </div>
        {descarga === 'fallo' && <p className="acciones__ayuda">No se pudo guardar esta vez. Inténtalo otra vez en un momento.</p>}
        {confirmar && !publicado && (
          <div className="confirmar" id={`${id}-confirmar`} role="group" aria-labelledby={`${id}-confirmar-titulo`}>
            <p className="confirmar__titulo" id={`${id}-confirmar-titulo`}>
              ¿Lo publicamos ya?
            </p>
            <p className="confirmar__texto">
              Vamos a poner «{entregable.titulo}» en internet, en una dirección que cualquiera puede abrir. Revisa que tus datos estén bien antes de
              confirmar.
            </p>
            <div className="confirmar__botones">
              <button
                type="button"
                className="boton boton--si boton--grande"
                disabled={enviando === 'publicar'}
                onClick={() => hacer('publicar', () => acciones.accionEntregable(entregable.id, { accion: 'publicar' }))}
              >
                {enviando === 'publicar' ? 'Publicando…' : 'Sí, publícalo'}
              </button>
              <button type="button" className="boton boton--fantasma" onClick={() => setConfirmar(false)}>
                Todavía no
              </button>
            </div>
          </div>
        )}
        {(conectar === 'publicar' || conectar === 'pronto') && !publicado && <p className="acciones__leyenda">Nada se publica sin tu confirmación final.</p>}
        <details className="acciones__mas" open={rehacer} onToggle={(e) => setRehacer(e.currentTarget.open)}>
          <summary>¿Quieres cambiarle algo?</summary>
          {rehacer && <FormaRehacer id={`${id}-rehacer`} comentario={comentario} alCambiar={setComentario} alMandar={mandarRehacer} ocupado={enviando === 'rehacer'} />}
        </details>
      </>
    );
  }

  return (
    <section className="bloque-ficha acciones" aria-labelledby={id} ref={caja}>
      <h3 className="solo-lector" id={id}>
        Qué quieres hacer
      </h3>
      {contenido}
    </section>
  );
}

interface PropsRehacer {
  id: string;
  comentario: string;
  alCambiar: (texto: string) => void;
  alMandar: (e: FormEvent) => void;
  alCancelar?: () => void;
  ocupado: boolean;
}

function FormaRehacer({ id, comentario, alCambiar, alMandar, alCancelar, ocupado }: PropsRehacer) {
  const campo = useRef<HTMLTextAreaElement>(null);
  useEffect(() => campo.current?.focus({ preventScroll: false }), []);
  return (
    <form className="rehacer" id={id} onSubmit={alMandar}>
      <label className="rehacer__etiqueta" htmlFor={`${id}-campo`}>
        ¿Qué le cambiamos? <span>(opcional)</span>
      </label>
      <textarea
        ref={campo}
        id={`${id}-campo`}
        className="campo rehacer__campo"
        rows={3}
        maxLength={600}
        placeholder="Por ejemplo: más elegante, con letras doradas…"
        value={comentario}
        onChange={(e) => alCambiar(e.currentTarget.value)}
      />
      <div className="rehacer__botones">
        <button type="submit" className="boton boton--principal" disabled={ocupado}>
          <IconoRehacer tamano={16} />
          {ocupado ? 'Pidiéndolo…' : 'Hazlo de nuevo'}
        </button>
        {alCancelar && (
          <button type="button" className="boton boton--fantasma" onClick={alCancelar}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}

function Publicado({ ruta }: { ruta: string }) {
  const direccion = direccionCompleta(ruta);
  return (
    <div className="publicado">
      <span className="publicado__etiqueta">Tu dirección en internet</span>
      <strong className="publicado__direccion">{urlCorta(direccion, 48)}</strong>
      <div className="publicado__botones">
        <button type="button" className="boton boton--chico boton--suave" onClick={() => plataforma.abrirEnlace(urlPropia(ruta))}>
          Abrir
          <IconoExterno tamano={16} />
        </button>
        <BotonCopiar texto={direccion} etiqueta="Copiar" descripcion="Copiar tu dirección en internet" />
      </div>
    </div>
  );
}
