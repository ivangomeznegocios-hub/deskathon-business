/**
 * Datos base del negocio para el carril F (segunda vuelta).
 * Convierte lo poco o mucho que sabemos (nombre, frase, giro, productos, ciudad, contacto) en
 * piezas limpias y gramaticales que usan los textos armados por código (respaldo cuando la IA
 * no está o falla) y que ayudan a la IA a no confundirse de giro.
 *
 * Nada aquí inventa datos: solo reordena lo confirmado y elige palabras según el tipo de negocio.
 */
import type { Constructora, ContextoConstruccion } from '../../tipos';
import { CONTEXTOS_SIN_NOMBRE, enlaceWhatsapp, formatearTelefonoMx, urlPrincipalNegocio } from './comun';
import { conFichaPropia } from './fichaPropia';
import { sinPalabraColgante } from './seguro';

export type Arquetipo = 'comida' | 'belleza' | 'salud' | 'servicio' | 'educacion' | 'a_pedido' | 'tienda' | 'empresas' | 'general';

export interface Vocabulario {
  /** "pedido", "servicio", "cita", "proyecto", "compra", "clase". */
  unidad: string;
  /** "tu pedido", "tu servicio"… */
  tuUnidad: string;
  /** Verbo para pedir: "pedir", "agendar", "cotizar". */
  verbo: string;
  /** Título del día 5: "Cómo pedir", "Cómo agendar", "Cómo cotizar". */
  comoPedir: string;
  /** A quién le habla: "clientes", "marcas y empresas". */
  publico: string;
  /** Cómo se llama a quien compra en singular: "cliente", "marca". */
  cliente: string;
  /** Pasos del "cómo pedir" (3, cortos, sin promesas). */
  pasos: [string, string, string];
  /** Consejo útil (título + 3 puntos), válido para cualquier negocio de ese tipo. */
  consejo: { titulo: string; puntos: [string, string, string] };
  /** Antes y después del proceso (sin promesas). */
  proceso: { titulo: string; antes: string; despues: string };
  /** Pregunta para conversar el domingo. */
  pregunta: string;
}

export interface Contacto {
  tipo: 'whatsapp' | 'pagina' | 'mensaje';
  /** Llamado largo para textos: "Escríbenos por WhatsApp". */
  llamada: string;
  /** Llamado corto para imágenes (≤ 22 caracteres). */
  corta: string;
  url: string | null;
}

export interface DatosBase {
  /** Nombre real, o el provisional (lo que vende) si el dueño todavía no tiene nombre. */
  nombre: string;
  /** false si `nombre` es provisional: los textos que presentan al negocio se escriben sin nombre. */
  tieneNombre: boolean;
  ciudad: string | null;
  /** " en Puebla" o "". */
  enCiudad: string;
  /** Qué ofrece, frase nominal en minúsculas: "arreglo de bicicletas", "pasteles para bodas". */
  oferta: string;
  /** Igual, con mayúscula inicial. */
  ofertaTitulo: string;
  /** Productos o servicios confirmados (nombres). */
  productos: string[];
  arquetipo: Arquetipo;
  vocab: Vocabulario;
  esEmpresas: boolean;
  contacto: Contacto;
  eslogan: string | null;
  horario: string | null;
  telefono: string | null;
  direccion: string | null;
}

const MINUSCULAS_SIEMPRE = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'para', 'por', 'en', 'con', 'y', 'a', 'al', 'o', 'u', 'e']);

export function normalizar(t: string): string {
  return t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

function capitalizar(t: string): string {
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}

/** Primera letra en minúscula salvo siglas o nombres propios evidentes. */
function minusculaInicial(t: string): string {
  if (!t) return t;
  const primera = t.split(/\s+/)[0] ?? '';
  if (/^[A-ZÁÉÍÓÚÑ]{2,}$/.test(primera)) return t;
  return t.charAt(0).toLowerCase() + t.slice(1);
}

/** Verbos en primera persona → cómo se nombra el servicio. '' = se quita el verbo y queda el objeto. */
const VERBOS: Record<string, string> = {
  arreglo: 'arreglo de', reparo: 'reparación de', compongo: 'reparación de', instalo: 'instalación de', limpio: 'limpieza de',
  lavo: 'lavado de', pinto: 'pintura de', corto: 'corte de', cuido: 'cuidado de', mantengo: 'mantenimiento de',
  organizo: 'organización de', construyo: 'construcción de', diseno: 'diseño de', fabrico: 'fabricación de',
  entrego: 'entrega de', transporto: 'transporte de', asesoro: 'asesoría a', enseno: 'clases de', maquilo: 'maquila de',
  rento: 'renta de', distribuyo: 'distribución de', imprimo: 'impresión de', bordo: 'bordado de', decoro: 'decoración de',
  remodelo: 'remodelación de', restauro: 'restauración de', afino: 'afinación de', tatuo: 'tatuajes', fotografio: 'fotografía de',
  vendo: '', hago: '', preparo: '', horneo: '', cocino: '', ofrezco: '', doy: '', imparto: '', produzco: '', importo: '',
  elaboro: '', creo: '', tengo: '', manejo: '', comercializo: '', surto: '', traigo: '',
  // Lo mismo en plural y en infinitivo ("vendemos pasteles", "nos dedicamos a vender pasteles").
  arreglamos: 'arreglo de', reparamos: 'reparación de', instalamos: 'instalación de', maquilamos: 'maquila de', rentamos: 'renta de',
  arreglar: 'arreglo de', reparar: 'reparación de', instalar: 'instalación de', maquilar: 'maquila de', rentar: 'renta de',
  vendemos: '', hacemos: '', preparamos: '', horneamos: '', ofrecemos: '', damos: '', tenemos: '', fabricamos: 'fabricación de',
  vender: '', hacer: '', preparar: '', hornear: '', cocinar: '', ofrecer: '', dar: '', fabricar: 'fabricación de',
};

function quitarArticuloInicial(t: string): string {
  return t.replace(/^(un|una|unos|unas|el|la|los|las|mi|mis|nuestro|nuestra)\s+/i, '');
}

/**
 * Une el nombre del servicio con lo que sigue sin repetir la preposición: "Arreglo de bicicletas" (sustantivo, no
 * verbo) o "Diseño de logos" daban "arreglo de de bicicletas"; "arreglo de" + "del motor" queda "arreglo del motor".
 */
function unirPrefijo(prefijo: string, resto: string): string {
  if (!prefijo) return resto;
  const prep = /\s(de|a)$/i.exec(prefijo)?.[1]?.toLowerCase();
  if (prep && new RegExp(`^(${prep === 'de' ? 'de|del' : 'a|al'})\\s`, 'i').test(resto)) return `${prefijo.replace(/\s+(de|a)$/i, '')} ${resto}`;
  return `${prefijo} ${resto}`;
}

/** "Arreglo bicicletas en Puebla, se llama Bici Clínica" → "arreglo de bicicletas". */
export function ofertaDesdeFrase(frase: string, nombre: string | null, ciudad: string | null): string | null {
  let t = frase.trim();
  if (!t) return null;
  // Quita "se llama X", "mi negocio se llama X", "y se llama X", "llamado X"
  t = t.replace(/[,;.]?\s*(y\s+)?(mi\s+(negocio|empresa|tienda|marca)\s+)?(se\s+llama|llamad[oa]|de\s+nombre)\s+.+$/i, '');
  if (nombre) {
    const n = nombre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    t = t.replace(new RegExp(`[,;.]?\\s*${n}\\s*$`, 'i'), '');
  }
  // Quita "en <ciudad>" al final (o donde esté)
  if (ciudad) {
    const c = ciudad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    t = t.replace(new RegExp(`\\s+(en|de)\\s+${c}\\b`, 'i'), '');
  }
  t = t.replace(/^(hola[,!.\s]*)?(yo\s+|nosotros\s+)?(soy|somos)\s+(un|una)?\s*/i, '').trim();
  // "Nos dedicamos a…", "Me dedico a…", "Mi negocio es…", "Tengo/Tenemos un(a)…" (H-02).
  t = t
    .replace(/^(yo\s+|nosotros\s+)?(nos\s+dedicamos|me\s+dedico)\s+(a|al)\s+(la\s+|el\s+)?/i, '')
    .replace(/^(mi|nuestro|nuestra)\s+(negocio|empresa|tienda|marca)\s+(es|son)\s+/i, '')
    .replace(/^(tengo|tenemos)\s+(un|una)\s+/i, '')
    .trim();
  // Lugar al final en minúsculas ("en el centro", "en la colonia…"): no va en la oferta.
  t = t.replace(/\s+en\s+(el|la|los|las)\s+(centro|colonia|barrio|mercado|zona)\b.*$/i, '').trim();
  // Cualquier "en <Lugar con mayúscula>" al final (la ciudad no va en la oferta).
  t = t.replace(/\s+en\s+[A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñü.]*(\s+(de\s+|del\s+)?[A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñü.]*)*\s*[.,;!]*$/, '').trim();
  const palabras = t.split(/\s+/);
  const primera = normalizar(palabras[0] ?? '');
  if (primera in VERBOS) {
    const resto = quitarArticuloInicial(palabras.slice(1).join(' '));
    t = unirPrefijo(VERBOS[primera], resto);
  }
  t = t.replace(/[.,;:!¡¿?\s]+$/g, '').trim();
  if (t.length < 3) return null;
  return minusculaInicial(t);
}

function limpiarOferta(t: string | null | undefined): string | null {
  if (!t) return null;
  const limpio = t
    .trim()
    .replace(/\.+$/, '')
    .replace(/\s+/g, ' ')
    .replace(/^(nos\s+dedicamos|me\s+dedico)\s+(a|al)\s+(la\s+|el\s+)?/i, '');
  if (limpio.length < 3) return null;
  const palabras = limpio.split(/\s+/);
  const primera = normalizar(palabras[0] ?? '');
  if (primera in VERBOS) {
    const resto = quitarArticuloInicial(palabras.slice(1).join(' '));
    return minusculaInicial(unirPrefijo(VERBOS[primera], resto));
  }
  return minusculaInicial(limpio);
}

/** Texto donde buscar el tipo de negocio, sin el nombre (para que "Bici Clínica" no parezca clínica). */
function textoDeGiro(ctx: ContextoConstruccion): string {
  const n = ctx.negocio;
  let base = [n.giro, n.perfil.queVende, n.frase, ...(n.perfil.productos ?? []).map((p) => p.nombre)].filter(Boolean).join(' · ');
  const nombre = nombreReal(ctx);
  if (nombre) base = base.split(nombre).join(' ');
  return normalizar(base);
}

export function arquetipoDe(ctx: ContextoConstruccion): Arquetipo {
  const g = textoDeGiro(ctx);
  if (ctx.negocio.cliente === 'empresas') return 'empresas';
  if (/maquil|manufactur|fabricante|fabrica de|industri|mayoreo|b2b|proveedor de|consultor|despacho|contab|agencia|software|logistic|outsourc/.test(g)) return 'empresas';
  if (/pastel|reposter|panad|postre|comida|restaur|taco|\bcafe|cafeter|cocina|banquete|catering|helad|pizz|hamburg|bebida|antojit|marisc|carnes|dulce|galleta|chocolat|tamal|birria|pozole|cupcake/.test(g)) return 'comida';
  if (/estetic|barber|salon de belleza|unas|\bspa\b|maquill|peluq|cejas|pestan|depil|masaje|belleza/.test(g)) return 'belleza';
  if (/dental|dentist|medic|consultorio|nutri|psicol|fisio|veterin|optic|terapi|quiropr|podolog/.test(g)) return 'salud';
  if (/arregl|repar|taller|mecanic|mantenim|instala|plomer|electric|carpint|herrer|limpieza|lavado|cerrajer|bicicl|\bbici|celular|computador|tapicer|jardin|mudanz|fumig|refacci|hojalat|vulcaniz|llanter|afinaci/.test(g)) return 'servicio';
  if (/clase|curso|escuela|academia|tutor|idioma|ingles|regulariz|capacitaci|entrenad|gimnas|yoga|pilates|danza|baile/.test(g)) return 'educacion';
  if (/personaliz|a la medida|a pedido|bordad|serigraf|impresi|\b3d\b|artesan|regalo|florer|flores|arreglos|evento|decoraci|fotograf|invitacion|recuerdo/.test(g)) return 'a_pedido';
  if (/tienda|boutique|ropa|zapat|calzad|joyer|accesori|abarrot|papeler|ferreter|bazar|perfum|optica|libreri|juguet|muebl/.test(g)) return 'tienda';
  return 'general';
}

function vocabulario(a: Arquetipo, oferta: string, esProduccion: boolean): Vocabulario {
  switch (a) {
    case 'comida':
      return {
        unidad: 'pedido', tuUnidad: 'tu pedido', verbo: 'pedir', comoPedir: 'Cómo hacer tu pedido', publico: 'clientes', cliente: 'cliente',
        pasos: ['Escríbenos qué se te antoja y para cuántas personas', 'Te confirmamos detalles y fecha de entrega', 'Lo preparamos para tu día'],
        consejo: { titulo: 'Para pedir sin prisas', puntos: ['Escríbenos con anticipación', 'Dinos para cuántas personas es', 'Si tienes una foto de referencia, compártela'] },
        proceso: { titulo: 'De tu idea a tu mesa', antes: 'Nos cuentas tu idea y para cuántos es', despues: 'Lo preparamos para tu fecha' },
        pregunta: '¿Para qué ocasión nos pedirías algo?',
      };
    case 'belleza':
      // Estética de mascotas: a quien se atiende es al perro o al gato (antes: "Sales lista o listo para tu día").
      if (/perr|canin|mascot|gato|felin|peludo/.test(normalizar(oferta))) {
        return {
          unidad: 'cita', tuUnidad: 'su cita', verbo: 'agendar', comoPedir: 'Cómo agendar su cita', publico: 'personas con perro o gato', cliente: 'cliente',
          pasos: ['Escríbenos qué necesita tu peludo', 'Elegimos juntos día y hora', 'Te avisamos cuando esté listo'],
          consejo: { titulo: 'Entre una visita y otra', puntos: ['Cepíllalo seguido en casa', 'Revisa sus orejas y sus uñas', 'Pregúntanos cada cuánto le toca'] },
          proceso: { titulo: 'Así es su visita', antes: 'Nos cuentas cómo es tu peludo', despues: 'Sale listo, guapo y contento' },
          pregunta: '¿Cómo se llama tu peludo?',
        };
      }
      return {
        unidad: 'cita', tuUnidad: 'tu cita', verbo: 'agendar', comoPedir: 'Cómo agendar tu cita', publico: 'clientas y clientes', cliente: 'cliente',
        pasos: ['Escríbenos qué servicio te interesa', 'Elegimos juntos día y hora', 'Llegas y nos encargamos del resto'],
        consejo: { titulo: 'Antes de tu cita', puntos: ['Llega unos minutos antes', 'Trae una foto de lo que te gusta', 'Cuéntanos si tienes alguna sensibilidad'] },
        proceso: { titulo: 'Así es tu visita', antes: 'Nos cuentas qué look buscas', despues: 'Sales lista o listo para tu día' },
        pregunta: '¿Qué servicio te gustaría probar?',
      };
    case 'salud':
      return {
        unidad: 'cita', tuUnidad: 'tu cita', verbo: 'agendar', comoPedir: 'Cómo agendar tu cita', publico: 'pacientes', cliente: 'paciente',
        pasos: ['Escríbenos para pedir informes', 'Elegimos juntos día y hora', 'Te atendemos con calma y sin prisas'],
        consejo: { titulo: 'Antes de tu consulta', puntos: ['Anota tus dudas para no olvidarlas', 'Lleva tus estudios previos si los tienes', 'Llega unos minutos antes'] },
        proceso: { titulo: 'Así es tu consulta', antes: 'Nos cuentas qué te preocupa', despues: 'Sales con tus dudas resueltas y un plan claro' },
        pregunta: '¿Qué duda te gustaría que respondiéramos aquí?',
      };
    case 'servicio':
      return {
        unidad: 'servicio', tuUnidad: 'tu servicio', verbo: 'agendar', comoPedir: 'Cómo agendar tu servicio', publico: 'clientes', cliente: 'cliente',
        pasos: ['Escríbenos y cuéntanos qué necesitas', 'Te decimos qué hay que hacer antes de empezar', 'Te avisamos en cuanto esté listo'],
        consejo: { titulo: '3 cosas que siempre debes preguntar', puntos: ['Qué se le va a hacer', 'Cuánto va a costar', 'Para cuándo queda listo'] },
        proceso: { titulo: 'Así trabajamos', antes: 'Nos cuentas qué está fallando', despues: 'Te lo entregamos listo y te explicamos qué se hizo' },
        pregunta: '¿Qué te gustaría aprender a revisar tú mismo?',
      };
    case 'educacion':
      return {
        unidad: 'clase', tuUnidad: 'tu lugar', verbo: 'inscribirte', comoPedir: 'Cómo inscribirte', publico: 'alumnos', cliente: 'alumno',
        pasos: ['Escríbenos para conocer horarios', 'Te contamos cómo son las clases', 'Apartas tu lugar y empiezas'],
        consejo: { titulo: 'Antes de inscribirte', puntos: ['Pregunta por los horarios', 'Pide conocer cómo son las clases', 'Pregunta cómo se mide tu avance'] },
        proceso: { titulo: 'Así avanzas', antes: 'Llegas con ganas de aprender', despues: 'Avanzas paso a paso, a tu ritmo' },
        pregunta: '¿Qué te gustaría aprender este año?',
      };
    case 'a_pedido':
      return {
        unidad: 'pedido', tuUnidad: 'tu pedido', verbo: 'pedir', comoPedir: 'Cómo hacer tu pedido', publico: 'clientes', cliente: 'cliente',
        pasos: ['Cuéntanos tu idea y para cuándo la necesitas', 'Te proponemos opciones y afinamos detalles', 'Lo hacemos y te avisamos cuando esté listo'],
        consejo: { titulo: 'Para que quede como lo imaginas', puntos: ['Comparte una idea o foto de referencia', 'Dinos para cuándo lo necesitas', 'Pregunta por opciones de tamaño o material'] },
        proceso: { titulo: 'De tu idea al resultado', antes: 'Nos cuentas tu idea', despues: 'Lo hacemos a tu medida' },
        pregunta: '¿Qué te gustaría que hiciéramos para ti?',
      };
    case 'tienda':
      return {
        unidad: 'compra', tuUnidad: 'tu compra', verbo: 'pedir', comoPedir: 'Cómo comprar', publico: 'clientes', cliente: 'cliente',
        pasos: ['Escríbenos qué estás buscando', 'Te confirmamos disponibilidad', 'Pasas por él o lo acordamos contigo'],
        consejo: { titulo: 'Para encontrar lo que buscas', puntos: ['Pregúntanos por disponibilidad', 'Pide fotos o medidas', 'Escríbenos antes de venir'] },
        proceso: { titulo: 'Así de fácil', antes: 'Nos dices qué buscas', despues: 'Te ayudamos a encontrarlo' },
        pregunta: '¿Qué te gustaría encontrar con nosotros?',
      };
    case 'empresas':
      return esProduccion
        ? {
            unidad: 'pedido', tuUnidad: 'tu pedido', verbo: 'cotizar', comoPedir: 'Cómo cotizar', publico: 'marcas y empresas', cliente: 'marca',
            pasos: ['Mándanos tu diseño o idea y la cantidad', 'Te enviamos tu cotización con tiempos', 'Arrancamos tu pedido'],
            consejo: { titulo: 'Para cotizar más rápido', puntos: ['Ten a la mano la cantidad aproximada', 'Dinos para qué fecha lo necesitas', 'Comparte una referencia de lo que buscas'] },
            proceso: { titulo: 'De tu idea a tu pedido', antes: 'Nos compartes tu idea y cantidades', despues: 'Recibes tu pedido listo para tu marca' },
            pregunta: '¿Qué estás planeando producir este año?',
          }
        : {
            unidad: 'proyecto', tuUnidad: 'tu proyecto', verbo: 'cotizar', comoPedir: 'Cómo empezar', publico: 'empresas', cliente: 'empresa',
            pasos: ['Cuéntanos qué necesita tu empresa', 'Te enviamos una propuesta clara', 'Arrancamos juntos'],
            consejo: { titulo: 'Antes de contratar', puntos: ['Define qué resultado esperas', 'Pregunta cómo será el seguimiento', 'Pide la propuesta por escrito'] },
            proceso: { titulo: 'Así trabajamos', antes: 'Nos cuentas tu reto', despues: 'Te entregamos un plan claro' },
            pregunta: '¿Qué reto te gustaría resolver este año?',
          };
    default:
      return {
        unidad: 'pedido', tuUnidad: 'tu pedido', verbo: 'pedir', comoPedir: 'Cómo pedir', publico: 'clientes', cliente: 'cliente',
        pasos: ['Escríbenos qué necesitas', 'Te damos detalles y opciones', 'Lo dejamos listo para ti'],
        consejo: { titulo: 'Antes de escribirnos', puntos: ['Cuéntanos qué necesitas', 'Dinos para cuándo', 'Pregúntanos todo lo que quieras'] },
        proceso: { titulo: 'Así trabajamos', antes: 'Nos cuentas qué necesitas', despues: 'Lo dejamos listo para ti' },
        pregunta: '¿Qué te gustaría ver por aquí?',
      };
  }
}

export function contactoDe(ctx: ContextoConstruccion): Contacto {
  const wa = enlaceWhatsapp(ctx);
  if (wa) return { tipo: 'whatsapp', llamada: 'Escríbenos por WhatsApp', corta: 'Escríbenos por WhatsApp', url: wa };
  const destino = urlPrincipalNegocio(ctx);
  if (destino && (destino.origen === 'landing' || destino.origen === 'sitio' || destino.origen === 'liga')) {
    return { tipo: 'pagina', llamada: 'Visita nuestra página y escríbenos', corta: 'Visita nuestra página', url: destino.url };
  }
  return { tipo: 'mensaje', llamada: 'Mándanos mensaje', corta: 'Mándanos mensaje', url: null };
}

const PALABRA_CIUDAD = "[A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñü.]*";
const RE_CIUDAD_EN_FRASE = new RegExp(`\\b(?:en|de)\\s+(${PALABRA_CIUDAD}(?:\\s+(?:(?:de|del)\\s+(?:la\\s+|los\\s+|las\\s+)?)?${PALABRA_CIUDAD}){0,3})`);

/**
 * Solo la ciudad, aunque el dueño la haya escrito como frase ("Estamos en Puebla, en la colonia La Paz" → "Puebla";
 * "León, Gto." → "León"). Si no se reconoce, null (mejor no poner ciudad que poner una frase rota en una imagen).
 */
export function ciudadLimpia(cruda: string | null | undefined): string | null {
  const t = (cruda ?? '').trim().replace(/\s+/g, ' ');
  if (!t) return null;
  const palabras = t.split(' ');
  if (palabras.length <= 4 && !/[,.;:]/.test(t) && !/^(estamos|estoy|somos|en|vivo|atiendo|atendemos)\b/i.test(t)) return t;
  const m = RE_CIUDAD_EN_FRASE.exec(t);
  if (m) return m[1].replace(/[.,;:]+$/, '').trim();
  const primera = t.split(/[,;]/)[0].trim().replace(/[.]+$/, '');
  if (primera && primera.split(' ').length <= 3 && /^[A-ZÁÉÍÓÚÑ]/.test(primera) && !/^(estamos|estoy|somos|vivo|atiendo)\b/i.test(primera)) return primera;
  return null;
}

/** Ciudad tomada de una dirección leída ("Blvd. Hidalgo 2210, León, Gto." → "León"). */
export function ciudadDeDireccion(direccion: string | null | undefined): string | null {
  if (!direccion) return null;
  const partes = direccion
    .split(',')
    .map((x) => x.replace(/\b(C\.?\s?P\.?\s*)?\d{5}\b/gi, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  while (partes.length > 0 && /^(m[eé]xico|mexico|mx|méx\.?)$/i.test(partes[partes.length - 1])) partes.pop();
  if (partes.length < 2) return null;
  const ultima = partes[partes.length - 1];
  const esEstado = /^(?:[A-Za-zÁÉÍÓÚÑáéíóúñ]{2,5}\.|[A-Z]\.[A-Z]\.?|CDMX|Méx(?:ico)?\.?|M[eé]xico|Mexico)$/.test(ultima);
  const candidata = esEstado ? partes[partes.length - 2] : ultima;
  if (!candidata || /\d/.test(candidata) || /^(centro|col\.?|colonia)\b/i.test(candidata)) return null;
  return ciudadLimpia(candidata);
}

/* ───────────── Negocio todavía sin nombre ───────────── */

/** "Tu negocio" / "Mi negocio" no son nombres: son lo que queda cuando el dueño todavía no le pone uno. */
export function esNombreDeRelleno(n: string | null | undefined): boolean {
  const t = normalizar(n ?? '');
  return !t || /^(tu|mi|el|nuestro)\s+(negocio|empresa|marca|tienda)$/.test(t) || /^(sin nombre|todavia no( tiene)? nombre|ninguno|no se)$/.test(t);
}

/** Contextos a los que les pusimos un nombre provisional (el dueño todavía no tiene nombre). */
const SIN_NOMBRE = CONTEXTOS_SIN_NOMBRE;

/** El nombre que dio el dueño, o null si todavía no tiene (nunca "Tu negocio"). */
export function nombreReal(ctx: ContextoConstruccion): string | null {
  if (SIN_NOMBRE.has(ctx)) return null;
  for (const n of [ctx.negocio.nombre, ctx.kit.nombre, ctx.lecturas.google?.nombre]) {
    if (n && !esNombreDeRelleno(n)) return n.trim();
  }
  return null;
}

/**
 * Nombre provisional cuando el dueño todavía no tiene nombre: lo que vende, corto ("Tamales ricos",
 * "Arreglo de bicicletas"). Nunca se inventa un nombre de marca.
 */
export function nombreProvisional(ctx: ContextoConstruccion): string {
  const n = ctx.negocio;
  const oferta =
    limpiarOferta(n.perfil.queVende) ?? ofertaDesdeFrase(n.frase ?? '', null, ciudadLimpia(n.ciudad)) ?? limpiarOferta(n.giro) ?? null;
  if (!oferta) return 'Nuestro negocio';
  const t = capitalizar(oferta);
  if (t.length <= 30) return t;
  const corte = t.slice(0, 30);
  const espacio = corte.lastIndexOf(' ');
  return (espacio > 12 ? corte.slice(0, espacio) : corte).replace(/\s+(de|del|la|las|el|los|y|a|en|con|para|por)$/i, '').trim();
}

/** true si este negocio todavía no tiene nombre (se trabaja con uno provisional). */
export function sinNombre(ctx: ContextoConstruccion): boolean {
  return SIN_NOMBRE.has(ctx) || nombreReal(ctx) === null;
}

export const AVISO_SIN_NOMBRE = (provisional: string) =>
  `Todavía no le pones nombre a tu negocio, así que mientras usé «${provisional}». En cuanto me digas cómo se llama, toca "Hazlo de nuevo" y lo cambio en todo.`;

/**
 * Si el negocio no tiene nombre, devuelve una copia del contexto con un nombre provisional (lo que vende)
 * en el negocio y en la marca, para que ninguna imagen ni texto diga "Tu negocio" como si fuera su nombre.
 * Los textos que presentan al negocio revisan `sinNombre(ctx)` para escribir sin nombre.
 */
export function conNombreProvisional(ctx: ContextoConstruccion): ContextoConstruccion {
  if (nombreReal(ctx)) return ctx;
  const provisional = nombreProvisional(ctx);
  const copia: ContextoConstruccion = {
    ...ctx,
    negocio: { ...ctx.negocio, nombre: provisional },
    kit: { ...ctx.kit, nombre: provisional },
  };
  SIN_NOMBRE.add(copia);
  return copia;
}

/**
 * Envuelve una constructora: si el negocio no tiene nombre, trabaja con el provisional y lo dice con un
 * aviso suave al inicio de la vista. Con nombre, la llama tal cual.
 */
export function conNombreSeguro(fn: Constructora, opciones: { aviso?: boolean } = {}): Constructora {
  const conAviso = opciones.aviso ?? true;
  return async (ctx) => {
    if (nombreReal(ctx)) return fn(ctx);
    const copia = conNombreProvisional(ctx);
    const res = await fn(copia);
    if (conAviso) {
      const aviso = AVISO_SIN_NOMBRE(copia.negocio.nombre ?? nombreProvisional(ctx));
      if (!res.vista.some((b) => b.tipo === 'aviso' && b.texto === aviso)) res.vista.unshift({ tipo: 'aviso', tono: 'info', texto: aviso });
    }
    return res;
  };
}

/**
 * Lo que usan los `index.ts` del carril F: primero quita la ficha de Google que no es del dueño (con su
 * lugar, reseñas, dirección, teléfono y horario) y luego resuelve el nombre provisional si no tiene nombre.
 * El orden importa: sin nombre, el de una ficha ajena no debe tomarse como el suyo.
 */
export function conDatosSeguros(fn: Constructora, opciones: { aviso?: boolean } = {}): Constructora {
  return sinNotas(conFichaPropia(conNombreSeguro(fn, opciones)));
}

/**
 * "Nada se descarga como nota" (punto 14 del dueño): las recomendaciones viven dentro de la habitación (bloques y
 * tareas), no en un archivo de texto. Se quitan los .txt de lo descargable; si no queda nada que bajar (imágenes, PDF),
 * no hay botón de descargar.
 */
export function sinNotas(fn: Constructora): Constructora {
  return async (ctx) => {
    const res = await fn(ctx);
    const archivos = res.archivos.filter((a) => !/^text\/plain/i.test(a.mime) && !/\.txt$/i.test(a.nombre));
    return { ...res, archivos, salidas: { descargar: (res.salidas?.descargar ?? true) && archivos.length > 0, conectar: res.salidas?.conectar ?? 'no' } };
  };
}

export function datosBase(ctx: ContextoConstruccion): DatosBase {
  const n = ctx.negocio;
  const p = n.perfil;
  const tieneNombre = !sinNombre(ctx);
  const nombre = tieneNombre ? (nombreReal(ctx) ?? 'Nuestro negocio') : (SIN_NOMBRE.has(ctx) ? n.nombre?.trim() || nombreProvisional(ctx) : nombreProvisional(ctx));
  const ciudad = ciudadLimpia(n.ciudad) ?? ciudadDeDireccion(p.direccion) ?? ciudadDeDireccion(ctx.lecturas.google?.direccion);
  const productos = (p.productos ?? []).map((x) => x.nombre.trim()).filter(Boolean);
  const oferta =
    limpiarOferta(p.queVende) ??
    ofertaDesdeFrase(n.frase ?? '', tieneNombre ? nombre : null, ciudad) ??
    limpiarOferta(n.giro) ??
    (productos.length > 0 ? minusculaInicial(productos.slice(0, 2).join(' y ')) : null) ??
    'lo que hacemos';
  const arquetipo = arquetipoDe(ctx);
  const g = textoDeGiro(ctx);
  const esProduccion = /maquil|manufactur|fabric|produc|imprent|serigraf|bordad|empaque|textil|player|uniform/.test(g);
  const telefono = formatearTelefonoMx(p.telefono ?? n.whatsapp ?? null);
  return {
    nombre,
    tieneNombre,
    ciudad,
    enCiudad: ciudad ? ` en ${ciudad}` : '',
    oferta,
    ofertaTitulo: capitalizar(oferta),
    productos,
    arquetipo,
    vocab: vocabulario(arquetipo, oferta, esProduccion),
    esEmpresas: arquetipo === 'empresas' || n.cliente === 'empresas',
    contacto: contactoDe(ctx),
    eslogan: ctx.kit.eslogan?.trim() || null,
    horario: p.horario?.trim() || null,
    telefono,
    direccion: p.direccion?.trim() || null,
  };
}

/**
 * La oferta en versión corta para títulos, cortada en un punto natural ("Pasteles de boda y de eventos
 * hechos a la medida" → "Pasteles de boda y de eventos"), nunca con "…" a media frase si se puede evitar.
 */
/** ¿Lo que hace ya dice con quién trabaja? ("Maquila de playeras para marcas" ya nombra a las marcas). */
export function yaDiceConQuien(queHace: string, publico: string): boolean {
  const dice = normalizar(queHace).split(/[^a-z0-9]+/);
  return normalizar(publico).split(/[^a-z0-9]+/).some((p) => p.length > 3 && dice.includes(p));
}

export function ofertaBreve(base: DatosBase, max: number): string {
  return cortarNatural(base.ofertaTitulo, max);
}

/**
 * Corta un nombre o una frase en un punto natural ("Pastel de tres leches con fresas naturales…" → "Pastel de tres
 * leches"), sin "…" y sin dejar palabras colgando. Si cabe, la deja igual.
 */
export function cortarNatural(t: string, max: number): string {
  if (t.length <= max) return t;
  const cortes = [',', ' hechos', ' hechas', ' hecho', ' hecha', ' a la medida', ' sobre pedido', ' para ', ' con ', ' que ', ' y '];
  for (const c of cortes) {
    const i = t.indexOf(c);
    if (i < 12 || i > max) continue;
    // H-40: "Pasteles de tres leches y para fiestas" cortado en " para " dejaba "…leches y".
    const pieza = sinPalabraColgante(t.slice(0, i));
    if (pieza.length >= 12) return pieza;
  }
  const corte = t.slice(0, max);
  const espacio = corte.lastIndexOf(' ');
  return sinPalabraColgante(espacio > 12 ? corte.slice(0, espacio) : corte);
}

/**
 * Invitación corta según el tipo de negocio, sin ningún dato: "Haz tu pedido por WhatsApp", "Agenda tu cita
 * por mensaje", "Cotiza tu proyecto". Va donde el nombre provisional ya dice qué vende y no hay que repetirlo.
 */
export function invitacionCorta(base: DatosBase): string {
  const v = base.vocab;
  const inicio =
    v.verbo === 'agendar'
      ? `Agenda ${v.tuUnidad}`
      : v.verbo === 'cotizar'
        ? `Cotiza ${v.tuUnidad}`
        : v.verbo.startsWith('inscrib')
          ? `Aparta ${v.tuUnidad}`
          : `Haz ${v.tuUnidad}`;
  const canal = base.contacto.tipo === 'whatsapp' ? ' por WhatsApp' : base.contacto.tipo === 'mensaje' ? ' por mensaje' : '';
  return `${inicio}${canal}`;
}


/** Título con mayúsculas solo al inicio, limpiando signos sobrantes. */
export function tituloLimpio(t: string): string {
  return capitalizar(t.trim().replace(/\s+/g, ' ').replace(/[.]+$/, ''));
}

/** Para hashtags: quita palabras vacías y une en CamelCase (máx. 3 palabras útiles). */
export function hashtagDe(frase: string, maxPalabras = 3): string | null {
  const palabras = normalizar(frase)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !MINUSCULAS_SIEMPRE.has(w) && !['tu', 'tus', 'su', 'sus', 'mi', 'mis', 'un', 'una', 'se', 'que', 'lo'].includes(w));
  if (palabras.length === 0) return null;
  const cuerpo = palabras
    .slice(0, maxPalabras)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');
  return cuerpo.length >= 3 ? `#${cuerpo.slice(0, 30)}` : null;
}

/**
 * Hashtag de lo que vende como lo busca la gente: el primer pedazo con sentido y con su "de" ("pasteles de boda y de
 * eventos hechos a la medida" → #PastelesDeBoda; "pasteles de tres leches" → #PastelesDeTresLeches). Tres palabras
 * pegadas sin "de" (#PastelesBodaEventos) nadie las busca.
 */
export function hashtagNatural(frase: string): string | null {
  const pieza =
    normalizar(frase)
      .replace(/[^a-z0-9\s,]/g, ' ')
      .split(/\s*(?:,|\by\b|\be\b|\bo\b|\bu\b|\bpara\b|\bcon\b|\bhech[oa]s?\b|\ba la\b|\bsobre\b|\ben\b|\bque\b|\bpor\b)\s*/)[0] ?? '';
  const palabras = pieza
    .split(/\s+/)
    .filter(Boolean)
    .filter((w, i) => !(i === 0 && /^(el|la|los|las|un|una|unos|unas|mi|mis|tu|tus|su|sus|nuestro|nuestra)$/.test(w)));
  if (palabras.length === 0) return null;
  const camel = (ws: string[]) => ws.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('');
  let elegidas = palabras;
  if (palabras.length > 4 || camel(palabras).length > 22) {
    elegidas = palabras.length >= 3 && (palabras[1] === 'de' || palabras[1] === 'del') ? palabras.slice(0, 3) : palabras.slice(0, 2);
  }
  const cuerpo = camel(elegidas);
  return cuerpo.length >= 3 ? `#${cuerpo.slice(0, 30)}` : null;
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** "2026-08-19" → "19 de agosto"; si no es fecha, la devuelve igual. */
export function fechaHumana(iso: string | null | undefined, conAnio = false): string | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!m) return iso;
  const mes = MESES[Number(m[2]) - 1];
  if (!mes) return iso;
  return `${Number(m[3])} de ${mes}${conAnio ? ` de ${m[1]}` : ''}`;
}

/** Cámaras de esta solución que quedaron en gris (no se pudo leer). */
export function camarasEnGris(ctx: ContextoConstruccion): string[] {
  return ctx.camaras.filter((c) => c.semaforo === 'gris').map((c) => c.titulo);
}

/* ───────────── Teléfonos y categoría (para Google y correcciones) ───────────── */

export interface TelefonoLeido {
  /** Dónde se leyó: "tu ficha de Google", "tu Facebook"… */
  fuente: string;
  /** Últimos 10 dígitos, para comparar. */
  diez: string;
  /** Como se muestra: "477 555 0199". */
  mostrar: string;
}

const RE_TELEFONO = /(?:\+?52[\s.-]*)?(?:\(?\d{2,3}\)?[\s.-]*)\d{3,4}[\s.-]*\d{4}/g;

function telefonosEnTexto(texto: string | null | undefined): string[] {
  if (!texto) return [];
  return (texto.match(RE_TELEFONO) ?? []).map((t) => t.replace(/\D/g, '')).filter((d) => d.length >= 10).map((d) => d.slice(-10));
}

/** Todos los teléfonos que se leyeron en internet (sin repetir por fuente). */
export function telefonosLeidos(ctx: ContextoConstruccion): TelefonoLeido[] {
  const salida: TelefonoLeido[] = [];
  const agregar = (fuente: string, diez: string) => {
    if (!/^\d{10}$/.test(diez)) return;
    if (salida.some((t) => t.fuente === fuente && t.diez === diez)) return;
    salida.push({ fuente, diez, mostrar: formatearTelefonoMx(diez) ?? diez });
  };
  const g = ctx.lecturas.google;
  for (const d of telefonosEnTexto(g?.telefono)) agregar('tu ficha de Google', d);
  const nombres: Record<string, string> = { instagram: 'tu Instagram', facebook: 'tu Facebook', tiktok: 'tu TikTok', youtube: 'tu YouTube', linkedin: 'tu LinkedIn' };
  for (const red of Object.keys(nombres)) {
    const p = ctx.lecturas[red] as { descripcion?: string | null } | undefined;
    for (const d of telefonosEnTexto(p?.descripcion)) agregar(nombres[red], d);
  }
  for (const t of ctx.lecturas.sitio?.telefonos ?? []) for (const d of telefonosEnTexto(t)) agregar('tu página', d);
  return salida;
}

/** El teléfono que dio el dueño (o su WhatsApp), en 10 dígitos. */
export function telefonoDelDueno(ctx: ContextoConstruccion): { diez: string; mostrar: string } | null {
  for (const crudo of [ctx.negocio.perfil.telefono, ctx.negocio.whatsapp]) {
    const d = (crudo ?? '').replace(/\D/g, '');
    if (d.length >= 10) return { diez: d.slice(-10), mostrar: formatearTelefonoMx(d) ?? d };
  }
  return null;
}

const CATEGORIAS_GOOGLE: [RegExp, string][] = [
  [/bicicl|\bbici/, 'Taller de bicicletas'],
  [/maquil|textil|player|confecci|uniform/, 'Fabricante de ropa'],
  [/serigraf/, 'Servicio de serigrafía'],
  [/bordad/, 'Servicio de bordado'],
  [/imprent|impresi/, 'Imprenta'],
  [/pastel|reposter/, 'Pastelería'],
  [/tamal/, 'Tienda de tamales'],
  [/helad|paleter/, 'Heladería'],
  [/pizz/, 'Pizzería'],
  [/hamburg/, 'Restaurante de hamburguesas'],
  [/marisc/, 'Marisquería'],
  [/birria|pozole|antojit|gordita|quesadill|fonda|elote/, 'Restaurante de comida mexicana'],
  [/panad/, 'Panadería'],
  [/taco|taquer/, 'Taquería'],
  [/cafeter|\bcafe\b/, 'Cafetería'],
  [/restaur|comida|cocina/, 'Restaurante'],
  [/barber/, 'Barbería'],
  [/\bunas\b|manicur/, 'Salón de manicura y pedicura'],
  [/estetic|salon de belleza|peluq/, 'Salón de belleza'],
  [/dental|dentist/, 'Dentista'],
  [/veterin/, 'Veterinario'],
  [/nutri/, 'Nutriólogo'],
  [/psicol/, 'Psicólogo'],
  [/fisio/, 'Fisioterapeuta'],
  [/mecanic|automotr|hojalat/, 'Taller mecánico'],
  [/plomer/, 'Plomero'],
  [/electric/, 'Electricista'],
  [/cerrajer/, 'Cerrajero'],
  [/celular/, 'Tienda de reparación de teléfonos celulares'],
  [/computador|laptop/, 'Servicio de reparación de computadoras'],
  [/florer|flores/, 'Florería'],
  [/fotograf/, 'Fotógrafo'],
  [/contab|contador/, 'Contador'],
  [/abogad/, 'Abogado'],
  [/gimnas/, 'Gimnasio'],
  [/yoga/, 'Estudio de yoga'],
  [/idioma|ingles/, 'Escuela de idiomas'],
  [/zapat|calzad/, 'Zapatería'],
  [/ropa|boutique/, 'Tienda de ropa'],
  [/ferreter/, 'Ferretería'],
  [/papeler/, 'Papelería'],
];

/** Categoría de Google sugerida: la que ya tiene su ficha, o la más parecida a su giro. */
export function categoriaGoogleSugerida(ctx: ContextoConstruccion, base: DatosBase): { categoria: string; deSuFicha: boolean } {
  const actual = ctx.lecturas.google?.categoria?.trim();
  if (actual) return { categoria: actual, deSuFicha: true };
  const g = textoDeGiro(ctx);
  for (const [re, cat] of CATEGORIAS_GOOGLE) if (re.test(g)) return { categoria: cat, deSuFicha: false };
  const giro = ctx.negocio.giro?.trim();
  if (giro && giro.length <= 40) return { categoria: capitalizar(giro), deSuFicha: false };
  // Sin nombre, lo que vende ya es el nombre provisional: la categoría sale del tipo de negocio.
  const porTipo: Partial<Record<Arquetipo, string>> = {
    comida: 'Tienda de alimentos', belleza: 'Salón de belleza', salud: 'Consultorio', servicio: 'Servicio de reparación',
    educacion: 'Escuela', tienda: 'Tienda',
  };
  if (!base.tieneNombre && porTipo[base.arquetipo]) return { categoria: porTipo[base.arquetipo] as string, deSuFicha: false };
  return { categoria: ofertaBreve(base, 40), deSuFicha: false };
}

/** Cómo nombrar lo que el cliente recibió, según el tipo de negocio ("tu pedido", "el servicio"…). */
export function loQueRecibio(base: DatosBase): string {
  const mapa: Record<Arquetipo, string> = {
    comida: 'tu pedido', a_pedido: 'tu pedido', servicio: 'el servicio', belleza: 'tu visita', salud: 'tu consulta',
    educacion: 'las clases', tienda: 'tu compra', empresas: 'el trabajo', general: 'la experiencia',
  };
  return mapa[base.arquetipo] ?? 'la experiencia';
}

/** Título de la tarjeta para pedir reseñas, según el tipo de negocio. */
export function preguntaResena(base: DatosBase): string {
  const mapa: Record<Arquetipo, string> = {
    comida: '¿Te gustó tu pedido?', a_pedido: '¿Te gustó tu pedido?', servicio: '¿Te gustó el servicio?', belleza: '¿Te gustó tu visita?',
    salud: '¿Cómo te atendimos?', educacion: '¿Te gustan nuestras clases?', tienda: '¿Te gustó tu compra?',
    empresas: '¿Te gustó trabajar con nosotros?', general: '¿Te gustó cómo te atendimos?',
  };
  return mapa[base.arquetipo] ?? '¿Te gustó cómo te atendimos?';
}
