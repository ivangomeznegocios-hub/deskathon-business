/**
 * Paquete de arte ilustrado por giro (carril E).
 *
 * - `recursos/arte/<giro>/0N.jpg`: ilustraciones de ambientación (sin texto, sin marcas, sin personas)
 *   con la paleta típica del giro. `arteDe(giro, variante)` las sirve tal cual.
 * - Cuando esas mismas imágenes llegan a `componer` como `foto`, el motor las RECONOCE y las vuelve a
 *   dibujar con los colores de la marca del negocio y al tamaño exacto de la caja: así el arte nunca
 *   parece una foto vacía ni se recorta mal, y cada negocio se ve con sus colores.
 * - Nunca finge ser foto del producto real del negocio: es ilustración de ambientación.
 */
import { hayRecurso, leerRecurso, listarRecursos } from '../nucleo/recursos';
import { aclarar, contraste, esClaro, luminancia, mezclarHex, oscurecer } from './color';
import { CLAVES_GIRO, GIROS, giroDe, type Giro } from './giros';
import { iconoSvg, type NombreIcono } from './iconos';

export const GIROS_ARTE: readonly string[] = CLAVES_GIRO;
export type GiroArte = string;
export const VARIANTES_ARTE = 4;

/** Empata cualquier descripción de giro con una carpeta de `recursos/arte/` (cae a `general`). */
export function resolverGiroArte(giro: string | null | undefined): GiroArte {
  const g = giroDe(giro);
  return listarRecursos(`arte/${g.clave}`).length > 0 ? g.clave : 'general';
}

export interface PaletaArte {
  fondo: string;
  primario: string;
  secundario: string;
  acento: string;
}

export function paletaArteDeGiro(g: Giro): PaletaArte {
  return { fondo: g.paleta.fondo.hex, primario: g.paleta.primario.hex, secundario: g.paleta.secundario.hex, acento: g.paleta.acento.hex };
}

/* ═══════════════════════════ Piezas de composición ═══════════════════════════ */

const f = (n: number) => Number(n.toFixed(1));

function icono(nombre: NombreIcono, x: number, y: number, lado: number, colores: { a: string; b: string; mono?: string }, extra = ''): string {
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${(lado / 120).toFixed(4)})${extra}">${iconoSvg(nombre, colores)}</g>`;
}

function destello(cx: number, cy: number, r: number, color: string, opacidad = 1): string {
  const k = r * 0.16;
  return `<path d="M${f(cx)} ${f(cy - r)} C${f(cx + k)} ${f(cy - k)} ${f(cx + k)} ${f(cy - k)} ${f(cx + r)} ${f(cy)} C${f(cx + k)} ${f(cy + k)} ${f(cx + k)} ${f(cy + k)} ${f(cx)} ${f(cy + r)} C${f(cx - k)} ${f(cy + k)} ${f(cx - k)} ${f(cy + k)} ${f(cx - r)} ${f(cy)} C${f(cx - k)} ${f(cy - k)} ${f(cx - k)} ${f(cy - k)} ${f(cx)} ${f(cy - r)} Z" fill="${color}" opacity="${opacidad}"/>`;
}

function puntos(x: number, y: number, cols: number, filas: number, gap: number, r: number, color: string, opacidad: number): string {
  let s = '';
  for (let i = 0; i < cols; i++) for (let j = 0; j < filas; j++) s += `<circle cx="${f(x + i * gap)}" cy="${f(y + j * gap)}" r="${f(r)}"/>`;
  return `<g fill="${color}" opacity="${opacidad}">${s}</g>`;
}

/** Figura geométrica de relleno para cuando no hay ícono de giro (arte abstracto de marca). */
function figura(i: number, x: number, y: number, lado: number, color: string): string {
  const cx = x + lado / 2;
  const cy = y + lado / 2;
  switch (i % 4) {
    case 0:
      return `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(lado * 0.42)}" fill="${color}"/>`;
    case 1:
      return `<path d="M${f(x + lado * 0.1)} ${f(y + lado * 0.85)} A${f(lado * 0.4)} ${f(lado * 0.4)} 0 0 1 ${f(x + lado * 0.9)} ${f(y + lado * 0.85)} Z" fill="${color}"/>`;
    case 2:
      return `<rect x="${f(x + lado * 0.14)}" y="${f(y + lado * 0.14)}" width="${f(lado * 0.72)}" height="${f(lado * 0.72)}" rx="${f(lado * 0.18)}" fill="${color}"/>`;
    default:
      return destello(cx, cy, lado * 0.44, color);
  }
}

function tono(fondo: string, color: string, peso: number): string {
  return mezclarHex(fondo, color, peso);
}

/** Color de ícono que se distingue sobre `base` (oscurece o aclara el principal si hace falta). */
function tintaVisible(color: string, base: string, minimo = 2.2): string {
  if (contraste(color, base) >= minimo) return color;
  for (let k = 1; k <= 8; k++) {
    const cand = esClaro(base) ? oscurecer(color, k * 0.1) : aclarar(color, k * 0.1);
    if (contraste(cand, base) >= minimo) return cand;
  }
  return esClaro(base) ? '#1A1618' : '#FFFFFF';
}

function baseOscura(p: PaletaArte): string {
  return luminancia(p.secundario) < 0.08 ? p.secundario : oscurecer(p.primario, 0.5);
}

/* ═══════════════════════════ Las 4 composiciones ═══════════════════════════ */

function protagonista(iconos: NombreIcono[], p: PaletaArte, W: number, H: number): string {
  const m = Math.min(W, H);
  const fondo = tono(p.fondo, p.primario, 0.1);
  const circulo = tono(p.fondo, p.primario, 0.24);
  const cx = W * 0.5;
  const cy = H * 0.53;
  const r = m * 0.4;
  const tinta = tintaVisible(p.primario, circulo, 2.6);
  const lado = m * 0.5;
  const principal = iconos[0]
    ? icono(iconos[0], cx - lado / 2, cy - lado / 2, lado, { a: tinta, b: tintaVisible(p.acento, circulo, 1.6) })
    : `${figura(0, cx - lado * 0.4, cy - lado * 0.4, lado * 0.8, tinta)}${destello(cx, cy, lado * 0.25, p.acento)}`;
  return `
    <rect width="${W}" height="${H}" fill="${fondo}"/>
    <circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 1.16)}" fill="none" stroke="${p.primario}" stroke-width="${f(m * 0.006)}" opacity="0.28"/>
    <circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${circulo}"/>
    ${principal}
    ${destello(W * 0.2, H * 0.22, m * 0.045, p.acento)}
    ${destello(W * 0.84, H * 0.3, m * 0.03, p.acento, 0.9)}
    ${destello(W * 0.78, H * 0.84, m * 0.024, p.primario, 0.7)}
    ${puntos(W * 0.07, H * 0.72, 4, 4, m * 0.032, m * 0.006, p.primario, 0.35)}
    ${puntos(W * 0.8, H * 0.08, 4, 3, m * 0.032, m * 0.006, p.primario, 0.35)}`;
}

function patron(iconos: NombreIcono[], p: PaletaArte, W: number, H: number): string {
  const m = Math.min(W, H);
  const base = baseOscura(p);
  const celda = m * 0.21;
  const lado = celda * 0.58;
  const filas = Math.ceil(H / celda) + 1;
  const cols = Math.ceil(W / celda) + 1;
  let s = '';
  let n = 0;
  for (let j = 0; j < filas; j++) {
    for (let i = 0; i < cols; i++) {
      const x = i * celda + (j % 2 ? celda / 2 : 0) - celda * 0.3;
      const y = j * celda - celda * 0.3;
      const giro = (n % 2 ? 10 : -10) + (j % 3) * 3;
      const acento = (i + j * 2) % 5 === 0;
      const color = acento ? p.acento : '#FFFFFF';
      const op = acento ? 0.55 : 0.13;
      const cx = x + celda / 2;
      const cy = y + celda / 2;
      if (iconos.length > 0) {
        const nombre = iconos[n % iconos.length];
        s += `<g opacity="${op}" transform="rotate(${giro} ${f(cx)} ${f(cy)})">${icono(nombre, cx - lado / 2, cy - lado / 2, lado, { a: color, b: color, mono: color })}</g>`;
      } else {
        s += `<g opacity="${op}" transform="rotate(${giro} ${f(cx)} ${f(cy)})">${figura(n, cx - lado / 2, cy - lado / 2, lado, color)}</g>`;
      }
      n++;
    }
  }
  return `
    <defs><radialGradient id="luz" cx="50%" cy="45%" r="65%"><stop offset="0" stop-color="${p.primario}" stop-opacity="0.55"/><stop offset="1" stop-color="${p.primario}" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="${base}"/>
    <rect width="${W}" height="${H}" fill="url(#luz)"/>
    ${s}`;
}

function bodegon(iconos: NombreIcono[], p: PaletaArte, W: number, H: number): string {
  const m = Math.min(W, H);
  const piso = H * 0.72;
  const ancho = m * 0.66;
  const arcoX = W * 0.5 - ancho / 2;
  const arcoArriba = Math.max(H * 0.1, piso - m * 0.78);
  const arco = tono(p.fondo, p.primario, 0.2);
  const tinta = tintaVisible(p.primario, arco, 2.6);
  const acento = tintaVisible(p.acento, p.fondo, 1.5);
  const lado1 = m * 0.42;
  const lado2 = m * 0.25;
  const lado3 = m * 0.15;
  const pieza = (i: number, x: number, y: number, lado: number, a: string, b: string) =>
    iconos[i] ? icono(iconos[i], x, y, lado, { a, b }) : figura(i, x, y, lado, a);
  return `
    <rect width="${W}" height="${H}" fill="${p.fondo}"/>
    <path d="M${f(arcoX)} ${f(piso)} L${f(arcoX)} ${f(arcoArriba + ancho / 2)} A${f(ancho / 2)} ${f(ancho / 2)} 0 0 1 ${f(arcoX + ancho)} ${f(arcoArriba + ancho / 2)} L${f(arcoX + ancho)} ${f(piso)} Z" fill="${arco}"/>
    <rect x="0" y="${f(piso)}" width="${W}" height="${f(H - piso)}" fill="${tono(p.fondo, p.acento, 0.2)}"/>
    <rect x="0" y="${f(piso)}" width="${W}" height="${f(m * 0.008)}" fill="${tono(p.fondo, p.acento, 0.5)}"/>
    <circle cx="${f(W * 0.5 + ancho * 0.42)}" cy="${f(arcoArriba + ancho * 0.18)}" r="${f(m * 0.07)}" fill="${tono(p.fondo, p.acento, 0.55)}"/>
    ${pieza(0, W * 0.5 - lado1 * 0.78, piso - lado1 * 0.97, lado1, tinta, acento)}
    ${pieza(1, W * 0.5 + lado1 * 0.18, piso - lado2 * 0.97, lado2, tintaVisible(p.secundario, p.fondo, 3), acento)}
    ${pieza(2, arcoX - lado3 * 0.15, arcoArriba + ancho * 0.12, lado3, acento, tinta)}
    ${destello(W * 0.16, H * 0.2, m * 0.035, p.acento)}
    ${destello(W * 0.86, H * 0.58, m * 0.025, p.primario, 0.6)}
    ${puntos(W * 0.74, H * 0.82, 5, 3, m * 0.03, m * 0.0055, p.secundario, 0.3)}`;
}

function acercamiento(iconos: NombreIcono[], p: PaletaArte, W: number, H: number): string {
  const m = Math.min(W, H);
  const M = Math.max(W, H);
  const base = mezclarHex(p.primario, '#0E0A0C', 0.42);
  const lado = M * 0.88;
  const tinta = mezclarHex(base, '#FFFFFF', 0.16);
  const nombre = iconos[1] ?? iconos[0];
  const grande = nombre
    ? icono(nombre, W * 0.4, H * 0.5 - lado / 2, lado, { a: tinta, b: mezclarHex(base, p.acento, 0.7) })
    : `<circle cx="${f(W * 0.82)}" cy="${f(H * 0.5)}" r="${f(lado * 0.42)}" fill="${tinta}"/>`;
  return `
    <rect width="${W}" height="${H}" fill="${base}"/>
    ${grande}
    <circle cx="${f(W * 0.22)}" cy="${f(H * 0.26)}" r="${f(m * 0.2)}" fill="none" stroke="${p.acento}" stroke-width="${f(m * 0.008)}" opacity="0.55"/>
    <circle cx="${f(W * 0.22)}" cy="${f(H * 0.26)}" r="${f(m * 0.13)}" fill="${p.acento}" opacity="0.16"/>
    ${destello(W * 0.12, H * 0.62, m * 0.04, p.acento, 0.9)}
    ${puntos(W * 0.08, H * 0.8, 6, 3, m * 0.032, m * 0.006, '#FFFFFF', 0.25)}`;
}

const COMPOSICIONES = [protagonista, patron, bodegon, acercamiento];

/**
 * Ilustración completa como SVG. `giroClave` vacío o desconocido = arte abstracto de marca (sin íconos).
 */
export function arteSvg(giroClave: string | null, indice: number, paleta: PaletaArte, W: number, H: number): string {
  const g = giroClave && giroClave !== 'general' ? GIROS.find((x) => x.clave === giroClave) : null;
  const iconos: NombreIcono[] = g ? [...g.iconos] : [];
  let n = ((Math.trunc(indice) % COMPOSICIONES.length) + COMPOSICIONES.length) % COMPOSICIONES.length;
  // El bodegón necesita una caja más o menos cuadrada; en cajas muy altas va la protagonista.
  if (n === 2 && H > W * 1.35) n = 0;
  const rot = n % iconos.length || 0;
  const ordenados = iconos.length ? [...iconos.slice(rot), ...iconos.slice(0, rot)] : iconos;
  const cuerpo = COMPOSICIONES[n](ordenados, paleta, W, H);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${cuerpo}</svg>`;
}

/* ═══════════════════════════ Paquete en disco y reconocimiento ═══════════════════════════ */

interface ArteConocido {
  giro: string;
  indice: number;
}

const registro = new Map<string, ArteConocido>();
let indexado = false;

function huella(bytes: Uint8Array): string {
  const n = bytes.byteLength;
  let s = `${n}:`;
  for (let i = 1; i <= 24; i++) s += bytes[Math.floor((n * i) / 25)].toString(16);
  return s;
}

function indexarPaquete(): void {
  if (indexado) return;
  indexado = true;
  for (const clave of GIROS_ARTE) {
    for (const archivo of listarRecursos(`arte/${clave}`).filter((a) => /\.(jpe?g|png)$/i.test(a))) {
      const indice = Math.max(0, parseInt(archivo, 10) - 1 || 0);
      try {
        registro.set(huella(leerRecurso(`arte/${clave}/${archivo}`)), { giro: clave, indice });
      } catch {
        /* archivo ilegible: se ignora */
      }
    }
  }
}

/** ¿Estos bytes son una ilustración del paquete? (para redibujarla con los colores de la marca). */
export function reconocerArte(bytes: Uint8Array | null | undefined): ArteConocido | null {
  if (!bytes || bytes.byteLength < 1000) return null;
  const h = huella(bytes);
  const directo = registro.get(h);
  if (directo) return directo;
  indexarPaquete();
  return registro.get(h) ?? null;
}

export async function obtenerArteDe(giro: string, variante = 0): Promise<{ bytes: Uint8Array; mime: string } | null> {
  const elegida = resolverGiroArte(giro);
  const candidatas = elegida === 'general' ? ['general'] : [elegida, 'general'];
  for (const carpeta of candidatas) {
    const archivos = listarRecursos(`arte/${carpeta}`).filter((a) => /\.(jpe?g|png)$/i.test(a));
    if (archivos.length === 0) continue;
    const i = ((Math.trunc(variante) % archivos.length) + archivos.length) % archivos.length;
    const ruta = `arte/${carpeta}/${archivos[i]}`;
    if (!hayRecurso(ruta)) continue;
    const bytes = leerRecurso(ruta);
    registro.set(huella(bytes), { giro: carpeta, indice: Math.max(0, parseInt(archivos[i], 10) - 1 || i) });
    return { bytes, mime: /\.png$/i.test(archivos[i]) ? 'image/png' : 'image/jpeg' };
  }
  return null;
}
