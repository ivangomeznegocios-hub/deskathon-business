/**
 * Constructora P0 · Logo (`logo`, carril E).
 * - Versión 1 (sin `ctx.opcionElegida`): 3 conceptos distintos en bloque `opciones`,
 *   con SVG a trazos (`opentype.js`) + vista previa PNG para cada uno.
 *   Si el dueño ya tenía logo y la cámara salió amarilla, incluye un concepto "Tu logo, afinado".
 * - Con `ctx.opcionElegida`: genera el logo final en color, blanco e ícono, en SVG (trazos) y PNG,
 *   vista `galeria` (fondo claro, oscuro y cuadros), y devuelve `kit.logo`.
 */
import { z } from 'zod';
import { imagen } from '../../ia/tipos';
import {
  aclarar,
  asegurarContraste,
  contraste,
  esClaro,
  hexARgba,
  normalizarHex,
  oscurecer,
  sanearColoresKit,
  textoSobre,
} from '../../render/color';
import { FAMILIAS_CATALOGO, resolverFuente } from '../../render/fuentes';
import { pathTextoCentrado, pathTextoIzquierda, svgAPng } from '../../render/svg';
import type { Constructora, ContextoConstruccion, KitMarca, ResultadoConstruccion } from '../../tipos';
import {
  REGLAS_MARCA_COMUNES,
  guardarMiniaturaMarca,
  nombreNegocio,
  resumenNegocioConfirmado,
  slugificar,
} from './apoyo';

export const SIMBOLOS_LOGO = [
  'flor',
  'corona',
  'diamante',
  'hoja',
  'arco',
  'escudo',
  'estrella',
  'onda',
  'hexagono',
  'sol',
  'marco',
  'taza',
  'monograma',
] as const;

export type SimboloLogo = (typeof SIMBOLOS_LOGO)[number];
export type DisposicionLogo = 'emblema' | 'horizontal' | 'sello';

const EsquemaConcepto = z.object({
  id: z.enum(['a', 'b', 'c']),
  titulo: z.string().min(3).max(48),
  descripcion: z.string().min(12).max(160),
  disposicion: z.enum(['emblema', 'horizontal', 'sello']),
  simbolo: z.enum(SIMBOLOS_LOGO),
  fuente: z.string(),
  mayusculas: z.boolean(),
  incluirSubtitulo: z.boolean(),
  subtitulo: z.string().max(42).optional(),
  colorPrincipal: z.string().optional(),
  colorAcento: z.string().optional(),
});

const EsquemaPropuestasLogo = z.object({
  pregunta: z.string().min(10).max(110),
  conceptos: z.array(EsquemaConcepto).length(3),
});

export type ConceptoLogo = z.infer<typeof EsquemaConcepto>;

interface ContenidoGuardadoLogo {
  pregunta: string;
  conceptos: ConceptoLogo[];
  elegida: string | null;
}

function inicialesMarca(nombre: string): string {
  const palabras = nombre
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0 && !/^(de|la|el|los|las|y|en|del)$/i.test(p));
  if (palabras.length === 0) return nombre.slice(0, 2).toUpperCase() || 'M';
  if (palabras.length === 1) return palabras[0].slice(0, 2).toUpperCase();
  return `${palabras[0][0]}${palabras[1][0]}`.toUpperCase();
}

/** Símbolos geométricos vectoriales limpios (coordenadas 0..120), legibles en chico y en grande. */
function dibujarSimbolo(
  simbolo: SimboloLogo,
  colorA: string,
  colorB: string,
  iniciales: string,
  fuenteFamilia: string,
): string {
  switch (simbolo) {
    case 'flor':
      return `<g>
        <circle cx="60" cy="34" r="18" fill="${colorA}" opacity="0.92"/>
        <circle cx="84" cy="52" r="18" fill="${colorA}" opacity="0.86"/>
        <circle cx="75" cy="80" r="18" fill="${colorA}" opacity="0.92"/>
        <circle cx="45" cy="80" r="18" fill="${colorA}" opacity="0.86"/>
        <circle cx="36" cy="52" r="18" fill="${colorA}" opacity="0.92"/>
        <circle cx="60" cy="60" r="15" fill="${colorB}"/>
      </g>`;
    case 'corona':
      return `<g>
        <path d="M18 86 L26 38 L46 60 L60 28 L74 60 L94 38 L102 86 Z" fill="${colorA}"/>
        <rect x="20" y="92" width="80" height="10" rx="5" fill="${colorB}"/>
        <circle cx="60" cy="22" r="6" fill="${colorB}"/>
        <circle cx="24" cy="32" r="5" fill="${colorB}"/>
        <circle cx="96" cy="32" r="5" fill="${colorB}"/>
      </g>`;
    case 'diamante':
      return `<g>
        <polygon points="60,12 108,60 60,108 12,60" fill="none" stroke="${colorA}" stroke-width="7" stroke-linejoin="round"/>
        <polygon points="60,28 92,60 60,92 28,60" fill="${colorA}" opacity="0.16"/>
        <polygon points="60,40 80,60 60,80 40,60" fill="${colorB}"/>
      </g>`;
    case 'hoja':
      return `<g>
        <path d="M26 94 C26 42, 62 18, 98 20 C96 62, 74 96, 26 94 Z" fill="${colorA}"/>
        <path d="M26 94 Q58 64 90 28" fill="none" stroke="${colorB}" stroke-width="5" stroke-linecap="round"/>
        <path d="M48 72 L46 52 M66 56 L82 54" fill="none" stroke="${colorB}" stroke-width="4" stroke-linecap="round"/>
      </g>`;
    case 'arco':
      return `<g>
        <path d="M22 100 L22 56 A38 38 0 0 1 98 56 L98 100 Z" fill="none" stroke="${colorA}" stroke-width="8" stroke-linejoin="round"/>
        <path d="M38 100 L38 58 A22 22 0 0 1 82 58 L82 100 Z" fill="${colorA}"/>
        <circle cx="60" cy="54" r="10" fill="${colorB}"/>
      </g>`;
    case 'escudo':
      return `<g>
        <path d="M60 12 L100 28 L96 68 C94 88 78 102 60 108 C42 102 26 88 24 68 L20 28 Z" fill="${colorA}"/>
        <path d="M60 24 L88 35 L85 65 C84 80 72 90 60 95 C48 90 36 80 35 65 L32 35 Z" fill="none" stroke="${colorB}" stroke-width="4"/>
        <polygon points="60,40 65,54 80,54 68,62 72,76 60,67 48,76 52,62 40,54 55,54" fill="${colorB}"/>
      </g>`;
    case 'estrella':
      return `<g>
        <path d="M60 10 L71 45 L108 60 L71 75 L60 110 L49 75 L12 60 L49 45 Z" fill="${colorA}"/>
        <circle cx="60" cy="60" r="11" fill="${colorB}"/>
      </g>`;
    case 'onda':
      return `<g>
        <circle cx="60" cy="60" r="46" fill="none" stroke="${colorA}" stroke-width="6"/>
        <path d="M24 54 Q42 32 60 54 T96 54" fill="none" stroke="${colorA}" stroke-width="8" stroke-linecap="round"/>
        <path d="M24 72 Q42 50 60 72 T96 72" fill="none" stroke="${colorB}" stroke-width="7" stroke-linecap="round"/>
      </g>`;
    case 'hexagono':
      return `<g>
        <polygon points="60,12 102,36 102,84 60,108 18,84 18,36" fill="none" stroke="${colorA}" stroke-width="8" stroke-linejoin="round"/>
        <polygon points="60,30 86,45 86,75 60,90 34,75 34,45" fill="${colorA}"/>
        <polygon points="60,44 74,52 74,68 60,76 46,68 46,52" fill="${colorB}"/>
      </g>`;
    case 'sol':
      return `<g>
        <circle cx="60" cy="60" r="24" fill="${colorA}"/>
        <g stroke="${colorB}" stroke-width="6" stroke-linecap="round">
          <line x1="60" y1="14" x2="60" y2="26"/>
          <line x1="60" y1="94" x2="60" y2="106"/>
          <line x1="14" y1="60" x2="26" y2="60"/>
          <line x1="94" y1="60" x2="106" y2="60"/>
          <line x1="27" y1="27" x2="36" y2="36"/>
          <line x1="84" y1="84" x2="93" y2="93"/>
          <line x1="93" y1="27" x2="84" y2="36"/>
          <line x1="36" y1="84" x2="27" y2="93"/>
        </g>
      </g>`;
    case 'marco':
      return `<g>
        <rect x="16" y="16" width="88" height="88" rx="18" fill="none" stroke="${colorA}" stroke-width="8"/>
        <rect x="30" y="30" width="60" height="60" rx="10" fill="${colorA}"/>
        <circle cx="86" cy="34" r="10" fill="${colorB}"/>
      </g>`;
    case 'taza':
      return `<g>
        <path d="M24 46 L82 46 L76 88 C74 96 66 102 53 102 C40 102 32 96 30 88 Z" fill="${colorA}"/>
        <path d="M80 54 C98 54 98 80 78 80" fill="none" stroke="${colorA}" stroke-width="7" stroke-linecap="round"/>
        <path d="M42 34 Q48 24 42 16 M62 34 Q68 24 62 16" fill="none" stroke="${colorB}" stroke-width="5" stroke-linecap="round"/>
      </g>`;
    case 'monograma':
    default: {
      const trazo = pathTextoCentrado(iniciales, fuenteFamilia, 700, 50, 60, 62, 68, colorB, 1);
      return `<g>
        <circle cx="60" cy="60" r="48" fill="${colorA}"/>
        <circle cx="60" cy="60" r="40" fill="none" stroke="${colorB}" stroke-width="2.5" opacity="0.65"/>
        ${trazo.svg}
      </g>`;
    }
  }
}

function simboloPorGiro(giro: string): [SimboloLogo, SimboloLogo, SimboloLogo] {
  const g = giro.toLowerCase();
  if (/pastel|repost|boda|postre|dulce/.test(g)) return ['corona', 'flor', 'monograma'];
  if (/cafe|tostad|te|panad/.test(g)) return ['taza', 'onda', 'monograma'];
  if (/restaur|cocin|comida|taco/.test(g)) return ['sol', 'arco', 'monograma'];
  if (/estet|salon|bellez|spa|unas/.test(g)) return ['flor', 'diamante', 'monograma'];
  if (/ropa|moda|boutiq|joyer/.test(g)) return ['diamante', 'marco', 'monograma'];
  if (/salud|dental|medic|bienest|yoga/.test(g)) return ['hoja', 'estrella', 'monograma'];
  if (/taller|manuf|maquil|mecanic|herrer|barber/.test(g)) return ['hexagono', 'escudo', 'monograma'];
  if (/music|audio|guitarr|sonido/.test(g)) return ['onda', 'estrella', 'monograma'];
  if (/3d|tecnol|softw|digit/.test(g)) return ['hexagono', 'marco', 'monograma'];
  if (/consult|despach|abog|inmobil|arquit/.test(g)) return ['arco', 'escudo', 'monograma'];
  return ['estrella', 'marco', 'monograma'];
}

function yaTieneLogoMejorable(ctx: ContextoConstruccion): boolean {
  if (ctx.negocio.perfil?.logoActualId) return true;
  if (ctx.camara.semaforo === 'amarillo') return true;
  return ctx.hallazgos.some((h) => h.semaforo === 'amarillo' && /logo|foto de perfil|letras/i.test(h.resumen));
}

function propuestasSimuladas(ctx: ContextoConstruccion): z.infer<typeof EsquemaPropuestasLogo> {
  const nombre = nombreNegocio(ctx);
  const giro = ctx.negocio.giro ?? ctx.negocio.frase ?? '';
  const [sim1, sim2, sim3] = simboloPorGiro(giro);
  const afinado = yaTieneLogoMejorable(ctx);
  const fKit = resolverFuente(ctx.kit.tipografias.titulos, 'Playfair Display').familia;
  const fAlt = fKit === 'Poppins' || fKit === 'Montserrat' ? 'Playfair Display' : 'Montserrat';
  const fSello = fKit === 'Josefin Sans' ? 'Lora' : 'Josefin Sans';
  const subtituloBase = ctx.negocio.ciudad ? `${(ctx.negocio.giro ?? 'Hecho para ti').split(' ')[0]} · ${ctx.negocio.ciudad}`.slice(0, 34) : (ctx.negocio.giro ?? '').slice(0, 32);

  return {
    pregunta: `¿Cuál dirección representa mejor a ${nombre}?`,
    conceptos: [
      {
        id: 'a',
        titulo: afinado ? 'Tu logo, afinado' : 'Editorial clásico',
        descripcion: afinado
          ? 'Mantiene la esencia que tus clientes ya reconocen, pero limpio y legible incluso en foto de perfil chica.'
          : 'Emblema centrado con tipografía de carácter y balance elegante, ideal para página y empaques.',
        disposicion: 'emblema',
        simbolo: sim1,
        fuente: fKit,
        mayusculas: false,
        incluirSubtitulo: Boolean(subtituloBase),
        subtitulo: subtituloBase || undefined,
        colorPrincipal: ctx.kit.colores.primario,
        colorAcento: ctx.kit.colores.acento,
      },
      {
        id: 'b',
        titulo: 'Moderno y limpio',
        descripcion: 'Símbolo geométrico junto al nombre en una sola línea: se lee rápido en WhatsApp, redes y letreros.',
        disposicion: 'horizontal',
        simbolo: sim2,
        fuente: fAlt,
        mayusculas: false,
        incluirSubtitulo: Boolean(subtituloBase),
        subtitulo: subtituloBase || undefined,
        colorPrincipal: ctx.kit.colores.secundario,
        colorAcento: ctx.kit.colores.primario,
      },
      {
        id: 'c',
        titulo: 'Sello con iniciales',
        descripcion: 'Monograma redondo con tus iniciales y nombre firme abajo, perfecto para stickers, cajas y avatares.',
        disposicion: 'sello',
        simbolo: sim3,
        fuente: fSello,
        mayusculas: true,
        incluirSubtitulo: false,
        colorPrincipal: ctx.kit.colores.primario,
        colorAcento: ctx.kit.colores.acento,
      },
    ],
  };
}

/**
 * Construye los 3 SVG con TODO el texto convertido a `<path>` (cero etiquetas `<text>`):
 * - color (fondo transparente, para fondos claros)
 * - blanco (fondo transparente, para fondos oscuros o fotos)
 * - icono (1024×1024 cuadrado, listo para avatar/favicon/sticker)
 */
export function renderizarSvgsLogo(
  nombre: string,
  concepto: ConceptoLogo,
  kit: KitMarca,
): { color: string; blanco: string; icono: string } {
  const c = sanearColoresKit(kit.colores);
  const fuente = resolverFuente(concepto.fuente, kit.tipografias.titulos).familia;
  const fuenteSub = resolverFuente(kit.tipografias.cuerpo, 'Plus Jakarta Sans').familia;
  const colorMarca = normalizarHex(concepto.colorPrincipal, c.primario);
  const colorAcento = normalizarHex(concepto.colorAcento, c.acento);
  const tintaNombre = asegurarContraste(c.secundario, '#FFFFFF', 6.5);
  const tintaSub = asegurarContraste(colorMarca, '#FFFFFF', 4.5);

  const textoNombre = concepto.mayusculas ? nombre.toUpperCase() : nombre;
  const sub = concepto.incluirSubtitulo && concepto.subtitulo ? concepto.subtitulo.trim().toUpperCase() : '';
  const inis = inicialesMarca(nombre);
  const tracking = concepto.mayusculas ? 4 : 0.5;

  const fondoSelloParaBlanco = (hex: string): { bg: string; fg: string } => {
    const base = esClaro(hex) ? oscurecer(hex, 0.5) : hex;
    if (contraste('#FFFFFF', base) >= 4.5) return { bg: base, fg: '#FFFFFF' };
    for (let paso = 1; paso <= 8; paso++) {
      const cand = oscurecer(base, paso * 0.06);
      if (contraste('#FFFFFF', cand) >= 4.6) return { bg: cand, fg: '#FFFFFF' };
    }
    return { bg: base, fg: textoSobre(base, ['#FFFFFF', '#1A1618'], 4.5) };
  };

  const armarPrincipal = (modoBlanco: boolean): string => {
    const W = 960;
    const H = 420;
    const selloPar = fondoSelloParaBlanco(colorMarca);
    const colA = modoBlanco ? '#FFFFFF' : concepto.simbolo === 'monograma' || concepto.disposicion === 'sello' ? selloPar.bg : colorMarca;
    const colB = modoBlanco ? '#E8E8EC' : colorAcento;
    const colTxt = modoBlanco ? '#FFFFFF' : tintaNombre;
    const colSub = modoBlanco ? '#FFFFFF' : tintaSub;
    const monoInterior = modoBlanco ? '#1A1618' : selloPar.fg;
    const simColB = concepto.simbolo === 'monograma' ? monoInterior : colB;

    if (concepto.disposicion === 'horizontal') {
      const simSvg = dibujarSimbolo(concepto.simbolo, colA, simColB, inis, fuente);
      const tam = textoNombre.length > 22 ? 62 : textoNombre.length > 14 ? 76 : 90;
      const nombrePath = pathTextoIzquierda(textoNombre, fuente, 700, tam, 260, sub ? 186 : 210, 650, colTxt, tracking);
      const subPath = sub
        ? pathTextoIzquierda(sub, fuenteSub, 700, 22, 262, 258, 620, colSub, 3.2)
        : null;
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <g transform="translate(62, 126) scale(1.4)">${simSvg}</g>
  ${nombrePath.svg}
  ${subPath ? `<g opacity="${modoBlanco ? '0.84' : '0.88'}">${subPath.svg}</g>` : ''}
</svg>`;
    }

    if (concepto.disposicion === 'sello') {
      const simSvg = dibujarSimbolo('monograma', colA, monoInterior, inis, fuente);
      const tam = textoNombre.length > 22 ? 54 : textoNombre.length > 14 ? 66 : 76;
      const nombrePath = pathTextoCentrado(textoNombre, fuente, 700, tam, W / 2, 316, 820, colTxt, tracking);
      const subPath = sub
        ? pathTextoCentrado(sub, fuenteSub, 700, 20, W / 2, 374, 720, colSub, 3.5)
        : null;
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <g transform="translate(${W / 2 - 96}, 36) scale(1.6)">${simSvg}</g>
  <line x1="210" y1="258" x2="750" y2="258" stroke="${colB}" stroke-width="2.5" opacity="0.55"/>
  ${nombrePath.svg}
  ${subPath ? `<g opacity="${modoBlanco ? '0.82' : '0.86'}">${subPath.svg}</g>` : ''}
</svg>`;
    }

    // Disposición emblema (centrada vertical)
    const simSvg = dibujarSimbolo(concepto.simbolo, colA, simColB, inis, fuente);
    const tam = textoNombre.length > 22 ? 60 : textoNombre.length > 14 ? 76 : 90;
    const nombrePath = pathTextoCentrado(textoNombre, fuente, 700, tam, W / 2, sub ? 286 : 306, 840, colTxt, tracking);
    const subPath = sub
      ? pathTextoCentrado(sub, fuenteSub, 700, 21, W / 2, 358, 720, colSub, 3.5)
      : null;

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <g transform="translate(${W / 2 - 84}, 38) scale(1.4)">${simSvg}</g>
  ${nombrePath.svg}
  ${subPath ? `<g opacity="${modoBlanco ? '0.82' : '0.86'}">${subPath.svg}</g>` : ''}
</svg>`;
  };

  // Ícono cuadrado (1024×1024) con fondo de marca redondeado y símbolo blanco nítido para avatar / favicon
  const parIcono = fondoSelloParaBlanco(colorMarca);
  const fondoIcono = parIcono.bg;
  const fgIcono = parIcono.fg;
  const acentoIcono = asegurarContraste(colorAcento, fondoIcono, 3.0);
  const simIcono =
    concepto.simbolo === 'monograma' || concepto.disposicion === 'sello'
      ? pathTextoCentrado(inis, fuente, 700, 390, 512, 524, 660, fgIcono, 8).svg
      : `<g transform="translate(152, 152) scale(6)">${dibujarSimbolo(concepto.simbolo, fgIcono, acentoIcono, inis, fuente)}</g>`;

  const iconoSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <rect x="32" y="32" width="960" height="960" rx="220" fill="${fondoIcono}"/>
  <rect x="74" y="74" width="876" height="876" rx="188" fill="none" stroke="${fgIcono}" stroke-width="6" opacity="0.22"/>
  ${simIcono}
</svg>`;

  return {
    color: armarPrincipal(false),
    blanco: armarPrincipal(true),
    icono: iconoSvg,
  };
}

/** Envuelve un SVG de logo en una tarjeta limpia de presentación (800×440) para las opciones. */
function envolverTarjetaOpcion(svgLogo: string, fondoHex: string, bordeHex: string): string {
  const interno = svgLogo.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="440" viewBox="0 0 800 440">
  <rect width="800" height="440" rx="28" fill="${fondoHex}"/>
  <rect x="2" y="2" width="796" height="436" rx="26" fill="none" stroke="${bordeHex}" stroke-width="3"/>
  <g transform="translate(40, 55) scale(0.75)">${interno}</g>
</svg>`;
}

function leerContenidoAnterior(anterior: ContextoConstruccion['anterior']): ContenidoGuardadoLogo | null {
  if (!anterior?.contenido || typeof anterior.contenido !== 'object') return null;
  const c = anterior.contenido as Partial<ContenidoGuardadoLogo>;
  if (Array.isArray(c.conceptos) && c.conceptos.length === 3) {
    return {
      pregunta: typeof c.pregunta === 'string' ? c.pregunta : '¿Cuál concepto prefieres?',
      conceptos: c.conceptos as ConceptoLogo[],
      elegida: typeof c.elegida === 'string' ? c.elegida : null,
    };
  }
  return null;
}

export const construirLogo: Constructora = async (ctx): Promise<ResultadoConstruccion> => {
  const nombre = nombreNegocio(ctx);
  const slug = slugificar(nombre);
  const previo = leerContenidoAnterior(ctx.anterior);
  const tieneExistente = yaTieneLogoMejorable(ctx);

  let pregunta: string;
  let conceptos: ConceptoLogo[];

  // Si el dueño eligió una opción y no pidió rehacer desde cero, reutilizamos sus 3 conceptos previos
  if (ctx.opcionElegida && previo && !ctx.instruccion) {
    pregunta = previo.pregunta;
    conceptos = previo.conceptos;
  } else {
    await ctx.avance('Diseñando tus propuestas de logo…', 0.25);

    const sistema = [
      'Eres la diseñadora de identidad de DeskANT.',
      REGLAS_MARCA_COMUNES,
      'Propón exactamente 3 conceptos de logo distintos entre sí (ids "a", "b" y "c"), limpios, tipográficos con un símbolo geométrico sencillo y legibles incluso en tamaño chico.',
      `Símbolos permitidos: ${SIMBOLOS_LOGO.join(', ')}.`,
      `Disposiciones permitidas: emblema, horizontal, sello (usa una distinta en cada concepto).`,
      `Fuentes permitidas (nombre exacto): ${FAMILIAS_CATALOGO.join(', ')}.`,
      tieneExistente
        ? 'IMPORTANTE: el dueño ya tiene un logo que salió en amarillo. Haz que el concepto "a" se llame "Tu logo, afinado" y respete la esencia de su identidad actual haciéndolo limpio y legible.'
        : 'Ofrece tres caminos claros: uno clásico o editorial, uno moderno y limpio, y uno tipo sello con iniciales.',
      'Nunca imites marcas conocidas ni uses símbolos que choquen con ellas.',
    ].join('\n\n');

    const { dato } = await ctx.ia.generarEstructurado({
      rol: 'constructora',
      sistema,
      entrada: resumenNegocioConfirmado(ctx),
      esquema: EsquemaPropuestasLogo,
      limite: Math.max(Date.now() + 10_000, ctx.limite - 15_000),
      etiqueta: 'construir:logo',
      simulado: () => propuestasSimuladas(ctx),
    });

    pregunta = dato.pregunta;
    conceptos = dato.conceptos.map((c, idx) => ({
      ...c,
      id: (['a', 'b', 'c'] as const)[idx],
      fuente: resolverFuente(c.fuente, ctx.kit.tipografias.titulos).familia,
    }));
  }

  const elegidaId = ctx.opcionElegida && conceptos.some((c) => c.id === ctx.opcionElegida) ? ctx.opcionElegida : null;
  const cKit = sanearColoresKit(ctx.kit.colores);

  // Renderizamos tarjetas de las 3 opciones (siempre disponibles para elegir o cambiar)
  await ctx.avance('Dibujando tus logos a trazos…', 0.55);

  const tarjetasOpciones = await Promise.all(
    conceptos.map(async (concepto, idx) => {
      const svgs = renderizarSvgsLogo(nombre, concepto, ctx.kit);
      const fondoCard = idx === 1 ? aclarar(cKit.primario, 0.93) : cKit.fondo;
      const svgTarjeta = envolverTarjetaOpcion(svgs.color, fondoCard, hexARgba(cKit.primario, 0.2));
      const pngTarjeta = await svgAPng(svgTarjeta, 800);
      const ref = await ctx.archivos.guardar({
        nombre: `propuesta-logo-${concepto.id}-${slug}.png`,
        mime: 'image/png',
        bytes: pngTarjeta,
        origen: 'generado',
      });
      return { concepto, svgs, pngTarjeta, ref };
    }),
  );

  // ── Caso 1: El dueño YA ELIGIÓ un concepto → entregamos paquete completo (color, blanco, ícono en SVG + PNG) ──
  if (elegidaId) {
    await ctx.avance('Preparando color, blanco e ícono…', 0.8);
    const seleccionado = tarjetasOpciones.find((t) => t.concepto.id === elegidaId) ?? tarjetasOpciones[0];
    const { color: svgColor, blanco: svgBlanco, icono: svgIcono } = seleccionado.svgs;

    const [pngColor, pngBlanco, pngIcono] = await Promise.all([
      svgAPng(svgColor, 1200),
      svgAPng(svgBlanco, 1200),
      svgAPng(svgIcono, 1024),
    ]);

    const enc = new TextEncoder();
    const [
      refColorSvg,
      refColorPng,
      refBlancoSvg,
      refBlancoPng,
      refIconoSvg,
      refIconoPng,
      miniatura,
    ] = await Promise.all([
      ctx.archivos.guardar({ nombre: `logo-${slug}-color.svg`, mime: 'image/svg+xml', bytes: enc.encode(svgColor), origen: 'generado' }),
      ctx.archivos.guardar({ nombre: `logo-${slug}-color.png`, mime: 'image/png', bytes: pngColor, origen: 'generado' }),
      ctx.archivos.guardar({ nombre: `logo-${slug}-blanco.svg`, mime: 'image/svg+xml', bytes: enc.encode(svgBlanco), origen: 'generado' }),
      ctx.archivos.guardar({ nombre: `logo-${slug}-blanco.png`, mime: 'image/png', bytes: pngBlanco, origen: 'generado' }),
      ctx.archivos.guardar({ nombre: `logo-${slug}-icono.svg`, mime: 'image/svg+xml', bytes: enc.encode(svgIcono), origen: 'generado' }),
      ctx.archivos.guardar({ nombre: `logo-${slug}-icono.png`, mime: 'image/png', bytes: pngIcono, origen: 'generado' }),
      svgAPng(envolverTarjetaOpcion(svgColor, cKit.fondo, hexARgba(cKit.primario, 0.2)), 192).then((bytes) =>
        ctx.archivos.guardar({ nombre: 'miniatura-logo.png', mime: 'image/png', bytes, origen: 'generado' }),
      ),
    ]);

    return {
      titulo: 'Tu logo listo',
      contenido: { pregunta, conceptos, elegida: elegidaId } satisfies ContenidoGuardadoLogo,
      vista: [
        {
          tipo: 'opciones',
          pregunta: 'Propuesta elegida (puedes cambiar cuando quieras)',
          elegida: elegidaId,
          opciones: tarjetasOpciones.map((t) => ({
            id: t.concepto.id,
            titulo: t.concepto.titulo,
            descripcion: t.concepto.descripcion,
            imagenUrl: t.ref.url,
          })),
        },
        {
          tipo: 'galeria',
          titulo: 'Tus 3 versiones listas para usar',
          imagenes: [
            { url: refColorPng.url, alt: `Logo de ${nombre} a color`, pie: 'En color (fondos claros)', fondo: 'claro' },
            { url: refBlancoPng.url, alt: `Logo de ${nombre} en blanco`, pie: 'En blanco (fondos oscuros y fotos)', fondo: 'oscuro' },
            { url: refIconoPng.url, alt: `Ícono cuadrado de ${nombre}`, pie: 'Ícono (foto de perfil y stickers)', fondo: 'cuadros' },
          ],
        },
        {
          tipo: 'aviso',
          tono: 'bien',
          texto: 'Tus archivos SVG llevan las letras convertidas a trazos: se ven exactamente iguales en cualquier imprenta o equipo, sin instalar letras.',
        },
      ],
      archivos: [refColorSvg, refColorPng, refBlancoSvg, refBlancoPng, refIconoSvg, refIconoPng],
      miniatura,
      salidas: { descargar: true, conectar: 'no' },
      kit: {
        logo: {
          colorId: refColorPng.id,
          blancoId: refBlancoPng.id,
          iconoId: refIconoPng.id,
          svg: svgColor,
        },
      },
      inspeccion: {
        rubrica: [
          'El logo elegido es nítido, equilibrado y legible en tamaño chico.',
          'Incluye versiones en color, en blanco y como ícono cuadrado, en SVG a trazos y PNG.',
          'El nombre del negocio está bien escrito, con acentos y ñ correctos.',
        ].join('\n'),
        material: [imagen(pngColor, 'image/png'), imagen(pngIcono, 'image/png')],
      },
    };
  }

  // ── Caso 2: Versión 1 → 3 conceptos para que el dueño elija ──
  // Dejamos también archivos provisionales de la opción A en kit.logo para que manual/landing no queden vacíos si arrancan antes.
  const baseA = tarjetasOpciones[0];
  const [pngColorA, pngBlancoA, pngIconoA] = await Promise.all([
    svgAPng(baseA.svgs.color, 960),
    svgAPng(baseA.svgs.blanco, 960),
    svgAPng(baseA.svgs.icono, 512),
  ]);
  const [refColorA, refBlancoA, refIconoA, miniatura] = await Promise.all([
    ctx.archivos.guardar({ nombre: `borrador-${slug}-color.png`, mime: 'image/png', bytes: pngColorA, origen: 'generado' }),
    ctx.archivos.guardar({ nombre: `borrador-${slug}-blanco.png`, mime: 'image/png', bytes: pngBlancoA, origen: 'generado' }),
    ctx.archivos.guardar({ nombre: `borrador-${slug}-icono.png`, mime: 'image/png', bytes: pngIconoA, origen: 'generado' }),
    guardarMiniaturaMarca(ctx, {
      nombreArchivo: 'miniatura-logo-opciones.png',
      kit: ctx.kit,
      etiqueta: '3 logos',
      titulo: nombre,
    }),
  ]);

  return {
    titulo: 'Elige tu logo',
    contenido: { pregunta, conceptos, elegida: null } satisfies ContenidoGuardadoLogo,
    vista: [
      {
        tipo: 'opciones',
        pregunta,
        elegida: null,
        opciones: tarjetasOpciones.map((t) => ({
          id: t.concepto.id,
          titulo: t.concepto.titulo,
          descripcion: t.concepto.descripcion,
          imagenUrl: t.ref.url,
        })),
      },
      {
        tipo: 'aviso',
        tono: 'info',
        texto: 'Toca la propuesta que más te guste y te preparamos al instante los archivos finales en color, en blanco y como ícono (SVG y PNG).',
      },
    ],
    archivos: tarjetasOpciones.map((t) => t.ref),
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    kit: {
      logo: {
        colorId: refColorA.id,
        blancoId: refBlancoA.id,
        iconoId: refIconoA.id,
        svg: baseA.svgs.color,
      },
    },
    inspeccion: {
      rubrica: [
        'Las 3 propuestas de logo son visualmente distintas entre sí y coherentes con el giro.',
        'Todas son limpias, centradas, con buen contraste y con el nombre bien escrito.',
        'Ninguna imita marcas conocidas.',
      ].join('\n'),
      material: tarjetasOpciones.map((t) => imagen(t.pngTarjeta, 'image/png')),
    },
  };
};
