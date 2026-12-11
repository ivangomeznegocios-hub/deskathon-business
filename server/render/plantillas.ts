/**
 * Motor de plantillas de marca (carril E).
 * Compone imágenes de diseño editorial con `satori` + `@resvg/resvg-wasm` + `jpeg-js`
 * en los 5 formatos del contrato, guiado por `KitMarca`.
 */
import satori from 'satori';
import type { FormatoImagen, ImagenCompuesta, KitMarca, PeticionPlantilla } from '../tipos';
import {
  aclarar,
  asegurarContraste,
  contraste,
  esClaro,
  hexARgba,
  mezclarHex,
  oscurecer,
  sanearColoresKit,
  textoSobre,
} from './color';
import { cargarFuentesSatori, resolverFuente, resolverFuenteCuerpo } from './fuentes';
import { svgAJpeg, svgAPng } from './svg';

export const DIMENSIONES_FORMATO: Record<FormatoImagen, { ancho: number; alto: number }> = {
  cuadrado: { ancho: 1080, alto: 1080 },
  vertical: { ancho: 1080, alto: 1350 },
  historia: { ancho: 1080, alto: 1920 },
  horizontal: { ancho: 1200, alto: 628 },
  portada: { ancho: 1640, alto: 624 },
};

export interface InfoPlantilla {
  nombre: string;
  descripcion: string;
}

export const LISTA_PLANTILLAS: InfoPlantilla[] = [
  { nombre: 'foto_franja', descripcion: 'Foto a sangre con franja degradada de color y texto de alto impacto.' },
  { nombre: 'foto_marco', descripcion: 'Foto enmarcada con aire editorial sobre el lienzo de la marca.' },
  { nombre: 'cita', descripcion: 'Cita o testimonio destacado con tipografía protagonista y firma.' },
  { nombre: 'tip', descripcion: 'Consejo práctico o guía rápida con bloque estructurado y fácil de leer.' },
  { nombre: 'promocion', descripcion: 'Anuncio promocional con contraste fuerte, etiqueta y llamado claro.' },
  { nombre: 'antes_despues', descripcion: 'Comparativa o transformación en dos bloques equilibrados.' },
  { nombre: 'fecha_horario', descripcion: 'Aviso de fecha, agenda o horario con tarjeta destacada.' },
  { nombre: 'tipografia', descripcion: 'Composición puramente tipográfica sobre color de marca y formas geométricas.' },
];

type Estilo = Record<string, string | number | undefined>;
type Hijo = NodoSatori | string | number | false | null | undefined;
interface NodoSatori {
  type: string;
  props: Record<string, unknown>;
}

function div(style: Estilo, ...hijos: Hijo[]): NodoSatori {
  const limpios = hijos.flat().filter((c): c is NodoSatori | string | number => c !== false && c !== null && c !== undefined);
  const props: Record<string, unknown> = {
    style: { display: 'flex', boxSizing: 'border-box', ...style },
  };
  if (limpios.length === 1) props.children = limpios[0];
  else if (limpios.length > 1) props.children = limpios;
  return { type: 'div', props };
}

/** Si un color de marca es intenso pero le falta un poco para contrastar con blanco, lo oscurece suavemente. */
function fondoParaBlanco(hex: string): { bg: string; fg: string } {
  if (contraste('#FFFFFF', hex) >= 4.5) return { bg: hex, fg: '#FFFFFF' };
  if (!esClaro(hex)) {
    for (let paso = 1; paso <= 8; paso++) {
      const candidato = oscurecer(hex, paso * 0.06);
      if (contraste('#FFFFFF', candidato) >= 4.6) return { bg: candidato, fg: '#FFFFFF' };
    }
  }
  return { bg: hex, fg: textoSobre(hex, ['#FFFFFF', '#1A1618'], 4.5) };
}

function img(src: string, width: number, height: number, style: Estilo = {}): NodoSatori {
  const esContain = style.objectFit === 'contain';
  return {
    type: 'img',
    props: {
      src,
      width,
      height,
      style: { width, height, ...style, objectFit: esContain ? 'contain' : 'fill' },
    },
  };
}

/**
 * Reemplaza `preserveAspectRatio="none"` por `"xMidYMid slice"` en imágenes de foto
 * para lograr un recorte tipo `cover` nativo en `@resvg/resvg-wasm` sin el recorte
 * defectuoso de coordenadas negativas cuando la foto tiene otra proporción.
 */
function aplicarCoverNativo(svg: string, fotoUri: string | null): string {
  if (!fotoUri) return svg;
  return svg.replace(/<image\b[^>]*>/g, (tag) => {
    if (!tag.includes(fotoUri)) return tag;
    return tag.replace('preserveAspectRatio="none"', 'preserveAspectRatio="xMidYMid slice"');
  });
}

function recortar(texto: string | undefined, max: number): string {
  if (!texto) return '';
  const limpio = texto.replace(/\s+/g, ' ').trim();
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max - 1);
  const espacio = corte.lastIndexOf(' ');
  return `${espacio > max * 0.55 ? corte.slice(0, espacio) : corte}...`;
}

function tamanoAdaptable(texto: string, base: number, min: number, refChars: number): number {
  const largo = Math.max(1, texto.trim().length);
  if (largo <= refChars) return Math.round(base);
  const factor = Math.sqrt(refChars / largo);
  return Math.round(Math.max(min, base * Math.max(0.54, factor)));
}

function iniciales(nombre: string): string {
  const palabras = nombre
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0 && !/^(de|la|el|los|las|y|en|del)$/i.test(p));
  if (palabras.length === 0) return nombre.slice(0, 2).toUpperCase() || 'M';
  if (palabras.length === 1) return palabras[0].slice(0, 2).toUpperCase();
  return `${palabras[0][0]}${palabras[1][0]}`.toUpperCase();
}

function detectarMimeFoto(bytes: Uint8Array, sugerido?: string): string {
  if (sugerido && /^image\/(png|jpeg|jpg|webp|gif)$/i.test(sugerido)) {
    return sugerido.toLowerCase() === 'image/jpg' ? 'image/jpeg' : sugerido.toLowerCase();
  }
  if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'image/png';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  return 'image/jpeg';
}

function bytesADataUri(bytes: Uint8Array, mime: string): string {
  return `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
}

const cacheLogoPng = new Map<string, string>();

async function logoSvgADataUri(svg: string | null | undefined): Promise<string | null> {
  if (!svg || !svg.includes('<svg')) return null;
  const existente = cacheLogoPng.get(svg);
  if (existente) return existente;
  try {
    const png = await svgAPng(svg, 360);
    const uri = bytesADataUri(png, 'image/png');
    if (cacheLogoPng.size > 60) {
      const primero = cacheLogoPng.keys().next().value;
      if (primero) cacheLogoPng.delete(primero);
    }
    cacheLogoPng.set(svg, uri);
    return uri;
  } catch {
    return null;
  }
}

interface PaletaTrabajo {
  primario: string;
  secundario: string;
  acento: string;
  fondo: string;
  texto: string;
  tintaClara: string;
  tintaOscura: string;
  superficieSuave: string;
  superficieOscura: string;
}

function prepararPaleta(kit: KitMarca): PaletaTrabajo {
  const c = sanearColoresKit(kit.colores);
  const superficieOscura = esClaro(c.secundario) ? oscurecer(c.primario, 0.55) : c.secundario;
  const superficieSuave = mezclarHex(c.fondo, c.primario, 0.08);
  return {
    ...c,
    tintaClara: '#FFFFFF',
    tintaOscura: asegurarContraste(c.texto, c.fondo, 7.0),
    superficieSuave,
    superficieOscura,
  };
}

interface ContextoRender {
  ancho: number;
  alto: number;
  formato: FormatoImagen;
  esAncho: boolean;
  esHistoria: boolean;
  esVertical: boolean;
  padX: number;
  padTop: number;
  padBottom: number;
  escala: number;
  paleta: PaletaTrabajo;
  fuenteTitulos: string;
  fuenteCuerpo: string;
  nombre: string;
  eslogan: string;
  titulo: string;
  texto: string;
  etiqueta: string;
  llamada: string;
  fotoUri: string | null;
  logoUri: string | null;
  variante: number;
}

function pildora(texto: string, bg: string, fg: string, escala: number, fuente = 'Plus Jakarta Sans'): NodoSatori {
  return div(
    {
      alignSelf: 'flex-start',
      alignItems: 'center',
      paddingTop: Math.round(10 * escala),
      paddingBottom: Math.round(10 * escala),
      paddingLeft: Math.round(22 * escala),
      paddingRight: Math.round(22 * escala),
      borderRadius: 999,
      backgroundColor: bg,
      color: fg,
      fontFamily: fuente,
      fontSize: Math.round(20 * escala),
      fontWeight: 700,
      letterSpacing: '0.07em',
      textTransform: 'uppercase',
    },
    recortar(texto, 30),
  );
}

function botonCta(texto: string, bg: string, fg: string, escala: number, fuente = 'Plus Jakarta Sans'): NodoSatori {
  const dot = Math.round(10 * escala);
  return div(
    {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: Math.round(12 * escala),
      paddingTop: Math.round(15 * escala),
      paddingBottom: Math.round(15 * escala),
      paddingLeft: Math.round(28 * escala),
      paddingRight: Math.round(28 * escala),
      borderRadius: 999,
      backgroundColor: bg,
      color: fg,
      fontFamily: fuente,
      fontSize: Math.round(24 * escala),
      fontWeight: 700,
      boxShadow: '0 10px 24px rgba(0,0,0,0.16)',
    },
    div({ width: dot, height: dot, borderRadius: 999, backgroundColor: fg, opacity: 0.85 }),
    recortar(texto, 40),
  );
}

function marcaFirma(c: ContextoRender, fondoSobre: string, tamano: 'normal' | 'chico' = 'normal'): NodoSatori {
  const k = tamano === 'chico' ? 0.84 : 1;
  const fg = textoSobre(fondoSobre, [c.paleta.tintaOscura, c.paleta.fondo, '#FFFFFF'], 4.5);
  const esFondoOscuro = !esClaro(fondoSobre);
  const badgeBg = esFondoOscuro ? c.paleta.acento : c.paleta.primario;
  const badgeFg = textoSobre(badgeBg, ['#FFFFFF', c.paleta.tintaOscura], 4.5);

  if (c.logoUri) {
    const hImg = Math.round(68 * c.escala * k);
    const wImg = Math.round(196 * c.escala * k);
    return div(
      {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Math.round(14 * c.escala * k),
      },
      div(
        {
          paddingTop: Math.round(10 * c.escala * k),
          paddingBottom: Math.round(10 * c.escala * k),
          paddingLeft: Math.round(18 * c.escala * k),
          paddingRight: Math.round(18 * c.escala * k),
          borderRadius: Math.round(16 * c.escala),
          backgroundColor: esFondoOscuro ? hexARgba('#FFFFFF', 0.96) : hexARgba('#FFFFFF', 0.92),
          border: `1px solid ${hexARgba(c.paleta.primario, 0.18)}`,
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 6px 18px rgba(0,0,0,0.08)',
        },
        img(c.logoUri, wImg, hImg, { objectFit: 'contain' }),
      ),
    );
  }

  const radio = Math.round(44 * c.escala * k);
  const nombreCorto = recortar(c.nombre, tamano === 'chico' ? 24 : 32);
  return div(
    {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Math.round(14 * c.escala * k),
      maxWidth: Math.round(c.ancho * 0.56),
    },
    div(
      {
        width: radio,
        height: radio,
        flexShrink: 0,
        borderRadius: Math.round(12 * c.escala * k),
        backgroundColor: badgeBg,
        color: badgeFg,
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: c.fuenteTitulos,
        fontWeight: 700,
        fontSize: Math.round(20 * c.escala * k),
      },
      iniciales(c.nombre),
    ),
    div(
      {
        flexDirection: 'column',
        justifyContent: 'center',
      },
      div(
        {
          fontFamily: c.fuenteTitulos,
          fontWeight: 700,
          fontSize: Math.round(23 * c.escala * k),
          color: fg,
          lineHeight: 1.12,
        },
        nombreCorto,
      ),
      c.eslogan && !c.esAncho && tamano !== 'chico'
        ? div(
            {
              fontFamily: c.fuenteCuerpo,
              fontWeight: 400,
              fontSize: Math.round(15 * c.escala * k),
              color: fg,
              opacity: 0.78,
              marginTop: 2,
            },
            recortar(c.eslogan, 42),
          )
        : null,
    ),
  );
}

/** Fondo decorativo abstracto cuando una plantilla con foto se pide sin foto. */
function fondoDegradadoMarca(c: ContextoRender): NodoSatori {
  const baseA = c.variante % 2 === 0 ? c.paleta.primario : c.paleta.superficieOscura;
  const baseB = c.variante % 2 === 0 ? oscurecer(c.paleta.primario, 0.45) : oscurecer(c.paleta.primario, 0.25);
  return div(
    {
      position: 'absolute',
      top: 0,
      left: 0,
      width: c.ancho,
      height: c.alto,
      backgroundImage: `linear-gradient(135deg, ${baseA} 0%, ${baseB} 100%)`,
    },
    div({
      position: 'absolute',
      top: -Math.round(c.alto * 0.14),
      right: -Math.round(c.ancho * 0.1),
      width: Math.round(c.ancho * 0.62),
      height: Math.round(c.ancho * 0.62),
      borderRadius: 9999,
      backgroundColor: c.paleta.acento,
      opacity: 0.22,
    }),
    div({
      position: 'absolute',
      bottom: -Math.round(c.alto * 0.16),
      left: -Math.round(c.ancho * 0.12),
      width: Math.round(c.ancho * 0.55),
      height: Math.round(c.ancho * 0.55),
      borderRadius: 9999,
      backgroundColor: '#FFFFFF',
      opacity: 0.08,
    }),
  );
}

/* ═══════════════════════════ 1. foto_franja ═══════════════════════════ */

function plantillaFotoFranja(c: ContextoRender): NodoSatori {
  const arriba = c.variante % 2 === 1 && !c.esAncho;
  const tintaFondo = oscurecer(c.paleta.superficieOscura, 0.35);
  const textoColor = '#FFFFFF';
  const acentoFg = textoSobre(c.paleta.acento, ['#FFFFFF', c.paleta.tintaOscura], 4.5);
  const gradiente = c.esAncho
    ? `linear-gradient(90deg, ${hexARgba(tintaFondo, 0.92)} 0%, ${hexARgba(tintaFondo, 0.78)} 56%, ${hexARgba(tintaFondo, 0.24)} 100%)`
    : arriba
      ? `linear-gradient(180deg, ${hexARgba(tintaFondo, 0.92)} 0%, ${hexARgba(tintaFondo, 0.72)} 48%, ${hexARgba(tintaFondo, 0.2)} 100%)`
      : `linear-gradient(180deg, ${hexARgba(tintaFondo, 0.18)} 0%, ${hexARgba(tintaFondo, 0.48)} 42%, ${hexARgba(tintaFondo, 0.94)} 100%)`;

  const tamTit = tamanoAdaptable(c.titulo, (c.esAncho ? 54 : 74) * c.escala, 34 * c.escala, c.esAncho ? 24 : 26);
  const tamTxt = tamanoAdaptable(c.texto, (c.esAncho ? 24 : 30) * c.escala, 18 * c.escala, 70);

  const bloqueTexto = div(
    {
      flexDirection: 'column',
      gap: Math.round(18 * c.escala),
      maxWidth: c.esAncho ? Math.round(c.ancho * 0.62) : '100%',
    },
    c.etiqueta ? pildora(c.etiqueta, c.paleta.acento, acentoFg, c.escala, c.fuenteCuerpo) : null,
    div(
      {
        fontFamily: c.fuenteTitulos,
        fontWeight: 700,
        fontSize: tamTit,
        lineHeight: 1.08,
        color: textoColor,
      },
      recortar(c.titulo, 90),
    ),
    c.texto
      ? div(
          {
            fontFamily: c.fuenteCuerpo,
            fontWeight: 400,
            fontSize: tamTxt,
            lineHeight: 1.38,
            color: hexARgba('#FFFFFF', 0.92),
          },
          recortar(c.texto, 160),
        )
      : null,
    c.llamada ? div({ marginTop: Math.round(8 * c.escala) }, botonCta(c.llamada, c.paleta.acento, acentoFg, c.escala, c.fuenteCuerpo)) : null,
  );

  return div(
    {
      position: 'relative',
      width: c.ancho,
      height: c.alto,
      backgroundColor: tintaFondo,
      overflow: 'hidden',
    },
    c.fotoUri ? img(c.fotoUri, c.ancho, c.alto, { position: 'absolute', top: 0, left: 0 }) : fondoDegradadoMarca(c),
    div({
      position: 'absolute',
      top: 0,
      left: 0,
      width: c.ancho,
      height: c.alto,
      backgroundImage: gradiente,
    }),
    // Franja fina superior de color de marca
    div({
      position: 'absolute',
      top: 0,
      left: 0,
      width: c.ancho,
      height: Math.round(12 * c.escala),
      backgroundColor: c.paleta.primario,
    }),
    div(
      {
        position: 'relative',
        width: c.ancho,
        height: c.alto,
        flexDirection: 'column',
        justifyContent: 'space-between',
        paddingTop: c.padTop,
        paddingBottom: c.padBottom,
        paddingLeft: c.padX,
        paddingRight: c.padX,
      },
      arriba ? bloqueTexto : div({ justifyContent: 'space-between', alignItems: 'center', width: '100%' }, marcaFirma(c, tintaFondo)),
      arriba ? div({ justifyContent: 'space-between', alignItems: 'center', width: '100%' }, marcaFirma(c, tintaFondo)) : bloqueTexto,
    ),
  );
}

/* ═══════════════════════════ 2. foto_marco ═══════════════════════════ */

function plantillaFotoMarco(c: ContextoRender): NodoSatori {
  const modoOscuro = c.variante % 2 === 1;
  const fondo = modoOscuro ? c.paleta.superficieOscura : c.paleta.fondo;
  const fg = textoSobre(fondo, [c.paleta.tintaOscura, '#FFFFFF'], 4.5);
  const tagPar = modoOscuro
    ? { bg: c.paleta.acento, fg: textoSobre(c.paleta.acento, ['#FFFFFF', c.paleta.tintaOscura], 4.5) }
    : fondoParaBlanco(c.paleta.primario);
  const tagBg = tagPar.bg;
  const tagFg = tagPar.fg;
  const marcoBorde = modoOscuro ? hexARgba('#FFFFFF', 0.2) : hexARgba(c.paleta.primario, 0.22);

  if (c.esAncho) {
    const anchoFoto = Math.round(c.ancho * 0.4);
    const altoFoto = c.alto - c.padTop - c.padBottom;
    const tamTit = tamanoAdaptable(c.titulo, 44 * c.escala, 28 * c.escala, 26);
    const tamTxt = tamanoAdaptable(c.texto, 21 * c.escala, 16 * c.escala, 80);

    return div(
      {
        position: 'relative',
        width: c.ancho,
        height: c.alto,
        backgroundColor: fondo,
        flexDirection: 'row',
        alignItems: 'stretch',
        paddingTop: c.padTop,
        paddingBottom: c.padBottom,
        paddingLeft: c.padX,
        paddingRight: c.padX,
        gap: Math.round(40 * c.escala),
        overflow: 'hidden',
      },
      div(
        {
          flex: 1,
          flexDirection: 'column',
          justifyContent: 'space-between',
        },
        marcaFirma(c, fondo, 'chico'),
        div(
          { flexDirection: 'column', gap: Math.round(14 * c.escala) },
          c.etiqueta ? pildora(c.etiqueta, tagBg, tagFg, c.escala * 0.9, c.fuenteCuerpo) : null,
          div(
            { fontFamily: c.fuenteTitulos, fontWeight: 700, fontSize: tamTit, lineHeight: 1.08, color: fg },
            recortar(c.titulo, 80),
          ),
          c.texto
            ? div(
                { fontFamily: c.fuenteCuerpo, fontSize: tamTxt, lineHeight: 1.38, color: fg, opacity: 0.86 },
                recortar(c.texto, 130),
              )
            : null,
        ),
        c.llamada ? botonCta(c.llamada, tagBg, tagFg, c.escala * 0.88, c.fuenteCuerpo) : div({ height: 6, width: 88, borderRadius: 4, backgroundColor: c.paleta.acento }),
      ),
      div(
        {
          width: anchoFoto,
          height: altoFoto,
          flexShrink: 0,
          borderRadius: Math.round(28 * c.escala),
          overflow: 'hidden',
          border: `4px solid ${marcoBorde}`,
          boxShadow: '0 22px 48px rgba(0,0,0,0.18)',
          position: 'relative',
          backgroundColor: c.paleta.primario,
        },
        c.fotoUri
          ? img(c.fotoUri, anchoFoto, altoFoto)
          : div(
              {
                width: anchoFoto,
                height: altoFoto,
                backgroundImage: `linear-gradient(135deg, ${c.paleta.primario}, ${c.paleta.acento})`,
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: c.fuenteTitulos,
                fontWeight: 700,
                fontSize: Math.round(110 * c.escala),
                color: textoSobre(c.paleta.primario, ['#FFFFFF', c.paleta.tintaOscura], 4.5),
                opacity: 0.9,
              },
              iniciales(c.nombre),
            ),
      ),
    );
  }

  const anchoFoto = c.ancho - c.padX * 2;
  const altoFoto = Math.round(c.alto * (c.esHistoria ? 0.42 : c.esVertical ? 0.45 : 0.42));
  const tamTit = tamanoAdaptable(c.titulo, 54 * c.escala, 30 * c.escala, 26);
  const tamTxt = tamanoAdaptable(c.texto, 25 * c.escala, 18 * c.escala, 75);

  return div(
    {
      position: 'relative',
      width: c.ancho,
      height: c.alto,
      backgroundColor: fondo,
      flexDirection: 'column',
      justifyContent: 'space-between',
      paddingTop: c.padTop,
      paddingBottom: c.padBottom,
      paddingLeft: c.padX,
      paddingRight: c.padX,
      overflow: 'hidden',
    },
    div({
      position: 'absolute',
      top: 0,
      right: 0,
      width: Math.round(c.ancho * 0.35),
      height: Math.round(14 * c.escala),
      backgroundColor: c.paleta.acento,
    }),
    div({ justifyContent: 'space-between', alignItems: 'center', width: '100%' }, marcaFirma(c, fondo), c.etiqueta ? pildora(c.etiqueta, tagBg, tagFg, c.escala * 0.9, c.fuenteCuerpo) : null),
    div(
      {
        width: anchoFoto,
        height: altoFoto,
        borderRadius: Math.round(28 * c.escala),
        overflow: 'hidden',
        border: `5px solid ${marcoBorde}`,
        boxShadow: '0 22px 48px rgba(0,0,0,0.16)',
        backgroundColor: c.paleta.primario,
        position: 'relative',
      },
      c.fotoUri
        ? img(c.fotoUri, anchoFoto, altoFoto)
        : div(
            {
              width: anchoFoto,
              height: altoFoto,
              backgroundImage: `linear-gradient(135deg, ${c.paleta.primario} 0%, ${c.paleta.acento} 100%)`,
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: c.fuenteTitulos,
              fontWeight: 700,
              fontSize: Math.round(140 * c.escala),
              color: textoSobre(c.paleta.primario, ['#FFFFFF', c.paleta.tintaOscura], 4.5),
            },
            iniciales(c.nombre),
          ),
    ),
    div(
      { flexDirection: 'column', gap: Math.round(14 * c.escala) },
      div(
        { fontFamily: c.fuenteTitulos, fontWeight: 700, fontSize: tamTit, lineHeight: 1.1, color: fg },
        recortar(c.titulo, 85),
      ),
      c.texto
        ? div(
            { fontFamily: c.fuenteCuerpo, fontSize: tamTxt, lineHeight: 1.38, color: fg, opacity: 0.86 },
            recortar(c.texto, 150),
          )
        : null,
      c.llamada ? div({ marginTop: Math.round(6 * c.escala) }, botonCta(c.llamada, tagBg, tagFg, c.escala * 0.92, c.fuenteCuerpo)) : null,
    ),
  );
}

/* ═══════════════════════════ 3. cita ═══════════════════════════ */

function plantillaCita(c: ContextoRender): NodoSatori {
  const oscuro = c.variante % 2 === 1;
  const fondo = oscuro ? c.paleta.superficieOscura : c.paleta.fondo;
  const fg = textoSobre(fondo, [c.paleta.tintaOscura, '#FFFFFF'], 4.5);
  const acentoVis = asegurarContraste(oscuro ? c.paleta.acento : c.paleta.primario, fondo, 3.2);
  const tamCita = tamanoAdaptable(c.titulo, (c.esAncho ? 46 : 64) * c.escala, 28 * c.escala, c.esAncho ? 42 : 46);
  const tamAutor = tamanoAdaptable(c.texto, (c.esAncho ? 22 : 28) * c.escala, 18 * c.escala, 60);

  return div(
    {
      position: 'relative',
      width: c.ancho,
      height: c.alto,
      backgroundColor: fondo,
      flexDirection: 'column',
      justifyContent: 'space-between',
      paddingTop: c.padTop,
      paddingBottom: c.padBottom,
      paddingLeft: Math.round(c.padX * 1.1),
      paddingRight: Math.round(c.padX * 1.1),
      overflow: 'hidden',
    },
    // Círculo editorial sutil al fondo
    div({
      position: 'absolute',
      right: -Math.round(c.ancho * 0.14),
      top: -Math.round(c.alto * 0.12),
      width: Math.round(Math.min(c.ancho, c.alto) * 0.56),
      height: Math.round(Math.min(c.ancho, c.alto) * 0.56),
      borderRadius: 9999,
      backgroundColor: c.paleta.primario,
      opacity: oscuro ? 0.18 : 0.08,
    }),
    // Marco interior fino
    div({
      position: 'absolute',
      top: Math.round(28 * c.escala),
      left: Math.round(28 * c.escala),
      right: Math.round(28 * c.escala),
      bottom: Math.round(28 * c.escala),
      borderRadius: Math.round(24 * c.escala),
      border: `2px solid ${hexARgba(acentoVis, 0.24)}`,
    }),
    div(
      { position: 'relative', justifyContent: 'space-between', alignItems: 'center', width: '100%' },
      c.etiqueta
        ? pildora(c.etiqueta, oscuro ? hexARgba('#FFFFFF', 0.14) : hexARgba(c.paleta.primario, 0.12), fg, c.escala * 0.88, c.fuenteCuerpo)
        : div({ width: Math.round(76 * c.escala), height: Math.round(8 * c.escala), borderRadius: 4, backgroundColor: acentoVis }),
      div({
        fontFamily: c.fuenteTitulos,
        fontWeight: 700,
        fontSize: Math.round(92 * c.escala),
        lineHeight: 0.7,
        color: acentoVis,
        opacity: 0.45,
      }, '"'),
    ),
    div(
      {
        position: 'relative',
        flexDirection: 'column',
        gap: Math.round(26 * c.escala),
        paddingTop: Math.round(12 * c.escala),
        paddingBottom: Math.round(12 * c.escala),
      },
      div(
        {
          fontFamily: c.fuenteTitulos,
          fontWeight: 700,
          fontSize: tamCita,
          lineHeight: 1.2,
          color: fg,
        },
        `"${recortar(c.titulo.replace(/^["«“]+|["»”]+$/g, ''), 130)}"`,
      ),
      div({
        width: Math.round(92 * c.escala),
        height: Math.round(6 * c.escala),
        borderRadius: 4,
        backgroundColor: acentoVis,
      }),
      c.texto
        ? div(
            {
              fontFamily: c.fuenteCuerpo,
              fontWeight: 400,
              fontSize: tamAutor,
              lineHeight: 1.4,
              color: fg,
              opacity: 0.84,
            },
            recortar(c.texto, 130),
          )
        : null,
    ),
    div(
      { position: 'relative', justifyContent: 'space-between', alignItems: 'center', width: '100%' },
      marcaFirma(c, fondo),
      c.llamada ? botonCta(c.llamada, fondoParaBlanco(c.paleta.primario).bg, fondoParaBlanco(c.paleta.primario).fg, c.escala * 0.85, c.fuenteCuerpo) : null,
    ),
  );
}

/* ═══════════════════════════ 4. tip ═══════════════════════════ */

function plantillaTip(c: ContextoRender): NodoSatori {
  const varianteColor = c.variante % 2 === 1;
  const basePrimario = fondoParaBlanco(c.paleta.primario);
  const fondo = varianteColor ? basePrimario.bg : c.paleta.fondo;
  const fgFondo = varianteColor ? basePrimario.fg : textoSobre(fondo, [c.paleta.tintaOscura, '#FFFFFF'], 4.5);
  const tarjetaBg = varianteColor ? c.paleta.fondo : '#FFFFFF';
  const fgTarjeta = textoSobre(tarjetaBg, [c.paleta.tintaOscura, '#1A1618'], 7.0);
  const barraColor = varianteColor ? c.paleta.acento : c.paleta.primario;
  const tagBg = varianteColor ? c.paleta.acento : basePrimario.bg;
  const tagFg = varianteColor ? textoSobre(c.paleta.acento, ['#FFFFFF', c.paleta.tintaOscura], 4.5) : basePrimario.fg;

  const tamTit = tamanoAdaptable(c.titulo, (c.esAncho ? 44 : 60) * c.escala, 28 * c.escala, 30);
  const tamTxt = tamanoAdaptable(c.texto, (c.esAncho ? 22 : 30) * c.escala, 18 * c.escala, 95);

  return div(
    {
      position: 'relative',
      width: c.ancho,
      height: c.alto,
      backgroundColor: fondo,
      flexDirection: 'column',
      justifyContent: 'space-between',
      paddingTop: c.padTop,
      paddingBottom: c.padBottom,
      paddingLeft: c.padX,
      paddingRight: c.padX,
      gap: Math.round(24 * c.escala),
      overflow: 'hidden',
    },
    div(
      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%' },
      pildora(c.etiqueta || 'Tip práctico', tagBg, tagFg, c.escala, c.fuenteCuerpo),
      div(
        {
          fontFamily: c.fuenteTitulos,
          fontWeight: 700,
          fontSize: Math.round(28 * c.escala),
          color: fgFondo,
          opacity: 0.72,
        },
        `0${(Math.abs(c.variante) % 9) + 1}`,
      ),
    ),
    div(
      {
        flex: 1,
        flexDirection: c.esAncho ? 'row' : 'column',
        gap: Math.round(24 * c.escala),
        justifyContent: 'center',
        alignItems: 'stretch',
      },
      div(
        {
          flex: 1,
          flexDirection: 'column',
          justifyContent: 'center',
          backgroundColor: tarjetaBg,
          borderRadius: Math.round(28 * c.escala),
          paddingTop: Math.round(42 * c.escala),
          paddingBottom: Math.round(42 * c.escala),
          paddingLeft: Math.round(46 * c.escala),
          paddingRight: Math.round(42 * c.escala),
          borderLeft: `${Math.round(14 * c.escala)}px solid ${barraColor}`,
          boxShadow: '0 18px 42px rgba(0,0,0,0.1)',
          gap: Math.round(20 * c.escala),
        },
        div(
          {
            fontFamily: c.fuenteTitulos,
            fontWeight: 700,
            fontSize: tamTit,
            lineHeight: 1.12,
            color: fgTarjeta,
          },
          recortar(c.titulo, 95),
        ),
        c.texto
          ? div(
              {
                fontFamily: c.fuenteCuerpo,
                fontWeight: 400,
                fontSize: tamTxt,
                lineHeight: 1.44,
                color: fgTarjeta,
                opacity: 0.86,
              },
              recortar(c.texto, 210),
            )
          : null,
      ),
      c.fotoUri && c.esAncho
        ? div(
            {
              width: Math.round(c.ancho * 0.28),
              borderRadius: Math.round(24 * c.escala),
              overflow: 'hidden',
              boxShadow: '0 14px 30px rgba(0,0,0,0.14)',
            },
            img(c.fotoUri, Math.round(c.ancho * 0.28), c.alto - c.padTop - c.padBottom - Math.round(150 * c.escala)),
          )
        : null,
    ),
    div(
      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%' },
      marcaFirma(c, fondo),
      c.llamada ? botonCta(c.llamada, tagBg, tagFg, c.escala * 0.86, c.fuenteCuerpo) : null,
    ),
  );
}

/* ═══════════════════════════ 5. promocion ═══════════════════════════ */

function plantillaPromocion(c: ContextoRender): NodoSatori {
  const invertido = c.variante % 2 === 1;
  const basePromo = invertido ? { bg: c.paleta.superficieOscura, fg: '#FFFFFF' } : fondoParaBlanco(c.paleta.primario);
  const fondo = basePromo.bg;
  const fg = basePromo.fg;
  const acentoBg = c.paleta.acento;
  const acentoFg = textoSobre(acentoBg, ['#FFFFFF', c.paleta.tintaOscura], 4.5);
  const tamTit = tamanoAdaptable(c.titulo, (c.esAncho ? 52 : 72) * c.escala, 32 * c.escala, 22);
  const tamTxt = tamanoAdaptable(c.texto, (c.esAncho ? 23 : 28) * c.escala, 18 * c.escala, 75);

  const anchoFoto = c.esAncho ? Math.round(c.ancho * 0.36) : c.ancho - c.padX * 2;
  const altoFoto = c.esAncho ? c.alto - c.padTop - c.padBottom : Math.round(c.alto * (c.esHistoria ? 0.3 : 0.28));

  return div(
    {
      position: 'relative',
      width: c.ancho,
      height: c.alto,
      backgroundImage: `linear-gradient(145deg, ${fondo} 0%, ${oscurecer(fondo, 0.28)} 100%)`,
      flexDirection: c.esAncho ? 'row' : 'column',
      justifyContent: 'space-between',
      paddingTop: c.padTop,
      paddingBottom: c.padBottom,
      paddingLeft: c.padX,
      paddingRight: c.padX,
      gap: Math.round(28 * c.escala),
      overflow: 'hidden',
    },
    // Formas geométricas audaces de fondo
    div({
      position: 'absolute',
      top: -Math.round(c.alto * 0.18),
      right: -Math.round(c.ancho * 0.14),
      width: Math.round(Math.min(c.ancho, c.alto) * 0.65),
      height: Math.round(Math.min(c.ancho, c.alto) * 0.65),
      borderRadius: 9999,
      backgroundColor: acentoBg,
      opacity: 0.24,
    }),
    div(
      {
        position: 'relative',
        flex: 1,
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: Math.round(18 * c.escala),
      },
      div(
        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%' },
        pildora(c.etiqueta || 'Especial', acentoBg, acentoFg, c.escala, c.fuenteCuerpo),
        !c.esAncho ? marcaFirma(c, fondo, 'chico') : null,
      ),
      div(
        { flexDirection: 'column', gap: Math.round(16 * c.escala) },
        div(
          {
            fontFamily: c.fuenteTitulos,
            fontWeight: 700,
            fontSize: tamTit,
            lineHeight: 1.05,
            color: fg,
          },
          recortar(c.titulo, 80),
        ),
        c.texto
          ? div(
              {
                fontFamily: c.fuenteCuerpo,
                fontWeight: 400,
                fontSize: tamTxt,
                lineHeight: 1.38,
                color: fg,
                opacity: 0.9,
              },
              recortar(c.texto, 155),
            )
          : null,
      ),
      div(
        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Math.round(16 * c.escala) },
        botonCta(c.llamada || 'Escríbenos hoy', acentoBg, acentoFg, c.escala, c.fuenteCuerpo),
        c.esAncho ? marcaFirma(c, fondo, 'chico') : null,
      ),
    ),
    c.fotoUri
      ? div(
          {
            position: 'relative',
            width: anchoFoto,
            height: altoFoto,
            borderRadius: Math.round(26 * c.escala),
            overflow: 'hidden',
            border: `4px solid ${hexARgba('#FFFFFF', 0.28)}`,
            boxShadow: '0 20px 44px rgba(0,0,0,0.28)',
          },
          img(c.fotoUri, anchoFoto, altoFoto),
        )
      : null,
  );
}

/* ═══════════════════════════ 6. antes_despues ═══════════════════════════ */

function separarDosPartes(texto: string): [string, string] {
  const limpio = texto.trim();
  const sep = /\s*(?:→|->|\||\/|·|\n)\s*/;
  const partes = limpio.split(sep).filter(Boolean);
  if (partes.length >= 2) {
    return [partes[0], partes.slice(1).join(' · ')];
  }
  const punto = limpio.indexOf('.');
  if (punto > 8 && punto < limpio.length - 8) {
    return [limpio.slice(0, punto + 1).trim(), limpio.slice(punto + 1).trim()];
  }
  return ['Tu idea o necesidad inicial', limpio || 'Resultado hecho a tu medida'];
}

function plantillaAntesDespues(c: ContextoRender): NodoSatori {
  const fondo = c.paleta.fondo;
  const fg = textoSobre(fondo, [c.paleta.tintaOscura, '#1A1618'], 7.0);
  const [ladoA, ladoB] = separarDosPartes(c.texto);
  const bgA = mezclarHex(c.paleta.fondo, c.paleta.tintaOscura, 0.08);
  const fgA = textoSobre(bgA, [c.paleta.tintaOscura, '#1A1618'], 7.0);
  const parB = fondoParaBlanco(c.paleta.primario);
  const bgB = parB.bg;
  const fgB = parB.fg;
  const tamTit = tamanoAdaptable(c.titulo, (c.esAncho ? 42 : 56) * c.escala, 28 * c.escala, 30);
  const tamBloque = tamanoAdaptable(ladoA.length > ladoB.length ? ladoA : ladoB, (c.esAncho ? 22 : 30) * c.escala, 18 * c.escala, 55);

  return div(
    {
      position: 'relative',
      width: c.ancho,
      height: c.alto,
      backgroundColor: fondo,
      flexDirection: 'column',
      justifyContent: 'space-between',
      paddingTop: c.padTop,
      paddingBottom: c.padBottom,
      paddingLeft: c.padX,
      paddingRight: c.padX,
      gap: Math.round(24 * c.escala),
      overflow: 'hidden',
    },
    div(
      { flexDirection: 'column', gap: Math.round(12 * c.escala) },
      div(
        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%' },
        pildora(c.etiqueta || 'Antes y después', c.paleta.acento, textoSobre(c.paleta.acento, ['#FFFFFF', c.paleta.tintaOscura], 4.5), c.escala * 0.9, c.fuenteCuerpo),
        marcaFirma(c, fondo, 'chico'),
      ),
      div(
        { fontFamily: c.fuenteTitulos, fontWeight: 700, fontSize: tamTit, lineHeight: 1.1, color: fg },
        recortar(c.titulo, 75),
      ),
    ),
    div(
      {
        flex: 1,
        flexDirection: c.esHistoria ? 'column' : 'row',
        gap: Math.round(20 * c.escala),
        alignItems: 'stretch',
      },
      // Panel Antes
      div(
        {
          flex: 1,
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: bgA,
          borderRadius: Math.round(24 * c.escala),
          padding: Math.round(32 * c.escala),
          border: `2px solid ${hexARgba(c.paleta.tintaOscura, 0.12)}`,
        },
        pildora('Antes', hexARgba(c.paleta.tintaOscura, 0.14), fgA, c.escala * 0.8, c.fuenteCuerpo),
        div(
          { fontFamily: c.fuenteCuerpo, fontWeight: 700, fontSize: tamBloque, lineHeight: 1.32, color: fgA },
          recortar(ladoA, 110),
        ),
        div({ width: Math.round(52 * c.escala), height: Math.round(6 * c.escala), borderRadius: 4, backgroundColor: fgA, opacity: 0.25 }),
      ),
      // Panel Después
      div(
        {
          flex: 1,
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: bgB,
          borderRadius: Math.round(24 * c.escala),
          padding: Math.round(32 * c.escala),
          position: 'relative',
          overflow: 'hidden',
          boxShadow: '0 18px 40px rgba(0,0,0,0.14)',
        },
        c.fotoUri
          ? img(c.fotoUri, c.ancho, c.alto, {
              position: 'absolute',
              top: 0,
              left: 0,
              opacity: 0.24,
            })
          : null,
        div({ position: 'relative' }, pildora('Después', c.paleta.acento, textoSobre(c.paleta.acento, ['#FFFFFF', c.paleta.tintaOscura], 4.5), c.escala * 0.8, c.fuenteCuerpo)),
        div(
          { position: 'relative', fontFamily: c.fuenteTitulos, fontWeight: 700, fontSize: tamBloque, lineHeight: 1.25, color: fgB },
          recortar(ladoB, 110),
        ),
        div({ position: 'relative', width: Math.round(68 * c.escala), height: Math.round(6 * c.escala), borderRadius: 4, backgroundColor: c.paleta.acento }),
      ),
    ),
    c.llamada
      ? div({ justifyContent: 'flex-end', width: '100%' }, botonCta(c.llamada, c.paleta.superficieOscura, '#FFFFFF', c.escala * 0.88, c.fuenteCuerpo))
      : null,
  );
}

/* ═══════════════════════════ 7. fecha_horario ═══════════════════════════ */

function plantillaFechaHorario(c: ContextoRender): NodoSatori {
  const oscuro = c.variante % 2 === 1;
  const fondo = oscuro ? c.paleta.superficieOscura : c.paleta.fondo;
  const fgFondo = textoSobre(fondo, [c.paleta.tintaOscura, '#FFFFFF'], 4.5);
  const tarjetaBg = '#FFFFFF';
  const fgTarjeta = textoSobre(tarjetaBg, [c.paleta.tintaOscura, '#1A1618'], 7.0);
  const parCabecera = fondoParaBlanco(c.paleta.primario);
  const cabeceraBg = parCabecera.bg;
  const fgCabecera = parCabecera.fg;

  const tamTit = tamanoAdaptable(c.titulo, (c.esAncho ? 44 : 62) * c.escala, 28 * c.escala, 26);
  const tamTxt = tamanoAdaptable(c.texto, (c.esAncho ? 22 : 28) * c.escala, 18 * c.escala, 85);

  return div(
    {
      position: 'relative',
      width: c.ancho,
      height: c.alto,
      backgroundColor: fondo,
      flexDirection: 'column',
      justifyContent: 'space-between',
      paddingTop: c.padTop,
      paddingBottom: c.padBottom,
      paddingLeft: c.padX,
      paddingRight: c.padX,
      gap: Math.round(24 * c.escala),
      overflow: 'hidden',
    },
    div(
      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%' },
      marcaFirma(c, fondo),
      div({ width: Math.round(68 * c.escala), height: Math.round(8 * c.escala), borderRadius: 4, backgroundColor: c.paleta.acento }),
    ),
    // Tarjeta estilo calendario / agenda
    div(
      {
        flex: 1,
        flexDirection: 'column',
        backgroundColor: tarjetaBg,
        borderRadius: Math.round(28 * c.escala),
        overflow: 'hidden',
        boxShadow: '0 22px 52px rgba(0,0,0,0.14)',
        border: `2px solid ${hexARgba(c.paleta.primario, 0.16)}`,
      },
      // Cabecera del calendario con dos anillos decorativos
      div(
        {
          backgroundColor: cabeceraBg,
          paddingTop: Math.round(24 * c.escala),
          paddingBottom: Math.round(24 * c.escala),
          paddingLeft: Math.round(38 * c.escala),
          paddingRight: Math.round(38 * c.escala),
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        },
        div(
          {
            fontFamily: c.fuenteCuerpo,
            fontWeight: 700,
            fontSize: Math.round(24 * c.escala),
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: fgCabecera,
          },
          recortar(c.etiqueta || 'Agenda y horarios', 34),
        ),
        div(
          { flexDirection: 'row', gap: Math.round(10 * c.escala) },
          div({ width: Math.round(16 * c.escala), height: Math.round(16 * c.escala), borderRadius: 999, backgroundColor: fgCabecera, opacity: 0.45 }),
          div({ width: Math.round(16 * c.escala), height: Math.round(16 * c.escala), borderRadius: 999, backgroundColor: fgCabecera, opacity: 0.85 }),
        ),
      ),
      div(
        {
          flex: 1,
          flexDirection: 'column',
          justifyContent: 'center',
          paddingTop: Math.round(34 * c.escala),
          paddingBottom: Math.round(34 * c.escala),
          paddingLeft: Math.round(40 * c.escala),
          paddingRight: Math.round(40 * c.escala),
          gap: Math.round(18 * c.escala),
        },
        div(
          {
            fontFamily: c.fuenteTitulos,
            fontWeight: 700,
            fontSize: tamTit,
            lineHeight: 1.1,
            color: fgTarjeta,
          },
          recortar(c.titulo, 85),
        ),
        c.texto
          ? div(
              {
                fontFamily: c.fuenteCuerpo,
                fontWeight: 400,
                fontSize: tamTxt,
                lineHeight: 1.42,
                color: fgTarjeta,
                opacity: 0.84,
              },
              recortar(c.texto, 175),
            )
          : null,
      ),
    ),
    div(
      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%' },
      c.llamada
        ? botonCta(c.llamada, c.paleta.acento, textoSobre(c.paleta.acento, ['#FFFFFF', c.paleta.tintaOscura], 4.5), c.escala * 0.9, c.fuenteCuerpo)
        : div({ fontFamily: c.fuenteCuerpo, fontSize: Math.round(20 * c.escala), color: fgFondo, opacity: 0.78 }, recortar(c.eslogan || c.nombre, 54)),
    ),
  );
}

/* ═══════════════════════════ 8. tipografia ═══════════════════════════ */

function plantillaTipografia(c: ContextoRender): NodoSatori {
  const modo = Math.abs(c.variante) % 3;
  const parPrim = fondoParaBlanco(c.paleta.primario);
  const fondo = modo === 0 ? parPrim.bg : modo === 1 ? c.paleta.superficieOscura : c.paleta.fondo;
  const fg = modo === 0 ? parPrim.fg : textoSobre(fondo, [c.paleta.tintaOscura, '#FFFFFF'], 4.5);
  const acento = modo === 2 ? parPrim.bg : c.paleta.acento;
  const acentoFg = modo === 2 ? parPrim.fg : textoSobre(acento, ['#FFFFFF', c.paleta.tintaOscura], 4.5);
  const tamTit = tamanoAdaptable(c.titulo, (c.esAncho ? 58 : 86) * c.escala, 36 * c.escala, 22);
  const tamTxt = tamanoAdaptable(c.texto, (c.esAncho ? 24 : 32) * c.escala, 18 * c.escala, 70);

  return div(
    {
      position: 'relative',
      width: c.ancho,
      height: c.alto,
      backgroundColor: fondo,
      flexDirection: 'column',
      justifyContent: 'space-between',
      paddingTop: c.padTop,
      paddingBottom: c.padBottom,
      paddingLeft: c.padX,
      paddingRight: c.padX,
      overflow: 'hidden',
    },
    // Composición geométrica sutil
    div({
      position: 'absolute',
      top: -Math.round(c.alto * 0.12),
      right: -Math.round(c.ancho * 0.1),
      width: Math.round(Math.min(c.ancho, c.alto) * 0.54),
      height: Math.round(Math.min(c.ancho, c.alto) * 0.54),
      borderRadius: 9999,
      backgroundColor: acento,
      opacity: modo === 2 ? 0.14 : 0.22,
    }),
    div({
      position: 'absolute',
      bottom: -Math.round(c.alto * 0.18),
      left: -Math.round(c.ancho * 0.12),
      width: Math.round(Math.min(c.ancho, c.alto) * 0.45),
      height: Math.round(Math.min(c.ancho, c.alto) * 0.45),
      borderRadius: 9999,
      backgroundColor: modo === 2 ? c.paleta.acento : '#FFFFFF',
      opacity: modo === 2 ? 0.14 : 0.08,
    }),
    div(
      { position: 'relative', justifyContent: 'space-between', alignItems: 'center', width: '100%' },
      c.etiqueta ? pildora(c.etiqueta, acento, acentoFg, c.escala, c.fuenteCuerpo) : div({ width: Math.round(80 * c.escala), height: Math.round(10 * c.escala), borderRadius: 5, backgroundColor: acento }),
      div({
        width: Math.round(20 * c.escala),
        height: Math.round(20 * c.escala),
        borderRadius: 999,
        backgroundColor: acento,
      }),
    ),
    div(
      { position: 'relative', flexDirection: 'column', gap: Math.round(22 * c.escala), maxWidth: c.esAncho ? Math.round(c.ancho * 0.78) : '100%' },
      div(
        {
          fontFamily: c.fuenteTitulos,
          fontWeight: 700,
          fontSize: tamTit,
          lineHeight: 1.06,
          color: fg,
        },
        recortar(c.titulo, 90),
      ),
      c.texto
        ? div(
            {
              fontFamily: c.fuenteCuerpo,
              fontWeight: 400,
              fontSize: tamTxt,
              lineHeight: 1.4,
              color: fg,
              opacity: 0.88,
            },
            recortar(c.texto, 165),
          )
        : null,
      c.llamada ? div({ marginTop: Math.round(8 * c.escala) }, botonCta(c.llamada, acento, acentoFg, c.escala, c.fuenteCuerpo)) : null,
    ),
    div(
      {
        position: 'relative',
        justifyContent: 'space-between',
        alignItems: 'center',
        width: '100%',
        paddingTop: Math.round(18 * c.escala),
        borderTop: `2px solid ${hexARgba(fg, 0.16)}`,
      },
      marcaFirma(c, fondo),
      c.eslogan && c.esAncho
        ? div(
            { fontFamily: c.fuenteCuerpo, fontSize: Math.round(18 * c.escala), color: fg, opacity: 0.78 },
            recortar(c.eslogan, 48),
          )
        : null,
    ),
  );
}

/* ═══════════════════════════ Selector automático y entrada ═══════════════════════════ */

const FABRICAS: Record<string, (c: ContextoRender) => NodoSatori> = {
  foto_franja: plantillaFotoFranja,
  foto_marco: plantillaFotoMarco,
  cita: plantillaCita,
  tip: plantillaTip,
  promocion: plantillaPromocion,
  antes_despues: plantillaAntesDespues,
  fecha_horario: plantillaFechaHorario,
  tipografia: plantillaTipografia,
};

function elegirPlantillaAuto(p: PeticionPlantilla): string {
  const etiqueta = (p.etiqueta ?? '').toLowerCase();
  const titulo = (p.titulo ?? '').toLowerCase();
  const texto = (p.texto ?? '').toLowerCase();
  const v = Math.abs(p.variante ?? 0);

  if (/antes.*despu|despu[eé]s/.test(`${etiqueta} ${titulo}`)) return 'antes_despues';
  if (/tip|consejo|gu[ií]a|sab[ií]as|paso/.test(`${etiqueta} ${titulo}`)) return 'tip';
  if (/horario|fecha|agenda|abierto|cita|evento|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo/.test(etiqueta)) {
    return 'fecha_horario';
  }
  if (/promo|especial|aparta|nuevo|descuento|edici[oó]n|temporada/.test(`${etiqueta} ${titulo}`)) {
    return p.foto ? (v % 2 === 0 ? 'promocion' : 'foto_franja') : 'promocion';
  }
  if (/testimonio|rese[nñ]a|dicen|cliente|cita/.test(`${etiqueta} ${titulo}`) || /^["«“]/.test((p.titulo ?? '').trim())) {
    return 'cita';
  }

  if (p.foto && p.foto.byteLength > 0) {
    const conFoto = ['foto_franja', 'foto_marco', 'promocion'];
    return conFoto[v % conFoto.length];
  }

  const sinFoto = ['tipografia', 'tip', 'cita', 'promocion', 'fecha_horario'];
  if (texto.length > 110 && v % 2 === 0) return 'tip';
  return sinFoto[v % sinFoto.length];
}

export async function componerPlantilla(p: PeticionPlantilla): Promise<ImagenCompuesta> {
  const dims = DIMENSIONES_FORMATO[p.formato] ?? DIMENSIONES_FORMATO.cuadrado;
  const { ancho, alto } = dims;
  const esAncho = ancho > alto * 1.15;
  const esHistoria = p.formato === 'historia';
  const esVertical = p.formato === 'vertical';
  const escala = Math.min(ancho, alto) / 1080;

  const nombrePlantilla =
    p.plantilla && p.plantilla !== 'auto' && FABRICAS[p.plantilla]
      ? p.plantilla
      : elegirPlantillaAuto(p);

  const infoTitulos = resolverFuente(p.kit.tipografias.titulos, 'Plus Jakarta Sans');
  const infoCuerpo = resolverFuenteCuerpo(p.kit.tipografias.cuerpo);
  const paleta = prepararPaleta(p.kit);

  const fotoUri = p.foto && p.foto.byteLength > 0 ? bytesADataUri(p.foto, detectarMimeFoto(p.foto, p.fotoMime)) : null;
  const logoUri = await logoSvgADataUri(p.kit.logo.svg);

  const ctx: ContextoRender = {
    ancho,
    alto,
    formato: p.formato,
    esAncho,
    esHistoria,
    esVertical,
    padX: Math.round((p.formato === 'portada' ? 110 : esAncho ? 68 : 74) * (esAncho ? 1 : escala)),
    padTop: Math.round(esHistoria ? 180 : esAncho ? 54 : 74),
    padBottom: Math.round(esHistoria ? 210 : esAncho ? 54 : 74),
    escala: esAncho ? Math.max(0.76, escala * 1.24) : escala,
    paleta,
    fuenteTitulos: infoTitulos.familia,
    fuenteCuerpo: infoCuerpo.familia,
    nombre: p.kit.nombre?.trim() || 'Tu negocio',
    eslogan: p.kit.eslogan?.trim() || '',
    titulo: p.titulo?.trim() || p.kit.eslogan?.trim() || p.kit.nombre?.trim() || 'Hecho para ti',
    texto: p.texto?.trim() || '',
    etiqueta: p.etiqueta?.trim() || '',
    llamada: p.llamada?.trim() || '',
    fotoUri,
    logoUri,
    variante: p.variante ?? 0,
  };

  const fabrica = FABRICAS[nombrePlantilla] ?? plantillaTipografia;
  const arbol = fabrica(ctx);
  const fuentes = cargarFuentesSatori([infoTitulos.familia, infoCuerpo.familia]);

  const svgCrudo = await satori(arbol as unknown as Parameters<typeof satori>[0], {
    width: ancho,
    height: alto,
    fonts: fuentes,
  });
  const svg = aplicarCoverNativo(svgCrudo, fotoUri);

  const formatoSalida: 'png' | 'jpeg' = p.salida ?? (fotoUri ? 'jpeg' : 'png');
  const bytes = formatoSalida === 'jpeg' ? await svgAJpeg(svg, ancho, 88) : await svgAPng(svg, ancho);

  return {
    bytes,
    mime: formatoSalida === 'jpeg' ? 'image/jpeg' : 'image/png',
    ancho,
    alto,
    plantilla: nombrePlantilla,
  };
}

/** Utilidad compartida para componer cualquier árbol de satori con fuentes del catálogo. */
export async function renderizarArbolSatori(
  arbol: NodoSatori,
  ancho: number,
  alto: number,
  familias: (string | null | undefined)[],
  salida: 'png' | 'jpeg' = 'png',
): Promise<Uint8Array> {
  const fuentes = cargarFuentesSatori(familias);
  const svg = await satori(arbol as unknown as Parameters<typeof satori>[0], {
    width: ancho,
    height: alto,
    fonts: fuentes,
  });
  return salida === 'jpeg' ? svgAJpeg(svg, ancho, 88) : svgAPng(svg, ancho);
}

export { div as satoriDiv, img as satoriImg, contraste, aclarar, oscurecer, hexARgba, textoSobre };
