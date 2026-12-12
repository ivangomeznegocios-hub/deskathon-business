/**
 * Presentación de una en una dentro del hormiguero (vuelta del dueño §1.7, acuerdo B):
 *   <TarjetaPresentacion />  junto al túnel de quien se presenta: su dibujo, su nombre, sus dos frases, su
 *                            pregunta con botones, "Siguiente" y "Saltar presentación".
 *   <TarjetaFinal />         "¡Ya las conoces!" al terminar la última.
 *   <Candado />              sobre el túnel de las que faltan (sus habitaciones no se tocan todavía).
 * Todo va en coordenadas del mundo (se desplaza con el hormiguero).
 */
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { ELENCO, type ClaveRama, type EstadoNegocio, type PeticionDueno } from '../../../shared/contrato';
import { vista } from '../estado';
import { mandar } from '../platica/pendientes';
import { MEDIDA, type RamaUbicada } from './escenario';
import { botonesDePresentacion, cerrarFinal, colaDe, cuentaDe, peticionDePresentacion, presentada, respuestaDePresentacion, saltarPresentacion, textoDePresentacion } from './presentacion';
import { RetratoHormiga } from './Retrato';

/** Debajo del primer renglón del túnel: se ve la hormiguita en su nido y su tarjeta, sin taparla. */
function arribaDeTarjeta(rama: RamaUbicada, s: number): number {
  return (rama.nidoPiso + MEDIDA.banda + 1) * s;
}

/** Dónde va la tarjeta (en pixeles del mundo): cerca del nido, sin salirse; la flechita apunta al nido. */
function lugarDeTarjeta(rama: RamaUbicada, s: number, ancho: number): CSSProperties {
  const w = Math.min(440, ancho - 16);
  const nido = (rama.nido.x + rama.nido.w / 2) * s;
  const left = Math.round(Math.max(8, Math.min(ancho - w - 8, nido - 56)));
  const flecha = Math.round(Math.max(22, Math.min(w - 22, nido - left)));
  return { top: arribaDeTarjeta(rama, s), left, width: w, ['--hg-flecha-x' as string]: `${flecha}px` };
}

/** El botón para mandarle lo que pide (se manda desde su espacio, donde está el clip para adjuntar). */
const MANDAR: Record<PeticionDueno['tipo'], string> = {
  foto: 'Subir la foto',
  captura: 'Mandar la captura',
  archivo: 'Subir el archivo',
  dato: 'Contestarle',
};

/**
 * Lugar de la tarjeta, medida ya pintada: debajo del nido; si ahí no cabe (el último túnel, donde el hormiguero
 * se acaba y ya no se puede bajar más), arriba de la hormiguita y su globito, con la flechita hacia abajo.
 */
function useLugar(rama: RamaUbicada, s: number, ancho: number, alto: number) {
  const ref = useRef<HTMLElement>(null);
  const [arriba, setArriba] = useState(false);
  const base = lugarDeTarjeta(rama, s, ancho);
  // Su borde de abajo queda arriba del "¡Hola!" (el globito va unos 30 pixeles de arte arriba de sus patas).
  const techo = (rama.nidoPiso - 36) * s;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const h = el.offsetHeight;
    const noCabeAbajo = (base.top as number) + h > alto - 6;
    setArriba(noCabeAbajo && techo - h >= 0);
  });
  const style: CSSProperties = arriba ? { ...base, top: Math.round(techo - (ref.current?.offsetHeight ?? 0)) } : base;
  return { ref, arriba, style };
}

export function TarjetaPresentacion({ estado, clave, rama, s, ancho, alto }: { estado: EstadoNegocio; clave: ClaveRama; rama: RamaUbicada; s: number; ancho: number; alto: number }) {
  const ficha = ELENCO[clave];
  const texto = textoDePresentacion(estado, clave);
  const botones = botonesDePresentacion(estado, clave);
  const pide = peticionDePresentacion(estado, clave);
  const tuya = respuestaDePresentacion(estado, clave);
  const { van, total } = cuentaDe(estado);
  const ultima = colaDe(estado).length <= 1;
  const lugar = useLugar(rama, s, ancho, alto);

  const contestar = (b: { valor: string; texto: string }) => {
    presentada(estado, clave);
    void mandar(clave, b.texto, { boton: b.valor });
  };

  return (
    <section
      ref={lugar.ref}
      className={lugar.arriba ? 'hg-presenta hg-presenta--arriba' : 'hg-presenta'}
      style={{ ...lugar.style, ['--color-hormiga' as string]: ficha.color }}
      role="dialog"
      aria-labelledby={`hg-presenta-${clave}`}
    >
      <div className="hg-presenta__cabeza">
        <RetratoHormiga clave={clave} tamano={52} estado="trabajando" />
        <div className="hg-presenta__quien">
          <p className="hg-presenta__nombre" id={`hg-presenta-${clave}`}>
            {ficha.nombre}
          </p>
          <p className="hg-presenta__area">
            {ficha.area !== ficha.nombre ? `${ficha.area} · ` : ''}
            {Math.min(total, van + 1)} de {total}
          </p>
        </div>
      </div>
      <p className="hg-presenta__texto" aria-live="polite">
        {texto}
      </p>
      {botones.length > 0 && (
        <div className="hg-presenta__respuestas">
          {botones.map((b) => (
            <button key={b.valor} type="button" className="hg-presenta__respuesta" onClick={() => contestar(b)}>
              {b.texto}
            </button>
          ))}
        </div>
      )}
      {tuya && (
        <p className="hg-presenta__tuya">
          <span className="hg-presenta__tu">Tú:</span> «{tuya.length > 90 ? `${tuya.slice(0, 88).trimEnd()}…` : tuya}»
        </p>
      )}
      {pide && (
        <div className="hg-presenta__respuestas">
          <button
            type="button"
            className="hg-presenta__respuesta hg-presenta__respuesta--manda"
            onClick={() => {
              presentada(estado, clave);
              vista.abrirHormiga(clave);
            }}
          >
            {MANDAR[pide.tipo]}
          </button>
        </div>
      )}
      <div className="hg-presenta__pie">
        <button type="button" className="hg-presenta__saltar" onClick={() => saltarPresentacion(estado)}>
          Saltar presentación
        </button>
        <button type="button" className="hg-presenta__siguiente" onClick={() => presentada(estado, clave)}>
          {ultima ? '¡Listo!' : 'Siguiente'}
          {!ultima && <span aria-hidden="true"> →</span>}
        </button>
      </div>
    </section>
  );
}

export function TarjetaFinal({ rama, s, ancho, alto }: { rama: RamaUbicada; s: number; ancho: number; alto: number }) {
  const lugar = useLugar(rama, s, ancho, alto);
  return (
    <section
      ref={lugar.ref}
      className={lugar.arriba ? 'hg-presenta hg-presenta--final hg-presenta--arriba' : 'hg-presenta hg-presenta--final'}
      style={lugar.style}
      role="dialog"
      aria-labelledby="hg-presenta-final"
    >
      <div className="hg-presenta__cabeza">
        <RetratoHormiga clave="gerenta" tamano={52} estado="termino" />
        <p className="hg-presenta__nombre" id="hg-presenta-final">
          ¡Ya las conoces!
        </p>
      </div>
      <p className="hg-presenta__texto">
        Ya están trabajando. Toca una habitación, o a cualquiera de ellas aquí abajo, para ver qué encontraron.
      </p>
      <div className="hg-presenta__pie hg-presenta__pie--solo">
        <button type="button" className="hg-presenta__siguiente" onClick={cerrarFinal}>
          ¡Vamos!
        </button>
      </div>
    </section>
  );
}

/** Velo con candado sobre el túnel de quien todavía no se presenta. */
export function Candado({ rama, s }: { rama: RamaUbicada; s: number }) {
  const top = (rama.y0 - 2) * s;
  const alto = (rama.y1 - rama.y0 + 2) * s;
  return (
    <div className="hg-candado" style={{ top, height: alto }} aria-hidden="true">
      <span className="hg-candado__letrero">
        <svg width="18" height="20" viewBox="0 0 9 10" shapeRendering="crispEdges" focusable="false">
          <rect x="2" y="0" width="5" height="1" fill="#FFF8EE" />
          <rect x="1" y="1" width="1" height="3" fill="#FFF8EE" />
          <rect x="7" y="1" width="1" height="3" fill="#FFF8EE" />
          <rect x="0" y="4" width="9" height="6" fill="#FCD34D" />
          <rect x="4" y="6" width="1" height="2" fill="#5B3820" />
        </svg>
        {ELENCO[rama.clave].nombre}: te la presento enseguida
      </span>
    </div>
  );
}
