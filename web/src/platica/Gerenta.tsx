/**
 * LA GERENTA SIN CHAT (vuelta del dueño, puntos 2 a 5 y 18).
 *
 *  - Se ve como personaje: en su escritorio con su frase viva ("Buscando tu negocio…").
 *  - Cuando necesita algo, voltea y enseña UNA sola tarjeta: una pregunta con botones grandes, o lo que encontró
 *    en internet (o en su página) como una sola lista con "Es mío" y un solo "Continuar".
 *  - Después del llamado, dice "te presento a mi equipo" (la presentación de una en una es del hormiguero).
 *  - Siempre se le puede preguntar algo ("¿dónde hago…?"): la caja de abajo, con micrófono.
 *  - Lo ya platicado queda detrás de "Ver lo que hemos platicado".
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ELENCO, type ClaveHormiga, type EstadoNegocio, type MensajeVisible } from '../../../shared/contrato';
import { estadoEnDock, hormigasDelDock, irConHormiga } from '../dock/Dock';
import { leerVista, useEstado, useVista, vista } from '../estado';
import { bajarAlHormiguero } from '../guia/Guia';
import { RetratoHormiga, nombreCorto } from '../hormiguero';
import { colaDe, presentandoAhora, usePresentacion } from '../hormiguero/presentacion';
import { Equipo } from '../trabajo/Equipo';
import { CabezaPanel, Panel } from '../trabajo/Panel';
import { useLlegadas } from '../ui/llegadas';
import { esperaRespuesta, seContestaEscribiendo } from './hilo';
import { mandar } from './pendientes';
import { Redactor } from './Redactor';
import { EscenaHormiga, Historial, TarjetaActual, useHilo, type ModoEscena } from './Tarjetas';

/* ───────────── "Pregúntale a la Gerenta" desde una habitación: y luego, de regreso ───────────── */

interface Regreso {
  hormiga: ClaveHormiga;
  camaraId: string | null;
}
let regreso: Regreso | null = null;

/**
 * Abre a la Gerenta para preguntarle algo. Si el dueño estaba viendo una habitación o una hormiguita, se recuerda
 * para que su panel ofrezca "Volver a …" (no se pierde lo que estaba viendo).
 */
export function preguntarALaGerenta(): void {
  const v = leerVista();
  regreso = !v.resumenAbierto && v.hormiga && v.hormiga !== 'gerenta' ? { hormiga: v.hormiga, camaraId: v.camaraId } : null;
  vista.abrirHormiga('gerenta');
}

/** Se abrió otra cosa (o se cerró el panel): el "Volver a …" ya no aplica. */
export function olvidarRegreso(): void {
  regreso = null;
}

export function EspacioGerenta({ amplio }: { amplio: boolean }) {
  const estado = useEstado();
  const v = useVista();
  const h = useHilo('gerenta');
  const pres = usePresentacion();
  const marca = useRef<HTMLSpanElement>(null);
  // El regreso vale solo mientras su panel sigue abierto desde ahí (App.tsx lo olvida si se abre otra cosa).
  const enLaGerenta = v.hormiga === 'gerenta' && !v.camaraId && !v.resumenAbierto;
  const volverA = enLaGerenta ? regreso : null;

  // Cuando voltea con algo nuevo que preguntarte, el panel sube a verla (aunque estuvieras leyendo lo platicado).
  const ultimaPregunta = h.pregunta || h.abierta ? (h.ultimo?.id ?? null) : null;
  useEffect(() => {
    if (!ultimaPregunta) return;
    const caja = marca.current?.closest('.panel__cuerpo');
    if (caja && caja.scrollTop > 0) caja.scrollTo({ top: 0, behavior: 'smooth' });
  }, [ultimaPregunta]);

  if (!estado) return null;

  const etapa = estado.negocio.etapa;
  const hayDecididas = estado.hormigas.some((x) => x.clave !== 'gerenta' && x.activada !== null);
  // Ya decidió a quién llamar y el dueño todavía no baja a conocerlas.
  const presentando = etapa !== 'platica' && !v.bajo && hayDecididas;
  // Mientras el hormiguero las presenta de una en una, aquí no se enseña el equipo completo (se adelantaría).
  const cola = pres.cargada && pres.negocioId === estado.negocio.id ? colaDe(estado, pres) : [];
  const enPresentacion = presentandoAhora(estado, pres) !== null || cola.length > 0;
  const pregunta = h.pregunta || h.abierta;
  const modo: ModoEscena = h.enviando || h.actividad ? 'trabajando' : pregunta ? 'pregunta' : 'tranquila';
  const frase =
    h.actividad ??
    (h.enviando
      ? 'Leyendo lo que me dijiste'
      : h.pregunta
        ? fraseDePregunta(h.ultimo)
        : h.abierta
          ? 'Cuéntame aquí abajo'
          : presentando
            ? 'Ya sé quién te va a ayudar'
            : etapa === 'platica'
              ? 'Conociendo tu negocio'
              : 'Aquí estoy si me necesitas. Pregúntame lo que quieras');
  // Ayuda de un toque cuando no hay nada pendiente (punto 18: "que sepa que la Gerenta le puede ayudar").
  const sugerir = etapa !== 'platica' && !pregunta && !h.enviando && !h.actividad && !presentando;
  // Una línea: "Gerenta · Conociendo tu negocio" (sin repetir su nombre dos veces).
  const titulo = pregunta ? 'Te hizo una pregunta' : etapa === 'platica' ? 'Conociendo tu negocio' : presentando ? 'Te presenta a tu equipo' : 'Te ayuda en lo que necesites';
  const camaraRegreso = volverA?.camaraId ? estado.camaras.find((c) => c.id === volverA.camaraId) : null;
  const atras = volverA
    ? {
        texto: camaraRegreso ? nombreCorto(camaraRegreso) : ELENCO[volverA.hormiga].nombre,
        alTocar: () => (camaraRegreso ? vista.abrirCamara(camaraRegreso.id) : vista.abrirHormiga(volverA.hormiga)),
      }
    : null;

  return (
    <Panel
      etiqueta="La Gerenta"
      clave="gerenta"
      color={ELENCO.gerenta.color}
      cabeza={
        <CabezaPanel
          clave="gerenta"
          titulo={titulo}
          atras={atras}
          estadoRetrato={modo === 'trabajando' ? 'trabajando' : modo === 'pregunta' ? 'te_necesita' : null}
          alCerrar={() => vista.cerrar()}
          textoCerrar={amplio ? 'Cerrar y ver todo el hormiguero' : 'Bajar el cajón'}
        />
      }
      pie={
        <Redactor
          hilo="gerenta"
          invitacion={
            etapa === 'platica'
              ? amplio
                ? 'Escríbele a la Gerenta o pega un enlace…'
                : 'Escríbele aquí…'
              : amplio
                ? 'Pregúntale lo que quieras: dónde hago algo, quién ve qué…'
                : 'Pregúntale algo…'
          }
        />
      }
    >
      <span ref={marca} className="solo-lector" aria-hidden="true" />
      <EscenaHormiga clave="gerenta" modo={modo} frase={frase} buscando={etapa === 'platica' && !!h.actividad && /busc|encontr|internet|redes|google|le[oy]|revis/i.test(h.actividad)} />
      <TarjetaActual hilo="gerenta" />
      {sugerir && <TeEsperan />}
      {sugerir && <Sugerencias />}
      {presentando && !pregunta && <TarjetaEquipo amplio={amplio} />}
      {/* Mientras platican no se enseña el equipo de jalón: se presentan de una en una después. */}
      {!presentando && !enPresentacion && hayDecididas && etapa !== 'platica' && <Equipo amplio={amplio} compacto />}
      <Historial hilo="gerenta" />
    </Panel>
  );
}

/** Lo que dice la Gerenta al voltear, según lo que te va a pedir. */
function fraseDePregunta(m: MensajeVisible | null): string {
  if (!m) return 'Necesito que me ayudes con algo';
  if (m.tarjetas.length > 0) return m.tarjetas.every((t) => t.dato || t.origen) ? 'Leí tu página: ¿está bien esto?' : '¡Te encontré! ¿Cuál es tuyo?';
  if (m.pide) return '¿Me ayudas con esto?';
  if (seContestaEscribiendo(m)) return 'Cuéntame aquí abajo';
  return 'Una pregunta rápida';
}

/**
 * "Para que no te pierdas": quién te espera ahora y para qué, con un botón para ir (el mismo camino que el dock).
 * Primero quien te necesita, luego quien tiene algo listo para ver. A lo más tres.
 */
function TeEsperan() {
  const estado = useEstado();
  const pres = usePresentacion();
  const { llego } = useLlegadas(estado);
  if (!estado) return null;
  // Solo las que ya conoces (como el dock): las que faltan por presentarse no se adelantan aquí.
  const presentando = presentandoAhora(estado, pres);
  const cola = pres.cargada && pres.negocioId === estado.negocio.id ? (colaDe(estado, pres) as ClaveHormiga[]) : null;
  const yaLaConoces = (clave: ClaveHormiga) => estado.negocio.etapa !== 'platica' && !!cola && !cola.includes(clave) && clave !== presentando && llego(clave);
  const pendientes = hormigasDelDock(estado)
    .filter((h) => h.clave !== 'gerenta' && yaLaConoces(h.clave))
    .map((h) => ({ h, est: estadoEnDock(estado, h) }))
    .filter((x) => x.est === 'te_necesita' || x.est === 'listo_para_ver')
    .sort((a, b) => (a.est === b.est ? 0 : a.est === 'te_necesita' ? -1 : 1))
    .slice(0, 3);
  if (pendientes.length === 0) return null;
  return (
    <section className="te-esperan" aria-label="Lo que te espera">
      <p className="te-esperan__titulo">Lo que te espera ahora:</p>
      <ul className="te-esperan__lista">
        {pendientes.map(({ h, est }) => {
          const { titulo, detalle } = queTeEspera(estado, h.clave, est === 'te_necesita');
          return (
            <li key={h.clave}>
              <button
                type="button"
                className={`te-esperan__fila te-esperan__fila--${est}`}
                style={{ '--color-hormiga': ELENCO[h.clave].color } as CSSProperties}
                onClick={() => irConHormiga(estado, h.clave)}
              >
                <RetratoHormiga clave={h.clave} tamano={34} estado={est} etiqueta="" />
                <span className="te-esperan__texto">
                  {titulo}
                  {detalle && <span className="te-esperan__detalle">{detalle}</span>}
                </span>
                <span className="te-esperan__ir" aria-hidden="true">
                  Ir →
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** En palabras: qué te pide o qué tiene listo cada hormiguita (lo mismo que abre "Ir →"). */
function queTeEspera(estado: EstadoNegocio, clave: ClaveHormiga, necesita: boolean): { titulo: string; detalle: string | null } {
  const nombre = ELENCO[clave].nombre;
  const suyas = estado.camaras.filter((c) => c.hormiga === clave).sort((a, b) => a.orden - b.orden);
  if (necesita) {
    const suyos = estado.mensajes.filter((m) => m.hilo === clave);
    const ultimo = suyos[suyos.length - 1];
    if (esperaRespuesta(ultimo)) return { titulo: `${nombre} te hizo una pregunta`, detalle: fraseCorta(ultimo.texto) };
    const pide = suyas.find((c) => c.necesita && c.estado !== 'listo' && c.estado !== 'omitido');
    if (pide) return { titulo: `${nombre} necesita algo para «${pide.titulo}»`, detalle: null };
    const tarea = (estado.tareas ?? []).find((t) => t.hormiga === clave && t.estado === 'pendiente');
    if (tarea) return { titulo: `${nombre} te dejó una tarea`, detalle: tarea.titulo };
    return { titulo: `${nombre} te necesita`, detalle: null };
  }
  const lista = suyas.find((c) => c.estado === 'esperando_visto_bueno');
  return lista ? { titulo: `«${lista.titulo}» está lista para que la veas`, detalle: `La hizo ${nombre}` } : { titulo: `${nombre} tiene algo listo para ver`, detalle: null };
}

/** La pregunta, corta: la última oración que pregunta algo (o el principio del texto). */
function fraseCorta(texto: string): string {
  const preguntas = texto.match(/[¿][^?]*\?/g);
  const frase = (preguntas?.[preguntas.length - 1] ?? texto).replace(/\s+/g, ' ').trim();
  return frase.length > 90 ? `${frase.slice(0, frase.lastIndexOf(' ', 88) > 40 ? frase.lastIndexOf(' ', 88) : 88)}…` : frase;
}

const SUGERENCIAS = ['¿Qué me falta por hacer?', '¿Quién me ayuda con mis redes?', '¿Dónde veo mi página?'];

function Sugerencias() {
  const [mandada, setMandada] = useState<string | null>(null);
  return (
    <section className="sugerencias" aria-label="Pregúntale con un toque">
      <p className="sugerencias__titulo">Pregúntale con un toque:</p>
      <div className="sugerencias__lista">
        {SUGERENCIAS.map((s) => (
          <button
            key={s}
            type="button"
            className="chip sugerencias__chip"
            disabled={mandada !== null}
            onClick={async () => {
              setMandada(s);
              if (!(await mandar('gerenta', s))) setMandada(null);
            }}
          >
            {s}
          </button>
        ))}
      </div>
    </section>
  );
}

/**
 * La Gerenta ya no enseña a las cinco de jalón: dice "te presento a mi equipo" y la presentación de una en una
 * ocurre en el hormiguero (A4). Aquí queda la invitación, por si el dueño sigue en este panel.
 */
function TarjetaEquipo({ amplio }: { amplio: boolean }) {
  const estado = useEstado();
  const { llego } = useLlegadas(estado);
  if (!estado) return null;
  const ramas = estado.hormigas.filter((h) => h.clave !== 'gerenta');
  const activadas = ramas.filter((h) => h.activada === true).sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99));
  const porLlegar = activadas.filter((h) => !llego(h.clave));
  const todasDecididas = ramas.every((h) => h.activada !== null);
  const listo = (todasDecididas || estado.negocio.etapa === 'trabajando' || estado.negocio.etapa === 'resumen') && porLlegar.length === 0 && activadas.length > 0;

  return (
    <section className="presenta tarjeta" aria-label="Tu equipo">
      <p className="presenta__texto">
        {listo
          ? `Ya están trabajando para ti. Te presento a mi equipo: ${activadas.length === 1 ? 'una hormiguita' : `${activadas.length} hormiguitas`}, una por una.`
          : 'Estoy llamando a tu equipo. En un momento te lo presento.'}
      </p>
      <ul className="presenta__fila" aria-label="Quiénes van a trabajar">
        {activadas.map((h) => (
          <li key={h.clave} className={llego(h.clave) ? 'presenta__llego' : 'presenta__falta'}>
            <RetratoHormiga clave={h.clave} tamano={36} estado={llego(h.clave) ? h.estado : null} />
            <span>{ELENCO[h.clave].nombre}</span>
          </li>
        ))}
      </ul>
      {listo && (
        <button
          type="button"
          className="boton boton--principal boton--grande boton--ancho"
          onClick={() => {
            bajarAlHormiguero(amplio);
            vista.cerrar();
          }}
        >
          Conocer a mi equipo ↓
        </button>
      )}
    </section>
  );
}
