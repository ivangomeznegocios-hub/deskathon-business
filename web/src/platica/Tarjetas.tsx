/**
 * LA PLÁTICA SIN ASPECTO DE CHAT (vuelta del dueño: "no quieren un chat más").
 *
 *  - EscenaHormiga: la hormiguita como personaje, en su escritorio, con su frase viva ("Buscando tu negocio…").
 *    Cuando necesita algo, voltea.
 *  - TarjetaActual: lo que dice, pregunta o pide AHORA, en una sola tarjeta con botones grandes.
 *  - ListaConfirmacion: lo que encontró en internet como una sola lista con "Es mío" y un solo "Continuar"
 *    (acuerdo A: con uno marcado basta; lo que no se toca no se manda y no se usa).
 *  - Historial: lo ya platicado, detrás de "Ver lo que hemos platicado".
 *
 * La caja para escribir (con micrófono) es el Redactor de siempre.
 */
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { ELENCO, RAMAS, type BotonRapido, type Camara, type ClaveHormiga, type MensajeVisible, type TarjetaVerificacion, type TipoDato } from '../../../shared/contrato';
import { mensajesDe } from '../../../shared/reductor';
import { irConHormiga } from '../dock/Dock';
import { acciones, useEstado, vista } from '../estado';
import { RetratoHormiga } from '../hormiguero';
import { plataforma } from '../plataforma';
import { urlCorta } from '../ui/formato';
import { IconoExterno, IconoPalomita } from '../ui/iconos';
import { HAY_MICROFONO } from '../ui/Microfono';
import { recortarTexto } from '../ui/Plegable';
import { IconoRed, NOMBRE_RED, type Red } from '../ui/Redes';
import { bloqueActual, esBotonDespues, esperaRespuesta, seContestaEscribiendo } from './hilo';
import { mandar, usePendientes } from './pendientes';
import { Adjuntos, Peticion, TextoConEnlaces } from './Platica';

/* ───────────── Lectura del hilo ───────────── */

export { bloqueActual, esperaRespuesta };

/** "La Gerenta" / "Marca". */
export function quien(hilo: ClaveHormiga): string {
  return hilo === 'gerenta' ? 'La Gerenta' : ELENCO[hilo].nombre;
}

export interface Hilo {
  mensajes: MensajeVisible[];
  bloque: MensajeVisible[];
  ultimo: MensajeVisible | null;
  /** Lo que el dueño acaba de mandar y todavía va en camino. */
  enviando: boolean;
  /** Frase viva mientras piensa o busca. */
  actividad: string | null;
  /** Espera algo del dueño ahora mismo (botones, una lista o una petición). */
  pregunta: boolean;
  /** Preguntó algo que se contesta escribiendo (o dictando) en la caja de abajo. */
  abierta: boolean;
}

export function useHilo(hilo: ClaveHormiga): Hilo {
  const estado = useEstado();
  const pendientes = usePendientes();
  const mensajes = useMemo(() => (estado ? mensajesDe(estado, hilo) : []), [estado, hilo]);
  const bloque = useMemo(() => bloqueActual(mensajes), [mensajes]);
  const ultimo = mensajes[mensajes.length - 1] ?? null;
  const enviando = pendientes.envios.some((e) => e.hilo === hilo);
  const actividad = estado?.actividad[hilo] ?? null;
  const pregunta = !enviando && esperaRespuesta(ultimo);
  const abierta = !enviando && !pregunta && !actividad && ultimo?.autor === 'hormiga' && /\?\s*$/.test(ultimo.texto.trim());
  return { mensajes, bloque, ultimo, enviando, actividad, pregunta, abierta };
}

/* ───────────── La hormiguita como personaje ───────────── */

export type ModoEscena = 'trabajando' | 'pregunta' | 'tranquila';

interface PropsEscena {
  clave: ClaveHormiga;
  modo: ModoEscena;
  frase: string | null;
  /** Mientras busca al negocio en internet: los íconos de las redes se van encendiendo uno por uno. */
  buscando?: boolean;
  /** Lo que va debajo de su frase (p. ej. la barra de avance). */
  children?: ReactNode;
}

const DONDE_BUSCA: Red[] = ['google', 'google_maps', 'instagram', 'facebook', 'tiktok', 'sitio'];

/** Quita los "…" del final: los puntitos animados ya dicen que sigue trabajando. */
const sinPuntos = (texto: string) => texto.replace(/(\s*(…|\.{2,}))+\s*$/, '');

export function EscenaHormiga({ clave, modo, frase, buscando = false, children }: PropsEscena) {
  const color = ELENCO[clave].color;
  return (
    <div className={`personaje personaje--${modo}`} style={{ '--color-hormiga': color } as CSSProperties}>
      <div className="personaje__dibujo" aria-hidden="true">
        <span className="personaje__hormiga" key={modo}>
          <RetratoHormiga clave={clave} tamano={52} estado={modo === 'trabajando' ? 'trabajando' : modo === 'pregunta' ? 'te_necesita' : null} etiqueta="" />
        </span>
        <Escritorio />
        {modo === 'pregunta' && <span className="personaje__globo">?</span>}
      </div>
      <div className="personaje__lado">
        {frase && (
          <p className="personaje__frase" aria-live="polite">
            <span className="solo-lector">{quien(clave)}: </span>
            {modo === 'trabajando' ? sinPuntos(frase) : frase}
            {modo === 'trabajando' && (
              <span className="puntitos" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
            )}
          </p>
        )}
        {buscando && modo === 'trabajando' && (
          <span className="personaje__busca" aria-hidden="true">
            {DONDE_BUSCA.map((r, i) => (
              <span key={r} className="personaje__red" style={{ animationDelay: `${i * 0.45}s` }}>
                <IconoRed red={r} tamano={22} />
              </span>
            ))}
          </span>
        )}
        {children}
      </div>
    </div>
  );
}

/** Escritorio pixel con su computadora (la pantalla parpadea mientras trabaja). */
function Escritorio() {
  return (
    <svg className="personaje__escritorio" width="88" height="37" viewBox="0 0 52 22" shapeRendering="crispEdges" focusable="false" aria-hidden="true">
      <rect x="30" y="2" width="16" height="11" fill="#3b3335" />
      <rect x="31" y="3" width="14" height="9" className="personaje__pantalla" fill="#7dd3fc" />
      <rect x="33" y="5" width="8" height="1" fill="#e0f2fe" className="personaje__renglon" />
      <rect x="33" y="7" width="10" height="1" fill="#e0f2fe" className="personaje__renglon personaje__renglon--2" />
      <rect x="33" y="9" width="6" height="1" fill="#e0f2fe" className="personaje__renglon personaje__renglon--3" />
      <rect x="36" y="13" width="4" height="2" fill="#3b3335" />
      <rect x="8" y="12" width="9" height="3" fill="#fffdf9" />
      <rect x="9" y="11" width="9" height="1" fill="#f1e7da" />
      <rect x="0" y="15" width="52" height="3" fill="#9a6431" />
      <rect x="0" y="18" width="52" height="1" fill="#7a4c22" />
      <rect x="3" y="19" width="3" height="3" fill="#7a4c22" />
      <rect x="46" y="19" width="3" height="3" fill="#7a4c22" />
    </svg>
  );
}

/* ───────────── Lo que dice, pregunta o pide ahora ───────────── */

interface PropsTarjeta {
  hilo: ClaveHormiga;
  /** Dentro de la ficha de una habitación: solo lo que es de esa habitación (o general). */
  camaraId?: string | null;
  /** Texto si no hay nada que mostrar. */
  vacia?: ReactNode;
}

/** Lo que una hormiguita solo dijo se queda como tarjeta de ahora unos minutos; después, en lo ya platicado. */
const VIGENCIA_DICHO_MS = 4 * 60_000;

/** La única tarjeta "de ahora" de una hormiguita. */
export function TarjetaActual({ hilo, camaraId = null, vacia = null }: PropsTarjeta) {
  const estado = useEstado();
  const h = useHilo(hilo);
  if (!estado || h.enviando) return <>{vacia}</>;
  const bloque = camaraId ? h.bloque.filter((m) => !m.camaraId || m.camaraId === camaraId) : h.bloque;
  if (bloque.length === 0) return <>{vacia}</>;
  const ultimo = bloque[bloque.length - 1];
  // En una ficha, si lo último que preguntó es de otra habitación, no se repite aquí (está en su panel).
  if (camaraId && h.ultimo && h.ultimo.id !== ultimo.id && esperaRespuesta(h.ultimo)) return <>{vacia}</>;
  const pregunta = esperaRespuesta(ultimo) && ultimo.id === h.ultimo?.id;
  const abierta = !pregunta && /\?\s*$/.test(ultimo.texto.trim()) && ultimo.id === h.ultimo?.id;
  // Algo que solo dijo (sin preguntar) y ya tiene rato: queda en lo platicado, no como tarjeta de ahora.
  if (!pregunta && !abierta && Date.now() - Date.parse(ultimo.creadoEn) > VIGENCIA_DICHO_MS) return <>{vacia}</>;
  const verbo = ultimo.tarjetas.length > 0 ? 'encontró esto' : ultimo.pide ? 'te pide' : pregunta || abierta ? 'te pregunta' : 'dice';
  const camaraDelMensaje = !camaraId && ultimo.camaraId ? estado.camaras.find((c) => c.id === ultimo.camaraId) : null;
  // Si pide algo (captura, foto), su tarjeta ya trae "Dejar para después": no se repite en los botones.
  const botones = ultimo.pide ? ultimo.botones.filter((b) => !esDespues(b)) : ultimo.botones;
  const escribirla = pregunta && seContestaEscribiendo(ultimo);

  return (
    <article
      className={`tarjeta-hormiga ${pregunta || abierta ? 'tarjeta-hormiga--pregunta' : ''}`}
      style={{ '--color-hormiga': ELENCO[hilo].color } as CSSProperties}
      key={ultimo.id}
      aria-label={`${quien(hilo)} ${verbo}`}
    >
      <p className="tarjeta-hormiga__quien">
        {quien(hilo)} {verbo}
        {camaraDelMensaje && pregunta && (
          <button type="button" className="tarjeta-hormiga__sobre" onClick={() => vista.abrirCamara(camaraDelMensaje.id)}>
            Sobre «{camaraDelMensaje.titulo}»
          </button>
        )}
      </p>
      {/* Una sola cosa a la vez: lo último que dijo (lo anterior queda en "Ver lo que hemos platicado"). */}
      <TextoDeMensaje m={ultimo} />
      {ultimo.adjuntos.length > 0 && <Adjuntos adjuntos={ultimo.adjuntos} />}
      {escribirla && <Contestar hilo={hilo} />}
      {pregunta && ultimo.tarjetas.length > 0 && <ListaConfirmacion m={ultimo} />}
      {pregunta && ultimo.tarjetas.length === 0 && botones.length > 0 && <BotonesGrandes m={{ ...ultimo, botones }} />}
      {pregunta && ultimo.pide && <Peticion pide={ultimo.pide} hilo={hilo} camaraId={ultimo.camaraId} activa />}
      {abierta && <Contestar hilo={hilo} />}
      {!pregunta && <IrCon texto={hilo === 'gerenta' ? ultimo.texto : ''} camara={camaraDelMensaje ?? null} />}
    </article>
  );
}

/**
 * La Gerenta como ayuda: si en su respuesta dice con quién ir ("eso lo ve Marca"), queda el botón para ir de un
 * toque (baja a su túnel y abre lo que tiene pendiente, igual que el dock).
 */
function IrCon({ texto, camara }: { texto: string; camara: Camara | null }) {
  const estado = useEstado();
  if (!estado) return null;
  // "ve con Marca", "pídeselo a Redes", "eso lo ve Visibilidad", "el túnel de Publicidad" (no "Marca lo que…").
  const nombradas = RAMAS.filter((r) =>
    new RegExp(`(^|[^\\p{L}])([Cc]on|a|[Dd]e|[Vv]e|lo ve|la ve|hace|hacen|le toca a|[Pp]regúntale a|[Pp]ídeselo a)\\s+${ELENCO[r].nombre}([^\\p{L}]|$)`, 'u').test(texto),
  )
    .filter((r) => r !== camara?.hormiga && estado.hormigas.some((x) => x.clave === r && x.activada))
    .slice(0, camara ? 1 : 2);
  if (nombradas.length === 0 && !camara) return null;
  return (
    <div className="tarjeta-hormiga__ir">
      {/* Su respuesta va ligada a una habitación: se abre de un toque. */}
      {camara && (
        <button type="button" className="boton boton--principal" onClick={() => vista.abrirCamara(camara.id)}>
          <RetratoHormiga clave={camara.hormiga} tamano={26} etiqueta="" />
          Ver «{camara.titulo}»
        </button>
      )}
      {nombradas.map((r) => (
        <button key={r} type="button" className="boton boton--suave" style={{ '--color-hormiga': ELENCO[r].color } as CSSProperties} onClick={() => irConHormiga(estado, r)}>
          <RetratoHormiga clave={r} tamano={26} etiqueta="" />
          Ir con {ELENCO[r].nombre}
        </button>
      ))}
    </div>
  );
}

function TextoDeMensaje({ m }: { m: MensajeVisible }) {
  const [todo, setTodo] = useState(false);
  if (!m.texto.trim()) return null;
  const corto = recortarTexto(m.texto, 260);
  return (
    <div className="tarjeta-hormiga__texto">
      <TextoConEnlaces texto={!corto || todo ? m.texto : corto} className="tarjeta-hormiga__parrafo" />
      {corto && (
        <button type="button" className="plegado__mas" aria-expanded={todo} onClick={() => setTodo((t) => !t)}>
          {todo ? 'Ver menos' : 'Ver todo'}
        </button>
      )}
    </div>
  );
}

/** "Contéstalo aquí abajo": lleva a la caja de escribir (con micrófono, si el navegador puede dictar). */
function Contestar({ hilo }: { hilo: ClaveHormiga }) {
  return (
    <button type="button" className="boton boton--principal tarjeta-hormiga__contestar" onClick={() => enfocarRedactor(hilo)}>
      {HAY_MICROFONO ? 'Contéstalo aquí abajo: escribe o dicta' : 'Contéstalo aquí abajo'}
    </button>
  );
}

/** Lleva el foco a la caja de escribir de ese hilo (la de abajo del panel). */
export function enfocarRedactor(hilo: ClaveHormiga): void {
  const campo = document.querySelector<HTMLTextAreaElement>(`[data-redactor="${hilo}"]`);
  campo?.focus();
  campo?.scrollIntoView({ block: 'nearest' });
}

/* ───────────── Botones grandes ───────────── */

const esDespues = esBotonDespues;

export function BotonesGrandes({ m, alTocar }: { m: MensajeVisible; alTocar?: (b: BotonRapido) => Promise<boolean> | boolean }) {
  const [tocado, setTocado] = useState<string | null>(null);
  return (
    <div className="tarjeta-hormiga__botones" role="group" aria-label="Elige una respuesta">
      {m.botones.map((b) => (
        <button
          key={b.valor}
          type="button"
          className={['rapido', esDespues(b) ? 'rapido--despues' : '', tocado === b.valor ? 'rapido--tocado' : ''].filter(Boolean).join(' ')}
          disabled={tocado !== null}
          onClick={async () => {
            setTocado(b.valor);
            const ok = alTocar ? await alTocar(b) : await mandar(m.hilo, b.texto, { boton: b.valor, camaraId: m.camaraId });
            if (!ok) setTocado(null);
          }}
        >
          {b.texto}
        </button>
      ))}
    </div>
  );
}

/* ───────────── Una sola lista con "Continuar" (acuerdo A) ───────────── */

type Eleccion = 'si' | 'no' | null;

/** Lo que el dueño ve en cada renglón: una red o página ("Es mío") o un dato leído en su página ("Está bien"). */
const NOMBRE_DATO: Record<TipoDato, string> = { telefono: 'Teléfono', whatsapp: 'WhatsApp', correo: 'Correo', direccion: 'Dirección', horario: 'Horario' };

export function ListaConfirmacion({ m }: { m: MensajeVisible }) {
  const tarjetas = m.tarjetas;
  const [eleccion, setEleccion] = useState<Record<string, Eleccion>>(() =>
    Object.fromEntries(tarjetas.map((t) => [t.activoId, t.estado !== 'pendiente' ? t.estado : t.marcada ? 'si' : null])),
  );
  const [mandando, setMandando] = useState(false);
  const marcadas = tarjetas.filter((t) => eleccion[t.activoId] === 'si').length;
  const yaMarcadas = tarjetas.length > 0 && tarjetas.every((t) => t.marcada || t.estado === 'si');
  const sonDatos = tarjetas.length > 0 && tarjetas.every((t) => !!t.dato || !!t.origen);

  function elegir(id: string, valor: 'si' | 'no') {
    setEleccion((e) => ({ ...e, [id]: e[id] === valor ? null : valor }));
  }

  async function continuar() {
    setMandando(true);
    // Solo lo que el dueño marcó (sí o no) y que cambió; lo que no tocó no se manda: se queda sin usar.
    const respuestas = tarjetas.flatMap((t) => {
      const valor = eleccion[t.activoId];
      return valor && valor !== t.estado ? [{ activoId: t.activoId, confirmado: valor }] : [];
    });
    let ok: boolean;
    if (m.hilo === 'gerenta') {
      ok = await acciones.continuarLista(respuestas);
    } else {
      // Solo la Gerenta manda listas; si algún día otra hormiguita manda una, se contesta en su propio hilo.
      for (const r of respuestas) await acciones.confirmarActivo(r.activoId, r.confirmado);
      ok = await mandar(m.hilo, 'Continuar', { boton: 'identidad_continuar', camaraId: m.camaraId });
    }
    if (!ok) setMandando(false);
  }

  return (
    <div className="confirma">
      <ul className="confirma__lista">
        {tarjetas.map((t) => (
          <RenglonConfirma key={t.activoId} t={t} eleccion={eleccion[t.activoId] ?? null} alElegir={(v) => elegir(t.activoId, v)} bloqueado={mandando} />
        ))}
      </ul>
      <p className="confirma__nota" aria-live="polite">
        {yaMarcadas
          ? 'Ya marqué lo que vi. Si algo no está bien, toca "No" y luego Continuar.'
          : marcadas === 0
            ? sonDatos
              ? 'Marca lo que esté bien. Lo que no marques no lo usamos.'
              : 'Marca lo que sea tuyo. Con uno basta; lo demás no lo usamos.'
            : marcadas === 1
              ? 'Con eso me pongo a trabajar. Si hay otro tuyo, márcalo también.'
              : `Marcaste ${marcadas}. Con eso me pongo a trabajar.`}
      </p>
      <div className="confirma__pie">
        <button type="button" className="boton boton--principal boton--grande boton--ancho" onClick={continuar} disabled={mandando}>
          {mandando ? 'Anotando…' : marcadas > 0 && !yaMarcadas ? `Continuar (${marcadas === 1 ? '1 marcado' : `${marcadas} marcados`})` : 'Continuar'}
        </button>
      </div>
    </div>
  );
}

function RenglonConfirma({ t, eleccion, alElegir, bloqueado }: { t: TarjetaVerificacion; eleccion: Eleccion; alElegir: (v: 'si' | 'no') => void; bloqueado: boolean }) {
  const red: Red = t.dato ? (t.dato === 'whatsapp' ? 'whatsapp' : t.dato === 'telefono' ? 'telefono' : t.dato === 'correo' ? 'correo' : t.dato) : (t.tipo as Red);
  const nombre = t.dato ? NOMBRE_DATO[t.dato] : (NOMBRE_RED[red] ?? 'Enlace');
  const abrible = /^https?:\/\//i.test(t.url ?? '');
  const si = t.dato ? 'Está bien' : 'Es mío';
  return (
    <li className={`confirma__renglon ${eleccion ? `confirma__renglon--${eleccion}` : ''}`}>
      <span className="confirma__icono">
        <IconoRed red={red} tamano={34} />
      </span>
      <div className="confirma__datos">
        <span className="confirma__red">{nombre}</span>
        <strong className="confirma__titulo">{t.titulo || urlCorta(t.url, 40)}</strong>
        {t.descripcion && t.dato && <span className="confirma__descripcion">{t.descripcion}</span>}
        {abrible && !t.dato && (
          <button type="button" className="confirma__enlace" onClick={() => plataforma.abrirEnlace(t.url)} title={urlCorta(t.url, 200)}>
            <span className="confirma__enlace-texto">{urlCorta(t.url, 38)}</span>
            <IconoExterno tamano={13} />
          </button>
        )}
        {t.origen && <span className="confirma__origen">{t.origen}</span>}
      </div>
      <div className="confirma__opciones" role="group" aria-label={t.dato ? `¿${nombre} ${t.titulo} está bien?` : `¿${nombre} ${t.titulo} es tuyo?`}>
        <button type="button" className="confirma__si" aria-pressed={eleccion === 'si'} disabled={bloqueado} onClick={() => alElegir('si')}>
          {eleccion === 'si' && <IconoPalomita tamano={16} />}
          {si}
        </button>
        <button type="button" className="confirma__no" aria-pressed={eleccion === 'no'} disabled={bloqueado} onClick={() => alElegir('no')}>
          No
        </button>
      </div>
    </li>
  );
}

/* ───────────── Lo ya platicado ───────────── */

export function Historial({ hilo, camaraId = null }: { hilo: ClaveHormiga; camaraId?: string | null }) {
  const estado = useEstado();
  const [abierto, setAbierto] = useState(false);
  const todos = useMemo(() => (estado ? mensajesDe(estado, hilo) : []), [estado, hilo]);
  const mensajes = camaraId ? todos.filter((m) => !m.camaraId || m.camaraId === camaraId) : todos;
  if (mensajes.length === 0) return null;
  return (
    <section className="historial">
      <button type="button" className="historial__boton" aria-expanded={abierto} onClick={() => setAbierto((a) => !a)}>
        <span className="desplegable__flecha" aria-hidden="true" />
        {abierto ? 'Ocultar lo que hemos platicado' : `Ver lo que hemos platicado (${mensajes.length})`}
      </button>
      {abierto && (
        <ol className="historial__lista" aria-label={`Lo que has platicado con ${quien(hilo)}`}>
          {mensajes.map((m) => (
            <EntradaHistorial key={m.id} m={m} />
          ))}
        </ol>
      )}
    </section>
  );
}

const RESPUESTA: Record<TarjetaVerificacion['estado'], string> = { si: 'Es tuyo', no: 'No es tuyo', pendiente: 'Sin marcar' };

function EntradaHistorial({ m }: { m: MensajeVisible }) {
  const tuya = m.autor === 'dueno';
  return (
    <li className={`historial__entrada ${tuya ? 'historial__entrada--tu' : ''}`} style={{ '--color-hormiga': ELENCO[m.hilo].color } as CSSProperties}>
      <span className="historial__quien">
        {!tuya && <RetratoHormiga clave={m.hilo} tamano={20} etiqueta="" />}
        {tuya ? 'Tú' : ELENCO[m.hilo].nombre}
      </span>
      {m.texto.trim() && <TextoConEnlaces texto={m.texto} className="historial__texto" />}
      {m.tarjetas.length > 0 && (
        <ul className="historial__tarjetas">
          {m.tarjetas.map((t) => (
            <li key={t.activoId}>
              <IconoRed red={t.tipo} tamano={16} />
              {t.titulo || urlCorta(t.url, 30)} · <strong>{RESPUESTA[t.estado]}</strong>
            </li>
          ))}
        </ul>
      )}
      {m.adjuntos.length > 0 && <Adjuntos adjuntos={m.adjuntos} />}
    </li>
  );
}
