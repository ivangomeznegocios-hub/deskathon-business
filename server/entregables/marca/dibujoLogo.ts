/**
 * Dibujo de logos (carril E, segunda vuelta). Tres disposiciones de verdad distintas:
 *  - emblema: ícono del giro arriba, nombre al centro y una línea de apoyo con rayitas;
 *  - horizontal: insignia cuadrada de color con el ícono calado y el nombre a un lado;
 *  - sello: círculo con el nombre en arco arriba, giro y ciudad en arco abajo y el ícono al centro.
 * Todo el texto va a trazos (cero <text>). Cada SVG trae su caja justa (sin aire de sobra), la marca
 * `data-deskant="logo"` (el motor sabe pasarlo a blanco) y los huecos de los íconos son reales.
 */
import { asegurarContraste, contraste, esClaro, mezclarHex, oscurecer } from '../../render/color';
import { ICONOS, iconoSilueta, iconoSvg, type DefIcono, type NombreIcono } from '../../render/iconos';
import { textoATrazos, textoEnArco } from '../../render/svg';

export type Disposicion = 'emblema' | 'horizontal' | 'sello';

export interface DatosLogo {
  nombre: string;
  /** Línea de apoyo ya decidida (p. ej. "Pastelería · Puebla"), o null. */
  subtitulo: string | null;
  disposicion: Disposicion;
  icono: NombreIcono;
  /** Dibujo hecho a la medida de lo que pidió el dueño (misma retícula de 120×120, colores {A} y {B}); gana sobre `icono`. */
  iconoPropio?: DefIcono | null;
  fuenteNombre: string;
  fuenteApoyo: string;
  mayusculas: boolean;
  colores: { primario: string; secundario: string; acento: string; fondo: string; texto: string };
}

export interface SvgsLogo {
  color: string;
  blanco: string;
  icono: string;
}

const f = (n: number) => Number(n.toFixed(2));

interface Trazo {
  d: string;
  ancho: number;
  xMin: number;
  yMin: number;
  yMax: number;
}

function trazo(texto: string, familia: string, peso: 400 | 700, tam: number, trackingEm = 0): Trazo {
  const t = textoATrazos(texto, familia, peso, tam, { tracking: trackingEm * tam });
  return { d: t.d, ancho: t.ancho, xMin: t.xMin, yMin: t.yMin, yMax: t.yMax };
}

/** Coloca un trazo con su borde izquierdo en x y su línea base en y. */
function colocar(t: Trazo, x: number, y: number, fill: string, escala = 1): string {
  const tr = escala === 1 ? `translate(${f(x - t.xMin)} ${f(y)})` : `translate(${f(x - t.xMin * escala)} ${f(y)}) scale(${escala.toFixed(4)})`;
  return `<path d="${t.d}" fill="${fill}" transform="${tr}"/>`;
}

/** El dibujo del logo: el hecho a la medida si lo hay; si no, el del catálogo. */
function defDe(d: DatosLogo): DefIcono {
  return d.iconoPropio ?? ICONOS[d.icono] ?? ICONOS.destello;
}

let cuentaMascaras = 0;

/** Como `iconoSvg`, pero con el dibujo a la medida cuando existe (los cortes quedan transparentes de verdad). */
function svgDelDibujo(d: DatosLogo, a: string, b: string): string {
  if (!d.iconoPropio) return iconoSvg(d.icono, { a, b });
  const def = d.iconoPropio;
  const cuerpo = def.dibujo.replace(/\{A\}/g, a).replace(/\{B\}/g, b);
  if (!def.cortes) return `<g>${cuerpo}</g>`;
  const id = `mp${++cuentaMascaras}`;
  return `<g><defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="160" height="160"><rect x="-20" y="-20" width="160" height="160" fill="#fff"/>${def.cortes}</mask></defs><g mask="url(#${id})">${cuerpo}</g></g>`;
}

/** Como `iconoSilueta`, pero con el dibujo a la medida cuando existe. */
function siluetaDelDibujo(d: DatosLogo, colorDibujo: string, colorCortes: string): string {
  if (!d.iconoPropio) return iconoSilueta(d.icono, colorDibujo, colorCortes);
  const def = d.iconoPropio;
  const cuerpo = def.dibujo.replace(/\{A\}/g, colorDibujo).replace(/\{B\}/g, colorDibujo);
  const cortes = (def.cortes ?? '').replace(/#000\b/g, colorCortes);
  return `<g>${cuerpo}${cortes}</g>`;
}

function icono(d: DatosLogo, x: number, y: number, lado: number, a: string, b: string): string {
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${(lado / 120).toFixed(4)})">${svgDelDibujo(d, a, b)}</g>`;
}

/**
 * `cajaSinApoyo` (x, y, ancho, alto): el recuadro del logo SIN la línea de apoyo. Con él y las marcas
 * `<!--apoyo-->…<!--/apoyo-->`, el motor arma la versión reducida para firmas chicas (ver `logoSinApoyo` en
 * server/render/lienzo.ts); quien no lo conozca dibuja el logo completo, igual que antes.
 */
function documento(ancho: number, alto: number, cuerpo: string, cajaSinApoyo?: [number, number, number, number]): string {
  const W = Math.ceil(ancho);
  const H = Math.ceil(alto);
  const caja = cajaSinApoyo ? ` data-caja-sin-apoyo="${cajaSinApoyo.map((n) => f(n)).join(' ')}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" data-deskant="logo"${caja} width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${cuerpo}</svg>`;
}

/** Colores de trabajo con contraste comprobado sobre blanco. */
function tintas(d: DatosLogo) {
  const c = d.colores;
  const principal = asegurarContraste(c.primario, '#FFFFFF', 3.2);
  const insignia = contraste('#FFFFFF', c.primario) >= 3.6 ? c.primario : oscurecer(c.primario, 0.25);
  return {
    principal,
    acento: contraste(c.acento, '#FFFFFF') >= 1.6 ? c.acento : oscurecer(c.acento, 0.2),
    nombre: asegurarContraste(luminanciaBaja(c.secundario) ? c.secundario : c.texto, '#FFFFFF', 7),
    apoyo: asegurarContraste(c.primario, '#FFFFFF', 4.5),
    insignia,
  };
}

function luminanciaBaja(hex: string): boolean {
  return !esClaro(hex) && contraste(hex, '#FFFFFF') >= 7;
}

/** Palabras que van pegadas a la siguiente: un renglón no debe terminar en ellas ("Doña / Lupita", "de / Puebla"). */
const PEGADA_A_LA_SIGUIENTE = /^(de|del|la|las|el|los|y|e|&|doña|don|san|santa|mi|tu|su)$/i;

/** Divide un nombre largo en dos renglones parejos, sin separar "Doña" de "Lupita" ni dejar un "de" al final. */
function dosRenglones(nombre: string): [string, string] | null {
  const palabras = nombre.split(/\s+/).filter(Boolean);
  if (palabras.length < 3 || nombre.length < 19) return null;
  let mejor: [string, string] | null = null;
  let dif = Infinity;
  for (let i = 1; i < palabras.length; i++) {
    const a = palabras.slice(0, i).join(' ');
    const b = palabras.slice(i).join(' ');
    const d = Math.abs(a.length - b.length) + (PEGADA_A_LA_SIGUIENTE.test(palabras[i - 1]) ? 12 : 0);
    if (d < dif) {
      dif = d;
      mejor = [a, b];
    }
  }
  return mejor;
}

/* ═══════════════════════════ Emblema ═══════════════════════════ */

function emblema(d: DatosLogo, mono: string | null): string {
  const tc = tintas(d);
  const T = 100;
  const nombre = d.mayusculas ? d.nombre.toLocaleUpperCase('es-MX') : d.nombre;
  const track = d.mayusculas ? 0.06 : -0.01;
  const renglones = dosRenglones(nombre) ?? [nombre];
  const trazos = renglones.map((r) => trazo(r, d.fuenteNombre, 700, T, track));
  const anchoNombre = Math.max(...trazos.map((t) => t.ancho));
  const S = Math.round(Math.min(260, Math.max(160, anchoNombre * 0.3)));
  const sub = d.subtitulo ? trazo(d.subtitulo.toLocaleUpperCase('es-MX'), d.fuenteApoyo, 700, 27, 0.2) : null;
  const raya = 44;
  const gapRaya = 16;
  const anchoSub = sub ? sub.ancho + (raya + gapRaya) * 2 : 0;
  const pad = 24;
  const W = Math.max(anchoNombre, anchoSub, S) + pad * 2;
  const alturaLinea = T * 1.08;
  const capArriba = -Math.min(...trazos.map((t) => t.yMin));
  let y = pad;
  let cuerpo = '';
  const cA = mono ?? tc.principal;
  const cB = mono ?? tc.acento;
  cuerpo += icono(d, (W - S) / 2, y, S, cA, cB);
  y += S + 30 + capArriba;
  trazos.forEach((t, i) => {
    cuerpo += colocar(t, (W - t.ancho) / 2, y + i * alturaLinea, mono ?? tc.nombre);
  });
  y += (trazos.length - 1) * alturaLinea + Math.max(...trazos.map((t) => t.yMax));
  let cajaSinApoyo: [number, number, number, number] | undefined;
  if (sub) {
    // Sin la línea de apoyo, el logo es solo ícono + nombre (centrados): mismo centro, menos ancho y menos alto.
    const W2 = Math.max(anchoNombre, S) + pad * 2;
    cajaSinApoyo = [(W - W2) / 2, 0, W2, y + pad];
    y += 30;
    const ySub = y - sub.yMin;
    const xSub = (W - sub.ancho) / 2;
    const yRaya = ySub + (sub.yMin + sub.yMax) / 2 - 1.5;
    cuerpo += '<!--apoyo-->';
    cuerpo += `<rect x="${f(xSub - gapRaya - raya)}" y="${f(yRaya)}" width="${raya}" height="3" rx="1.5" fill="${mono ?? tc.acento}"/>`;
    cuerpo += colocar(sub, xSub, ySub, mono ?? tc.apoyo);
    cuerpo += `<rect x="${f(xSub + sub.ancho + gapRaya)}" y="${f(yRaya)}" width="${raya}" height="3" rx="1.5" fill="${mono ?? tc.acento}"/>`;
    cuerpo += '<!--/apoyo-->';
    y = ySub + sub.yMax;
  }
  return documento(W, y + pad, cuerpo, cajaSinApoyo);
}

/* ═══════════════════════════ Horizontal (insignia) ═══════════════════════════ */

function horizontal(d: DatosLogo, modo: 'color' | 'blanco'): string {
  const tc = tintas(d);
  const T = 100;
  const nombre = d.mayusculas ? d.nombre.toLocaleUpperCase('es-MX') : d.nombre;
  const renglones = dosRenglones(nombre) ?? [nombre];
  const trazos = renglones.map((r) => trazo(r, d.fuenteNombre, 700, T, d.mayusculas ? 0.05 : -0.01));
  const interlinea = T * 1.06;
  const nom = {
    ancho: Math.max(...trazos.map((t) => t.ancho)),
    yMin: Math.min(...trazos.map((t) => t.yMin)),
    yMax: Math.max(...trazos.map((t) => t.yMax)) + (trazos.length - 1) * interlinea,
  };
  const sub = d.subtitulo ? trazo(d.subtitulo.toLocaleUpperCase('es-MX'), d.fuenteApoyo, 700, 25, 0.18) : null;
  const capNom = -nom.yMin;
  const altoTexto = capNom + nom.yMax + (sub ? 24 + (sub.yMax - sub.yMin) : 0);
  const ponerNombre = (x: number, yBase: number, fill: string) => trazos.map((t, i) => colocar(t, x, yBase + i * interlinea, fill)).join('');
  const Q = Math.max(150, altoTexto * 1.18);
  const r = Q * 0.24;
  const pad = 10;
  const gap = Q * 0.2;
  const anchoTexto = Math.max(nom.ancho, sub?.ancho ?? 0);
  const W = pad + Q + gap + anchoTexto + pad;
  const H = pad + Q + pad;
  const xT = pad + Q + gap;
  const yT0 = pad + (Q - altoTexto) / 2;
  const lado = Q * 0.66;
  const xi = pad + (Q - lado) / 2;
  const yi = pad + (Q - lado) / 2;
  const escala = (lado / 120).toFixed(4);
  // Versión reducida (sin línea de apoyo): el nombre baja para quedar centrado con la insignia y se recorta lo de la derecha.
  const bajarSinApoyo = sub ? (24 + (sub.yMax - sub.yMin)) / 2 : 0;
  const cajaSinApoyo: [number, number, number, number] | undefined = sub ? [0, 0, pad + Q + gap + nom.ancho + pad, H] : undefined;
  const nombreMovible = (contenido: string) => (sub ? `<g data-sin-apoyo-dy="${f(bajarSinApoyo)}">${contenido}</g>` : contenido);
  const apoyo = (contenido: string) => `<!--apoyo-->${contenido}<!--/apoyo-->`;
  let cuerpo = '';
  if (modo === 'color') {
    // Ícono blanco sobre la insignia; los cortes se pintan del color de la insignia (sin máscaras).
    // <!--hueco--> marca lo que, en una sola tinta, debe tomar el color del fondo donde vaya el logo.
    cuerpo += `<rect x="${pad}" y="${pad}" width="${f(Q)}" height="${f(Q)}" rx="${f(r)}" fill="${tc.insignia}"/>`;
    const def: DefIcono = defDe(d);
    const dibujo = def.dibujo.replace(/\{A\}/g, '#FFFFFF').replace(/\{B\}/g, '#FFFFFF');
    const cortes = (def.cortes ?? '').replace(/#000\b/g, tc.insignia);
    cuerpo += `<g transform="translate(${f(xi)} ${f(yi)}) scale(${escala})"><!--hueco-->${dibujo}<!--/hueco-->${cortes}</g>`;
    cuerpo += nombreMovible(ponerNombre(xT, yT0 + capNom, tc.nombre));
    if (sub) cuerpo += apoyo(colocar(sub, xT + 2, yT0 + capNom + nom.yMax + 24 - sub.yMin, tc.apoyo));
  } else {
    // Blanco: insignia blanca con el ícono calado (transparente de verdad).
    cuerpo += `<defs><mask id="calado" maskUnits="userSpaceOnUse" x="0" y="0" width="${f(W)}" height="${f(H)}"><rect x="${pad}" y="${pad}" width="${f(Q)}" height="${f(Q)}" rx="${f(r)}" fill="#fff"/><g transform="translate(${f(xi)} ${f(yi)}) scale(${escala})">${siluetaDelDibujo(d, '#000', '#fff')}</g></mask></defs>`;
    cuerpo += `<rect x="${pad}" y="${pad}" width="${f(Q)}" height="${f(Q)}" rx="${f(r)}" fill="#FFFFFF" mask="url(#calado)"/>`;
    cuerpo += nombreMovible(ponerNombre(xT, yT0 + capNom, '#FFFFFF'));
    if (sub) cuerpo += apoyo(colocar(sub, xT + 2, yT0 + capNom + nom.yMax + 24 - sub.yMin, '#FFFFFF'));
  }
  return documento(W, H, cuerpo, cajaSinApoyo);
}

/* ═══════════════════════════ Sello ═══════════════════════════ */

/** Grados máximos de cada arco: así el texto nunca llega a las estrellitas de los lados (a 90°), H-39. */
const ARCO_ARRIBA_MAX = 158;
const ARCO_ABAJO_MAX = 146;

/** Parte un nombre en dos (arriba más largo o igual), entre palabras y lo más parejo posible. */
function partirEnDos(nombre: string): [string, string] | null {
  const palabras = nombre.split(/\s+/).filter(Boolean);
  if (palabras.length < 2) return null;
  let mejor: [string, string] | null = null;
  let dif = Infinity;
  for (let i = 1; i < palabras.length; i++) {
    const a = palabras.slice(0, i).join(' ');
    const b = palabras.slice(i).join(' ');
    // Una palabrita suelta abajo ("DE", "Y") no se ve bien: se queda con la de arriba.
    if (/^(de|del|la|las|el|los|y|e)$/i.test(palabras[i - 1]) && i < palabras.length) continue;
    const d = Math.abs(a.length - b.length) + (a.length < b.length ? 2 : 0);
    if (d < dif) {
      dif = d;
      mejor = [a, b];
    }
  }
  return mejor;
}

function sello(d: DatosLogo, mono: string | null): string {
  const tc = tintas(d);
  const R = 300;
  const C = R + 8;
  const anillo = mono ?? tc.principal;
  const tinta = mono ?? tc.nombre;
  const acento = mono ?? tc.acento;
  const nombre = d.nombre.toLocaleUpperCase('es-MX');
  // Arriba la línea base va en 212: así los acentos de las mayúsculas (Í, É, Ñ) no tocan el anillo delgado (r 276).
  const enArco = (texto: string, tam: number, abajo: boolean, familia = d.fuenteNombre, track = 0.12) =>
    textoEnArco(texto, familia, 700, tam, abajo ? { radio: 262, abajo: true, tracking: tam * track, fill: tinta } : { radio: 212, tracking: tam * track, fill: tinta });

  // 1) El nombre completo en el arco de arriba, de 58 a 40 px, sin pasar de ARCO_ARRIBA_MAX.
  let tam = 58;
  let arriba = enArco(nombre, tam, false);
  while (arriba.grados > ARCO_ARRIBA_MAX && tam > 40) {
    tam -= 2;
    arriba = enArco(nombre, tam, false);
  }
  let nombreEnArco = arriba.grados <= ARCO_ARRIBA_MAX;
  let abajo: { svg: string; grados: number } | null = null;

  if (nombreEnArco) {
    // 2) Abajo, la línea de apoyo (giro · ciudad), si hay.
    const textoAbajo = d.subtitulo ? d.subtitulo.toLocaleUpperCase('es-MX') : '';
    let tamAbajo = 38;
    abajo = textoAbajo ? enArco(textoAbajo, tamAbajo, true, d.fuenteApoyo, 0.16) : null;
    while (abajo && abajo.grados > ARCO_ABAJO_MAX && tamAbajo > 22) {
      tamAbajo -= 2;
      abajo = enArco(textoAbajo, tamAbajo, true, d.fuenteApoyo, 0.16);
    }
    if (abajo && abajo.grados > ARCO_ABAJO_MAX) abajo = null;
  } else {
    // 3) Nombre largo: se parte entre el arco de arriba y el de abajo (como los sellos de siempre), con la misma
    //    letra y el mismo tamaño en los dos; la línea de apoyo ya no cabe y se omite.
    const partes = partirEnDos(nombre);
    if (partes) {
      let t = 54;
      let a = enArco(partes[0], t, false, d.fuenteNombre, 0.1);
      let b = enArco(partes[1], t, true, d.fuenteNombre, 0.1);
      while ((a.grados > ARCO_ARRIBA_MAX || b.grados > ARCO_ABAJO_MAX) && t > 30) {
        t -= 2;
        a = enArco(partes[0], t, false, d.fuenteNombre, 0.1);
        b = enArco(partes[1], t, true, d.fuenteNombre, 0.1);
      }
      if (a.grados <= ARCO_ARRIBA_MAX && b.grados <= ARCO_ABAJO_MAX) {
        arriba = a;
        abajo = b;
        nombreEnArco = true;
      }
    }
  }
  let cuerpo = `<g transform="translate(${C} ${C})">`;
  cuerpo += `<circle r="${R - 6}" fill="none" stroke="${anillo}" stroke-width="12"/>`;
  cuerpo += `<circle r="${R - 24}" fill="none" stroke="${anillo}" stroke-width="3"/>`;
  cuerpo += `<circle r="196" fill="none" stroke="${anillo}" stroke-width="3"/>`;
  if (nombreEnArco) cuerpo += arriba.svg;
  if (abajo) cuerpo += abajo.svg;
  // Separadores a los lados (estrellitas de 4 puntas).
  for (const x of [-241, 241]) {
    const k = 3.2;
    const r = 13;
    cuerpo += `<path d="M${x} ${-r} C${x + k} ${-k} ${x + k} ${-k} ${x + r} 0 C${x + k} ${k} ${x + k} ${k} ${x} ${r} C${x - k} ${k} ${x - k} ${k} ${x - r} 0 C${x - k} ${-k} ${x - k} ${-k} ${x} ${-r} Z" fill="${acento}"/>`;
  }
  cuerpo += '</g>';
  const lado = nombreEnArco ? 230 : 190;
  cuerpo += icono(d, C - lado / 2, C - lado / 2 - (nombreEnArco ? 0 : 40), lado, mono ?? tc.principal, mono ?? tc.acento);
  if (!nombreEnArco) {
    // Nombre muy largo: va derecho bajo el ícono, a lo ancho del círculo interior.
    const t = trazo(nombre, d.fuenteNombre, 700, 40, 0.06);
    const esc = Math.min(1, 300 / t.ancho);
    cuerpo += colocar(t, C - (t.ancho * esc) / 2, C + 120, tinta, esc);
  }
  return documento(C * 2, C * 2, cuerpo);
}

/* ═══════════════════════════ Ícono cuadrado (foto de perfil, favicon) ═══════════════════════════ */

function iconoApp(d: DatosLogo): string {
  const tc = tintas(d);
  const fondo = d.disposicion === 'sello' ? tc.insignia : d.disposicion === 'horizontal' ? tc.insignia : tc.insignia;
  const lado = d.disposicion === 'sello' ? 500 : 600;
  const x = (1024 - lado) / 2;
  let cuerpo = `<rect x="0" y="0" width="1024" height="1024" rx="232" fill="${fondo}"/>`;
  if (d.disposicion === 'sello') cuerpo += `<circle cx="512" cy="512" r="372" fill="none" stroke="#FFFFFF" stroke-width="20"/>`;
  if (d.disposicion === 'emblema') cuerpo += `<circle cx="512" cy="512" r="392" fill="${mezclarHex(fondo, '#FFFFFF', 0.1)}"/>`;
  cuerpo += `<g transform="translate(${x} ${x}) scale(${(lado / 120).toFixed(4)})">${siluetaDelDibujo(d, '#FFFFFF', d.disposicion === 'emblema' ? mezclarHex(fondo, '#FFFFFF', 0.1) : fondo)}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${cuerpo}</svg>`;
}

export function dibujarLogo(d: DatosLogo): SvgsLogo {
  if (d.disposicion === 'horizontal') return { color: horizontal(d, 'color'), blanco: horizontal(d, 'blanco'), icono: iconoApp(d) };
  if (d.disposicion === 'sello') return { color: sello(d, null), blanco: sello(d, '#FFFFFF'), icono: iconoApp(d) };
  return { color: emblema(d, null), blanco: emblema(d, '#FFFFFF'), icono: iconoApp(d) };
}
