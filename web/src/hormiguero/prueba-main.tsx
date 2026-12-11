/**
 * BANCO DE PRUEBAS DEL HORMIGUERO (solo desarrollo): /src/hormiguero/prueba.html?simulado&auto&velocidad=5
 *
 *   ancho, alto      tamaño del contenedor (390×700 celular, 605×660 panel)
 *   inicio           no arranca el negocio (escena 0)
 *   bajar=ms         llama vista.bajar() a los ms indicados
 *   hormiga=clave    abre esa hormiguita (con hormigaMs=ms)    camara=id (con camaraMs=ms)
 *   aprobar=ms       aprueba todo lo que esté esperando tu visto bueno a los ms indicados
 *   resumen=ms       abre el resumen                           tranquilo   modo tranquilo
 */
import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import '../estilos/tokens.css';
import { acciones, leerEstado, leerVista, vista } from '../estado';
import { App } from '../App';
import { Hormiguero } from './Hormiguero';
import './hormiguero.css';

const P = new URLSearchParams(location.search);

// Chrome sin ventana casi no da cuadros con tiempo virtual: aquí (solo en el banco) se simulan con un reloj.
if (P.has('raf')) {
  window.requestAnimationFrame = (cb: FrameRequestCallback) => window.setTimeout(() => cb(performance.now()), 33);
  window.cancelAnimationFrame = (id: number) => window.clearTimeout(id);
}
const ancho = Number(P.get('ancho') ?? 390);
const alto = Number(P.get('alto') ?? 700);
const num = (k: string) => (P.has(k) ? Number(P.get(k)) : null);

/** ?marco=390x844: la prueba dentro de un marco del tamaño exacto (Chrome sin ventana no baja de ~500 px). */
function Marco() {
  const [w, h] = (P.get('marco') ?? '390x844').split('x').map(Number);
  const q = new URLSearchParams(location.search);
  q.delete('marco');
  return <iframe title="celular" src={`${location.pathname}?${q.toString()}`} style={{ width: w, height: h, border: 0, display: 'block' }} />;
}

function Prueba() {
  useEffect(() => {
    if (!P.has('inicio')) void acciones.empezar('Vendo pasteles para bodas, se llama Dulce Lupita');
    const timers: ReturnType<typeof setTimeout>[] = [];
    const luego = (ms: number | null, f: () => void) => ms != null && timers.push(setTimeout(f, ms));
    // Idempotente: en desarrollo React corre este efecto dos veces.
    if (P.has('tranquilo') && !leerVista().tranquilo) vista.alternarTranquilo();
    luego(num('bajar'), () => vista.bajar());
    luego(num('cerrar'), () => vista.cerrar());
    const activar = P.get('activar');
    if (activar) luego(num('activarMs') ?? 0, () => void acciones.activarHormiga(activar as never));
    const h = P.get('hormiga');
    if (h) luego(num('hormigaMs') ?? 0, () => vista.abrirHormiga(h as never));
    const c = P.get('camara');
    if (c) luego(num('camaraMs') ?? 0, () => vista.abrirCamara(c));
    luego(num('aprobar'), () => {
      const e = leerEstado();
      const vistos = new Set<string>();
      for (const cam of e?.camaras ?? []) {
        if (cam.estado === 'esperando_visto_bueno' && cam.entregableId && !vistos.has(cam.entregableId)) {
          vistos.add(cam.entregableId);
          void acciones.accionEntregable(cam.entregableId, { accion: 'me_gusta' });
        }
      }
    });
    luego(num('resumen'), () => vista.abrirResumen());
    // ?medir=ms: cuánto cuesta pintar (capa lenta forzada vs. cuadro normal).
    luego(num('medir'), () => {
      const d = (globalThis as Record<string, any>).__hormiguero;
      const c = document.querySelector('.hg-lienzo') as HTMLCanvasElement | null;
      const ctx = c?.getContext('2d');
      if (!d || !ctx) return;
      const fondo = d.fondoCapa as HTMLCanvasElement;
      let t0 = performance.now();
      for (let i = 0; i < 40; i++) {
        d.version++;
        d.pintar(ctx, fondo, performance.now());
      }
      const lenta = (performance.now() - t0) / 40;
      t0 = performance.now();
      for (let i = 0; i < 200; i++) d.pintar(ctx, fondo, d.ultimoT);
      const rapida = (performance.now() - t0) / 200;
      t0 = performance.now();
      for (let i = 0; i < 200; i++) d.avanzar(d.ultimoT + 16);
      const avanzar = (performance.now() - t0) / 200;
      (globalThis as Record<string, any>).__medida = { lentaMs: +lenta.toFixed(2), rapidaMs: +rapida.toFixed(3), avanzarMs: +avanzar.toFixed(3), mundo: `${c?.width}x${c?.height}` };
    });
    // Depuración: lo que piensa el director, para leerlo con --dump-dom.
    const reloj = setInterval(() => {
      const d = (globalThis as Record<string, any>).__hormiguero;
      const pre = document.getElementById('depurar');
      if (P.has('app') && d) {
        const el = document.querySelector('.hg-raiz') as HTMLElement | null;
        document.title = JSON.stringify({ tq: d.tranquilo, vtq: d.vista?.tranquilo, act: d.resumen().actores.map((x: any) => x.clave + ':' + x.accion + ':' + x.ruta), hg: (globalThis as Record<string, any>).__hgMedida, iw: innerHeight, ancho: innerWidth, cielo: d.mapa?.cielo, altoVista: d.mapa?.altoVista, escala: d.mapa?.escala, alto: d.mapa?.alto, cliente: el?.clientHeight, scroll: el?.scrollTop, cajon: document.querySelector('[data-cajon]')?.getAttribute('data-cajon'), franja: el ? getComputedStyle(el).getPropertyValue('--franja') : null, etapa: d.estado?.negocio.etapa, bajo: d.vista?.bajo });
      }
      if (d && pre) pre.textContent = JSON.stringify({ medida: (globalThis as Record<string, any>).__medida, t: Math.round(performance.now()), rm: matchMedia('(prefers-reduced-motion: reduce)').matches, tq: d.tranquilo, etapa: d.estado?.negocio.etapa, bajo: d.vista?.bajo, ...d.resumen(), ras: d.mapa?.superficie.ras, llegadas: d.mapa?.superficie.llegadas, hormigas: d.estado?.hormigas.map((h: any) => [h.clave, h.activada, h.orden]) });
    }, 250);
    return () => {
      timers.forEach(clearTimeout);
      clearInterval(reloj);
    };
  }, []);
  // ?app: la aplicación completa (disposición del carril A2) para ver el hormiguero integrado.
  if (P.has('app')) return <App />;
  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
      <div style={{ width: ancho, height: alto, position: 'relative', outline: '1px solid #231F20', flex: 'none' }}>
        <Hormiguero />
      </div>
      <pre id="depurar" style={{ fontSize: 10, whiteSpace: 'pre-wrap', maxWidth: 300 }} />
    </div>
  );
}

createRoot(document.getElementById('raiz') as HTMLElement).render(<StrictMode>{P.has('marco') ? <Marco /> : <Prueba />}</StrictMode>);
