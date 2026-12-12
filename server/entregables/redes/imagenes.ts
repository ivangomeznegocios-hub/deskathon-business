/**
 * Compositor de imágenes para el carril F.
 * - Intenta SIEMPRE primero `motorPlantillas` de `server/render` (carril E).
 * - Si el motor de E todavía no está listo o falla, usa un respaldo propio de alta
 *   calidad con `satori` + `@resvg/resvg-wasm` y las fuentes reales de `recursos/fuentes/`
 *   para producir PNGs nítidos con la marca del negocio (colores, tipografía, foto real).
 * - También genera miniaturas (192×144 PNG) para las cámaras encendidas.
 */
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import satori from 'satori';
import type { ArchivoRef } from '../../../shared/contrato';
import { hayRecurso, leerRecurso } from '../../nucleo/recursos';
import { motorPlantillas } from '../../render';
import type { ContextoConstruccion, FormatoImagen, ImagenCompuesta, KitMarca, PeticionPlantilla } from '../../tipos';
import { paletaSegura } from './comun';

const DIMENSIONES: Record<FormatoImagen, { ancho: number; alto: number }> = {
  cuadrado: { ancho: 1080, alto: 1080 },
  vertical: { ancho: 1080, alto: 1350 },
  historia: { ancho: 1080, alto: 1920 },
  horizontal: { ancho: 1200, alto: 628 },
  portada: { ancho: 1640, alto: 624 },
};

const MAPA_FUENTES: Record<string, { slug: string; solo400?: boolean }> = {
  'playfair display': { slug: 'playfair-display' },
  'dm serif display': { slug: 'dm-serif-display', solo400: true },
  fraunces: { slug: 'fraunces' },
  lora: { slug: 'lora' },
  'libre baskerville': { slug: 'libre-baskerville' },
  'plus jakarta sans': { slug: 'plus-jakarta-sans' },
  poppins: { slug: 'poppins' },
  montserrat: { slug: 'montserrat' },
  inter: { slug: 'inter' },
  nunito: { slug: 'nunito' },
  quicksand: { slug: 'quicksand' },
  raleway: { slug: 'raleway' },
  'josefin sans': { slug: 'josefin-sans' },
  'bebas neue': { slug: 'bebas-neue', solo400: true },
  oswald: { slug: 'oswald' },
  pacifico: { slug: 'pacifico', solo400: true },
  caveat: { slug: 'caveat' },
  'pixelify sans': { slug: 'pixelify-sans' },
};

let wasmIniciado: Promise<void> | null = null;

async function asegurarWasm(): Promise<void> {
  if (!wasmIniciado) {
    wasmIniciado = (async () => {
      try {
        const bytes = leerRecurso('wasm/resvg.wasm');
        await initWasm(bytes);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (!/already initialized/i.test(msg)) {
          wasmIniciado = null;
          throw err;
        }
      }
    })();
  }
  await wasmIniciado;
}

const cacheFuentes = new Map<string, ArrayBuffer>();

function cargarFuenteBuffer(familia: string, peso: 400 | 700): { nombre: string; data: ArrayBuffer } {
  const clave = familia.trim().toLowerCase();
  const info = MAPA_FUENTES[clave] ?? { slug: 'plus-jakarta-sans' };
  const pesoReal = info.solo400 ? 400 : peso;
  const archivo = `fuentes/${info.slug}-${pesoReal}.woff`;
  const ruta = hayRecurso(archivo) ? archivo : `fuentes/plus-jakarta-sans-${peso}.woff`;
  let ab = cacheFuentes.get(ruta);
  if (!ab) {
    const bytes = leerRecurso(ruta);
    const copia = new Uint8Array(bytes.byteLength);
    copia.set(bytes);
    ab = copia.buffer;
    cacheFuentes.set(ruta, ab);
  }
  return { nombre: familia, data: ab };
}

function fuentesParaKit(kit: KitMarca) {
  const titulos = kit.tipografias?.titulos?.trim() || 'Plus Jakarta Sans';
  const cuerpo = kit.tipografias?.cuerpo?.trim() || 'Plus Jakarta Sans';
  const lista: { name: string; data: ArrayBuffer; weight: 400 | 700; style: 'normal' }[] = [];
  const usadas = new Set<string>();

  for (const fam of [titulos, cuerpo, 'Plus Jakarta Sans']) {
    const k = fam.toLowerCase();
    if (usadas.has(k)) continue;
    usadas.add(k);
    lista.push({ name: fam, data: cargarFuenteBuffer(fam, 400).data, weight: 400, style: 'normal' });
    lista.push({ name: fam, data: cargarFuenteBuffer(fam, 700).data, weight: 700, style: 'normal' });
  }
  return { titulos, cuerpo, fonts: lista };
}

function luminancia(hex: string): number {
  const c = hex.replace('#', '');
  const r = parseInt(c.slice(0, 2), 16) / 255;
  const g = parseInt(c.slice(2, 4), 16) / 255;
  const b = parseInt(c.slice(4, 6), 16) / 255;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function textoSobre(hexFondo: string): string {
  return luminancia(hexFondo) > 0.56 ? '#1F1B1D' : '#FFFFFF';
}

function aDataUri(bytes: Uint8Array, mime: string): string {
  const b64 = Buffer.from(bytes).toString('base64');
  return `data:${mime};base64,${b64}`;
}

export async function svgAPngSeguro(svg: string, ancho: number): Promise<Uint8Array> {
  try {
    return await motorPlantillas.svgAPng(svg, ancho);
  } catch {
    await asegurarWasm();
    const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: Math.max(16, Math.round(ancho)) } });
    return new Uint8Array(resvg.render().asPng());
  }
}

export async function obtenerArteSeguro(giro: string, variante?: number): Promise<{ bytes: Uint8Array; mime: string } | null> {
  try {
    return await motorPlantillas.arteDe(giro, variante);
  } catch {
    return null;
  }
}

export async function generarFotoSegura(descripcion: string, formato: FormatoImagen): Promise<{ bytes: Uint8Array; mime: string } | null> {
  try {
    return await motorPlantillas.generarFoto({ descripcion, formato });
  } catch {
    return null;
  }
}

type NodoSatori = {
  type: string;
  props: Record<string, unknown>;
};

function h(type: string, style: Record<string, unknown>, ...children: (NodoSatori | string | null | undefined | false)[]): NodoSatori {
  const limpios = children.filter((c) => c !== null && c !== undefined && c !== false);
  return {
    type,
    props: {
      style,
      children: limpios.length === 1 ? limpios[0] : limpios,
    },
  };
}

function construirArbolRespaldo(p: PeticionPlantilla, ancho: number, alto: number, titulosFont: string, cuerpoFont: string): NodoSatori {
  const col = paletaSegura(p.kit);
  const variante = Math.abs(p.variante ?? 0) % 7;
  const esHistoria = p.formato === 'historia';
  const esPortada = p.formato === 'portada' || p.formato === 'horizontal';
  const fotoUri = p.foto && p.foto.byteLength > 0 ? aDataUri(p.foto, p.fotoMime ?? 'image/jpeg') : null;

  const titulo = (p.titulo ?? p.kit.nombre).trim();
  const texto = p.texto?.trim() ?? '';
  const etiqueta = p.etiqueta?.trim() ?? '';
  const llamada = p.llamada?.trim() ?? '';
  const marca = p.kit.nombre;

  const pad = esPortada ? 52 : esHistoria ? 86 : 76;
  const tamTitulo = esPortada
    ? titulo.length > 34 ? 46 : 58
    : esHistoria
      ? titulo.length > 34 ? 68 : 84
      : titulo.length > 38 ? 54 : titulo.length > 22 ? 66 : 78;
  const tamTexto = esPortada ? 24 : esHistoria ? 34 : 30;

  // Esquema de colores según la variante para que 7 publicaciones tengan variedad visual sin perder la marca
  const esquemas = [
    { bg: col.fondo, card: col.primario, ink: col.texto, pillBg: col.primario, pillInk: textoSobre(col.primario), borde: col.acento, modo: 'editorial' },
    { bg: col.primario, card: col.secundario, ink: textoSobre(col.primario), pillBg: col.fondo, pillInk: col.primario, borde: col.acento, modo: 'bloque' },
    { bg: col.secundario, card: col.fondo, ink: textoSobre(col.secundario), pillBg: col.acento, pillInk: textoSobre(col.acento), borde: col.primario, modo: 'marco' },
    { bg: col.fondo, card: col.acento, ink: col.texto, pillBg: col.secundario, pillInk: textoSobre(col.secundario), borde: col.primario, modo: 'banda' },
    { bg: col.primario, card: col.fondo, ink: textoSobre(col.primario), pillBg: col.acento, pillInk: textoSobre(col.acento), borde: col.fondo, modo: 'tarjeta' },
    { bg: col.fondo, card: col.secundario, ink: col.texto, pillBg: col.primario, pillInk: textoSobre(col.primario), borde: col.acento, modo: 'cita' },
    { bg: col.secundario, card: col.primario, ink: textoSobre(col.secundario), pillBg: col.fondo, pillInk: col.secundario, borde: col.acento, modo: 'cierre' },
  ];
  const tema = esquemas[variante];

  // Si hay foto real, composición elegante con foto protagonista + tarjeta de marca legible
  if (fotoUri) {
    return h(
      'div',
      {
        width: `${ancho}px`,
        height: `${alto}px`,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: esPortada ? 'row' : 'column',
        backgroundColor: tema.bg,
        fontFamily: cuerpoFont,
        position: 'relative',
        overflow: 'hidden',
      },
      h(
        'div',
        {
          display: 'flex',
          width: esPortada ? '52%' : '100%',
          height: esPortada ? '100%' : esHistoria ? '58%' : '56%',
          position: 'relative',
          overflow: 'hidden',
        },
        {
          type: 'img',
          props: {
            src: fotoUri,
            style: { width: '100%', height: '100%', objectFit: 'cover' },
          },
        },
      ),
      h(
        'div',
        {
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          flex: 1,
          padding: `${esPortada ? 44 : 52}px`,
          backgroundColor: tema.bg,
          borderTop: esPortada ? 'none' : `8px solid ${tema.borde}`,
          borderLeft: esPortada ? `8px solid ${tema.borde}` : 'none',
        },
        h(
          'div',
          { display: 'flex', flexDirection: 'column', gap: '18px' },
          etiqueta
            ? h(
                'div',
                {
                  display: 'flex',
                  alignSelf: 'flex-start',
                  backgroundColor: tema.pillBg,
                  color: tema.pillInk,
                  fontSize: '22px',
                  fontWeight: 700,
                  padding: '8px 20px',
                  borderRadius: '999px',
                  letterSpacing: '0.04em',
                },
                etiqueta.toUpperCase(),
              )
            : null,
          h(
            'div',
            {
              display: 'flex',
              fontFamily: titulosFont,
              fontSize: `${Math.round(tamTitulo * 0.82)}px`,
              fontWeight: 700,
              lineHeight: 1.12,
              color: tema.ink,
            },
            titulo,
          ),
          texto
            ? h(
                'div',
                {
                  display: 'flex',
                  fontSize: `${Math.round(tamTexto * 0.9)}px`,
                  lineHeight: 1.38,
                  color: tema.ink,
                  opacity: 0.88,
                },
                texto,
              )
            : null,
        ),
        h(
          'div',
          {
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingTop: '18px',
            borderTop: `2px solid ${tema.borde}`,
          },
          h('div', { display: 'flex', fontWeight: 700, fontSize: '24px', color: tema.ink }, marca),
          llamada
            ? h(
                'div',
                {
                  display: 'flex',
                  backgroundColor: tema.pillBg,
                  color: tema.pillInk,
                  fontWeight: 700,
                  fontSize: '21px',
                  padding: '10px 22px',
                  borderRadius: '14px',
                },
                llamada,
              )
            : null,
        ),
      ),
    );
  }

  // Sin foto: diseño tipográfico y geométrico de alta legibilidad con la marca del negocio
  const bordeExterior = tema.modo === 'marco' ? `18px solid ${tema.borde}` : 'none';
  const cajaInterna = tema.modo === 'tarjeta';

  return h(
    'div',
    {
      width: `${ancho}px`,
      height: `${alto}px`,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      backgroundColor: tema.bg,
      color: tema.ink,
      fontFamily: cuerpoFont,
      padding: `${pad}px`,
      border: bordeExterior,
      position: 'relative',
      overflow: 'hidden',
    },
    // Detalles geométricos decorativos suaves
    h('div', {
      display: 'flex',
      position: 'absolute',
      top: `${-Math.round(ancho * 0.12)}px`,
      right: `${-Math.round(ancho * 0.08)}px`,
      width: `${Math.round(ancho * 0.42)}px`,
      height: `${Math.round(ancho * 0.42)}px`,
      borderRadius: '999px',
      backgroundColor: tema.borde,
      opacity: 0.18,
    }),
    h('div', {
      display: 'flex',
      position: 'absolute',
      bottom: `${-Math.round(alto * 0.14)}px`,
      left: `${-Math.round(ancho * 0.1)}px`,
      width: `${Math.round(ancho * 0.36)}px`,
      height: `${Math.round(ancho * 0.36)}px`,
      borderRadius: '999px',
      backgroundColor: tema.card,
      opacity: 0.15,
    }),
    // Cabecera: marca + etiqueta
    h(
      'div',
      {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        width: '100%',
      },
      h(
        'div',
        { display: 'flex', alignItems: 'center', gap: '14px' },
        h('div', {
          display: 'flex',
          width: '16px',
          height: '16px',
          borderRadius: '999px',
          backgroundColor: tema.borde,
        }),
        h(
          'div',
          {
            display: 'flex',
            fontWeight: 700,
            fontSize: `${esPortada ? 24 : 28}px`,
            letterSpacing: '0.02em',
            color: tema.ink,
          },
          marca,
        ),
      ),
      etiqueta
        ? h(
            'div',
            {
              display: 'flex',
              backgroundColor: tema.pillBg,
              color: tema.pillInk,
              fontSize: `${esPortada ? 20 : 22}px`,
              fontWeight: 700,
              padding: '10px 24px',
              borderRadius: '999px',
              letterSpacing: '0.05em',
            },
            etiqueta.toUpperCase(),
          )
        : null,
    ),
    // Cuerpo principal
    h(
      'div',
      {
        display: 'flex',
        flexDirection: 'column',
        gap: `${esPortada ? 18 : 28}px`,
        backgroundColor: cajaInterna ? col.fondo : 'transparent',
        color: cajaInterna ? col.texto : tema.ink,
        padding: cajaInterna ? `${esPortada ? 36 : 54}px` : '0px',
        borderRadius: cajaInterna ? '28px' : '0px',
        borderLeft: tema.modo === 'cita' || tema.modo === 'banda' ? `10px solid ${tema.borde}` : 'none',
        paddingLeft: tema.modo === 'cita' || tema.modo === 'banda' ? '36px' : cajaInterna ? `${esPortada ? 36 : 54}px` : '0px',
      },
      h(
        'div',
        {
          display: 'flex',
          fontFamily: titulosFont,
          fontSize: `${tamTitulo}px`,
          fontWeight: 700,
          lineHeight: 1.1,
          color: cajaInterna ? col.primario : tema.ink,
        },
        titulo,
      ),
      texto
        ? h(
            'div',
            {
              display: 'flex',
              fontSize: `${tamTexto}px`,
              lineHeight: 1.42,
              color: cajaInterna ? col.texto : tema.ink,
              opacity: 0.9,
              maxWidth: '92%',
            },
            texto,
          )
        : null,
    ),
    // Pie: barra de acento + llamado a la acción
    h(
      'div',
      {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        width: '100%',
        paddingTop: '24px',
        borderTop: `3px solid ${tema.borde}`,
      },
      llamada
        ? h(
            'div',
            {
              display: 'flex',
              backgroundColor: tema.pillBg,
              color: tema.pillInk,
              fontWeight: 700,
              fontSize: `${esPortada ? 22 : 26}px`,
              padding: `${esPortada ? '12px 24px' : '16px 32px'}`,
              borderRadius: '18px',
            },
            llamada,
          )
        : h(
            'div',
            {
              display: 'flex',
              fontSize: '22px',
              opacity: 0.78,
              color: tema.ink,
            },
            p.kit.eslogan ?? marca,
          ),
      h('div', {
        display: 'flex',
        width: '48px',
        height: '10px',
        borderRadius: '999px',
        backgroundColor: tema.borde,
      }),
    ),
  );
}

async function componerRespaldo(p: PeticionPlantilla): Promise<ImagenCompuesta> {
  const { ancho, alto } = DIMENSIONES[p.formato] ?? DIMENSIONES.cuadrado;
  const { titulos, cuerpo, fonts } = fuentesParaKit(p.kit);
  const arbol = construirArbolRespaldo(p, ancho, alto, titulos, cuerpo);

  const svg = await satori(arbol as never, { width: ancho, height: alto, fonts });
  const bytes = await svgAPngSeguro(svg, ancho);
  return {
    bytes,
    mime: 'image/png',
    ancho,
    alto,
    plantilla: `respaldo-${(p.variante ?? 0) % 7}`,
  };
}

let colaRender: Promise<unknown> = Promise.resolve();

/**
 * Compone una imagen de marca usando `motorPlantillas` (carril E) y cae de forma
 * transparente a nuestro compositor `satori + resvg` si el motor de E todavía no está listo.
 * Serializa los renders WASM cediendo un turno del ciclo de eventos entre cada imagen
 * para no bloquear temporizadores, HTTP ni pruebas concurrentes.
 */
/**
 * Quita emojis y símbolos de dibujo de un texto que va DENTRO de una imagen: las letras de la marca no los traen y salían
 * como un cuadrito o "≡" ("¿Tu pastel fue la estrella del día? 🎂"). En los textos para copiar sí se quedan.
 */
export function textoSinEmojis(t: string): string;
export function textoSinEmojis(t: string | undefined): string | undefined;
export function textoSinEmojis(t: string | undefined): string | undefined {
  if (t == null) return t;
  return t
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}\u{1F1E6}-\u{1F1FF}]/gu, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+([?!.,;:])/g, '$1')
    .trim();
}

export async function componerImagenMarca(peticion: PeticionPlantilla): Promise<ImagenCompuesta> {
  const p: PeticionPlantilla = {
    ...peticion,
    titulo: textoSinEmojis(peticion.titulo),
    texto: textoSinEmojis(peticion.texto),
    etiqueta: textoSinEmojis(peticion.etiqueta),
    llamada: textoSinEmojis(peticion.llamada),
  };
  const ejecutar = async (): Promise<ImagenCompuesta> => {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    try {
      return await motorPlantillas.componer(p);
    } catch {
      return componerRespaldo(p);
    }
  };
  const siguiente = colaRender.then(ejecutar, ejecutar);
  colaRender = siguiente.then(
    () => undefined,
    () => undefined,
  );
  return siguiente;
}

/** Genera y guarda una miniatura nítida de 192×144 PNG con los colores de la marca. */
export async function crearMiniaturaMarca(
  ctx: ContextoConstruccion,
  nombreArchivo: string,
  etiquetaSuperior: string,
  tituloPrincipal: string,
): Promise<ArchivoRef> {
  const col = paletaSegura(ctx.kit);
  const { titulos, cuerpo, fonts } = fuentesParaKit(ctx.kit);
  const ink = textoSobre(col.primario);

  const arbol = h(
    'div',
    {
      width: '384px',
      height: '288px',
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      backgroundColor: col.primario,
      color: ink,
      padding: '24px 28px',
      fontFamily: cuerpo,
      position: 'relative',
      overflow: 'hidden',
    },
    h('div', {
      display: 'flex',
      position: 'absolute',
      right: '-30px',
      top: '-30px',
      width: '140px',
      height: '140px',
      borderRadius: '999px',
      backgroundColor: col.acento,
      opacity: 0.28,
    }),
    h(
      'div',
      {
        display: 'flex',
        alignSelf: 'flex-start',
        backgroundColor: col.fondo,
        color: col.primario,
        fontSize: '18px',
        fontWeight: 700,
        padding: '6px 14px',
        borderRadius: '999px',
      },
      etiquetaSuperior,
    ),
    h(
      'div',
      {
        display: 'flex',
        fontFamily: titulos,
        fontSize: '34px',
        fontWeight: 700,
        lineHeight: 1.12,
        color: ink,
      },
      tituloPrincipal,
    ),
    h(
      'div',
      {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      },
      h('div', { display: 'flex', fontSize: '18px', fontWeight: 700, color: ink, opacity: 0.9 }, ctx.kit.nombre),
      h('div', { display: 'flex', width: '36px', height: '8px', borderRadius: '999px', backgroundColor: col.acento }),
    ),
  );

  const svg = await satori(arbol as never, { width: 384, height: 288, fonts });
  const bytes = await svgAPngSeguro(svg, 192);
  return ctx.archivos.guardar({
    nombre: nombreArchivo,
    mime: 'image/png',
    bytes,
    origen: 'generado',
  });
}

function inicialesDe(nombre: string): string {
  const palabras = nombre.split(/\s+/).filter((p) => p && !/^(de|del|la|las|el|los|y)$/i.test(p));
  const base = palabras.length >= 2 ? `${palabras[0][0]}${palabras[1][0]}` : nombre.replace(/\s+/g, '').slice(0, 2);
  return base.toUpperCase();
}

/** Logo vigente del kit como PNG (data URI) para incrustarlo; null si no hay o no se pudo. */
async function logoComoDataUri(kit: KitMarca, ancho: number): Promise<string | null> {
  const svg = kit.logo?.svg?.trim();
  if (!svg) return null;
  try {
    const png = await svgAPngSeguro(svg, ancho);
    return aDataUri(png, 'image/png');
  } catch {
    return null;
  }
}

/**
 * Miniatura de la cámara para la semana 1: las 7 publicaciones en cuadrícula sobre el color de la
 * marca (se lee de un vistazo que ya hay una semana hecha). 192×144 PNG.
 */
export async function crearMiniaturaPublicaciones(
  ctx: ContextoConstruccion,
  nombreArchivo: string,
  imagenes: { bytes: Uint8Array; mime: string }[],
): Promise<ArchivoRef> {
  const col = paletaSegura(ctx.kit);
  const { titulos, cuerpo, fonts } = fuentesParaKit(ctx.kit);
  const ink = textoSobre(col.primario);
  const celda = 80;
  const celdas = imagenes.slice(0, 7).map((img) =>
    h(
      'div',
      { display: 'flex', width: `${celda}px`, height: `${celda}px`, borderRadius: '8px', overflow: 'hidden' },
      { type: 'img', props: { src: aDataUri(img.bytes, img.mime), style: { width: `${celda}px`, height: `${celda}px`, objectFit: 'cover' } } },
    ),
  );
  celdas.push(
    h(
      'div',
      {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        width: `${celda}px`,
        height: `${celda}px`,
        borderRadius: '8px',
        backgroundColor: col.fondo,
        color: col.primario,
      },
      h('div', { display: 'flex', fontFamily: titulos, fontSize: '34px', fontWeight: 700, lineHeight: 1 }, String(Math.min(7, imagenes.length))),
      h('div', { display: 'flex', fontSize: '14px', fontWeight: 700, marginTop: '4px' }, 'listas'),
    ),
  );
  const arbol = h(
    'div',
    {
      width: '384px',
      height: '288px',
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      gap: '14px',
      backgroundColor: col.primario,
      padding: '0px 20px',
      fontFamily: cuerpo,
    },
    h(
      'div',
      { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
      h('div', { display: 'flex', fontFamily: titulos, fontSize: '24px', fontWeight: 700, color: ink }, 'Tu semana 1'),
      h('div', { display: 'flex', width: '36px', height: '8px', borderRadius: '999px', backgroundColor: col.acento }),
    ),
    h('div', { display: 'flex', flexWrap: 'wrap', gap: '8px', width: `${celda * 4 + 24}px` }, ...celdas),
  );
  const svg = await satori(arbol as never, { width: 384, height: 288, fonts });
  const bytes = await svgAPngSeguro(svg, 192);
  return ctx.archivos.guardar({ nombre: nombreArchivo, mime: 'image/png', bytes, origen: 'generado' });
}

/**
 * "Así se verá tu perfil": encabezado (logo o iniciales, nombre, descripción) y la cuadrícula con
 * las publicaciones de la semana, la más nueva primero, como se ven en Instagram o Facebook.
 * No muestra seguidores ni números que no sabemos. 1080×1350 PNG.
 */
export async function crearVistaPerfil(
  ctx: ContextoConstruccion,
  nombreArchivo: string,
  imagenes: { bytes: Uint8Array; mime: string }[],
  opciones: { red: string; bio: string; anteriores?: { bytes: Uint8Array; mime: string }[] },
): Promise<ArchivoRef> {
  const col = paletaSegura(ctx.kit);
  const { titulos, cuerpo, fonts } = fuentesParaKit(ctx.kit);
  const nombre = ctx.kit.nombre?.trim() || ctx.negocio.nombre?.trim() || 'Tu negocio';
  const logo = await logoComoDataUri(ctx.kit, 240);
  const inkPrim = textoSobre(col.primario);
  const ancho = 1080;
  const alto = 1350;
  const margen = 44;
  const anchoTarjeta = ancho - margen * 2;
  const gap = 5;
  const celda = Math.floor((anchoTarjeta - gap * 2) / 3);

  const recientes = [...imagenes].reverse();
  const anteriores = opciones.anteriores ?? [];
  const lista: ({ bytes: Uint8Array; mime: string } | null)[] = [...recientes, ...anteriores];
  while (lista.length < 9) lista.push(null);

  const avatar = h(
    'div',
    {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '176px',
      height: '176px',
      borderRadius: '999px',
      border: `6px solid ${col.acento}`,
      padding: '6px',
      backgroundColor: '#FFFFFF',
      flexShrink: 0,
    },
    logo
      ? h(
          'div',
          { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '152px', height: '152px', borderRadius: '999px', backgroundColor: col.fondo, overflow: 'hidden' },
          { type: 'img', props: { src: logo, style: { width: '120px', height: '120px', objectFit: 'contain' } } },
        )
      : h(
          'div',
          {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '152px',
            height: '152px',
            borderRadius: '999px',
            backgroundColor: col.primario,
            color: inkPrim,
            fontFamily: titulos,
            fontSize: '64px',
            fontWeight: 700,
          },
          inicialesDe(nombre),
        ),
  );

  const boton = (texto: string, lleno: boolean) =>
    h(
      'div',
      {
        display: 'flex',
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        height: '64px',
        borderRadius: '14px',
        backgroundColor: lleno ? col.primario : '#EFEFF1',
        color: lleno ? inkPrim : '#1F1B1D',
        fontSize: '26px',
        fontWeight: 700,
      },
      texto,
    );

  const celdas = lista.slice(0, 9).map((img) =>
    img
      ? h(
          'div',
          { display: 'flex', width: `${celda}px`, height: `${celda}px`, overflow: 'hidden' },
          { type: 'img', props: { src: aDataUri(img.bytes, img.mime), style: { width: `${celda}px`, height: `${celda}px`, objectFit: 'cover' } } },
        )
      : h('div', { display: 'flex', width: `${celda}px`, height: `${celda}px`, backgroundColor: '#F1F1F3' }),
  );

  const arbol = h(
    'div',
    {
      width: `${ancho}px`,
      height: `${alto}px`,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      backgroundColor: col.fondo,
      padding: `${margen}px ${margen}px 0px ${margen}px`,
      fontFamily: cuerpo,
    },
    h(
      'div',
      {
        display: 'flex',
        flexDirection: 'column',
        width: `${anchoTarjeta}px`,
        height: `${alto - margen}px`,
        backgroundColor: '#FFFFFF',
        borderRadius: '36px 36px 0px 0px',
        overflow: 'hidden',
        boxShadow: '0 10px 40px rgba(0,0,0,0.12)',
      },
      // Barra superior: nombre de la red
      h(
        'div',
        { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '30px 40px 10px 40px' },
        h('div', { display: 'flex', fontSize: '24px', fontWeight: 700, color: '#6B6B73', letterSpacing: '0.06em' }, opciones.red.toUpperCase()),
        h('div', { display: 'flex', fontSize: '24px', fontWeight: 700, color: col.primario }, 'Así se verá'),
      ),
      // Encabezado del perfil
      h(
        'div',
        { display: 'flex', alignItems: 'center', gap: '34px', padding: '18px 40px 0px 40px' },
        avatar,
        h(
          'div',
          { display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 },
          h('div', { display: 'flex', fontFamily: titulos, fontSize: nombre.length > 22 ? '40px' : '48px', fontWeight: 700, color: '#1F1B1D', lineHeight: 1.1 }, nombre),
          h('div', { display: 'flex', fontSize: '27px', color: '#3D3A40', lineHeight: 1.35 }, opciones.bio.length > 90 ? `${opciones.bio.slice(0, 88)}…` : opciones.bio),
          h('div', { display: 'flex', fontSize: '24px', color: '#6B6B73' }, `${Math.min(7, imagenes.length)} publicaciones nuevas esta semana`),
        ),
      ),
      h('div', { display: 'flex', gap: '14px', padding: '30px 40px 26px 40px' }, boton('Seguir', true), boton('Mensaje', false)),
      h('div', { display: 'flex', height: '3px', backgroundColor: '#1F1B1D', width: `${celda}px`, marginLeft: `${celda + gap}px` }),
      h('div', { display: 'flex', height: '1px', backgroundColor: '#E4E4E8', marginBottom: `${gap}px` }),
      h('div', { display: 'flex', flexWrap: 'wrap', gap: `${gap}px`, width: `${anchoTarjeta}px` }, ...celdas),
    ),
  );

  const svg = await satori(arbol as never, { width: ancho, height: alto, fonts });
  const bytes = await svgAPngSeguro(svg, ancho);
  return ctx.archivos.guardar({ nombre: nombreArchivo, mime: 'image/png', bytes, origen: 'generado' });
}

/** Componedor de foto de perfil cuadrada limpia (iniciales o logo + colores de marca). */
export async function crearFotoPerfilMarca(ctx: ContextoConstruccion, nombreArchivo: string): Promise<ArchivoRef> {
  const col = paletaSegura(ctx.kit);
  const { titulos, fonts } = fuentesParaKit(ctx.kit);
  const nombre = ctx.kit.nombre.trim() || ctx.negocio.nombre?.trim() || 'Tu negocio';
  const palabras = nombre.split(/\s+/).filter(Boolean);
  const iniciales = (palabras.length >= 2 ? `${palabras[0][0]}${palabras[1][0]}` : nombre.slice(0, 2)).toUpperCase();
  const ink = textoSobre(col.primario);

  const arbol = h(
    'div',
    {
      width: '800px',
      height: '800px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: col.primario,
      position: 'relative',
      overflow: 'hidden',
    },
    h('div', {
      display: 'flex',
      position: 'absolute',
      width: '660px',
      height: '660px',
      borderRadius: '999px',
      border: `14px solid ${col.acento}`,
      opacity: 0.85,
    }),
    h(
      'div',
      {
        display: 'flex',
        fontFamily: titulos,
        fontSize: '280px',
        fontWeight: 700,
        color: ink,
        lineHeight: 1,
      },
      iniciales,
    ),
    h(
      'div',
      {
        display: 'flex',
        fontFamily: titulos,
        fontSize: '42px',
        fontWeight: 700,
        color: col.fondo,
        marginTop: '14px',
        letterSpacing: '0.06em',
      },
      nombre.length <= 22 ? nombre : `${nombre.slice(0, 20)}…`,
    ),
  );

  const svg = await satori(arbol as never, { width: 800, height: 800, fonts });
  const bytes = await svgAPngSeguro(svg, 800);
  return ctx.archivos.guardar({
    nombre: nombreArchivo,
    mime: 'image/png',
    bytes,
    origen: 'generado',
  });
}

/* ═══════════════════════════ Dibujos propios de otras soluciones ═══════════════════════════ */

/** Nodo de dibujo (como un `div` con su estilo). Todo `div` con más de un hijo debe llevar `display: 'flex'`. */
export const nodo = h;
export type { NodoSatori };

/**
 * Dibuja un árbol de nodos como PNG con las letras que se pidan (las del proyecto, nada remoto). Lo usan las
 * soluciones de Google (cómo te ve Google) y de competencia (marcador). Lanza si algo falla: quien llama sigue sin imagen.
 */
export async function dibujarPng(arbol: NodoSatori, ancho: number, alto: number, familias: string[] = ['Plus Jakarta Sans']): Promise<Uint8Array> {
  const fonts: { name: string; data: ArrayBuffer; weight: 400 | 700; style: 'normal' }[] = [];
  for (const fam of [...new Set([...familias, 'Plus Jakarta Sans'])]) {
    fonts.push({ name: fam, data: cargarFuenteBuffer(fam, 400).data, weight: 400, style: 'normal' });
    fonts.push({ name: fam, data: cargarFuenteBuffer(fam, 700).data, weight: 700, style: 'normal' });
  }
  const svg = await satori(arbol as never, { width: ancho, height: alto, fonts });
  return svgAPngSeguro(svg, ancho);
}
