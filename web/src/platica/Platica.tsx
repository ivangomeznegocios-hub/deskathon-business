/**
 * Plática: el MISMO componente para el hilo de la Gerenta y el mini-chat de cada hormiguita.
 *  - Burbujas (tú a la derecha, la hormiguita a la izquierda con su retrato).
 *  - Botones grandes de respuesta rápida: solo en el último mensaje del hilo.
 *  - Tarjetas "Encontré esto en internet, ¿es tu negocio?" → [Sí, es el mío] [No, es otro].
 *  - Petición destacada cuando la hormiguita necesita algo (siempre se puede dejar para después).
 *  - Mientras piensa: su frase viva (estado.actividad[hilo]). Nunca una rueda.
 */
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import {
  ELENCO,
  type ArchivoRef,
  type ClaveHormiga,
  type MensajeVisible,
  type PeticionDueno,
  type TarjetaVerificacion as Tarjeta,
} from '../../../shared/contrato';
import { mensajesDe } from '../../../shared/reductor';
import { acciones, urlPropia, useEstado, vista } from '../estado';
import { RetratoHormiga } from '../hormiguero';
import { plataforma } from '../plataforma';
import { NOMBRE_ACTIVO, pesoLegible, urlCorta } from '../ui/formato';
import { IconoArchivo, IconoExterno, IconoFoto, IconoPalomita } from '../ui/iconos';
import { Imagen } from '../ui/Imagen';
import { prefiereQuieto } from '../ui/medida';
import { posponerCaptura } from '../trabajo/memoria';
import { mandar, subirYMandar, usePendientes } from './pendientes';

interface Props {
  hilo: ClaveHormiga;
  /** Cámara desde la que se platica (mini-chat de la ficha). */
  camaraId?: string | null;
  /** Muestra solo los últimos mensajes con "Ver mensajes anteriores". */
  compacta?: boolean;
  /** Algo que va después de los mensajes (p. ej. el llamado del equipo). */
  despues?: ReactNode;
  /** Cambia cuando crece lo de `despues` (cada llegada del llamado): la plática lo sigue hasta abajo. */
  firmaDespues?: string;
}

const ULTIMOS = 4;

export function Platica({ hilo, camaraId = null, compacta = false, despues, firmaDespues = '' }: Props) {
  const estado = useEstado();
  const pendientes = usePendientes();
  const [verTodo, setVerTodo] = useState(false);
  const fin = useRef<HTMLDivElement>(null);

  const mensajes = useMemo(() => (estado ? mensajesDe(estado, hilo) : []), [estado, hilo]);
  const enviando = pendientes.envios.filter((e) => e.hilo === hilo);
  const actividad = estado?.actividad[hilo] ?? null;
  const ultimo = mensajes[mensajes.length - 1] ?? null;

  const recortar = compacta && !verTodo && mensajes.length > ULTIMOS;
  const visibles = recortar ? mensajes.slice(-ULTIMOS) : mensajes;

  useSeguirAlFinal(
    fin,
    `${mensajes.length}|${enviando.length}|${actividad ?? ''}|${ultimo?.tarjetas.map((t) => t.estado).join('')}|${firmaDespues}`,
    enviando.length > 0,
    ultimo?.autor === 'dueno' ? ultimo.id : null,
  );

  if (!estado) return null;
  const nombre = ELENCO[hilo].nombre;

  return (
    <div className="platica">
      {recortar && (
        <button type="button" className="platica__anteriores" onClick={() => setVerTodo(true)}>
          Ver {mensajes.length - ULTIMOS === 1 ? 'el mensaje anterior' : `los ${mensajes.length - ULTIMOS} mensajes anteriores`}
        </button>
      )}

      {mensajes.length === 0 && enviando.length === 0 && !actividad && (
        <p className="platica__vacia">
          {hilo === 'gerenta'
            ? 'Aquí platicas con la Gerenta.'
            : `Aquí platicas con ${nombre}: pídele ajustes o mándale fotos y precios para que tu solución quede mejor.`}
        </p>
      )}

      <ol className="platica__lista" aria-live="polite" aria-relevant="additions" aria-label={`Plática con ${nombre}`}>
        {visibles.map((m) => (
          <Burbuja key={m.id} m={m} esUltimo={m.id === ultimo?.id} camaraActual={camaraId} />
        ))}
        {enviando.map((e) => (
          <li key={`envio-${e.id}`} className="burbuja burbuja--tu burbuja--enviando">
            <div className="burbuja__cuerpo">
              <p className="burbuja__texto">{e.texto}</p>
              {e.adjuntos.length > 0 && <Adjuntos adjuntos={e.adjuntos} />}
              <span className="burbuja__nota">Enviando…</span>
            </div>
          </li>
        ))}
        {actividad && <Pensando hilo={hilo} texto={actividad} />}
      </ol>
      {despues}
      <div ref={fin} className="platica__fin" aria-hidden="true" />
    </div>
  );
}

/* ───────────── Burbuja ───────────── */

function Burbuja({ m, esUltimo, camaraActual }: { m: MensajeVisible; esUltimo: boolean; camaraActual: string | null }) {
  const estado = useEstado();
  const tuya = m.autor === 'dueno';
  const ficha = ELENCO[m.hilo];
  const camaraDelMensaje = m.camaraId && m.camaraId !== camaraActual ? estado?.camaras.find((c) => c.id === m.camaraId) : null;

  return (
    <li className={`burbuja ${tuya ? 'burbuja--tu' : 'burbuja--hormiga'}`} style={{ '--color-hormiga': ficha.color } as CSSProperties}>
      {!tuya && (
        <span className="burbuja__retrato" aria-hidden="true">
          <RetratoHormiga clave={m.hilo} tamano={30} />
        </span>
      )}
      <div className="burbuja__cuerpo">
        <span className="burbuja__autor">{tuya ? 'Tú' : ficha.nombre}</span>
        {camaraDelMensaje && (
          <button type="button" className="burbuja__sobre" onClick={() => vista.abrirCamara(camaraDelMensaje.id)}>
            Sobre «{camaraDelMensaje.titulo}»
          </button>
        )}
        {m.texto && <TextoConEnlaces texto={m.texto} />}
        {m.adjuntos.length > 0 && <Adjuntos adjuntos={m.adjuntos} />}
        {m.pide && !tuya && (
          <Peticion
            pide={m.pide}
            hilo={m.hilo}
            camaraId={m.camaraId}
            // Dentro de la ficha de esa misma cámara la petición viva ya se ve arriba ("Qué encontramos"):
            // aquí queda solo como recuerdo, sin botones repetidos.
            activa={(esUltimo || !!camaraPide(m.camaraId)) && !(camaraActual && m.camaraId === camaraActual && camaraPide(m.camaraId))}
          />
        )}
        {m.tarjetas.length > 0 && (
          <div className="verificaciones">
            {m.tarjetas.map((t) => (
              <TarjetaVerificacion key={t.activoId} t={t} />
            ))}
          </div>
        )}
        {esUltimo && !tuya && m.botones.length > 0 && <BotonesRapidos m={m} />}
      </div>
    </li>
  );

  function camaraPide(id: string | null) {
    return id ? estado?.camaras.find((c) => c.id === id)?.necesita : null;
  }
}

/** Solo las direcciones completas (https://…) se vuelven botón; se abren por la plataforma. */
export function TextoConEnlaces({ texto, className = 'burbuja__texto' }: { texto: string; className?: string }) {
  const partes = texto.split(/(https?:\/\/[^\s<>"']+)/g);
  return (
    <p className={className}>
      {partes.map((parte, i) =>
        /^https?:\/\//.test(parte) ? (
          <button key={i} type="button" className="enlace-en-texto" onClick={() => plataforma.abrirEnlace(parte.replace(/[.,;:!?)]+$/, ''))}>
            {urlCorta(parte)}
          </button>
        ) : (
          <span key={i}>{parte}</span>
        ),
      )}
    </p>
  );
}

export function Adjuntos({ adjuntos }: { adjuntos: ArchivoRef[] }) {
  return (
    <ul className="adjuntos">
      {adjuntos.map((a) =>
        a.mime.startsWith('image/') ? (
          <li key={a.id} className="adjuntos__foto">
            <button type="button" onClick={() => plataforma.abrirEnlace(urlPropia(a.url))} aria-label={`Abrir ${a.nombre}`}>
              <Imagen src={a.url} alt={a.nombre} />
            </button>
          </li>
        ) : (
          <li key={a.id} className="adjuntos__archivo">
            <IconoArchivo tamano={18} />
            <span className="adjuntos__nombre">{a.nombre}</span>
            <span className="adjuntos__peso">{pesoLegible(a.peso)}</span>
          </li>
        ),
      )}
    </ul>
  );
}

/* ───────────── Respuestas rápidas ───────────── */

function BotonesRapidos({ m }: { m: MensajeVisible }) {
  const [tocado, setTocado] = useState<string | null>(null);
  return (
    <div className="rapidos" role="group" aria-label="Respuestas rápidas">
      {m.botones.map((b) => (
        <button
          key={b.valor}
          type="button"
          className={`rapido ${tocado === b.valor ? 'rapido--tocado' : ''}`}
          disabled={tocado !== null}
          onClick={async () => {
            setTocado(b.valor);
            const ok = await mandar(m.hilo, b.texto, { boton: b.valor, camaraId: m.camaraId });
            if (!ok) setTocado(null);
          }}
        >
          {b.texto}
        </button>
      ))}
    </div>
  );
}

/* ───────────── "Encontré esto en internet, ¿es tu negocio?" ───────────── */

function TarjetaVerificacion({ t }: { t: Tarjeta }) {
  const [mandando, setMandando] = useState<'si' | 'no' | null>(null);
  const [cambiando, setCambiando] = useState(false);

  async function responder(confirmado: 'si' | 'no') {
    setMandando(confirmado);
    await acciones.confirmarActivo(t.activoId, confirmado);
    setMandando(null);
    setCambiando(false);
  }

  const pendiente = t.estado === 'pendiente' || cambiando;
  const red = NOMBRE_ACTIVO[t.tipo] ?? 'Enlace';

  return (
    <article className={`verificacion verificacion--${t.estado}`} aria-label={`${red}: ${t.titulo}`}>
      <div className="verificacion__cabeza">
        <span className="verificacion__foto">
          <Imagen src={t.imagenUrl} alt="" respaldo={<span className="verificacion__inicial">{(t.titulo || red).slice(0, 1).toUpperCase()}</span>} />
        </span>
        <div className="verificacion__datos">
          <span className="verificacion__red">{red}</span>
          <h4 className="verificacion__titulo">{t.titulo}</h4>
          {t.descripcion && <p className="verificacion__descripcion">{t.descripcion}</p>}
        </div>
      </div>
      <button type="button" className="verificacion__enlace" onClick={() => plataforma.abrirEnlace(t.url)} title={urlCorta(t.url, 200)}>
        <span className="verificacion__enlace-texto">{urlCorta(t.url, 40)}</span>
        <IconoExterno tamano={14} />
      </button>
      {pendiente ? (
        <>
          <p className="verificacion__pregunta">Encontré esto en internet, ¿es tu negocio?</p>
          <div className="verificacion__botones">
            <button type="button" className="boton boton--si" disabled={mandando !== null} onClick={() => responder('si')}>
              {mandando === 'si' ? 'Anotando…' : 'Sí, es el mío'}
            </button>
            <button type="button" className="boton boton--suave" disabled={mandando !== null} onClick={() => responder('no')}>
              {mandando === 'no' ? 'Anotando…' : 'No, es otro'}
            </button>
          </div>
        </>
      ) : (
        <p className={`verificacion__respuesta verificacion__respuesta--${t.estado}`}>
          {t.estado === 'si' ? (
            <>
              <IconoPalomita tamano={16} /> Es tuyo: lo vamos a revisar.
            </>
          ) : (
            <>No es tuyo: no lo usamos.</>
          )}
          <button type="button" className="enlace-suave" onClick={() => setCambiando(true)}>
            Cambiar
          </button>
        </p>
      )}
    </article>
  );
}

/* ───────────── Petición destacada ───────────── */

const TEXTO_SUBIR: Record<PeticionDueno['tipo'], string> = {
  captura: 'Subir captura',
  foto: 'Subir foto',
  archivo: 'Subir archivo',
  dato: 'Escribirlo',
};

/** Cuando ya lo dejó para después: se le recuerda sin insistir (sin otro "Después"). */
const TEXTO_CALMA: Record<PeticionDueno['tipo'], string> = {
  captura: 'Cuando puedas, mándanos una captura y lo revisamos con eso.',
  foto: 'Cuando puedas, mándanos una foto y la usamos.',
  archivo: 'Cuando puedas, mándanos el archivo y lo tomamos en cuenta.',
  dato: 'Cuando puedas, escríbenos el dato y lo tomamos en cuenta.',
};

interface PropsPeticion {
  pide: PeticionDueno;
  hilo: ClaveHormiga;
  camaraId: string | null;
  activa: boolean;
  /**
   * La petición la pone la pantalla (cámara en gris sin `necesita` del servidor). Su "Después" solo se
   * anota aquí: mandarle `omitir` al servidor dejaría TODA la cámara para después, con su solución.
   */
  local?: boolean;
  /** Ya la dejó para después (o la cámara ya está lista): se muestra tranquila, sin otro "Después". */
  pospuesta?: boolean;
}

export function Peticion({ pide, hilo, camaraId, activa, local = false, pospuesta = false }: PropsPeticion) {
  const pendientes = usePendientes();
  const entrada = useRef<HTMLInputElement>(null);
  const [hecho, setHecho] = useState<'subido' | 'despues' | null>(null);
  const subiendo = pendientes.subiendo[hilo];
  const calma = pospuesta && !hecho;

  async function despues() {
    setHecho('despues');
    // Lo que sigue en gris ya no se vuelve a pedir con insistencia (tampoco después de recargar).
    if (camaraId) posponerCaptura(camaraId);
    if (local) return;
    // Con petición del servidor, `omitir` solo salta la petición: la cámara sigue y su solución se arma igual.
    if (camaraId) await acciones.accionCamara(camaraId, { accion: 'omitir' });
    else await mandar(hilo, 'Lo dejo para después.', { boton: 'despues', camaraId });
  }

  function escribir() {
    const campo = document.querySelector<HTMLTextAreaElement>(`[data-redactor="${hilo}"]`);
    campo?.focus();
  }

  return (
    <div className={['peticion', activa ? '' : 'peticion--pasada', calma ? 'peticion--calma' : ''].filter(Boolean).join(' ')}>
      <p className="peticion__texto">
        <span className="peticion__icono" aria-hidden="true">
          {pide.tipo === 'dato' ? '✎' : <IconoFoto tamano={18} />}
        </span>
        {calma ? TEXTO_CALMA[pide.tipo] : pide.texto}
      </p>
      {activa && !hecho && (
        <div className="peticion__botones">
          {pide.tipo === 'dato' ? (
            <button type="button" className={`boton ${calma ? 'boton--suave' : 'boton--principal'}`} onClick={escribir}>
              {TEXTO_SUBIR.dato}
            </button>
          ) : (
            <>
              <button type="button" className={`boton ${calma ? 'boton--suave' : 'boton--principal'}`} disabled={!!subiendo} onClick={() => entrada.current?.click()}>
                {subiendo ?? TEXTO_SUBIR[pide.tipo]}
              </button>
              <input
                ref={entrada}
                type="file"
                hidden
                accept={pide.tipo === 'archivo' ? undefined : 'image/*'}
                onChange={async (e) => {
                  const archivos = Array.from(e.currentTarget.files ?? []);
                  e.currentTarget.value = '';
                  if (archivos.length && (await subirYMandar(hilo, archivos, camaraId))) setHecho('subido');
                }}
              />
            </>
          )}
          {!calma && (
            <button type="button" className="boton boton--fantasma" onClick={despues}>
              Dejar para después
            </button>
          )}
        </div>
      )}
      {hecho === 'subido' && <p className="peticion__hecho">¡Gracias! Ya lo tiene.</p>}
      {hecho === 'despues' && <p className="peticion__hecho">Va, lo dejamos para después.</p>}
    </div>
  );
}

/* ───────────── Pensando ───────────── */

function Pensando({ hilo, texto }: { hilo: ClaveHormiga; texto: string }) {
  return (
    <li className="burbuja burbuja--hormiga burbuja--pensando" style={{ '--color-hormiga': ELENCO[hilo].color } as CSSProperties}>
      <span className="burbuja__retrato" aria-hidden="true">
        <RetratoHormiga clave={hilo} tamano={30} estado="trabajando" />
      </span>
      <div className="burbuja__cuerpo">
        <p className="burbuja__texto">
          {texto.replace(/(\s*(…|\.{2,}))+\s*$/, '')}
          <span className="puntitos" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </p>
      </div>
    </li>
  );
}

/* ───────────── Seguir al final sin jalar al que está leyendo arriba ───────────── */

function contenedorDe(el: HTMLElement | null): HTMLElement | null {
  return (el?.closest('.panel__cuerpo') as HTMLElement | null) ?? null;
}

/**
 * Baja hasta el último mensaje cuando llega algo nuevo, si el dueño ya estaba abajo, si está mandando algo o si
 * acaba de llegar un mensaje suyo. Un mensaje suyo viejo no cuenta: si no, cada cambio de lo que hace la
 * hormiguita jalaba hasta la plática al que estaba leyendo arriba de la ficha.
 */
function useSeguirAlFinal(fin: RefObject<HTMLDivElement | null>, firma: string, enviando: boolean, ultimoDelDueno: string | null) {
  const cerca = useRef(true);
  // Última firma ya acomodada (null: todavía ninguna). Se compara contra ella y no con un "ya monté", porque
  // React puede repetir el efecto sin que nada cambie (modo estricto en desarrollo): con un "ya monté", esa
  // repetición bajaba la ficha recién abierta hasta la plática en vez de dejarla arriba.
  const acomodada = useRef<string | null>(null);
  const delDuenoVisto = useRef(ultimoDelDueno);

  useLayoutEffect(() => {
    const caja = contenedorDe(fin.current);
    if (!caja) return;
    const medir = () => {
      cerca.current = caja.scrollHeight - caja.scrollTop - caja.clientHeight < 160;
    };
    medir();
    caja.addEventListener('scroll', medir, { passive: true });
    return () => caja.removeEventListener('scroll', medir);
  }, [fin]);

  useLayoutEffect(() => {
    const caja = contenedorDe(fin.current);
    if (!caja) return;
    const anterior = acomodada.current;
    acomodada.current = firma;
    const nuevoDelDueno = ultimoDelDueno !== null && ultimoDelDueno !== delDuenoVisto.current;
    delDuenoVisto.current = ultimoDelDueno;
    // La posición inicial la decide el panel (arriba o hasta abajo); aquí solo se sigue lo que llega nuevo.
    if (anterior === null || anterior === firma) return;
    if (cerca.current || enviando || nuevoDelDueno) {
      caja.scrollTo({ top: caja.scrollHeight, behavior: prefiereQuieto() ? 'auto' : 'smooth' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firma]);
}
