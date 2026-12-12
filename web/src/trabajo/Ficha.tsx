/**
 * Ficha de una habitación EN PASOS, no en texto (vuelta del dueño):
 *   1. Lo que encontré: una o dos frases, con la evidencia a la vista (miniatura, fuente con su ícono y fecha).
 *   2. Mi propuesta: primero lo visual; los textos largos, plegados. Y las tareas que te deja.
 *   3. ¿Qué hacemos?: Me gusta · Hazlo de nuevo · Después, o "Dar por terminada" con su estrella.
 * Arriba, si la hormiguita te pregunta algo de esta habitación, esa sola tarjeta. Abajo, la caja para pedirle
 * algo (con micrófono) y lo ya platicado, plegado.
 */
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ELENCO, type AccionCamara, type BloqueVista, type Camara, type Entregable, type Evidencia, type Hallazgo, type PeticionDueno } from '../../../shared/contrato';
import { entregableDe, hallazgosDe, mensajesDe } from '../../../shared/reductor';
import { acciones, urlPropia, useEstado, vista } from '../estado';
import { plataforma } from '../plataforma';
import { Peticion } from '../platica/Platica';
import { Redactor } from '../platica/Redactor';
import { Historial, TarjetaActual, bloqueActual, esperaRespuesta } from '../platica/Tarjetas';
import { BotonCopiar } from '../ui/Copiar';
import { fechaCorta, listaHumana, urlCorta } from '../ui/formato';
import { IconoAtras, IconoDescargar, IconoEstrella, IconoExterno, IconoPalomita, IconoPausa, IconoPlay, IconoRehacer, IconoSiguiente } from '../ui/iconos';
import { Imagen } from '../ui/Imagen';
import { FormaSemaforo, InsigniaCamara, InsigniaSemaforo } from '../ui/Insignias';
import { BotonMicrofono, unirDictado } from '../ui/Microfono';
import { Desplegable, TextoPlegado } from '../ui/Plegable';
import { IconoRed, redDeNombre, redDeUrl } from '../ui/Redes';
import { Trabajando } from '../ui/Trabajando';
import { Bloques, faltaElegir } from './bloques/Bloques';
import { descargarSolucion, direccionCompleta } from './descargas';
import { usePospuestas } from './memoria';
import { CabezaPanel, Panel } from './Panel';
import { Tareas, tareaAbierta, tareasDeCamara } from './Tareas';

const EN_OBRA = new Set<Entregable['estado']>(['pendiente', 'construyendo', 'en_revision']);
const PASOS = ['Lo que encontré', 'Mi propuesta', '¿Qué hacemos?'] as const;

/** Paso en el que se quedó el dueño en cada habitación (mientras la página esté abierta). */
const pasoVisto = new Map<string, number>();

function pasoInicial(camara: Camara): number {
  const visto = pasoVisto.get(camara.id);
  if (visto != null) return visto;
  return camara.estado === 'listo' ? 1 : 0;
}

export function Ficha({ camara, amplio }: { camara: Camara; amplio: boolean }) {
  const estado = useEstado();
  const [paso, setPaso] = useState(() => pasoInicial(camara));
  const raiz = useRef<HTMLDivElement>(null);

  // Al cambiar de paso: arriba del panel, para leerlo desde el principio.
  const primero = useRef(true);
  useEffect(() => {
    pasoVisto.set(camara.id, paso);
    if (primero.current) {
      primero.current = false;
      return;
    }
    const caja = raiz.current?.closest('.panel__cuerpo');
    if (caja) caja.scrollTop = 0;
  }, [paso, camara.id]);

  if (!estado) return null;
  const entregable = entregableDe(estado, camara);
  const hallazgos = hallazgosDe(estado, camara.id);
  const elenco = ELENCO[camara.hormiga];
  const companeras = entregable ? estado.camaras.filter((c) => c.entregableId === entregable.id && c.id !== camara.id) : [];
  const tareas = tareasDeCamara(estado, camara.id);

  // Si la hormiguita te pregunta algo de esta habitación, va arriba (salvo la captura, que ya está en el paso 1).
  const ultimo = bloqueActual(mensajesDe(estado, camara.hormiga)).at(-1) ?? null;
  const preguntaAqui =
    !!ultimo && esperaRespuesta(ultimo) && ultimo.camaraId === camara.id && !(ultimo.pide && ultimo.botones.length === 0 && ultimo.tarjetas.length === 0 && camara.necesita);

  const ir = (i: number) => setPaso(Math.max(0, Math.min(PASOS.length - 1, i)));

  return (
    <Panel
      etiqueta={`Habitación: ${camara.titulo}`}
      clave={`camara-${camara.id}`}
      color={elenco.color}
      cabeza={
        <CabezaPanel
          clave={camara.hormiga}
          titulo={camara.titulo}
          subtitulo={<EstadoFicha camara={camara} entregable={entregable} />}
          atras={{ texto: elenco.nombre, alTocar: () => vista.abrirHormiga(camara.hormiga) }}
          alCerrar={() => vista.cerrar()}
          textoCerrar={amplio ? 'Cerrar y ver todo el hormiguero' : 'Bajar el cajón'}
        />
      }
    >
      <div className="ficha" ref={raiz}>
        {camara.estado === 'listo' && <Terminada camara={camara} entregable={entregable} />}
        {preguntaAqui && <TarjetaActual hilo={camara.hormiga} camaraId={camara.id} />}

        <ol className="pasos-ficha" aria-label="Pasos de esta habitación">
          {PASOS.map((t, i) => (
            <li key={t}>
              <button
                type="button"
                className={`pasos-ficha__paso ${i === paso ? 'pasos-ficha__paso--actual' : ''} ${i < paso ? 'pasos-ficha__paso--visto' : ''}`}
                aria-current={i === paso ? 'step' : undefined}
                onClick={() => ir(i)}
              >
                <span className="pasos-ficha__numero" aria-hidden="true">
                  {i < paso ? <IconoPalomita tamano={14} /> : i + 1}
                </span>
                <span className="pasos-ficha__texto">{t}</span>
              </button>
            </li>
          ))}
        </ol>

        <section className="paso-ficha" aria-label={PASOS[paso]} key={paso}>
          {paso === 0 && <QueEncontre camara={camara} hallazgos={hallazgos} />}
          {paso === 1 && <TuSolucion camara={camara} entregable={entregable} companeras={companeras} negocio={estado.negocio.nombre} tareas={<Tareas tareas={tareas} titulo="Tus tareas aquí" />} />}
          {paso === 2 && <QueHacemos camara={camara} entregable={entregable} negocio={estado.negocio.nombre} tareasAbiertas={tareas.filter(tareaAbierta).length} />}
        </section>

        <div className="pasos-ficha__nav">
          {paso > 0 && (
            <button type="button" className="boton boton--fantasma" onClick={() => ir(paso - 1)}>
              <IconoAtras tamano={16} />
              {PASOS[paso - 1]}
            </button>
          )}
          {paso < PASOS.length - 1 && (
            <button type="button" className="boton boton--principal pasos-ficha__siguiente" onClick={() => ir(paso + 1)}>
              Siguiente: {PASOS[paso + 1]}
              <IconoSiguiente tamano={18} />
            </button>
          )}
        </div>

        <section className="ficha__platica" aria-label={`Pídele algo a ${elenco.nombre}`}>
          <p className="ficha__platica-titulo">¿Quieres pedirle algo a {elenco.nombre} sobre esto?</p>
          <Redactor hilo={camara.hormiga} camaraId={camara.id} invitacion={`Pídele un ajuste a ${elenco.nombre} o mándale una foto…`} />
          <Historial hilo={camara.hormiga} camaraId={camara.id} />
        </section>
      </div>
    </Panel>
  );
}

/* ───────────── Encabezado ───────────── */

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
        ) : camara.estado === 'listo' ? (
          <span className="insignia insignia--verde insignia--chica">
            <IconoEstrella tamano={13} />
            Terminada
          </span>
        ) : (
          <InsigniaCamara camara={camara} chica />
        ))}
    </span>
  );
}

/** La estrella grande: esta habitación ya quedó. */
function Terminada({ camara, entregable }: { camara: Camara; entregable: Entregable | null }) {
  const publicado = entregable?.estado === 'publicado';
  return (
    <div className="terminada" role="status">
      <span className="terminada__estrella" aria-hidden="true">
        <IconoEstrella tamano={34} />
      </span>
      <div>
        <p className="terminada__titulo">{publicado ? '¡Terminada y publicada!' : '¡Terminada!'}</p>
        <p className="terminada__texto">
          {entregable ? `«${camara.titulo}» ya quedó. Si un día quieres cambiarle algo, aquí sigue.` : `«${camara.titulo}» ya quedó. Aquí sigue por si un día quieres volver a verla.`}
        </p>
      </div>
    </div>
  );
}

/* ───────────── 1 · Lo que encontré ───────────── */

const PIDE_CAPTURA: PeticionDueno = {
  tipo: 'captura',
  texto: 'No pudimos verlo por nuestra cuenta. Si nos mandas una captura de pantalla, lo revisamos con eso.',
};

function QueEncontre({ camara, hallazgos }: { camara: Camara; hallazgos: Hallazgo[] }) {
  const pospuestas = usePospuestas();
  const nombre = ELENCO[camara.hormiga].nombre;
  const pide = camara.estado === 'omitido' ? null : (camara.necesita ?? (camara.semaforo === 'gris' ? PIDE_CAPTURA : null));
  // Sin `necesita` la petición es de la pantalla (cámara en gris): su "Después" no toca al servidor, y si ya
  // la dejó para después o la solución ya quedó, se recuerda sin insistir.
  const local = !camara.necesita;
  const calma = local && (pospuestas.has(camara.id) || camara.estado === 'listo');

  let contenido: ReactNode;
  if (camara.estado === 'por_revisar') {
    contenido = <p className="ficha__nota">Todavía no le toca. {nombre} la revisa en cuanto termine lo que está haciendo.</p>;
  } else if (camara.estado === 'revisando' && hallazgos.length === 0) {
    contenido = <Trabajando clave={camara.hormiga} texto={camara.etiqueta ?? 'Revisando con calma'} progreso={camara.progreso ?? 0.1} />;
  } else if (hallazgos.length > 0) {
    contenido = (
      <ul className="hallazgos">
        {hallazgos.map((h) => (
          <HallazgoFicha key={h.id} h={h} />
        ))}
      </ul>
    );
  } else if (camara.porque) {
    contenido = <TextoPlegado texto={camara.porque} className="ficha__texto" limite={200} />;
  } else {
    contenido = <p className="ficha__nota">Aquí va a aparecer lo que {nombre} encuentre, con su fuente.</p>;
  }

  return (
    <>
      {contenido}
      {pide && <Peticion key={local ? 'local' : 'servidor'} pide={pide} hilo={camara.hormiga} camaraId={camara.id} activa local={local} pospuesta={calma} />}
    </>
  );
}

function HallazgoFicha({ h }: { h: Hallazgo }) {
  return (
    <li className={`hallazgo hallazgo--${h.semaforo}`}>
      <div className="hallazgo__cabeza">
        <FormaSemaforo semaforo={h.semaforo} tamano={24} conNombre />
        <TextoPlegado texto={h.resumen} limite={180} className="hallazgo__resumen" />
      </div>
      {h.evidencias.length > 0 && (
        <ul className="evidencias" aria-label="De dónde lo sacamos">
          {h.evidencias.map((e) => (
            <EvidenciaFicha key={e.id} e={e} />
          ))}
        </ul>
      )}
      {h.detalle && (
        <Desplegable titulo="Ver más detalle" className="hallazgo__mas">
          <p className="hallazgo__detalle">{h.detalle}</p>
        </Desplegable>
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
  const red = e.tipo === 'dato_del_dueno' ? null : (redDeNombre(e.fuente) ?? (e.url ? redDeUrl(e.url) : null));
  return (
    <li className={`evidencia ${e.archivoUrl ? 'evidencia--con-imagen' : ''}`}>
      {e.archivoUrl && (
        <button type="button" className="evidencia__miniatura" onClick={() => plataforma.abrirEnlace(urlPropia(e.archivoUrl))} aria-label={`Ver en grande: ${e.fuente}`}>
          <Imagen src={e.archivoUrl} alt={`Lo que vimos en ${e.fuente}`} />
        </button>
      )}
      <div className="evidencia__textos">
        <p className="evidencia__fuente">
          {red ? <IconoRed red={red} tamano={18} /> : <span className="evidencia__tuyo" aria-hidden="true" />}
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
        {e.cita && <TextoPlegado texto={`“${e.cita}”`} limite={140} className="evidencia__cita" />}
        {e.url && (
          <button type="button" className="boton boton--chico boton--fantasma evidencia__enlace" onClick={() => plataforma.abrirEnlace(e.url!)}>
            Ver la fuente
            <span className="evidencia__direccion">{urlCorta(e.url, 30)}</span>
            <IconoExterno tamano={15} />
          </button>
        )}
      </div>
    </li>
  );
}

/* ───────────── 2 · Mi propuesta ───────────── */

/** Bloques que se ven (imágenes, opciones, publicaciones…): van primero. */
const VISUALES = new Set<BloqueVista['tipo']>(['imagen', 'galeria', 'opciones', 'paleta', 'tipografias', 'publicaciones', 'anuncio', 'sitio', 'qr', 'resenas', 'calendario']);

/** Lo visual primero, luego los avisos; el resto (textos, tablas, pasos) se pliega si ya hay algo que ver. */
export function repartirBloques(bloques: BloqueVista[]): { vista: BloqueVista[]; plegados: BloqueVista[] } {
  const visuales: BloqueVista[] = bloques.filter((b) => VISUALES.has(b.tipo) || (b.tipo === 'archivo' && !!b.vistaUrl));
  const avisos: BloqueVista[] = bloques.filter((b) => b.tipo === 'aviso');
  const resto = bloques.filter((b) => !visuales.includes(b) && !avisos.includes(b));
  if (visuales.length > 0) return { vista: [...visuales, ...avisos], plegados: resto };
  // Sin nada visual (p. ej. textos listos para pegar): se ven los dos primeros y lo demás se pliega.
  return { vista: [...avisos, ...resto.slice(0, 2)], plegados: resto.slice(2) };
}

interface PropsSolucion {
  camara: Camara;
  entregable: Entregable | null;
  companeras: Camara[];
  negocio: string | null;
  tareas: ReactNode;
}

function TuSolucion({ camara, entregable, companeras, negocio, tareas }: PropsSolucion) {
  const nombre = ELENCO[camara.hormiga].nombre;
  const enObra = camara.estado === 'construyendo' || (!!entregable && EN_OBRA.has(entregable.estado));
  const puedeElegir = !!entregable && (entregable.estado === 'listo' || entregable.estado === 'aprobado') && camara.estado !== 'omitido';

  let contenido: ReactNode;
  if (enObra) {
    const otraVersion = !!entregable && entregable.version > 0;
    contenido = (
      <>
        <Trabajando
          clave={camara.hormiga}
          texto={camara.etiqueta ?? (entregable?.estado === 'en_revision' ? 'Revisando que quede perfecto' : otraVersion ? 'Haciendo una versión nueva' : 'Preparando tu solución')}
          progreso={camara.progreso ?? 0.1}
        />
        <p className="ficha__nota">
          {otraVersion ? `Está haciendo la versión ${entregable!.version + 1}.` : 'Cuando esté lista, aparece aquí.'} Mientras, puedes ver a las demás hormiguitas.
        </p>
      </>
    );
  } else if (entregable && entregable.vista.length > 0) {
    const { vista: aLaVista, plegados } = repartirBloques(entregable.vista);
    const contexto = {
      negocio,
      alElegir: puedeElegir ? (opcion: string) => void acciones.accionEntregable(entregable.id, { accion: 'elegir', opcion }) : undefined,
      publicadoUrl: entregable.estado === 'publicado' ? entregable.publicadoUrl : null,
    };
    contenido = (
      <>
        <p className="ficha__propuesta">
          {entregable.titulo}
          {entregable.estado === 'listo' && <span className="ficha__gusta">¿Te gusta?</span>}
        </p>
        {companeras.length > 0 && <p className="ficha__compartida">Esta misma propuesta también resuelve: {listaHumana(companeras.map((c) => `«${c.titulo}»`))}.</p>}
        <Bloques bloques={aLaVista} llave={`${entregable.id}:${entregable.version}`} contexto={contexto} />
        {plegados.length > 0 && (
          <Desplegable titulo={plegados.length === 1 ? 'Ver el detalle' : `Ver todo el detalle (${plegados.length})`} className="ficha__detalle">
            <Bloques bloques={plegados} llave={`${entregable.id}:${entregable.version}:mas`} contexto={contexto} />
          </Desplegable>
        )}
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
    contenido = <p className="ficha__nota">Cuando {nombre} termine de revisar, aquí aparece su propuesta ya hecha.</p>;
  } else if (camara.estado === 'omitido') {
    contenido = <p className="ficha__nota">Lo dejaste para después. Aquí se queda guardado para cuando quieras.</p>;
  } else {
    contenido = <p className="ficha__nota">{nombre} no tiene una propuesta para esto. Si así está bien para ti, en el paso 3 la puedes dar por terminada.</p>;
  }

  return (
    <>
      {contenido}
      {tareas}
    </>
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
          Esta versión quedó igual a la anterior. Si quieres otro cambio, cuéntaselo a {nombre} con otras palabras abajo.
        </p>
      )}
    </>
  );
}

/* ───────────── 3 · ¿Qué hacemos? ───────────── */

/** Acuerdo C: "Dar por terminada". */
const FINALIZAR: AccionCamara = { accion: 'finalizar' };

interface PropsDecision {
  camara: Camara;
  entregable: Entregable | null;
  negocio: string | null;
  tareasAbiertas: number;
}

function QueHacemos({ camara, entregable, negocio, tareasAbiertas }: PropsDecision) {
  const id = useId();
  const caja = useRef<HTMLDivElement>(null);
  const [enviando, setEnviando] = useState<string | null>(null);
  const [rehacer, setRehacer] = useState(false);
  const [comentario, setComentario] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const [descarga, setDescarga] = useState<'listo' | 'bajando' | 'hecho' | 'fallo'>('listo');
  // La versión también cuenta: con el servidor real la versión nueva puede llegar de golpe (sin que se vea
  // el "construyendo" de en medio) y aun así hay que cerrar lo que estaba abierto.
  const fase = camara.estado === 'omitido' ? 'omitido' : `${camara.estado}:${entregable?.estado ?? '-'}:${entregable?.version ?? 0}`;
  const anterior = useRef(fase);
  const nombre = ELENCO[camara.hormiga].nombre;

  // Cambió la fase (aprobó, se rehízo, se publicó): se limpian los pasos abiertos y, si el foco se
  // quedó en un botón que ya no existe, pasa al primer botón de las acciones nuevas.
  useEffect(() => {
    if (anterior.current === fase) return;
    const versionNueva = anterior.current.split(':')[2] !== fase.split(':')[2];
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

  const finalizar = () => hacer('finalizar', () => acciones.accionCamara(camara.id, FINALIZAR));

  function mandarRehacer(e: FormEvent) {
    e.preventDefault();
    if (!entregable) return;
    const texto = comentario.trim();
    void hacer('rehacer', async () => {
      await acciones.accionEntregable(entregable.id, texto ? { accion: 'hazlo_de_nuevo', comentario: texto } : { accion: 'hazlo_de_nuevo' });
      // Se cierra el campo: la hormiguita ya está en ello aunque la versión nueva tarde.
      setRehacer(false);
    });
  }

  async function descargar() {
    if (!entregable) return;
    setDescarga('bajando');
    const ok = await descargarSolucion(entregable, negocio);
    setDescarga(ok ? 'hecho' : 'fallo');
  }

  const aviso = tareasAbiertas > 0 && (
    <p className="acciones__ayuda">{tareasAbiertas === 1 ? 'Te queda una tarea en el paso 2.' : `Te quedan ${tareasAbiertas} tareas en el paso 2.`} Puedes hacerlas cuando quieras.</p>
  );

  let contenido: ReactNode;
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
  } else if (entregable && entregable.estado === 'listo') {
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
            Primero elige una de las opciones en el paso 2.
          </p>
        )}
        {rehacer && <FormaRehacer id={`${id}-rehacer`} comentario={comentario} alCambiar={setComentario} alMandar={mandarRehacer} alCancelar={() => setRehacer(false)} ocupado={enviando === 'rehacer'} />}
        <p className="acciones__leyenda acciones__leyenda--estrella">Con "Me gusta" la habitación queda terminada, con su estrella.</p>
        {aviso}
        <button type="button" className="boton boton--fantasma acciones__despues" onClick={despues} disabled={enviando !== null}>
          <IconoPausa tamano={16} />
          Después
        </button>
      </>
    );
  } else if (entregable && (entregable.estado === 'aprobado' || entregable.estado === 'publicado')) {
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
        {aviso}
        <details className="acciones__mas" open={rehacer} onToggle={(e) => setRehacer(e.currentTarget.open)}>
          <summary>¿Quieres cambiarle algo?</summary>
          {rehacer && <FormaRehacer id={`${id}-rehacer`} comentario={comentario} alCambiar={setComentario} alMandar={mandarRehacer} ocupado={enviando === 'rehacer'} />}
        </details>
      </>
    );
  } else if (camara.estado === 'listo') {
    contenido = (
      <>
        <p className="acciones__hecho" role="status">
          <IconoEstrella tamano={18} />
          Esta habitación ya quedó.
        </p>
        {aviso}
        <p className="acciones__nota">Si quieres algo más aquí, pídeselo a {nombre} abajo.</p>
      </>
    );
  } else if (camara.estado === 'semaforo' || camara.estado === 'esperando_visto_bueno') {
    // Toda habitación se puede dar por terminada, tenga solución o no (acuerdo C). No cambia la calificación.
    contenido = (
      <>
        <p className="acciones__pregunta">{camara.semaforo === 'verde' ? 'Esto ya está bien. ¿La damos por terminada?' : '¿Así está bien para ti?'}</p>
        <p className="acciones__nota">
          {camara.semaforo === 'verde'
            ? 'Le ponemos su estrella y seguimos con lo demás.'
            : 'Si no quieres cambiar nada aquí, dala por terminada: le ponemos su estrella. Tu calificación se queda igual.'}
        </p>
        <button type="button" className="boton boton--principal boton--grande boton--ancho boton--estrella" onClick={finalizar} disabled={enviando !== null}>
          <IconoEstrella tamano={18} />
          {enviando === 'finalizar' ? 'Poniéndole su estrella…' : 'Dar por terminada'}
        </button>
        {aviso}
        <button type="button" className="boton boton--fantasma acciones__despues" onClick={despues} disabled={enviando !== null}>
          <IconoPausa tamano={16} />
          Después
        </button>
      </>
    );
  } else {
    // Revisando o construyendo: solo la salida amable.
    contenido = (
      <>
        <p className="acciones__nota">{nombre} todavía está trabajando en esto. Cuando termine, aquí decides.</p>
        <button type="button" className="boton boton--fantasma acciones__despues" onClick={despues} disabled={enviando === 'despues'}>
          <IconoPausa tamano={16} />
          Dejar para después
        </button>
      </>
    );
  }

  return (
    <div className="bloque-ficha acciones" ref={caja}>
      <h3 className="solo-lector">Qué quieres hacer</h3>
      {contenido}
    </div>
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
      <div className="campo-voz">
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
        <BotonMicrofono className="campo-voz__microfono" etiqueta="Dictar qué le cambiamos" alDictar={(d) => alCambiar(unirDictado(comentario, d))} />
      </div>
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

