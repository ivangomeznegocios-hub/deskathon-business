/**
 * Barra superior · "El pulso de tu negocio" (documento visual §2.1, con la vuelta del dueño).
 * Nombre del negocio + "Avance del equipo NN %" + "Salud digital NN de 100" (al tocarla, qué es y cómo va
 * cada área) + "Resumen". Sin "Modo tranquilo": las animaciones van siempre.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { ELENCO, type EstadoNegocio, type Puntaje, type Semaforo } from '../../../shared/contrato';
import { useEstado, useVista, vista } from '../estado';
import { IconoSemaforo } from '../hormiguero/IconosEstado';
import { plataforma } from '../plataforma';
import { avanceEquipo, hayEquipo } from './avance';
import '../estilos/fijos.css';

/** Dentro de Deska el panel se llama HormigIA (Deska no admite nombres que se lean como el suyo); en la web, DeskANT. */
const MARCA = plataforma.nombre === 'deska' ? 'HormigIA' : 'DeskANT';

export function Barra({ amplio }: { amplio: boolean }) {
  const estado = useEstado();
  const v = useVista();
  const nombre = estado?.negocio.nombre?.trim() || (estado ? 'Tu negocio' : null);
  const ahora = estado?.puntaje.ahora ?? null;
  // Con todo el equipo al 100 %, "Resumen" late en dorado: es lo que sigue (deja de latir al abrirlo).
  const terminoTodo = !!estado && hayEquipo(estado) && avanceEquipo(estado).total >= 100;

  // La línea bajo el nombre del panel en Deska (y el título de la pestaña en la web).
  useEffect(() => {
    const linea = nombre ? (ahora == null ? nombre : `${nombre} · Salud digital ${ahora} de 100`) : '';
    plataforma.ponerTitulo?.(linea);
    if (plataforma.nombre === 'web') {
      document.title = linea ? `${linea} · DeskANT` : 'DeskANT · Hormiguitas que ponen al día tu negocio';
    }
  }, [nombre, ahora]);

  return (
    <header className={`barra ${estado ? 'barra--negocio' : ''}`}>
      <div className="barra__marca" title={`${MARCA} · de Punto Empresarios Club`}>
        <MarcaPixel />
        {(amplio || !estado) && (
          <span className="barra__marca-texto">
            {MARCA}
            {!estado && <small> · de Punto Empresarios Club</small>}
          </span>
        )}
      </div>

      {nombre && (
        <>
          {amplio && <span className="barra__separador" aria-hidden="true" />}
          <h1 className="barra__negocio" title={nombre}>
            {nombre}
          </h1>
        </>
      )}

      {estado && (
        <div className="barra__medidores">
          <AvanceDelEquipo estado={estado} amplio={amplio} />
          <SaludDigital puntaje={estado.puntaje} amplio={amplio} />
        </div>
      )}

      {/* Mientras la Gerenta conoce el negocio todavía no hay nada que resumir: el botón sale con el equipo. */}
      {estado && (estado.negocio.etapa !== 'platica' || v.resumenAbierto) && (
        <div className="barra__botones">
          <button
            type="button"
            className={`barra__boton barra__boton--resumen ${v.resumenAbierto ? 'barra__boton--activo' : ''} ${terminoTodo && !v.resumenAbierto ? 'barra__boton--llama' : ''}`}
            aria-pressed={v.resumenAbierto}
            onClick={() => (v.resumenAbierto ? vista.cerrarResumen() : vista.abrirResumen())}
          >
            Resumen
          </button>
        </div>
      )}
    </header>
  );
}

/** Cuenta suave del número anterior al nuevo (las animaciones van siempre). */
function useNumeroSuave(meta: number | null, dura = 900): number | null {
  const [mostrado, setMostrado] = useState<number | null>(meta);
  const previo = useRef<number | null>(meta);
  useEffect(() => {
    const antes = previo.current;
    previo.current = meta;
    if (meta == null || antes == null || antes === meta) {
      setMostrado(meta);
      return;
    }
    const inicio = performance.now();
    let cuadro = 0;
    const paso = (t: number) => {
      const avance = Math.min(1, (t - inicio) / dura);
      const suave = 1 - Math.pow(1 - avance, 3);
      setMostrado(Math.round(antes + (meta - antes) * suave));
      if (avance < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [meta, dura]);
  return mostrado;
}

/** "Avance del equipo NN %": cuánto llevan entre todas las hormiguitas llamadas (acuerdo E). */
function AvanceDelEquipo({ estado, amplio }: { estado: EstadoNegocio; amplio: boolean }) {
  const equipo = hayEquipo(estado);
  const { total } = avanceEquipo(estado);
  const mostrado = useNumeroSuave(equipo ? total : null) ?? 0;
  if (!equipo) return null;
  const completo = total >= 100;
  return (
    <div className={`avance ${completo ? 'avance--completo' : ''}`} title={`Avance del equipo: ${total} %`}>
      <span className="avance__rotulo">
        {amplio ? (
          'Avance del equipo'
        ) : (
          <>
            Avance<span className="solo-lector"> del equipo</span>
          </>
        )}
      </span>
      <span className="avance__numero">
        {mostrado}
        <small> %</small>
      </span>
      <span className="avance__barra" aria-hidden="true">
        <span style={{ width: `${Math.max(3, mostrado)}%` }} />
      </span>
    </div>
  );
}

function nivelDe(n: number | null): 'bien' | 'medio' | 'bajo' | 'nada' {
  if (n == null) return 'nada';
  if (n >= 70) return 'bien';
  if (n >= 40) return 'medio';
  return 'bajo';
}

/**
 * "Salud digital NN de 100" con su nombre. Al tocarla se abre una tarjetita: qué es, cómo empezó, cómo va
 * cada área y qué no cuenta todavía. Se cierra con "Entendido", con Escape o tocando fuera.
 */
function SaludDigital({ puntaje, amplio }: { puntaje: Puntaje; amplio: boolean }) {
  const meta = puntaje.ahora;
  const mostrado = useNumeroSuave(meta);
  const [subio, setSubio] = useState<{ n: number; clave: number } | null>(null);
  const [abierta, setAbierta] = useState(false);
  const previo = useRef<number | null>(meta);
  const caja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    const antes = previo.current;
    previo.current = meta;
    if (antes != null && meta != null && meta > antes) setSubio({ n: meta - antes, clave: Date.now() });
  }, [meta]);

  useEffect(() => {
    if (!subio) return;
    const reloj = setTimeout(() => setSubio(null), 2400);
    return () => clearTimeout(reloj);
  }, [subio]);

  useEffect(() => {
    if (!abierta) return;
    const fuera = (e: PointerEvent) => {
      const el = e.target as Node | null;
      if (el && (caja.current?.contains(el) || boton.current?.contains(el))) return;
      setAbierta(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setAbierta(false);
      boton.current?.focus();
    };
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('pointerdown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierta]);

  const nivel = nivelDe(meta);
  const areas = puntaje.desglose.filter((d) => d.ahora != null || d.antes != null);

  return (
    <div className="salud-caja">
      <button
        ref={boton}
        type="button"
        className={`salud salud--${nivel} ${subio ? 'salud--subio' : ''}`}
        aria-expanded={abierta}
        aria-controls={id}
        onClick={() => setAbierta((a) => !a)}
      >
        <span className="salud__rotulo">
          Salud digital
          <span className="salud__info" aria-hidden="true">
            ?
          </span>
        </span>
        <span className="salud__numero">
          {mostrado == null ? (
            <span className="salud__midiendo">Midiendo…</span>
          ) : (
            <>
              <span className="salud__punto" aria-hidden="true" />
              {mostrado}
              <small>{amplio ? ' de 100' : '/100'}</small>
            </>
          )}
        </span>
        {subio && (
          <span className="salud__sube" key={subio.clave} aria-hidden="true">
            +{subio.n}
          </span>
        )}
      </button>
      {/* El "+N" se ve pero no se lee: aquí se anuncia una sola vez, sin robar el foco. */}
      <span className="solo-lector" aria-live="polite">
        {subio && meta != null ? `Tu salud digital subió a ${meta} de 100.` : ''}
      </span>

      {abierta && (
        <div ref={caja} id={id} className="salud-explica" role="dialog" aria-label="Qué es tu salud digital">
          <p className="salud-explica__titulo">
            Salud digital: {meta == null ? 'la estamos midiendo' : `${meta} de 100`}
          </p>
          <p className="salud-explica__texto">
            Qué tan bien te encuentran y te ven en internet. Sube cada vez que apruebas algo que resolvieron tus
            hormiguitas.
          </p>
          {puntaje.antes != null && meta != null && (
            <p className="salud-explica__antes">
              Cuando empezamos: <strong>{puntaje.antes}</strong> · Hoy: <strong>{meta}</strong>
            </p>
          )}
          {areas.length > 0 && (
            <ul className="salud-explica__areas">
              {areas.map((d) => (
                <li key={d.hormiga} style={{ ['--color-area' as string]: ELENCO[d.hormiga].color }}>
                  <span className="salud-explica__area">{ELENCO[d.hormiga].area}</span>
                  <span className="salud-explica__barra" aria-hidden="true">
                    <span style={{ width: `${d.ahora ?? 0}%` }} />
                  </span>
                  <span className="salud-explica__valor">{d.ahora == null ? 'Midiendo' : d.ahora}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="salud-explica__senales">
            <p className="salud-explica__senales-titulo">Las señales de tus habitaciones</p>
            <ul>
              {SENALES.map(([semaforo, texto]) => (
                <li key={semaforo}>
                  <IconoSemaforo semaforo={semaforo} tamano={20} etiqueta="" />
                  {texto}
                </li>
              ))}
            </ul>
          </div>
          {puntaje.faltaRevisar > 0 && (
            <p className="salud-explica__nota">
              {puntaje.faltaRevisar === 1
                ? 'Hay 1 cosa que no pudimos ver; todavía no cuenta.'
                : `Hay ${puntaje.faltaRevisar} cosas que no pudimos ver; todavía no cuentan.`}
            </p>
          )}
          <button
            type="button"
            className="salud-explica__cerrar"
            onClick={() => {
              setAbierta(false);
              boton.current?.focus();
            }}
          >
            Entendido
          </button>
        </div>
      )}
    </div>
  );
}

/** Las cuatro señales que llevan las habitaciones en el hormiguero (mismos dibujos), en palabras del dueño. */
const SENALES: [Semaforo, string][] = [
  ['verde', 'Bien'],
  ['amarillo', 'Mejorable'],
  ['rojo', 'Falta'],
  ['gris', 'No pudimos verlo'],
];

/** Mini hormiguita pixel de la marca (hecha en código). */
function MarcaPixel() {
  return (
    <svg className="marca-pixel" width="28" height="28" viewBox="0 0 14 14" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      <rect x="3" y="2" width="8" height="2" fill="#F59E0B" />
      <rect x="2" y="3" width="10" height="1" fill="#F59E0B" />
      <rect x="4" y="4" width="6" height="3" fill="#231F20" />
      <rect x="5" y="5" width="1" height="1" fill="#FFFFFF" />
      <rect x="8" y="5" width="1" height="1" fill="#FFFFFF" />
      <rect x="5" y="7" width="4" height="2" fill="#231F20" />
      <rect x="4" y="9" width="6" height="3" fill="#231F20" />
      <rect x="2" y="8" width="2" height="1" fill="#231F20" />
      <rect x="10" y="8" width="2" height="1" fill="#231F20" />
      <rect x="2" y="11" width="2" height="1" fill="#231F20" />
      <rect x="10" y="11" width="2" height="1" fill="#231F20" />
    </svg>
  );
}
