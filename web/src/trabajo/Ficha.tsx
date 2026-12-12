/**
 * Ficha de una habitación EN DOS PASOS, no en texto (vuelta del dueño; el sábado pidió quitar el tercero):
 *   1. Lo que encontré: una o dos frases, con la evidencia a la vista (miniatura, fuente con su ícono y fecha).
 *   2. Mi propuesta: primero lo visual; los textos largos, plegados; las tareas que te deja; y HASTA ABAJO, qué
 *      hacemos: Me gusta · Hazlo de nuevo · Después, o "Dar por terminada" con su estrella.
 * Arriba, si la hormiguita te pregunta algo de esta habitación, esa sola tarjeta. Abajo, la caja para pedirle
 * algo (con micrófono) y lo ya platicado, plegado.
 */
import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { PREGUNTA_PERSONALIZADO, esAlTerminar } from '../../../shared/catalogo';
import { ELENCO, type AccionCamara, type BloqueVista, type Camara, type ClaveRama, type Entregable, type EstadoNegocio, type Evidencia, type Hallazgo, type PeticionDueno } from '../../../shared/contrato';
import { entregableDe, hallazgosDe, mensajesDe } from '../../../shared/reductor';
import { tareasPendientes } from '../../../shared/reglas';
import { acciones, urlPropia, useEstado, vista } from '../estado';
import { RetratoHormiga } from '../hormiguero';
import { plataforma } from '../plataforma';
import { Peticion } from '../platica/Platica';
import { Redactor } from '../platica/Redactor';
import { Historial, TarjetaActual, bloqueActual, esperaRespuesta } from '../platica/Tarjetas';
import { BotonCopiar } from '../ui/Copiar';
import { fechaCorta, listaHumana, urlCorta } from '../ui/formato';
import { IconoAtras, IconoDescargar, IconoEstrella, IconoExterno, IconoPalomita, IconoPausa, IconoPlay, IconoRehacer, IconoSiguiente } from '../ui/iconos';
import { FormaSemaforo, InsigniaCamara, InsigniaSemaforo } from '../ui/Insignias';
import { BotonMicrofono, unirDictado } from '../ui/Microfono';
import { Desplegable, TextoPlegado } from '../ui/Plegable';
import { IconoRed, redDeNombre, redDeUrl } from '../ui/Redes';
import { Trabajando } from '../ui/Trabajando';
import { siguientePendiente } from '../dock/pendiente';
import { Bloques, faltaElegir } from './bloques/Bloques';
import { ImagenAmpliable } from './bloques/EnGrande';
import { descargarSolucion, direccionCompleta } from './descargas';
import { usePospuestas } from './memoria';
import { CabezaPanel, Panel } from './Panel';
import { direccionDeFuente, fuenteDeEvidencia, pedirMasTrasTerminar, retratoDeHabitacion, tituloRepetido } from './reglas-ficha';
import { Tareas, tareaAbierta, tareasDeCamara } from './Tareas';

const EN_OBRA = new Set<Entregable['estado']>(['pendiente', 'construyendo', 'en_revision']);
const PASOS = ['Lo que encontré', 'Mi propuesta'] as const;
/** "Trabajo personalizado": lo que pidió el dueño y lo que hizo la hormiguita (con qué hacemos hasta abajo). */
const PASOS_ENCARGO = ['Tu pedido', 'Lo que hice'] as const;

/** Paso en el que se quedó el dueño en cada habitación (mientras la página esté abierta). */
const pasoVisto = new Map<string, number>();

function pasoInicial(camara: Camara, estado: EstadoNegocio | null): number {
  const visto = pasoVisto.get(camara.id);
  if (visto != null) return Math.min(visto, PASOS.length - 1);
  // Si lo que espera es una tarea tuya (el "?" del hormiguero), se abre donde está: el paso 2.
  return camara.estado === 'listo' || esAlTerminar(camara.clave) || tareaEsLoPendiente(camara, estado) ? 1 : 0;
}

/** La habitación espera una tarea tuya (y no una propuesta por aprobar ni algo en obra). */
function tareaEsLoPendiente(camara: Camara, estado: EstadoNegocio | null): boolean {
  if (!estado || camara.estado === 'esperando_visto_bueno' || camara.estado === 'construyendo') return false;
  return tareasPendientes(camara, estado.tareas ?? []).length > 0;
}

export function Ficha({ camara, amplio }: { camara: Camara; amplio: boolean }) {
  const estado = useEstado();
  const [paso, setPaso] = useState(() => pasoInicial(camara, estado));
  // Hacia dónde se movió (para que el paso nuevo entre deslizándose de ese lado).
  const [rumbo, setRumbo] = useState<'adelante' | 'atras' | null>(null);
  const raiz = useRef<HTMLDivElement>(null);

  // Al cambiar de paso: arriba del panel, para leerlo desde el principio.
  const primero = useRef(true);
  // Si el paso cambió solo (no por un toque del dueño), el foco va al paso nuevo para no perderse; y si se fue a
  // algo en concreto (sus tareas), la vista baja hasta ahí.
  const enfocarPaso = useRef(false);
  const bajarA = useRef<string | null>(null);
  useEffect(() => {
    pasoVisto.set(camara.id, paso);
    if (primero.current) {
      primero.current = false;
      return;
    }
    const caja = raiz.current?.closest('.panel__cuerpo');
    if (caja) caja.scrollTop = 0;
    if (enfocarPaso.current) {
      enfocarPaso.current = false;
      raiz.current?.querySelector<HTMLElement>('.paso-ficha')?.focus({ preventScroll: true });
      const destino = bajarA.current ? raiz.current?.querySelector<HTMLElement>(bajarA.current) : null;
      bajarA.current = null;
      destino?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }, [paso, camara.id]);

  // Al pedir "Hazlo de nuevo" (los botones están hasta abajo de "Mi propuesta") el panel sube: arriba se ve a la
  // hormiguita trabajando y, cuando termina, ahí mismo aparece la versión nueva.
  const entregableAhora = estado ? entregableDe(estado, camara) : null;
  const enObra = camara.estado === 'construyendo' || (!!entregableAhora && EN_OBRA.has(entregableAhora.estado));
  const obraAntes = useRef(enObra);
  // Si termina mientras lees "Lo que encontré", la pestaña "Mi propuesta" lo avisa ("¡Lista!") hasta que la abras.
  const [propuestaNueva, setPropuestaNueva] = useState(false);
  useEffect(() => {
    if (obraAntes.current === enObra) return;
    obraAntes.current = enObra;
    if (paso === 1) {
      const caja = raiz.current?.closest('.panel__cuerpo');
      if (caja) caja.scrollTop = 0;
    } else if (paso === 0 && !enObra) {
      setPropuestaNueva(true);
    }
  }, [enObra, paso]);
  useEffect(() => {
    if (paso === 1) setPropuestaNueva(false);
  }, [paso]);

  // Al quedar terminada (o publicada) el panel sube solo: "¡Terminada!" y su dirección quedan a la vista (al
  // confirmar "Sí, publícalo" el panel se quedaba abajo y no se veía que ya estaba en internet).
  const logro = camara.estado === 'listo' ? (entregableAhora?.estado === 'publicado' ? 'publicada' : 'terminada') : null;
  const logroAntes = useRef(logro);
  useEffect(() => {
    if (logroAntes.current === logro) return;
    logroAntes.current = logro;
    if (!logro) return;
    const caja = raiz.current?.closest('.panel__cuerpo');
    caja?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [logro]);

  if (!estado) return null;
  const entregable = entregableDe(estado, camara);
  const hallazgos = hallazgosDe(estado, camara.id);
  const elenco = ELENCO[camara.hormiga];
  const companeras = entregable ? estado.camaras.filter((c) => c.entregableId === entregable.id && c.id !== camara.id) : [];
  const tareas = tareasDeCamara(estado, camara.id);
  // Lo que todavía espera al dueño aquí (lo mismo que pone el "?" en el hormiguero).
  const faltan = tareasPendientes(camara, estado.tareas ?? []).length;
  // El retrato de arriba se anima con lo que pasa en esta habitación (trabajando, te necesita, lista, terminada).
  const retrato = retratoDeHabitacion(camara, enObra, faltan > 0);

  // Si la hormiguita te pregunta algo de esta habitación, va arriba (salvo la captura, que ya está en el paso 1).
  const ultimo = bloqueActual(mensajesDe(estado, camara.hormiga)).at(-1) ?? null;
  const preguntaAqui =
    !!ultimo && esperaRespuesta(ultimo) && ultimo.camaraId === camara.id && !(ultimo.pide && ultimo.botones.length === 0 && ultimo.tarjetas.length === 0 && camara.necesita);

  const ir = (i: number) => {
    const destino = Math.max(0, Math.min(PASOS.length - 1, i));
    if (destino === paso) return;
    setRumbo(destino > paso ? 'adelante' : 'atras');
    setPaso(destino);
  };

  /** Lleva a algo de "Mi propuesta" (tus tareas o las opciones por elegir) sin tener que buscarlo. */
  const verEnPropuesta = (selector: string) => {
    if (paso === 1) {
      raiz.current?.querySelector<HTMLElement>(selector)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      return;
    }
    enfocarPaso.current = true;
    bajarA.current = selector;
    ir(1);
  };

  // "Trabajo personalizado": mientras no le pidas nada, no hay pasos; solo la invitación y la caja para pedir.
  // Y nunca se presenta como terminada: cuando un trabajo ya quedó, arriba va la invitación a pedir otro.
  const encargo = esAlTerminar(camara.clave);
  const pasos = encargo ? PASOS_ENCARGO : PASOS;
  const otroTrabajo = encargo && !!entregable && !enObra && (camara.estado === 'listo' || entregable.estado === 'aprobado' || entregable.estado === 'publicado');
  // Con algo tuyo pendiente (una tarea o una pregunta) no se dice "¡Terminada!": se dice qué falta y dónde está.
  const pendienteAqui = faltan > 0 || preguntaAqui;
  if (encargo && !entregable && camara.estado !== 'construyendo') {
    return (
      <Panel
        etiqueta={`Habitación: ${camara.titulo}`}
        clave={`camara-${camara.id}`}
        color={elenco.color}
        cabeza={
          <CabezaPanel
            clave={camara.hormiga}
            titulo={camara.titulo}
            subtitulo={<EstadoFicha camara={camara} entregable={entregable} faltan={faltan} />}
            atras={{ texto: elenco.nombre, alTocar: () => vista.abrirHormiga(camara.hormiga) }}
            alCerrar={() => vista.cerrar()}
            textoCerrar={amplio ? 'Cerrar y ver todo el hormiguero' : 'Bajar el cajón'}
            estadoRetrato={retrato}
          />
        }
      >
        <div className="ficha" ref={raiz}>
          <PideAlgo camara={camara} />
        </div>
      </Panel>
    );
  }

  return (
    <Panel
      etiqueta={`Habitación: ${camara.titulo}`}
      clave={`camara-${camara.id}`}
      color={elenco.color}
      cabeza={
        <CabezaPanel
          clave={camara.hormiga}
          titulo={camara.titulo}
          subtitulo={<EstadoFicha camara={camara} entregable={entregable} faltan={faltan} />}
          atras={{ texto: elenco.nombre, alTocar: () => vista.abrirHormiga(camara.hormiga) }}
          alCerrar={() => vista.cerrar()}
          textoCerrar={amplio ? 'Cerrar y ver todo el hormiguero' : 'Bajar el cajón'}
          estadoRetrato={retrato}
        />
      }
    >
      <div className="ficha" ref={raiz}>
        {otroTrabajo ? (
          <>
            {/* Lo que dejó el encargo (sus tareas o su pregunta) va primero: su sala dice "?" y antes aquí solo se
                invitaba a pedir otro (con IA real el encargo dejó 3 tareas y una pregunta escondidas abajo). */}
            {pendienteAqui && <FaltaAlgo tareas={faltan} pregunta={preguntaAqui} alVer={() => verEnPropuesta('.tareas')} />}
            {preguntaAqui && <TarjetaActual hilo={camara.hormiga} camaraId={camara.id} />}
            <PideAlgo camara={camara} otro anteriores={<TrabajosAnteriores entregable={entregable} />} />
          </>
        ) : (
          camara.estado === 'listo' &&
          !encargo &&
          (pendienteAqui ? (
            <FaltaAlgo tareas={faltan} pregunta={preguntaAqui} alVer={() => verEnPropuesta('.tareas')} />
          ) : (
            <Terminada camara={camara} entregable={entregable} estado={estado} />
          ))
        )}
        {preguntaAqui && !otroTrabajo && <TarjetaActual hilo={camara.hormiga} camaraId={camara.id} />}

        <ol className="pasos-ficha" aria-label="Pasos de esta habitación">
          {pasos.map((t, i) => (
            <li key={t}>
              <button
                type="button"
                className={`pasos-ficha__paso ${i === paso ? 'pasos-ficha__paso--actual' : ''} ${i < paso ? 'pasos-ficha__paso--visto' : ''} ${i === 1 && propuestaNueva ? 'pasos-ficha__paso--nueva' : ''}`}
                aria-current={i === paso ? 'step' : undefined}
                onClick={() => ir(i)}
              >
                {i === 1 && propuestaNueva && <span className="pasos-ficha__nueva">¡Lista!</span>}
                <span className="pasos-ficha__numero" aria-hidden="true">
                  {i < paso ? <IconoPalomita tamano={14} /> : i + 1}
                </span>
                <span className="pasos-ficha__texto">{t}</span>
              </button>
            </li>
          ))}
        </ol>
        {/* La marca "¡Lista!" también se anuncia a quien usa lector de pantalla. */}
        <p className="solo-lector" aria-live="polite">
          {propuestaNueva ? `${elenco.nombre} terminó: tu propuesta ya está en «${pasos[1]}».` : ''}
        </p>

        <section className={`paso-ficha ${rumbo ? `paso-ficha--${rumbo}` : ''}`} aria-label={pasos[paso]} key={paso} tabIndex={-1}>
          {paso === 0 && (encargo ? <LoQuePediste camara={camara} entregable={entregable} estado={estado} /> : <QueEncontre camara={camara} hallazgos={hallazgos} />)}
          {paso === 1 && (
            <>
              <TuSolucion
                camara={camara}
                entregable={entregable}
                companeras={companeras}
                negocio={estado.negocio.nombre}
                tareas={<Tareas tareas={tareas} titulo="Tus tareas aquí" />}
                tareasPrimero={tareaEsLoPendiente(camara, estado)}
              />
              {/* Hasta abajo de la propuesta: qué hacemos con ella (antes era un tercer paso y ahí se perdía lo pendiente). */}
              <QueHacemos
                camara={camara}
                entregable={entregable}
                negocio={estado.negocio.nombre}
                tareasAbiertas={tareas.filter(tareaAbierta).length}
                alIrAPropuesta={(a) => verEnPropuesta(a === 'tareas' ? '.tareas' : '.bloque-opciones')}
              />
            </>
          )}
        </section>

        <div className="pasos-ficha__nav">
          {paso > 0 && (
            <button type="button" className="boton boton--fantasma" onClick={() => ir(paso - 1)}>
              <IconoAtras tamano={16} />
              {pasos[paso - 1]}
            </button>
          )}
          {paso < pasos.length - 1 && (
            <button type="button" className="boton boton--principal pasos-ficha__siguiente" onClick={() => ir(paso + 1)}>
              Siguiente: {pasos[paso + 1]}
              <IconoSiguiente tamano={18} />
            </button>
          )}
        </div>

        <section className="ficha__platica" aria-label={`Pídele algo a ${elenco.nombre}`}>
          {/* Con la invitación a pedir otro trabajo arriba, la caja para escribirle ya está ahí: aquí solo lo platicado. */}
          {!otroTrabajo && (
            <>
              <p className="ficha__platica-titulo">¿Quieres pedirle algo a {elenco.nombre} sobre esto?</p>
              <Redactor hilo={camara.hormiga} camaraId={camara.id} invitacion={`Pídele un ajuste a ${elenco.nombre} o mándale una foto…`} />
            </>
          )}
          <Historial hilo={camara.hormiga} camaraId={camara.id} />
        </section>
      </div>
    </Panel>
  );
}

/* ───────────── Encabezado ───────────── */

function EstadoFicha({ camara, entregable, faltan = 0 }: { camara: Camara; entregable: Entregable | null; faltan?: number }) {
  const publicado = entregable?.estado === 'publicado';
  // H-19 · Ya resuelta: el semáforo dice lo que había ("Antes: Falta"); el gris (no se pudo medir) ya no se
  // muestra, porque la solución quedó de todos modos.
  const resuelta = camara.estado === 'listo' || publicado || entregable?.estado === 'aprobado';
  const semaforo = camara.semaforo && !(resuelta && camara.semaforo === 'gris') ? camara.semaforo : null;
  // "Trabajo personalizado" esperando que le pidas algo: lo mismo que dice en el hormiguero. Y con un trabajo ya
  // aprobado tampoco dice "Terminada": esta habitación siempre puede con otro. Si su encargo te dejó tareas, dice
  // cuántas (como el "?" de su sala), igual que las demás habitaciones.
  if (esAlTerminar(camara.clave) && ((camara.estado === 'semaforo' && !entregable) || (camara.estado === 'listo' && faltan === 0))) {
    return (
      <span className="ficha__estado">
        <span className="insignia insignia--chica insignia--pideme">{entregable ? '+ Pídeme otro' : '+ Pídeme algo'}</span>
      </span>
    );
  }
  return (
    <span className="ficha__estado">
      {semaforo && <InsigniaSemaforo semaforo={semaforo} chica antes={resuelta && semaforo !== 'verde'} />}
      {(!camara.semaforo || camara.estado !== 'semaforo') &&
        (publicado ? (
          <span className="insignia insignia--verde insignia--chica">
            <IconoEstrella tamano={13} />
            Publicado
          </span>
        ) : camara.estado === 'listo' && faltan > 0 ? (
          // Aprobada, pero con algo tuyo por hacer: no se anuncia como terminada (en el hormiguero sigue su "?").
          <span className="insignia insignia--chica insignia--gusta">{faltan === 1 ? 'Te falta una tarea' : `Te faltan ${faltan} tareas`}</span>
        ) : camara.estado === 'listo' ? (
          <span className="insignia insignia--verde insignia--chica">
            <IconoEstrella tamano={13} />
            Terminada
          </span>
        ) : camara.estado === 'esperando_visto_bueno' ? (
          // Corto, para que quepa junto al semáforo en un renglón (antes "Esperando tu visto bueno" iba abajo).
          <span className="insignia insignia--chica insignia--gusta">¿Te gusta?</span>
        ) : (
          <InsigniaCamara camara={camara} chica />
        ))}
    </span>
  );
}

/** Direcciones de las chispitas de la estrella (grados). */
const CHISPAS = [0, 45, 90, 135, 180, 225, 270, 315];

/** La estrella grande: esta habitación ya quedó. */
function Terminada({ camara, entregable, estado }: { camara: Camara; entregable: Entregable | null; estado: EstadoNegocio }) {
  const publicado = entregable?.estado === 'publicado';
  // Si con esta estrella la hormiguita terminó todas sus habitaciones, se dice aquí (en el celular el cajón tapa el
  // "¡LISTO!" del hormiguero) y se ofrece pedirle algo más en su "Trabajo personalizado".
  const pedirMas = pedirMasTrasTerminar(estado, camara);
  return (
    <div className="terminada" role="status">
      <span className="terminada__estrella" aria-hidden="true">
        <IconoEstrella tamano={34} />
        {/* Chispitas al aparecer (en el celular el cajón tapa el confeti del hormiguero). */}
        {CHISPAS.map((angulo, i) => (
          <span key={angulo} className="terminada__chispa" style={{ '--angulo': `${angulo}deg`, '--i': i } as CSSProperties} />
        ))}
      </span>
      <div>
        <p className="terminada__titulo">{publicado ? '¡Terminada y publicada!' : '¡Terminada!'}</p>
        <p className="terminada__texto">
          {entregable ? `«${camara.titulo}» ya quedó. Si un día quieres cambiarle algo, aquí sigue.` : `«${camara.titulo}» ya quedó. Aquí sigue por si un día quieres volver a verla.`}
        </p>
        {pedirMas && (
          <p className="terminada__todas">
            Con esta, {ELENCO[camara.hormiga].nombre} terminó todas sus habitaciones.
            <button type="button" className="boton boton--chico terminada__mas" onClick={() => vista.abrirCamara(pedirMas.id)}>
              Pídele algo más
              <span aria-hidden="true"> →</span>
            </button>
          </p>
        )}
        {!pedirMas && <Sigue camara={camara} estado={estado} />}
      </div>
    </div>
  );
}

/**
 * "Sigue: Logo →": lo siguiente que esa misma hormiguita tiene para ti (lo que te pide o lo que tiene listo para ver,
 * con la regla del dock), para seguir de una habitación a otra sin buscarla en el hormiguero.
 */
function Sigue({ camara, estado }: { camara: Camara; estado: EstadoNegocio }) {
  const id = siguientePendiente(estado, camara.hormiga);
  const sigue = id && id !== camara.id ? (estado.camaras.find((c) => c.id === id) ?? null) : null;
  if (!sigue) return null;
  return (
    <p className="terminada__sigue">
      <button type="button" className="boton boton--chico terminada__mas" onClick={() => vista.abrirCamara(sigue.id)}>
        Sigue: {sigue.titulo}
        <span aria-hidden="true"> →</span>
      </button>
    </p>
  );
}

/**
 * En lugar de "¡Terminada!" cuando todavía hay algo tuyo aquí: qué falta, en una frase, y un botón que lleva hasta
 * ahí (el dueño tenía una habitación "terminada" con su "?" y no encontraba qué le faltaba).
 */
function FaltaAlgo({ tareas, pregunta, alVer }: { tareas: number; pregunta: boolean; alVer: () => void }) {
  const soloPregunta = tareas === 0 && pregunta;
  return (
    <div className="falta-algo" role="status">
      <span className="falta-algo__signo" aria-hidden="true">
        ?
      </span>
      <div>
        <p className="falta-algo__titulo">{soloPregunta ? 'Falta tu respuesta' : tareas === 1 ? 'Ya casi: te falta una cosa aquí' : `Ya casi: te faltan ${tareas} cosas aquí`}</p>
        <p className="falta-algo__texto">
          {soloPregunta
            ? 'Te hice una pregunta aquí abajo. Contéstala cuando puedas, o déjala para después.'
            : tareas === 1
              ? 'Lo demás ya quedó. Solo falta una tarea que te toca a ti: hazla ahora o déjala para después.'
              : 'Lo demás ya quedó. Solo faltan unas tareas que te tocan a ti: hazlas ahora o déjalas para después.'}
        </p>
        {tareas > 0 && (
          <button type="button" className="boton boton--chico terminada__mas" onClick={alVer}>
            {tareas === 1 ? 'Ver mi tarea' : 'Ver mis tareas'}
            <span aria-hidden="true"> ↓</span>
          </button>
        )}
      </div>
    </div>
  );
}

/* ───────────── Trabajo personalizado ───────────── */

/** Ideas de lo que se le puede pedir: vienen en su invitación ("Pídeme lo que quieras: un volante, una tarjeta…"). */
function ideasDe(hormiga: ClaveRama): string[] {
  const lista = PREGUNTA_PERSONALIZADO[hormiga].split('Pídeme lo que quieras: ')[1] ?? '';
  return lista
    .replace(/[….\s]+$/, '')
    .split(/,\s*/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);
}

/** Lo que queda escrito al tocar una idea, en voz del dueño ("mi logo", no "tu logo"). */
const enSuVoz = (idea: string) => `Quiero ${idea.replace(/\btus\b/g, 'mis').replace(/\btu\b/g, 'mi')}`;
const conMayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Lo que ya le pediste en esta habitación (cada versión guarda lo que pediste para ella), de lo más nuevo a lo más
 * viejo. Si no hay nada guardado, no se pinta.
 */
function TrabajosAnteriores({ entregable }: { entregable: Entregable | null }) {
  const pedidos = (entregable?.versiones ?? [])
    .filter((v) => !!v.comentarioDueno?.trim())
    .slice()
    .sort((a, b) => b.numero - a.numero);
  if (!entregable || pedidos.length === 0) return null;
  return (
    <Desplegable titulo={pedidos.length === 1 ? 'Trabajos anteriores (1)' : `Trabajos anteriores (${pedidos.length})`} className="encargo__anteriores">
      <ol className="encargo__lista">
        {pedidos.map((v) => (
          <li key={v.numero}>
            <span className="encargo__cuando">
              {fechaCorta(v.creadoEn)}
              {v.numero === entregable.version ? ' · el que ves abajo' : ''}
            </span>
            <span className="encargo__que">«{v.comentarioDueno}»</span>
          </li>
        ))}
      </ol>
    </Desplegable>
  );
}

/**
 * Mientras no le pidas nada: la hormiguita te pregunta en qué se pone a trabajar, con ideas que se tocan.
 * Con `otro`: ya te entregó un trabajo y te invita a pedirle el siguiente (esta habitación nunca se termina).
 */
function PideAlgo({ camara, otro = false, anteriores = null }: { camara: Camara; otro?: boolean; anteriores?: ReactNode }) {
  const caja = useRef<HTMLDivElement>(null);
  const nombre = ELENCO[camara.hormiga].nombre;
  const ideas = ideasDe(camara.hormiga);

  function usarIdea(idea: string) {
    vista.escribirBorrador(camara.hormiga, `${enSuVoz(idea)} `);
    // Al campo con el cursor al final: puede agregar detalles o mandarlo así.
    requestAnimationFrame(() => {
      const campo = caja.current?.querySelector<HTMLTextAreaElement>('textarea');
      if (!campo) return;
      campo.focus();
      campo.setSelectionRange(campo.value.length, campo.value.length);
    });
  }

  return (
    <div className="encargo" ref={caja}>
      <div className="encargo__cabeza">
        <span className="encargo__retrato" aria-hidden="true">
          <RetratoHormiga clave={camara.hormiga} tamano={64} />
        </span>
        <div>
          <p className="encargo__titulo">{otro ? '¿Te hago otro trabajo?' : '¿En qué me pongo a trabajar?'}</p>
          <p className="encargo__texto">
            {otro ? 'El que me pediste ya quedó: lo tienes aquí abajo. Pídeme el siguiente y te lo dejo hecho.' : 'Ya terminé lo básico. Pídeme lo que quieras y te lo dejo hecho.'}
          </p>
        </div>
      </div>
      {ideas.length > 0 && (
        <div className="encargo__ideas" role="group" aria-label={`Ideas para pedirle a ${nombre}`}>
          {ideas.map((idea) => (
            <button key={idea} type="button" className="encargo__idea" onClick={() => usarIdea(idea)}>
              <span className="encargo__mas" aria-hidden="true">
                +
              </span>
              {conMayuscula(idea)}
            </button>
          ))}
        </div>
      )}
      <Redactor hilo={camara.hormiga} camaraId={camara.id} invitacion={otro ? `Escríbele a ${nombre} tu siguiente pedido…` : `Escríbele a ${nombre} lo que quieres…`} />
      {/* Con `otro`, lo platicado va hasta abajo de la ficha (ahí está el trabajo que ya entregó). */}
      {anteriores}
      {!otro && <Historial hilo={camara.hormiga} camaraId={camara.id} />}
    </div>
  );
}

/** Paso 1 del trabajo personalizado: lo que le pediste, tal cual. */
function LoQuePediste({ camara, entregable, estado }: { camara: Camara; entregable: Entregable | null; estado: EstadoNegocio }) {
  const deLaVersion = entregable?.versiones.find((v) => v.numero === entregable.version)?.comentarioDueno ?? null;
  const ultimoTuyo = estado.mensajes.filter((m) => m.hilo === camara.hormiga && m.autor === 'dueno' && m.camaraId === camara.id).at(-1)?.texto ?? null;
  // Mientras hace lo nuevo, lo último que escribiste; ya hecho, lo que pediste para esta versión.
  const pedido = camara.estado === 'construyendo' ? (ultimoTuyo ?? deLaVersion) : (deLaVersion ?? ultimoTuyo);
  if (!pedido) return <p className="ficha__nota">Aquí queda lo que le pediste a {ELENCO[camara.hormiga].nombre}.</p>;
  return (
    <figure className="encargo__pedido">
      <figcaption>Me pediste:</figcaption>
      <blockquote>«{pedido}»</blockquote>
    </figure>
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

function EvidenciaFicha({ e }: { e: Evidencia }) {
  const fecha = fechaCorta(e.tomadoEn);
  const fuente = fuenteDeEvidencia(e.tipo, e.fuente);
  const red = e.tipo === 'dato_del_dueno' ? null : (redDeNombre(e.fuente) ?? (e.url ? redDeUrl(e.url) : null));
  return (
    <li className={`evidencia ${e.archivoUrl ? 'evidencia--con-imagen' : ''}`}>
      {e.archivoUrl && (
        // Se abre en grande aquí mismo (antes abría otra ventana; en el panel de Deska no hay ventanas).
        <div className="evidencia__miniatura">
          <ImagenAmpliable src={e.archivoUrl} alt={`Lo que vimos en ${e.fuente}`} />
        </div>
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
            <span className="evidencia__direccion">{direccionDeFuente(e.url)}</span>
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
  // La semana en tira ya dice qué día y a qué hora va cada publicación: su calendario se pliega (repetía lo mismo
  // en siete renglones antes de llegar a las imágenes).
  const conTira = bloques.some((b) => b.tipo === 'publicaciones');
  const visuales: BloqueVista[] = bloques.filter((b) => (VISUALES.has(b.tipo) && !(conTira && b.tipo === 'calendario')) || (b.tipo === 'archivo' && !!b.vistaUrl));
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
  /** Lo pendiente es una tarea: va arriba de la propuesta (ya aprobada o sin propuesta). */
  tareasPrimero?: boolean;
}

function TuSolucion({ camara, entregable, companeras, negocio, tareas, tareasPrimero = false }: PropsSolucion) {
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
    // El "¿Te gusta?" ya está arriba, en el encabezado; y si el primer bloque trae el mismo título, no se repite.
    // (Los dos primeros: a veces va antes un aviso.) Tampoco si es el mismo nombre de la habitación, que ya va en
    // el encabezado de la ficha.
    const repetido = tituloRepetido(entregable.titulo, camara.titulo, aLaVista as { titulo?: string }[]);
    contenido = (
      <>
        {!repetido && <p className="ficha__propuesta">{entregable.titulo}</p>}
        {/* Arriba: si es una versión nueva, que se vea de inmediato que tomó en cuenta lo que pediste. (En tu
            encargo, la primera versión no: "Tu pedido" ya dice qué pediste.) */}
        {!(esAlTerminar(camara.clave) && entregable.version <= 1) && <Version entregable={entregable} />}
        {companeras.length > 0 && (
          <p className="ficha__compartida">
            <span className="ficha__compartida-texto">También resuelve:</span>
            {companeras.map((c) => (
              <span key={c.id} className="ficha__compartida-chip">
                {c.titulo}
              </span>
            ))}
          </p>
        )}
        <Bloques bloques={aLaVista} llave={`${entregable.id}:${entregable.version}`} contexto={contexto} />
        {plegados.length > 0 && (
          <Desplegable titulo={plegados.length === 1 ? 'Ver el detalle' : `Ver todo el detalle (${plegados.length})`} className="ficha__detalle">
            <Bloques bloques={plegados} llave={`${entregable.id}:${entregable.version}:mas`} contexto={contexto} />
          </Desplegable>
        )}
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
    contenido = <p className="ficha__nota">{nombre} no tiene una propuesta para esto. Si así está bien para ti, aquí abajo la puedes dar por terminada.</p>;
  }

  return tareasPrimero ? (
    <>
      {tareas}
      {contenido}
    </>
  ) : (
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
        {vigente?.comentarioDueno ? <> · con lo que pediste: «{vigente.comentarioDueno}»</> : null}
      </p>
      {igual && (
        <p className="ficha__version ficha__version--igual" role="status">
          Esta versión quedó igual a la anterior. Si quieres otro cambio, cuéntaselo a {nombre} con otras palabras abajo.
        </p>
      )}
    </>
  );
}

/* ───────────── 2 (hasta abajo) · ¿Qué hacemos? ───────────── */

/** Acuerdo C: "Dar por terminada". */
const FINALIZAR: AccionCamara = { accion: 'finalizar' };

interface PropsDecision {
  camara: Camara;
  entregable: Entregable | null;
  negocio: string | null;
  tareasAbiertas: number;
  /** Sube hasta las opciones por elegir o hasta tus tareas, para no buscarlas. */
  alIrAPropuesta: (a?: 'tareas') => void;
}

function QueHacemos({ camara, entregable, negocio, tareasAbiertas, alIrAPropuesta }: PropsDecision) {
  const estado = useEstado();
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
    <p className="acciones__ayuda">
      {tareasAbiertas === 1 ? 'Te queda una tarea aquí arriba. Puedes hacerla cuando quieras.' : `Te quedan ${tareasAbiertas} tareas aquí arriba. Puedes hacerlas cuando quieras.`}{' '}
      <button type="button" className="enlace-suave acciones__ir" onClick={() => alIrAPropuesta('tareas')}>
        {tareasAbiertas === 1 ? 'Verla' : 'Verlas'}
      </button>
    </p>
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
        {estado && <Sigue camara={camara} estado={estado} />}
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
            Primero elige una de las opciones de arriba.{' '}
            <button type="button" className="enlace-suave acciones__ir" onClick={() => alIrAPropuesta()}>
              Ir a elegir
            </button>
          </p>
        )}
        {rehacer && <FormaRehacer id={`${id}-rehacer`} comentario={comentario} alCambiar={setComentario} alMandar={mandarRehacer} alCancelar={() => setRehacer(false)} ocupado={enviando === 'rehacer'} />}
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
        <p className="acciones__nota">{camara.semaforo === 'verde' ? 'Le ponemos su estrella y seguimos con lo demás.' : 'Si así te parece bien, le ponemos su estrella. Tu calificación no cambia.'}</p>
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
          {ocupado ? 'Pidiéndolo…' : comentario.trim() ? 'Rehazlo así' : 'Rehazlo'}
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

