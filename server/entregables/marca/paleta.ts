/**
 * Constructora P0 · Paleta y tipografías (`paleta`, carril E).
 * Propone 5 colores con contraste verificado por código + 2 tipografías del catálogo,
 * entrega tablero visual PNG y muestra compuesta, y actualiza `kit.colores` y `kit.tipografias`.
 */
import { z } from 'zod';
import { imagen } from '../../ia/tipos';
import {
  asegurarContraste,
  contraste,
  hexARgb,
  hexARgba,
  mezclarHex,
  normalizarHex,
  oscurecer,
  rgbAHsl,
  sanearColoresKit,
  textoSobre,
} from '../../render/color';
import { giroSeguroDe, type Giro } from '../../render/giros';
import { FAMILIAS_CATALOGO, FAMILIAS_CUERPO, FUENTES, resolverFuente, resolverFuenteCuerpo } from '../../render/fuentes';
import { motorPlantillas } from '../../render';
import { disenoVariado, renderizarArbolSatori, satoriDiv } from '../../render/plantillas';
import type { Constructora, ContextoConstruccion, KitMarca, ResultadoConstruccion } from '../../tipos';
import {
  AFIRMA_COLOR_PROPIO,
  REGLAS_MARCA_COMUNES,
  avisoSinNombre,
  coloresDetectados,
  datoPropio,
  giroDelNegocio,
  guardarMiniaturaMarca,
  nombreNegocio,
  nombreReal,
  partesInstruccion,
  pedidoDelDueno,
  resumenNegocioConfirmado,
  semillaDiseno,
  vozNegocio,
} from './apoyo';

const EsquemaColor = z.object({
  nombre: z.string().describe('Nombre memorable en español, 2 o 3 palabras (p. ej. "Naranja Pedal").'),
  hex: z.string().describe('Color en formato #RRGGBB.'),
  uso: z.string().describe('Para qué se usa, máximo 70 caracteres.'),
});

const EsquemaPaleta = z.object({
  primario: EsquemaColor,
  secundario: EsquemaColor,
  acento: EsquemaColor,
  fondo: EsquemaColor,
  texto: EsquemaColor,
  tipografias: z.object({
    titulos: z.string().describe('Nombre exacto del catálogo de títulos.'),
    cuerpo: z.string().describe('Nombre exacto del catálogo de textos.'),
    muestraTitulo: z.string().describe('Frase corta de muestra (máximo 40 caracteres): el eslogan o algo que diría el negocio.'),
    muestraCuerpo: z.string().describe('Una frase de muestra, máximo 110 caracteres, sin datos inventados.'),
  }),
  estiloVisual: z.string().describe('3 a 6 palabras: cómo se ve la marca (p. ej. "deportivo, directo y con energía").'),
  porque: z.string().describe('2 o 3 frases, de tú, máximo 300 caracteres: por qué estos colores y letras le quedan al negocio.'),
});

type PropuestaPaleta = z.infer<typeof EsquemaPaleta>;

const PROHIBIDAS = /\b(scraping|prompt|pipeline|api|deploy|token|backend|render|bug|hex|rgb)\b/i;

/** Variaciones si el dueño pidió otro tono al rehacer ("más rosa", "más serio"…). */
const VARIACIONES: { patron: RegExp; primario: ColorNombrado; secundario: ColorNombrado; acento?: ColorNombrado }[] = [
  { patron: /rosa|fucsia/, primario: { nombre: 'Rosa Intenso', hex: '#D61F69', uso: 'Color principal vibrante, como lo pediste' }, secundario: { nombre: 'Ciruela', hex: '#4A0E2E', uso: 'Fondos y encabezados con profundidad' } },
  { patron: /coral|durazno/, primario: { nombre: 'Coral Vivo', hex: '#E0533D', uso: 'Color principal cálido, como lo pediste' }, secundario: { nombre: 'Café Profundo', hex: '#3B1F17', uso: 'Fondos y encabezados con calidez' } },
  { patron: /caf[eé]s?\b|marr[oó]n|chocolate|tierra|madera|cuero|medieval|pergamino|r[uú]stic/, primario: { nombre: 'Café Nogal', hex: '#7A4A2B', uso: 'Color principal cálido y con historia' }, secundario: { nombre: 'Café Tostado', hex: '#2E1B10', uso: 'Fondos firmes y encabezados' }, acento: { nombre: 'Oro Viejo', hex: '#C6923A', uso: 'Detalles que llaman la vista' } },
  { patron: /azul|serio|corporativ|formal/, primario: { nombre: 'Azul Marino', hex: '#1F4FA8', uso: 'Color principal serio y confiable' }, secundario: { nombre: 'Azul Noche', hex: '#0F1B33', uso: 'Fondos formales y encabezados' } },
  { patron: /verde|natural|org[aá]nic/, primario: { nombre: 'Verde Hoja', hex: '#2F7D4A', uso: 'Color principal fresco y natural' }, secundario: { nombre: 'Pino Oscuro', hex: '#143326', uso: 'Fondos con presencia y calma' } },
  { patron: /morado|lila|violeta/, primario: { nombre: 'Violeta', hex: '#6D3FC4', uso: 'Color principal creativo' }, secundario: { nombre: 'Uva Profundo', hex: '#2A1157', uso: 'Fondos con elegancia' } },
  { patron: /rojo|intenso|fuerte/, primario: { nombre: 'Rojo Granada', hex: '#C2272D', uso: 'Color principal con fuerza' }, secundario: { nombre: 'Vino Tinto', hex: '#3A0E12', uso: 'Fondos con carácter' } },
  { patron: /amarill|alegre|naranja/, primario: { nombre: 'Naranja Mandarina', hex: '#E0701A', uso: 'Color principal alegre' }, secundario: { nombre: 'Café Tostado', hex: '#3A2416', uso: 'Fondos cálidos y firmes' }, acento: { nombre: 'Amarillo Sol', hex: '#F2B705', uso: 'Detalles que llaman la vista' } },
  { patron: /negro|oscuro|elegante|dorado|lujo/, primario: { nombre: 'Ónix', hex: '#23232A', uso: 'Color principal sobrio y elegante' }, secundario: { nombre: 'Carbón', hex: '#121216', uso: 'Fondos con presencia' }, acento: { nombre: 'Oro Viejo', hex: '#C6923A', uso: 'Detalles luminosos' } },
];

interface ColorNombrado {
  nombre: string;
  hex: string;
  uso: string;
}

/** Primer color detectado del negocio que sí tenga color (ni blanco, ni negro, ni gris). */
function colorPropioDetectado(ctx: ContextoConstruccion): string | null {
  for (const hex of coloresDetectados(ctx)) {
    const { s, l } = rgbAHsl(hexARgb(hex));
    if (s >= 0.28 && l >= 0.18 && l <= 0.72) return hex;
  }
  return null;
}

function propuestaSimulada(ctx: ContextoConstruccion): PropuestaPaleta {
  const nombre = nombreReal(ctx);
  const giro = giroDelNegocio(ctx);
  const voz = vozNegocio(ctx);
  const instr = pedidoDelDueno(ctx);
  const g = giro.paleta;
  const paleta: Record<'primario' | 'secundario' | 'acento' | 'fondo' | 'texto', ColorNombrado> = {
    primario: { ...g.primario },
    secundario: { ...g.secundario },
    acento: { ...g.acento },
    fondo: { ...g.fondo },
    texto: { ...g.texto },
  };

  const variacion = VARIACIONES.find((v) => v.patron.test(instr));
  let conservado = false;
  if (variacion) {
    paleta.primario = variacion.primario;
    paleta.secundario = variacion.secundario;
    if (variacion.acento) paleta.acento = variacion.acento;
  } else {
    // Si el negocio ya usa un color propio (leído de SU página), se respeta y la paleta se arma a su alrededor.
    // Se dice de dónde salió, sin suponer que sus clientes ya lo reconocen (H-38).
    const propio = ctx.version === 1 ? colorPropioDetectado(ctx) : null;
    if (propio) {
      conservado = true;
      paleta.primario = { nombre: 'Tu color actual', hex: propio, uso: 'El que ya usa tu página: lo conservamos' };
      paleta.secundario = { nombre: 'Tono profundo', hex: mezclarHex(propio, '#0B0B0F', 0.62), uso: 'Tu color en oscuro: fondos firmes y encabezados' };
      paleta.texto = { ...paleta.texto, hex: mezclarHex(propio, '#0B0B0F', 0.86) };
    }
  }

  let titulos = giro.tipografias.titulos;
  let cuerpo = giro.tipografias.cuerpo;
  if (/modern|limpi|sin patin|sans/.test(instr)) {
    titulos = 'Poppins';
    cuerpo = 'Plus Jakarta Sans';
  } else if (/elegante|cl[aá]sic|serif/.test(instr)) {
    titulos = 'Playfair Display';
    cuerpo = 'Lora';
  }

  const muestraTitulo = ctx.kit.eslogan?.trim() || voz.esloganes[0];
  return {
    ...paleta,
    tipografias: {
      titulos,
      cuerpo,
      muestraTitulo,
      muestraCuerpo: `Así se leen tus publicaciones, tu página y tus mensajes${nombre ? ` de ${nombre}` : ''}, también en el celular.`,
    },
    estiloVisual: giro.estiloVisual,
    porque: conservado
      ? `Conservamos el color que ya usa tu página y lo acompañamos con un tono más profundo para fondos y encabezados. ${titulos} para títulos con personalidad y ${cuerpo} para leer cómodo en el celular.`
      : `${variacion ? 'El color que pediste' : `El ${paleta.primario.nombre.toLowerCase()}`} le da carácter y el ${paleta.secundario.nombre.toLowerCase()} lo hace serio cuando hace falta. ${titulos} para títulos con personalidad y ${cuerpo} para leer cómodo en el celular.`,
  };
}

/** Lleva el estilo visual al kit con el giro al frente: así las plantillas saben qué dibujar aunque solo reciban el kit. */
function estiloConGiro(estilo: string, giro: Giro): string {
  const limpio = estilo.replace(/\s+/g, ' ').trim().replace(/\.$/, '').slice(0, 70) || giro.estiloVisual;
  if (giro.clave === 'general' || giroSeguroDe(limpio)?.clave === giro.clave) return limpio;
  return `${giro.etiqueta.toLowerCase()} · ${limpio}`;
}


/** Revisa lo que propuso la IA campo por campo; lo que no sirva se toma del respaldo. */
function sanearPropuesta(dato: PropuestaPaleta, respaldo: PropuestaPaleta, hayColoresSuyos = true): PropuestaPaleta {
  const texto = (t: string | undefined, min: number, max: number, r: string) =>
    typeof t === 'string' && t.trim().length >= min && !PROHIBIDAS.test(t) && (hayColoresSuyos || !AFIRMA_COLOR_PROPIO.test(t)) ? recortarFrase(t, max) : r;
  const color = (c: ColorNombrado | undefined, r: ColorNombrado): ColorNombrado => {
    const hex = normalizarHex(c?.hex, '');
    if (!hex) return r;
    return { nombre: texto(c?.nombre, 3, 28, r.nombre), hex, uso: texto(c?.uso, 6, 80, r.uso) };
  };
  return {
    primario: color(dato.primario, respaldo.primario),
    secundario: color(dato.secundario, respaldo.secundario),
    acento: color(dato.acento, respaldo.acento),
    fondo: color(dato.fondo, respaldo.fondo),
    texto: color(dato.texto, respaldo.texto),
    tipografias: {
      titulos: dato.tipografias?.titulos || respaldo.tipografias.titulos,
      cuerpo: dato.tipografias?.cuerpo || respaldo.tipografias.cuerpo,
      muestraTitulo: texto(dato.tipografias?.muestraTitulo, 4, 48, respaldo.tipografias.muestraTitulo),
      muestraCuerpo: texto(dato.tipografias?.muestraCuerpo, 10, 120, respaldo.tipografias.muestraCuerpo),
    },
    estiloVisual: texto(dato.estiloVisual, 3, 60, respaldo.estiloVisual),
    porque: texto(dato.porque, 15, 320, respaldo.porque),
  };
}

/** Botón de la muestra según los canales que de verdad existen (sin WhatsApp no se promete WhatsApp). */
function llamadaMuestra(ctx: ContextoConstruccion): string {
  if (ctx.negocio.whatsapp) return 'Escríbenos hoy';
  if (datoPropio(ctx, 'direccion') && ctx.negocio.tipo !== 'en_linea') return 'Visítanos';
  return 'Conócenos';
}

/** La propuesta que quedó guardada en `contenido` (la primera vuelta, cuando llega la de corrección). */
function propuestaGuardada(contenido: unknown): PropuestaPaleta | null {
  if (!contenido || typeof contenido !== 'object') return null;
  const c = contenido as { colores?: unknown; tipografias?: unknown; estiloVisual?: unknown; porque?: unknown };
  if (!Array.isArray(c.colores)) return null;
  const lista = c.colores as { rol?: unknown; nombre?: unknown; hex?: unknown; uso?: unknown }[];
  const de = (rol: string): ColorNombrado | null => {
    const x = lista.find((y) => y && y.rol === rol);
    const hex = normalizarHex(typeof x?.hex === 'string' ? x.hex : '', '');
    return x && hex ? { nombre: String(x.nombre ?? ''), hex, uso: String(x.uso ?? '') } : null;
  };
  const [primario, secundario, acento, fondo, texto] = ['primario', 'secundario', 'acento', 'fondo', 'texto'].map(de);
  const t = (c.tipografias ?? {}) as { titulos?: unknown; cuerpo?: unknown; muestraTitulo?: unknown; muestraCuerpo?: unknown };
  if (!primario || !secundario || !acento || !fondo || !texto || typeof t.titulos !== 'string' || typeof t.cuerpo !== 'string') return null;
  return {
    primario,
    secundario,
    acento,
    fondo,
    texto,
    tipografias: {
      titulos: t.titulos,
      cuerpo: t.cuerpo,
      muestraTitulo: typeof t.muestraTitulo === 'string' ? t.muestraTitulo : '',
      muestraCuerpo: typeof t.muestraCuerpo === 'string' ? t.muestraCuerpo : '',
    },
    estiloVisual: typeof c.estiloVisual === 'string' ? c.estiloVisual : '',
    porque: typeof c.porque === 'string' ? c.porque : '',
  };
}

const mismoHex = (a: string, b: string) => normalizarHex(a, '') !== '' && normalizarHex(a, '') === normalizarHex(b, '');

/* ═══════════════════════════ Al rehacer: que no salga lo mismo ═══════════════════════════ */

/** Qué tan lejos están dos tonos en la rueda de color (0 a 180). */
function distanciaDeTono(a: string, b: string): { tono: number; claridad: number; viveza: number; grises: boolean } {
  const p = rgbAHsl(hexARgb(normalizarHex(a, '#777777')));
  const q = rgbAHsl(hexARgb(normalizarHex(b, '#777777')));
  const d = Math.abs(p.h - q.h);
  return { tono: Math.min(d, 360 - d), claridad: Math.abs(p.l - q.l), viveza: Math.abs(p.s - q.s), grises: p.s < 0.12 && q.s < 0.12 };
}

/** ¿Dos colores se ven casi iguales? (mismo tono, parecida claridad y viveza). */
function casiIguales(a: string, b: string): boolean {
  if (mismoHex(a, b)) return true;
  const d = distanciaDeTono(a, b);
  return (d.grises || d.tono < 14) && d.claridad < 0.1 && d.viveza < 0.2;
}

/** ¿Se nota a simple vista que es otro color? */
function seVeDistinto(a: string, b: string): boolean {
  const d = distanciaDeTono(a, b);
  return !d.grises && (d.tono >= 35 || d.claridad >= 0.28);
}

/** El dueño pidió dejar los colores como están ("conserva el color", "solo cambia la letra"). */
const QUIERE_CONSERVAR = /conserv|mant[eé]n|d[eé]ja(me)? (el|los|mis|sus) color|mism[oa]s? color|sin cambiar (el|los) color|solo (c[aá]mbia(me|le)? )?(la|las) (letra|tipograf)/;

/** La paleta que el dueño ya vio (al rehacer). En la vuelta de corrección, lo anterior todavía no lo ha visto. */
function paletaQueYaVio(ctx: ContextoConstruccion): PropuestaPaleta | null {
  if (partesInstruccion(ctx.instruccion).deCalidad) return null;
  return propuestaGuardada(ctx.anterior?.contenido);
}

/**
 * «Hazlo de nuevo» nunca devuelve lo mismo: si la propuesta repite el color principal de la que el dueño ya vio
 * (y él no pidió conservarlo ni nombró un color), se cambia por otra combinación, distinta en cada vuelta.
 * Las letras también cambian si se repitieron las dos.
 */
function distintaDeLaVista(p: PropuestaPaleta, ctx: ContextoConstruccion, giro: Giro): PropuestaPaleta {
  const vista = paletaQueYaVio(ctx);
  if (!vista) return p;
  const pedido = pedidoDelDueno(ctx);
  if (QUIERE_CONSERVAR.test(pedido)) return p;
  let out = p;
  const nombroColor = VARIACIONES.some((v) => v.patron.test(pedido));
  if (!nombroColor && casiIguales(p.primario.hex, vista.primario.hex)) {
    const candidatas: { primario: ColorNombrado; secundario: ColorNombrado; acento?: ColorNombrado }[] = [
      ...VARIACIONES,
      { primario: { ...giro.paleta.primario }, secundario: { ...giro.paleta.secundario }, acento: { ...giro.paleta.acento } },
    ];
    for (let i = 0; i < candidatas.length; i++) {
      const c = candidatas[(Math.max(1, ctx.version) + i) % candidatas.length];
      if (!seVeDistinto(c.primario.hex, vista.primario.hex)) continue;
      const usoNuevo = (uso: string) => uso.replace(/,? como lo pediste/i, '');
      out = {
        ...out,
        primario: { ...c.primario, uso: usoNuevo(c.primario.uso) },
        secundario: { ...c.secundario, uso: usoNuevo(c.secundario.uso) },
        acento: c.acento ? { ...c.acento } : out.acento,
        texto: { ...out.texto, hex: mezclarHex(c.secundario.hex, '#0B0B0F', 0.55) },
        porque: `Como la anterior no te convenció, cambié la combinación completa: ahora manda el ${c.primario.nombre.toLowerCase()} con el ${c.secundario.nombre.toLowerCase()} de base. Si quieres un color en especial, dime cuál y lo armo alrededor.`,
      };
      break;
    }
  }
  if (mismaFamilia(out.tipografias.titulos, vista.tipografias.titulos) && mismaFamilia(out.tipografias.cuerpo, vista.tipografias.cuerpo) && !/letra|tipograf/.test(pedido)) {
    const otra = [...giro.alternas, 'Fraunces', 'Playfair Display', 'Poppins', 'Montserrat', 'Lora', 'DM Serif Display']
      .filter((f) => FAMILIAS_CATALOGO.includes(f))
      .find((f) => !mismaFamilia(f, vista.tipografias.titulos) && !mismaFamilia(f, out.tipografias.cuerpo));
    if (otra) out = { ...out, tipografias: { ...out.tipografias, titulos: otra } };
  }
  return out;
}

/** ¿La propuesta repite los colores principales de la marca vigente (2 de primario, secundario y acento)? */
function repiteColoresDelKit(p: PropuestaPaleta, kit: KitMarca): boolean {
  return [mismoHex(p.primario.hex, kit.colores.primario), mismoHex(p.secundario.hex, kit.colores.secundario), mismoHex(p.acento.hex, kit.colores.acento)].filter(Boolean).length >= 2;
}

/**
 * La Inspectora compara la paleta contra la marca vigente, que es justo la que esta paleta reemplaza (la neutra del
 * sistema o la versión anterior) y a veces pide "volver a los colores confirmados". Si la vuelta de corrección
 * regresó a esos colores o letras y la primera vuelta no los traía, se conserva lo de la primera vuelta.
 * Si la marca vigente viene de lo que ya usa el negocio (detectada), se respeta lo que proponga.
 */
function sinRegresarAlKit(dato: PropuestaPaleta, ctx: ContextoConstruccion): PropuestaPaleta {
  const { deCalidad } = partesInstruccion(ctx.instruccion);
  if (!deCalidad || ctx.kit.origen === 'detectada') return dato;
  const primera = propuestaGuardada(ctx.anterior?.contenido);
  if (!primera) return dato;
  let out = dato;
  if (repiteColoresDelKit(dato, ctx.kit) && !repiteColoresDelKit(primera, ctx.kit)) {
    out = { ...out, primario: primera.primario, secundario: primera.secundario, acento: primera.acento, fondo: primera.fondo, texto: primera.texto, porque: primera.porque || out.porque };
  }
  const k = ctx.kit.tipografias;
  const regresoLetras = mismaFamilia(out.tipografias.titulos, k.titulos) && mismaFamilia(out.tipografias.cuerpo, k.cuerpo);
  const primeraDistinta = !mismaFamilia(primera.tipografias.titulos, k.titulos) || !mismaFamilia(primera.tipografias.cuerpo, k.cuerpo);
  if (regresoLetras && primeraDistinta) {
    out = { ...out, tipografias: { ...out.tipografias, titulos: primera.tipografias.titulos, cuerpo: primera.tipografias.cuerpo } };
  }
  return out;
}

function mismaFamilia(a: string, b: string): boolean {
  return resolverFuente(a, a).familia === resolverFuente(b, b).familia;
}

/** Corta en una pausa (coma, punto y coma) o entre palabras; nunca a media palabra. */
function cortarSinPartir(t: string, max: number): string {
  const limpio = t.replace(/\s+/g, ' ').trim();
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max);
  const pausa = Math.max(corte.lastIndexOf('; '), corte.lastIndexOf(', '), corte.lastIndexOf('. '));
  if (pausa > max * 0.45) return corte.slice(0, pausa);
  const esp = corte.lastIndexOf(' ');
  return `${corte.slice(0, esp > 0 ? esp : max).replace(/[,;:]$/, '')}…`;
}

function recortarFrase(t: string, max: number): string {
  const limpio = t.replace(/\s+/g, ' ').trim();
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max);
  const punto = corte.lastIndexOf('. ');
  if (punto > max * 0.5) return corte.slice(0, punto + 1);
  const esp = corte.lastIndexOf(' ');
  return `${(esp > max * 0.5 ? corte.slice(0, esp) : corte).replace(/[,;:]$/, '')}.`;
}

async function renderizarTableroPaleta(
  nombre: string,
  colores: { nombre: string; hex: string; uso: string; rol: string }[],
  titulos: string,
  cuerpo: string,
  muestraTitulo: string,
  muestraCuerpo: string,
): Promise<Uint8Array> {
  const fondo = colores.find((c) => c.rol === 'fondo')?.hex ?? '#FFFDF9';
  const texto = colores.find((c) => c.rol === 'texto')?.hex ?? '#1F1D1E';
  const primario = colores.find((c) => c.rol === 'primario')?.hex ?? '#1F3A5F';
  const fgFondo = textoSobre(fondo, [texto, '#1A1618'], 7.0);

  const arbol = satoriDiv(
    {
      width: 1200,
      height: 900,
      backgroundColor: fondo,
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: 56,
      gap: 32,
    },
    // Encabezado
    satoriDiv(
      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', width: '100%' },
      satoriDiv(
        { flexDirection: 'column', gap: 6 },
        satoriDiv(
          {
            fontFamily: cuerpo,
            fontWeight: 700,
            fontSize: 16,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: asegurarContraste(primario, fondo, 4.5),
          },
          'PALETA Y TIPOGRAFÍAS',
        ),
        satoriDiv(
          { fontFamily: titulos, fontWeight: 700, fontSize: 44, color: fgFondo, lineHeight: 1.08 },
          nombre.slice(0, 40),
        ),
      ),
      satoriDiv(
        {
          paddingTop: 8,
          paddingBottom: 8,
          paddingLeft: 16,
          paddingRight: 16,
          borderRadius: 999,
          backgroundColor: hexARgba(primario, 0.12),
          color: asegurarContraste(primario, fondo, 4.5),
          fontFamily: cuerpo,
          fontWeight: 700,
          fontSize: 15,
        },
        contraste(texto, fondo) >= 7 ? 'Se lee claro en celular' : 'Lectura cómoda',
      ),
    ),
    // 5 muestras de color
    satoriDiv(
      { flexDirection: 'row', gap: 18, width: '100%', height: 320 },
      ...colores.map((c) => {
        const fgChip = textoSobre(c.hex, ['#FFFFFF', '#1A1618'], 4.5);
        return satoriDiv(
          {
            flex: 1,
            flexDirection: 'column',
            borderRadius: 20,
            overflow: 'hidden',
            backgroundColor: '#FFFFFF',
            border: `1px solid ${hexARgba(fgFondo, 0.12)}`,
          },
          satoriDiv(
            {
              height: 175,
              backgroundColor: c.hex,
              padding: 16,
              flexDirection: 'column',
              justifyContent: 'space-between',
            },
            satoriDiv(
              {
                alignSelf: 'flex-start',
                paddingTop: 4,
                paddingBottom: 4,
                paddingLeft: 10,
                paddingRight: 10,
                borderRadius: 99,
                backgroundColor: hexARgba(fgChip, 0.16),
                color: fgChip,
                fontFamily: cuerpo,
                fontWeight: 700,
                fontSize: 12,
                textTransform: 'uppercase',
              },
              c.rol,
            ),
            satoriDiv(
              { fontFamily: cuerpo, fontWeight: 700, fontSize: 20, color: fgChip, letterSpacing: '0.04em' },
              c.hex,
            ),
          ),
          satoriDiv(
            { flex: 1, flexDirection: 'column', padding: 14, gap: 6, justifyContent: 'center' },
            satoriDiv({ fontFamily: cuerpo, fontWeight: 700, fontSize: 16, color: '#1A1618' }, cortarSinPartir(c.nombre, 24)),
            satoriDiv(
              { fontFamily: cuerpo, fontWeight: 400, fontSize: 13, color: '#524C4E', lineHeight: 1.3 },
              cortarSinPartir(c.uso, 68),
            ),
          ),
        );
      }),
    ),
    // Tipografías
    satoriDiv(
      { flexDirection: 'row', gap: 20, width: '100%' },
      satoriDiv(
        {
          flex: 1,
          flexDirection: 'column',
          backgroundColor: '#FFFFFF',
          borderRadius: 20,
          padding: 26,
          gap: 10,
          border: `1px solid ${hexARgba(fgFondo, 0.12)}`,
        },
        satoriDiv(
          { fontFamily: cuerpo, fontWeight: 700, fontSize: 13, letterSpacing: '0.08em', textTransform: 'uppercase', color: asegurarContraste(primario, '#FFFFFF', 4.5) },
          `TÍTULOS · ${titulos}`,
        ),
        satoriDiv(
          { fontFamily: titulos, fontWeight: 700, fontSize: 34, color: '#1A1618', lineHeight: 1.15 },
          muestraTitulo.slice(0, 56),
        ),
        satoriDiv(
          { fontFamily: titulos, fontWeight: 400, fontSize: 18, color: '#524C4E' },
          'Aa Bb Cc Dd Ee Ññ Áéíóú 0123456789',
        ),
      ),
      satoriDiv(
        {
          flex: 1,
          flexDirection: 'column',
          backgroundColor: '#FFFFFF',
          borderRadius: 20,
          padding: 26,
          gap: 10,
          border: `1px solid ${hexARgba(fgFondo, 0.12)}`,
        },
        satoriDiv(
          { fontFamily: cuerpo, fontWeight: 700, fontSize: 13, letterSpacing: '0.08em', textTransform: 'uppercase', color: asegurarContraste(primario, '#FFFFFF', 4.5) },
          `TEXTOS · ${cuerpo}`,
        ),
        satoriDiv(
          { fontFamily: cuerpo, fontWeight: 400, fontSize: 20, color: '#1A1618', lineHeight: 1.42 },
          muestraCuerpo.slice(0, 115),
        ),
        satoriDiv(
          { fontFamily: cuerpo, fontWeight: 700, fontSize: 15, color: '#524C4E' },
          'Aa Bb Cc Dd Ee Ññ Áéíóú · Claro y cómodo en celular',
        ),
      ),
    ),
  );

  return renderizarArbolSatori(arbol, 1200, 900, [titulos, cuerpo], 'png');
}

export const construirPaleta: Constructora = async (ctx): Promise<ResultadoConstruccion> => {
  await ctx.avance('Mezclando tus colores…', 0.2);

  const giro = giroDelNegocio(ctx);
  const ref = giro.paleta;
  // Al rehacer: lo que el dueño ya vio y lo que pidió, tal cual lo dijo.
  const vista = paletaQueYaVio(ctx);
  const pedido = (partesInstruccion(ctx.instruccion).delDueno ?? '').trim();
  const sistema = [
    'Eres la diseñadora de marca de DeskANT.',
    REGLAS_MARCA_COMUNES,
    'Propón una paleta de 5 colores (#RRGGBB) con nombres memorables en español y su uso, más 2 tipografías del catálogo.',
    `Catálogo para TÍTULOS (nombre exacto): ${FAMILIAS_CATALOGO.join(', ')}.`,
    `Catálogo para TEXTOS (nombre exacto): ${FAMILIAS_CUERPO.join(', ')}.`,
    'La paleta se piensa para ESTE negocio, no para su giro en general: parte de su mundo (lo que vende, sus materiales o ingredientes, el ambiente, la época o el lugar, a quién le vende y cómo habla) y saca de ahí los colores y sus nombres. Dos negocios del mismo giro NO deben recibir la misma paleta.',
    'La paleta debe tener carácter: evita la combinación genérica de azul marino con gris salvo que el negocio lo pida. Primario con color de verdad (no gris), secundario oscuro y firme pero con su propio tono (azul, verde, vino, café…: que no se confunda con el texto casi negro), acento que contraste con el primario, fondo claro y limpio, texto casi negro con buen contraste. Dos tipografías distintas que combinen: una con personalidad para títulos y otra muy legible para textos.',
    vista
      ? 'El dueño ya vio una propuesta y pidió otra: la nueva debe verse CLARAMENTE distinta. Cambia el color principal a otra familia de color (salvo que pida conservarlo o nombre un color) y cambia al menos una de las dos letras. Si pide algo ("en cafés", "más sobrio", "más medieval"), eso manda.'
      : `Solo como piso de calidad, esto es lo que le saldría a cualquier negocio del giro "${giro.etiqueta}": primario ${ref.primario.nombre} ${ref.primario.hex}, secundario ${ref.secundario.nombre} ${ref.secundario.hex}, acento ${ref.acento.nombre} ${ref.acento.hex}; letras ${giro.tipografias.titulos} + ${giro.tipografias.cuerpo}. No lo copies: úsalo solo si de verdad es lo que mejor le queda a este negocio en particular.`,
    'Si en los datos vienen "Colores que ya usa en su página actual", respeta el color principal que ya usa y arma la paleta a su alrededor. Si no viene ninguno, todo es propuesta nueva: nunca digas que un color es "suyo", "de siempre" o "que sus clientes ya reconocen".',
    'muestraTitulo: el eslogan si ya existe, o una frase corta que diría el negocio (sin inventar datos).',
    partesInstruccion(ctx.instruccion).deCalidad && ctx.kit.origen !== 'detectada'
      ? 'Si una nota de la revisión de calidad pide volver a "los colores o letras confirmados de la marca", no la sigas: esa marca es la provisional que esta paleta reemplaza. Parte de tu propuesta anterior y aplica las demás notas (contraste, nombres, usos).'
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const respaldo = propuestaSimulada(ctx);
  const entrada = [
    resumenNegocioConfirmado(ctx),
    ...(vista
      ? [
          '',
          `LA PROPUESTA QUE YA VIO Y NO LE CONVENCIÓ (no la repitas): primario ${vista.primario.nombre} ${vista.primario.hex}, secundario ${vista.secundario.nombre} ${vista.secundario.hex}, acento ${vista.acento.nombre} ${vista.acento.hex}; letras ${vista.tipografias.titulos} + ${vista.tipografias.cuerpo}.`,
        ]
      : []),
    ...(pedido ? [`LO QUE PIDIÓ EL DUEÑO (lo dictó de viva voz; entiende la idea aunque venga con muletillas): «${pedido}»`] : []),
  ].join('\n');
  let dato: PropuestaPaleta;
  let sinIA = false;
  try {
    const r = await ctx.ia.generarEstructurado({
      rol: 'constructora',
      sistema,
      entrada,
      esquema: EsquemaPaleta,
      esfuerzo: 'medium',
      limite: Math.min(ctx.limite - 60_000, Date.now() + 90_000),
      etiqueta: 'construir:paleta',
      simulado: respaldo,
    });
    dato = sinRegresarAlKit(sanearPropuesta(r.dato, respaldo, coloresDetectados(ctx).length > 0), ctx);
  } catch {
    dato = respaldo;
    sinIA = true;
  }
  // «Hazlo de nuevo» nunca devuelve lo mismo, con IA o sin ella.
  dato = distintaDeLaVista(dato, ctx, giro);

  await ctx.avance('Revisando contraste y letras…', 0.55);

  const saneados = sanearColoresKit({
    primario: normalizarHex(dato.primario.hex, '#1F4E79'),
    secundario: normalizarHex(dato.secundario.hex, oscurecer(normalizarHex(dato.primario.hex, '#1F4E79'), 0.45)),
    acento: normalizarHex(dato.acento.hex, '#D97706'),
    fondo: normalizarHex(dato.fondo.hex, '#FFFDF9'),
    texto: normalizarHex(dato.texto.hex, '#231F20'),
  });

  const infoTitulos = resolverFuente(dato.tipografias.titulos, giro.tipografias.titulos);
  let infoCuerpo = resolverFuenteCuerpo(dato.tipografias.cuerpo);
  // Dos letras distintas: si se repitió la misma, el texto toma la del giro (o una sin patines muy legible).
  if (infoCuerpo.familia === infoTitulos.familia && !/una sola (letra|tipograf)|misma (letra|tipograf)/.test(pedidoDelDueno(ctx))) {
    const otra = [giro.tipografias.cuerpo, respaldo.tipografias.cuerpo, 'Inter', 'Plus Jakarta Sans']
      .map((f) => resolverFuenteCuerpo(f))
      .find((f) => f.familia !== infoTitulos.familia);
    if (otra) infoCuerpo = otra;
  }

  const nombre = nombreNegocio(ctx);
  const listaColores = [
    { rol: 'primario', nombre: dato.primario.nombre, hex: saneados.primario, uso: dato.primario.uso },
    { rol: 'secundario', nombre: dato.secundario.nombre, hex: saneados.secundario, uso: dato.secundario.uso },
    { rol: 'acento', nombre: dato.acento.nombre, hex: saneados.acento, uso: dato.acento.uso },
    { rol: 'fondo', nombre: dato.fondo.nombre, hex: saneados.fondo, uso: dato.fondo.uso },
    { rol: 'texto', nombre: dato.texto.nombre, hex: saneados.texto, uso: dato.texto.uso },
  ];

  const estiloVisual = estiloConGiro(dato.estiloVisual, giro);
  const kitActualizado: KitMarca = {
    ...ctx.kit,
    nombre: nombreNegocio(ctx),
    colores: saneados,
    tipografias: { titulos: infoTitulos.familia, cuerpo: infoCuerpo.familia },
    estiloVisual,
    origen: 'propuesta',
  };

  await ctx.avance('Armando la muestra visual…', 0.78);

  const [tableroBytes, muestraCompuesta] = await Promise.all([
    renderizarTableroPaleta(
      nombre,
      listaColores,
      infoTitulos.familia,
      infoCuerpo.familia,
      dato.tipografias.muestraTitulo,
      dato.tipografias.muestraCuerpo,
    ),
    motorPlantillas.componer({
      formato: 'cuadrado',
      plantilla: 'tipografia',
      kit: kitActualizado,
      etiqueta: 'Tu nueva imagen',
      titulo: dato.tipografias.muestraTitulo,
      texto: dato.tipografias.muestraCuerpo,
      llamada: llamadaMuestra(ctx),
      // La muestra no se ve igual para todos: composición y textura según el negocio, y otras al rehacer.
      variante: disenoVariado('tipografia', semillaDiseno(ctx)),
      salida: 'png',
    }),
  ]);

  const [tableroRef, muestraRef, miniatura] = await Promise.all([
    ctx.archivos.guardar({ nombre: 'paleta-y-tipografias.png', mime: 'image/png', bytes: tableroBytes, origen: 'generado' }),
    ctx.archivos.guardar({ nombre: 'muestra-de-marca.png', mime: 'image/png', bytes: muestraCompuesta.bytes, origen: 'generado' }),
    guardarMiniaturaMarca(ctx, {
      nombreArchivo: 'miniatura-paleta.png',
      kit: kitActualizado,
      etiqueta: 'Paleta',
      titulo: infoTitulos.familia,
      barrasColores: listaColores.map((c) => c.hex),
    }),
  ]);

  const fuenteTitWoff2 = FUENTES[infoTitulos.familia]?.woff2[700];
  const fuenteCueWoff2 = FUENTES[infoCuerpo.familia]?.woff2[400];

  return {
    titulo: 'Tus colores y tipografías',
    contenido: {
      colores: listaColores,
      tipografias: {
        titulos: infoTitulos.familia,
        cuerpo: infoCuerpo.familia,
        muestraTitulo: dato.tipografias.muestraTitulo,
        muestraCuerpo: dato.tipografias.muestraCuerpo,
      },
      estiloVisual,
      porque: dato.porque,
    },
    vista: [
      ...avisoSinNombre(ctx),
      {
        tipo: 'paleta',
        titulo: 'Tu paleta de colores',
        colores: listaColores.map(({ nombre: n, hex, uso }) => ({ nombre: n, hex, uso })),
      },
      {
        tipo: 'tipografias',
        titulo: 'Tus tipografías',
        fuentes: [
          {
            rol: 'Títulos',
            familia: infoTitulos.familia,
            muestra: dato.tipografias.muestraTitulo,
            archivoUrl: fuenteTitWoff2 ? `/recursos/fuentes/${fuenteTitWoff2}` : undefined,
          },
          {
            rol: 'Textos',
            familia: infoCuerpo.familia,
            muestra: dato.tipografias.muestraCuerpo,
            archivoUrl: fuenteCueWoff2 ? `/recursos/fuentes/${fuenteCueWoff2}` : undefined,
          },
        ],
      },
      {
        tipo: 'galeria',
        titulo: 'Así se ven juntos',
        imagenes: [
          { url: tableroRef.url, alt: `Tablero de paleta y tipografías de ${nombre}`, pie: 'Paleta y letras', fondo: 'claro' },
          { url: muestraRef.url, alt: `Muestra visual con los colores de ${nombre}`, pie: 'Ejemplo en publicación', fondo: 'claro' },
        ],
      },
      {
        tipo: 'texto',
        titulo: 'Por qué te queda bien',
        texto: dato.porque,
      },
      ...(sinIA
        ? [
            {
              tipo: 'aviso' as const,
              tono: 'info' as const,
              texto: 'Armamos esta paleta con los colores que mejor funcionan para tu giro. Si quieres otro tono, pide "Hazlo de nuevo" y dinos cuál.',
            },
          ]
        : []),
    ],
    archivos: [tableroRef, muestraRef],
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    kit: {
      colores: saneados,
      tipografias: { titulos: infoTitulos.familia, cuerpo: infoCuerpo.familia },
      estiloVisual,
      origen: 'propuesta',
    },
    inspeccion: {
      rubrica: [
        '5 colores coherentes con el giro del negocio y contraste legible entre texto y fondo.',
        '2 tipografías reales del catálogo que combinan bien y se leen claras.',
        'Muestra visual sin textos encimados, cortados ni ilegibles.',
        'Español de México, de tú, sin tecnicismos ni datos inventados.',
      ].join('\n'),
      material: [imagen(tableroBytes, 'image/png'), imagen(muestraCompuesta.bytes, 'image/png')],
    },
  };
};
