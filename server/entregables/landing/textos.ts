/**
 * Redacción de respaldo de la landing (Carril D · segunda vuelta).
 *
 * Se usa cuando no hay IA (simulada), cuando la IA falla o se acaba el tiempo, y para revisar lo que
 * escribe la IA. Todo sale de datos confirmados: lo que el dueño dijo, sus productos y lo leído de sus
 * perfiles. Lo que no se sabe (tiempos, envíos, anticipos, garantías, precios) se invita a preguntarlo.
 */
import type { LandingIA, TipoCotizador, VarianteLanding } from './esquema';
import { HECHO_A_PEDIDO, sinTratoALaMedida } from './esquema';

export type Canal = 'whatsapp' | 'correo' | 'telefono' | 'redes' | 'ninguno';

/**
 * Ciudad lista para mostrarse. Si el dueño contestó con una frase ("Estamos en Puebla, en la colonia La Paz"),
 * se queda solo con la ciudad ("Puebla"); si no se reconoce una ciudad corta, devuelve null (no se muestra).
 */
export function limpiarCiudad(ciudad: string | null | undefined): string | null {
  if (!ciudad) return null;
  let t = ciudad.replace(/\s+/g, ' ').trim();
  t = t.replace(/^(?:(?:estamos|vivimos|atendemos|trabajamos|somos|soy|estoy|vendo|vendemos)\s+(?:en|de|desde)\s+|en\s+|de\s+|desde\s+)/i, '');
  t = t.split(/[,;(/]|\s+-\s+|\s+(?:en\s+la\s+|en\s+el\s+|colonia\b|col\.|cerca\s+de\b|por\s+el\b|zona\b)/i)[0].trim();
  t = t.replace(/[.!¡¿?]+$/g, '').trim();
  // "Monterrey N.L." → "Monterrey" (abreviatura del estado al final)
  t = t.replace(/\s+(?:n\.?\s?l|jal|pue|qro|gto|edomex|edo\.?\s?mex|mich|ver|oax|chih|son|b\.?\s?c\.?\s?s?|yuc|q\.?\s?roo|s\.?\s?l\.?\s?p|ags|zac|dgo|sin|tamps|coah|hgo|mor|tlax|gro|chis|tab|camp|nay)\.?$/i, '').trim();
  if (!t || t.length > 40 || t.split(' ').length > 4) return null;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const RUTAS_NO_USUARIO = /^(profile\.php|pages|pg|people|groups|p|reel|reels|watch|channel|c|user|in|company|share|sharer|hashtag|explore|stories|maps|place)$/i;

/**
 * ¿Se puede enseñar como "@usuario"? "people", "profile.php", un número de página o un nombre con guiones
 * ("Taqueria-Los-cocuyos-1543322369260267") no son usuarios: con ellos la página diría "Facebook · @people".
 */
export function usuarioVisible(usuario: string | null | undefined): string | null {
  let limpio = (usuario ?? '').trim().replace(/^@/, '');
  try {
    limpio = decodeURIComponent(limpio);
  } catch {
    // se queda como venía
  }
  if (!limpio || RUTAS_NO_USUARIO.test(limpio) || /^\d+$/.test(limpio)) return null;
  // Con guion sí ("@dulce-lupita" en YouTube), pero no un nombre de página con su número al final.
  if (!/^[\p{L}\p{N}._-]{2,40}$/u.test(limpio) || /-\d{5,}$/.test(limpio) || /^-|-$/.test(limpio)) return null;
  return limpio;
}

function rutaDeEnlace(u: string | null | undefined): string | null {
  if (!u) return null;
  try {
    const x = new URL(u);
    return `${x.hostname.replace(/^(www|m|mobile)\./, '')}${x.pathname.replace(/\/+$/, '')}`.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Usuario visible de un enlace de red ("https://www.instagram.com/dulce.lupita/" → "dulce.lupita").
 * Si se leyó ese mismo perfil, se usa el usuario leído (si de verdad es un usuario); si el enlace es de otra
 * página, se toma del enlace, para no poner el usuario de un perfil junto al enlace de otro.
 */
export function usuarioDeEnlace(url: string, lectura?: { url?: string | null; usuario?: string | null } | null): string | null {
  if (lectura?.url && rutaDeEnlace(lectura.url) === rutaDeEnlace(url)) {
    const leido = usuarioVisible(lectura.usuario);
    if (leido) return leido;
  }
  try {
    const primera = new URL(url).pathname.split('/').filter(Boolean)[0] ?? '';
    return usuarioVisible(primera);
  } catch {
    return null;
  }
}

/**
 * Nombre de una página de Facebook cuyo enlace no trae usuario:
 * "facebook.com/people/Dulce-Lupita/100063…" → "Dulce Lupita"; "facebook.com/Taqueria-Los-cocuyos-1543322369260267"
 * → "Taqueria Los cocuyos". Si el perfil se leyó (mismo enlace), vale el nombre que se leyó.
 */
export function nombreDePaginaEnEnlace(url: string, lectura?: { url?: string | null; nombre?: string | null } | null): string | null {
  const valido = (n: string | null | undefined): string | null => {
    const t = (n ?? '').replace(/\s+/g, ' ').trim();
    return t.length >= 2 && t.length <= 40 && /\p{L}/u.test(t) ? t : null;
  };
  if (lectura?.url && rutaDeEnlace(lectura.url) === rutaDeEnlace(url)) {
    const leido = valido(lectura.nombre);
    if (leido) return leido;
  }
  try {
    const x = new URL(url);
    if (!/(^|\.)(facebook|fb)\.com$/i.test(x.hostname)) return null;
    const partes = x.pathname.split('/').filter(Boolean).map((p) => {
      try {
        return decodeURIComponent(p);
      } catch {
        return p;
      }
    });
    let candidato: string | null = null;
    if (/^(people|pages|pg)$/i.test(partes[0] ?? '')) candidato = partes[1] ?? null;
    else if (partes.length === 1 && /-\d{6,}$/.test(partes[0]!)) candidato = partes[0]!;
    if (!candidato || /^\d+$/.test(candidato)) return null;
    return valido(candidato.replace(/-\d{6,}$/, '').replace(/[-_]+/g, ' '));
  } catch {
    return null;
  }
}

/** Ícono de pestaña con las iniciales del negocio (SVG en línea, sin pedir nada a otro sitio). */
export function faviconDe(iniciales: string, fondo: string, texto: string): string {
  const letras = iniciales.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2) || 'N';
  const hex = (v: string, r: string) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : r);
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='16' fill='${hex(fondo, '#1F3A5F')}'/><text x='32' y='42' font-family='Arial,Helvetica,sans-serif' font-size='${letras.length > 1 ? 27 : 34}' font-weight='700' fill='${hex(texto, '#FFFFFF')}' text-anchor='middle'>${letras}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function capitalizar(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

export function minusculaInicial(s: string): string {
  if (!s) return s;
  // No baja siglas ni nombres propios evidentes ("PLA", "XV años").
  if (/^[A-ZÁÉÍÓÚÑ]{2,}\b/.test(s)) return s;
  return s.charAt(0).toLowerCase() + s.slice(1);
}

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

/**
 * Quita de la frase del dueño la parte que dice cómo se llama el negocio:
 * "Arreglo bicicletas en Puebla, se llama Bici Clínica" → "Arreglo bicicletas en Puebla".
 */
export function limpiarFrase(frase: string, nombre?: string | null): string {
  let t = (frase ?? '').replace(/\s+/g, ' ').trim();
  t = t.replace(/^(?:hola[,.!\s]+)?/i, '');
  // "Mi negocio se llama La Esquina, vendo tacos" → "vendo tacos"
  const alInicio = /^(?:mi\s+negocio\s+|el\s+negocio\s+|mi\s+marca\s+|la\s+marca\s+)?(?:se\s+llama|es)\s+.+?(?:[,.;]\s*|\s+y\s+)(.+)$/i.exec(t);
  if (alInicio && /^(?:mi\s+negocio|el\s+negocio|mi\s+marca|la\s+marca|se\s+llama)/i.test(t)) t = alInicio[1];
  // "Arreglo bicicletas en Puebla, se llama Bici Clínica" → "Arreglo bicicletas en Puebla"
  t = t.replace(/[,;.]?\s*(?:y\s+)?(?:mi\s+negocio\s+|el\s+negocio\s+|la\s+marca\s+|mi\s+marca\s+)?se\s+llama\s+.*$/i, '');
  t = t.replace(/^(?:yo\s+)/i, '');
  if (nombre) {
    const escapado = nombre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    t = t.replace(new RegExp(`^${escapado}\\s*[:,-]\\s*`, 'i'), '');
  }
  // "…para toda ocasión, escríbenos para pedidos" → "…para toda ocasión": la invitación no es lo que vende.
  const invitacion = INVITACION_AL_FINAL.exec(t);
  if (invitacion && invitacion.index >= 12) t = t.slice(0, invitacion.index);
  t = t.replace(/[\s,;:.!]+$/g, '').trim();
  return t;
}

const INVITACION_AL_FINAL =
  /[,;.!]?\s*¡?\s*\b(?:escr[ií]be(?:nos|me)|ll[aá]ma(?:nos|me)|cont[aá]cta(?:nos|me)|m[aá]nda(?:nos|me)|vis[ií]ta(?:nos|me)|s[ií]gue(?:nos|me)|preg[uú]nta(?:nos|me)|p[ií]de(?:nos|me|lo|los|la|las)|haz\s+tu\s+pedido)\b/i;

/** Verbos en primera persona del dueño → voz del negocio ("arreglo" → "arreglamos"). */
const VERBOS: Record<string, string> = {
  arreglo: 'arreglamos',
  reparo: 'reparamos',
  vendo: 'vendemos',
  hago: 'hacemos',
  preparo: 'preparamos',
  horneo: 'horneamos',
  cocino: 'cocinamos',
  maquilo: 'maquilamos',
  fabrico: 'fabricamos',
  produzco: 'producimos',
  diseno: 'diseñamos',
  diseño: 'diseñamos',
  ofrezco: 'ofrecemos',
  doy: 'damos',
  imparto: 'impartimos',
  enseño: 'enseñamos',
  ensen: 'enseñamos',
  instalo: 'instalamos',
  pinto: 'pintamos',
  corto: 'cortamos',
  limpio: 'limpiamos',
  distribuyo: 'distribuimos',
  importo: 'importamos',
  rento: 'rentamos',
  organizo: 'organizamos',
  decoro: 'decoramos',
  bordo: 'bordamos',
  estampo: 'estampamos',
  imprimo: 'imprimimos',
  atiendo: 'atendemos',
  asesoro: 'asesoramos',
  construyo: 'construimos',
  confecciono: 'confeccionamos',
  cuido: 'cuidamos',
  entreno: 'entrenamos',
  tengo: 'tenemos',
  trabajo: 'trabajamos',
};

/** Verbos que ya vienen en voz del negocio ("Somos…", "Hacemos…"): no se les antepone "ofrecemos". */
const VERBOS_NOSOTROS = new Set([
  ...Object.values(VERBOS),
  'somos', 'contamos', 'brindamos', 'llevamos', 'creamos', 'elaboramos', 'surtimos', 'manejamos', 'realizamos', 'apoyamos', 'ayudamos',
]);

/** ¿Empieza con un verbo en voz del negocio? ("Somos un despacho…", "Ofrecemos pintura…"). */
export function empiezaConVerboNosotros(texto: string): boolean {
  const primera = (texto.trim().split(/\s+/)[0] ?? '').toLowerCase().replace(/[^a-záéíóúüñ]/g, '');
  return VERBOS_NOSOTROS.has(primera);
}

/** "Soy abogada familiar", "Soy fotógrafa": el dueño habla de sí. "Somos abogada" no concuerda: no se pasa a plural. */
export function hablaDeSiMismo(texto: string): boolean {
  return /^\s*soy\b/i.test(texto);
}

export function aNosotros(texto: string): string {
  const m = /^(\S+)(.*)$/.exec(texto.trim());
  if (!m) return texto;
  const primera = m[1].toLowerCase();
  const plural = VERBOS[primera];
  if (!plural) return texto;
  let resto = m[2];
  // "mis pasteles" → "nuestros pasteles", "mi taller" → "nuestro taller"
  resto = resto.replace(/\bmis\b/g, 'nuestros').replace(/\bmi\b/g, 'nuestro');
  const conMayuscula = m[1].charAt(0) === m[1].charAt(0).toUpperCase();
  return `${conMayuscula ? capitalizar(plural) : plural}${resto}`;
}

/** Verbos que, al inicio, solo pueden ser el dueño hablando ("Diseño" o "Trabajo" también son sustantivos). */
const PRIMERA_PERSONA = new Set([
  'vendo', 'hago', 'arreglo', 'reparo', 'preparo', 'horneo', 'cocino', 'maquilo', 'fabrico', 'produzco', 'ofrezco', 'doy',
  'imparto', 'enseño', 'instalo', 'distribuyo', 'importo', 'rento', 'organizo', 'bordo', 'estampo', 'imprimo', 'atiendo',
  'asesoro', 'construyo', 'confecciono', 'entreno', 'tengo',
]);

/**
 * ¿El texto habla como el dueño en primera persona ("Dulce Lupita · Vendo pasteles…")? En el título de la
 * pestaña, en Google y en la portada se lee raro (H-09). "Arreglo de bicicletas" es sustantivo: no cuenta.
 */
export function enPrimeraPersona(texto: string | null | undefined): boolean {
  if (!texto) return false;
  return texto.split(/[·|•,:;—–]|\s-\s/).some((parte) => {
    const [primera = '', segunda = ''] = parte.trim().toLowerCase().replace(/[¡¿!?."“”]/g, '').split(/\s+/);
    return PRIMERA_PERSONA.has(primera) && !/^(de|del|y|e|a)$/.test(segunda);
  });
}

/** Verbo del dueño → cómo se nombra lo que vende ("" = se quita el verbo: "Vendo pasteles" → "Pasteles"). */
const NOMBRES_DE_VERBO: Record<string, string> = {
  vendo: '',
  hago: '',
  preparo: '',
  horneo: '',
  cocino: '',
  ofrezco: '',
  doy: '',
  tengo: '',
  arreglo: 'Arreglo de',
  reparo: 'Reparación de',
  maquilo: 'Maquila de',
  fabrico: 'Fabricación de',
  produzco: 'Producción de',
  diseño: 'Diseño de',
  diseno: 'Diseño de',
  instalo: 'Instalación de',
  pinto: 'Pintura de',
  limpio: 'Limpieza de',
  distribuyo: 'Distribución de',
  importo: 'Importación de',
  rento: 'Renta de',
  organizo: 'Organización de',
  decoro: 'Decoración de',
  bordo: 'Bordado de',
  estampo: 'Estampado de',
  imprimo: 'Impresión de',
  construyo: 'Construcción de',
  confecciono: 'Confección de',
  imparto: 'Clases de',
  enseño: 'Clases de',
  corto: 'Corte de',
  cuido: 'Cuidado de',
  // El dueño habla de sí ("Soy fotógrafa de bodas" → "Fotógrafa de bodas") o ya en plural ("Hacemos arreglos florales").
  soy: '',
  somos: '',
  tenemos: '',
  vendemos: '',
  hacemos: '',
  preparamos: '',
  horneamos: '',
  cocinamos: '',
  ofrecemos: '',
  damos: '',
  elaboramos: '',
  arreglamos: 'Arreglo de',
  reparamos: 'Reparación de',
  maquilamos: 'Maquila de',
  fabricamos: 'Fabricación de',
  producimos: 'Producción de',
  diseñamos: 'Diseño de',
  instalamos: 'Instalación de',
  pintamos: 'Pintura de',
  limpiamos: 'Limpieza de',
  distribuimos: 'Distribución de',
  importamos: 'Importación de',
  rentamos: 'Renta de',
  organizamos: 'Organización de',
  decoramos: 'Decoración de',
  bordamos: 'Bordado de',
  estampamos: 'Estampado de',
  imprimimos: 'Impresión de',
  construimos: 'Construcción de',
  confeccionamos: 'Confección de',
  impartimos: 'Clases de',
  enseñamos: 'Clases de',
};

/**
 * Lo que vende, dicho como nombre y no en primera persona, para el título de la pestaña y de Google:
 * "Vendo pasteles para bodas" → "Pasteles para bodas"; "Arreglo bicicletas en Puebla" → "Arreglo de bicicletas en Puebla".
 */
export function queVendeComoNombre(texto: string): string {
  const t = texto.replace(/\s+/g, ' ').trim().replace(/[.;:]+$/, '');
  const m = /^(\S+)\s+(.+)$/.exec(t);
  if (!m) return capitalizar(t);
  const verbo = m[1].toLowerCase();
  const nombre = NOMBRES_DE_VERBO[verbo];
  if (nombre === undefined) return capitalizar(VERBOS[verbo] ? aNosotros(t) : t);
  let resto = m[2].replace(/\bmis\b/gi, 'nuestros').replace(/\bmi\b/gi, 'nuestro');
  if (nombre) {
    // "Arreglo de las bicis" se lee bien; "Reparación de de autos" no.
    resto = resto.replace(/^de\s+/i, '');
    return `${nombre} ${resto}`;
  }
  return capitalizar(resto.replace(/^(?:unos|unas|un|una)\s+/i, ''));
}

/* ═══════════════════════════ Pistas por giro (solo ejemplos, nunca afirmaciones) ═══════════════════════════ */

export interface PistaGiro {
  /** Pregunta abierta del cotizador cuando no hay lista de productos. */
  pregunta: string;
  corta: string;
  placeholder: string;
  /** Para frases del tipo "¿Tu ___ necesita ayuda?". */
  invitacion?: string;
  /** Vende comida: las preguntas frecuentes hablan de pedidos, no de citas. */
  comida?: boolean;
}

const PISTAS: { patron: RegExp; pista: PistaGiro }[] = [
  {
    // Escuelas, clases y cursos (antes "Cursos de repostería" preguntaba qué se le antojaba y "Escuela de manejo" qué le pasaba a su auto).
    patron: /\bclases\b|\bclase de\b|\bcursos?\b|\bdiplomados?\b|\bescuela de\b|\bacademia de\b|regularizacion|\btutorias?\b/,
    pista: {
      pregunta: '¿Qué te gustaría aprender?',
      corta: 'Quiero aprender',
      placeholder: 'Ej. el curso, el nivel o el horario que buscas',
    },
  },
  {
    patron: /\bbici|\bciclis/,
    pista: {
      pregunta: '¿Qué le pasa a tu bici o qué servicio buscas?',
      corta: 'Servicio',
      placeholder: 'Ej. frenos, llanta o servicio completo',
      invitacion: '¿Tu bici necesita una revisión?',
    },
  },
  {
    // "Autoestima", "automatización" o "distribuidor autorizado" no son autos.
    // Un cerrajero que abre autos, un autolavado o una refaccionaria no arreglan "lo que le pasa a tu auto".
    patron: /mecanic|hojalat|automotr|carroceri|afinacion|^(?!.*(?:cerrajer|lavado|autolavado|refacci|renta|venta|seguros?|estacionamiento|pension|tapic)).*(?:\bautos?\b|automovil|\bcarros?\b|\bcoches?\b)/,
    pista: {
      pregunta: '¿Qué le pasa a tu auto?',
      corta: 'Servicio',
      placeholder: 'Ej. afinación, frenos o un ruido',
      invitacion: '¿Tu auto necesita servicio?',
    },
  },
  {
    patron: /playera|textil|\bropa\b|confecc|costur|uniform|\bprendas?\b/,
    pista: {
      pregunta: '¿Qué prenda necesitas?',
      corta: 'Prenda',
      placeholder: 'Ej. playera cuello redondo',
    },
  },
  {
    // "Hasta tu casa", "hecho en casa" o "decoración para el hogar" no piden un arreglo.
    patron: /mantenim|plomer|electricist|instalaciones? electric|albanil|impermeab|\bpintor|pintamos|pintura de (?:casas|interiores|exteriores|fachadas)|(?:arregl|repar)\w*\s+(?:\w+\s+){0,2}(?:casa|hogar)\b/,
    pista: {
      pregunta: '¿Qué necesitas arreglar?',
      corta: 'Trabajo',
      placeholder: 'Ej. una fuga o un contacto',
      invitacion: '¿Algo en casa necesita arreglo?',
    },
  },
  {
    // Ni las "vacunas" son uñas ni un "salón de fiestas" es una estética.
    patron: /estetic|barber|\bsalon(?:es)?\b(?!\s+(?:de|para)\s+(?:fiestas|eventos|juegos|baile|usos|xv|quince|bodas|graduaciones|bautizos|reuniones|banquetes))|\bunas\b|peluq|maquill/,
    pista: {
      pregunta: '¿Qué servicio te interesa?',
      corta: 'Servicio',
      placeholder: 'Ej. corte, tinte o arreglo de uñas',
    },
  },
  {
    patron: /tamal|\btacos?\b|taquer|pasteler|\bpasteles?\b|reposter|\btortas?\b|antojit|comida|guisad|pozole|birria|barbacoa|carnitas|\bpan\b|panader|postre|galleta|gordita|quesadill|tlayud|\bmole\b|botana|empanad|pizza|hamburgues|sushi|\bcafe\b|cafeter|agua fresca/,
    pista: {
      pregunta: '¿Qué se te antoja y cuánto quieres?',
      corta: 'Pedido',
      placeholder: 'Ej. una docena, para el sábado',
      invitacion: '¿Se te antojó?',
      comida: true,
    },
  },
  {
    patron: /comput|celular|\btelefonos?\b|(?<!correo\s)electronic/,
    pista: {
      pregunta: '¿Qué equipo es y qué le pasa?',
      corta: 'Equipo',
      placeholder: 'Ej. laptop que no prende',
    },
  },
];

const PISTA_GENERAL: PistaGiro = {
  pregunta: '¿Qué necesitas?',
  corta: 'Necesito',
  placeholder: 'Cuéntanos en una frase',
};

/* ═══════════════════════════ Título corto a partir de lo que vende ═══════════════════════════ */

const PALABRAS_DEBILES = /^(y|e|o|u|de|del|la|las|el|los|en|con|para|por|a|al|un|una|sus|tu|tus)$/i;

/**
 * "Fabricación y reparación de piezas metálicas en torno y fresadora CNC para maquinaria industrial"
 * → "Fabricación y reparación de piezas metálicas". Corta en una pausa natural (coma, "para", "en", "con")
 * y nunca termina en una palabra débil ("de", "y", "para"…).
 */
export function tituloCorto(texto: string, max = 64): string {
  const t = texto.replace(/\s+/g, ' ').trim().replace(/[.;:]+$/, '');
  if (t.length <= max) return t;
  const pausas: number[] = [];
  const re = /,\s|\s(?:para|en|con|desde|hasta|que|donde)\s/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) pausas.push(m.index);
  const enPausa = pausas.filter((i) => i >= 18 && i <= max).pop();
  if (enPausa) return t.slice(0, enPausa).trim();
  const palabras = t.slice(0, max + 1).split(' ');
  palabras.pop();
  while (palabras.length > 1 && PALABRAS_DEBILES.test(palabras[palabras.length - 1])) palabras.pop();
  return palabras.join(' ').replace(/[,;:]$/, '');
}

export function pistaGiro(texto: string): PistaGiro {
  // En un solo renglón: la pista de autos revisa con "^(?!.*…)" que no sea cerrajería, autolavado, venta…
  const t = normalizar(texto).replace(/\s+/g, ' ');
  return PISTAS.find((p) => p.patron.test(t))?.pista ?? PISTA_GENERAL;
}

/* ═══════════════════════════ Llamados a la acción ═══════════════════════════ */

export function ctaPorCotizador(tipo: TipoCotizador, formal: boolean): string {
  switch (tipo) {
    case 'pasteleria':
      return formal ? 'Solicitar cotización' : 'Cotiza tu pastel';
    case 'producto_online':
      return 'Cotiza tu pedido';
    case 'servicio_empresas':
      return 'Pide una propuesta';
    case 'manufactura':
      return 'Cotiza tu producción';
    case 'hecho_a_pedido':
      return 'Cotiza tu proyecto';
    default:
      return formal ? 'Solicitar cotización' : 'Pide tu cotización';
  }
}

export function tituloCotizador(tipo: TipoCotizador): string {
  switch (tipo) {
    case 'pasteleria':
      return 'Cotiza tu pastel en un minuto';
    case 'producto_online':
      return 'Arma tu pedido en un minuto';
    case 'servicio_empresas':
      return 'Cuéntanos qué necesita tu empresa';
    case 'manufactura':
      return 'Cotiza tu producción';
    case 'hecho_a_pedido':
      return 'Cotiza tu proyecto en un minuto';
    default:
      return 'Pide tu cotización en un minuto';
  }
}

export function subtituloCotizador(canal: Canal, tienePrecios: boolean): string {
  const base = 'Marca lo que necesitas';
  if (canal === 'whatsapp') return `${base} y tu mensaje sale listo por WhatsApp.${tienePrecios ? ' Verás una referencia con nuestros precios.' : ''}`;
  if (canal === 'correo') return `${base} y tu mensaje sale listo por correo.`;
  return `${base} y copia tu solicitud ya escrita.`;
}

/** Frase corta de cómo pedir según el canal confirmado (para el subtítulo del héroe). */
export function comoPedir(canal: Canal, tieneCotizador: boolean, pedido = false, cita = false): string {
  if (tieneCotizador && cita) {
    // Consultorios, estéticas, barberías: se agenda una cita.
    if (canal === 'whatsapp') return 'Elige el servicio y agenda tu cita por WhatsApp en un minuto.';
    if (canal === 'correo') return 'Elige el servicio y pide tu cita por correo en un minuto.';
    if (canal === 'telefono') return 'Pide tu cita en un minuto o llámanos.';
    return 'Pide tu cita en un minuto.';
  }
  if (tieneCotizador && pedido) {
    // Comida que se pide (tamales, tacos…): se arma un pedido, no una solicitud.
    if (canal === 'whatsapp') return 'Elige lo que se te antoja y mándanos tu pedido por WhatsApp en un minuto.';
    if (canal === 'correo') return 'Elige lo que se te antoja y mándanos tu pedido por correo en un minuto.';
    if (canal === 'telefono') return 'Arma tu pedido en un minuto o llámanos.';
    return 'Arma tu pedido en un minuto.';
  }
  if (!tieneCotizador) {
    if (canal === 'whatsapp') return 'Escríbenos por WhatsApp y te respondemos.';
    if (canal === 'telefono') return 'Llámanos y con gusto te atendemos.';
    if (canal === 'correo') return 'Escríbenos por correo y te respondemos.';
    return 'Aquí te contamos qué hacemos.';
  }
  if (canal === 'whatsapp') return 'Elige lo que necesitas y mándanos tu solicitud por WhatsApp en un minuto.';
  if (canal === 'correo') return 'Elige lo que necesitas y mándanos tu solicitud por correo en un minuto.';
  if (canal === 'telefono') return 'Arma tu solicitud en un minuto o llámanos.';
  return 'Arma tu solicitud en un minuto.';
}

/* ═══════════════════════════ Razones (solo con hechos confirmados) ═══════════════════════════ */

export interface HechosNegocio {
  nombre: string;
  giro: string;
  ciudad: string | null;
  direccion: string | null;
  queVende: string;
  publico: string | null;
  canal: Canal;
  calificacion: number | null;
  totalResenas: number | null;
  horario: string[];
  productos: { nombre: string; descripcion?: string; precio?: string }[];
  tienePrecios: boolean;
  /** Todo el texto confirmado (frase, qué vende, productos…) para buscar palabras como "a mano". */
  textoConfirmado: string;
  paraEmpresas: boolean;
  /** Va al domicilio o atiende en una zona (el dueño lo confirmó). */
  atiendeEnZona: boolean;
  /** El título ya dice la ciudad: no se repite como razón. */
  ciudadEnTitulo: boolean;
}

type Punto = LandingIA['queHacemos']['puntos'][number];

/** `pedido`: vende comida que se pide (tamales, tacos…): se habla de pedidos, no de cotizaciones. */
export function puntosHonestos(h: HechosNegocio, variante: VarianteLanding, pedido = false, cita = false): Punto[] {
  const puntos: Punto[] = [];
  const t = normalizar(h.textoConfirmado);

  if (h.calificacion && h.totalResenas && h.calificacion >= 4 && h.totalResenas >= 3) {
    puntos.push({
      titulo: 'Clientes que nos recomiendan',
      descripcion: `${h.calificacion.toFixed(1)} de 5 estrellas con ${h.totalResenas} reseñas en Google Maps.`,
      icono: 'estrella',
    });
  }

  if (/a mano|artesanal/.test(t)) {
    // Solo lo que dijo el dueño: "decorado a mano" no es "todo se hace a mano" (lo marcó la Inspectora con IA real).
    const decorado = /decorad\w* a mano/.test(t);
    const artesanal = !/a mano/.test(t);
    puntos.push({
      titulo: decorado ? 'Decorado a mano' : artesanal ? 'Artesanal' : 'Hecho a mano',
      // Sin repetir el título ("Decorado a mano · Decorado a mano, con…").
      descripcion: decorado ? 'Cuidamos cada detalle de la decoración.' : 'Cuidamos cada detalle de lo que hacemos.',
      icono: 'corazon',
    });
  } else if (HECHO_A_PEDIDO.test(sinTratoALaMedida(t))) {
    // "Atención personalizada" o "WhatsApp para pedidos" no son hacer cosas a pedido: no se promete de más.
    puntos.push({ titulo: 'A tu medida', descripcion: 'Lo hacemos según lo que nos pidas: platícanos tu idea.', icono: 'paleta' });
  }

  switch (variante) {
    case 'manufactura':
      puntos.push({ titulo: 'Cotización por volumen', descripcion: 'Dinos qué necesitas, cuántas piezas y para cuándo: con eso preparamos tu cotización.', icono: 'herramienta' });
      break;
    case 'servicios_b2b':
      puntos.push({ titulo: 'Propuesta a tu medida', descripcion: 'Con tu objetivo, el tamaño de tu equipo y el plazo te preparamos una propuesta.', icono: 'escudo' });
      break;
    case 'tienda_online':
      puntos.push({ titulo: 'Pide fácil', descripcion: 'Elige producto y cantidad; te confirmamos disponibilidad y envío por mensaje.', icono: 'caja' });
      break;
    case 'a_pedido':
      if (!puntos.some((p) => p.titulo === 'A tu medida')) {
        puntos.push({ titulo: 'Hecho a pedido', descripcion: 'Cuéntanos tu idea, medidas y cantidad, y te decimos cómo hacerlo.', icono: 'paleta' });
      }
      break;
    case 'general':
      // Solo para lo que se arregla ("reparto a domicilio" o "servicios de fotografía" no son una reparación).
      if (/^(?!.*(?:florales|de flores|de globos)).*arregl|repar(?!t)|manten|compost|afinaci|\bfugas?\b|servicio (?:de |a |para )?(?:tu |su )?(?:auto|carro|coche|bici|moto|equipo|clima|aire)/.test(t)) {
        puntos.push({ titulo: 'Primero te decimos qué necesita', descripcion: 'Cuéntanos qué pasa y te damos tu cotización antes de empezar cualquier trabajo.', icono: 'herramienta' });
      }
      break;
    default:
      break;
  }

  if (h.paraEmpresas && variante !== 'servicios_b2b' && puntos.length < 3) {
    puntos.push({ titulo: 'Para marcas y empresas', descripcion: `Trabajamos ${/para marcas/.test(t) ? 'para marcas' : 'con empresas'} que necesitan un proveedor confiable y claro.`, icono: 'escudo' });
  }

  if (h.canal === 'whatsapp') {
    puntos.push(
      pedido
        ? { titulo: 'Pide por WhatsApp', descripcion: 'Eliges lo que se te antoja aquí y tu mensaje sale listo. Te contestamos directo.', icono: 'mensaje' }
        : cita
          ? { titulo: 'Agenda por WhatsApp', descripcion: 'Eliges el servicio aquí y tu mensaje sale listo. Te confirmamos día y hora.', icono: 'reloj' }
          : { titulo: 'Cotiza por WhatsApp', descripcion: 'Eliges tus opciones aquí y tu mensaje sale listo. Te contestamos directo.', icono: 'mensaje' },
    );
  } else {
    puntos.push(
      pedido
        ? { titulo: 'Tu pedido en un minuto', descripcion: 'Marca lo que se te antoja y te dejamos el mensaje ya escrito para enviarlo.', icono: 'mensaje' }
        : cita
          ? { titulo: 'Tu cita en un minuto', descripcion: 'Marca el servicio y te dejamos el mensaje ya escrito para enviarlo.', icono: 'reloj' }
          : { titulo: 'Tu solicitud en un minuto', descripcion: 'Marca lo que necesitas y te dejamos el mensaje ya escrito para enviarlo.', icono: 'mensaje' },
    );
  }

  if (h.direccion) {
    puntos.push({ titulo: 'Visítanos', descripcion: `Estamos en ${h.direccion.replace(/\.+$/, '')}.`, icono: 'ubicacion' });
  } else if (h.ciudad && (!h.ciudadEnTitulo || puntos.length < 2)) {
    puntos.push({
      titulo: `En ${h.ciudad}`,
      descripcion: h.atiendeEnZona ? `Somos de ${h.ciudad}. Pregúntanos si llegamos a tu zona.` : `Atendemos en ${h.ciudad}.`,
      icono: 'ubicacion',
    });
  }

  return puntos.slice(0, 4);
}

/* ═══════════════════════════ Preguntas frecuentes honestas ═══════════════════════════ */

type Faq = LandingIA['preguntasFrecuentes']['items'][number];

function respuestaComoPedir(canal: Canal, pedido = false): string {
  if (pedido) {
    // Sin decirle "cotizador" a la sección donde se arma el pedido.
    if (canal === 'whatsapp') return 'Marca aquí en la página lo que se te antoja y toca «Enviar por WhatsApp»: tu mensaje sale listo.';
    if (canal === 'correo') return 'Marca aquí en la página lo que se te antoja y toca «Enviar por correo»: tu pedido sale ya escrito.';
    if (canal === 'telefono') return 'Arma tu pedido en esta página o llámanos directo; con gusto te atendemos.';
    if (canal === 'redes') return 'Arma tu pedido en esta página, cópialo y mándanoslo por mensaje en nuestras redes.';
    return 'Arma tu pedido en esta página. En cuanto lo tengas listo, cópialo para mandárnoslo.';
  }
  switch (canal) {
    case 'whatsapp':
      return 'Llena el cotizador de esta página y toca «Enviar por WhatsApp»: tu mensaje sale listo con todos los detalles.';
    case 'correo':
      return 'Llena el cotizador de esta página y toca «Enviar por correo»: tu solicitud sale ya escrita.';
    case 'telefono':
      return 'Arma tu solicitud en el cotizador de esta página o llámanos directo; con gusto te atendemos.';
    case 'redes':
      return 'Arma tu solicitud en el cotizador de esta página, cópiala y mándanosla por mensaje en nuestras redes.';
    default:
      return 'Arma tu solicitud en el cotizador de esta página. En cuanto la tengas lista, cópiala para mandárnosla.';
  }
}

/** `pedido`: la página habla de pedidos (comida); si no se dice, se deduce del giro. */
export function faqsHonestas(h: HechosNegocio, tipo: TipoCotizador, tieneCotizador: boolean, pedido?: boolean): Faq[] {
  const faqs: Faq[] = [];
  const preguntaleles = h.canal === 'ninguno' ? 'Pregúntanos' : 'Pregúntanos por mensaje';

  // Tamales, tacos, antojitos…: se hace un pedido, no se pide una cotización.
  const comida = pedido ?? (tipo === 'general' && pistaGiro(`${h.giro} ${h.textoConfirmado}`).comida === true);
  if (tieneCotizador) faqs.push({ pregunta: comida ? '¿Cómo hago mi pedido?' : '¿Cómo pido mi cotización?', respuesta: respuestaComoPedir(h.canal, comida) });

  if (h.tienePrecios) {
    faqs.push({ pregunta: '¿Los precios de la página son finales?', respuesta: 'Son nuestros precios de referencia. El precio final lo confirmamos contigo según lo que elijas.' });
  } else if (comida) {
    faqs.push({ pregunta: '¿Cuánto cuesta?', respuesta: 'Depende de lo que pidas y cuánto. Mándanos tu pedido y te confirmamos el total.' });
  } else {
    faqs.push({ pregunta: '¿Cuánto cuesta?', respuesta: 'Depende de lo que necesites. Mándanos tu solicitud con los detalles y te respondemos con tu cotización.' });
  }

  switch (tipo) {
    case 'pasteleria':
      faqs.push({ pregunta: '¿Con cuánta anticipación debo pedir?', respuesta: 'Depende del pedido y de la fecha. Escríbenos en cuanto tengas tu fecha y te confirmamos si está disponible.' });
      faqs.push({ pregunta: '¿Puedo pedir un diseño especial?', respuesta: 'Cuéntanos tu idea o manda una foto de referencia en tu mensaje y te decimos cómo podemos hacerlo.' });
      faqs.push({ pregunta: '¿Entregan a domicilio o en el salón?', respuesta: `${preguntaleles}: te confirmamos si entregamos en tu zona y en qué condiciones.` });
      break;
    case 'manufactura':
      faqs.push({ pregunta: '¿Cuál es el pedido mínimo?', respuesta: 'Depende de la pieza y del proceso. Pon tu cantidad en el cotizador y te decimos si podemos hacerlo.' });
      faqs.push({ pregunta: '¿Cuánto tarda la producción?', respuesta: 'Depende del volumen y del proceso. Te damos el tiempo estimado junto con tu cotización.' });
      faqs.push({ pregunta: '¿Pueden hacer una muestra antes?', respuesta: `${preguntaleles} con los detalles de tu proyecto y te decimos si es posible y cómo se cotiza.` });
      break;
    case 'servicio_empresas':
      faqs.push({ pregunta: '¿Cómo empezamos?', respuesta: 'Cuéntanos tu objetivo en el formulario. Con eso preparamos una propuesta y la revisamos contigo.' });
      faqs.push({ pregunta: '¿Trabajan con empresas de mi tamaño?', respuesta: 'Cuéntanos de tu empresa en el formulario y te decimos con honestidad si podemos ayudarte.' });
      break;
    case 'producto_online':
      faqs.push({ pregunta: '¿Hacen envíos?', respuesta: `${preguntaleles} con tu ciudad o código postal y te confirmamos costo y tiempo de envío.` });
      faqs.push({ pregunta: '¿Cómo pago?', respuesta: 'Te explicamos las formas de pago cuando confirmemos tu pedido.' });
      break;
    case 'hecho_a_pedido':
      faqs.push({ pregunta: '¿Qué necesito para cotizar?', respuesta: 'Una idea de lo que quieres, medidas aproximadas y cuántas piezas. Si tienes una foto o dibujo, mándalo en tu mensaje.' });
      faqs.push({ pregunta: '¿Cuánto tardan?', respuesta: 'Depende del trabajo. Te damos el tiempo estimado junto con tu cotización.' });
      break;
    default:
      if (comida) {
        faqs.push({ pregunta: '¿Puedo hacer un pedido grande para una reunión?', respuesta: 'Cuéntanos cuánto necesitas y para qué fecha, y te confirmamos si podemos tenerlo listo.' });
        faqs.push({ pregunta: '¿Hacen entregas?', respuesta: `${preguntaleles} con tu colonia y te decimos si llegamos y cómo.` });
      } else {
        faqs.push({ pregunta: '¿Necesito hacer cita?', respuesta: `${preguntaleles} antes para confirmar cuándo podemos atenderte.` });
      }
      break;
  }

  if (h.direccion) {
    faqs.push({ pregunta: '¿Dónde están?', respuesta: `Estamos en ${h.direccion.replace(/\.+$/, '')}. En la sección de contacto puedes abrir la ubicación en el mapa.` });
  } else if (h.ciudad && h.atiendeEnZona) {
    faqs.push({ pregunta: '¿En qué zona atienden?', respuesta: `Estamos en ${h.ciudad}. ${preguntaleles} con tu colonia y te confirmamos si llegamos.` });
  }

  if (h.horario.length > 0) {
    faqs.push({ pregunta: '¿Cuál es su horario?', respuesta: h.horario.join(' · ') });
  }

  return faqs.slice(0, 6);
}

/* ═══════════════════════════ Candado contra promesas inventadas ═══════════════════════════ */

const PROMESAS = [
  /\bgratis\b/,
  /\bgarant[ií]a/,
  /\bcertificad/,
  /\bpremi(o|ad)/,
  /\bl[ií]der(es)?\b/,
  /\bel mejor\b|\blos mejores\b|\bla mejor\b|\blas mejores\b|\bn[uú]mero 1\b|\b#1\b/,
  /\b\d+\s*(a[nñ]os|años)\b/,
  /\bm[aá]s de \d/,
  /\b\d+\s*%/,
  /\b(24|48|72)\s*(h|horas)\b/,
  /\bmismo d[ií]a\b|\bexpress\b|\ben minutos\b/,
  /\benv[ií]os? (a todo|nacional|gratis)/,
  /\bfactura/,
  /\bdescuento|\bpromoci[oó]n|\boferta especial/,
];

/**
 * ¿El texto promete o afirma algo que no está en los datos confirmados?
 * (precios sin lista, "gratis", garantías, años de experiencia, tiempos de entrega…)
 */
export function pareceInventado(texto: string | null | undefined, confirmado: string, tienePrecios: boolean): boolean {
  if (!texto) return false;
  const t = normalizar(texto);
  const c = normalizar(confirmado);
  if (!tienePrecios && /\$\s*\d|\d[\d.,]*\s*(pesos|mxn)\b/.test(t)) return true;
  for (const patron of PROMESAS) {
    const m = patron.exec(t);
    if (m && !c.includes(m[0].trim())) return true;
  }
  return false;
}

/* ═══════════════════════════ Comentarios del dueño ("Hazlo de nuevo") ═══════════════════════════ */

/**
 * Cuando el dueño pidió cambios ("Hazlo de nuevo") y los textos no se pudieron reescribir,
 * se le dice con calma qué sí se aplicó, para que no crea que no se le hizo caso.
 */
export function avisoDelComentario(instruccion: string | null | undefined, textosReescritos: boolean): string | null {
  const instr = (instruccion ?? '').trim().toLowerCase();
  if (!instr || textosReescritos) return null;
  const aplicado: string[] = [];
  if (/quita.*pregunta|sin.*pregunta|ocult.*pregunta/.test(instr)) aplicado.push('quitar las preguntas frecuentes');
  if (/quita.*mapa|sin.*mapa|ocult.*mapa/.test(instr)) aplicado.push('quitar el mapa');
  if (/quita.*rese[ñn]a|sin.*rese[ñn]a/.test(instr)) aplicado.push('quitar las reseñas');
  if (/quita.*cotizador|sin.*cotizador/.test(instr)) aplicado.push('quitar el cotizador');
  if (aplicado.length === 0) {
    return 'Esta versión quedó casi igual: para lo que me pediste tengo que reescribir los textos y ahorita solo pude armarla con tus datos confirmados. Pídemelo de nuevo en un rato.';
  }
  const lista = aplicado.length > 1 ? `${aplicado.slice(0, -1).join(', ')} y ${aplicado[aplicado.length - 1]}` : aplicado[0];
  return `De tu comentario apliqué ${lista}. Si pediste algo más en los textos, pídemelo de nuevo en un rato.`;
}

/* ═══════════════════════════ Rangos del cotizador ═══════════════════════════ */

const NUMERO_RANGO = String.raw`(\d{1,3}(?:[,.]\d{3})+|\d+)`;

function leerNumeroRango(t: string): number {
  return Number(t.replace(/[,.]/g, ''));
}

function escribirNumeroRango(n: number): string {
  return n >= 1000 ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',') : String(n);
}

type RangoLeido =
  | { tipo: 'hasta'; alto: number }
  | { tipo: 'entre'; bajo: number; alto: number; prefijo: string; sufijo: string }
  | { tipo: 'mas_de'; desde: number; prefijo: string; sufijo: string }
  | { tipo: 'o_mas'; bajo: number; sufijo: string }
  | { tipo: 'uno'; valor: number };

function leerRango(etiqueta: string): RangoLeido | null {
  const t = etiqueta.trim();
  let m = new RegExp(String.raw`^(hasta|menos de)\s+${NUMERO_RANGO}(\D.*)?$`, 'i').exec(t);
  if (m) return { tipo: 'hasta', alto: leerNumeroRango(m[2]!) - (/^menos/i.test(m[1]!) ? 1 : 0) };
  m = new RegExp(String.raw`^(de\s+|entre\s+)?${NUMERO_RANGO}\s*(?:a|al|y|-|–|—)\s*${NUMERO_RANGO}(\D.*)?$`, 'i').exec(t);
  if (m) return { tipo: 'entre', bajo: leerNumeroRango(m[2]!), alto: leerNumeroRango(m[3]!), prefijo: m[1] ? capitalizar(m[1]) : '', sufijo: m[4] ?? '' };
  m = new RegExp(String.raw`^(m[aá]s de\s+)${NUMERO_RANGO}(\D.*)?$`, 'i').exec(t);
  if (m) return { tipo: 'mas_de', desde: leerNumeroRango(m[2]!), prefijo: capitalizar(m[1]!), sufijo: m[3] ?? '' };
  m = new RegExp(String.raw`^${NUMERO_RANGO}(\s+[^\d]*?)?\s+o\s+m[aá]s(\D.*)?$|^${NUMERO_RANGO}\s*\+(\D.*)?$`, 'i').exec(t);
  if (m) return m[1] ? { tipo: 'o_mas', bajo: leerNumeroRango(m[1]), sufijo: `${m[2] ?? ''} o más${m[3] ?? ''}` } : { tipo: 'o_mas', bajo: leerNumeroRango(m[4]!), sufijo: `+${m[5] ?? ''}` };
  m = new RegExp(String.raw`^${NUMERO_RANGO}(\s+\D*)?$`).exec(t);
  if (m) return { tipo: 'uno', valor: leerNumeroRango(m[1]!) };
  return null;
}

/**
 * Opciones de cantidad sin huecos ni números repetidos entre una y otra: "Hasta 30 · 40 a 70 · 80 a 120" deja
 * fuera a quien tiene 35 invitados, y "Hasta 50 · 50 a 100" pone el 50 en dos. Se corrige el número de abajo de
 * cada rango con el de arriba del anterior ("Hasta 30 · 31 a 70 · 71 a 120 · Más de 120"). Lo que no es un rango
 * ("Aún no sé", "Solo la idea") queda igual. Si los rangos no van de menos a más, no se toca nada.
 */
export function rangosSinHuecos(etiquetas: string[]): string[] {
  // Solo cantidades que se cuentan de una en una (personas, piezas…). Kilos, metros, horas o pesos pueden ir con
  // decimales: "1 a 2 kg · 2 a 5 kg" no tiene hueco y no se toca.
  if (etiquetas.some((e) => /\d\s*(?:kg|kilos?|gramos?|gr?|lts?|litros?|ml|m2|m²|metros?|mts?|cm|mm|km|horas?|hrs?|minutos?|min|%|pesos|mxn)\b|\$|%/i.test(e))) {
    return etiquetas;
  }
  const leidos = etiquetas.map(leerRango);
  // Solo si van de menos a más (el de abajo de cada uno no es menor que el de abajo del anterior).
  let bajoAnterior = -Infinity;
  for (const r of leidos) {
    if (!r) continue;
    const bajo = r.tipo === 'hasta' ? 0 : r.tipo === 'entre' ? r.bajo : r.tipo === 'mas_de' ? r.desde : r.tipo === 'o_mas' ? r.bajo : r.valor;
    if (bajo < bajoAnterior) return etiquetas;
    if (r.tipo === 'entre' && r.alto < r.bajo) return etiquetas;
    bajoAnterior = bajo;
  }
  let altoAnterior: number | null = null;
  return etiquetas.map((etiqueta, i) => {
    const r = leidos[i];
    if (!r) return etiqueta;
    let nueva = etiqueta;
    if (r.tipo === 'hasta') altoAnterior = r.alto;
    else if (r.tipo === 'uno') altoAnterior = r.valor;
    else if (r.tipo === 'entre') {
      if (altoAnterior !== null && r.bajo !== altoAnterior + 1 && altoAnterior + 1 <= r.alto) {
        nueva = `${r.prefijo}${escribirNumeroRango(altoAnterior + 1)} a ${escribirNumeroRango(r.alto)}${r.sufijo}`;
      }
      altoAnterior = r.alto;
    } else if (r.tipo === 'mas_de') {
      if (altoAnterior !== null && r.desde !== altoAnterior) nueva = `${r.prefijo}${escribirNumeroRango(altoAnterior)}${r.sufijo}`;
      altoAnterior = null;
    } else {
      if (altoAnterior !== null && r.bajo !== altoAnterior + 1) nueva = `${escribirNumeroRango(altoAnterior + 1)}${r.sufijo}`;
      altoAnterior = null;
    }
    return nueva;
  });
}
