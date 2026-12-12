/**
 * <Hormiguero /> · el lienzo completo (escenas 0 a 4 y 6). Lee el estado y la vista por su cuenta.
 *
 *   Capa 1: <canvas> con el mundo pixel (1 pixel de arte = `escala` pixeles de pantalla, sin suavizado).
 *   Capa 2: botones HTML reales encima (cámaras, hormiguitas, "Bajar al hormiguero ↓"), etiquetas vivas,
 *           globitos y miniaturas. Así todo es accesible y nítido.
 *   Un solo requestAnimationFrame mueve y pinta todo; solo se detiene cuando el hormiguero no está a la vista.
 *   A4 · El dueño quiere las animaciones SIEMPRE: ya no hay "Modo tranquilo" y no se apagan con la preferencia
 *   del sistema de "reducir movimiento" (en Windows suele venir encendida y en computadora no se veía nada).
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { ELENCO, TEXTO_ESTADO_CAMARA, TEXTO_ESTADO_HORMIGA, TEXTO_SEMAFORO, type Camara, type ClaveHormiga, type ClaveRama, type EstadoNegocio } from '../../../shared/contrato';
import { esAlTerminar } from '../../../shared/catalogo';
import { tareasPendientes } from '../../../shared/reglas';
import { alEvento, leerEstado as leerEstadoActual, leerVista, urlPropia, useEstado, useVista, vista as accionesVista, type Vista } from '../estado';
import { accionDeLaGuia } from '../guia/destino';
import { plataforma } from '../plataforma';
import { crearFondo, marcoMiniatura } from './dibujo';
import { Director, textoGlobo } from './director';
import { calcularMapa, ramasDelEstado, type CamaraUbicada, type Mapa, type Rect } from './escenario';
import { nombreCorto } from './nombres';
import { Candado, TarjetaFinal, TarjetaPresentacion } from './TarjetasPresentacion';
import { colaDe, presentandoAhora, sincronizarPresentacion, usePresentacion } from './presentacion';
import './hormiguero.css';

export interface PropsHormiguero {
  className?: string;
}

const posicion = (r: Rect, s: number): CSSProperties => ({ left: r.x * s, top: r.y * s, width: r.w * s, height: r.h * s });

/**
 * Alto de lo que se ve del hormiguero cuando el cajón del celular está arriba (A5 pone `data-cajon="abierto"` y
 * `--franja` en la app): solo la franja de arriba. En computadora, o con el cajón abajo, `null`.
 */
/** Espacio libre arriba de la habitación abierta en computadora (lo que mide el botón flotante de la Gerenta). */
const HOLGURA_ARRIBA = 64;

function franjaVisible(el: HTMLElement): number | null {
  if (!el.closest('[data-cajon="abierto"]')) return null;
  const franja = parseFloat(getComputedStyle(el).getPropertyValue('--franja'));
  return franja > 0 ? franja : null;
}

function etiquetaCamara(c: Camara, conTarea = false): string {
  // Aprobada pero con una tarea tuya pendiente: dice lo mismo que su "?" y que su ficha, no "Terminada".
  if (conTarea && c.estado === 'listo') return `${c.titulo}. Ya casi: te falta algo por hacer aquí`;
  // Trabajo personalizado que espera: lo mismo que dice su letrero ("+ Pídeme algo"), no "Revisado".
  if (esAlTerminar(c.clave) && c.estado === 'semaforo' && !c.entregableId) return `${c.titulo}. Pídeme lo que quieras y te lo dejo hecho`;
  // Con un encargo ya entregado sigue abierta: no dice "Terminada", invita a pedir otro.
  if (esAlTerminar(c.clave) && (c.estado === 'listo' || c.estado === 'semaforo')) return `${c.titulo}. Pídeme otra cosa cuando quieras`;
  const partes = [c.titulo, TEXTO_ESTADO_CAMARA[c.estado]];
  if (conTarea) partes.push('Tienes algo por hacer aquí');
  if (c.semaforo && (c.estado === 'semaforo' || c.estado === 'construyendo' || c.estado === 'esperando_visto_bueno')) partes.push(TEXTO_SEMAFORO[c.semaforo]);
  if (c.etiqueta && (c.estado === 'revisando' || c.estado === 'construyendo')) partes.push(c.etiqueta);
  if (c.necesita && c.estado !== 'omitido' && c.estado !== 'listo') partes.push(`Te necesita: ${c.necesita.texto}`);
  return partes.join('. ');
}

function textoVisible(c: Camara): { texto: string; viva: boolean } {
  if ((c.estado === 'revisando' || c.estado === 'construyendo') && c.etiqueta) return { texto: c.etiqueta, viva: true };
  if (c.estado === 'omitido') return { texto: `${nombreCorto(c)} · Después`, viva: false };
  return { texto: nombreCorto(c), viva: false };
}

function etiquetaHormiga(clave: ClaveHormiga, estado: EstadoNegocio | null): string {
  const nombre = ELENCO[clave].nombre;
  if (!estado) return `${nombre}, tu guía`;
  if (clave === 'gerenta') {
    if (estado.guia?.boton && estado.guia.destino) return `${nombre}: ${estado.guia.texto} ${estado.guia.boton}`;
    const actividad = estado.actividad.gerenta;
    return actividad ? `${nombre}: ${actividad}` : `${nombre}: abrir su plática`;
  }
  const h = estado.hormigas.find((x) => x.clave === clave);
  const partes = [nombre];
  if (h?.estado) partes.push(TEXTO_ESTADO_HORMIGA[h.estado]);
  if (h?.etiqueta && h.estado === 'trabajando') partes.push(h.etiqueta);
  return partes.join(': ');
}

/** Desplazamiento suave con su propia curva (lo mueve el mismo ciclo de animación). */
interface Paneo {
  desde: number;
  hasta: number;
  inicio: number;
  dura: number;
}

export function Hormiguero({ className }: PropsHormiguero) {
  const estado = useEstado();
  const v = useVista();
  // Siempre en movimiento (ver arriba). El director conserva su modo quieto solo para sus pruebas.
  const tranquilo = false;

  const raiz = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  /** Lienzo de lo vivo (hormiguitas y chispas): va encima de las miniaturas de las habitaciones. */
  const lienzoVivo = useRef<HTMLCanvasElement>(null);
  const botones = useRef(new Map<ClaveHormiga, HTMLButtonElement>());
  const [medida, setMedida] = useState<{ ancho: number; alto: number } | null>(null);
  const [, setPulso] = useState(0);
  const director = useMemo(() => new Director(), []);
  if (import.meta.env.DEV) (globalThis as Record<string, unknown>).__hormiguero = director;
  const despertarRef = useRef<() => void>(() => undefined);
  const paneo = useRef<Paneo | null>(null);

  /* ── Medida del contenedor (no solo de la ventana) ── */
  useLayoutEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const medir = () => {
      const alto = Math.min(el.clientHeight || window.innerHeight, window.innerHeight || 800);
      setMedida((m) => (m && m.ancho === el.clientWidth && m.alto === alto ? m : { ancho: el.clientWidth, alto }));
    };
    medir();
    // En marcos aislados viejos puede no existir: entonces se mide al cambiar la ventana.
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', medir);
      return () => window.removeEventListener('resize', medir);
    }
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /*
   * En celular, con el cajón arriba solo se ve una franja del hormiguero (A2 la publica en `data-cajon` y
   * `--franja`). Antes de bajar, la superficie se compacta dentro de esa franja para que la Gerenta se vea.
   */
  const [franja, setFranja] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const abierto = !!el.closest('[data-cajon="abierto"]');
    const f = abierto ? parseFloat(getComputedStyle(el).getPropertyValue('--franja')) : NaN;
    const nueva = abierto && f > 30 && f < el.clientHeight - 40 ? Math.round(f) : null;
    setFranja((x) => (x === nueva ? x : nueva));
  });

  /* ── Mapa (disposición) ── */
  // La disposición solo cambia si cambian las ramas, su orden o qué cámaras tienen (no su estado).
  const firmaRamas = estado
    ? ramasDelEstado(estado)
        .map((r) => `${r.clave}:${r.orden}:${r.camaras.map((c) => c.id).join(',')}`)
        .join('|')
    : '';
  const ramas = useMemo(() => ramasDelEstado(leerEstadoActual()), [firmaRamas]); // eslint-disable-line react-hooks/exhaustive-deps
  const inicio = !estado;
  const altoVisible = !v.bajo && franja ? franja : (medida?.alto ?? 600);
  if (import.meta.env.DEV) (globalThis as Record<string, unknown>).__hgMedida = { medida, franja, altoVisible };
  const mapa = useMemo<Mapa | null>(
    () => (medida && medida.ancho > 0 ? calcularMapa({ anchoCss: medida.ancho, altoCss: altoVisible || 600, inicio, ramas }) : null),
    [medida, altoVisible, inicio, ramas],
  );
  const fondo = useMemo(() => (mapa ? crearFondo(mapa) : null), [mapa]);
  const S = mapa?.escala ?? 2;

  /* ── Director: cada cambio de estado o vista ── */
  // Antes de la primera sincronía: si crea hormiguitas o termina un ramal, la capa HTML se vuelve a dibujar.
  director.alCambiarGlobos = () => setPulso((n) => n + 1);

  useLayoutEffect(() => {
    if (!mapa) return;
    director.sincronizar(estado, v, mapa, tranquilo, performance.now());
    despertarRef.current();
  }, [director, estado, v, mapa, tranquilo]);

  // Los eventos crudos despiertan la animación al instante (¡fum!, ¡pum!, globitos).
  useEffect(() => alEvento(() => despertarRef.current()), []);

  /* ── Un solo ciclo de animación ── */
  useEffect(() => {
    let id = 0;
    let ultimo = 0;
    let enPantalla = true;
    let vivo = true;
    const ciclo = (t: number) => {
      id = 0;
      if (!vivo) return;
      const el = raiz.current;
      const c = lienzo.current;
      const ctx = c?.getContext('2d');
      const m = director.mapa;
      if (!el || !c || !ctx || !m || !fondoRef.current) return;
      let sigue = false;
      // Paneo (bajar al hormiguero, deslizar a un túnel).
      const p = paneo.current;
      if (p) {
        const k = Math.min(1, (t - p.inicio) / p.dura);
        const suave = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        el.scrollTop = p.desde + (p.hasta - p.desde) * suave;
        if (k >= 1) paneo.current = null;
        else sigue = true;
      }
      const visible = plataforma.visible() && enPantalla;
      if (visible) {
        if (director.avanzar(t)) sigue = true;
        if (t - ultimo >= 30 || !sigue) {
          ultimo = t;
          director.pintar(ctx, fondoRef.current, t, lienzoVivo.current?.getContext('2d') ?? null);
          // Los botones de las hormiguitas siguen a su sprite.
          const s = m.escala;
          for (const [clave, b] of botones.current) {
            const pos = director.posicion(clave);
            if (!pos) continue;
            const x = (pos.x - 12) * s;
            const y = (pos.giro ? pos.y - 12 : pos.y - 23) * s;
            b.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
          }
        }
      }
      if (sigue && visible) id = requestAnimationFrame(ciclo);
    };
    const despertar = () => {
      if (!id && vivo) id = requestAnimationFrame(ciclo);
    };
    despertarRef.current = despertar;
    const quitarVis = plataforma.alCambiarVisibilidad((ve) => {
      if (ve) despertar();
    });
    const io =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver((e) => {
            enPantalla = e.some((x) => x.isIntersecting);
            if (enPantalla) despertar();
          });
    if (io && raiz.current) io.observe(raiz.current);
    despertar();
    return () => {
      vivo = false;
      if (id) cancelAnimationFrame(id);
      quitarVis();
      io?.disconnect();
    };
  }, [director]);

  const fondoRef = useRef<HTMLCanvasElement | null>(null);
  fondoRef.current = fondo;
  useLayoutEffect(() => despertarRef.current(), [fondo]);

  /* ── Desplazamientos: bajar al hormiguero y deslizar al túnel elegido ── */
  const desplazar = useCallback(
    (hasta: number, dura: number) => {
      const el = raiz.current;
      if (!el) return;
      const max = el.scrollHeight - el.clientHeight;
      if (max <= 0) return;
      const destino = Math.max(0, Math.min(max, hasta));
      if (tranquilo || dura <= 0) {
        paneo.current = null;
        el.scrollTop = destino;
        return;
      }
      paneo.current = { desde: el.scrollTop, hasta: destino, inicio: performance.now(), dura };
      despertarRef.current();
    },
    [tranquilo],
  );

  // El cielo mide según el alto de la vista: si el mapa se rehace (se abrió el cajón, la píldora cambió de tamaño,
  // se giró el celular) todo lo de bajo tierra se recorre. Bajo tierra y sin un paneo en curso, la vista se queda
  // en el mismo punto respecto al suelo: sin brincos (en el celular eran 36 px de golpe).
  const mapaPrevio = useRef<Mapa | null>(null);
  useLayoutEffect(() => {
    const previo = mapaPrevio.current;
    mapaPrevio.current = mapa;
    const el = raiz.current;
    if (!mapa || !previo || previo === mapa || !el || !v.bajo || paneo.current) return;
    const bajoTierra = el.scrollTop / previo.escala - previo.suelo;
    if (bajoTierra <= 0) return;
    const destino = (bajoTierra + mapa.suelo) * mapa.escala;
    if (Math.abs(destino - el.scrollTop) > 1) el.scrollTop = destino;
  }, [mapa, v.bajo]);

  const yaUbicado = useRef(false);
  const bajoPrevio = useRef(v.bajo);
  const habiaNegocio = useRef(!!estado);
  useLayoutEffect(() => {
    if (!mapa) return;
    if (!yaUbicado.current) {
      yaUbicado.current = true;
      if (v.bajo) desplazar(mapa.vistaAbajo * mapa.escala, 0);
    } else if (v.bajo && !bajoPrevio.current) {
      // Paneo suave solo si el dueño baja en vivo; al recargar, directo.
      desplazar(mapa.vistaAbajo * mapa.escala, habiaNegocio.current ? 1300 : 0);
    } else if (!v.bajo && bajoPrevio.current) {
      desplazar(0, 0);
    }
    bajoPrevio.current = v.bajo;
    habiaNegocio.current = !!estado;
  }, [mapa, v.bajo, desplazar, estado]);

  const hormigaPrevia = useRef(v.hormiga);
  const camaraPrevia = useRef(v.camaraId);
  // Hasta cuándo se sigue acomodando la vista a lo que se abrió: al abrirse el panel (o el cajón del celular) el
  // hormiguero cambia de tamaño, el mapa se rehace y las habitaciones se mueven; sin esto la vista se quedaba
  // donde estaba la habitación ANTES (en el celular, 36 px abajo de la franja que se ve).
  const siguiendoHasta = useRef(0);
  const seMovio = useRef(false);
  useEffect(() => {
    if (!mapa) return;
    const cambioHormiga = v.hormiga !== hormigaPrevia.current;
    const cambioCamara = v.camaraId !== camaraPrevia.current;
    hormigaPrevia.current = v.hormiga;
    camaraPrevia.current = v.camaraId;
    if (cambioHormiga || cambioCamara) siguiendoHasta.current = performance.now() + 1500;
    const reacomodar = !cambioHormiga && !cambioCamara && performance.now() < siguiendoHasta.current;
    if (!v.bajo || (!cambioHormiga && !cambioCamara && !reacomodar) || !v.hormiga) return;
    const el = raiz.current;
    if (!el) return;
    const s = mapa.escala;
    if (v.hormiga === 'gerenta') {
      if (cambioHormiga) desplazar(mapa.vistaAbajo * s, 450);
      return;
    }
    const rama = mapa.ramas.find((r) => r.clave === v.hormiga);
    if (!rama) return;
    const u = v.camaraId ? mapa.camaras.get(v.camaraId) : undefined;
    const franja = franjaVisible(el);
    if (franja != null && u) {
      // Celular con el cajón arriba: la habitación que abriste, con su nombre, va al centro de la franja que queda
      // a la vista (antes las del último túnel se quedaban tapadas por el cajón).
      const desde = (u.sala.y - 6) * s;
      const hastaAbajo = (u.texto.y + u.texto.h + 2) * s;
      const destino = desde - Math.max(0, (franja - (hastaAbajo - desde)) / 2);
      if (Math.abs(destino - el.scrollTop) > 4) desplazar(destino, 450);
      return;
    }
    // La habitación abierta no queda pegada arriba: en computadora ahí flota "Pregúntale a la Gerenta" (A5) y le
    // tapaba la esquina y su letrero a la de la derecha.
    const arriba = u ? (u.sala.y - 16) * s - HOLGURA_ARRIBA : (rama.y0 - 4) * s;
    // Si ya se ve en la parte de arriba, no lo muevas.
    const visibleArriba = arriba >= el.scrollTop && arriba + 60 * s <= el.scrollTop + (franja ?? el.clientHeight * 0.6);
    // Si al abrirla ya se movió la vista y luego el mapa se rehízo, se mueve otra vez a donde quedó.
    const mover = cambioHormiga || !visibleArriba || (reacomodar && seMovio.current);
    if (!reacomodar) seMovio.current = mover;
    if (mover) desplazar(arriba, 450);
  }, [mapa, v.hormiga, v.camaraId, v.bajo, desplazar]);

  /* ── Capa HTML ── */
  const camarasPorId = useMemo(() => new Map((estado?.camaras ?? []).map((c) => [c.id, c])), [estado?.camaras]);
  const entregables = useMemo(() => new Map((estado?.entregables ?? []).map((e) => [e.id, e])), [estado?.entregables]);
  const actores = [...director.actores.keys()];
  const globos = director.globos();
  const mostrarBajar = !!estado && estado.negocio.etapa !== 'platica' && !v.bajo;

  const ramaLista = (clave: string) => director.excavaciones.get(clave as never)?.fase === 'lista';

  // Pista "Tócala": la primera vez que hay habitaciones con algo que ver, una sola se marca; en cuanto el dueño
  // abre cualquier habitación, no vuelve a salir (se recuerda en este aparato).
  const [pistaVista, setPistaVista] = useState<boolean | null>(null);
  useEffect(() => {
    let vivo = true;
    plataforma
      .leer('pista-tocala')
      .then((x) => vivo && setPistaVista(x === '1'))
      .catch(() => vivo && setPistaVista(false));
    return () => {
      vivo = false;
    };
  }, []);
  useEffect(() => {
    if (!v.camaraId || pistaVista !== false) return;
    setPistaVista(true);
    void plataforma.guardar('pista-tocala', '1').catch(() => undefined);
  }, [v.camaraId, pistaVista]);
  /* ── Presentación de una en una (vuelta del dueño §1.7) ── */
  const pres = usePresentacion();
  useEffect(() => sincronizarPresentacion(estado), [estado]);
  const presentando = presentandoAhora(estado, pres);
  const presentandoListo = presentando && ramaLista(presentando) ? presentando : null;
  const cola = estado ? colaDe(estado, pres) : [];

  // Al empezar: se cierra lo que esté abierto (en el celular el cajón taparía el túnel) y se baja sola.
  const presentabaAntes = useRef(false);
  useEffect(() => {
    const activa = !!presentando;
    if (activa && !presentabaAntes.current) {
      accionesVista.cerrar();
      if (!leerVista().bajo) accionesVista.bajar();
    }
    presentabaAntes.current = activa;
  }, [presentando]);

  // La vista baja al túnel de quien se presenta (aunque todavía esté cavando: se ve cómo llega).
  useEffect(() => {
    if (!presentando || !mapa || !v.bajo) return;
    const rama = mapa.ramas.find((r) => r.clave === presentando);
    if (rama) desplazar((rama.y0 - 6) * mapa.escala, 800);
  }, [presentando, mapa, v.bajo, desplazar]);

  // Quien se presenta saluda desde su nido con "¡Hola!".
  useEffect(() => {
    director.presentando = presentandoListo;
    despertarRef.current();
  }, [director, presentandoListo]);

  // ¡fum! al llegar a cada una: la vista termina de bajar, se quita su candado y saluda.
  useEffect(() => {
    if (!presentandoListo) return;
    const t = setTimeout(() => {
      director.desbloquear(presentandoListo, performance.now());
      despertarRef.current();
    }, 700);
    return () => clearTimeout(t);
  }, [presentandoListo, director]);

  // ¡fum! en cada túnel que se desbloquea (al saltar o al terminar la última, uno tras otro).
  const fumHecho = useRef(new Map<string, number>());
  useEffect(() => {
    const relojes: ReturnType<typeof setTimeout>[] = [];
    for (const [clave, cuando] of Object.entries(pres.fum)) {
      if (cuando == null || fumHecho.current.get(clave) === cuando) continue;
      const espera = Math.max(0, cuando - Date.now());
      relojes.push(
        setTimeout(() => {
          fumHecho.current.set(clave, cuando);
          director.desbloquear(clave as ClaveRama, performance.now());
          despertarRef.current();
        }, espera),
      );
    }
    return () => relojes.forEach(clearTimeout);
  }, [pres.fum, director]);

  const ultimaPresentada = pres.presentadas[pres.presentadas.length - 1] ?? null;
  const camaraPista = pistaVista === false && v.bajo && estado && mapa && !presentando && !pres.final ? elegirPista(estado, mapa, ramaLista) : null;

  // La primera vez que sale "Tócala", si esa habitación quedó fuera de la vista, la vista va hacia ella (una sola
  // vez: después el dueño se mueve a su gusto).
  const pistaLlevada = useRef(false);
  useEffect(() => {
    if (!camaraPista || pistaLlevada.current || !mapa) return;
    pistaLlevada.current = true;
    const el = raiz.current;
    const u = mapa.camaras.get(camaraPista);
    if (!el || !u) return;
    const s = mapa.escala;
    const arriba = (u.sala.y - 18) * s;
    const abajo = (u.texto.y + u.texto.h + 4) * s;
    if (arriba >= el.scrollTop && abajo <= el.scrollTop + el.clientHeight) return;
    desplazar(arriba - el.clientHeight * 0.2, 700);
  }, [camaraPista, mapa, desplazar]);

  const botonHormiga = (clave: ClaveHormiga) => (
    <button
      key={clave}
      type="button"
      className={['hg-hormiga', v.hormiga === clave ? 'hg-hormiga--elegida' : ''].filter(Boolean).join(' ')}
      ref={(b) => {
        if (b) botones.current.set(clave, b);
        else botones.current.delete(clave);
      }}
      style={{ width: 24 * S, height: 24 * S }}
      aria-label={etiquetaHormiga(clave, estado)}
      aria-pressed={v.hormiga === clave}
      onClick={() => {
        if (!estado) return;
        // A4 · Tocar a la Gerenta cuando ondea su bandera hace lo mismo que la píldora: lleva a quien te necesita.
        const ir = clave === 'gerenta' ? accionDeLaGuia(estado) : null;
        if (ir) ir();
        else {
          // Tocarla abre su plática y, si está en una habitación (trabajando o esperándote), también esa habitación:
          // en computadora la hormiguita queda enfrente de la habitación y el toque caía en ella.
          const camaraId = clave === 'gerenta' ? null : (director.actores.get(clave)?.meta?.camaraId ?? null);
          accionesVista.abrirHormiga(clave, camaraId);
        }
      }}
      disabled={!estado}
      tabIndex={estado ? 0 : -1}
    />
  );

  return (
    <div
      ref={raiz}
      className={['hg-raiz', className ?? ''].filter(Boolean).join(' ')}
      data-escena={escenaDe(estado, v)}
      style={{ '--hg-letra': `${Math.round(5 + 3.5 * S)}px` } as CSSProperties}
    >
      {mapa && (
        <div className="hg-mundo" style={{ width: mapa.ancho * S, height: mapa.alto * S }}>
          <canvas ref={lienzo} className="hg-lienzo" width={mapa.ancho} height={mapa.alto} style={{ width: mapa.ancho * S, height: mapa.alto * S }} aria-hidden="true" />

          {/* Las miniaturas enmarcadas van ENTRE los dos lienzos: encima de la sala pintada y DETRÁS de las
              hormiguitas (que se pintan en el lienzo de lo vivo). */}
          {v.bajo &&
            mapa.ramas.map((r) =>
              ramaLista(r.clave)
                ? r.camaras.map((u) => {
                    const c = camarasPorId.get(u.id);
                    const mini = c && c.estado === 'listo' && c.entregableId ? (entregables.get(c.entregableId)?.miniaturaUrl ?? null) : null;
                    if (!mini) return null;
                    const marco = marcoMiniatura(u);
                    return (
                      <img
                        key={`mini-${u.id}`}
                        className="hg-miniatura"
                        src={urlPropia(mini)}
                        alt=""
                        draggable={false}
                        style={{ left: marco.x * S, top: marco.y * S, width: marco.w * S, height: marco.h * S }}
                      />
                    );
                  })
                : null,
            )}
          <canvas ref={lienzoVivo} className="hg-lienzo hg-lienzo--vivo" width={mapa.ancho} height={mapa.alto} style={{ width: mapa.ancho * S, height: mapa.alto * S }} aria-hidden="true" />

          {/* Orden de lectura y de tabulación: la Gerenta, quienes siguen arriba, y luego cada ramal
              (su hormiguita y sus cámaras). Las hormiguitas van encima de las cámaras (z-index). */}
          {actores.filter((clave) => clave === 'gerenta' || !(v.bajo && ramaLista(clave))).map(botonHormiga)}
          {v.bajo &&
            mapa.ramas.map((r) =>
              ramaLista(r.clave) ? (
                <div key={`rama-${r.clave}`} className="hg-rama" role="group" aria-label={`Túnel de ${ELENCO[r.clave].nombre}`}>
                  <div className="hg-nido-texto" style={posicion(r.nidoTexto, S)} aria-hidden="true">
                    <span style={{ background: ELENCO[r.clave].color }}>{ELENCO[r.clave].nombre}</span>
                  </div>
                  {actores.includes(r.clave) && botonHormiga(r.clave)}
                  {r.camaras.map((u) => {
                    const c = camarasPorId.get(u.id);
                    if (!c) return null;
                    return (
                      <BotonCamara
                        key={u.id}
                        u={u}
                        c={c}
                        s={S}
                        seleccionada={v.camaraId === u.id}
                        pista={u.id === camaraPista}
                        conTarea={!!estado && tareaQueEspera(c, estado)}
                      />
                    );
                  })}
                </div>
              ) : null,
            )}

          {/* La frase viva de la Gerenta no se repite si su panel ya está abierto (ahí sale la misma). */}
          {globos.filter((g) => !(g.viva && v.hormiga === 'gerenta')).map((g) => (
            <div key={`globo-${g.clave}`} className={g.viva ? 'hg-globo hg-globo--viva' : 'hg-globo'} style={{ left: g.x * S, top: g.y * S }} aria-hidden="true">
              {g.texto}
            </div>
          ))}

          {/* A4 · Letrero de cada departamento, arriba de su franja de tierra. */}
          {v.bajo &&
            mapa.ramas.map((r) => (
              <div key={`depto-${r.clave}`} className="hg-depto" style={{ left: 4 * S, top: (r.y0 + 2) * S, ['--color-hormiga' as string]: ELENCO[r.clave].color }} aria-hidden="true">
                {ELENCO[r.clave].area}
              </div>
            ))}

          {/* Presentación: candado en los túneles que faltan, tarjeta de quien se presenta y "¡Ya las conoces!". */}
          {v.bajo && estado && cola.length > 0 && presentando &&
            mapa.ramas.filter((r) => r.clave !== presentando && cola.includes(r.clave) && ramaLista(r.clave)).map((r) => <Candado key={`candado-${r.clave}`} rama={r} s={S} />)}
          {v.bajo && estado && presentandoListo && (() => {
            const r = mapa.ramas.find((x) => x.clave === presentandoListo);
            return r ? <TarjetaPresentacion key={`presenta-${presentandoListo}`} estado={estado} clave={presentandoListo} rama={r} s={S} ancho={mapa.ancho * S} alto={mapa.alto * S} /> : null;
          })()}
          {v.bajo && estado && pres.final && !presentando && ultimaPresentada && (() => {
            const r = mapa.ramas.find((x) => x.clave === ultimaPresentada);
            return r ? <TarjetaFinal rama={r} s={S} ancho={mapa.ancho * S} alto={mapa.alto * S} /> : null;
          })()}

          {mostrarBajar && (
            <button type="button" className="hg-bajar" style={{ top: (mapa.suelo + 16) * S }} onClick={() => accionesVista.bajar()}>
              Bajar al hormiguero <span aria-hidden="true">↓</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Lo que dice la habitación de un vistazo (vuelta del dueño): "?" grande si te necesita, "¿Te gusta?" si tiene
 * algo listo para ver y estrella con "Terminada" cuando ya quedó.
 */
/** Una tarea del dueño que ya le toca hacer (la misma regla de K para "Te necesita": no mientras se construye o espera). */
function tareaQueEspera(c: Camara, estado: EstadoNegocio): boolean {
  return c.estado !== 'esperando_visto_bueno' && c.estado !== 'construyendo' && tareasPendientes(c, estado.tareas ?? []).length > 0;
}

function marcaDeCamara(c: Camara, conTarea = false): 'pregunta' | 'mira' | 'terminada' | 'pideme' | null {
  if ((c.necesita && c.estado !== 'omitido' && c.estado !== 'listo') || conTarea) return 'pregunta';
  if (c.estado === 'esperando_visto_bueno') return 'mira';
  // Trabajo personalizado (aparece al terminar lo básico del túnel): esa sala nunca "termina". Si no está
  // armando nada ni te espera con algo listo, vuelve a decir "+ Pídeme algo", aunque ya te haya entregado encargos.
  if (esAlTerminar(c.clave)) return c.estado === 'semaforo' || c.estado === 'listo' ? 'pideme' : null;
  if (c.estado === 'listo') return 'terminada';
  return null;
}

function BotonCamara({ u, c, s, seleccionada, pista, conTarea }: { u: CamaraUbicada; c: Camara; s: number; seleccionada: boolean; pista: boolean; conTarea: boolean }) {
  const caja: Rect = { x: u.sala.x - 1, y: u.sala.y - 2, w: u.sala.w + 2, h: u.texto.y + u.texto.h - (u.sala.y - 2) };
  const { texto, viva } = textoVisible(c);
  const marca = marcaDeCamara(c, conTarea);
  const trabajando = c.estado === 'revisando' || c.estado === 'construyendo';
  // Barra de avance dentro de la sala, abajo (en pixeles de pantalla, para que se lea a cualquier tamaño).
  const salaArriba = (u.sala.y - caja.y) * s;
  const barra: CSSProperties = { left: (u.sala.x - caja.x + 5) * s, right: (caja.x + caja.w - (u.sala.x + u.sala.w) + 5) * s, top: salaArriba + (u.sala.h - 8) * s };
  return (
    <button
      type="button"
      className={['hg-camara', `hg-camara--${c.estado}`, seleccionada ? 'hg-camara--elegida' : ''].filter(Boolean).join(' ')}
      style={{ ...posicion(caja, s), ['--hg-sala-arriba' as string]: `${salaArriba}px` }}
      aria-label={etiquetaCamara(c, conTarea)}
      aria-pressed={seleccionada}
      onClick={() => accionesVista.abrirCamara(c.id)}
    >
      {trabajando && (
        <span className={['hg-camara__avance', c.progreso == null ? 'hg-camara__avance--sin-numero' : ''].filter(Boolean).join(' ')} style={barra} aria-hidden="true">
          <span style={{ width: `${Math.round(Math.max(0.08, Math.min(1, c.progreso ?? 1)) * 100)}%` }} />
        </span>
      )}
      {marca === 'pregunta' && (
        <span className="hg-camara__marca hg-camara__marca--pregunta" aria-hidden="true">
          ?
        </span>
      )}
      {marca === 'mira' && (
        <span className="hg-camara__marca hg-camara__marca--mira" aria-hidden="true">
          {textoGlobo(c)}
        </span>
      )}
      {marca === 'pideme' && (
        <span className="hg-camara__marca hg-camara__marca--pideme" aria-hidden="true">
          <span className="hg-camara__mas">+</span> Pídeme algo
        </span>
      )}
      {marca === 'terminada' && (
        <span className="hg-camara__marca hg-camara__marca--terminada" aria-hidden="true">
          <span className="hg-camara__estrella">★</span> Terminada
        </span>
      )}
      {pista && (
        <span className="hg-camara__pista" aria-hidden="true">
          Tócala
        </span>
      )}
      {/* La miniatura enmarcada ya no va aquí: se dibuja entre los dos lienzos, detrás de la hormiguita. */}
      <span className={['hg-camara__texto', viva ? 'hg-camara__texto--viva' : ''].filter(Boolean).join(' ')} style={{ top: (u.texto.y - caja.y) * s, height: u.texto.h * s }} aria-hidden="true">
        {texto}
      </span>
      {c.progreso != null && (c.estado === 'construyendo' || c.estado === 'revisando') && (
        <span className="hg-sr">{Math.round(c.progreso * 100)} %</span>
      )}
    </button>
  );
}

/** La habitación que lleva la pista "Tócala": la que más le sirve al dueño ver primero (en un túnel ya abierto). */
function elegirPista(estado: EstadoNegocio, mapa: Mapa, ramaLista: (clave: string) => boolean): string | null {
  const visibles = estado.camaras.filter((c) => mapa.camaras.has(c.id) && ramaLista(c.hormiga));
  const orden = (a: Camara, b: Camara) => (mapa.camaras.get(a.id)?.sala.y ?? 0) - (mapa.camaras.get(b.id)?.sala.y ?? 0);
  const reglas: ((c: Camara) => boolean)[] = [
    (c) => !!c.necesita && c.estado !== 'omitido' && c.estado !== 'listo',
    (c) => c.estado === 'esperando_visto_bueno',
    (c) => c.estado === 'semaforo' || c.estado === 'construyendo' || c.estado === 'listo',
  ];
  for (const regla of reglas) {
    const c = visibles.filter(regla).sort(orden)[0];
    if (c) return c.id;
  }
  return null;
}

function escenaDe(estado: EstadoNegocio | null, v: Vista): string {
  if (!estado) return '0';
  if (estado.negocio.etapa === 'resumen' || v.resumenAbierto) return '6';
  if (estado.negocio.etapa === 'platica') return '1';
  if (!v.bajo) return '2';
  return estado.negocio.etapa === 'trabajando' ? '4' : '3';
}
