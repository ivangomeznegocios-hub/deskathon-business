/**
 * <Hormiguero /> · el lienzo completo (escenas 0 a 4 y 6). Lee el estado y la vista por su cuenta.
 *
 *   Capa 1: <canvas> con el mundo pixel (1 pixel de arte = `escala` pixeles de pantalla, sin suavizado).
 *   Capa 2: botones HTML reales encima (cámaras, hormiguitas, "Bajar al hormiguero ↓"), etiquetas vivas,
 *           globitos y miniaturas. Así todo es accesible y nítido.
 *   Un solo requestAnimationFrame mueve y pinta todo; se detiene en modo tranquilo y al ocultarse.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { ELENCO, TEXTO_ESTADO_CAMARA, TEXTO_ESTADO_HORMIGA, TEXTO_SEMAFORO, type Camara, type ClaveHormiga, type EstadoNegocio } from '../../../shared/contrato';
import { alEvento, leerEstado as leerEstadoActual, urlPropia, useEstado, useVista, vista as accionesVista, type Vista } from '../estado';
import { plataforma } from '../plataforma';
import { crearFondo, marcoMiniatura } from './dibujo';
import { Director } from './director';
import { calcularMapa, ramasDelEstado, type CamaraUbicada, type Mapa, type Rect } from './escenario';
import { nombreCorto } from './nombres';
import './hormiguero.css';

export interface PropsHormiguero {
  className?: string;
}

function usePrefiereMenosMovimiento(): boolean {
  const [menos, setMenos] = useState(() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const cambio = () => setMenos(mq.matches);
    mq.addEventListener?.('change', cambio);
    return () => mq.removeEventListener?.('change', cambio);
  }, []);
  return menos;
}

const posicion = (r: Rect, s: number): CSSProperties => ({ left: r.x * s, top: r.y * s, width: r.w * s, height: r.h * s });

function etiquetaCamara(c: Camara): string {
  const partes = [c.titulo, TEXTO_ESTADO_CAMARA[c.estado]];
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
  const menosMovimiento = usePrefiereMenosMovimiento();
  const tranquilo = v.tranquilo || menosMovimiento;

  const raiz = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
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
          director.pintar(ctx, fondoRef.current, t);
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
  useEffect(() => {
    if (!mapa) return;
    const cambioHormiga = v.hormiga !== hormigaPrevia.current;
    const cambioCamara = v.camaraId !== camaraPrevia.current;
    hormigaPrevia.current = v.hormiga;
    camaraPrevia.current = v.camaraId;
    if (!v.bajo || (!cambioHormiga && !cambioCamara) || !v.hormiga) return;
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
    const arriba = (u ? u.sala.y - 16 : rama.y0 - 4) * s;
    // Si ya se ve en la parte de arriba, no lo muevas.
    const visibleArriba = arriba >= el.scrollTop && arriba + 60 * s <= el.scrollTop + el.clientHeight * 0.6;
    if (cambioHormiga || !visibleArriba) desplazar(arriba, 450);
  }, [mapa, v.hormiga, v.camaraId, v.bajo, desplazar]);

  /* ── Capa HTML ── */
  const camarasPorId = useMemo(() => new Map((estado?.camaras ?? []).map((c) => [c.id, c])), [estado?.camaras]);
  const entregables = useMemo(() => new Map((estado?.entregables ?? []).map((e) => [e.id, e])), [estado?.entregables]);
  const actores = [...director.actores.keys()];
  const globos = director.globos();
  const mostrarBajar = !!estado && estado.negocio.etapa !== 'platica' && !v.bajo;
  const puntaje = estado?.puntaje.ahora ?? null;

  const ramaLista = (clave: string) => director.excavaciones.get(clave as never)?.fase === 'lista';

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
        if (estado) accionesVista.abrirHormiga(clave);
      }}
      disabled={!estado}
      tabIndex={estado ? 0 : -1}
    />
  );

  return (
    <div
      ref={raiz}
      className={['hg-raiz', tranquilo ? 'hg-raiz--tranquilo' : '', className ?? ''].filter(Boolean).join(' ')}
      data-escena={escenaDe(estado, v)}
      style={{ '--hg-letra': `${Math.round(5 + 3.5 * S)}px` } as CSSProperties}
    >
      {mapa && (
        <div className="hg-mundo" style={{ width: mapa.ancho * S, height: mapa.alto * S }}>
          <canvas ref={lienzo} className="hg-lienzo" width={mapa.ancho} height={mapa.alto} style={{ width: mapa.ancho * S, height: mapa.alto * S }} aria-hidden="true" />

          {estado && (
            <div className="hg-tablero" style={{ ...posicion(mapa.superficie.tablero, S), fontSize: Math.round(mapa.superficie.tablero.h * S * 0.78) }} aria-hidden="true">
              {/* La llave cambia con el número: el destello se repite cada vez que sube. */}
              <span key={puntaje ?? 'nada'} className={puntaje != null ? 'hg-tablero__numero' : undefined}>
                {puntaje ?? '–'}
              </span>
            </div>
          )}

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
                    return <BotonCamara key={u.id} u={u} c={c} s={S} seleccionada={v.camaraId === u.id} miniatura={c.entregableId ? (entregables.get(c.entregableId)?.miniaturaUrl ?? null) : null} />;
                  })}
                </div>
              ) : null,
            )}

          {globos.map((g) => (
            <div key={`globo-${g.clave}`} className="hg-globo" style={{ left: g.x * S, top: g.y * S }} aria-hidden="true">
              {g.texto}
            </div>
          ))}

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

function BotonCamara({ u, c, s, seleccionada, miniatura }: { u: CamaraUbicada; c: Camara; s: number; seleccionada: boolean; miniatura: string | null }) {
  const caja: Rect = { x: u.sala.x - 1, y: u.sala.y - 2, w: u.sala.w + 2, h: u.texto.y + u.texto.h - (u.sala.y - 2) };
  const { texto, viva } = textoVisible(c);
  const marco = marcoMiniatura(u);
  const mostrarMini = c.estado === 'listo' && !!miniatura;
  return (
    <button
      type="button"
      className={['hg-camara', `hg-camara--${c.estado}`, seleccionada ? 'hg-camara--elegida' : ''].filter(Boolean).join(' ')}
      style={posicion(caja, s)}
      aria-label={etiquetaCamara(c)}
      aria-pressed={seleccionada}
      onClick={() => accionesVista.abrirCamara(c.id)}
    >
      {mostrarMini && (
        <img
          className="hg-miniatura"
          src={urlPropia(miniatura)}
          alt=""
          draggable={false}
          style={{ left: (marco.x - caja.x) * s, top: (marco.y - caja.y) * s, width: marco.w * s, height: marco.h * s }}
        />
      )}
      <span className={['hg-camara__texto', viva ? 'hg-camara__texto--viva' : ''].filter(Boolean).join(' ')} style={{ top: (u.texto.y - caja.y) * s, height: u.texto.h * s }} aria-hidden="true">
        {texto}
      </span>
      {c.progreso != null && (c.estado === 'construyendo' || c.estado === 'revisando') && (
        <span className="hg-sr">{Math.round(c.progreso * 100)} %</span>
      )}
    </button>
  );
}

function escenaDe(estado: EstadoNegocio | null, v: Vista): string {
  if (!estado) return '0';
  if (estado.negocio.etapa === 'resumen' || v.resumenAbierto) return '6';
  if (estado.negocio.etapa === 'platica') return '1';
  if (!v.bajo) return '2';
  return estado.negocio.etapa === 'trabajando' ? '4' : '3';
}
