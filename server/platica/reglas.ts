/**
 * Reglas fijas de la plática de la Gerenta (sin IA). Carril B.
 *  · Qué falta preguntar, en orden (docs/plan.md §4).
 *  · Cómo se lee cada botón.
 *  · A quién llamar y por qué (docs/plan.md §5).
 * Las usa la IA simulada tal cual, y la IA real como guía en cada turno.
 */
import type { Activo, BotonRapido, ClaveRama, PeticionDueno, TipoActivo } from '../../shared/contrato';
import type { DecisionHormiga, FilaNegocio, PerfilNegocio } from '../tipos';
import {
  ciudadDeFrase,
  ciudadDeTexto,
  diceQueNoTieneWhatsapp,
  direccionDeTexto,
  enlacesEnTexto,
  esNumeroDeWhatsapp,
  giroDeFrase,
  limpiarGiro,
  nombreDeRespuesta,
  plano,
  redesDeTexto,
  siNo,
  sinEmojis,
  sinRisasNiMuletillas,
  telefonoDeTexto,
  textoSospechoso,
} from './datos';

export { ciudadDeFrase };

/* ───────────── Datos que se pueden preguntar ───────────── */

export type ClavePendiente =
  | 'enlaces'
  | 'nombre'
  | 'giro'
  | 'donde_atiende'
  | 'ciudad'
  | 'cliente'
  | 'redes'
  | 'pagina'
  | 'enlace_pagina'
  | 'marca_registrada'
  | 'whatsapp'
  | 'contrasenas'
  | 'logo';

export const CLAVES_PENDIENTES: readonly ClavePendiente[] = [
  'enlaces',
  'nombre',
  'giro',
  'donde_atiende',
  'ciudad',
  'cliente',
  'redes',
  'pagina',
  'enlace_pagina',
  'marca_registrada',
  'whatsapp',
  'contrasenas',
  'logo',
];

export interface Pendiente {
  clave: ClavePendiente;
  /** Pregunta lista para mandarse (una sola pregunta). */
  texto: string;
  botones: BotonRapido[];
  pide?: PeticionDueno | null;
  /** Si el dueño no contesta con un botón, ¿se espera texto libre? */
  textoLibre?: boolean;
}

const b = (clave: ClavePendiente, valor: string, texto: string): BotonRapido => ({ valor: `${clave}:${valor}`, texto });
/** "Después" siempre vale (H-08): toda pregunta con botones lo trae, aparte de "No sé". */
const despues = (clave: ClavePendiente): BotonRapido => b(clave, 'despues', 'Después');

/**
 * Preguntas que se contestan escribiendo o subiendo algo. La pantalla ya pone "Escribirlo"/"Subir…" y
 * "Dejar para después" (que manda "Lo dejo para después."), así que estas no llevan botón "Después".
 */
const PIDE = {
  nombre: { tipo: 'dato', texto: 'El nombre de tu negocio' },
  giro: { tipo: 'dato', texto: 'Qué vendes o a qué te dedicas' },
  ciudad: { tipo: 'dato', texto: 'Tu ciudad' },
  enlace_pagina: { tipo: 'dato', texto: 'El enlace de tu página' },
  whatsapp: { tipo: 'dato', texto: 'Tu número de WhatsApp' },
  logo: { tipo: 'archivo', texto: 'Tu logo' },
} satisfies Partial<Record<ClavePendiente, PeticionDueno>>;

/** A qué pregunta corresponde una petición (para leer la respuesta escrita del dueño). */
export function claveDePeticion(pide: PeticionDueno | null | undefined): ClavePendiente | null {
  if (!pide) return null;
  for (const [clave, p] of Object.entries(PIDE)) if (p.texto === pide.texto) return clave as ClavePendiente;
  return null;
}

const REDES: TipoActivo[] = ['instagram', 'facebook', 'tiktok', 'youtube', 'linkedin', 'x', 'pinterest'];

/** Qué tipo de activo es una dirección. */
export function tipoDeUrl(url: string): TipoActivo {
  let host = '';
  try {
    host = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.toLowerCase().replace(/^(www|m|mobile|web)\./, '');
  } catch {
    return 'otro';
  }
  if (/(^|\.)instagram\.com$/.test(host)) return 'instagram';
  if (/(^|\.)(facebook\.com|fb\.com|fb\.me)$/.test(host)) return 'facebook';
  if (/(^|\.)tiktok\.com$/.test(host)) return 'tiktok';
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) return 'youtube';
  if (/(^|\.)linkedin\.com$/.test(host)) return 'linkedin';
  if (/(^|\.)(x\.com|twitter\.com)$/.test(host)) return 'x';
  if (/(^|\.)pinterest\./.test(host)) return 'pinterest';
  if (/(^|\.)(wa\.me|whatsapp\.com)$/.test(host)) return 'whatsapp';
  if (/^(maps\.google\.|maps\.app\.goo\.gl|goo\.gl)/.test(host) || (/(^|\.)google\./.test(host) && /\/maps/.test(url))) return 'google_maps';
  if (/(^|\.)(mercadolibre|amazon|etsy|tiendanube|shopify)\./.test(host)) return 'marketplace';
  return 'sitio';
}

/** Lo que el negocio ya tiene confirmado como suyo. */
export function confirmados(activos: Activo[]): Activo[] {
  return activos.filter((a) => a.confirmado === 'si');
}

function tiene(activos: Activo[], ...tipos: TipoActivo[]): boolean {
  return confirmados(activos).some((a) => tipos.includes(a.tipo));
}

function omitido(perfil: PerfilNegocio, clave: ClavePendiente): boolean {
  return !!perfil.notas?.[`omitido_${clave}`];
}

/**
 * Lo que falta preguntar, en orden. Solo lo que no se averiguó y que alguna cámara necesita.
 * Lo que el dueño dejó para después o no sabe ya no se vuelve a preguntar.
 */
export function pendientes(
  negocio: FilaNegocio,
  activos: Activo[],
  perfil: PerfilNegocio = negocio.perfil ?? {},
  o: { presentacion?: boolean } = {},
): Pendiente[] {
  const lista: Pendiente[] = [];
  const pendientesDeConfirmar = activos.some((a) => a.confirmado === 'pendiente');
  const algoConfirmado = confirmados(activos).length > 0;
  const quiere = (clave: ClavePendiente) => !omitido(perfil, clave);

  if (!algoConfirmado && !pendientesDeConfirmar && !perfil.redesQueUsa && perfil.notas?.pagina === undefined && quiere('enlaces')) {
    lista.push({
      clave: 'enlaces',
      texto: '¿Tienes algo en internet que me puedas pasar? Redes, página, Google Maps, lo que sea.',
      botones: [b('enlaces', 'nada', 'No tengo nada todavía'), b('enlaces', 'solo_whatsapp', 'Solo uso WhatsApp'), despues('enlaces')],
      textoLibre: true,
    });
  }

  // Nombre y giro van en el logo, la página y todos los textos: si la frase no los trae, se preguntan.
  if (!negocio.nombre && quiere('nombre')) {
    lista.push({
      clave: 'nombre',
      texto: '¿Cómo se llama tu negocio?',
      botones: [b('nombre', 'sin_nombre', 'Todavía no tiene nombre')],
      pide: PIDE.nombre,
      textoLibre: true,
    });
  }
  if (!negocio.giro && quiere('giro')) {
    lista.push({
      clave: 'giro',
      texto: 'Cuéntame en corto: ¿qué vendes o a qué te dedicas?',
      botones: [],
      pide: PIDE.giro,
      textoLibre: true,
    });
  }

  const conMapa = tiene(activos, 'google_maps');
  if (perfil.atiendeEnZona === undefined && !conMapa && quiere('donde_atiende')) {
    lista.push({
      clave: 'donde_atiende',
      texto: '¿Dónde atiendes a tus clientes?',
      botones: [
        b('donde_atiende', 'local', 'En mi local'),
        b('donde_atiende', 'domicilio', 'A domicilio'),
        b('donde_atiende', 'en_linea', 'Solo en línea'),
        despues('donde_atiende'),
      ],
      textoLibre: true,
    });
  }

  const enZona = perfil.atiendeEnZona === true || conMapa;
  if (enZona && !negocio.ciudad && quiere('ciudad')) {
    lista.push({
      clave: 'ciudad',
      texto: '¿En qué ciudad está tu negocio?',
      botones: [],
      pide: PIDE.ciudad,
      textoLibre: true,
    });
  }

  if (!negocio.cliente && quiere('cliente')) {
    lista.push({
      clave: 'cliente',
      texto: '¿A quién le vendes más?',
      botones: [b('cliente', 'personas', 'A personas'), b('cliente', 'empresas', 'A empresas'), b('cliente', 'ambos', 'A los dos'), despues('cliente')],
      textoLibre: true,
    });
  }

  // Si dejó para después lo de sus enlaces, no se le vuelve a pedir lo mismo con otras palabras.
  // (En la presentación de Redes sí se le pregunta, aunque a la Gerenta le haya dicho "después" de sus enlaces.)
  const redesAparte = o.presentacion || (quiere('enlaces') && !lista.some((p) => p.clave === 'enlaces'));
  if (!tiene(activos, ...REDES) && perfil.redesQueUsa === undefined && !pendientesDeConfirmar && quiere('redes') && redesAparte) {
    lista.push({
      clave: 'redes',
      texto: '¿Usas alguna red social para tu negocio? Si sí, pégame el enlace.',
      botones: [b('redes', 'no', 'No uso redes todavía'), b('redes', 'solo_whatsapp', 'Solo WhatsApp'), despues('redes')],
      textoLibre: true,
    });
  }

  if (!tiene(activos, 'sitio') && quiere('pagina')) {
    if (perfil.notas?.pagina === undefined) {
      lista.push({
        clave: 'pagina',
        texto: '¿Tienes página web?',
        botones: [b('pagina', 'si', 'Sí tengo'), b('pagina', 'no', 'No tengo todavía'), b('pagina', 'no_se', 'No sé'), despues('pagina')],
        textoLibre: true,
      });
    } else if (perfil.notas.pagina === 'si' && quiere('enlace_pagina')) {
      lista.push({
        clave: 'enlace_pagina',
        texto: '¡Qué bien! ¿Me pasas el enlace de tu página?',
        botones: [],
        pide: PIDE.enlace_pagina,
        textoLibre: true,
      });
    }
  }

  if (perfil.marcaRegistrada === undefined && quiere('marca_registrada')) {
    lista.push({
      clave: 'marca_registrada',
      texto: '¿Tu marca está registrada?',
      botones: [b('marca_registrada', 'si', 'Sí'), b('marca_registrada', 'no', 'No'), b('marca_registrada', 'no_se', 'No sé'), despues('marca_registrada')],
      textoLibre: true,
    });
  }

  if (!negocio.whatsapp && quiere('whatsapp')) {
    lista.push({
      clave: 'whatsapp',
      texto: '¿A qué número de WhatsApp te escriben tus clientes? Si prefieres, lo vemos después.',
      botones: [],
      pide: PIDE.whatsapp,
      textoLibre: true,
    });
  }

  if (algoConfirmado && tiene(activos, ...REDES, 'sitio', 'google_maps') && perfil.quienTieneContrasenas === undefined && quiere('contrasenas')) {
    lista.push({
      clave: 'contrasenas',
      texto: '¿Quién tiene las contraseñas de tus cuentas?',
      botones: [b('contrasenas', 'yo', 'Yo'), b('contrasenas', 'otra', 'Otra persona'), b('contrasenas', 'no_se', 'No sé'), despues('contrasenas')],
      textoLibre: true,
    });
  }

  // El logo lo lee Marca de los perfiles confirmados; solo se pide si no hay de dónde sacarlo.
  if (!algoConfirmado && !perfil.logoActualId && perfil.notas?.logo === undefined && quiere('logo')) {
    lista.push({
      clave: 'logo',
      texto: '¿Tienes logo? Si sí, súbelo aquí.',
      botones: [b('logo', 'no', 'No tengo todavía')],
      pide: PIDE.logo,
    });
  }

  return lista;
}

/**
 * Lo único que pregunta la Gerenta al abrir (vuelta del dueño): lo general que hace falta para llamar al equipo, y
 * a lo más 2 de estas. Logo, registro de marca, redes, página y WhatsApp los pregunta cada hormiguita al presentarse
 * (`presentacionDe`); las contraseñas ya no se preguntan.
 */
export const GENERALES: readonly ClavePendiente[] = ['enlaces', 'nombre', 'giro', 'donde_atiende', 'ciudad', 'cliente'];

export function pendientesGerenta(negocio: FilaNegocio, activos: Activo[], perfil: PerfilNegocio = negocio.perfil ?? {}): Pendiente[] {
  return pendientes(negocio, activos, perfil).filter((p) => GENERALES.includes(p.clave));
}

/* ───────────── Cómo se lee cada respuesta ───────────── */

export interface ParcheDatos {
  negocio?: Partial<Pick<FilaNegocio, 'nombre' | 'giro' | 'tipo' | 'cliente' | 'ciudad' | 'whatsapp'>>;
  perfil?: Partial<PerfilNegocio>;
  /** Enlaces que pegó el dueño (se registran como suyos). */
  enlaces?: string[];
}

/** "222 123 4567" → "522221234567". null si no hay un número válido (nunca se completa ni se corrige). */
export function normalizarWhatsapp(texto: string): string | null {
  return telefonoDeTexto(texto)?.whatsapp ?? null;
}

/** Primer enlace de un texto. */
export function enlaceEn(texto: string): string | null {
  return enlacesEnTexto(texto)[0] ?? null;
}

const OMITIR = /^(despues|después|no_se|no sé|luego|omitir|saltar)$/i;
/** Respuestas escritas que significan "después" (la pantalla manda "Lo dejo para después."). */
const OMITIR_TEXTO =
  /^(?:(?:no s[eé]|pues|bueno|ok|mejor|mmm+)[,.]?\s*)?(?:lo dejo para despu[eé]s|lo dejamos para despu[eé]s|lo vemos despu[eé]s|eso lo vemos despu[eé]s|despu[eé]s lo vemos|(?:despu[eé]s|luego|al rato|m[aá]s tarde|ma[nñ]ana) te (?:(?:lo|la|los|las) )?(?:digo|paso|mando|env[ií]o|subo)|(?:te |se )?(?:(?:lo|la|los|las) )?(?:paso|mando|env[ií]o|subo|agrego|decido|digo|busco|consigo|checo|veo|vemos)(?: (?:lo|la|los|las))? (?:despu[eé]s|luego|al rato|m[aá]s tarde|ma[nñ]ana)|despu[eé]s|luego|m[aá]s tarde|ahorita no|al rato|omitir|saltar|siguiente|paso|s[aá]ltatela|s[aá]ltala|s[aá]ltalo)[.!]*$/i;
/** ¿El dueño lo dejó para después? (por el botón que tocó o por lo que escribió) */
export function esParaDespues(valorBoton: string | null, texto: string): boolean {
  if (valorBoton && /(^|:)despues$/i.test(valorBoton)) return true;
  return OMITIR_TEXTO.test(texto.trim());
}
/** "No sé qué es eso", "No entiendo", "¿Qué es eso?": no sabe de qué se le habla (se le explica, no se le regaña). */
const NO_SABE_QUE_ES =
  /^[\s¿¡]*(?:(?:pues|es que|perd[oó]n|oye|mmm+|este)[\s,]+)?(?:no (?:le |te )?(?:entiendo|entend[ií]|comprendo)|no me queda claro|no s[eé] qu[eé] (?:es|significa|me (?:preguntas|dices))|qu[eé] es eso|qu[eé] significa|qu[eé] es (?:el |la |eso de )?(?:registr|impi|marca))/i;
/** "¿Mande?", "¿Cómo?", "¿Qué?", "¿Eh?" solos: no oyó o no entendió la pregunta. */
const NO_OYO = /^[\s¿¡]*(?:mande|c[oó]mo|qu[eé]|eh|perd[oó]n|c[oó]mo dices|c[oó]mo de que|a qu[eé] te refieres)[\s?!.]*$/i;
/** Palabras que no dicen nada por sí solas: saludos, "sí", "ok", "claro", "bueno", "gracias", risas. */
const RELLENO = new Set(
  'si sip simon no nop nel ok okay oki okey va sale aja claro bueno buena buenas buenos buen tardes dias dia noches hola gracias muchas mil listo perfecto de acuerdo entendido ya orale mande que tal como estas esta saludos oye ey hey eh mmm este pues igualmente'.split(' '),
);
/**
 * ¿Contestó solo con relleno ("Sí", "Claro", "Buenas tardes", "Ok gracias", "jaja", 👍)? En una pregunta abierta eso no
 * es su nombre, su giro ni su ciudad: no se guarda.
 */
export function esRelleno(texto: string): boolean {
  const palabras = plano(texto).split(' ').filter(Boolean);
  return palabras.every((w) => RELLENO.has(w) || /^(?:ja|je|ji|jo)+$/.test(w) || /^m+$/.test(w));
}
/** Preguntas abiertas: su respuesta se guarda tal cual, así que el relleno no cuenta como respuesta. */
const ABIERTAS: ClavePendiente[] = ['nombre', 'giro', 'ciudad', 'donde_atiende'];

/** ¿Dijo que no entiende, preguntó qué es o no oyó la pregunta? ("No entiendo", "¿Qué es eso?", "¿Mande?") */
/** "No sé cómo se pasa el enlace", "¿Cómo lo copio?": quiere contestar, pero no sabe cómo. */
const NO_SABE_COMO =
  /\bno\s+s[eé]\s+c[oó]mo\b|[¿\s]c[oó]mo\s+(?:se\s+)?(?:pasa|paso|lo\s+paso|copio|lo\s+copio|se\s+copia|saco|lo\s+saco|mando|lo\s+mando|le\s+hago|hago\s+eso)\b|^c[oó]mo\s+(?:se\s+)?(?:pasa|paso|lo\s+paso|copio|lo\s+copio|saco|lo\s+saco|mando|lo\s+mando|le\s+hago)\b/i;

export function noSabeComo(texto: string): boolean {
  return NO_SABE_COMO.test(texto.trim());
}

export function noEntiende(texto: string): boolean {
  const t = texto.trim();
  return NO_SABE_QUE_ES.test(t) || NO_OYO.test(t) || NO_SABE_COMO.test(t);
}
/** Preguntas donde "No sé" es una respuesta que se guarda (no es omitir). */
const CON_NO_SE: ClavePendiente[] = ['pagina', 'marca_registrada', 'contrasenas'];
/** "No sé" escrito, sin más. */
export const SOLO_NO_SE = /^(?:no s[eé]|no lo s[eé]|ni idea|no estoy segur[oa]|qui[eé]n sabe|no tengo idea|no me acuerdo)[.!,]*$/i;

/**
 * Lee la respuesta a una pregunta. `valorBoton` es lo que va después de "clave:" en el botón, o null si el
 * dueño escribió. Lo escrito se limpia (server/platica/datos.ts): "Estamos en Puebla, en la colonia La Paz"
 * guarda ciudad "Puebla" y dirección "Colonia La Paz, Puebla". Devuelve null si no se entendió con seguridad
 * (entonces no se guarda nada: se le vuelve a preguntar una vez, o lo interpreta la IA).
 */
export function interpretar(clave: ClavePendiente, valorBoton: string | null, texto: string): ParcheDatos | null {
  const omitirlo: ParcheDatos = { perfil: { notas: { [`omitido_${clave}`]: 'despues' } } };
  const libre = texto.trim();
  if (valorBoton) {
    if (OMITIR.test(valorBoton) && !(CON_NO_SE.includes(clave) && /^no[_ ]s[eé]$/i.test(valorBoton))) return omitirlo;
    return porBoton(clave, valorBoton);
  }
  if (!libre) return null;
  // "No entiendo", "¿Qué es eso?", "¿Mande?": no contestó. Nada se guarda (ni como giro, ni como "no tengo"); se le
  // explica o se le pregunta de otra forma.
  if (noEntiende(libre)) return null;
  if (ABIERTAS.includes(clave) && esRelleno(libre)) return null;
  if (OMITIR_TEXTO.test(libre)) return omitirlo;
  if (SOLO_NO_SE.test(libre)) return CON_NO_SE.includes(clave) ? porBoton(clave, 'no_se') : omitirlo;
  return porTexto(clave, libre);
}

function porBoton(clave: ClavePendiente, valor: string): ParcheDatos | null {
  switch (clave) {
    case 'enlaces':
      if (valor === 'nada') return { perfil: { redesQueUsa: [], notas: { pagina: 'no' } } };
      if (valor === 'solo_whatsapp') return { perfil: { redesQueUsa: ['whatsapp'], notas: { pagina: 'no' } } };
      return null;
    case 'nombre':
      return valor === 'sin_nombre' ? { perfil: { notas: { omitido_nombre: 'sin_nombre' } } } : null;
    case 'donde_atiende':
      if (valor === 'local' || valor === 'domicilio') return { negocio: { tipo: 'fisico' }, perfil: { atiendeEnZona: true } };
      if (valor === 'en_linea') return { negocio: { tipo: 'en_linea' }, perfil: { atiendeEnZona: false } };
      if (valor === 'mixto') return { negocio: { tipo: 'mixto' }, perfil: { atiendeEnZona: true } };
      return null;
    case 'cliente':
      return valor === 'personas' || valor === 'empresas' || valor === 'ambos' ? { negocio: { cliente: valor } } : null;
    case 'redes':
      if (valor === 'no') return { perfil: { redesQueUsa: [] } };
      if (valor === 'solo_whatsapp') return { perfil: { redesQueUsa: ['whatsapp'] } };
      return null;
    case 'pagina':
      return valor === 'si' || valor === 'no' || valor === 'no_se' ? { perfil: { notas: { pagina: valor } } } : null;
    case 'marca_registrada':
      return valor === 'si' || valor === 'no' || valor === 'no_se' ? { perfil: { marcaRegistrada: valor } } : null;
    case 'contrasenas':
      if (valor === 'yo') return { perfil: { quienTieneContrasenas: 'El dueño' } };
      if (valor === 'otra') return { perfil: { quienTieneContrasenas: 'Otra persona' } };
      if (valor === 'no_se') return { perfil: { quienTieneContrasenas: 'No sabe' } };
      return null;
    case 'logo':
      return valor === 'no' ? { perfil: { notas: { logo: 'no' } } } : null;
    default:
      return null;
  }
}

/** Empieza diciendo que no ("No, no uso…", "Nel"), sin un "pero" que lo voltee. */
function diceQueNo(p: string): boolean {
  return /^(?:no|nop|nel|ninguna|ninguno|nada|todavia no|aun no)\b/.test(p) && !/\bpero\b/.test(p);
}

/** Lee lo que el dueño escribió (sin botón). */
function porTexto(clave: ClavePendiente, libre: string): ParcheDatos | null {
  const p = plano(libre);
  const sn = siNo(libre);
  const enlaces = enlacesEnTexto(libre);
  switch (clave) {
    case 'enlaces':
    case 'redes': {
      const sinPagina = clave === 'enlaces' && /\bno tengo (?:pagina|sitio|web)\b/.test(p) ? { pagina: 'no' } : undefined;
      if (enlaces.length) return { enlaces, ...(sinPagina ? { perfil: { notas: sinPagina } } : {}) };
      // "No sé cómo se pasa el enlace": sí tiene algo; no se guarda que no (se le explica cómo).
      if (NO_SABE_COMO.test(libre)) return null;
      if (/\b(?:solo|nada mas|nomas|puro|todo por|todo es por|unicamente|solamente)\b.*\bwhats/.test(p)) return { perfil: { redesQueUsa: ['whatsapp'], ...(clave === 'enlaces' ? { notas: { pagina: 'no' } } : {}) } };
      const redes = redesDeTexto(libre);
      if (redes.length && !diceQueNo(p)) return { perfil: { redesQueUsa: redes, ...(sinPagina ? { notas: sinPagina } : {}) } };
      if (diceQueNo(p) || /\b(?:no tengo|no uso|no manejo)\b/.test(p)) return { perfil: { redesQueUsa: [], ...(clave === 'enlaces' ? { notas: { pagina: 'no' } } : {}) } };
      return null;
    }
    case 'nombre': {
      const nombre = nombreDeRespuesta(libre);
      if (nombre) return { negocio: { nombre } };
      if (/\b(?:no tiene|todavia no|aun no|sin nombre|no le he puesto|no le hemos puesto|ninguno)\b/.test(p)) return { perfil: { notas: { omitido_nombre: 'sin_nombre' } } };
      return null;
    }
    case 'giro': {
      const deFrase = giroDeFrase(libre);
      const corto = !deFrase && libre.split(/\s+/).length <= 8 ? limpiarGiro(libre) : null;
      const giro = deFrase?.giro ?? corto;
      if (!giro) return null;
      const queVende = deFrase ? deFrase.queVende : corto;
      return { negocio: { giro }, ...(queVende ? { perfil: { queVende } } : {}) };
    }
    case 'donde_atiende': {
      const linea = /\b(?:en linea|internet|online|virtual|por redes|por whats(?:app)?|por mensaje|por (?:zoom|meet|teams|videollamada|instagram|insta|facebook|face|tiktok)|envios|paqueteria|mercado libre|amazon|a todo el pais|a toda la republica|toda la republica|todo mexico)\b/.test(p);
      const local = /\b(?:local|tienda|taller|consultorio|oficina|establecimiento|sucursal|puesto|bodega|fonda|restaurante|salon|estetica|mercado(?! libre)|tianguis|plaza|bazar|feria|cocina|cafeteria|stand|modulo|kiosco|carrito|food truck)\b/.test(p);
      const domicilio = /\b(?:domicilio|a casa|a su casa|a sus casas|voy a|vamos a|llevo|llevamos|entrego|entregamos|a donde me digan)\b/.test(p);
      const casa = /\b(?:mi casa|desde casa|en casa)\b/.test(p);
      const enZona = local || domicilio || casa;
      if (linea && !enZona) return { negocio: { tipo: 'en_linea' }, perfil: { atiendeEnZona: false } };
      // "Tenemos local en el centro de Puebla": dónde está su local también sirve para su ficha y su página.
      const direccion = local ? direccionDeTexto(libre, ciudadDeFrase(libre)) : null;
      if (enZona) return { negocio: { tipo: linea ? 'mixto' : 'fisico' }, perfil: { atiendeEnZona: true, ...(direccion ? { direccion } : {}) } };
      // "En Puebla": atiende en su zona.
      const ciudad = libre.split(/\s+/).length <= 6 ? ciudadDeTexto(libre) : null;
      return ciudad ? { negocio: { tipo: 'fisico', ciudad }, perfil: { atiendeEnZona: true } } : null;
    }
    case 'ciudad': {
      const ciudad = ciudadDeTexto(libre);
      if (!ciudad) return null;
      const direccion = direccionDeTexto(libre, ciudad);
      return { negocio: { ciudad }, ...(direccion ? { perfil: { direccion } } : {}) };
    }
    case 'cliente': {
      const empresas = /\b(?:empresa|empresas|negocios|companias|corporativos|oficinas|restaurantes|hoteles|tiendas|escuelas|fabricas|industrias|distribuidores|mayoreo|mayoristas)\b/.test(p);
      const personas = /\b(?:persona|personas|gente|publico|particulares|clientes finales|familias|novias|novios|parejas|mamas|papas|padres|senoras|senores|jovenes|adolescentes|ninos|ninas|chavos|chavas|mujeres|hombres|adultos|adultas|mayores|abuelitos|alumnos|alumnas|estudiantes|universitarios|pacientes|clientas|turistas|quinceaneras|vecinos|menudeo|consumidor|consumidores)\b/.test(p);
      const cliente = /\b(?:los dos|ambos|las dos|a todos|de todo)\b/.test(p) || (empresas && personas) ? 'ambos' : empresas ? 'empresas' : personas ? 'personas' : null;
      if (!cliente) return null;
      // En sus palabras, si dijo algo más que "a personas" ("A novias que se van a casar").
      const publico = publicoDeTexto(libre);
      return { negocio: { cliente }, ...(publico ? { perfil: { publico } } : {}) };
    }
    case 'pagina': {
      if (enlaces.length) return { enlaces, perfil: { notas: { pagina: 'si' } } };
      const redes = redesDeTexto(libre).filter((r) => r !== 'whatsapp');
      if (redes.length && !/\b(?:pagina|web|sitio|dominio)\b/.test(p)) return { perfil: { notas: { pagina: 'no' }, redesQueUsa: redesDeTexto(libre) } };
      if (sn) return { perfil: { notas: { pagina: sn } } };
      if (/\b(?:no tengo|ninguna)\b/.test(p)) return { perfil: { notas: { pagina: 'no' } } };
      return null;
    }
    case 'enlace_pagina':
      if (enlaces.length) return { enlaces };
      if (diceQueNo(p) || /\b(?:no la (?:encuentro|tengo|se)|no me acuerdo|ya no)\b/.test(p)) return { perfil: { notas: { omitido_enlace_pagina: 'despues' } } };
      return null;
    case 'marca_registrada':
      if (/\b(?:en tramite|tramitando|la estoy registrando|la estamos registrando|en proceso)\b/.test(p)) return { perfil: { marcaRegistrada: 'no', notas: { marca_en_tramite: 'si' } } };
      return sn ? { perfil: { marcaRegistrada: sn } } : null;
    case 'whatsapp': {
      const tel = telefonoDeTexto(libre);
      // "No uso WhatsApp, solo llamadas al 222…": ese número es para llamar (un WhatsApp nunca se inventa).
      if (tel && diceQueNoTieneWhatsapp(libre)) return { perfil: { telefono: tel.bonito, notas: { omitido_whatsapp: 'no_tiene' } } };
      if (tel) return { negocio: { whatsapp: tel.whatsapp } };
      if (diceQueNo(p) || /\b(?:no tengo|no uso)\b/.test(p)) return { perfil: { notas: { omitido_whatsapp: 'no_tiene' } } };
      return null;
    }
    case 'contrasenas': {
      if (/^(?:yo|yo mism[oa]|soy yo|mias|las tengo yo|yo las tengo)\b/.test(p) || /\byo las (?:tengo|manejo|guardo)\b/.test(p)) return { perfil: { quienTieneContrasenas: 'El dueño' } };
      if (
        /\b(?:mi|mis|nuestro|nuestra|el|la) (?:hijo|hija|hijos|sobrino|sobrina|esposo|esposa|hermano|hermana|socio|socia|primo|prima|amigo|amiga|novio|novia|empleado|empleada|disenador|disenadora|agencia|community|contador|contadora)\b/.test(p) ||
        /\b(?:otra persona|alguien mas|el que me (?:la|lo|las) hizo|quien me (?:la|lo|las) hizo)\b/.test(p)
      ) {
        return { perfil: { quienTieneContrasenas: 'Otra persona' } };
      }
      if (sn === 'no_se' || /\b(?:no se|ni idea|no me acuerdo|se me olvido|se me olvidaron|las perdi|no las tengo)\b/.test(p)) return { perfil: { quienTieneContrasenas: 'No sabe' } };
      return null;
    }
    case 'logo':
      // Un "sí" escrito no basta: el logo se sube con el botón (se le vuelve a pedir una vez).
      return sn === 'no' || /\b(?:no tengo|todavia no|aun no|ninguno)\b/.test(p) ? { perfil: { notas: { logo: 'no' } } } : null;
    default:
      return null;
  }
}

/** "A novias que se van a casar" → "Novias que se van a casar". null si solo dijo "a personas" o no se puede usar. */
function publicoDeTexto(libre: string): string | null {
  // Sin emojis, risas ni muletillas ("Más que nada a novias jaja, …"): va tal cual a sus entregables.
  const t = sinRisasNiMuletillas(sinEmojis(libre))
    .replace(/^(?:a|al|a\s+la|a\s+los|a\s+las)\s+/i, '')
    .replace(/[.!]+$/, '')
    .trim();
  const palabras = t.split(/\s+/).filter(Boolean);
  // Edades sí ("señoras de 40 para arriba"); teléfonos, precios o arrobas no.
  if (!palabras.length || t.length > 120 || enlacesEnTexto(t).length || /[?¿@$]/.test(t) || /\d{5,}/.test(t.replace(/[\s-]/g, '')) || textoSospechoso(t)) return null;
  // "A novias" o "A restaurantes" dicen a quién; "A personas", "Al público en general" o "Los dos" no dicen más que el botón.
  if (PUBLICO_GENERICO.test(plano(t))) return null;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const PUBLICO_GENERICO =
  /^(?:(?:la|el|los|las|lo|al|a|todo|toda|todos|todas|cualquier|cualquiera|quien|sea|personas?|gente|publico|general|en|clientes?|empresas?|negocios?|particulares|de|del|y|o|dos|ambos|ambas|un|una|poco|mas|que|nada|tipo)(?:\s+|$))+$/;

/**
 * Lo que el dueño soltó de paso en cualquier respuesta ("En mi local de Puebla, en la colonia La Paz",
 * "mi whats es 222 123 4567"). Solo llena lo que todavía falta: nunca cambia algo que ya estaba.
 */
export function datosDePaso(libre: string, negocio: FilaNegocio, perfil: PerfilNegocio = negocio.perfil ?? {}): ParcheDatos | null {
  const parche: ParcheDatos = { negocio: {}, perfil: {} };
  const ciudad = negocio.ciudad ?? ciudadDeFrase(libre);
  if (!negocio.ciudad && ciudad) parche.negocio!.ciudad = ciudad;
  if (!perfil.direccion) {
    const direccion = direccionDeTexto(libre, ciudad);
    if (direccion) parche.perfil!.direccion = direccion;
  }
  const tel = telefonoDeTexto(libre);
  if (tel && esNumeroDeWhatsapp(libre) && !negocio.whatsapp) parche.negocio!.whatsapp = tel.whatsapp;
  else if (tel && !perfil.telefono && /tel[eé]fono|n[uú]mero|cel|llam/i.test(libre)) parche.perfil!.telefono = tel.bonito;
  const vacio = !Object.keys(parche.negocio!).length && !Object.keys(parche.perfil!).length;
  return vacio ? null : parche;
}

/** "donde_atiende:local" → { clave, valor }. null si el botón no es de una pregunta conocida. */
export function leerBoton(boton: string | null | undefined): { clave: ClavePendiente; valor: string } | null {
  if (!boton) return null;
  const i = boton.indexOf(':');
  if (i < 0) return null;
  const clave = boton.slice(0, i) as ClavePendiente;
  return CLAVES_PENDIENTES.includes(clave) ? { clave, valor: boton.slice(i + 1) } : null;
}

/* ───────────── A quién llamar (plan §5) ───────────── */

/** ¿Ya tiene dónde recibir clientes? (página, red o ficha confirmadas, o WhatsApp) */
export function tieneDondeRecibir(negocio: FilaNegocio, activos: Activo[]): boolean {
  return tiene(activos, 'sitio', 'google_maps', 'marketplace', ...REDES) || !!negocio.whatsapp;
}

export function redesRecomendadas(negocio: FilaNegocio): string[] {
  if (negocio.cliente === 'empresas') return ['LinkedIn', 'YouTube', 'WhatsApp Business'];
  if (negocio.tipo === 'en_linea') return ['Instagram', 'TikTok', 'YouTube', 'Facebook'];
  return ['Instagram', 'Facebook', 'TikTok', 'WhatsApp Business'];
}

function lista(cosas: string[]): string {
  if (cosas.length <= 1) return cosas.join('');
  return `${cosas.slice(0, -1).join(', ')} y ${cosas.at(-1)}`;
}

/** Decisión por reglas para cada una de las 5 ramas, con su motivo para el dueño. */
export function decisionesPorReglas(negocio: FilaNegocio, activos: Activo[]): DecisionHormiga[] {
  const perfil = negocio.perfil ?? {};
  const enZona = perfil.atiendeEnZona === true || tiene(activos, 'google_maps') || negocio.tipo === 'fisico' || negocio.tipo === 'mixto';
  const conPagina = tiene(activos, 'sitio');
  const decisiones: DecisionHormiga[] = [
    { hormiga: 'marca', activar: true, motivo: 'Para que tu negocio se vea igual de bien en todos lados: logo, colores y textos listos.' },
    {
      hormiga: 'redes',
      activar: true,
      motivo: `Para un negocio como el tuyo conviene empezar por ${lista(redesRecomendadas(negocio).slice(0, 3))}. Te dejamos tu primera semana lista.`,
    },
  ];
  if (enZona) {
    decisiones.push({
      hormiga: 'visibilidad',
      activar: true,
      motivo: `Atiendes${negocio.ciudad ? ` en ${negocio.ciudad}` : ' en tu zona'}: que te encuentren en Google Maps y con buenas reseñas es clave.`,
    });
  } else if (negocio.cliente === 'empresas' && negocio.tipo === 'en_linea') {
    decisiones.push({ hormiga: 'visibilidad', activar: false, motivo: 'Hoy no llamamos a Visibilidad: atiendes a empresas en línea y la ficha de Google no te mueve tanto.' });
  } else if (negocio.tipo === 'en_linea') {
    decisiones.push({ hormiga: 'visibilidad', activar: true, motivo: 'Vendes en línea: vamos a ver que aparezcas cuando te buscan en Google y en los asistentes de IA.' });
  } else {
    // No sabemos si atiende en un local o solo en línea (lo dejó para después): no se afirma ninguna de las dos (H-25).
    decisiones.push({ hormiga: 'visibilidad', activar: true, motivo: 'Vamos a ver que te encuentren cuando te buscan en Google y en los asistentes de IA.' });
  }
  // Si dijo que no usa WhatsApp, no se le promete un botón de WhatsApp (la página lleva su teléfono o su correo).
  const sinWhats = !negocio.whatsapp && perfil.notas?.omitido_whatsapp === 'no_tiene';
  const contacto = sinWhats ? (perfil.telefono ? 'tu teléfono' : 'tus datos de contacto') : 'WhatsApp';
  decisiones.push({
    hormiga: 'infraestructura',
    activar: true,
    motivo: conPagina
      ? `Revisamos cómo se ve tu página en el celular y le sumamos cotizador y ${sinWhats ? contacto : 'botón de WhatsApp'}.`
      : perfil.notas?.pagina === 'si'
        ? `Cuando me pases el enlace de tu página la revisamos; mientras, te dejamos una lista con cotizador y ${contacto}.`
        : perfil.notas?.pagina === 'no'
          ? `Todavía no tienes página: te armamos una con cotizador y ${contacto}.`
          : `Te armamos tu página con cotizador y ${contacto}.`,
  });
  decisiones.push(
    tieneDondeRecibir(negocio, activos) && conPagina
      ? { hormiga: 'publicidad', activar: true, motivo: 'Ya tienes dónde recibir clientes: te dejamos anuncios listos para cuando quieras lanzarlos.' }
      : { hormiga: 'publicidad', activar: false, motivo: 'Hoy no llamamos a Publicidad: primero los cimientos. Cuando tu página esté lista, anunciarte sí va a rendir.' },
  );
  return decisiones;
}

/** Revisa unas decisiones (de la IA o de las reglas). Devuelve el problema en español o null si están bien. */
export function revisarDecisiones(decisiones: DecisionHormiga[], negocio: FilaNegocio, activos: Activo[]): string | null {
  const ramas: ClaveRama[] = ['marca', 'redes', 'visibilidad', 'infraestructura', 'publicidad'];
  for (const r of ramas) {
    const n = decisiones.filter((d) => d.hormiga === r).length;
    if (n !== 1) return `Necesito exactamente una decisión para cada hormiguita; "${r}" aparece ${n} veces.`;
  }
  const marca = decisiones.find((d) => d.hormiga === 'marca');
  if (!marca?.activar) return 'Marca entra siempre: cámbiala a activar = true.';
  const publicidad = decisiones.find((d) => d.hormiga === 'publicidad');
  if (publicidad?.activar && !tieneDondeRecibir(negocio, activos)) {
    return 'Publicidad solo entra si ya hay dónde recibir clientes (página, red o ficha confirmadas, o WhatsApp). Aquí todavía no: ponla en false con el motivo "primero los cimientos".';
  }
  for (const d of decisiones) {
    if (!d.motivo?.trim() || d.motivo.trim().length < 8) return `Falta el motivo de "${d.hormiga}": una frase para el dueño.`;
    // El equipo no propone nombres de negocio: que el motivo no lo prometa.
    if (PROMETE_NOMBRE.test(plano(d.motivo))) {
      return `El motivo de "${d.hormiga}" promete ayudarle a elegir un nombre, y el equipo no propone nombres. Quítalo: cuando tenga nombre, va en su logo y su página.`;
    }
  }
  return null;
}

/** "te ayudamos a elegir un nombre", "te proponemos nombres", "buscamos un nombre"… */
const PROMETE_NOMBRE =
  /\b(?:elegir|escoger|encontrar|buscar|buscarle|proponer|proponerte|proponemos|sugerir|sugerirte|sugerimos|crear|crearle|inventar|ponerle|definir)\b(?:\s+\w+){0,3}?\s+(?:un |el |tu |su )?nombres?\b/;

/* ───────────── Tono ───────────── */

/** Palabras que nunca deben verse en pantalla. */
export const PROHIBIDAS = /\b(scraping|prompts?|pipelines?|api|apis|deploy|tokens?|backend|render|renderizar|bugs?|error 500|landing page|seo|engagement|cta|hex|hexadecimal|rgb|cmyk)\b/i;

/** Revisa un texto para el dueño. Devuelve el problema o null. */
export function revisarTexto(texto: string): string | null {
  const t = texto.trim();
  if (!t) return 'El mensaje está vacío.';
  const prohibida = PROHIBIDAS.exec(t);
  if (prohibida) return `No uses la palabra "${prohibida[0]}": el dueño no sabe de tecnología. Dilo con palabras sencillas.`;
  const preguntas = (t.match(/\?/g) ?? []).length;
  if (preguntas > 1) return 'Haz solo UNA pregunta por mensaje. Deja las demás para después.';
  return null;
}

/** Palabras del nombre del negocio que no sirven para llamar a alguien. */
const NO_SON_NOMBRE = new Set(['la', 'el', 'los', 'las', 'lo', 'de', 'del', 'y', 'e', 'en', 'mi', 'tu', 'su', 'al', 'con', 'por', 'para', 'the', 'and', '&']);

const INTERJECCION = '(?:[Hh]ola|[Gg]racias|[Mm]uchas gracias|[Ff]elicidades|[Ll]isto|[Pp]erfecto|[Bb]ienvenid[oa]|[Qq]u[eé] gusto)';

/**
 * ¿Le habla al dueño por un nombre sacado del de su negocio? ("¡Lupita, qué gusto!" con "Dulce Lupita").
 * No sabemos cómo se llama el dueño: el nombre del negocio no es el suyo. Devuelve el nombre usado o null.
 * El nombre completo del negocio sí se vale ("¡Felicidades, Dulce Lupita!": le habla al negocio).
 */
export function tratoConNombreDelNegocio(texto: string, nombreNegocio: string | null | undefined): string | null {
  const palabras = (nombreNegocio ?? '')
    .replace(/["“”«»'’()]/g, ' ')
    .split(/\s+/)
    .map((p) => p.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, ''))
    .filter(Boolean);
  if (palabras.length < 2) return null;
  const candidatos: string[] = [];
  for (let i = 0; i < palabras.length; i++) {
    for (let j = i + 1; j <= palabras.length; j++) {
      if (i === 0 && j === palabras.length) continue; // el nombre completo sí se vale
      const trozo = palabras.slice(i, j);
      if (NO_SON_NOMBRE.has(trozo[0].toLowerCase()) || NO_SON_NOMBRE.has(trozo.at(-1)!.toLowerCase())) continue;
      const nombre = trozo.join(' ');
      if (nombre.length >= 3 && /^\p{Lu}/u.test(nombre)) candidatos.push(nombre);
    }
  }
  if (!candidatos.length) return null;
  const alternativas = candidatos
    .sort((a, b) => b.length - a.length)
    .map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+'))
    .join('|');
  // Al empezar una frase o tras un saludo ("¡Lupita, …", "Hola Lupita, …") o al final tras coma ("Gracias, Lupita.").
  const inicio = new RegExp(`(?:^|[¡!.?…]\\s*|\\b${INTERJECCION}\\s*,?\\s+)(${alternativas})\\s*[,!]`, 'u');
  const final = new RegExp(`,\\s*(${alternativas})\\s*(?:[!.?,…]|$)`, 'u');
  const m = inicio.exec(texto.trim()) ?? final.exec(texto.trim());
  return m ? m[1].replace(/\s+/g, ' ') : null;
}

/** El aviso para la IA cuando le habla al dueño por un nombre que no es el suyo. */
export function avisoTrato(nombre: string): string {
  return `No sabes cómo se llama el dueño: "${nombre}" es parte del nombre de su negocio, no su nombre. Escríbelo sin llamarlo por un nombre.`;
}

/** Temas que no tocan las hormiguitas: se anotan para el asesor. */
/**
 * "¿Cuánto me va a costar todo esto?", "¿Es gratis?": lo que cuesta el servicio no lo dice ninguna hormiguita (no
 * hay precio que darle sin inventar); lo ve un asesor, igual que lo hace la IA.
 */
const COSTO_DEL_SERVICIO = new RegExp(
  [
    /\bcu[aá]nto (?:me |nos )?(?:va|van) a (?:costar|cobrar)\b/,
    /\bcu[aá]nto (?:me |nos )?cobran\b/,
    /\bcu[aá]nto (?:les|te) (?:pago|debo|tengo que pagar)\b/,
    /\bcu[aá]nto (?:cuesta|cuestan|sale) (?:esto|todo esto|todo|el servicio|su servicio|tu servicio|lo de ustedes|deskant)[\s?!.,]*$/,
    /\b(?:esto|todo esto|el servicio|su servicio) (?:tiene (?:alg[uú]n )?costo|cuesta|se cobra|se paga)\b/,
    // Solas, como pregunta: "¿Tiene costo?", "¿Es gratis?", "¿Hay que pagar algo?" (no "El envío es gratis").
    /^[\s¿¡]*(?:(?:y|pero|oye|oiga|una pregunta)[,:]?\s*[¿¡]?\s*)?(?:tiene|hay) (?:alg[uú]n )?(?:costo|cobro)[\s?!.]*$/,
    /^[\s¿¡]*(?:(?:y|pero|oye|oiga|una pregunta)[,:]?\s*[¿¡]?\s*)?(?:esto |todo esto |el servicio |lo de ustedes )?(?:es|sale|ser[aá]) gratis[\s?!.]*$/,
    /^[\s¿¡]*(?:(?:y|pero|oye|oiga|una pregunta)[,:]?\s*[¿¡]?\s*)?hay que pagar(?: algo)?[\s?!.]*$/,
  ]
    .map((re) => re.source)
    .join('|'),
  'i',
);
export const FUERA_DE_ALCANCE = new RegExp(
  `${/\b(vend[eo]r? m[aá]s|ventas|cobr(ar|o|os|anza)|factur|sat\b|impuesto|contab|precio[s]? (que|debo|cobrar)|cu[aá]nto cobrar|anticipo|empleado|equipo de trabajo|contratar|n[oó]mina|legal|abogad|contrato|demanda|atenci[oó]n a clientes|recompra|utilidad|ganancia|n[uú]meros del negocio)/.source}|${COSTO_DEL_SERVICIO.source}`,
  'i',
);

/** Tema corto para la nota del asesor, según lo que dijo el dueño. */
export function temaParaAsesor(texto: string): string {
  const temas: [RegExp, string][] = [
    [COSTO_DEL_SERVICIO, 'Lo que cuesta el servicio'],
    [/factur|\bsat\b|impuesto|contab/i, 'Facturación e impuestos'],
    [/cobr(ar|o|os|anza)|precio|anticipo|cu[aá]nto cobrar/i, 'Cuánto y cómo cobrar'],
    [/vend[eo]r? m[aá]s|ventas|recompra/i, 'Cómo vender más'],
    [/empleado|equipo de trabajo|contratar|n[oó]mina/i, 'Tu equipo de trabajo'],
    [/legal|abogad|contrato|demanda/i, 'Temas legales'],
    [/atenci[oó]n a clientes/i, 'Atención a tus clientes'],
    [/utilidad|ganancia|n[uú]meros del negocio/i, 'Los números de tu negocio'],
  ];
  return temas.find(([re]) => re.test(texto))?.[1] ?? 'Tema para tu asesor';
}
