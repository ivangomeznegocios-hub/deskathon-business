/**
 * Estilo visual de la landing y la liga única (Carril D).
 *
 *  - `estiloDe(variante)`: cada familia de giro tiene su propia composición (no es la misma página
 *    para todos): cálido (alimentos), creativo (hecho a pedido), oficio (servicios y reparaciones),
 *    empresa (servicios a empresas), industrial (manufactura y maquila) y tienda (venta en línea).
 *  - `paletaPagina(kit, giro)`: deriva todos los colores de la página desde el kit de marca con
 *    contraste comprobado. Si la marca todavía es la neutra, toma una paleta y un par tipográfico
 *    propios del giro para que la página no se vea igual que la de cualquier otro negocio.
 *  - Íconos SVG propios (sin recursos de otros sitios).
 */
import type { KitMarca } from '../../tipos';
import type { VarianteLanding } from './esquema';
import {
  asegurarContraste,
  luminancia,
  mezclarHex,
  parBotonContraste,
  ratioContraste,
  validarColorHex,
} from './seguridad';

/* ═══════════════════════════ Estilos por familia de giro ═══════════════════════════ */

export type EstiloLanding = 'calido' | 'creativo' | 'oficio' | 'empresa' | 'industrial' | 'tienda';

export interface FormaEstilo {
  estilo: EstiloLanding;
  /** Fondo del héroe. */
  heroe: 'suave' | 'puntos' | 'solido' | 'oscuro';
  /** Composición a la derecha (o debajo en celular) del héroe. */
  visual: 'arco' | 'productos' | 'lista';
  /** Cómo se ven las etiquetas pequeñas sobre los títulos. */
  ceja: 'pildora' | 'linea' | 'mayusculas';
  /** Cómo se presentan los productos o servicios. */
  oferta: 'tarjetas' | 'catalogo' | 'renglones';
  radio: number;
  radioBoton: number;
  radioChip: number;
}

export function estiloDe(variante: VarianteLanding): FormaEstilo {
  switch (variante) {
    case 'local_alimentos':
      return { estilo: 'calido', heroe: 'suave', visual: 'arco', ceja: 'pildora', oferta: 'tarjetas', radio: 24, radioBoton: 999, radioChip: 999 };
    case 'a_pedido':
      return { estilo: 'creativo', heroe: 'puntos', visual: 'productos', ceja: 'pildora', oferta: 'tarjetas', radio: 18, radioBoton: 14, radioChip: 12 };
    case 'servicios_b2b':
      return { estilo: 'empresa', heroe: 'oscuro', visual: 'lista', ceja: 'mayusculas', oferta: 'renglones', radio: 10, radioBoton: 8, radioChip: 8 };
    case 'manufactura':
      return { estilo: 'industrial', heroe: 'oscuro', visual: 'lista', ceja: 'mayusculas', oferta: 'renglones', radio: 6, radioBoton: 6, radioChip: 6 };
    case 'tienda_online':
      return { estilo: 'tienda', heroe: 'suave', visual: 'productos', ceja: 'pildora', oferta: 'catalogo', radio: 16, radioBoton: 12, radioChip: 10 };
    default:
      return { estilo: 'oficio', heroe: 'solido', visual: 'lista', ceja: 'linea', oferta: 'tarjetas', radio: 14, radioBoton: 12, radioChip: 10 };
  }
}

/** La composición de una familia pedida por el dueño ("más elegante" → empresa), sin cambiar de qué trata la página. */
export function formaDeEstilo(estilo: EstiloLanding): FormaEstilo {
  const variante: Record<EstiloLanding, VarianteLanding> = {
    calido: 'local_alimentos',
    creativo: 'a_pedido',
    empresa: 'servicios_b2b',
    industrial: 'manufactura',
    tienda: 'tienda_online',
    oficio: 'general',
  };
  return estiloDe(variante[estilo] ?? 'general');
}

/**
 * Qué estilo pidió el dueño al rehacer, por sus palabras. Solo familias cuya composición no depende de tener
 * productos con foto (lista o arco), para que cualquier página se vea completa.
 */
export function estiloPedidoPorElDueno(comentario: string | null | undefined): { tema?: 'claro' | 'oscuro'; estilo?: EstiloLanding } {
  const t = normalizar(comentario ?? '');
  if (!t.trim()) return {};
  const r: { tema?: 'claro' | 'oscuro'; estilo?: EstiloLanding } = {};
  if (/\boscur|\bnegr[oa]s?\b|\bdark\b|modo noche|nocturn/.test(t)) r.tema = 'oscuro';
  else if (/\bmas clar[oa]\b|\bfondo (?:clar|blanc)o\b|\bblanc[oa]\b|luminos/.test(t)) r.tema = 'claro';
  if (/elegan|sobri[oa]|\bseri[oa]\b|formal|\blujo|premium|sofistic|corporativ/.test(t)) r.estilo = 'empresa';
  else if (/industrial|robust|\brud[oa]\b/.test(t)) r.estilo = 'industrial';
  else if (/calid[oa]|artesanal|caser[oa]|acogedor|alegre|divertid/.test(t)) r.estilo = 'calido';
  else if (/sencill|\bsimple\b|minimal/.test(t)) r.estilo = 'oficio';
  return r;
}

/** «Hazlo de nuevo» sin comentario: es la instrucción con que la orquesta pide otra propuesta. */
export function pideOtraPropuesta(comentario: string | null | undefined): boolean {
  return /otra propuesta distinta/.test(normalizar(comentario ?? ''));
}

/**
 * Composiciones que también le quedan a cada familia, siempre con otra clase de portada (clara con degradado,
 * clara con puntos, de su color o profunda): empresa e industria comparten la profunda y casi no se distinguen, así
 * que nunca se alternan entre sí. Sin la tienda: su catálogo solo luce con productos de venta.
 */
const ALTERNAS: Record<EstiloLanding, EstiloLanding[]> = {
  calido: ['oficio', 'empresa', 'creativo'],
  creativo: ['oficio', 'calido', 'empresa'],
  tienda: ['oficio', 'empresa', 'calido'],
  oficio: ['empresa', 'calido', 'creativo'],
  empresa: ['oficio', 'calido', 'creativo'],
  industrial: ['oficio', 'calido', 'creativo'],
};

/**
 * «Hazlo de nuevo» sin comentario: otra composición, nunca la que ya está viendo ni la de su primera versión,
 * y distinta en cada vuelta (`version` es el número de la versión nueva).
 */
export function otraFamilia(actual: EstiloLanding, original: EstiloLanding, version: number): EstiloLanding {
  const opciones = (ALTERNAS[original] ?? ALTERNAS.oficio).filter((f) => f !== actual);
  return opciones[Math.max(0, version - 2) % opciones.length] ?? (actual === 'empresa' ? 'oficio' : 'empresa');
}

/**
 * La familia que sugiere su marca (cómo se ve y cómo habla, del kit) para los giros que no traen una propia
 * (variante general). Con la marca neutra no hay de dónde: null.
 */
export function familiaPorMarca(kit: KitMarca): EstiloLanding | null {
  if (kit.origen === 'neutra') return null;
  const de = (texto: string | null | undefined): EstiloLanding | null => {
    const t = normalizar(texto ?? '');
    if (!t.trim()) return null;
    if (/industrial|robust|\brud[oa]s?\b|metal|mecanic|urban|potente|fuert/.test(t)) return 'industrial';
    if (/elegan|sobri[oa]|\bseri[oa]\b|formal|\blujo|premium|sofistic|refinad|profesional|corporativ|clasic/.test(t)) return 'empresa';
    if (/calid[oa]|artesanal|caser[oa]|acogedor|alegre|divertid|romantic|dulce|familiar|tradicional|cercan/.test(t)) return 'calido';
    if (/creativ|artistic|juguet|colorid|vibrante|atrevid|original/.test(t)) return 'creativo';
    return null;
  };
  // Cómo se ve manda sobre cómo habla.
  return de(kit.estiloVisual) ?? de(kit.voz?.tono);
}

/* ═══════════════════════════ Marca neutra → paleta del giro ═══════════════════════════ */

interface PaletaGiro {
  colores: KitMarca['colores'];
  tipografias: KitMarca['tipografias'];
}

const PALETAS_GIRO: { patron: RegExp; paleta: PaletaGiro }[] = [
  {
    patron: /pastel|repost|panad|\bpan\b|postre|dulce|cupcake|gallet|boda|helader|paleter|\bnieves?\b/,
    paleta: {
      colores: { primario: '#D9467A', secundario: '#5B1A3A', acento: '#C9973F', fondo: '#FFF6EF', texto: '#341322' },
      tipografias: { titulos: 'Playfair Display', cuerpo: 'Nunito' },
    },
  },
  {
    // "Tacones", "cocinas integrales" o "restauración de muebles" no son comida.
    patron: /\bcafe|restaurant|\btacos?\b|taquer|tamal|\btortas?\b|tortiller|guisad|pozole|birria|barbacoa|carnitas|gordita|quesadill|tlayud|\bmole\b|empanad|sushi|\bfonda\b|loncher|cenadur|comida(?!\s+para\s+(?:perros?|gatos?|mascotas))|^(?!.*integral).*\bcocin|antojit|marisc|marisq|pizza|hamburg|banquete|catering/,
    paleta: {
      colores: { primario: '#B84A27', secundario: '#2E1E17', acento: '#D99330', fondo: '#FAF4EC', texto: '#241914' },
      tipografias: { titulos: 'DM Serif Display', cuerpo: 'Plus Jakarta Sans' },
    },
  },
  {
    patron: /\bbici|\bciclis|deport|gimnas|\bgym\b|crossfit|entrenad/,
    paleta: {
      colores: { primario: '#D9481F', secundario: '#1C2430', acento: '#F2B134', fondo: '#FFF8F3', texto: '#1A1E25' },
      tipografias: { titulos: 'Oswald', cuerpo: 'Inter' },
    },
  },
  {
    patron: /textil|playera|\bropa\b|confecc|costur|bordad|serigraf|uniform|sublimac|estampad/,
    paleta: {
      colores: { primario: '#3B3FB6', secundario: '#1B1C4A', acento: '#F0743E', fondo: '#F7F7FD', texto: '#191A3A' },
      tipografias: { titulos: 'Montserrat', cuerpo: 'Inter' },
    },
  },
  {
    // Límites de palabra: "despacho" y "espacio" no son un spa, ni "vacunas" son uñas.
    patron: /salud|dental|dentist|medic(?!ion)|bienest|yoga|nutri|psicol|fisio|estet|\bspa\b|belleza|\bunas\b|\bsalon(?:es)?\b(?!\s+(?:de|para)\s+(?:fiestas|eventos|juegos|baile|usos|xv|quince|bodas|graduaciones|bautizos|reuniones|banquetes))|veterin|\boptica|optometr/,
    paleta: {
      colores: { primario: '#2B7A63', secundario: '#163D34', acento: '#C88D48', fondo: '#F6FAF8', texto: '#1B2A26' },
      tipografias: { titulos: 'Lora', cuerpo: 'Plus Jakarta Sans' },
    },
  },
  {
    // "Entorno" o "retorno de inversión" no son un torno.
    patron: /taller|manuf|maquil(?!l)|mecanic|herrer(?:ia|os?\b)|industr|soldad|\btornos?\b|torner|\bcnc\b|carpint|plomer|electric|construc|mantenim|reparac/,
    paleta: {
      colores: { primario: '#1E4B7A', secundario: '#111827', acento: '#E07A1F', fondo: '#F6F7F9', texto: '#14171F' },
      tipografias: { titulos: 'Oswald', cuerpo: 'Inter' },
    },
  },
  {
    patron: /consultor(?!io)|despach|contab|\blegal|abog|inmobil|arquit|agenc|asesor|b2b/,
    paleta: {
      colores: { primario: '#1E3A5F', secundario: '#0F172A', acento: '#0D9488', fondo: '#F8FAFC', texto: '#0F172A' },
      tipografias: { titulos: 'Libre Baskerville', cuerpo: 'Inter' },
    },
  },
  {
    patron: /music|guitarr|instrum|audio|sonido/,
    paleta: {
      colores: { primario: '#9A3412', secundario: '#2B1206', acento: '#D97706', fondo: '#FFFBF5', texto: '#292524' },
      tipografias: { titulos: 'Fraunces', cuerpo: 'Plus Jakarta Sans' },
    },
  },
  {
    patron: /\b3d\b|impresi|tecnol|softw|comput|digital|(?<!correo\s)electron|robot/,
    paleta: {
      colores: { primario: '#4F46E5', secundario: '#1E1B4B', acento: '#06B6D4', fondo: '#F8F9FF', texto: '#1E1B4B' },
      tipografias: { titulos: 'Poppins', cuerpo: 'Plus Jakarta Sans' },
    },
  },
];

const PALETA_GENERAL: PaletaGiro = {
  colores: { primario: '#1F5F8B', secundario: '#13293D', acento: '#E08A1E', fondo: '#FBFAF7', texto: '#1C1D21' },
  tipografias: { titulos: 'Poppins', cuerpo: 'Plus Jakarta Sans' },
};

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

/**
 * Con la marca neutra (aún no se sabe nada de su marca) usa una paleta y un par tipográfico del giro.
 * Con cualquier otra marca (detectada, propuesta o aprobada) respeta el kit tal cual.
 */
export function kitParaPagina(kit: KitMarca, pistasGiro: string): KitMarca {
  if (kit.origen !== 'neutra') return kit;
  const g = normalizar(pistasGiro);
  const elegida = PALETAS_GIRO.find((p) => p.patron.test(g))?.paleta ?? PALETA_GENERAL;
  return { ...kit, colores: { ...elegida.colores }, tipografias: { ...elegida.tipografias } };
}

/* ═══════════════════════════ Colores derivados (contraste comprobado) ═══════════════════════════ */

export interface PaletaPagina {
  /** Primario de marca tal cual (para tintes y detalles). */
  marca: string;
  /** Botón principal con contraste AA garantizado. */
  boton: string;
  sobreBoton: string;
  acento: string;
  /** Acento usable como texto sobre blanco. */
  acentoTexto: string;
  /** Primario usable como texto sobre el fondo y sobre blanco. */
  marcaTexto: string;
  fondo: string;
  superficie: string;
  texto: string;
  textoSuave: string;
  tinte: string;
  tinteAcento: string;
  borde: string;
  bordeMarca: string;
  /** Color profundo de la marca para bandas oscuras, pie y héroes de empresa. */
  profundo: string;
  sobreProfundo: string;
  sobreProfundoSuave: string;
  /** Acento legible sobre el color profundo. */
  acentoSobreProfundo: string;
  /** Botón que destaca sobre el color profundo. */
  botonSobreProfundo: string;
  textoBotonSobreProfundo: string;
}

export function paletaPagina(kit: KitMarca, tema: 'claro' | 'oscuro' = 'claro'): PaletaPagina {
  const marca = validarColorHex(kit.colores.primario, '#1F5F8B');
  const par = parBotonContraste(marca);
  const acento = validarColorHex(kit.colores.acento, '#E08A1E');
  if (tema === 'oscuro') return paletaOscura(marca, acento);
  const fondoKit = validarColorHex(kit.colores.fondo, '#FBFAF7');
  // Siempre fondo claro: si el kit trae un fondo oscuro, se usa una versión clara de su tono.
  const fondo = luminancia(fondoKit) < 0.6 ? mezclarHex(fondoKit, '#FFFFFF', 0.06) : fondoKit;
  const superficie = '#FFFFFF';
  const texto = asegurarContraste(validarColorHex(kit.colores.texto, '#1C1D21'), fondo, 9);
  const textoSuave = asegurarContraste(mezclarHex(texto, fondo, 0.74), fondo, 5);

  // Profundo: el secundario si ya es oscuro; si no, el primario llevado a la sombra.
  const secundario = validarColorHex(kit.colores.secundario, '#13293D');
  let profundo = luminancia(secundario) < 0.045 ? secundario : mezclarHex(marca, '#0A0B10', 0.3);
  for (let i = 0; i < 8 && ratioContraste('#FFFFFF', profundo) < 9; i++) profundo = mezclarHex(profundo, '#05060A', 0.82);
  const sobreProfundo = '#FFFFFF';
  const sobreProfundoSuave = asegurarContraste(mezclarHex('#FFFFFF', profundo, 0.78), profundo, 5.5);
  const acentoSobreProfundo = asegurarContraste(acento, profundo, 4.6);

  // El botón sobre el color profundo: el que más se distinga entre primario y acento.
  const candidatos = [par.fondo, parBotonContraste(acento).fondo];
  const botonSobreProfundo = candidatos.sort((a, b) => ratioContraste(b, profundo) - ratioContraste(a, profundo))[0];
  const textoBotonSobreProfundo = parBotonContraste(botonSobreProfundo).texto;

  return {
    marca,
    boton: par.fondo,
    sobreBoton: par.texto,
    acento,
    acentoTexto: asegurarContraste(acento, superficie, 4.6),
    marcaTexto: asegurarContraste(marca, fondo, 4.6),
    fondo,
    superficie,
    texto,
    textoSuave,
    tinte: mezclarHex(marca, fondo, 0.075),
    tinteAcento: mezclarHex(acento, fondo, 0.12),
    borde: mezclarHex(texto, fondo, 0.12),
    bordeMarca: mezclarHex(marca, fondo, 0.32),
    profundo,
    sobreProfundo,
    sobreProfundoSuave,
    acentoSobreProfundo,
    botonSobreProfundo,
    textoBotonSobreProfundo,
  };
}

/**
 * La misma marca sobre fondo oscuro (el dueño pidió "más oscura"): fondo casi negro teñido con su color, tarjetas
 * un poco más claras, letras claras y bandas con su color profundo. Todo con contraste comprobado.
 */
function paletaOscura(marca: string, acento: string): PaletaPagina {
  let fondo = mezclarHex(marca, '#0B0C10', 0.1);
  for (let i = 0; i < 8 && ratioContraste('#FFFFFF', fondo) < 14; i++) fondo = mezclarHex(fondo, '#050608', 0.8);
  const superficie = mezclarHex('#FFFFFF', fondo, 0.075);
  const texto = asegurarContraste('#F6F2EC', superficie, 9);
  const textoSuave = asegurarContraste(mezclarHex(texto, fondo, 0.72), superficie, 5);
  // El botón: entre su color y su acento, el que más se distinga del fondo oscuro.
  const candidatos = [parBotonContraste(marca).fondo, parBotonContraste(acento).fondo].sort((a, b) => ratioContraste(b, fondo) - ratioContraste(a, fondo));
  const boton = parBotonContraste(asegurarContraste(candidatos[0], fondo, 3.2));
  // Bandas (héroe de empresa, cierre, pie): su color llevado a la sombra, distinto del fondo de la página.
  let profundo = mezclarHex(marca, '#0A0B10', 0.42);
  for (let i = 0; i < 8 && ratioContraste('#FFFFFF', profundo) < 7.5; i++) profundo = mezclarHex(profundo, '#05060A', 0.85);
  const botonSobreProfundo = [boton.fondo, parBotonContraste(acento).fondo].sort((a, b) => ratioContraste(b, profundo) - ratioContraste(a, profundo))[0];
  return {
    marca,
    boton: boton.fondo,
    sobreBoton: boton.texto,
    acento,
    acentoTexto: asegurarContraste(acento, superficie, 4.6),
    marcaTexto: asegurarContraste(marca, superficie, 4.6),
    fondo,
    superficie,
    texto,
    textoSuave,
    tinte: mezclarHex(marca, fondo, 0.16),
    tinteAcento: mezclarHex(acento, fondo, 0.16),
    borde: mezclarHex(texto, fondo, 0.16),
    bordeMarca: mezclarHex(marca, fondo, 0.5),
    profundo,
    sobreProfundo: '#FFFFFF',
    sobreProfundoSuave: asegurarContraste(mezclarHex('#FFFFFF', profundo, 0.78), profundo, 5.5),
    acentoSobreProfundo: asegurarContraste(acento, profundo, 4.6),
    botonSobreProfundo,
    textoBotonSobreProfundo: parBotonContraste(botonSobreProfundo).texto,
  };
}

/* ═══════════════════════════ Íconos propios ═══════════════════════════ */

export type NombreIcono =
  | 'estrella'
  | 'estrella_llena'
  | 'corazon'
  | 'reloj'
  | 'escudo'
  | 'paleta'
  | 'caja'
  | 'herramienta'
  | 'ubicacion'
  | 'mensaje'
  | 'chispa'
  | 'whatsapp'
  | 'telefono'
  | 'correo'
  | 'copiar'
  | 'flecha'
  | 'check'
  | 'enlace'
  | 'instagram'
  | 'facebook'
  | 'tiktok'
  | 'youtube'
  | 'linkedin'
  | 'x'
  | 'pinterest'
  | 'tienda'
  | 'globo'
  | 'calendario';

export function icono(nombre: NombreIcono, tam = 20): string {
  const trazo = `width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"`;
  const lleno = `width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"`;
  switch (nombre) {
    case 'estrella':
      return `<svg ${trazo}><path d="m12 2.8 2.8 5.7 6.3.9-4.55 4.43 1.07 6.27L12 17.13 6.38 20.1l1.07-6.27L2.9 9.4l6.3-.9Z"/></svg>`;
    case 'estrella_llena':
      return `<svg ${lleno}><path d="m12 2.8 2.8 5.7 6.3.9-4.55 4.43 1.07 6.27L12 17.13 6.38 20.1l1.07-6.27L2.9 9.4l6.3-.9Z"/></svg>`;
    case 'corazon':
      return `<svg ${trazo}><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`;
    case 'reloj':
      return `<svg ${trazo}><circle cx="12" cy="12" r="9.5"/><path d="M12 6.5V12l3.5 2"/></svg>`;
    case 'escudo':
      return `<svg ${trazo}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`;
    case 'paleta':
      return `<svg ${trazo}><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8Z"/><circle cx="7.5" cy="11.5" r="1" fill="currentColor"/><circle cx="10.5" cy="7.5" r="1" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1" fill="currentColor"/></svg>`;
    case 'caja':
      return `<svg ${trazo}><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>`;
    case 'herramienta':
      return `<svg ${trazo}><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`;
    case 'ubicacion':
      return `<svg ${trazo}><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`;
    case 'mensaje':
      return `<svg ${trazo}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
    case 'chispa':
      return `<svg ${trazo}><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>`;
    case 'whatsapp':
      return `<svg ${lleno}><path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .14 5.35.14 11.92c0 2.1.55 4.15 1.6 5.96L0 24l6.29-1.65a11.88 11.88 0 0 0 5.77 1.47h.01c6.57 0 11.92-5.35 11.92-11.92 0-3.18-1.24-6.17-3.47-8.42ZM12.06 21.8h-.01a9.87 9.87 0 0 1-5.04-1.38l-.36-.21-3.73.98 1-3.64-.24-.37a9.86 9.86 0 0 1-1.52-5.26c0-5.46 4.44-9.9 9.91-9.9 2.65 0 5.13 1.03 7 2.9a9.84 9.84 0 0 1 2.9 7c0 5.46-4.44 9.88-9.91 9.88Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z"/></svg>`;
    case 'telefono':
      return `<svg ${trazo}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`;
    case 'correo':
      return `<svg ${trazo}><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>`;
    case 'copiar':
      return `<svg ${trazo}><rect width="13" height="13" x="9" y="9" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
    case 'flecha':
      return `<svg ${trazo}><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>`;
    case 'check':
      return `<svg ${trazo}><path d="M20 6 9 17l-5-5"/></svg>`;
    case 'enlace':
      return `<svg ${trazo}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`;
    case 'instagram':
      return `<svg ${trazo}><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none"/></svg>`;
    case 'facebook':
      return `<svg ${trazo}><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>`;
    case 'tiktok':
      return `<svg ${trazo}><path d="M16 3c.4 2.6 2 4.2 4.5 4.5v3.3c-1.7 0-3.2-.5-4.5-1.4V15a6 6 0 1 1-6-6v3.4a2.6 2.6 0 1 0 2.6 2.6V3Z"/></svg>`;
    case 'youtube':
      return `<svg ${trazo}><path d="M2.5 17a24.1 24.1 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.6 49.6 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.1 24.1 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.6 49.6 0 0 1-16.2 0A2 2 0 0 1 2.5 17"/><path d="m10 15 5-3-5-3z"/></svg>`;
    case 'linkedin':
      return `<svg ${trazo}><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/></svg>`;
    case 'x':
      return `<svg ${trazo}><path d="M4 4l16 16"/><path d="M20 4 4 20"/></svg>`;
    case 'pinterest':
      return `<svg ${trazo}><circle cx="12" cy="12" r="9.5"/><path d="M11 8.5c3-1 5.5.5 5 3.3-.4 2.2-2.4 3.4-4.2 2.6"/><path d="m10.6 10.8-2.1 9.4"/></svg>`;
    case 'tienda':
      return `<svg ${trazo}><path d="M3 9h18l-1.5-5h-15z"/><path d="M4.5 9v11h15V9"/><path d="M9.5 20v-6h5v6"/></svg>`;
    case 'globo':
      return `<svg ${trazo}><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19"/><path d="M12 2.5a14.5 14.5 0 0 1 0 19 14.5 14.5 0 0 1 0-19"/></svg>`;
    case 'calendario':
      return `<svg ${trazo}><rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/></svg>`;
  }
}

/** Ícono para un tipo de red o enlace. */
export function iconoDeRed(tipo: string): NombreIcono {
  switch (tipo) {
    case 'instagram':
    case 'facebook':
    case 'tiktok':
    case 'youtube':
    case 'linkedin':
    case 'x':
    case 'pinterest':
    case 'whatsapp':
      return tipo;
    case 'google_maps':
      return 'ubicacion';
    case 'marketplace':
      return 'tienda';
    case 'sitio':
    case 'pagina':
      return 'globo';
    case 'telefono':
      return 'telefono';
    case 'correo':
      return 'correo';
    default:
      return 'enlace';
  }
}
