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
import { ELENCO } from '../../../shared/contrato';
import { useEstado, useVista, vista } from '../estado';
import { bajarAlHormiguero } from '../guia/Guia';
import { RetratoHormiga } from '../hormiguero';
import { Equipo } from '../trabajo/Equipo';
import { CabezaPanel, Panel } from '../trabajo/Panel';
import { useLlegadas } from '../ui/llegadas';
import { Redactor } from './Redactor';
import { EscenaHormiga, Historial, TarjetaActual, useHilo, type ModoEscena } from './Tarjetas';

export function EspacioGerenta({ amplio }: { amplio: boolean }) {
  const estado = useEstado();
  const v = useVista();
  const h = useHilo('gerenta');
  if (!estado) return null;

  const etapa = estado.negocio.etapa;
  const hayDecididas = estado.hormigas.some((x) => x.clave !== 'gerenta' && x.activada !== null);
  // Ya decidió a quién llamar y el dueño todavía no baja a conocerlas.
  const presentando = etapa !== 'platica' && !v.bajo && hayDecididas;
  const modo: ModoEscena = h.enviando || h.actividad ? 'trabajando' : h.pregunta ? 'pregunta' : 'tranquila';
  const frase =
    h.actividad ??
    (h.enviando
      ? 'Leyendo lo que me dijiste'
      : h.pregunta
        ? 'Necesito que me ayudes con algo'
        : presentando
          ? 'Ya sé quién te va a ayudar'
          : etapa === 'platica'
            ? 'Conociendo tu negocio'
            : 'Aquí estoy si me necesitas. Pregúntame lo que quieras');
  const subtitulo = etapa === 'platica' ? 'Conociendo tu negocio' : presentando ? 'Te presenta a tu equipo' : h.pregunta ? 'Te hizo una pregunta' : 'Coordina a tu equipo y te ayuda';

  return (
    <Panel
      etiqueta="La Gerenta"
      clave="gerenta"
      color={ELENCO.gerenta.color}
      cabeza={
        <CabezaPanel
          clave="gerenta"
          titulo="La Gerenta"
          subtitulo={subtitulo}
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
      <EscenaHormiga clave="gerenta" modo={modo} frase={frase} />
      <TarjetaActual hilo="gerenta" />
      {presentando && !h.pregunta && <TarjetaEquipo amplio={amplio} />}
      {/* Mientras platican no se enseña el equipo de jalón: se presentan de una en una después. */}
      {!presentando && hayDecididas && etapa !== 'platica' && <Equipo amplio={amplio} compacto />}
      <Historial hilo="gerenta" />
    </Panel>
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
