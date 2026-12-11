/**
 * GALERÍA DEL HORMIGUERO · revisión rápida de sprites, retratos, íconos, estados de cámara,
 * mobiliario y animaciones. Se abre en /src/hormiguero/galeria.html (servidor de desarrollo) o, si el
 * coordinador lo conecta, con ?galeria. A2 no la monta.
 */
import { useEffect, useRef, useState } from 'react';
import { CATALOGO } from '../../../shared/catalogo';
import { HORMIGAS, TEXTO_ESTADO_CAMARA, TEXTO_SEMAFORO, type Camara, type ClaveHormiga, type ClaveRama, type EstadoHormiga } from '../../../shared/contrato';
import { pintarCamara, rect, spriteHormiga } from './dibujo';
import type { CamaraUbicada, Mapa } from './escenario';
import { IconoCamara, IconoEstadoHormiga } from './IconosEstado';
import { LienzoPixeles } from './LienzoPixeles';
import { pixelesMueble, TIPOS_MUEBLE } from './muebles';
import { ACENTO, MUNDO } from './paleta';
import { RetratoHormiga } from './Retrato';
import { CUADROS, componer, type NombrePose } from './sprites';

const POSES: NombrePose[] = ['parado', 'caminar', 'trabajar', 'esperar', 'saltar', 'excavar', 'cafe', 'cargar', 'saludar', 'asentir', 'anotar', 'lupa', 'silbato', 'senalar'];

const FONDOS = [
  { nombre: 'Cielo', color: MUNDO.cielo },
  { nombre: 'Túnel 1', color: MUNDO.tunel[0] },
  { nombre: 'Túnel 3', color: MUNDO.tunel[2] },
  { nombre: 'Cámara encendida', color: MUNDO.camaraIluminada },
];

const ESTADOS_DOCK: EstadoHormiga[] = ['trabajando', 'te_necesita', 'listo_para_ver', 'termino'];

/** Los 9 estados del documento (§4B) + semáforo gris y "te necesita". */
const MUESTRAS: { titulo: string; camara: Pick<Camara, 'estado' | 'semaforo' | 'necesita' | 'progreso' | 'etiqueta'> }[] = [
  { titulo: 'Por revisar', camara: { estado: 'por_revisar', semaforo: null, necesita: null, progreso: null, etiqueta: null } },
  { titulo: 'Revisando', camara: { estado: 'revisando', semaforo: null, necesita: null, progreso: 0.4, etiqueta: 'Mirando tu logo…' } },
  { titulo: 'Bien', camara: { estado: 'semaforo', semaforo: 'verde', necesita: null, progreso: null, etiqueta: null } },
  { titulo: 'Mejorable', camara: { estado: 'semaforo', semaforo: 'amarillo', necesita: null, progreso: null, etiqueta: null } },
  { titulo: 'Falta / alerta', camara: { estado: 'semaforo', semaforo: 'rojo', necesita: null, progreso: null, etiqueta: null } },
  { titulo: 'Construyendo', camara: { estado: 'construyendo', semaforo: 'amarillo', necesita: null, progreso: 0.6, etiqueta: 'Pintando tus propuestas de logo…' } },
  { titulo: 'Esperando visto bueno', camara: { estado: 'esperando_visto_bueno', semaforo: 'amarillo', necesita: null, progreso: null, etiqueta: null } },
  { titulo: 'Listo', camara: { estado: 'listo', semaforo: 'amarillo', necesita: null, progreso: null, etiqueta: null } },
  { titulo: 'Omitido por ti', camara: { estado: 'omitido', semaforo: 'amarillo', necesita: null, progreso: null, etiqueta: null } },
  { titulo: 'Falta tu captura', camara: { estado: 'semaforo', semaforo: 'gris', necesita: { tipo: 'captura', texto: 'Mándame una captura' }, progreso: null, etiqueta: null } },
];

function useCuadro(fps = 5): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    let id = 0;
    let previo = 0;
    const paso = (t: number) => {
      if (t - previo > 1000 / fps) {
        previo = t;
        setN((x) => x + 1);
      }
      id = requestAnimationFrame(paso);
    };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [fps]);
  return n;
}

function Animada({ clave, pose, escala = 3 }: { clave: ClaveHormiga; pose: NombrePose; escala?: number }) {
  const n = useCuadro(5);
  return <LienzoPixeles pixeles={componer(clave, pose, n % CUADROS[pose])} escala={escala} />;
}

/** Una cámara de muestra pintada con el mismo pintor del hormiguero. */
function MuestraCamara({ muestra, hormiga, escala = 2 }: { muestra: (typeof MUESTRAS)[number]; hormiga: ClaveRama; escala?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const n = useCuadro(12);
  const ancho = 76;
  const alto = 58;
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.imageSmoothingEnabled = false;
    rect(ctx, 0, 0, ancho, alto, MUNDO.tierra[0]);
    const piso = 50;
    rect(ctx, 0, piso - 26, ancho, 26, MUNDO.tunel[0]);
    const mapa = { estratos: [{ y0: 0, y1: 999 }, { y0: 999, y1: 999 }, { y0: 999, y1: 999 }] } as unknown as Mapa;
    const sala = { x: 9, y: piso - 38, w: 58, h: 38 };
    const u: CamaraUbicada = { id: 'm', hormiga, sala, piso, lado: 1, fila: 0, texto: { x: 0, y: piso + 2, w: ancho, h: 6 }, puesto: { x: sala.x + 15, dir: 1 }, distancia: 0 };
    const clave = CATALOGO.find((e) => e.hormiga === hormiga)?.clave ?? 'marca.logo';
    const camara = { id: 'm', hormiga, clave, titulo: '', porque: null, orden: 0, ordenAtaque: null, prioridad: 'P0', entregableId: null, ...muestra.camara } as Camara;
    pintarCamara(ctx, mapa, u, camara, { t: n * 83, acento: ACENTO[hormiga].base, aparicion: 1, seleccionada: false, tranquilo: false, fiesta: false });
    if (camara.estado === 'revisando' || camara.estado === 'construyendo') ctx.drawImage(spriteHormiga(hormiga, 'trabajar', n % 4, 1), u.puesto.x - 11, piso - 23);
    if (camara.estado === 'esperando_visto_bueno' || camara.necesita) ctx.drawImage(spriteHormiga(hormiga, 'esperar', n % 4, 1), u.puesto.x - 11, piso - 23);
  }, [n, hormiga, muestra]);
  return (
    <figure style={{ margin: 0, textAlign: 'center', width: ancho * escala }}>
      <canvas ref={ref} width={ancho} height={alto} style={{ width: ancho * escala, height: alto * escala, imageRendering: 'pixelated' }} aria-hidden="true" />
      <figcaption style={{ fontSize: 13, display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'center' }}>
        <IconoCamara camara={muestra.camara} hormiga={hormiga} tamano={18} etiqueta="" />
        <span>{muestra.titulo}</span>
      </figcaption>
      <small style={{ color: 'var(--texto-2)' }}>
        {TEXTO_ESTADO_CAMARA[muestra.camara.estado]}
        {muestra.camara.semaforo ? ` · ${TEXTO_SEMAFORO[muestra.camara.semaforo]}` : ''}
      </small>
    </figure>
  );
}

const PARAMS = new URLSearchParams(globalThis.location?.search ?? '');

export function GaleriaHormiguero() {
  const [fondo, setFondo] = useState(Number(PARAMS.get('fondo') ?? 0));
  const [rama, setRama] = useState<ClaveRama>('marca');
  const escala = Number(PARAMS.get('escala') ?? 3);
  const seccion = PARAMS.get('seccion');
  if (seccion === 'poses') {
    const poses = (PARAMS.get('poses') ?? POSES.join(',')).split(',') as NombrePose[];
    const quienes = (PARAMS.get('quienes') ?? HORMIGAS.join(',')).split(',') as ClaveHormiga[];
    const cuadro = PARAMS.get('cuadro');
    return (
      <div style={{ background: FONDOS[fondo].color, display: 'inline-block', padding: 4 }}>
        {quienes.map((h) => (
          <div key={h} style={{ display: 'flex', gap: 4 }}>
            {poses.map((p) =>
              cuadro == null ? (
                Array.from({ length: CUADROS[p] }, (_, i) => <LienzoPixeles key={p + i} pixeles={componer(h, p, i)} escala={escala} />)
              ) : (
                <LienzoPixeles key={p} pixeles={componer(h, p, Number(cuadro))} escala={escala} />
              ),
            )}
          </div>
        ))}
      </div>
    );
  }
  const h2 = { fontFamily: 'var(--fuente-pixel)', margin: '22px 0 8px' };
  return (
    <div style={{ padding: 16, fontFamily: 'var(--fuente)', color: 'var(--texto)', maxWidth: 1200 }}>
      <h1 style={{ fontFamily: 'var(--fuente-pixel)', margin: '0 0 4px' }}>Galería del hormiguero</h1>
      <p style={{ margin: 0, color: 'var(--texto-2)' }}>
        Todo hecho en código: sprites 24×24 por capas, íconos 11×11, muebles y estados. En vivo:{' '}
        <a href="./prueba.html?simulado&auto&velocidad=3&ancho=605&alto=660&bajar=9000">panel</a> ·{' '}
        <a href="./prueba.html?simulado&auto&velocidad=3&ancho=390&alto=760&bajar=9000">celular</a> ·{' '}
        <a href="./prueba.html?simulado&auto&velocidad=3&app">aplicación completa</a>
      </p>

      <h2 style={h2}>Retratos para el dock (28 · 40 · 64 px)</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
        {HORMIGAS.map((h) => (
          <div key={h} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <RetratoHormiga clave={h} tamano={28} estado="trabajando" />
            <RetratoHormiga clave={h} tamano={40} estado="te_necesita" />
            <RetratoHormiga clave={h} tamano={64} estado="listo_para_ver" />
            {h !== 'gerenta' && <IconoEstadoHormiga estado={ESTADOS_DOCK[HORMIGAS.indexOf(h) % 4]} hormiga={h} tamano={22} />}
          </div>
        ))}
      </div>

      <h2 style={h2}>Estados de cámara (color + forma + ícono)</h2>
      <p style={{ margin: '0 0 8px' }}>
        Hormiguita:{' '}
        {(['marca', 'redes', 'visibilidad', 'publicidad', 'infraestructura'] as ClaveRama[]).map((r) => (
          <button key={r} onClick={() => setRama(r)} style={{ minHeight: 36, marginRight: 6, fontWeight: r === rama ? 700 : 400 }}>
            {r}
          </button>
        ))}
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
        {MUESTRAS.map((m) => (
          <MuestraCamara key={m.titulo} muestra={m} hormiga={rama} />
        ))}
      </div>

      <h2 style={h2}>Mobiliario (completo y a medio amueblar)</h2>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, background: MUNDO.camaraIluminada, padding: 10, borderRadius: 8 }}>
        {TIPOS_MUEBLE.map((t) => (
          <figure key={t} style={{ margin: 0, textAlign: 'center', fontSize: 12 }}>
            <div style={{ display: 'flex', gap: 4, alignItems: 'flex-end', minHeight: 48 }}>
              <LienzoPixeles pixeles={pixelesMueble(t, ACENTO[rama].base)} escala={3} />
              <LienzoPixeles pixeles={pixelesMueble(t, ACENTO[rama].base, true)} escala={3} />
            </div>
            <figcaption>{t}</figcaption>
          </figure>
        ))}
      </div>

      <h2 style={h2}>Poses animadas (24×24 × 3)</h2>
      <p style={{ margin: '0 0 8px' }}>
        Fondo:{' '}
        {FONDOS.map((f, i) => (
          <button key={f.nombre} onClick={() => setFondo(i)} style={{ minHeight: 36, marginRight: 6, fontWeight: i === fondo ? 700 : 400 }}>
            {f.nombre}
          </button>
        ))}
      </p>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ borderCollapse: 'collapse', background: FONDOS[fondo].color }}>
          <thead>
            <tr>
              <th />
              {POSES.map((p) => (
                <th key={p} style={{ fontSize: 12, padding: 4, color: fondo === 0 || fondo === 3 ? '#231F20' : '#fff' }}>
                  {p}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {HORMIGAS.map((h) => (
              <tr key={h}>
                <th style={{ fontSize: 12, padding: 4, color: fondo === 0 || fondo === 3 ? '#231F20' : '#fff' }}>{h}</th>
                {POSES.map((p) => (
                  <td key={p} style={{ padding: 2 }}>
                    <Animada clave={h} pose={p} escala={escala} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
