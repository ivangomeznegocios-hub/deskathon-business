/**
 * Reglas fijas de la plática de la Gerenta (sin IA). Carril B.
 *  · Qué falta preguntar, en orden (docs/plan.md §4).
 *  · Cómo se lee cada botón.
 *  · A quién llamar y por qué (docs/plan.md §5).
 * Las usa la IA simulada tal cual, y la IA real como guía en cada turno.
 */
import type { Activo, BotonRapido, ClaveRama, PeticionDueno, TipoActivo } from '../../shared/contrato';
import type { DecisionHormiga, FilaNegocio, PerfilNegocio } from '../tipos';

/* ───────────── Datos que se pueden preguntar ───────────── */

export type ClavePendiente =
  | 'enlaces'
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

/**
 * Preguntas que se contestan escribiendo o subiendo algo. La pantalla ya pone "Escribirlo"/"Subir…" y
 * "Dejar para después" (que manda "Lo dejo para después."), así que estas no llevan botón "Después".
 */
const PIDE = {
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
export function pendientes(negocio: FilaNegocio, activos: Activo[], perfil: PerfilNegocio = negocio.perfil ?? {}): Pendiente[] {
  const lista: Pendiente[] = [];
  const pendientesDeConfirmar = activos.some((a) => a.confirmado === 'pendiente');
  const algoConfirmado = confirmados(activos).length > 0;
  const quiere = (clave: ClavePendiente) => !omitido(perfil, clave);

  if (!algoConfirmado && !pendientesDeConfirmar && !perfil.redesQueUsa && perfil.notas?.pagina === undefined && quiere('enlaces')) {
    lista.push({
      clave: 'enlaces',
      texto: '¿Tienes algo en internet que me puedas pasar? Redes, página, Google Maps, lo que sea.',
      botones: [b('enlaces', 'nada', 'No tengo nada todavía'), b('enlaces', 'solo_whatsapp', 'Solo uso WhatsApp')],
      textoLibre: true,
    });
  }

  const conMapa = tiene(activos, 'google_maps');
  if (perfil.atiendeEnZona === undefined && !conMapa && quiere('donde_atiende')) {
    lista.push({
      clave: 'donde_atiende',
      texto: '¿Dónde atiendes a tus clientes?',
      botones: [b('donde_atiende', 'local', 'En mi local'), b('donde_atiende', 'domicilio', 'A domicilio'), b('donde_atiende', 'en_linea', 'Solo en línea')],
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
      botones: [b('cliente', 'personas', 'A personas'), b('cliente', 'empresas', 'A empresas'), b('cliente', 'ambos', 'A los dos')],
    });
  }

  // Si dejó para después lo de sus enlaces, no se le vuelve a pedir lo mismo con otras palabras.
  if (!tiene(activos, ...REDES) && perfil.redesQueUsa === undefined && !pendientesDeConfirmar && quiere('redes') && quiere('enlaces') && !lista.some((p) => p.clave === 'enlaces')) {
    lista.push({
      clave: 'redes',
      texto: '¿Usas alguna red social para tu negocio? Si sí, pégame el enlace.',
      botones: [b('redes', 'no', 'No uso redes todavía'), b('redes', 'solo_whatsapp', 'Solo WhatsApp')],
      textoLibre: true,
    });
  }

  if (!tiene(activos, 'sitio') && quiere('pagina')) {
    if (perfil.notas?.pagina === undefined) {
      lista.push({
        clave: 'pagina',
        texto: '¿Tienes página web?',
        botones: [b('pagina', 'si', 'Sí tengo'), b('pagina', 'no', 'No tengo todavía'), b('pagina', 'no_se', 'No sé')],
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
      botones: [b('marca_registrada', 'si', 'Sí'), b('marca_registrada', 'no', 'No'), b('marca_registrada', 'no_se', 'No sé')],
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
      botones: [b('contrasenas', 'yo', 'Yo'), b('contrasenas', 'otra', 'Otra persona'), b('contrasenas', 'no_se', 'No sé')],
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

/* ───────────── Cómo se lee cada respuesta ───────────── */

export interface ParcheDatos {
  negocio?: Partial<Pick<FilaNegocio, 'nombre' | 'giro' | 'tipo' | 'cliente' | 'ciudad' | 'whatsapp'>>;
  perfil?: Partial<PerfilNegocio>;
  /** Enlace que pegó el dueño. */
  enlace?: string;
}

/** "222 123 4567" → "522221234567". null si no parece un número. */
export function normalizarWhatsapp(texto: string): string | null {
  let d = texto.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 10) d = `52${d}`;
  if (d.length === 13 && d.startsWith('521')) d = `52${d.slice(3)}`;
  return d.length >= 11 && d.length <= 15 ? d : null;
}

/**
 * Ciudades y estados de México que se reconocen en la frase del dueño ("…en Puebla, se llama…").
 * Lista cerrada a propósito: si no está aquí, se pregunta (nunca adivinamos una ciudad).
 */
const CIUDADES_MX = [
  'Ciudad de México', 'CDMX', 'Guadalajara', 'Zapopan', 'Tlaquepaque', 'Monterrey', 'San Pedro Garza García', 'Puebla',
  'Cholula', 'Atlixco', 'Tehuacán', 'Querétaro', 'San Juan del Río', 'Mérida', 'Cancún', 'Playa del Carmen', 'Tulum',
  'Chetumal', 'León', 'Celaya', 'Irapuato', 'Guanajuato', 'San Miguel de Allende', 'Tijuana', 'Mexicali', 'Ensenada',
  'Toluca', 'Metepec', 'Naucalpan', 'Ecatepec', 'Nezahualcóyotl', 'Texcoco', 'Morelia', 'Uruapan', 'Oaxaca', 'Veracruz',
  'Xalapa', 'Córdoba', 'Orizaba', 'Coatzacoalcos', 'Aguascalientes', 'San Luis Potosí', 'Chihuahua', 'Ciudad Juárez',
  'Saltillo', 'Torreón', 'Hermosillo', 'Ciudad Obregón', 'Culiacán', 'Mazatlán', 'Acapulco', 'Cuernavaca', 'Pachuca',
  'Tlaxcala', 'Durango', 'Zacatecas', 'Tepic', 'Puerto Vallarta', 'Colima', 'Manzanillo', 'Villahermosa',
  'Tuxtla Gutiérrez', 'San Cristóbal de las Casas', 'Campeche', 'La Paz', 'Los Cabos', 'Reynosa', 'Matamoros',
  'Nuevo Laredo', 'Tampico', 'Ciudad Victoria', 'Taxco',
];
/** Estados: solo con "en …" o "desde …" (con "de …" se confunden con calles: "calle de Hidalgo"). */
const ESTADOS_MX = [
  'Estado de México', 'Jalisco', 'Nuevo León', 'Yucatán', 'Quintana Roo', 'Baja California Sur', 'Baja California',
  'Sonora', 'Sinaloa', 'Michoacán', 'Guerrero', 'Hidalgo', 'Morelos', 'Chiapas', 'Tabasco', 'Tamaulipas', 'Coahuila',
  'Nayarit',
];

const sinAcentos = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const LUGARES = [
  ...CIUDADES_MX.map((nombre) => ({ nombre, conDe: true })),
  ...ESTADOS_MX.map((nombre) => ({ nombre, conDe: false })),
].sort((a, b) => b.nombre.length - a.nombre.length);

/** La ciudad que el dueño menciona en su frase ("en Puebla", "de Monterrey"), solo si es una conocida. */
export function ciudadDeFrase(frase: string): string | null {
  const plana = ` ${sinAcentos(frase).replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ')} `;
  for (const { nombre, conDe } of LUGARES) {
    const c = sinAcentos(nombre);
    if (plana.includes(` en ${c} `) || plana.includes(` desde ${c} `) || (conDe && (plana.includes(` de ${c} `) || plana.includes(` en la ${c} `)))) {
      return nombre === 'CDMX' ? 'Ciudad de México' : nombre;
    }
  }
  return null;
}

/** Primer enlace de un texto. */
export function enlaceEn(texto: string): string | null {
  const m = /(https?:\/\/[^\s<>"']+|(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|mx|net|org|com\.mx|shop|store|site|app|io)(?:\/[^\s<>"']*)?)/i.exec(texto);
  if (!m) return null;
  const crudo = m[1].replace(/[),.;]+$/, '');
  return /^https?:\/\//i.test(crudo) ? crudo : `https://${crudo}`;
}

const OMITIR = /^(despues|después|no_se|no sé|luego|omitir|saltar)$/i;
/** Respuestas escritas que significan "después" (la pantalla manda "Lo dejo para después."). */
const OMITIR_TEXTO = /^(lo dejo para despu[eé]s|lo vemos despu[eé]s|despu[eé]s|luego|m[aá]s tarde|ahorita no|omitir|saltar)[.!]*$/i;
/** ¿El dueño lo dejó para después? (por el botón que tocó o por lo que escribió) */
export function esParaDespues(valorBoton: string | null, texto: string): boolean {
  if (valorBoton && /(^|:)despues$/i.test(valorBoton)) return true;
  return OMITIR_TEXTO.test(texto.trim());
}
/** Preguntas donde "No sé" es una respuesta que se guarda (no es omitir). */
const CON_NO_SE: ClavePendiente[] = ['pagina', 'marca_registrada', 'contrasenas'];

/**
 * Lee la respuesta a una pregunta. `valor` es lo que va después de "clave:" en el botón, o null
 * si el dueño escribió. Devuelve null si no se entendió (la IA real lo interpreta mejor).
 */
export function interpretar(clave: ClavePendiente, valorBoton: string | null, texto: string): ParcheDatos | null {
  const omitirlo: ParcheDatos = { perfil: { notas: { [`omitido_${clave}`]: 'despues' } } };
  const libre = texto.trim();
  const valor = valorBoton ?? (OMITIR_TEXTO.test(libre) ? 'despues' : null);
  if (valor && OMITIR.test(valor) && !(CON_NO_SE.includes(clave) && /^no[_ ]s[eé]$/i.test(valor))) return omitirlo;
  switch (clave) {
    case 'enlaces': {
      if (valor === 'nada') return { perfil: { redesQueUsa: [], notas: { pagina: 'no' } } };
      if (valor === 'solo_whatsapp') return { perfil: { redesQueUsa: ['whatsapp'], notas: { pagina: 'no' } } };
      const enlace = enlaceEn(libre);
      return enlace ? { enlace } : null;
    }
    case 'donde_atiende':
      if (valor === 'local') return { negocio: { tipo: 'fisico' }, perfil: { atiendeEnZona: true } };
      if (valor === 'domicilio') return { negocio: { tipo: 'fisico' }, perfil: { atiendeEnZona: true } };
      if (valor === 'en_linea') return { negocio: { tipo: 'en_linea' }, perfil: { atiendeEnZona: false } };
      return null;
    case 'ciudad':
      return libre && libre.length <= 60 && !valor ? { negocio: { ciudad: libre.replace(/[.!]+$/, '') } } : null;
    case 'cliente':
      if (valor === 'personas' || valor === 'empresas' || valor === 'ambos') return { negocio: { cliente: valor } };
      return null;
    case 'redes': {
      if (valor === 'no') return { perfil: { redesQueUsa: [] } };
      if (valor === 'solo_whatsapp') return { perfil: { redesQueUsa: ['whatsapp'] } };
      const enlace = enlaceEn(libre);
      return enlace ? { enlace } : null;
    }
    case 'pagina':
      if (valor === 'si' || valor === 'no' || valor === 'no_se') return { perfil: { notas: { pagina: valor } } };
      return null;
    case 'enlace_pagina': {
      const enlace = enlaceEn(libre);
      return enlace ? { enlace } : null;
    }
    case 'marca_registrada':
      if (valor === 'si' || valor === 'no' || valor === 'no_se') return { perfil: { marcaRegistrada: valor } };
      return null;
    case 'whatsapp': {
      const numero = normalizarWhatsapp(libre);
      return numero ? { negocio: { whatsapp: numero } } : null;
    }
    case 'contrasenas':
      if (valor === 'yo') return { perfil: { quienTieneContrasenas: 'El dueño' } };
      if (valor === 'otra') return { perfil: { quienTieneContrasenas: 'Otra persona' } };
      if (valor === 'no_se') return { perfil: { quienTieneContrasenas: 'No sabe' } };
      return null;
    case 'logo':
      if (valor === 'no') return { perfil: { notas: { logo: 'no' } } };
      return null;
  }
}

/** "donde_atiende:local" → { clave, valor }. null si el botón no es de una pregunta conocida. */
export function leerBoton(boton: string | null | undefined): { clave: ClavePendiente; valor: string } | null {
  if (!boton) return null;
  const i = boton.indexOf(':');
  if (i < 0) return null;
  const clave = boton.slice(0, i) as ClavePendiente;
  const conocidas: ClavePendiente[] = ['enlaces', 'donde_atiende', 'ciudad', 'cliente', 'redes', 'pagina', 'enlace_pagina', 'marca_registrada', 'whatsapp', 'contrasenas', 'logo'];
  return conocidas.includes(clave) ? { clave, valor: boton.slice(i + 1) } : null;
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
      motivo: `Te conviene estar en ${lista(redesRecomendadas(negocio).slice(0, 3))}: ahí te buscan tus clientes. Te dejamos tu primera semana lista.`,
    },
  ];
  if (enZona) {
    decisiones.push({
      hormiga: 'visibilidad',
      activar: true,
      motivo: `Atiendes${negocio.ciudad ? ` en ${negocio.ciudad}` : ' en tu zona'}: que te encuentren en Google Maps y con buenas reseñas es clave.`,
    });
  } else if (negocio.cliente === 'empresas') {
    decisiones.push({ hormiga: 'visibilidad', activar: false, motivo: 'Hoy no llamamos a Visibilidad: atiendes a empresas en línea y la ficha de Google no te mueve tanto.' });
  } else {
    decisiones.push({ hormiga: 'visibilidad', activar: true, motivo: 'Vendes en línea: vamos a ver que aparezcas cuando te buscan en Google y en los asistentes de IA.' });
  }
  decisiones.push({
    hormiga: 'infraestructura',
    activar: true,
    motivo: conPagina
      ? 'Revisamos cómo se ve tu página en el celular y le sumamos cotizador y botón de WhatsApp.'
      : perfil.notas?.pagina === 'si'
        ? 'Cuando me pases el enlace de tu página la revisamos; mientras, te dejamos una lista con cotizador y WhatsApp.'
        : 'No encontré tu página. Te armamos una con cotizador y WhatsApp.',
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
  }
  return null;
}

/* ───────────── Tono ───────────── */

/** Palabras que nunca deben verse en pantalla. */
const PROHIBIDAS = /\b(scraping|prompts?|pipelines?|api|apis|deploy|tokens?|backend|render|renderizar|bugs?|error 500|landing page|seo|engagement|cta)\b/i;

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

/** Temas que no tocan las hormiguitas: se anotan para el asesor. */
export const FUERA_DE_ALCANCE = /\b(vend[eo]r? m[aá]s|ventas|cobr(ar|o|os|anza)|factur|sat\b|impuesto|contab|precio[s]? (que|debo|cobrar)|cu[aá]nto cobrar|anticipo|empleado|equipo de trabajo|contratar|n[oó]mina|legal|abogad|contrato|demanda|atenci[oó]n a clientes|recompra|utilidad|ganancia|n[uú]meros del negocio)/i;

/** Tema corto para la nota del asesor, según lo que dijo el dueño. */
export function temaParaAsesor(texto: string): string {
  const temas: [RegExp, string][] = [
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
