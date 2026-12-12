/**
 * Dibujos de Google (lo visual primero, punto 22 del dueño): "Así se verá tu ficha en Google", "Así te encuentran hoy
 * en Google" y "Tus datos en cada lugar". Solo con datos confirmados o leídos de SU ficha (estrellas y reseñas reales);
 * lo que falta se marca como falta, nunca se rellena.
 * Letra grande y pocas palabras: en el celular las imágenes se ven a un tercio de su tamaño (A4, 02:16): texto de 30 px
 * o más y títulos de 56 px o más sobre 1080 de ancho.
 */
import type { ArchivoRef } from '../../../shared/contrato';
import type { ContextoConstruccion } from '../../tipos';
import { paletaSegura } from '../redes/comun';
import { dibujarPng, nodo, type NodoSatori } from '../redes/imagenes';

export interface DatosTarjetaFicha {
  nombre: string;
  categoria: string;
  /** "Centro, Puebla" o la ciudad. */
  donde: string | null;
  /** Leídas de SU ficha (null si no se leyó). */
  estrellas: number | null;
  resenas: number | null;
  telefono: boolean;
  sitioWeb: boolean;
  horario: string | null;
  descripcion: string;
  /** Lo que todavía falta, en corto: "Horario", "Teléfono". */
  falta: string[];
  /** true = ya tiene ficha (se actualiza) · false = se va a crear. */
  existe: boolean;
}

function estrella(llena: number, color: string, lado: number): NodoSatori {
  // 0 = vacía, 0.5 = media, 1 = llena. Dibujada (la letra no trae "★").
  const d = 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.4 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z';
  const id = `m${Math.round(llena * 10)}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><defs><linearGradient id="${id}"><stop offset="${llena}" stop-color="${color}"/><stop offset="${llena}" stop-color="#DADCE0"/></linearGradient></defs><path d="${d}" fill="url(#${id})"/></svg>`;
  return { type: 'img', props: { src: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`, width: lado, height: lado, style: { width: `${lado}px`, height: `${lado}px` } } };
}

function pastilla(texto: string, o: { fondo: string; color: string; borde?: string; letra?: number }): NodoSatori {
  const letra = o.letra ?? 32;
  return nodo('div', { display: 'flex', padding: `${Math.round(letra * 0.38)}px ${Math.round(letra * 0.8)}px`, borderRadius: '999px', backgroundColor: o.fondo, color: o.color, fontSize: `${letra}px`, fontWeight: 700, border: o.borde ?? 'none' }, texto);
}

/** Recorte para el dibujo (es una vista previa: se nota que sigue). */
function corto(t: string, max: number): string {
  const s = t.replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const c = s.slice(0, max);
  const e = c.lastIndexOf(' ');
  return `${(e > max * 0.6 ? c.slice(0, e) : c).replace(/[\s,;:.]+$/, '')}…`;
}

const LUPA = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><circle cx="10" cy="10" r="6.5" fill="none" stroke="#9AA0A6" stroke-width="2.6"/><path d="M15 15l6 6" stroke="#9AA0A6" stroke-width="2.6" stroke-linecap="round"/></svg>').toString('base64')}`;

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/**
 * "Así te encuentran hoy en Google": cada búsqueda que se hizo de verdad hoy (máx. 3) con el lugar en que sale, y
 * quién sale primero si no aparece. Solo con lo buscado (nada si no se buscó). null si no hay o no se pudo dibujar.
 */
export async function dibujarBusquedas(
  ctx: ContextoConstruccion,
  busquedas: { consulta: string; lugar: number | null; vistos: number; buscadoEn: string; otros?: { posicion: number; titulo: string; url?: string }[] }[],
): Promise<ArchivoRef | null> {
  // "Sale primero": un negocio, no un directorio ni una lista de "los 10 mejores".
  const DIRECTORIO = /tripadvisor|yelp|foursquare|seccionamarilla|paginasamarillas|wikipedia|mercadolibre|amazon\.|youtube\.|facebook\.com\/groups|cylex|infoisinfo|guiadeempresas|doctoralia|top\s?\d+|^las?\s+\d+|^los\s+\d+|mejores/i;
  const lista = busquedas.slice(0, 3).map((b) => ({ ...b, otros: (b.otros ?? []).filter((o) => !DIRECTORIO.test(`${o.url ?? ''} ${o.titulo}`)) }));
  if (!lista.length) return null;
  try {
    const ancho = 1080;
    const conOtros = (b: (typeof lista)[number]) => b.lugar == null && (b.otros?.length ?? 0) > 0;
    const alto = 260 + lista.reduce((s, b) => s + 250 + (conOtros(b) ? 56 : 0), 0);
    const fecha = new Date(lista[0].buscadoEn);
    const cuando = Number.isNaN(fecha.getTime()) ? '' : `${fecha.getDate()} ${MESES[fecha.getMonth()]} · `;
    const bloque = (b: (typeof lista)[number]) =>
      nodo(
        'div',
        { display: 'flex', flexDirection: 'column', marginBottom: '44px' },
        nodo(
          'div',
          { display: 'flex', alignItems: 'center', gap: '22px', padding: '26px 34px', borderRadius: '999px', backgroundColor: '#FFFFFF', border: '3px solid #DFE1E5' },
          { type: 'img', props: { src: LUPA, width: 44, height: 44, style: { width: '44px', height: '44px' } } },
          nodo('div', { display: 'flex', fontSize: '42px', color: '#202124' }, corto(b.consulta, 34)),
        ),
        nodo(
          'div',
          { display: 'flex', alignItems: 'center', marginTop: '18px', marginLeft: '18px' },
          b.lugar != null
            ? pastilla(`Sales en el lugar ${b.lugar}`, { fondo: '#E6F4EA', color: '#137333', letra: 36 })
            : pastilla(`No sales en los primeros ${b.vistos}`, { fondo: '#FDECEA', color: '#B3261E', letra: 36 }),
        ),
        conOtros(b)
          ? nodo('div', { display: 'flex', fontSize: '32px', color: '#5F6368', marginTop: '16px', marginLeft: '22px' }, `Sale primero: ${corto((b.otros ?? [])[0].titulo.split(/\s[|·–-]\s/)[0], 32)}`)
          : null,
      );
    const arbol = nodo(
      'div',
      { width: `${ancho}px`, height: `${alto}px`, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', padding: '56px 56px', backgroundColor: '#F8F9FA', fontFamily: 'Inter' },
      nodo('div', { display: 'flex', fontSize: '58px', fontWeight: 700, color: '#202124' }, 'Así te encuentran hoy'),
      nodo('div', { display: 'flex', fontSize: '32px', color: '#5F6368', marginTop: '8px', marginBottom: '44px' }, `${cuando}búsqueda real en Google`),
      ...lista.map(bloque),
    );
    const bytes = await dibujarPng(arbol, ancho, alto, ['Inter']);
    return await ctx.archivos.guardar({ nombre: 'asi-te-encuentran.png', mime: 'image/png', bytes, origen: 'generado' });
  } catch (e) {
    ctx.bitacora('busquedas_objetivo: no se pudo dibujar', e instanceof Error ? e.message : String(e));
    return null;
  }
}

export type EstadoCelda = 'bien' | 'falta' | 'distinto' | null;

/**
 * "Tus datos en cada lugar": una fila por lugar (Google Maps, tu página, Instagram…) y una columna por dato, con "Bien",
 * "Falta" o "Distinto" (solo lo que se leyó; lo que no se vio queda en "—"). null si no hay o no se pudo dibujar.
 */
export async function dibujarMatrizDatos(ctx: ContextoConstruccion, columnas: string[], filas: { lugar: string; celdas: EstadoCelda[] }[]): Promise<ArchivoRef | null> {
  if (!filas.length || !columnas.length) return null;
  try {
    const ancho = 1080;
    const alto = 300 + filas.length * 116;
    const anchoLugar = 200;
    const anchoCelda = Math.floor((ancho - 96 - anchoLugar) / columnas.length);
    // "Sí" · "No" · "Otro" en pastillas de color: caben en la columna con letra grande (la letra no trae ✓ ni ≠).
    const SIGNO: Record<Exclude<EstadoCelda, null>, { signo: string; fondo: string; color: string }> = {
      bien: { signo: 'Sí', fondo: '#E6F4EA', color: '#137333' },
      falta: { signo: 'No', fondo: '#FDECEA', color: '#B3261E' },
      distinto: { signo: 'Otro', fondo: '#FEF7E0', color: '#B06000' },
    };
    const celda = (e: EstadoCelda) =>
      nodo(
        'div',
        { display: 'flex', width: `${anchoCelda}px`, justifyContent: 'center' },
        e
          ? nodo('div', { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '104px', height: '64px', borderRadius: '999px', backgroundColor: SIGNO[e].fondo, color: SIGNO[e].color, fontSize: '32px', fontWeight: 700 }, SIGNO[e].signo)
          : nodo('div', { display: 'flex', fontSize: '34px', color: '#BDC1C6' }, '—'),
      );
    const leyenda = (e: Exclude<EstadoCelda, null>, texto: string) =>
      nodo(
        'div',
        { display: 'flex', alignItems: 'center', gap: '10px' },
        nodo('div', { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '78px', height: '44px', borderRadius: '999px', backgroundColor: SIGNO[e].fondo, color: SIGNO[e].color, fontSize: '26px', fontWeight: 700 }, SIGNO[e].signo),
        nodo('div', { display: 'flex', fontSize: '28px', color: '#5F5A63' }, texto),
      );
    const arbol = nodo(
      'div',
      { width: `${ancho}px`, height: `${alto}px`, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', padding: '52px 48px', backgroundColor: '#FFFDF9', fontFamily: 'Plus Jakarta Sans' },
      nodo('div', { display: 'flex', fontSize: '58px', fontWeight: 700, color: '#231F20' }, 'Tus datos en cada lugar'),
      nodo('div', { display: 'flex', gap: '30px', marginTop: '16px' }, leyenda('bien', 'Está'), leyenda('falta', 'Falta'), leyenda('distinto', 'Dice otra cosa')),
      nodo(
        'div',
        { display: 'flex', alignItems: 'center', marginTop: '28px', paddingBottom: '14px', borderBottom: '3px solid #ECE7E1' },
        nodo('div', { display: 'flex', width: `${anchoLugar}px` }, ''),
        ...columnas.map((c) => nodo('div', { display: 'flex', width: `${anchoCelda}px`, justifyContent: 'center', fontSize: '26px', fontWeight: 700, color: '#6B6B73' }, c)),
      ),
      ...filas.map((f) =>
        nodo(
          'div',
          { display: 'flex', alignItems: 'center', height: '116px', borderBottom: '2px solid #F1ECE6' },
          nodo('div', { display: 'flex', width: `${anchoLugar}px`, fontSize: '32px', fontWeight: 700, color: '#231F20' }, corto(f.lugar.replace(/^Google Maps$/, 'Google'), 11)),
          ...f.celdas.map(celda),
        ),
      ),
    );
    const bytes = await dibujarPng(arbol, ancho, alto);
    return await ctx.archivos.guardar({ nombre: 'tus-datos-en-cada-lugar.png', mime: 'image/png', bytes, origen: 'generado' });
  } catch (e) {
    ctx.bitacora('tabla_correcciones: no se pudo dibujar la matriz', e instanceof Error ? e.message : String(e));
    return null;
  }
}

/** "Así se verá tu ficha en Google": tarjeta tipo Google Maps con lo que sí es suyo. null si no se pudo dibujar. */
export async function dibujarFicha(ctx: ContextoConstruccion, d: DatosTarjetaFicha): Promise<ArchivoRef | null> {
  try {
    const col = paletaSegura(ctx.kit);
    const ancho = 1080;
    const descripcion = corto(d.descripcion, 110);
    const alto = 560 + Math.ceil(descripcion.length / 46) * 46 + (d.horario ? 60 : 0) + (d.falta.length ? 110 : 0);
    const botones = [
      pastilla('Cómo llegar', { fondo: '#1A73E8', color: '#FFFFFF', letra: 30 }),
      d.telefono ? pastilla('Llamar', { fondo: '#FFFFFF', color: '#1A73E8', borde: '3px solid #DADCE0', letra: 30 }) : null,
      d.sitioWeb ? pastilla('Sitio web', { fondo: '#FFFFFF', color: '#1A73E8', borde: '3px solid #DADCE0', letra: 30 }) : null,
    ].filter((x): x is NodoSatori => !!x);
    const calificacion =
      d.estrellas != null
        ? nodo(
            'div',
            { display: 'flex', alignItems: 'center', gap: '6px', marginTop: '14px' },
            nodo('div', { display: 'flex', fontSize: '38px', color: '#3C4043', marginRight: '8px' }, d.estrellas.toFixed(1)),
            ...[0, 1, 2, 3, 4].map((i) => estrella(Math.max(0, Math.min(1, d.estrellas! - i)), '#FBBC04', 42)),
            nodo('div', { display: 'flex', fontSize: '34px', color: '#70757A', marginLeft: '10px' }, d.resenas != null ? `(${d.resenas.toLocaleString('es-MX')})` : ''),
          )
        : nodo('div', { display: 'flex', fontSize: '32px', color: '#70757A', marginTop: '14px' }, d.existe && d.resenas === 0 ? 'Todavía sin reseñas' : 'Aquí van tus estrellas y reseñas');
    const arbol = nodo(
      'div',
      { width: `${ancho}px`, height: `${alto}px`, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', padding: '48px', backgroundColor: '#F1F3F4', fontFamily: 'Inter' },
      nodo(
        'div',
        { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' },
        nodo('div', { display: 'flex', fontSize: '34px', fontWeight: 700, color: '#5F6368' }, 'Google Maps'),
        pastilla(d.existe ? 'Así se verá completa' : 'Así se verá tu ficha', { fondo: '#E6F4EA', color: '#137333', letra: 30 }),
      ),
      nodo(
        'div',
        { display: 'flex', flexDirection: 'column', backgroundColor: '#FFFFFF', borderRadius: '32px', padding: '40px 44px', border: `4px solid ${col.primario}` },
        nodo('div', { display: 'flex', fontSize: '58px', fontWeight: 700, color: '#202124', lineHeight: 1.15 }, corto(d.nombre, 28)),
        calificacion,
        nodo('div', { display: 'flex', fontSize: '34px', color: '#70757A', marginTop: '14px' }, corto([d.categoria, d.donde].filter(Boolean).join(' · '), 44)),
        nodo('div', { display: 'flex', gap: '16px', marginTop: '30px', flexWrap: 'wrap' }, ...botones),
        d.horario ? nodo('div', { display: 'flex', fontSize: '32px', color: '#188038', marginTop: '28px' }, corto(d.horario, 44)) : null,
        nodo('div', { display: 'flex', fontSize: '32px', color: '#4D5156', lineHeight: 1.4, marginTop: '24px' }, descripcion),
      ),
      d.falta.length
        ? nodo(
            'div',
            { display: 'flex', alignItems: 'center', gap: '14px', marginTop: '32px', flexWrap: 'wrap' },
            nodo('div', { display: 'flex', fontSize: '34px', fontWeight: 700, color: '#3C4043' }, 'Falta:'),
            ...d.falta.slice(0, 3).map((f) => pastilla(f, { fondo: '#FDECEA', color: '#B3261E', letra: 32 })),
          )
        : null,
    );
    const bytes = await dibujarPng(arbol, ancho, alto, ['Inter']);
    return await ctx.archivos.guardar({ nombre: 'asi-se-vera-tu-ficha.png', mime: 'image/png', bytes, origen: 'generado' });
  } catch (e) {
    ctx.bitacora('ficha_google: no se pudo dibujar la tarjeta', e instanceof Error ? e.message : String(e));
    return null;
  }
}
