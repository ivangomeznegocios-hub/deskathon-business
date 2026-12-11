/**
 * DISPOSICIÓN · carril A2 (documento visual §2).
 *
 *  Celular (< 760 px de ANCHO DEL CONTENEDOR):
 *    barra fija · hormiguero a pantalla completa con scroll vertical · píldora guía y dock fijos abajo.
 *    Al tocar una hormiguita o cámara sube un cajón al ~80 % que deja asomar una franja viva del hormiguero.
 *  Escritorio y panel de Deska (≥ 760 px):
 *    barra fija · hormiguero 55 % | trabajo 45 % · píldora guía sobre el hormiguero · dock abajo.
 *
 *  El <Hormiguero /> (carril A1) se monta SIEMPRE en el mismo lugar del árbol para no reiniciar sus
 *  animaciones al pasar de la escena 0 a la 1 ni al cambiar de disposición.
 *
 *  ?bloques  → galería con un ejemplo de cada tipo de bloque de vista previa.
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import { Barra } from './barra/Barra';
import { Dock } from './dock/Dock';
import { acciones, useEstado, useVista, vista } from './estado';
import { Guia } from './guia/Guia';
import { Hormiguero } from './hormiguero';
import { Inicio } from './inicio/Inicio';
import { GaleriaBloques } from './trabajo/bloques/Galeria';
import { Cajon } from './trabajo/Cajon';
import { anotarVista, restaurarVista, vistaLista } from './trabajo/memoria';
import { Trabajo, objetivoDe } from './trabajo/Trabajo';
import { Avisos, FranjaSinConexion } from './ui/Avisos';
import { ANCHO_DIVIDIDA, useMedida } from './ui/medida';
import { Resguardo } from './ui/Resguardo';
import './estilos/base.css';
import './estilos/disposicion.css';
import './estilos/tarjetas.css';
import './estilos/platica.css';
import './estilos/ficha.css';
import './estilos/bloques.css';
import './estilos/resumen.css';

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
  useEffect(() => {
    void acciones
      .retomar()
      .then((ok) => (ok ? restaurarVista() : undefined))
      .catch(() => undefined)
      .finally(vistaLista);
  }, []);

  // Lo que está abierto y los borradores se recuerdan por negocio (para recargar sin perder nada).
  const negocioId = estado?.negocio.id ?? null;
  useEffect(() => anotarVista(negocioId, v), [negocioId, v]);

  // En celular el cajón sigue mostrando lo último mientras baja (no salta a otra cosa).
  const abierto = !!estado && (v.resumenAbierto || v.hormiga !== null || v.camaraId !== null);
  const objetivoVivo = objetivoDe(v);
  const ultimoAbierto = useRef(objetivoVivo);
  if (abierto) ultimoAbierto.current = objetivoVivo;
  const objetivo = amplio ? objetivoVivo : ultimoAbierto.current;

  // Franja viva del hormiguero que queda a la vista sobre el cajón (≈ 20 % de alto, mínimo 64 px).
  const franja = Math.max(64, Math.round(alto * 0.2) - ALTO_BARRA);
  const clases = ['app', amplio ? 'app--amplio' : 'app--celular', estado ? 'app--activa' : 'app--inicio'];

  return (
    <div
      ref={raiz}
      className={clases.join(' ')}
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
        </section>
        {!estado ? (
          <Inicio />
        ) : amplio ? (
          <div className="app__trabajo">
            <Trabajo amplio objetivo={objetivo} />
          </div>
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
