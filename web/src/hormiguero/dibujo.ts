/**
 * PINTOR DEL MUNDO · dibuja en un <canvas> donde 1 unidad = 1 pixel de arte.
 * El lienzo se amplía con `image-rendering: pixelated`, así todo queda nítido y ligero.
 */
import type { Camara, ClaveHormiga } from '../../../shared/contrato';
import { elementoDe } from '../../../shared/catalogo';
import type { CamaraUbicada, Mapa, RamaUbicada } from './escenario';
import { estratoEn } from './escenario';
import { iconoDeCamara, pixelesIcono, type ClaveIcono } from './iconos';
import { pixelesMueble } from './muebles';
import { ACENTO, MUNDO, SEMAFORO } from './paleta';
import { aLienzo, girar, mezclar, rgbaDe, ruido, voltear, type LienzoChico } from './pixeles';
import { componer, type NombrePose } from './sprites';

export type Ctx = CanvasRenderingContext2D;

export function rect(ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  if (w <= 0 || h <= 0) return;
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Domo pixelado: esquinas de arriba redondas, piso plano. */
export function domo(ctx: Ctx, x: number, y: number, w: number, h: number, radio: number, color: string): void {
  ctx.fillStyle = color;
  const r = Math.min(radio, Math.floor(w / 2), h);
  for (let i = 0; i < h; i++) {
    let recorte = 0;
    if (i < r) recorte = r - Math.round(Math.sqrt(r * r - (r - i - 0.5) * (r - i - 0.5)));
    ctx.fillRect(Math.round(x + recorte), Math.round(y + i), Math.round(w - 2 * recorte), 1);
  }
}

/** Contorno de domo (1 pixel), opcionalmente punteado. */
function contornoDomo(ctx: Ctx, x: number, y: number, w: number, h: number, radio: number, color: string, punteado = false): void {
  ctx.fillStyle = color;
  const r = Math.min(radio, Math.floor(w / 2), h);
  const puntos: [number, number][] = [];
  for (let i = 0; i < h; i++) {
    let recorte = 0;
    if (i < r) recorte = r - Math.round(Math.sqrt(r * r - (r - i - 0.5) * (r - i - 0.5)));
    const siguiente = i + 1 < r ? r - Math.round(Math.sqrt(r * r - (r - i - 1.5) * (r - i - 1.5))) : 0;
    if (i === 0) for (let k = recorte; k < w - recorte; k++) puntos.push([x + k, y]);
    // Laterales (incluye el escalón de la curva).
    for (let k = siguiente; k <= recorte; k++) {
      puntos.push([x + k, y + i]);
      puntos.push([x + w - 1 - k, y + i]);
    }
  }
  puntos.forEach(([px, py], n) => {
    if (punteado && n % 2 === 1) return;
    ctx.fillRect(Math.round(px), Math.round(py), 1, 1);
  });
}

/* ═══════════════════════════ Cachés de sprites ═══════════════════════════ */

const cacheSprites = new Map<string, LienzoChico>();

/** Cuadro de hormiguita listo para pintar. `giro`: 1 = bajando por el túnel, -1 = subiendo. */
export function spriteHormiga(clave: ClaveHormiga, pose: NombrePose, cuadro: number, dir: 1 | -1, giro: 0 | 1 | -1 = 0): LienzoChico {
  const llave = `${clave}|${pose}|${cuadro}|${dir}|${giro}`;
  let c = cacheSprites.get(llave);
  if (!c) {
    let px = componer(clave, pose, cuadro);
    if (giro !== 0) px = girar(px, giro === 1);
    else if (dir === -1) px = voltear(px);
    c = aLienzo(px);
    cacheSprites.set(llave, c);
  }
  return c;
}

export function spriteIcono(clave: ClaveIcono, acento?: string): LienzoChico {
  const llave = `icono|${clave}|${acento ?? ''}`;
  let c = cacheSprites.get(llave);
  if (!c) {
    c = aLienzo(pixelesIcono(clave, acento));
    cacheSprites.set(llave, c);
  }
  return c;
}

function spriteMueble(tipo: string, mitad: boolean, acento: string): LienzoChico {
  const llave = `mueble|${tipo}|${mitad}|${acento}`;
  let c = cacheSprites.get(llave);
  if (!c) {
    c = aLienzo(pixelesMueble(tipo, acento, mitad));
    cacheSprites.set(llave, c);
  }
  return c;
}

/* ═══════════════════════════ Fondo fijo ═══════════════════════════ */

function nube(ctx: Ctx, x: number, y: number, ancho: number): void {
  const a = Math.max(14, ancho);
  rect(ctx, x + 3, y + 4, a - 6, 4, MUNDO.nube);
  rect(ctx, x + 1, y + 5, a - 2, 3, MUNDO.nube);
  rect(ctx, x + 5, y + 1, Math.round(a * 0.35), 4, MUNDO.nube);
  rect(ctx, x + Math.round(a * 0.45), y, Math.round(a * 0.3), 5, MUNDO.nube);
  rect(ctx, x + 2, y + 8, a - 4, 1, MUNDO.nubeSombra);
}

/** Cielo, sol y nubes lentas (van detrás de todo lo demás). */
export function pintarCielo(ctx: Ctx, mapa: Mapa, t: number): void {
  rect(ctx, 0, 0, mapa.ancho, mapa.cielo, MUNDO.cielo);
  sol(ctx, mapa.ancho - 22, Math.max(5, Math.round(mapa.cielo * 0.12)));
  pintarNubes(ctx, mapa, t);
}

export function pintarNubes(ctx: Ctx, mapa: Mapa, t: number): void {
  mapa.superficie.nubes.forEach((n, i) => {
    const vel = i === 0 ? 1.6 : 1.1; // pixeles por segundo: lento
    const recorrido = mapa.ancho + n.ancho + 20;
    const base = i === 0 ? mapa.ancho * 0.12 : mapa.ancho * 0.62;
    const x = ((base + (t / 1000) * vel) % recorrido) - n.ancho - 10;
    nube(ctx, Math.round(x), n.y, n.ancho);
  });
}

function sol(ctx: Ctx, x: number, y: number): void {
  rect(ctx, x + 2, y, 6, 10, MUNDO.sol);
  rect(ctx, x, y + 2, 10, 6, MUNDO.sol);
  rect(ctx, x + 1, y + 1, 8, 8, MUNDO.sol);
  rect(ctx, x + 3, y + 2, 2, 2, MUNDO.solBrillo);
  // Rayitos.
  rect(ctx, x + 4, y - 3, 2, 2, MUNDO.sol);
  rect(ctx, x + 4, y + 11, 2, 2, MUNDO.sol);
  rect(ctx, x - 3, y + 4, 2, 2, MUNDO.sol);
  rect(ctx, x + 11, y + 4, 2, 2, MUNDO.sol);
}

function frontera(x: number, base: number, semilla: number): number {
  return base + Math.round(Math.sin(x * 0.19 + semilla) * 1.4 + Math.sin(x * 0.07 + semilla * 3) * 1.2);
}

function pintarTierra(ctx: Ctx, mapa: Mapa): void {
  const { ancho } = mapa;
  // Estratos y granitos escritos directo en pixeles (miles de puntitos sin costo).
  const alto = mapa.alto - mapa.suelo;
  if (alto > 0) {
    const img = ctx.createImageData(ancho, alto);
    const d = img.data;
    const base = MUNDO.tierra.map(rgbaDe);
    const claros = MUNDO.tierraClara.map(rgbaDe);
    const oscuros = MUNDO.tierraOscura.map(rgbaDe);
    const limites = [0, 1].map((s) => Array.from({ length: ancho }, (_, x) => frontera(x, mapa.estratos[s + 1].y0, s + 1)));
    for (let y = mapa.suelo; y < mapa.alto; y++) {
      for (let x = 0; x < ancho; x++) {
        const s = y < limites[0][x] ? 0 : y < limites[1][x] ? 1 : 2;
        const r = ruido(x, y, 7);
        const c = r < 0.035 ? claros[s] : r < 0.07 ? oscuros[s] : base[s];
        const i = ((y - mapa.suelo) * ancho + x) * 4;
        d[i] = c[0];
        d[i + 1] = c[1];
        d[i + 2] = c[2];
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, mapa.suelo);
  }
  for (let i = 0; i < Math.round((ancho * (mapa.alto - mapa.suelo)) / 900); i++) {
    const x = Math.floor(ruido(i, 3, 11) * ancho);
    const y = mapa.suelo + 6 + Math.floor(ruido(i, 5, 13) * (mapa.alto - mapa.suelo - 8));
    const s = estratoEn(mapa, y);
    const w = 2 + Math.floor(ruido(i, 9, 17) * 3);
    rect(ctx, x, y, w, 2, MUNDO.roca);
    rect(ctx, x, y, w - 1, 1, MUNDO.rocaClara);
    rect(ctx, x + 1, y + 2, w - 1, 1, MUNDO.tierraOscura[s]);
  }
  // Raicitas que bajan del pasto.
  for (let i = 0; i < Math.max(3, Math.round(ancho / 40)); i++) {
    let x = Math.floor(ruido(i, 1, 23) * ancho);
    const largo = 6 + Math.floor(ruido(i, 2, 29) * 10);
    for (let k = 0; k < largo; k++) {
      rect(ctx, x, mapa.suelo + k, 1, 1, MUNDO.raiz);
      if (ruido(i, k, 31) < 0.35) x += ruido(i, k, 37) < 0.5 ? -1 : 1;
    }
  }
}

/**
 * A4 · Franjas de tierra por departamento (vuelta del dueño): cada túnel vive en su franja, una más oscura y
 * otra más clara, con una rayita de "piso" arriba. El letrero con su nombre lo pone la capa de botones.
 */
function pintarBandas(ctx: Ctx, mapa: Mapa): void {
  mapa.ramas.forEach((r, i) => {
    const y0 = i === 0 ? r.y0 - 4 : mapa.ramas[i - 1].y1 + 1;
    const y1 = r.y1 + 1;
    if (y1 <= y0) return;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(26, 12, 5, 0.16)' : 'rgba(255, 236, 210, 0.10)';
    ctx.fillRect(0, y0, mapa.ancho, y1 - y0);
    ctx.fillStyle = 'rgba(26, 12, 5, 0.38)';
    ctx.fillRect(0, y0, mapa.ancho, 1);
    ctx.fillStyle = 'rgba(255, 236, 210, 0.18)';
    ctx.fillRect(0, y0 + 1, mapa.ancho, 1);
  });
}

function pintarPasto(ctx: Ctx, mapa: Mapa): void {
  const { ancho, cielo, suelo } = mapa;
  rect(ctx, 0, cielo, ancho, suelo - cielo, MUNDO.pasto);
  rect(ctx, 0, suelo - 2, ancho, 2, MUNDO.pastoSombra);
  for (let x = 0; x < ancho; x++) {
    const r = ruido(x, 1, 41);
    if (r < 0.45) rect(ctx, x, cielo - 1, 1, 1, MUNDO.pasto);
    if (r < 0.16) rect(ctx, x, cielo - 2, 1, 1, MUNDO.pastoBrillo);
    if (ruido(x, 2, 43) < 0.3) rect(ctx, x, cielo + 1 + Math.floor(ruido(x, 3, 47) * 3), 1, 1, MUNDO.pastoSombra);
  }
  // Florecitas diminutas.
  const colores = ['#FFFFFF', '#F9A8D4', '#FDE047', '#C4B5FD'];
  for (let x = 3; x < ancho - 3; x += 5) {
    if (ruido(x, 4, 53) < 0.4) {
      const fx = x + Math.floor(ruido(x, 5, 59) * 3);
      const m = mapa.superficie.monticulo;
      if (fx > m.x - 2 && fx < m.x + m.w + 2) continue;
      rect(ctx, fx, cielo - 2, 1, 2, MUNDO.pastoSombra);
      rect(ctx, fx, cielo - 3, 1, 1, colores[Math.floor(ruido(x, 6, 61) * colores.length)]);
    }
  }
}

function pintarMonticulo(ctx: Ctx, mapa: Mapa): void {
  const m = mapa.superficie.monticulo;
  const base = mapa.cielo + 1;
  const cx = m.x + m.w / 2;
  for (let x = 0; x < m.w; x++) {
    const d = (x - m.w / 2 + 0.5) / (m.w / 2);
    const alto = Math.round(m.h * Math.sqrt(Math.max(0, 1 - d * d)));
    const color = d > 0.35 ? MUNDO.monticuloSombra : d < -0.45 ? MUNDO.monticuloBrillo : MUNDO.monticulo;
    rect(ctx, m.x + x, base - alto, 1, alto, color);
    if (alto > 0) rect(ctx, m.x + x, base - alto, 1, 1, d > 0.35 ? MUNDO.monticulo : MUNDO.monticuloBrillo);
  }
  // Granitos.
  for (let i = 0; i < 14; i++) {
    const x = m.x + 4 + Math.floor(ruido(i, 1, 71) * (m.w - 8));
    const y = base - 2 - Math.floor(ruido(i, 2, 73) * (m.h - 4));
    rect(ctx, x, y, 1, 1, ruido(i, 3, 79) < 0.5 ? MUNDO.monticuloSombra : MUNDO.monticuloBrillo);
  }
  // Entrada: arco oscuro.
  const ew = 12;
  const ex = Math.round(cx - ew / 2);
  domo(ctx, ex - 1, base - 10, ew + 2, 11, 6, MUNDO.monticuloSombra);
  domo(ctx, ex, base - 9, ew, 10, 6, MUNDO.tunel[2]);
  rect(ctx, ex + 2, base - 2, ew - 4, 2, '#3A200F');
}

function pintarCaseta(ctx: Ctx, mapa: Mapa): void {
  const c = mapa.superficie.caseta;
  const tablero = mapa.superficie.tablero;
  // Asta y banderín.
  rect(ctx, c.x + c.w - 3, c.y - 14, 1, 16, MUNDO.maderaOscura);
  rect(ctx, c.x + c.w - 2, c.y - 14, 6, 1, ACENTO.gerenta.oscuro);
  rect(ctx, c.x + c.w - 2, c.y - 13, 5, 1, ACENTO.gerenta.base);
  rect(ctx, c.x + c.w - 2, c.y - 12, 4, 1, ACENTO.gerenta.base);
  rect(ctx, c.x + c.w - 2, c.y - 11, 2, 1, ACENTO.gerenta.claro);
  // Techo a dos aguas.
  for (let i = 0; i < 5; i++) rect(ctx, c.x - 2 + i, c.y - 1 - i, c.w + 4 - i * 2, 1, i % 2 ? ACENTO.gerenta.base : ACENTO.gerenta.oscuro);
  // Cuerpo.
  rect(ctx, c.x, c.y, c.w, c.h, MUNDO.maderaClara);
  for (let y = c.y + 2; y < c.y + c.h; y += 3) rect(ctx, c.x, y, c.w, 1, MUNDO.madera);
  rect(ctx, c.x, c.y, 1, c.h, MUNDO.maderaOscura);
  rect(ctx, c.x + c.w - 1, c.y, 1, c.h, MUNDO.maderaOscura);
  // Mostrador.
  rect(ctx, c.x - 1, c.y + 19, c.w + 2, 2, MUNDO.maderaOscura);
  // Tablero del puntaje (el número lo pone la capa de texto).
  rect(ctx, tablero.x - 1, tablero.y - 1, tablero.w + 2, tablero.h + 2, MUNDO.maderaOscura);
  rect(ctx, tablero.x, tablero.y, tablero.w, tablero.h, '#24392C');
  rect(ctx, tablero.x, tablero.y, tablero.w, 1, '#355640');
}

/** Detallitos que dan vida: honguitos en el pasto, una lombriz y cristalitos en lo hondo. */
function pintarDetalles(ctx: Ctx, mapa: Mapa): void {
  const { ancho, cielo } = mapa;
  const m = mapa.superficie.monticulo;
  const c = mapa.superficie.caseta;
  const libre = (x: number) => (x < c.x - 6 || x > c.x + c.w + 30) && (x < m.x - 4 || x > m.x + m.w + 4) && x < ancho - 8;
  // Honguitos (2 o 3).
  let puestos = 0;
  for (let i = 0; i < 12 && puestos < 3; i++) {
    const x = Math.floor(ruido(i, 7, 101) * (ancho - 12)) + 4;
    if (!libre(x)) continue;
    puestos++;
    rect(ctx, x + 1, cielo - 2, 1, 3, '#F4EFE6');
    rect(ctx, x - 1, cielo - 4, 5, 2, '#E0393B');
    rect(ctx, x, cielo - 5, 3, 1, '#E0393B');
    rect(ctx, x, cielo - 4, 1, 1, '#FFFFFF');
    rect(ctx, x + 2, cielo - 3, 1, 1, '#FFFFFF');
  }
  // Una lombriz en el estrato de en medio.
  const e2 = mapa.estratos[1];
  if (e2.y1 - e2.y0 > 20) {
    const lx = Math.floor(ruido(3, 3, 103) * (ancho * 0.25)) + 4;
    const ly = Math.round(e2.y0 + (e2.y1 - e2.y0) * 0.55);
    for (let k = 0; k < 9; k++) rect(ctx, lx + k, ly + Math.round(Math.sin(k * 0.9) * 1.2), 1, 2, '#E98A9A');
    rect(ctx, lx + 8, ly - 1, 1, 1, '#231F20');
  }
  // Cristalitos en lo más hondo.
  const e3 = mapa.estratos[2];
  for (let i = 0; i < Math.max(2, Math.round(ancho / 70)); i++) {
    const x = Math.floor(ruido(i, 9, 107) * (ancho - 8)) + 2;
    const y = Math.round(e3.y0 + 10 + ruido(i, 11, 109) * Math.max(4, e3.y1 - e3.y0 - 20));
    const color = i % 2 ? '#8FD3F4' : '#C4B5FD';
    rect(ctx, x + 1, y, 1, 4, color);
    rect(ctx, x, y + 1, 3, 2, color);
    rect(ctx, x + 1, y + 1, 1, 1, '#FFFFFF');
  }
}

/** Todo lo que no cambia con el tiempo. Se vuelve a pintar solo si cambia el mapa. */
export function crearFondo(mapa: Mapa): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = mapa.ancho;
  c.height = mapa.alto;
  const ctx = c.getContext('2d') as Ctx;
  ctx.imageSmoothingEnabled = false;
  // El cielo queda transparente: se pinta aparte para que las nubes pasen DETRÁS de la caseta y el montículo.
  pintarTierra(ctx, mapa);
  pintarBandas(ctx, mapa);
  pintarPasto(ctx, mapa);
  pintarMonticulo(ctx, mapa);
  pintarCaseta(ctx, mapa);
  pintarDetalles(ctx, mapa);
  return c;
}

/* ═══════════════════════════ Túneles ═══════════════════════════ */

function tunelEn(mapa: Mapa, y: number): string {
  return MUNDO.tunel[estratoEn(mapa, y)];
}

function bordeDe(color: string): string {
  return mezclar(color, '#1A0C05', 0.35);
}

/** Pozo central del pasto hasta `fondo`. Pocos cambios de color: un rectángulo por estrato y bordes. */
export function pintarPozo(ctx: Ctx, mapa: Mapa, fondo: number): void {
  const p = mapa.pozo;
  const arriba = mapa.cielo - 2;
  if (fondo <= arriba) return;
  const tramos: [number, number, string][] = [[arriba, Math.min(fondo, mapa.suelo), MUNDO.tunel[2]]];
  for (let s = 0; s < 3; s++) {
    const y0 = Math.max(mapa.suelo, s === 0 ? mapa.suelo : mapa.estratos[s].y0);
    const y1 = Math.min(fondo, s === 2 ? mapa.alto : mapa.estratos[s].y1);
    if (y1 > y0) tramos.push([y0, y1, MUNDO.tunel[s]]);
  }
  for (const [y0, y1, color] of tramos) {
    if (y1 <= y0) continue;
    // Pared limpia de 1 pixel con algún bultito de tierra de vez en cuando.
    ctx.fillStyle = color;
    ctx.fillRect(p.x0, y0, p.x1 - p.x0, y1 - y0);
    ctx.fillStyle = bordeDe(color);
    ctx.fillRect(p.x0 - 1, y0, 1, y1 - y0);
    ctx.fillRect(p.x1, y0, 1, y1 - y0);
    for (let y = y0; y < y1; y++) {
      const r = ruido(3, y, 83);
      if (r < 0.07) ctx.fillRect(p.x0, y, 1, 2);
      else if (r > 0.93) ctx.fillRect(p.x1 - 1, y, 1, 2);
    }
  }
  rect(ctx, p.x0 + 2, fondo, p.x1 - p.x0 - 4, 1, bordeDe(tunelEn(mapa, fondo)));
}

/** Un pasillo hasta `largo` pixeles desde el túnel central. */
function pintarPasillo(ctx: Ctx, mapa: Mapa, piso: number, desde: number, hasta: number, lado: 1 | -1, largo: number): void {
  const total = Math.abs(hasta - desde);
  const visible = Math.min(total, Math.max(0, largo));
  if (visible <= 0) return;
  const techo = piso - 26;
  const color = tunelEn(mapa, piso - 4);
  const x0 = lado === 1 ? desde : desde - visible;
  ctx.fillStyle = color;
  ctx.fillRect(x0, techo, visible, piso - techo);
  ctx.fillStyle = bordeDe(color);
  ctx.fillRect(x0, techo - 1, visible, 1);
  ctx.fillRect(x0, piso, visible, 1);
  for (let i = 0; i < visible; i++) if (ruido(x0 + i, piso, 89) < 0.08) ctx.fillRect(x0 + i, techo, 2, 1);
  // Punta redondeada mientras se excava.
  if (visible < total) {
    const punta = lado === 1 ? x0 + visible : x0 - 1;
    ctx.fillRect(punta, techo + 2, 1, piso - techo - 2);
    ctx.fillRect(punta + lado, techo + 5, 1, piso - techo - 6);
  }
}

export interface EstadoRama {
  /** 0–1: cuánto se ha excavado. */
  excavado: number;
}

export function pintarRama(ctx: Ctx, mapa: Mapa, rama: RamaUbicada, excavado: number, iluminado: number): void {
  const acento = ACENTO[rama.clave].base;
  if (excavado <= 0) return;
  const maxLargo = Math.max(...rama.pasillos.map((p) => Math.abs(p.hasta - p.desde)), 1);
  const largo = excavado * maxLargo;
  for (const p of rama.pasillos) pintarPasillo(ctx, mapa, p.piso, p.desde, p.hasta, p.lado, largo);
  // Nido de la hormiguita: siempre con una lucecita cálida.
  const n = rama.nido;
  const dist = mapa.pozo.x0 - (n.x + n.w);
  if (largo >= dist + n.w / 2) {
    const tunel = tunelEn(mapa, n.y + n.h);
    domo(ctx, n.x - 3, n.y - 3, n.w + 6, n.h + 3, 11, mezclar(tunel, '#FFD9A0', 0.16 + iluminado * 0.15));
    domo(ctx, n.x - 1, n.y - 1, n.w + 2, n.h + 1, 9, bordeDe(tunel));
    domo(ctx, n.x, n.y, n.w, n.h, 8, mezclar(tunel, '#FFD9A0', 0.36 + iluminado * 0.25));
    rect(ctx, n.x, n.y + n.h - 2, n.w, 2, mezclar(tunel, '#000000', 0.15));
    // Tapetito de su color.
    rect(ctx, n.x + 6, n.y + n.h - 3, n.w - 12, 1, acento);
    rect(ctx, n.x + 5, n.y + n.h - 2, n.w - 10, 1, mezclar(acento, '#000000', 0.25));
    // Farolito que alumbra.
    const fx = n.x + 6;
    rect(ctx, fx, n.y + 2, 1, 3, MUNDO.maderaOscura);
    rect(ctx, fx - 2, n.y + 5, 5, 5, mezclar('#FFE7A3', mezclar(tunel, '#FFD9A0', 0.36), 0.45));
    rect(ctx, fx - 1, n.y + 5, 3, 4, '#FFE7A3');
    rect(ctx, fx, n.y + 6, 1, 2, '#FFFFFF');
  }
}

/* ═══════════════════════════ Cámaras ═══════════════════════════ */

export interface OpcionesCamara {
  t: number;
  acento: string;
  /** Si la cámara ya asomó (al excavar). 0–1 para el "pop". */
  aparicion: number;
  seleccionada: boolean;
  tranquilo: boolean;
  /** Para el modo resumen: todo encendido. */
  fiesta: boolean;
  /**
   * Si la solución de esta cámara trae miniatura (por omisión, sí). Sin miniatura, la cámara lista enseña su
   * mueble completo en vez de un marco blanco vacío que parecería una imagen que no cargó.
   */
  miniatura?: boolean;
}

/** Habitación de "Trabajo personalizado" (aparece al terminar lo básico del túnel; K, 00:28). */
function esTaller(c: Camara): boolean {
  return !!elementoDe(c.clave)?.alTerminar;
}

/** Tono de la sala según lo que se encontró (semáforo). */
function tonoSemaforo(c: Camara): string {
  // Trabajo personalizado: un taller listo y encendido, esperando tu pedido (no lleva semáforo).
  if (c.semaforo === 'verde' || esTaller(c)) return '#FCEBD2';
  if (c.semaforo === 'amarillo') return MUNDO.arena;
  if (c.semaforo === 'rojo') return '#6B3324';
  if (c.semaforo === 'gris') return '#7A6D66';
  return MUNDO.arena;
}

function colorSala(c: Camara, t: number, tranquilo: boolean): string {
  switch (c.estado) {
    case 'por_revisar':
      return MUNDO.camaraApagada;
    case 'revisando': {
      const parpadeo = tranquilo ? 0.5 : 0.5 + 0.5 * Math.sin(t / 260);
      return mezclar(MUNDO.camaraApagada, MUNDO.camaraIluminada, 0.3 + 0.18 * parpadeo);
    }
    case 'semaforo':
      return tonoSemaforo(c);
    // A4 · Efecto de progreso del documento visual (§4): mientras se construye o espera tu visto bueno, la sala
    // conserva el tono de lo que se encontró con una lucecita prendida (y el marco que pulsa); se enciende
    // completa hasta que la apruebas. Antes se veía casi igual de encendida que una aprobada.
    case 'construyendo':
      return mezclar(tonoSemaforo(c), MUNDO.camaraIluminada, 0.25);
    case 'esperando_visto_bueno':
      return mezclar(tonoSemaforo(c), MUNDO.camaraIluminada, 0.3);
    case 'listo':
      return MUNDO.camaraIluminada;
    case 'omitido':
      return MUNDO.neutroClaro;
  }
}

/** ¿La cámara está "encendida" (deja salir luz cálida)? Solo lo que ya está bien o ya aprobaste. */
export function camaraEncendida(c: Camara): boolean {
  if (c.estado === 'listo' || (esTaller(c) && c.estado === 'semaforo')) return true;
  const bien = c.semaforo === 'verde';
  return bien && (c.estado === 'semaforo' || c.estado === 'esperando_visto_bueno' || c.estado === 'construyendo');
}

export function pintarCamara(ctx: Ctx, mapa: Mapa, u: CamaraUbicada, c: Camara, o: OpcionesCamara): void {
  if (o.aparicion <= 0) return;
  const s = u.sala;
  const escalaPop = o.aparicion < 1 ? 0.6 + 0.4 * o.aparicion : 1;
  const w = Math.round(s.w * escalaPop);
  const h = Math.round(s.h * escalaPop);
  const x = Math.round(s.x + (s.w - w) / 2);
  const y = u.piso - h;
  const tunel = tunelEn(mapa, u.piso - 4);
  const relleno = o.fiesta && c.estado !== 'omitido' ? MUNDO.camaraIluminada : colorSala(c, o.t, o.tranquilo);
  const radio = 10;

  // Luz cálida que se derrama en la tierra.
  if (camaraEncendida(c) || o.fiesta) {
    const brillo = c.estado === 'listo' || o.fiesta ? 0.38 : 0.22;
    domo(ctx, x - 3, y - 3, w + 6, h + 3, radio + 3, mezclar(tunel, '#FFD9A0', brillo));
  }
  // Marco luminoso que pulsa suave cuando espera tu visto bueno.
  if (c.estado === 'esperando_visto_bueno' && !o.fiesta) {
    const pulso = o.tranquilo ? 0.4 : 0.5 + 0.5 * Math.sin(o.t / 330);
    domo(ctx, x - 2, y - 2, w + 4, h + 2, radio + 2, mezclar('#F5B70A', '#FFF3C4', pulso * 0.7));
  }
  domo(ctx, x - 1, y - 1, w + 2, h + 1, radio + 1, bordeDe(tunel));
  domo(ctx, x, y, w, h, radio, relleno);
  if (o.aparicion < 1) return;

  // Piso.
  const piso = mezclar(relleno, '#3A2010', 0.25);
  rect(ctx, x, u.piso - 2, w, 2, piso);
  if (c.estado === 'por_revisar' || (c.estado === 'semaforo' && c.semaforo === 'gris')) contornoDomo(ctx, x - 1, y - 1, w + 2, h + 1, radio + 1, SEMAFORO.gris, true);

  // Mobiliario (en el lado lejano del túnel; la hormiguita trabaja del lado cercano).
  // El taller de trabajo personalizado lleva su mesa de trabajo (muebles.ts), diga lo que diga el catálogo.
  const tipo = esTaller(c) ? 'mesa_de_trabajo' : (elementoDe(c.clave)?.mobiliario ?? 'caja');
  const vacia = c.estado === 'semaforo' && c.semaforo === 'rojo';
  const mitad = c.estado === 'semaforo' && c.semaforo === 'amarillo';
  const conMiniatura = c.estado === 'listo' && o.miniatura !== false;
  if (!vacia && !conMiniatura && c.estado !== 'por_revisar') {
    const m = spriteMueble(tipo, mitad, o.acento);
    const mx = u.lado === 1 ? x + w - m.width - 4 : x + 4;
    ctx.globalAlpha = c.estado === 'omitido' ? 0.55 : 1;
    ctx.drawImage(m, mx, u.piso - 2 - m.height);
    ctx.globalAlpha = 1;
  }
  if (vacia) {
    // Letrerito de alerta en la pared.
    const lx = u.lado === 1 ? x + w - 14 : x + 6;
    const ly = y + 12;
    rect(ctx, lx + 3, ly + 7, 1, u.piso - 2 - ly - 7, MUNDO.maderaOscura);
    rect(ctx, lx, ly, 8, 7, SEMAFORO.rojo);
    rect(ctx, lx + 1, ly + 1, 6, 5, '#FBE3E0');
    rect(ctx, lx + 3, ly + 2, 2, 2, SEMAFORO.rojo);
    rect(ctx, lx + 3, ly + 5, 2, 1, SEMAFORO.rojo);
  }
  if (c.estado === 'por_revisar') {
    // Cajas sin abrir, en penumbra.
    const bx = u.lado === 1 ? x + w - 16 : x + 5;
    rect(ctx, bx, u.piso - 9, 10, 7, '#6E4A2E');
    rect(ctx, bx, u.piso - 9, 10, 1, '#82593A');
    rect(ctx, bx + 4, u.piso - 9, 2, 7, '#553722');
  }
  if (conMiniatura) {
    // Marco donde va la miniatura real (la imagen la pone la capa de arriba).
    const mf = marcoMiniatura(u);
    rect(ctx, mf.x - 2, mf.y - 2, mf.w + 4, mf.h + 4, MUNDO.maderaOscura);
    rect(ctx, mf.x - 1, mf.y - 1, mf.w + 2, mf.h + 2, '#D9A441');
    rect(ctx, mf.x, mf.y, mf.w, mf.h, '#FFFFFF');
  }

  // A4 · La barra de avance, el "?" grande, el "¿Te gusta?" y la estrella con "Terminada" ya no se pintan aquí:
  // van en la capa de botones (Hormiguero.tsx), con letra legible y del tamaño que pidió el dueño.

  // Insignia de estado (forma + color + ícono). Lo que te espera o ya quedó lleva su marca grande arriba.
  const icono = iconoDeCamara(c);
  // El taller esperando tu pedido lleva su "Pídeme algo" arriba (sin el "?" gris de "no se pudo revisar").
  const taller = esTaller(c) && c.estado === 'semaforo';
  if (icono !== 'esperando' && icono !== 'necesita' && icono !== 'listo' && !taller) {
    const ix = u.lado === 1 ? x + 3 : x + w - 14;
    ctx.drawImage(spriteIcono(icono, o.acento), ix, y + 4);
  }

  // Selección: esquinitas.
  if (o.seleccionada) esquinas(ctx, x - 4, y - 4, w + 8, h + 6, '#FFFFFF', '#231F20');
}

/** Dónde va la miniatura real dentro de una cámara lista (pixeles de arte). */
export function marcoMiniatura(u: CamaraUbicada): { x: number; y: number; w: number; h: number } {
  const s = u.sala;
  const h = Math.min(18, s.h - 16);
  const w = Math.round(h * 1.34);
  const x = u.lado === 1 ? s.x + s.w - w - 6 : s.x + 6;
  return { x, y: s.y + 9, w, h };
}

export function esquinas(ctx: Ctx, x: number, y: number, w: number, h: number, color: string, sombra: string): void {
  const l = 5;
  for (const [cx, cy, dx, dy] of [
    [x, y, 1, 1],
    [x + w - 1, y, -1, 1],
    [x, y + h - 1, 1, -1],
    [x + w - 1, y + h - 1, -1, -1],
  ]) {
    rect(ctx, Math.min(cx, cx + dx * (l - 1)) + 1, cy + dy, l, 1, sombra);
    rect(ctx, cx + dx, Math.min(cy, cy + dy * (l - 1)) + 1, 1, l, sombra);
    rect(ctx, Math.min(cx, cx + dx * (l - 1)), cy, l, 1, color);
    rect(ctx, cx, Math.min(cy, cy + dy * (l - 1)), 1, l, color);
  }
}

/** Globito pixel chico con un ícono (sobre las cámaras que te esperan). */
export function globitoIcono(ctx: Ctx, x: number, y: number, icono: ClaveIcono, acento?: string): void {
  rect(ctx, x + 1, y, 13, 13, '#231F20');
  rect(ctx, x, y + 1, 15, 11, '#231F20');
  rect(ctx, x + 1, y + 1, 13, 11, '#FFFFFF');
  rect(ctx, x + 6, y + 12, 3, 1, '#231F20');
  rect(ctx, x + 7, y + 13, 1, 1, '#231F20');
  rect(ctx, x + 6, y + 12, 3, 1, '#FFFFFF');
  rect(ctx, x + 7, y + 12, 1, 1, '#FFFFFF');
  ctx.drawImage(spriteIcono(icono, acento), x + 2, y + 1);
}

/** Halo cálido detrás de una hormiguita en un túnel oscuro (para que se lea bien). */
export function halo(ctx: Ctx, mapa: Mapa, x: number, piso: number): void {
  const color = mezclar(tunelEn(mapa, piso - 4), '#FFE2B0', 0.2);
  domo(ctx, x - 13, piso - 22, 26, 22, 11, color);
}
