/**
 * DISPOSICIÓN · carril A5 (vuelta del dueño: "que no se sienta como un chat").
 *
 *  Celular (< 760 px de ANCHO DEL CONTENEDOR):
 *    barra fija · hormiguero a pantalla completa con scroll vertical · píldora guía y dock fijos abajo.
 *    Al tocar una hormiguita, una habitación o "Pregúntale a la Gerenta" sube un cajón al ~80 % que deja
 *    asomar una franja viva del hormiguero.
 *  Escritorio y panel de Deska (≥ 760 px):
 *    sin nada abierto, el hormiguero ocupa todo (ya no hay columna de chat fija). Al tocar una habitación,
 *    una hormiguita o "Pregúntale a la Gerenta" se abre el panel de la derecha (hormiguero | panel); al
 *    cerrarlo vuelve el hormiguero completo.
 *
 *  El <Hormiguero /> se monta SIEMPRE en el mismo lugar del árbol para no reiniciar sus animaciones al pasar
 *  de la escena 0 a la 1 ni al cambiar de disposición.
 *
 *  ?bloques  → galería con un ejemplo de cada tipo de bloque de vista previa.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Barra } from './barra/Barra';
import { Dock, estadoDeGerenta } from './dock/Dock';
import { acciones, useEstado, useVista, vista } from './estado';
import { Guia } from './guia/Guia';
import { Hormiguero, RetratoHormiga } from './hormiguero';
import { Inicio } from './inicio/Inicio';
import { olvidarRegreso, preguntarALaGerenta } from './platica/Gerenta';
import { Reabrir, negocioSinAbrir } from './inicio/Reabrir';
import { GaleriaBloques } from './trabajo/bloques/Galeria';
import { Cajon } from './trabajo/Cajon';
import { anotarVista, restaurarVista, vistaLista } from './trabajo/memoria';
import { Trabajo, objetivoDe } from './trabajo/Trabajo';
import { Avisos, FranjaSinConexion } from './ui/Avisos';
import { ANCHO_DIVIDIDA, useMedida } from './ui/medida';
import { Resguardo } from './ui/Resguardo';
import { vigilarTeclado } from './ui/teclado';
import './estilos/base.css';
import './estilos/disposicion.css';
import './estilos/tarjetas.css';
import './estilos/platica.css';
import './estilos/ficha.css';
import './estilos/bloques.css';
import './estilos/resumen.css';
import './estilos/paneles.css';

/** Bajar el cajón: cierra lo que esté abierto (también el resumen). */
function cerrarCajon() {
  vista.cerrarResumen();
  vista.cerrar();
}

const VER_BLOQUES = new URLSearchParams(globalThis.location?.search ?? '').has('bloques');
/** Alto de la barra superior (igual que en disposicion.css). */
const ALTO_BARRA = 56;

/** Toda la app dentro de su red de seguridad: nunca una pantalla en blanco (hallazgo H-20). */
export function App() {
  return (
    <Resguardo tamano="grande" que="esta pantalla">
      <AppInterna />
    </Resguardo>
  );
}

function AppInterna() {
  return VER_BLOQUES ? <GaleriaBloques /> : <Aplicacion />;
}

function Aplicacion() {
  const estado = useEstado();
  const v = useVista();
  const raiz = useRef<HTMLDivElement>(null);
  const { ancho, alto } = useMedida(raiz);
  const amplio = ancho >= ANCHO_DIVIDIDA;

  // Al abrir: retoma el negocio de la liga privada (o de la memoria) y vuelve a abrir lo que estaba abierto.
  // Si había uno pero no se pudo llegar al servidor, no se muestra el inicio (parecería perdido): se dice
  // qué pasa y se vuelve a intentar solo (inicio/Reabrir.tsx).
  const [sinAbrir, setSinAbrir] = useState<string | null>(null);
  useEffect(() => {
    void acciones
      .retomar()
      .then(async (ok) => {
        if (ok) return restaurarVista();
        setSinAbrir(await negocioSinAbrir());
      })
      .catch(() => undefined)
      .finally(vistaLista);
  }, []);
  const alReabrir = () => {
    setSinAbrir(null);
    void restaurarVista();
  };

  // Lo que está abierto y los borradores se recuerdan por negocio (para recargar sin perder nada).
  const negocioId = estado?.negocio.id ?? null;
  useEffect(() => anotarVista(negocioId, v), [negocioId, v]);

  // El marco de foco de los encabezados solo cuando se usa el teclado (H-32).
  useEffect(() => vigilarTeclado(), []);

  // La app nunca se desplaza completa: si el navegador la corre (al enfocar un campo con el teclado del
  // celular abierto, por ejemplo), vuelve a su lugar para no dejar un hueco vacío abajo.
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const volver = () => {
      if (el.scrollTop !== 0 || el.scrollLeft !== 0) el.scrollTo(0, 0);
    };
    el.addEventListener('scroll', volver, { passive: true });
    return () => el.removeEventListener('scroll', volver);
  }, []);

  // Algo abierto: el panel de la derecha (computadora) o el cajón (celular). Sin nada abierto, solo el hormiguero.
  const abierto = !!estado && (v.resumenAbierto || v.hormiga !== null || v.camaraId !== null);
  // En celular el cajón sigue mostrando lo último mientras baja (no salta a otra cosa).
  const objetivoVivo = objetivoDe(v);
  const ultimoAbierto = useRef(objetivoVivo);
  if (abierto) ultimoAbierto.current = objetivoVivo;
  const objetivo = amplio ? objetivoVivo : ultimoAbierto.current;
  const gerentaAbierta = abierto && !v.resumenAbierto && v.camaraId === null && v.hormiga === 'gerenta';
  // "Volver a …" en el panel de la Gerenta solo mientras sigue abierta desde ahí.
  useEffect(() => {
    if (!gerentaAbierta) olvidarRegreso();
  }, [gerentaAbierta]);

  // En computadora, al abrir el panel el foco va a su encabezado (teclado y lectores de pantalla) y al cerrarlo
  // regresa al dock, para que nadie se quede "en ningún lado". No se lo quita a quien escribe o recorre el dock.
  const estabaAbierto = useRef(abierto);
  useEffect(() => {
    const antes = estabaAbierto.current;
    estabaAbierto.current = abierto;
    if (!amplio || antes === abierto) return;
    const activo = document.activeElement as HTMLElement | null;
    const escribiendo = !!activo && (activo.tagName === 'TEXTAREA' || activo.tagName === 'INPUT');
    if (abierto) {
      if (escribiendo || activo?.closest('.dock')) return;
      requestAnimationFrame(() => raiz.current?.querySelector<HTMLElement>('.app__trabajo .panel__cabeza')?.focus({ preventScroll: true }));
    } else if (!activo || activo === document.body) {
      raiz.current?.querySelector<HTMLElement>('.dock [aria-current="true"], .dock button')?.focus({ preventScroll: true });
    }
  }, [amplio, abierto]);

  // En computadora, Escape cierra el panel de la derecha y vuelve el hormiguero completo (si no estás escribiendo).
  // En el celular lo hace el cajón.
  useEffect(() => {
    if (!amplio || !abierto) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const activo = document.activeElement as HTMLElement | null;
      if (activo && (activo.tagName === 'TEXTAREA' || activo.tagName === 'INPUT' || activo.isContentEditable)) return;
      cerrarCajon();
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [amplio, abierto]);

  // Franja viva del hormiguero que queda a la vista sobre el cajón (≈ 20 % de alto, mínimo 64 px).
  const franja = Math.max(64, Math.round(alto * 0.2) - ALTO_BARRA);
  const clases = ['app', amplio ? 'app--amplio' : 'app--celular', estado ? 'app--activa' : 'app--inicio', amplio && abierto ? 'app--con-panel' : ''];

  return (
    <div
      ref={raiz}
      className={clases.filter(Boolean).join(' ')}
      data-cajon={!amplio && abierto ? 'abierto' : undefined}
      style={{ '--franja': `${franja}px` } as CSSProperties}
    >
      <Barra amplio={amplio} />
      <FranjaSinConexion />
      <main className="app__cuerpo">
        <section className="app__hormiguero" aria-label="Tu hormiguero">
          <Resguardo que="el hormiguero">
            <Hormiguero className="app__lienzo" />
          </Resguardo>
          {estado && amplio && <Guia amplio />}
          {estado && !gerentaAbierta && <PreguntaGerenta amplio={amplio && !abierto} />}
        </section>
        {!estado ? (
          sinAbrir ? <Reabrir alAbrir={alReabrir} alEmpezarOtro={() => setSinAbrir(null)} /> : <Inicio />
        ) : amplio ? (
          abierto && (
            <div className="app__trabajo">
              <Trabajo amplio objetivo={objetivo} />
            </div>
          )
        ) : (
          <Cajon abierto={abierto} alCerrar={cerrarCajon}>
            <Trabajo amplio={false} objetivo={objetivo} />
          </Cajon>
        )}
      </main>
      {estado && (
        <footer className="app__pie">
          {!amplio && <Guia amplio={false} />}
          <Dock amplio={amplio} />
        </footer>
      )}
      <Avisos mostrarError={!!estado} />
    </div>
  );
}

/**
 * "Pregúntale a la Gerenta": siempre a la mano (punto 18 del dueño), como ayuda por si se pierde. Abre su
 * panel; ahí contesta corto y dice a qué hormiguita ir. Se esconde mientras su panel ya está abierto.
 */
function PreguntaGerenta({ amplio }: { amplio: boolean }) {
  const estado = useEstado();
  // Si la Gerenta te hizo una pregunta y no la estás viendo, el botón lo dice (sin insistir: un "?" que late).
  const espera = !!estado && estadoDeGerenta(estado) === 'te_necesita';
  return (
    <button
      type="button"
      className={`pregunta-gerenta ${espera ? 'pregunta-gerenta--espera' : ''}`}
      onClick={preguntarALaGerenta}
      aria-label={espera ? 'La Gerenta te hizo una pregunta: ir con ella' : 'Pregúntale a la Gerenta'}
    >
      <span className="pregunta-gerenta__retrato">
        <RetratoHormiga clave="gerenta" tamano={amplio ? 30 : 36} etiqueta="" estado={espera ? 'te_necesita' : null} />
        {espera && (
          <span className="pregunta-gerenta__globo" aria-hidden="true">
            ?
          </span>
        )}
      </span>
      <span className="pregunta-gerenta__texto" aria-hidden="true">
        {espera ? (amplio ? 'La Gerenta te preguntó algo' : 'Te preguntó algo') : amplio ? 'Pregúntale a la Gerenta' : 'Pregúntale'}
      </span>
    </button>
  );
}
