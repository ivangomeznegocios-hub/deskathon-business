/**
 * Constructora P0 · Manual de marca de una página en PDF (`manual_marca`, carril E).
 * Usa `pdf-lib` + `@pdf-lib/fontkit` con las fuentes reales del catálogo (convertidas de WOFF a TTF),
 * incrusta los PNG del logo (color, blanco e ícono) y genera además una vista previa PNG nítida
 * para mostrarla directo en la ficha (web y panel de Deska).
 */
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { imagen } from '../../ia/tipos';
import {
  aclarar,
  asegurarContraste,
  contraste,
  esClaro,
  hexARgb,
  hexARgba,
  mezclarHex,
  oscurecer,
  sanearColoresKit,
  textoSobre,
} from '../../render/color';
import { leerFuenteTtf, resolverFuente, resolverFuenteCuerpo } from '../../render/fuentes';
import { renderizarArbolSatori, satoriDiv, satoriImg } from '../../render/plantillas';
import { svgAPng } from '../../render/svg';
import type { Constructora, ContextoConstruccion, KitMarca, ResultadoConstruccion } from '../../tipos';
import { giroDelNegocio, guardarMiniaturaMarca, nombreNegocio, nombreReal, pedidoDelDueno, queHaceNegocio, semillaDiseno, slugificar, vozNegocio } from './apoyo';
import { renderizarSvgsLogo, type ConceptoLogo } from './logo';

/** Corta entre palabras (para la vista previa): sin dejar "de", "y" o "para" colgando al final. */
function recortarPalabra(texto: string, max: number): string {
  const limpio = texto.replace(/\s+/g, ' ').trim();
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max - 1);
  const esp = corte.lastIndexOf(' ');
  const base = (esp > max * 0.5 ? corte.slice(0, esp) : corte).replace(/[.,;:\s]+$/, '').replace(/(\s+(de|del|la|las|el|los|lo|le|y|e|o|u|ni|no|a|al|en|con|sin|para|por|que|como|tu|tus|su|sus|un|una|mi|mis))+$/i, '');
  return `${base}…`;
}

/** Une las palabras de una frase corta con espacios que no se parten (para que no quede "con / cariño"). */
function juntas(frase: string): string {
  return frase.replace(/\s+/g, ' ');
}

function hexAPdfColor(hex: string) {
  const { r, g, b } = hexARgb(hex);
  return rgb(r / 255, g / 255, b / 255);
}

/** Limpia emojis o caracteres fuera de Latin-1/extensión básica para que `pdf-lib` jamás lance error de glifo. */
function limpiarParaPdf(texto: string, fuente: PDFFont): string {
  const normal = texto.replace(/\s+/g, ' ').trim();
  let salida = '';
  for (const ch of normal) {
    try {
      fuente.encodeText(ch);
      salida += ch;
    } catch {
      if (ch === '—' || ch === '–') salida += '-';
      else if (ch === '…') salida += '...';
      else if (ch === '“' || ch === '”') salida += '"';
      else if (ch === '‘' || ch === '’') salida += "'";
    }
  }
  return salida.trim();
}

function envolverLineas(
  texto: string,
  fuente: PDFFont,
  tamano: number,
  anchoMax: number,
  maxLineas: number,
): string[] {
  const limpio = limpiarParaPdf(texto, fuente);
  if (!limpio) return [];
  const palabras = limpio.split(' ');
  const lineas: string[] = [];
  let actual = '';

  for (const palabra of palabras) {
    const candidata = actual ? `${actual} ${palabra}` : palabra;
    if (fuente.widthOfTextAtSize(candidata, tamano) <= anchoMax) {
      actual = candidata;
    } else {
      if (actual) lineas.push(actual);
      actual = palabra;
      if (lineas.length >= maxLineas) break;
    }
  }
  if (actual && lineas.length < maxLineas) {
    lineas.push(actual);
  }
  if (lineas.length === maxLineas && palabras.length > 0 && lineas.join(' ').length < limpio.length) {
    // Se corta entre palabras (nunca a media palabra) y se avisa con "...".
    const quedan = lineas[maxLineas - 1].split(' ');
    while (quedan.length > 1 && fuente.widthOfTextAtSize(`${quedan.join(' ')}...`, tamano) > anchoMax) quedan.pop();
    lineas[maxLineas - 1] = `${quedan.join(' ').replace(/[.,;:\s]+$/, '').replace(/(\s+(de|del|la|las|el|los|lo|le|y|e|o|u|ni|no|a|al|en|con|sin|para|por|que|como|tu|tus|su|sus|un|una|mi|mis))+$/i, '')}...`;
  }
  return lineas;
}

/** Un renglón que cabe: baja la letra hasta `tamMin` y, si aun así no cabe, corta entre palabras con "...". */
function renglonQueCabe(texto: string, fuente: PDFFont, tamMax: number, tamMin: number, anchoMax: number): { texto: string; tam: number } {
  const limpio = limpiarParaPdf(texto, fuente);
  for (let tam = tamMax; tam >= tamMin; tam -= 0.25) {
    if (fuente.widthOfTextAtSize(limpio, tam) <= anchoMax) return { texto: limpio, tam };
  }
  const palabras = limpio.split(' ');
  while (palabras.length > 1) {
    palabras.pop();
    const t = `${palabras.join(' ').replace(/[.,;:]+$/, '')}...`;
    if (fuente.widthOfTextAtSize(t, tamMin) <= anchoMax) return { texto: t, tam: tamMin };
  }
  // Una sola palabra larguísima: se encoge hasta que quepa.
  const tam = Math.max(4, (tamMin * anchoMax) / Math.max(1, fuente.widthOfTextAtSize(limpio, tamMin)));
  return { texto: limpio, tam };
}

function dibujarBloqueTexto(
  pagina: PDFPage,
  texto: string,
  opts: {
    x: number;
    y: number;
    anchoMax: number;
    tamano: number;
    interlineado: number;
    maxLineas: number;
    fuente: PDFFont;
    color: string;
  },
): number {
  const lineas = envolverLineas(texto, opts.fuente, opts.tamano, opts.anchoMax, opts.maxLineas);
  const col = hexAPdfColor(opts.color);
  lineas.forEach((linea, idx) => {
    pagina.drawText(linea, {
      x: opts.x,
      y: opts.y - idx * opts.interlineado,
      size: opts.tamano,
      font: opts.fuente,
      color: col,
    });
  });
  return opts.y - lineas.length * opts.interlineado;
}

export async function obtenerPngsLogo(
  ctx: ContextoConstruccion,
  nombre: string,
  kit: KitMarca,
): Promise<{ color: Uint8Array; blanco: Uint8Array; icono: Uint8Array }> {
  const leerPng = async (id: string | null | undefined): Promise<Uint8Array | null> => {
    if (!id) return null;
    const archivo = await ctx.archivos.leer(id);
    if (!archivo || archivo.mime !== 'image/png' || archivo.bytes.byteLength < 100) return null;
    return archivo.bytes;
  };

  const [leidoColor, leidoBlanco, leidoIcono] = await Promise.all([
    leerPng(kit.logo.colorId),
    leerPng(kit.logo.blancoId),
    leerPng(kit.logo.iconoId),
  ]);

  if (leidoColor && leidoBlanco && leidoIcono) {
    return { color: leidoColor, blanco: leidoBlanco, icono: leidoIcono };
  }

  // Si no se pudieron leer los tres archivos, los tres se vuelven a dibujar del MISMO logo (el que eligió el dueño o,
  // si aún no elige, la primera propuesta, que es la que ya trae su marca): nunca un manual con el logo a color de
  // uno y el blanco o el ícono de otro.
  const guardado = ctx.otros.find((o) => o.tipo === 'logo')?.contenido as { conceptos?: ConceptoLogo[]; elegida?: string | null } | undefined;
  const conceptos = Array.isArray(guardado?.conceptos) ? guardado.conceptos.filter((x) => x && typeof x === 'object' && typeof x.id === 'string') : [];
  const delLogo = conceptos.find((x) => x.id === guardado?.elegida) ?? conceptos[0];
  if (delLogo) {
    try {
      const svgs = renderizarSvgsLogo(nombre, delLogo, kit);
      const [color, blanco, icono] = await Promise.all([svgAPng(svgs.color, 960), svgAPng(svgs.blanco, 960), svgAPng(svgs.icono, 512)]);
      return { color, blanco, icono };
    } catch {
      // Lo guardado no se pudo dibujar: sigue el respaldo de abajo.
    }
  }

  // Respaldo limpio a trazos si el manual corre antes de que exista cualquier propuesta de logo
  const giro = giroDelNegocio(ctx);
  const respaldoConcepto: ConceptoLogo = {
    id: 'a',
    titulo: 'Emblema',
    descripcion: 'Emblema con el dibujo de tu giro',
    disposicion: 'emblema',
    simbolo: giro.iconos[0],
    fuente: kit.tipografias.titulos,
    mayusculas: false,
    incluirSubtitulo: false,
  };
  const svgs = renderizarSvgsLogo(nombre, respaldoConcepto, kit);
  const [color, blanco, icono] = await Promise.all([
    leidoColor ? Promise.resolve(leidoColor) : svgAPng(kit.logo.svg || svgs.color, 960),
    leidoBlanco ? Promise.resolve(leidoBlanco) : svgAPng(svgs.blanco, 960),
    leidoIcono ? Promise.resolve(leidoIcono) : svgAPng(svgs.icono, 512),
  ]);
  return { color, blanco, icono };
}

interface DatosManual {
  nombre: string;
  eslogan: string;
  descripcionCorta: string;
  colores: { rol: string; nombre: string; hex: string; rgbTxt: string; uso: string }[];
  titulos: string;
  cuerpo: string;
  tono: string;
  comoHabla: string;
  palabrasSi: string[];
  palabrasNo: string[];
  reglas: string[];
  /** Acomodo del encabezado (cambia de un negocio a otro y al rehacer). Falta en manuales guardados antes: `banda`. */
  estilo?: EstiloManual;
}

/**
 * El encabezado del manual no es una maqueta idéntica con otros colores: cada negocio arranca con uno de tres
 * acomodos (banda oscura, banda de su color principal o encabezado claro con franja lateral), «Hazlo de nuevo» pasa
 * al siguiente y un pedido («más oscuro», «más sencillo», «más colorido») elige el que lo cumple.
 */
export type EstiloManual = 'banda' | 'color' | 'claro';
const ESTILOS_MANUAL: EstiloManual[] = ['banda', 'color', 'claro'];

export function estiloManual(ctx: ContextoConstruccion): EstiloManual {
  const pedido = pedidoDelDueno(ctx);
  if (/oscur|elegant|seri[oa]|sobri|formal/.test(pedido)) return 'banda';
  if (/clar[oa]|sencill|limpi|minimal|blanc|liger/.test(pedido)) return 'claro';
  if (/colorid|color|alegr|viv[oa]|llamativ|divertid/.test(pedido)) return 'color';
  return ESTILOS_MANUAL[semillaDiseno(ctx) % ESTILOS_MANUAL.length];
}

interface ColoresCabecera {
  fondo: string;
  nombre: string;
  eslogan: string;
  etiqueta: string;
  franja: string;
  lado: 'arriba' | 'abajo' | 'izquierda';
}

/** Colores del encabezado según su acomodo, con contraste comprobado. */
function coloresCabecera(estilo: EstiloManual | undefined, c: KitMarca['colores']): ColoresCabecera {
  const fondoOscuro = esClaro(c.secundario) ? oscurecer(c.primario, 0.55) : c.secundario;
  if (estilo === 'color') {
    let fondo = c.primario;
    for (let i = 0; i < 8 && contraste('#FFFFFF', fondo) < 4.5; i++) fondo = oscurecer(fondo, 0.12);
    return { fondo, nombre: '#FFFFFF', eslogan: mezclarHex('#FFFFFF', fondo, 0.12), etiqueta: mezclarHex('#FFFFFF', fondo, 0.22), franja: c.acento, lado: 'abajo' };
  }
  if (estilo === 'claro') {
    const fondo = mezclarHex(c.fondo, c.primario, 0.08);
    const nombre = asegurarContraste(c.secundario, fondo, 7);
    return {
      fondo,
      nombre,
      eslogan: asegurarContraste(mezclarHex(c.texto, fondo, 0.2), fondo, 4.5),
      etiqueta: asegurarContraste(c.primario, fondo, 4.5),
      franja: c.primario,
      lado: 'izquierda',
    };
  }
  return { fondo: fondoOscuro, nombre: '#FFFFFF', eslogan: '#E8E4E6', etiqueta: asegurarContraste(c.acento, fondoOscuro, 3.2), franja: c.acento, lado: 'arriba' };
}

/** Letras manuscritas (Pacifico, Caveat): sus colas bajan mucho y necesitan más aire debajo. */
function esManuscrita(familia: string): boolean {
  return resolverFuente(familia).estilo === 'manuscrita';
}

function recopilarDatosManual(ctx: ContextoConstruccion, kit: KitMarca): DatosManual {
  const nombre = nombreNegocio(ctx);
  const c = sanearColoresKit(kit.colores);

  // Recupera nombres bonitos de paleta o textos si ya existen en `ctx.otros`
  const otroPaleta = ctx.otros.find((o) => o.tipo === 'paleta')?.contenido as
    | { colores?: { rol?: string; nombre?: string; hex?: string; uso?: string }[] }
    | undefined;
  const otroTextos = ctx.otros.find((o) => o.tipo === 'textos_marca')?.contenido as
    | { eslogan?: string; descripcionCorta?: string; voz?: { comoHabla?: string } }
    | undefined;
  const voz = vozNegocio(ctx);

  const rolesBase: { rol: keyof KitMarca['colores']; etiqueta: string; usoDef: string }[] = [
    { rol: 'primario', etiqueta: 'Primario', usoDef: 'Botones y acentos' },
    { rol: 'secundario', etiqueta: 'Secundario', usoDef: 'Fondos con peso' },
    { rol: 'acento', etiqueta: 'Acento', usoDef: 'Detalles y avisos' },
    { rol: 'fondo', etiqueta: 'Fondo', usoDef: 'Lienzo general' },
    { rol: 'texto', etiqueta: 'Texto', usoDef: 'Lectura clara' },
  ];

  const colores = rolesBase.map(({ rol, etiqueta, usoDef }) => {
    const hex = c[rol];
    const { r, g, b } = hexARgb(hex);
    const encontrado = otroPaleta?.colores?.find((x) => x.rol === rol);
    return {
      rol: etiqueta,
      nombre: encontrado?.nombre || etiqueta,
      hex,
      rgbTxt: `RGB ${r}, ${g}, ${b}`,
      uso: encontrado?.uso || usoDef,
    };
  });

  const eslogan = kit.eslogan?.trim() || otroTextos?.eslogan?.trim() || voz.esloganes[0];
  const queHace = queHaceNegocio(ctx);
  const ciudad = ctx.negocio.ciudad?.trim();
  const descripcionCorta =
    otroTextos?.descripcionCorta?.trim() || [queHace ? `${queHace}${ciudad ? ` en ${ciudad}` : ''}.` : '', voz.oficio].filter(Boolean).join(' ');

  return {
    nombre,
    eslogan,
    descripcionCorta,
    colores,
    titulos: resolverFuente(kit.tipografias.titulos, 'Plus Jakarta Sans').familia,
    cuerpo: resolverFuenteCuerpo(kit.tipografias.cuerpo).familia,
    tono: kit.voz?.tono || voz.tono,
    comoHabla: otroTextos?.voz?.comoHabla?.trim() || voz.comoHabla,
    palabrasSi: (kit.voz?.palabrasSi?.length ? kit.voz.palabrasSi : voz.si).slice(0, 4),
    palabrasNo: (kit.voz?.palabrasNo?.length ? kit.voz.palabrasNo : voz.no).slice(0, 4),
    reglas: [
      'Usa el logo a color sobre fondos claros y el logo en blanco sobre fotos o fondos oscuros.',
      'Usa siempre los mismos 5 colores de tu paleta en redes, página, tarjetas e impresiones.',
      'Deja siempre espacio libre alrededor del logo; nunca lo estires, gires ni cambies de color.',
      'Usa el ícono cuadrado como foto de perfil en WhatsApp, Instagram, Facebook y Google.',
    ],
    estilo: estiloManual(ctx),
  };
}

async function construirPdfManual(
  datos: DatosManual,
  kit: KitMarca,
  logos: { color: Uint8Array; blanco: Uint8Array; icono: Uint8Array },
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(`Manual de marca - ${datos.nombre}`);
  pdf.setCreator('DeskANT');

  const W = 612;
  const H = 792;
  const M = 36;
  const anchoUtil = W - M * 2;
  const page = pdf.addPage([W, H]);

  const c = sanearColoresKit(kit.colores);
  const fondoOscuro = esClaro(c.secundario) ? oscurecer(c.primario, 0.55) : c.secundario;
  const tintaSobreFondo = textoSobre(c.fondo, [c.texto, '#1A1618'], 7.0);
  const acentoSobreFondo = asegurarContraste(c.primario, c.fondo, 4.5);

  const opcionesFuente = { subset: true, features: { liga: false, clig: false } };
  const [fTitBold, fCueReg, fCueBold, imgColor, imgBlanco, imgIcono] = await Promise.all([
    pdf.embedFont(leerFuenteTtf(datos.titulos, 700), opcionesFuente),
    pdf.embedFont(leerFuenteTtf(datos.cuerpo, 400), opcionesFuente),
    pdf.embedFont(leerFuenteTtf(datos.cuerpo, 700), opcionesFuente),
    pdf.embedPng(logos.color),
    pdf.embedPng(logos.blanco),
    pdf.embedPng(logos.icono),
  ]);

  // Fondo de página
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: hexAPdfColor(c.fondo) });

  // ── 1. Encabezado (y = 688..792) ──
  const altoCab = 104;
  const cab = coloresCabecera(datos.estilo, c);
  page.drawRectangle({ x: 0, y: H - altoCab, width: W, height: altoCab, color: hexAPdfColor(cab.fondo) });
  if (cab.lado === 'arriba') page.drawRectangle({ x: 0, y: H - 6, width: W, height: 6, color: hexAPdfColor(cab.franja) });
  else if (cab.lado === 'abajo') page.drawRectangle({ x: 0, y: H - altoCab, width: W, height: 6, color: hexAPdfColor(cab.franja) });
  else page.drawRectangle({ x: 0, y: H - altoCab, width: 8, height: altoCab, color: hexAPdfColor(cab.franja) });

  page.drawText(limpiarParaPdf('MANUAL DE MARCA · UNA PÁGINA', fCueBold), {
    x: M,
    y: H - 30,
    size: 8.5,
    font: fCueBold,
    color: hexAPdfColor(cab.etiqueta),
  });

  // El nombre completo, en un renglón que no choque con el ícono de la derecha (se encoge si es largo).
  const icoSize = 52;
  const nombreCabe = renglonQueCabe(datos.nombre, fTitBold, 25, 14, anchoUtil - icoSize - 24);
  page.drawText(nombreCabe.texto, {
    x: M,
    y: H - 62,
    size: nombreCabe.tam,
    font: fTitBold,
    color: hexAPdfColor(cab.nombre),
  });

  dibujarBloqueTexto(page, datos.eslogan, {
    x: M,
    y: H - 82,
    anchoMax: anchoUtil - 90,
    tamano: 10.5,
    interlineado: 13,
    maxLineas: 1,
    fuente: fCueReg,
    color: cab.eslogan,
  });

  // Mini ícono en cabecera derecha
  page.drawImage(imgIcono, {
    x: W - M - icoSize,
    y: H - altoCab + (altoCab - icoSize) / 2 - 2,
    width: icoSize,
    height: icoSize,
  });

  // Helper para título de sección
  const tituloSeccion = (texto: string, y: number) => {
    page.drawText(limpiarParaPdf(texto.toUpperCase(), fCueBold), {
      x: M,
      y,
      size: 9,
      font: fCueBold,
      color: hexAPdfColor(acentoSobreFondo),
    });
    page.drawLine({
      start: { x: M, y: y - 5 },
      end: { x: W - M, y: y - 5 },
      thickness: 0.75,
      color: hexAPdfColor(mezclarHex(c.fondo, c.primario, 0.25)),
    });
  };

  // Helper para ajustar imagen dentro de una caja manteniendo aspecto
  const dibujarAjustada = (
    img: Awaited<ReturnType<typeof pdf.embedPng>>,
    bx: number,
    by: number,
    bw: number,
    bh: number,
  ) => {
    const escala = Math.min(bw / img.width, bh / img.height);
    const dw = img.width * escala;
    const dh = img.height * escala;
    page.drawImage(img, {
      x: bx + (bw - dw) / 2,
      y: by + (bh - dh) / 2,
      width: dw,
      height: dh,
    });
  };

  // ── 2. Sección Logo (y = 540..670) ──
  tituloSeccion('1. Tu logo y sus versiones', 666);
  const gapLogo = 12;
  const wLogoColor = 200;
  const wLogoBlanco = 200;
  const wLogoIcono = anchoUtil - wLogoColor - wLogoBlanco - gapLogo * 2;
  const hCajaLogo = 96;
  const yCajaLogo = 556;

  // Caja color (clara)
  page.drawRectangle({
    x: M,
    y: yCajaLogo,
    width: wLogoColor,
    height: hCajaLogo,
    color: rgb(1, 1, 1),
    borderColor: hexAPdfColor(mezclarHex(c.fondo, tintaSobreFondo, 0.14)),
    borderWidth: 1,
  });
  dibujarAjustada(imgColor, M + 12, yCajaLogo + 18, wLogoColor - 24, hCajaLogo - 28);
  page.drawText('En color (fondos claros)', {
    x: M + 10,
    y: yCajaLogo + 6,
    size: 7.5,
    font: fCueBold,
    color: hexAPdfColor('#5A5255'),
  });

  // Caja blanco (oscura)
  const xBlanco = M + wLogoColor + gapLogo;
  page.drawRectangle({
    x: xBlanco,
    y: yCajaLogo,
    width: wLogoBlanco,
    height: hCajaLogo,
    color: hexAPdfColor(fondoOscuro),
  });
  dibujarAjustada(imgBlanco, xBlanco + 12, yCajaLogo + 18, wLogoBlanco - 24, hCajaLogo - 28);
  page.drawText('En blanco (fondos oscuros y fotos)', {
    x: xBlanco + 10,
    y: yCajaLogo + 6,
    size: 7.5,
    font: fCueBold,
    color: hexAPdfColor('#E4DDE0'),
  });

  // Caja ícono
  const xIco = xBlanco + wLogoBlanco + gapLogo;
  page.drawRectangle({
    x: xIco,
    y: yCajaLogo,
    width: wLogoIcono,
    height: hCajaLogo,
    color: hexAPdfColor(aclarar(c.primario, 0.92)),
    borderColor: hexAPdfColor(mezclarHex(c.fondo, c.primario, 0.2)),
    borderWidth: 1,
  });
  dibujarAjustada(imgIcono, xIco + 14, yCajaLogo + 20, wLogoIcono - 28, hCajaLogo - 30);
  page.drawText('Ícono (perfil)', {
    x: xIco + 10,
    y: yCajaLogo + 6,
    size: 7.5,
    font: fCueBold,
    color: hexAPdfColor(tintaSobreFondo),
  });

  // ── 3. Sección Paleta (y = 408..536) ──
  tituloSeccion('2. Paleta de colores', 534);
  const gapCol = 10;
  const wCol = (anchoUtil - gapCol * 4) / 5;
  const yCol = 414;
  const hCol = 106;

  datos.colores.forEach((col, i) => {
    const cx = M + i * (wCol + gapCol);
    page.drawRectangle({
      x: cx,
      y: yCol,
      width: wCol,
      height: hCol,
      color: rgb(1, 1, 1),
      borderColor: hexAPdfColor(mezclarHex(c.fondo, tintaSobreFondo, 0.14)),
      borderWidth: 0.8,
    });
    page.drawRectangle({
      x: cx,
      y: yCol + 52,
      width: wCol,
      height: 54,
      color: hexAPdfColor(col.hex),
    });
    const fgChip = textoSobre(col.hex, ['#FFFFFF', '#1A1618'], 4.5);
    page.drawText(limpiarParaPdf(col.hex, fCueBold), {
      x: cx + 7,
      y: yCol + 60,
      size: 9,
      font: fCueBold,
      color: hexAPdfColor(fgChip),
    });
    const nombreColor = renglonQueCabe(col.nombre, fCueBold, 8.5, 6.8, wCol - 14);
    page.drawText(nombreColor.texto, {
      x: cx + 7,
      y: yCol + 38,
      size: nombreColor.tam,
      font: fCueBold,
      color: hexAPdfColor('#1A1618'),
    });
    page.drawText(limpiarParaPdf(col.rgbTxt, fCueReg), {
      x: cx + 7,
      y: yCol + 26,
      size: 7,
      font: fCueReg,
      color: hexAPdfColor('#665E61'),
    });
    dibujarBloqueTexto(page, col.uso, {
      x: cx + 7,
      y: yCol + 15,
      anchoMax: wCol - 14,
      tamano: 6.8,
      interlineado: 8.5,
      maxLineas: 2,
      fuente: fCueReg,
      color: '#4F484B',
    });
  });

  // ── 4. Sección Tipografías (y = 286..394) ──
  tituloSeccion('3. Tipografías oficiales', 392);
  const gapTip = 14;
  const wTip = (anchoUtil - gapTip) / 2;
  const yTip = 290;
  const hTip = 88;

  // Títulos
  page.drawRectangle({
    x: M,
    y: yTip,
    width: wTip,
    height: hTip,
    color: rgb(1, 1, 1),
    borderColor: hexAPdfColor(mezclarHex(c.fondo, tintaSobreFondo, 0.14)),
    borderWidth: 0.8,
  });
  page.drawText(limpiarParaPdf(`TÍTULOS · ${datos.titulos}`, fCueBold), {
    x: M + 14,
    y: yTip + hTip - 18,
    size: 8,
    font: fCueBold,
    color: hexAPdfColor(acentoSobreFondo),
  });
  dibujarBloqueTexto(page, datos.eslogan, {
    x: M + 14,
    y: yTip + hTip - 40,
    anchoMax: wTip - 28,
    tamano: 15,
    interlineado: 18,
    maxLineas: 2,
    fuente: fTitBold,
    color: '#1A1618',
  });
  page.drawText(limpiarParaPdf('Aa Bb Cc Dd Ee Ññ Áéíóú 0123456789', fTitBold), {
    x: M + 14,
    y: yTip + 11,
    size: 9,
    font: fTitBold,
    color: hexAPdfColor('#665E61'),
  });

  // Cuerpo
  const xTip2 = M + wTip + gapTip;
  page.drawRectangle({
    x: xTip2,
    y: yTip,
    width: wTip,
    height: hTip,
    color: rgb(1, 1, 1),
    borderColor: hexAPdfColor(mezclarHex(c.fondo, tintaSobreFondo, 0.14)),
    borderWidth: 0.8,
  });
  page.drawText(limpiarParaPdf(`TEXTOS · ${datos.cuerpo}`, fCueBold), {
    x: xTip2 + 14,
    y: yTip + hTip - 18,
    size: 8,
    font: fCueBold,
    color: hexAPdfColor(acentoSobreFondo),
  });
  dibujarBloqueTexto(page, datos.descripcionCorta, {
    x: xTip2 + 14,
    y: yTip + hTip - 36,
    anchoMax: wTip - 28,
    tamano: 9.5,
    interlineado: 13,
    maxLineas: 3,
    fuente: fCueReg,
    color: '#1A1618',
  });
  page.drawText(limpiarParaPdf('Aa Bb Cc Dd Ee Ññ Áéíóú · Lectura limpia en celular', fCueReg), {
    x: xTip2 + 14,
    y: yTip + 11,
    size: 8,
    font: fCueReg,
    color: hexAPdfColor('#665E61'),
  });

  // ── 5. Voz de marca + Usos correctos (y = 66..270) ──
  tituloSeccion('4. Voz de marca y usos correctos', 268);
  const yColInf = 64;
  const hColInf = 190;

  // Columna izquierda: Voz
  page.drawRectangle({
    x: M,
    y: yColInf,
    width: wTip,
    height: hColInf,
    color: rgb(1, 1, 1),
    borderColor: hexAPdfColor(mezclarHex(c.fondo, tintaSobreFondo, 0.14)),
    borderWidth: 0.8,
  });
  page.drawText(limpiarParaPdf('CÓMO HABLA TU MARCA', fCueBold), {
    x: M + 14,
    y: yColInf + hColInf - 20,
    size: 8,
    font: fCueBold,
    color: hexAPdfColor(acentoSobreFondo),
  });
  let yCursor = dibujarBloqueTexto(page, `Tono: ${datos.tono}`, {
    x: M + 14,
    y: yColInf + hColInf - 38,
    anchoMax: wTip - 28,
    tamano: 9.5,
    interlineado: 13,
    maxLineas: 2,
    fuente: fCueBold,
    color: '#1A1618',
  });
  yCursor = dibujarBloqueTexto(page, datos.comoHabla, {
    x: M + 14,
    y: yCursor - 3,
    anchoMax: wTip - 28,
    tamano: 8.6,
    interlineado: 11.5,
    maxLineas: 3,
    fuente: fCueReg,
    color: '#3A3436',
  });
  yCursor -= 6;
  page.drawText(limpiarParaPdf('Palabras que SÍ van contigo:', fCueBold), {
    x: M + 14,
    y: yCursor,
    size: 8.5,
    font: fCueBold,
    color: hexAPdfColor('#166534'),
  });
  yCursor = dibujarBloqueTexto(page, datos.palabrasSi.map((p) => `"${p}"`).join('  ·  '), {
    x: M + 14,
    y: yCursor - 13,
    anchoMax: wTip - 28,
    tamano: 8.8,
    interlineado: 12,
    maxLineas: 1,
    fuente: fCueReg,
    color: '#2A2628',
  });
  yCursor -= 8;
  page.drawText(limpiarParaPdf('Palabras que conviene evitar:', fCueBold), {
    x: M + 14,
    y: yCursor,
    size: 8.5,
    font: fCueBold,
    color: hexAPdfColor('#991B1B'),
  });
  dibujarBloqueTexto(page, datos.palabrasNo.map((p) => `"${p}"`).join('  ·  '), {
    x: M + 14,
    y: yCursor - 13,
    anchoMax: wTip - 28,
    tamano: 8.8,
    interlineado: 12,
    maxLineas: 2,
    fuente: fCueReg,
    color: '#4F484B',
  });

  // Columna derecha: Usos correctos
  page.drawRectangle({
    x: xTip2,
    y: yColInf,
    width: wTip,
    height: hColInf,
    color: rgb(1, 1, 1),
    borderColor: hexAPdfColor(mezclarHex(c.fondo, tintaSobreFondo, 0.14)),
    borderWidth: 0.8,
  });
  page.drawText(limpiarParaPdf('REGLAS RÁPIDAS DE USO', fCueBold), {
    x: xTip2 + 14,
    y: yColInf + hColInf - 20,
    size: 8,
    font: fCueBold,
    color: hexAPdfColor(acentoSobreFondo),
  });
  let yRegla = yColInf + hColInf - 38;
  for (let i = 0; i < datos.reglas.length; i++) {
    page.drawCircle({
      x: xTip2 + 19,
      y: yRegla + 3,
      size: 3,
      color: hexAPdfColor(c.primario),
    });
    yRegla =
      dibujarBloqueTexto(page, datos.reglas[i], {
        x: xTip2 + 28,
        y: yRegla,
        anchoMax: wTip - 42,
        tamano: 8.8,
        interlineado: 12,
        maxLineas: 3,
        fuente: fCueReg,
        color: '#2A2628',
      }) - 9;
  }

  // ── 6. Pie de página ──
  page.drawLine({
    start: { x: M, y: 46 },
    end: { x: W - M, y: 46 },
    thickness: 0.6,
    color: hexAPdfColor(mezclarHex(c.fondo, tintaSobreFondo, 0.2)),
  });
  page.drawText(limpiarParaPdf(`${datos.nombre} · Manual de marca de una página`, fCueBold), {
    x: M,
    y: 31,
    size: 8,
    font: fCueBold,
    color: hexAPdfColor(tintaSobreFondo),
  });
  page.drawText(limpiarParaPdf('Listo para imprenta, letreros y redes', fCueReg), {
    x: W - M - fCueReg.widthOfTextAtSize('Listo para imprenta, letreros y redes', 7.5),
    y: 31,
    size: 7.5,
    font: fCueReg,
    color: hexAPdfColor('#665E61'),
  });

  return pdf.save();
}

/** Genera una imagen PNG de la misma página carta (1200×1553) para mostrar la vista previa en la ficha. */
async function construirVistaPreviaManualPng(
  datos: DatosManual,
  kit: KitMarca,
  logos: { color: Uint8Array; blanco: Uint8Array; icono: Uint8Array },
): Promise<Uint8Array> {
  const c = sanearColoresKit(kit.colores);
  const fondoOscuro = esClaro(c.secundario) ? oscurecer(c.primario, 0.55) : c.secundario;
  const cab = coloresCabecera(datos.estilo, c);
  const tinta = textoSobre(c.fondo, [c.texto, '#1A1618'], 7.0);
  const acento = asegurarContraste(c.primario, c.fondo, 4.5);

  const uriColor = `data:image/png;base64,${Buffer.from(logos.color).toString('base64')}`;
  const uriBlanco = `data:image/png;base64,${Buffer.from(logos.blanco).toString('base64')}`;
  const uriIcono = `data:image/png;base64,${Buffer.from(logos.icono).toString('base64')}`;

  const secTitulo = (t: string) =>
    satoriDiv(
      {
        width: '100%',
        paddingBottom: 8,
        borderBottom: `2px solid ${hexARgba(c.primario, 0.22)}`,
        fontFamily: datos.cuerpo,
        fontWeight: 700,
        fontSize: 16,
        letterSpacing: '0.09em',
        textTransform: 'uppercase',
        color: acento,
      },
      t,
    );

  const arbol = satoriDiv(
    {
      width: 1200,
      height: 1553,
      backgroundColor: c.fondo,
      flexDirection: 'column',
      justifyContent: 'space-between',
      overflow: 'hidden',
    },
    // Encabezado
    satoriDiv(
      {
        width: 1200,
        backgroundColor: cab.fondo,
        ...(cab.lado === 'arriba'
          ? { borderTop: `12px solid ${cab.franja}` }
          : cab.lado === 'abajo'
            ? { borderBottom: `12px solid ${cab.franja}` }
            : { borderLeft: `16px solid ${cab.franja}` }),
        paddingTop: 36,
        paddingBottom: 36,
        paddingLeft: 64,
        paddingRight: 64,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
      },
      satoriDiv(
        { flexDirection: 'column', gap: 8, maxWidth: 900 },
        satoriDiv(
          { fontFamily: datos.cuerpo, fontWeight: 700, fontSize: 15, letterSpacing: '0.12em', color: cab.etiqueta },
          'MANUAL DE MARCA · UNA PÁGINA',
        ),
        satoriDiv(
          { fontFamily: datos.titulos, fontWeight: 700, fontSize: datos.nombre.length > 34 ? 34 : datos.nombre.length > 24 ? 40 : 48, color: cab.nombre, lineHeight: esManuscrita(datos.titulos) ? 1.45 : 1.08 },
          datos.nombre,
        ),
        satoriDiv(
          { fontFamily: datos.cuerpo, fontSize: 20, color: cab.eslogan },
          recortarPalabra(datos.eslogan, 80),
        ),
      ),
      satoriImg(uriIcono, 102, 102, { objectFit: 'contain' }),
    ),
    // Cuerpo
    satoriDiv(
      {
        flex: 1,
        flexDirection: 'column',
        justifyContent: 'space-between',
        paddingTop: 34,
        paddingBottom: 28,
        paddingLeft: 64,
        paddingRight: 64,
        gap: 24,
      },
      // 1. Logo
      satoriDiv(
        { flexDirection: 'column', gap: 14 },
        secTitulo('1. Tu logo y sus versiones'),
        satoriDiv(
          { flexDirection: 'row', gap: 20, width: '100%' },
          satoriDiv(
            {
              flex: 1.4,
              height: 196,
              backgroundColor: '#FFFFFF',
              borderRadius: 16,
              border: `2px solid ${hexARgba(tinta, 0.12)}`,
              flexDirection: 'column',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: 16,
            },
            satoriImg(uriColor, 320, 130, { objectFit: 'contain' }),
            satoriDiv({ fontFamily: datos.cuerpo, fontWeight: 700, fontSize: 14, color: '#5A5255', alignSelf: 'flex-start' }, 'En color (fondos claros)'),
          ),
          satoriDiv(
            {
              flex: 1.4,
              height: 196,
              backgroundColor: fondoOscuro,
              borderRadius: 16,
              flexDirection: 'column',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: 16,
            },
            satoriImg(uriBlanco, 320, 130, { objectFit: 'contain' }),
            satoriDiv({ fontFamily: datos.cuerpo, fontWeight: 700, fontSize: 14, color: '#E4DDE0', alignSelf: 'flex-start' }, 'En blanco (fondos oscuros)'),
          ),
          satoriDiv(
            {
              flex: 0.9,
              height: 196,
              backgroundColor: aclarar(c.primario, 0.92),
              borderRadius: 16,
              border: `2px solid ${hexARgba(c.primario, 0.18)}`,
              flexDirection: 'column',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: 16,
            },
            satoriImg(uriIcono, 124, 124, { objectFit: 'contain' }),
            satoriDiv({ fontFamily: datos.cuerpo, fontWeight: 700, fontSize: 14, color: tinta, alignSelf: 'flex-start' }, 'Ícono (perfil)'),
          ),
        ),
      ),
      // 2. Paleta
      satoriDiv(
        { flexDirection: 'column', gap: 14 },
        secTitulo('2. Paleta de colores'),
        satoriDiv(
          { flexDirection: 'row', gap: 16, width: '100%' },
          ...datos.colores.map((col) => {
            const fgChip = textoSobre(col.hex, ['#FFFFFF', '#1A1618'], 4.5);
            return satoriDiv(
              {
                flex: 1,
                backgroundColor: '#FFFFFF',
                borderRadius: 16,
                overflow: 'hidden',
                border: `2px solid ${hexARgba(tinta, 0.1)}`,
                flexDirection: 'column',
              },
              satoriDiv(
                {
                  height: 108,
                  backgroundColor: col.hex,
                  padding: 14,
                  alignItems: 'flex-end',
                  justifyContent: 'flex-start',
                },
                satoriDiv({ fontFamily: datos.cuerpo, fontWeight: 700, fontSize: 18, color: fgChip }, col.hex),
              ),
              satoriDiv(
                { flexDirection: 'column', padding: 12, gap: 4 },
                satoriDiv({ fontFamily: datos.cuerpo, fontWeight: 700, fontSize: 15, color: '#1A1618', lineHeight: 1.2 }, recortarPalabra(col.nombre, 30)),
                satoriDiv({ fontFamily: datos.cuerpo, fontSize: 13, color: '#665E61' }, col.rgbTxt),
                satoriDiv({ fontFamily: datos.cuerpo, fontSize: 12, color: '#4F484B', lineHeight: 1.3 }, recortarPalabra(col.uso, 56)),
              ),
            );
          }),
        ),
      ),
      // 3. Tipografías
      satoriDiv(
        { flexDirection: 'column', gap: 14 },
        secTitulo('3. Tipografías oficiales'),
        satoriDiv(
          { flexDirection: 'row', gap: 20, width: '100%' },
          satoriDiv(
            {
              flex: 1,
              backgroundColor: '#FFFFFF',
              borderRadius: 16,
              border: `2px solid ${hexARgba(tinta, 0.1)}`,
              padding: 22,
              flexDirection: 'column',
              gap: 8,
            },
            satoriDiv({ fontFamily: datos.cuerpo, fontWeight: 700, fontSize: 14, color: acento }, `TÍTULOS · ${datos.titulos}`),
            satoriDiv({ fontFamily: datos.titulos, fontWeight: 700, fontSize: datos.eslogan.length > 40 ? 26 : 30, color: '#1A1618', lineHeight: 1.15 }, recortarPalabra(datos.eslogan, 64)),
            satoriDiv({ fontFamily: datos.titulos, fontSize: 16, color: '#665E61' }, 'Aa Bb Cc Dd Ee Ññ Áéíóú 0123456789'),
          ),
          satoriDiv(
            {
              flex: 1,
              backgroundColor: '#FFFFFF',
              borderRadius: 16,
              border: `2px solid ${hexARgba(tinta, 0.1)}`,
              padding: 22,
              flexDirection: 'column',
              gap: 8,
            },
            satoriDiv({ fontFamily: datos.cuerpo, fontWeight: 700, fontSize: 14, color: acento }, `TEXTOS · ${datos.cuerpo}`),
            satoriDiv({ fontFamily: datos.cuerpo, fontSize: datos.descripcionCorta.length > 110 ? 16 : 18, color: '#1A1618', lineHeight: 1.38 }, recortarPalabra(datos.descripcionCorta, 150)),
            satoriDiv({ fontFamily: datos.cuerpo, fontSize: 15, color: '#665E61' }, 'Aa Bb Cc Dd Ee Ññ Áéíóú · Lectura limpia en celular'),
          ),
        ),
      ),
      // 4. Voz y usos
      satoriDiv(
        { flexDirection: 'column', gap: 14 },
        secTitulo('4. Voz de marca y usos correctos'),
        satoriDiv(
          { flexDirection: 'row', gap: 20, width: '100%' },
          satoriDiv(
            {
              flex: 1,
              backgroundColor: '#FFFFFF',
              borderRadius: 16,
              border: `2px solid ${hexARgba(tinta, 0.1)}`,
              padding: 22,
              flexDirection: 'column',
              gap: 10,
            },
            satoriDiv({ fontFamily: datos.cuerpo, fontWeight: 700, fontSize: 14, color: acento }, 'CÓMO HABLA TU MARCA'),
            satoriDiv({ fontFamily: datos.cuerpo, fontWeight: 700, fontSize: 17, color: '#1A1618', lineHeight: 1.35 }, `Tono: ${recortarPalabra(datos.tono, 110)}`),
            satoriDiv({ fontFamily: datos.cuerpo, fontSize: 15, color: '#3A3436', lineHeight: 1.4 }, recortarPalabra(datos.comoHabla, 190)),
            // Cada palabra o frase entre comillas se queda junta (no se parte "con / cariño" entre renglones).
            satoriDiv({ fontFamily: datos.cuerpo, fontWeight: 700, fontSize: 15, color: '#166534', lineHeight: 1.35 }, `Sí usar: ${datos.palabrasSi.map((p) => `"${juntas(p)}"`).join(' · ')}`),
            satoriDiv({ fontFamily: datos.cuerpo, fontWeight: 700, fontSize: 15, color: '#991B1B', lineHeight: 1.35 }, `Mejor evitar: ${datos.palabrasNo.map((p) => `"${juntas(p)}"`).join(' · ')}`),
          ),
          satoriDiv(
            {
              flex: 1,
              backgroundColor: '#FFFFFF',
              borderRadius: 16,
              border: `2px solid ${hexARgba(tinta, 0.1)}`,
              padding: 22,
              flexDirection: 'column',
              gap: 10,
            },
            satoriDiv({ fontFamily: datos.cuerpo, fontWeight: 700, fontSize: 14, color: acento }, 'REGLAS RÁPIDAS DE USO'),
            ...datos.reglas.map((regla) =>
              satoriDiv(
                { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
                satoriDiv({ width: 8, height: 8, borderRadius: 99, backgroundColor: c.primario, marginTop: 7, flexShrink: 0 }),
                satoriDiv({ fontFamily: datos.cuerpo, fontSize: 15, color: '#2A2628', lineHeight: 1.35 }, regla),
              ),
            ),
          ),
        ),
      ),
    ),
    // Pie
    satoriDiv(
      {
        width: 1200,
        paddingTop: 14,
        paddingBottom: 22,
        paddingLeft: 64,
        paddingRight: 64,
        borderTop: `1px solid ${hexARgba(tinta, 0.18)}`,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
      },
      satoriDiv({ fontFamily: datos.cuerpo, fontWeight: 700, fontSize: 15, color: tinta }, `${datos.nombre} · Manual de marca de una página`),
      satoriDiv({ fontFamily: datos.cuerpo, fontSize: 14, color: '#665E61' }, 'Listo para imprenta, letreros y redes'),
    ),
  );

  return renderizarArbolSatori(arbol, 1200, 1553, [datos.titulos, datos.cuerpo], 'png');
}

/** Sin nombre no hay logo, y el manual empieza por el logo: se pide el nombre en vez de inventar uno. */
async function manualSinNombre(ctx: ContextoConstruccion): Promise<ResultadoConstruccion> {
  const miniatura = await guardarMiniaturaMarca(ctx, {
    nombreArchivo: 'miniatura-manual-sin-nombre.png',
    kit: ctx.kit,
    etiqueta: '1 página',
    titulo: 'Manual de marca',
    barrasColores: [ctx.kit.colores.primario, ctx.kit.colores.secundario, ctx.kit.colores.acento],
  });
  return {
    titulo: 'Tu manual, en cuanto tenga nombre',
    contenido: null,
    vista: [
      {
        tipo: 'aviso',
        tono: 'info',
        texto: 'Tu manual junta tu logo, tus colores y tu forma de hablar. En cuanto me digas cómo se llama tu negocio, te dibujo el logo y te armo el manual completo.',
      },
    ],
    archivos: [],
    miniatura,
    salidas: { descargar: false, conectar: 'no' },
    // La pregunta del nombre ya la hace el logo (el manual va después): no se repite en la plática.
  };
}

export const construirManualMarca: Constructora = async (ctx): Promise<ResultadoConstruccion> => {
  await ctx.avance('Juntando tu logo y colores…', 0.2);
  if (!nombreReal(ctx)) return manualSinNombre(ctx);

  const nombre = nombreNegocio(ctx);
  const slug = slugificar(nombre);
  const kit = ctx.kit;
  const datos = recopilarDatosManual(ctx, kit);
  const logos = await obtenerPngsLogo(ctx, nombre, kit);

  await ctx.avance('Armando tu manual en PDF…', 0.55);

  const [pdfBytes, vistaPngBytes] = await Promise.all([
    construirPdfManual(datos, kit, logos),
    construirVistaPreviaManualPng(datos, kit, logos),
  ]);

  await ctx.avance('Guardando tu manual…', 0.85);

  const [pdfRef, vistaRef, miniatura] = await Promise.all([
    ctx.archivos.guardar({
      nombre: `manual-de-marca-${slug}.pdf`,
      mime: 'application/pdf',
      bytes: pdfBytes,
      origen: 'generado',
    }),
    ctx.archivos.guardar({
      nombre: `manual-de-marca-${slug}-vista.png`,
      mime: 'image/png',
      bytes: vistaPngBytes,
      origen: 'generado',
    }),
    guardarMiniaturaMarca(ctx, {
      nombreArchivo: 'miniatura-manual.png',
      kit,
      etiqueta: '1 página',
      titulo: 'Manual de marca',
      barrasColores: datos.colores.map((c) => c.hex),
    }),
  ]);

  return {
    titulo: 'Tu manual de marca',
    contenido: datos,
    vista: [
      {
        tipo: 'imagen',
        titulo: 'Tu manual de una página',
        url: vistaRef.url,
        alt: `Vista previa del manual de marca de ${nombre}`,
        fondo: 'claro',
      },
      {
        tipo: 'archivo',
        titulo: 'Tu manual, listo para imprimir o mandar',
        archivo: pdfRef,
        vistaUrl: vistaRef.url,
      },
      {
        tipo: 'texto',
        texto: 'Mándaselo a quien te diseñe un letrero, cajas, tarjetas o anuncios para que tu negocio se vea siempre igual de cuidado.',
      },
    ],
    archivos: [pdfRef, vistaRef],
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    inspeccion: {
      rubrica: [
        'Manual completo en una sola página: logo (color, blanco e ícono), paleta con HEX y RGB, tipografías, voz de marca y reglas de uso.',
        'Todos los textos se leen sin encimarse ni cortarse, con acentos y ñ correctos.',
        'Coincide exactamente con los colores, fuentes y nombre del negocio.',
      ].join('\n'),
      material: [imagen(vistaPngBytes, 'image/png')],
    },
  };
};
