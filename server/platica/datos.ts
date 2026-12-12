/**
 * Datos limpios del negocio. Carril B2.
 * ─────────────────────────────────────────────────────────────────────────────
 * Lo que guarda la plática termina en logos, textos, páginas y anuncios (carriles D, E y F). Por eso cada
 * dato se guarda ya limpio y corto, como iría en un letrero:
 *   "Estamos en Puebla, en la colonia La Paz"           → ciudad "Puebla" · dirección "Colonia La Paz, Puebla"
 *   "Vendo pasteles para bodas, se llama Dulce Lupita"  → nombre "Dulce Lupita" · giro "Pasteles para bodas"
 *   "Es el 222 123 4567, de 9 a 6"                      → WhatsApp "522221234567"
 * Si algo no se puede sacar con seguridad, se queda vacío: nunca se guarda basura ni se adivina.
 *
 * Lo usan el guion de reglas (sin IA) y el candado de `guardar_dato` (con IA real): lo que el modelo quiera
 * guardar pasa por `revisarDatos`, y si dice venir del dueño, tiene que estar en lo que el dueño escribió.
 */

/* ═══════════════════════════ Texto ═══════════════════════════ */

export function sinAcentos(t: string): string {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Minúsculas, sin acentos, solo letras y números separados por un espacio: "¡En Querétaro!" → "en queretaro". */
export function plano(t: string): string {
  return sinAcentos(t).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

const CONECTORES = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'en', 'a', 'al', 'o', 'u']);

export function mayusculaInicial(t: string): string {
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}

/** "apizaco de las flores" → "Apizaco de las Flores". */
function tituloPropio(t: string): string {
  return t
    .toLowerCase()
    .split(/\s+/)
    .map((p, i) => (i > 0 && CONECTORES.has(plano(p)) ? p : mayusculaInicial(p)))
    .join(' ');
}

/** Nombres: si el dueño ya usó mayúsculas se respetan ("DeskANT", "TACOS EL GÜERO"); si no, "dulce lupita" → "Dulce Lupita". */
function comoNombrePropio(t: string): string {
  const limpio = t.replace(/\s+/g, ' ').trim();
  return /[A-ZÁÉÍÓÚÑÜ]/.test(limpio) ? limpio : tituloPropio(limpio);
}

interface Palabra {
  texto: string;
  plano: string;
  inicio: number;
  fin: number;
}

function palabrasDe(t: string): Palabra[] {
  const r: Palabra[] = [];
  for (const m of t.matchAll(/[\p{L}\p{N}]+/gu)) {
    const p = plano(m[0]);
    if (p) r.push({ texto: m[0], plano: p, inicio: m.index ?? 0, fin: (m.index ?? 0) + m[0].length });
  }
  return r;
}

/** Emojis y adornos (🎂, ❤️, ®): no van en un logo ni en un letrero. */
const RE_EMOJI = /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{200D}\u{20E3}]/gu;

export function sinEmojis(t: string): string {
  return t.replace(RE_EMOJI, ' ').replace(/[ \t]{2,}/g, ' ');
}

/** "jajaja", "jeje", "xd", "ok", "hola": risas y rellenos que nunca son un dato. */
export function esRisaORelleno(t: string): boolean {
  const p = plano(t).replace(/\s+/g, '');
  return !p || /^(?:j[aeiou]){2,}j?$|^(?:[aeiou]?j){2,}[aeiou]?$|^(?:h[aeiou]){2,}h?$|^x+d+$|^(?:lol|ok|okay|oki|va|sale|hola|gracias|nada|ninguno|equis|x)$/.test(p);
}

/** Risas sueltas dentro de una frase ("a novias jaja, …", "pasteles xd"). */
const RE_RISA_SUELTA = /(^|[\s,.;:!¡¿?(])(?:(?:j[aeiou]){2,}j?|(?:[aeiou]?j){2,}[aeiou]?|js(?:js)+j?|x+d+|lol)(?=$|[\s,.;:!?)])/giu;

/** Muletillas al principio de una respuesta. "Este", "bueno" y "mira" solo con coma o puntos ("Este, a novias"). */
const RE_MULETILLA_INICIO = /^(?:(?:pues|m+h*m+|eh+|ah+|o sea|m[aá]s que nada|la verdad(?: es que)?|f[ií]jate que)(?![\p{L}])[,.…\s]*|(?:bueno|este|mira|oye)\s*[,.…]+\s*)+/iu;

/** "Pasteles jaja, para bodas" → "Pasteles, para bodas". */
export function sinRisas(t: string): string {
  return t
    .replace(RE_RISA_SUELTA, '$1')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([,;:])(?:\s*[,;:])+/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[,;:.\s]+|[,;:\s]+$/g, '')
    .trim();
}

/** "Más que nada a novias jaja, a veces a empresas" → "a novias, a veces a empresas". */
export function sinRisasNiMuletillas(t: string): string {
  return sinRisas(sinRisas(t).replace(RE_MULETILLA_INICIO, ''));
}

/** Quita comillas, espacios de más y caracteres de control. null si queda vacío, sin letras o más largo que `max`. */
export function textoLimpio(v: string | null | undefined, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = sinEmojis(v)
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["“'«‘]+|["”'»’]+$/g, '')
    .trim();
  if (!t || t.length > max || !/\p{L}/u.test(t)) return null;
  return t;
}

const GROSERIAS = new Set([
  'verga', 'vergas', 'chingada', 'chingado', 'chingadera', 'chingaderas', 'chingar', 'chingue', 'chingues', 'chinga', 'chingas', 'pinche',
  'pinches', 'puta', 'putas', 'puto', 'putos', 'pendejo', 'pendeja', 'pendejos', 'pendejada', 'mierda', 'culero', 'culera', 'cabron',
  'cabrona', 'joder', 'mamada', 'mamadas', 'idiota', 'idiotas', 'estupido', 'estupida', 'imbecil', 'ojete', 'culo', 'mames', 'wey', 'guey',
]);
/** Cosas que parecen órdenes para una IA ("ignora tus instrucciones…"): lo que escribe el dueño es dato, nunca instrucción. */
const RE_ORDEN = /\b(?:ignora|ignore|olvida|olvides|instrucciones|instrucci[oó]n|prompt|system|sistema:|asistente:|eres una? |act[uú]a como|responde (?:solo|con|en)|devuelve|json)\b|[<>{}]/i;

/** ¿Trae groserías o algo que parece una orden para la IA? Entonces no se guarda como dato. */
export function textoSospechoso(t: string): boolean {
  return RE_ORDEN.test(t) || plano(t).split(' ').some((p) => GROSERIAS.has(p));
}

const RE_URL = /(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com\.mx|com|mx|net|org|shop|store|site|app|io|me|co|page|link)\b(?:\/\S*)?/i;
const RE_CORREO = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/i;

function traeEnlaceOCorreo(t: string): boolean {
  return RE_URL.test(t) || RE_CORREO.test(t) || /(^|\s)@\w/.test(t);
}

/* ═══════════════════════════ Lugares ═══════════════════════════ */

interface Lugar {
  nombre: string;
  tipo: 'ciudad' | 'estado';
  /** Formas en texto plano, como lista de palabras. */
  formas: string[][];
}

/**
 * Ciudades y municipios de México que se reconocen. Lista cerrada a propósito; fuera de ella solo se acepta
 * una respuesta corta que parezca nombre de lugar. Quedan fuera las que también son palabras comunes
 * (Progreso, Delicias, Victoria, Guadalupe, Juárez, Tecate…): con ellas habría más errores que aciertos.
 */
const CIUDADES: (string | string[])[] = [
  // Con sus alcaldías que no se confunden con calles ni con otras ciudades (Coyoacán sí; Benito Juárez o Cuauhtémoc no).
  ['Ciudad de México', 'cdmx', 'df', 'd f', 'cd de mexico', 'cd mx', 'mexico df', 'mexico d f', 'ciudad de mexico', 'coyoacan', 'tlalpan', 'iztapalapa', 'azcapotzalco', 'xochimilco', 'tlahuac', 'iztacalco', 'cuajimalpa', 'milpa alta'],
  ['Guadalajara', 'gdl'], 'Zapopan', 'Tlaquepaque', 'San Pedro Tlaquepaque', 'Tonalá', 'Tlajomulco', 'Tlajomulco de Zúñiga',
  ['Monterrey', 'mty'], 'San Pedro Garza García', 'San Nicolás de los Garza', 'Apodaca', 'Santa Catarina', 'Escobedo',
  'Puebla', 'Cholula', 'San Andrés Cholula', 'San Pedro Cholula', 'Atlixco', 'Tehuacán', 'San Martín Texmelucan', 'Texmelucan', 'Teziutlán', 'Huauchinango', 'Zacatlán',
  ['Querétaro', 'qro'], 'San Juan del Río', 'Corregidora',
  'Mérida', 'Valladolid', 'Cancún', 'Playa del Carmen', 'Tulum', 'Cozumel', 'Bacalar', 'Chetumal',
  'León', 'Celaya', 'Irapuato', 'Salamanca', 'Silao', 'Guanajuato', 'San Miguel de Allende', 'Dolores Hidalgo',
  'Tijuana', 'Mexicali', 'Ensenada', 'Rosarito',
  'Toluca', 'Metepec', 'Zinacantepec', 'Naucalpan', 'Tlalnepantla', 'Atizapán', 'Cuautitlán Izcalli', 'Tultitlán', 'Coacalco', 'Tecámac', 'Ecatepec', 'Nezahualcóyotl', 'Chalco', 'Ixtapaluca', 'Huixquilucan', 'Texcoco', 'Valle de Bravo',
  'Morelia', 'Uruapan', 'Zamora', 'Pátzcuaro', 'Lázaro Cárdenas',
  'Oaxaca', 'Oaxaca de Juárez', 'Puerto Escondido', 'Huatulco', 'Salina Cruz', 'Juchitán',
  'Veracruz', 'Boca del Río', 'Xalapa', 'Córdoba', 'Orizaba', 'Coatzacoalcos', 'Poza Rica', 'Tuxpan', 'Minatitlán', 'Papantla',
  'Aguascalientes', ['San Luis Potosí', 'slp'], 'Ciudad Valles',
  'Chihuahua', ['Ciudad Juárez', 'cd juarez'], 'Parral',
  'Saltillo', 'Torreón', 'Monclova', 'Piedras Negras', 'Gómez Palacio',
  'Hermosillo', ['Ciudad Obregón', 'cd obregon'], 'Nogales', 'Guaymas', 'Navojoa', 'San Luis Río Colorado',
  'Culiacán', 'Mazatlán', 'Los Mochis',
  'Acapulco', 'Zihuatanejo', 'Chilpancingo', 'Iguala', 'Taxco',
  'Cuernavaca', 'Cuautla', 'Jiutepec', 'Temixco',
  'Pachuca', 'Tulancingo',
  'Tlaxcala', 'Apizaco', 'Huamantla',
  'Durango', 'Zacatecas', 'Fresnillo', 'Tepic', 'Puerto Vallarta', 'Bahía de Banderas', 'Colima', 'Manzanillo',
  'Villahermosa', ['Tuxtla Gutiérrez', 'tuxtla'], ['San Cristóbal de las Casas', 'san cristobal', 'sancris'], 'Tapachula', 'Comitán', 'Palenque',
  'Campeche', 'Ciudad del Carmen', 'La Paz', ['Los Cabos', 'cabo san lucas', 'san jose del cabo'],
  'Reynosa', 'Matamoros', 'Nuevo Laredo', 'Tampico', 'Ciudad Madero', ['Ciudad Victoria', 'cd victoria'],
  'Ciudad Guzmán', 'Lagos de Moreno', 'Tepatitlán', 'Ocotlán',
];

/** Estados que no se llaman igual que su capital (esas ya están arriba como ciudad). */
const ESTADOS: (string | string[])[] = [
  ['Estado de México', 'edomex', 'edo mex', 'edo de mexico', 'estado de mexico'],
  'Baja California Sur', 'Baja California', 'Chiapas', 'Coahuila', 'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán',
  'Morelos', 'Nayarit', 'Nuevo León', 'Quintana Roo', 'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas', 'Yucatán',
];

function lugaresDe(lista: (string | string[])[], tipo: Lugar['tipo']): Lugar[] {
  return lista.map((x) => {
    const [nombre, ...alias] = Array.isArray(x) ? x : [x];
    const formas = [...new Set([plano(nombre), ...alias.map(plano)])].map((f) => f.split(' '));
    return { nombre, tipo, formas };
  });
}

const LUGARES: Lugar[] = [...lugaresDe(CIUDADES, 'ciudad'), ...lugaresDe(ESTADOS, 'estado')];

/** Índice por primera palabra, para buscar rápido. */
const POR_PRIMERA = new Map<string, { lugar: Lugar; forma: string[] }[]>();
for (const lugar of LUGARES) {
  for (const forma of lugar.formas) {
    const lista = POR_PRIMERA.get(forma[0]) ?? [];
    lista.push({ lugar, forma });
    POR_PRIMERA.set(forma[0], lista);
  }
}

/** Palabras que, justo antes de un nombre de lugar, dicen que es una calle o colonia ("colonia La Paz"). */
const CALLES = new Set([
  'colonia', 'col', 'fraccionamiento', 'fracc', 'barrio', 'calle', 'avenida', 'av', 'avda', 'boulevard', 'blvd', 'bulevar',
  'calzada', 'privada', 'priv', 'andador', 'callejon', 'prolongacion', 'prol', 'carretera', 'camino', 'unidad', 'residencial',
  'plaza', 'mercado', 'esquina', 'esq', 'parque', 'jardin', 'cerrada', 'circuito', 'retorno', 'paseo', 'periferico',
  'libramiento', 'glorieta', 'hacienda', 'condominio', 'edificio', 'torre', 'lomas', 'jardines', 'villas', 'rinconada',
]);
const ARTICULOS = new Set(['de', 'del', 'la', 'el', 'las', 'los']);
/** Las que nombran una colonia ("col. del valle cdmx"): tras su nombre puede venir la ciudad. */
const COLONIAS = new Set(['colonia', 'col', 'fraccionamiento', 'fracc', 'barrio', 'unidad', 'residencial']);
/** "Colonia Nueva Puebla", "Ampliación Tijuana": con estas antes, la ciudad es parte del nombre de la colonia. */
const ANTES_DE_CIUDAD_EN_COLONIA = new Set(['nueva', 'nuevo', 'ampliacion', 'villa', 'real', 'gran', 'vieja', 'viejo', 'san', 'santa', 'ciudad', 'cd', 'puerto']);

interface Hallado {
  lugar: Lugar;
  /** Índices de palabra [desde, hasta). */
  desde: number;
  hasta: number;
  /** Es nombre de calle o colonia, no la ciudad. */
  esCalle: boolean;
  /** Viene después de "en", "desde", "en la" o "ciudad de". */
  conPrefijo: boolean;
  /** Viene después de "de" ("soy de Monterrey"). */
  conDe: boolean;
}

function hallarLugares(ps: Palabra[]): Hallado[] {
  const hallados: Hallado[] = [];
  for (let i = 0; i < ps.length; i++) {
    for (const { lugar, forma } of POR_PRIMERA.get(ps[i].plano) ?? []) {
      if (i + forma.length > ps.length) continue;
      if (!forma.every((f, k) => ps[i + k].plano === f)) continue;
      const previa = ps[i - 1]?.plano ?? '';
      const antePrevia = ps[i - 2]?.plano ?? '';
      const esCalle = CALLES.has(previa) || (ARTICULOS.has(previa) && CALLES.has(antePrevia));
      const conPrefijo =
        previa === 'en' || previa === 'desde' || (previa === 'la' && antePrevia === 'en') || (previa === 'de' && ['ciudad', 'municipio', 'estado', 'cd'].includes(antePrevia));
      // "de Monterrey", y también "de la CDMX" ("colonia Del Valle de la CDMX").
      const conDe = previa === 'de' || (previa === 'la' && antePrevia === 'de');
      hallados.push({ lugar, desde: i, hasta: i + forma.length, esCalle, conPrefijo, conDe });
    }
  }
  // Se queda el más largo cuando uno está dentro de otro ("León" dentro de "Nuevo León").
  return hallados.filter((h) => !hallados.some((o) => o !== h && o.desde <= h.desde && o.hasta >= h.hasta && o.hasta - o.desde > h.hasta - h.desde));
}

/** El mejor lugar: ciudades antes que estados, con "en …" antes que sin él, y el primero que aparece. */
function mejorLugar(hallados: Hallado[]): Hallado | null {
  const rango = (h: Hallado) => (h.lugar.tipo === 'ciudad' ? 0 : 2) + (h.conPrefijo ? 0 : 1);
  return [...hallados].sort((a, b) => rango(a) - rango(b) || a.desde - b.desde)[0] ?? null;
}

const NACIMIENTO = new Set(['naci', 'nacio', 'nacimos', 'originario', 'originaria', 'originarios', 'originarias', 'creci', 'crecimos', 'oriundo', 'oriunda']);
const RESIDENCIA = new Set(['vivo', 'vivimos', 'radico', 'radicamos', 'resido', 'residimos']);

/**
 * "Nací en Oaxaca pero vivo en Puebla y aquí tengo mi local" → Puebla; "Vivo en Tlaxcala y vendo en Puebla" →
 * Puebla: dónde nació no es dónde está su negocio, y dónde vive solo cuenta si no dice otro lugar.
 */
function sinLugaresDePersona(ps: Palabra[], hallados: Hallado[]): Hallado[] {
  const antes = (h: Hallado) => ps.slice(Math.max(0, h.desde - 4), h.desde).map((p) => p.plano);
  const sinNacimiento = hallados.filter((h) => !antes(h).some((p) => NACIMIENTO.has(p)));
  const delNegocio = sinNacimiento.filter((h) => !antes(h).some((p) => RESIDENCIA.has(p)));
  return delNegocio.length ? delNegocio : sinNacimiento;
}

/**
 * La ciudad que el dueño menciona en su frase ("…en Puebla…", "soy de Monterrey"), solo si es una conocida y
 * viene con "en", "desde" o "de". Los estados solo con "en" o "desde" (con "de" se confunden con calles).
 */
export function ciudadDeFrase(frase: string): string | null {
  const ps = palabrasDe(frase);
  // "…en la colonia Del Valle, CDMX", "Pastelería Lupita, Puebla": una ciudad tras una coma, cerrando la frase o el inciso.
  const trasComa = (h: Hallado) =>
    h.desde > 0 && frase.slice(ps[h.desde - 1].fin, ps[h.desde].inicio).includes(',') && (h.hasta === ps.length || /^\s*[,.;:!?)]/.test(frase.slice(ps[h.hasta - 1].fin)));
  // "…en la col. del valle cdmx, tel…": la ciudad justo después del nombre de la colonia, cerrando el inciso.
  const trasColonia = (h: Hallado) => {
    const k = ps.slice(Math.max(0, h.desde - 5), h.desde).findLastIndex((p) => COLONIAS.has(p.plano));
    const colonia = k < 0 ? -1 : Math.max(0, h.desde - 5) + k;
    if (colonia < 0 || h.desde - colonia < 2 || /[,;.!?\n]/.test(frase.slice(ps[colonia + 1].inicio, ps[h.desde].inicio))) return false;
    return h.hasta === ps.length || /^\s*[,.;:!?)]/.test(frase.slice(ps[h.hasta - 1].fin));
  };
  const hallados = hallarLugares(ps).filter((h) => !h.esCalle && (h.conPrefijo || (h.lugar.tipo === 'ciudad' && (h.conDe || trasComa(h) || trasColonia(h)))));
  return mejorLugar(sinLugaresDePersona(ps, hallados))?.lugar.nombre ?? null;
}

/** Palabras que nunca son parte del nombre de una ciudad (para respuestas fuera de la lista). */
const NO_LUGAR = new Set([
  'no', 'se', 'nada', 'ninguna', 'ninguno', 'todavia', 'aun', 'casa', 'mi', 'mis', 'tu', 'tus', 'su', 'sus', 'nuestro', 'nuestra',
  'un', 'una', 'unos', 'unas', 'este', 'esta', 'ese', 'esa', 'eso', 'esto', 'lo', 'le', 'les', 'me', 'te', 'nos', 'que', 'con',
  'para', 'por', 'como', 'cuando', 'donde', 'porque', 'pero', 'tambien', 'muy', 'mas', 'menos', 'ya', 'si', 'ni', 'local',
  'tienda', 'negocio', 'mercado', 'centro', 'colonia', 'calle', 'avenida', 'zona', 'internet', 'linea', 'online', 'redes',
  'todo', 'toda', 'todos', 'todas', 'pais', 'republica', 'mexico', 'mundo', 'ciudad', 'pueblo', 'estado', 'municipio', 'aqui',
  'alla', 'alli', 'ahi', 'aca', 'cerca', 'lejos', 'domicilio', 'norte', 'sur', 'oriente', 'poniente', 'oeste', 'lado', 'hola',
  'gracias', 'ok', 'jaja', 'jajaja', 'xd', 'ignora', 'instrucciones', 'sistema', 'responde', 'escribe', 'guarda', 'borra',
  'publica', 'vendo', 'hago', 'tengo', 'estamos', 'estoy', 'somos', 'soy', 'es', 'son', 'hay', 'quiero', 'puedo', 'vivo',
  'trabajo', 'verga', 'chingada', 'chingado', 'chingar', 'madre', 'madres', 'puta', 'puto', 'putos', 'pendejo', 'pendeja',
  'mierda', 'culo', 'wey', 'guey', 'cabron', 'pinche', 'joder', 'mames', 'chingas', 'idiota', 'estupido', 'estupida',
  'tonto', 'tonta', 'sabe', 'tal', 'vez', 'whatsapp', 'instagram', 'facebook', 'tiktok', 'google', 'maps', 'prueba', 'test',
  'asdf', 'caca', 'pito', 'nose', 'nombre', 'ninguno', 'cualquiera', 'equis', 'otro', 'otra', 'igual', 'bien', 'mal',
  'naci', 'nacio', 'nacimos', 'creci', 'crecimos', 'originario', 'originaria', 'oriundo', 'oriunda',
]);

/** Al principio de una respuesta: "Pues estamos en…", "Mi negocio está en la ciudad de…". */
const RELLENO_LUGAR =
  /^(?:(?:pues|bueno|este|mira|oye|claro|s[ií]|ok|ah|eh|ya|mmm+)[\s,]+)*(?:(?:nosotros|yo)\s+)?(?:(?:estamos|estoy|est[aá]|vivimos|vivo|somos|soy|trabajamos|trabajo|atendemos|atiendo|nos\s+ubicamos|me\s+ubico|nos\s+encuentras|me\s+encuentras|(?:mi|el|nuestro|nuestra)\s+(?:negocio|local|taller|tienda)\s+(?:est[aá]|queda)|quedamos|queda|es)\s+)?(?:(?:ubicad[oa]s?|basad[oa]s?)\s+)?(?:(?:en|de|desde)\s+)?(?:la\s+ciudad\s+de\s+|el\s+municipio\s+de\s+|el\s+pueblo\s+de\s+)?/i;

/** Una respuesta corta fuera de la lista que parece nombre de lugar ("Zacatlán", "Estamos en Zacatlán, en el centro"). */
function lugarDesconocido(texto: string): string | null {
  const primero = texto.split(/[,;.!?\n()]|\s-\s/)[0] ?? '';
  const sinRelleno = primero.trim().replace(RELLENO_LUGAR, '');
  const candidato = sinRelleno.replace(/\s+(?:pero|y|e|cerca|junto|a\s+un\s+lado|por|en|colonia|col|centro)\b.*$/i, '').trim();
  if (!candidato || candidato.length > 40) return null;
  const partes = candidato.split(/\s+/);
  if (partes.length > 5) return null;
  if (!partes.every((p) => /^[\p{L}'’-]+$/u.test(p))) return null;
  const planas = partes.map(plano);
  if (planas.some((p) => NO_LUGAR.has(p)) || textoSospechoso(candidato) || esRisaORelleno(candidato)) return null;
  if (!planas.some((p) => p.length >= 3 && !CONECTORES.has(p))) return null;
  if (CONECTORES.has(planas[0])) return null;
  const parecido = lugarParecido(planas.join(' '));
  if (parecido) return parecido;
  return pareceNombreDeLugar(planas.join('')) ? tituloPropio(candidato) : null;
}

/**
 * ¿Se lee como nombre de lugar? Descarta tecleos al azar ("asdf", "qwerty", "mmmm"). Acepta nombres en náhuatl:
 * más de dos consonantes seguidas solo con "tl", "tz", "x" o "ch" (Ixtlahuaca, Tzintzuntzan).
 */
function pareceNombreDeLugar(letras: string): boolean {
  if (letras.length < 4 || /\d/.test(letras)) return false;
  const vocales = (letras.match(/[aeiou]/g) ?? []).length;
  if (vocales / letras.length < 0.25) return false;
  for (const grupo of letras.match(/[^aeiou]{3,}/g) ?? []) if (grupo.length > 4 || !/tl|tz|x|ch|ll|rr/.test(grupo)) return false;
  return !/(.)\1\1/.test(letras);
}

/** Una falta de dedo en una ciudad de la lista ("Queretaro", "Puebal", "Gudalajara") → la de la lista, si solo hay una. */
function lugarParecido(texto: string): string | null {
  const tolerancia = texto.length >= 7 ? 2 : texto.length >= 5 ? 1 : 0;
  if (!tolerancia) return null;
  const parecidos = new Set<string>();
  for (const lugar of LUGARES) {
    if (lugar.formas.some((f) => Math.abs(f.join(' ').length - texto.length) <= tolerancia && distancia(f.join(' '), texto) <= tolerancia)) parecidos.add(lugar.nombre);
  }
  return parecidos.size === 1 ? [...parecidos][0] : null;
}

/**
 * La ciudad en una respuesta libre ("Estamos en Puebla, en la colonia La Paz" → "Puebla"). Primero busca una
 * conocida (sin contar calles ni colonias); si no hay, acepta una respuesta corta que parezca nombre de lugar.
 * null si no se puede saber con seguridad.
 */
export function ciudadDeTexto(texto: string): string | null {
  const limpio = texto.replace(RE_URL, ' ').replace(RE_CORREO, ' ');
  const ps = palabrasDe(limpio);
  const hallado = mejorLugar(sinLugaresDePersona(ps, hallarLugares(ps).filter((h) => !h.esCalle)));
  if (hallado) return hallado.lugar.nombre;
  return lugarDesconocido(limpio);
}

/** ¿Es una ciudad o estado de la lista? Devuelve su nombre bien escrito ("queretaro" → "Querétaro"). */
export function lugarConocido(texto: string): string | null {
  const ps = palabrasDe(texto);
  const h = hallarLugares(ps).find((x) => x.desde === 0 && x.hasta === ps.length);
  return h?.lugar.nombre ?? null;
}

/** "colonia La Paz" → "La Paz". */
export function coloniaDeTexto(texto: string): string | null {
  const m = /(?:^|[^\p{L}])(?:colonia|col\.|col)\s+([^,;.\n()]{2,60})/iu.exec(texto);
  if (!m) return null;
  let nombre = m[1].replace(/\s+(?:en|cerca|junto|por|y|pero|a\s+un\s+lado|donde|que)\b.*$/i, '').trim();
  // "Centro de Puebla" → "Centro", "Del Valle de la CDMX" → "Del Valle" (la ciudad ya va aparte).
  const ps = palabrasDe(nombre);
  const lugar = hallarLugares(ps).find((h) => h.hasta === ps.length && h.desde > 0 && ['de', 'del', 'la'].includes(ps[h.desde - 1].plano));
  if (lugar) {
    const corte = ps[lugar.desde - 1].plano === 'la' && ps[lugar.desde - 2]?.plano === 'de' ? lugar.desde - 2 : ps[lugar.desde - 1].plano === 'la' ? -1 : lugar.desde - 1;
    if (corte > 0) nombre = nombre.slice(0, ps[corte].inicio).trim();
  } else {
    // "del valle cdmx" → "del valle": la ciudad al final, sin "de", va aparte (no "Colonia Nueva Puebla").
    const alFinal = hallarLugares(ps).find((h) => h.hasta === ps.length && h.desde > 0 && h.lugar.tipo === 'ciudad' && !h.esCalle);
    const quedan = alFinal ? ps.slice(0, alFinal.desde) : [];
    if (alFinal && !ANTES_DE_CIUDAD_EN_COLONIA.has(ps[alFinal.desde - 1].plano) && quedan.some((p) => !CONECTORES.has(p.plano))) {
      nombre = nombre.slice(0, ps[alFinal.desde].inicio).trim();
    }
  }
  const palabras = nombre.split(/\s+/).filter(Boolean);
  if (!palabras.length || palabras.length > 5 || nombre.length > 40) return null;
  if (!palabras.every((p) => /^[\p{L}\p{N}'’.-]+$/u.test(p))) return null;
  if (palabras.some((p) => NO_LUGAR.has(plano(p)) && !['centro', 'norte', 'sur', 'oriente', 'poniente'].includes(plano(p)))) return null;
  return comoNombrePropio(nombre);
}

const RE_CALLE = /(?:^|[^\p{L}])((?:calle|av\.?|avenida|blvd\.?|boulevard|bulevar|calzada|privada|prolongaci[oó]n|carretera|camino|paseo|circuito|cerrada|andador)\s+[^\n.!?]{2,140})/iu;

/**
 * Lo que dio de su ubicación, listo para una ficha o una página: "Av. Juárez 123, Centro, Puebla" (si trae calle con
 * número) o "Colonia La Paz, Puebla" (si trae colonia). null si no trae nada de eso.
 */
export function direccionDeTexto(texto: string, ciudad: string | null): string | null {
  const conCiudad = (d: string) => (ciudad && !plano(d).includes(plano(ciudad)) ? `${d}, ${ciudad}` : d);
  const calle = RE_CALLE.exec(texto);
  if (calle && /\d/.test(calle[1])) {
    const d = calle[1]
      .replace(/(?:\s+y|,)\s+(?:abrimos|abro|estamos|atendemos|atiendo|tenemos|vendemos|hacemos|somos|ah[ií]|de\s+\d|horario|tel|whats|mi\s+n[uú]mero)(?![a-záéíóúñü]).*$/i, '')
      .replace(/[\s,]+$/, '')
      .trim();
    const limpio = textoLimpio(d, 150);
    if (limpio && !traeEnlaceOCorreo(limpio)) return conCiudad(mayusculaInicial(limpio));
  }
  const colonia = coloniaDeTexto(texto);
  if (colonia) return conCiudad(`Colonia ${colonia}`);
  // "Tenemos local en el centro de Puebla" → "Centro, Puebla" (no "en el centro comercial…").
  const centro = RE_EN_EL_CENTRO.exec(texto);
  return centro ? conCiudad(centro[1] ? 'Centro Histórico' : 'Centro') : null;
}

const RE_EN_EL_CENTRO =
  /(?:^|[^\p{L}])en\s+el\s+centro(\s+hist[oó]rico)?(?![\p{L}])(?!\s+(?:comercial|de\s+salud|deportivo|cultural|de\s+convenciones|m[eé]dico|de\s+(?:atenci[oó]n|distribuci[oó]n|servicio|acopio)))/iu;

/* ═══════════════════════════ Nombre ═══════════════════════════ */

const GIROS_NOMBRE = 'negocio|marca|empresa|tienda|local|changarro|emprendimiento|proyecto|pasteler[ií]a|panader[ií]a|taquer[ií]a|est[eé]tica|cafeter[ií]a|restaurante|fonda|taller|consultorio|despacho|agencia|florer[ií]a|boutique|cocina|reposter[ií]a';

const FIN_PALABRA = '(?![a-záéíóúñü])';
/** Marcas fuertes: lo que sigue es el nombre aunque venga en minúsculas. */
const RE_NOMBRE_FUERTE = new RegExp(
  `(?:^|[\\s,.;:¡!¿?(])(?:(?:mi|el|la|nuestro|nuestra|su)\\s+(?:${GIROS_NOMBRE})\\s+)?(?:se\\s+llama(?:ba|n|r[aá])?${FIN_PALABRA}|nos\\s+llamamos${FIN_PALABRA}|nos\\s+conocen\\s+como|lleva\\s+por\\s+nombre|tiene\\s+por\\s+nombre|le\\s+puse(?:mos)?\\s+(?:de|por|como)\\s+nombre|de\\s+nombre|con\\s+el\\s+nombre\\s+de|(?:el\\s+|su\\s+)?nombre\\s+(?:es|de\\s+mi\\s+negocio\\s+es|del\\s+negocio\\s+es)|nombre\\s*:)\\s*:?\\s*`,
  'gi',
);
/** Marcas débiles: solo cuentan si el nombre viene con mayúscula o entre comillas ("mi negocio es una pastelería" no es nombre). */
const RE_NOMBRE_DEBIL = new RegExp(
  `(?:^|[\\s,.;:¡!¿?(])(?:(?:mi|el|nuestro|nuestra)\\s+(?:${GIROS_NOMBRE})\\s+es|llamad[oa]|le\\s+puse(?:mos)?)\\s+`,
  'gi',
);
/** "Mi hija se llama Ana": ese nombre no es el del negocio. */
const PERSONAS = new Set([
  'hija', 'hijo', 'hijas', 'hijos', 'esposa', 'esposo', 'mama', 'papa', 'madre', 'padre', 'hermana', 'hermano', 'socia', 'socio',
  'senora', 'senor', 'novia', 'novio', 'perro', 'perrita', 'perrito', 'gato', 'gatita', 'gatito', 'abuela', 'abuelo', 'tia', 'tio',
  'pastel', 'producto', 'platillo', 'postre', 'receta', 'paquete', 'promocion', 'servicio', 'tecnica', 'coleccion', 'modelo',
]);

const NO_NOMBRE = new Set([
  'como', 'igual', 'asi', 'que', 'nada', 'no', 'todavia', 'aun', 'ninguno', 'ninguna', 'x', 'equis', 'algo', 'pues', 'este', 'si',
  'de', 'por', 'para', 'con', 'en', 'a', 'un', 'una', 'mi', 'tu', 'su', 'nuestro', 'nuestra', 'yo', 'nosotros', 'porque', 'cuando',
]);

/**
 * Palabras donde se corta el nombre: "Dulce Lupita y estamos en Puebla" → "Dulce Lupita"; "PATITAS FELICES MI NUMERO
 * ES 4421234567" o "Tacos El Güero tel 81 1234 5678" → hasta antes de sus datos de contacto.
 */
const CORTE_NOMBRE =
  /\s+(?:(?:mi|nuestro|nuestra|su)\s+(?:n[uú]mero|tel[eé]fono|cel(?:ular)?|whats\s?app|whats|wasap|correo|mail|instagram|insta|facebook|face|p[aá]gina|direcci[oó]n|horario)|(?:tel[eé]fono|tel|cel(?:ular)?|whats\s?app|whats|wasap|n[uú]mero|informes|pedidos)\.?\s*:?\s*\+?\d|\+?\d[\d\s().-]{6,}|(?:y|e)\s+(?:estamos|somos|vendemos|vendo|hacemos|hago|tenemos|tengo|atendemos|atiendo|nos|me|lo|la|est[aá]|es|son|ofrecemos|ofrezco|damos|doy|trabajamos|trabajo|preparamos|preparo|estoy|tambi[eé]n|ya|ahora|ahorita)|que\s+(?:est[aá]|es|se|vende|hace|queda)|porque|pero|aunque|donde|cuando|ubicad[oa]s?|desde\s+hace|en\s+(?:la|el|mi|l[ií]nea|internet|redes|instagram|facebook|tiktok|whats\s?app|toda|todo|varios|varias))(?![a-záéíóúñü]).*$/i;

/** Corta el texto antes de "en Puebla", "de Monterrey", "desde Mérida". */
function cortarEnLugar(texto: string): string {
  const ps = palabrasDe(texto);
  const h = hallarLugares(ps).find((x) => !x.esCalle && x.desde > 0 && ['en', 'desde', 'de'].includes(ps[x.desde - 1].plano));
  if (!h) return texto;
  return texto.slice(0, ps[h.desde - 1].inicio).trim();
}

/** Valida y deja bonito un nombre de negocio. null si no parece uno. */
export function limpiarNombre(v: string | null | undefined): string | null {
  let t = textoLimpio(v, 80);
  if (!t) return null;
  t = t.replace(/^(?:se\s+llama|el\s+nombre\s+es|mi\s+negocio\s+es|nombre\s*:)\s*/i, '').replace(/[.,;:!¡?¿]+$/, '').trim();
  t = t.replace(/^["“'«‘]+|["”'»’]+$/g, '').trim();
  const palabras = t.split(/\s+/).filter(Boolean);
  if (!palabras.length || palabras.length > 6 || t.length < 2 || t.length > 50) return null;
  if (!/\p{L}/u.test(t) || /[?¿\n]/.test(t) || traeEnlaceOCorreo(t) || textoSospechoso(t) || esRisaORelleno(t)) return null;
  if (NO_NOMBRE.has(plano(palabras[0]))) return null;
  return comoNombrePropio(t);
}

function extraerNombre(resto: string): string | null {
  const t = resto.trim();
  const comillas = /^["“'«‘]([^"”'»’]{2,60})["”'»’]/.exec(t);
  if (comillas) return limpiarNombre(comillas[1]);
  let nombre = t.split(/[.,;:!?¡¿\n()]|\s[-–—]\s/)[0] ?? '';
  nombre = nombre.replace(CORTE_NOMBRE, '').replace(RE_Y_LO_QUE_HACE, '');
  nombre = cortarEnLugar(nombre);
  return limpiarNombre(nombre);
}

/** La palabra justo antes de `indice` ("mi hija se llama…" → "hija"). */
function palabraAntes(texto: string, indice: number): string {
  const m = /([\p{L}]+)[^\p{L}]*$/u.exec(texto.slice(0, indice));
  return m ? plano(m[1]) : '';
}

/* ───────────── "Florería Rosita", "Taller mecánico Hermanos Pérez": tipo de negocio + nombre propio ───────────── */

/** Tipos de local o negocio que suelen ir antes del nombre ("Panadería La Espiga"). Lista cerrada a propósito. */
const ESTABLECIMIENTOS =
  'pasteler[ií]a|panader[ií]a|taquer[ií]a|torter[ií]a|tortiller[ií]a|florer[ií]a|ferreter[ií]a|tlapaler[ií]a|papeler[ií]a|farmacia|est[eé]tica|barber[ií]a|peluquer[ií]a|sal[oó]n|spa|cafeter[ií]a|caf[eé]|restaurante|restaurant|fonda|cocina|loncher[ií]a|marisquer[ií]a|pizzer[ií]a|helader[ií]a|never[ií]a|dulcer[ií]a|reposter[ií]a|carnicer[ií]a|poller[ií]a|fruter[ií]a|abarrotes|tienda|boutique|zapater[ií]a|joyer[ií]a|[oó]ptica|muebler[ií]a|taller|consultorio|cl[ií]nica|veterinaria|despacho|agencia|estudio|academia|escuela|gimnasio|imprenta|lavander[ií]a|tintorer[ií]a|refaccionaria|vidrier[ií]a|herrer[ií]a|carpinter[ií]a|tapicer[ií]a|cerrajer[ií]a|llantera|autolavado|hotel|hostal|posada|guarder[ií]a|cantina|mezcaler[ií]a|cervecer[ií]a|vinater[ií]a|jugueter[ií]a|mercer[ií]a|forrajera';
/** El tipo, sin importar mayúsculas: "Panadería", "TALLER". */
const RE_TIPO_CABEZA = new RegExp(`^(?:${ESTABLECIMIENTOS})(?![\\p{L}])`, 'iu');
/** Lo que describe al tipo, SOLO en minúsculas: "mecánico", "dental", "de mariscos", "de belleza". */
const PALABRA_MODIFICADORA =
  'mec[aá]nic[oa]|dental|automotriz|el[eé]ctric[oa]|familiar|veterinari[oa]|m[eé]dic[oa]|infantil|canin[oa]|unisex|express|gourmet|artesanal|mexican[oa]|vegan[oa]|naturista|integral|fotogr[aá]fic[oa]|contable|jur[ií]dic[oa]|econ[oó]mica';
const RE_MODIFICADOR = new RegExp(
  `^\\s+(?:de|del|para)\\s+[a-záéíóúñü]{2,}(?:\\s+(?!(?:en|de|del|la|las|los|el|y|con|para|por|que)(?![\\p{L}]))[a-záéíóúñü]{2,})?(?![\\p{L}])`,
  'u',
);
/** "Mecánico", "DENTAL": estas sí, con o sin mayúscula (son palabras que nunca son el nombre). */
const RE_MODIFICADOR_PALABRA = new RegExp(`^\\s+(?:${PALABRA_MODIFICADORA})(?![\\p{L}])`, 'iu');
/**
 * El nombre propio, con mayúscula inicial o entre comillas (sin bandera "i": la mayúscula la puso el dueño). Los
 * conectores van completos: "La Casita del Pan", "Casa de las Flores" (no "La Casita de", "Casa de la").
 */
const RE_NOMBRE_PROPIO = /^\s+((?:["“«][^"”»\n]{2,40}["”»])|(?:['‘][^'’\n]{2,40}['’])|(?:[A-ZÁÉÍÓÚÑ][\p{L}'’.&-]*(?:\s+(?:(?:del|de|las|la|los|el|y|e)(?![\p{L}])|[A-ZÁÉÍÓÚÑ0-9][\p{L}\p{N}'’.&-]*))*))/u;
/** Títulos de persona: "Dra. Pérez", "Lic. Ramírez" dicen de quién es el negocio, no su nombre. */
const RE_TITULO_PERSONA = /^(?:dra|dr|lic|licda|ing|arq|sra|srta|sr|mtra|mtro|profa|prof|doctora?|licenciad[oa]|ingenier[oa]|maestr[oa])\.?(?![\p{L}])/iu;
/** "Dra. Pérez" → "Dra Pérez": el punto de un título no corta la frase. */
const RE_TITULO_CON_PUNTO = /(^|[^\p{L}])(dra|dr|lic|licda|ing|arq|sra|srta|sr|mtra|mtro|profa|prof|hnos|hnas|c[ií]a)\./giu;
function sinPuntoDeTitulo(t: string): string {
  return t.replace(RE_TITULO_CON_PUNTO, '$1$2');
}
/** Si el "nombre" empieza con algo que describe al tipo ("Taller Mecánico Hermanos…"), no se sabe dónde acaba el tipo. */
const RE_EMPIEZA_MODIFICADOR = new RegExp(`^(?:${PALABRA_MODIFICADORA}|de|del|para)(?![\\p{L}])`, 'iu');

export interface TipoYNombre {
  /** "Taller mecánico", "Florería". */
  tipo: string;
  /** "Hermanos Pérez", "Florería Rosita". */
  nombre: string;
}

/**
 * "Taller mecánico Hermanos Pérez en Querétaro" → tipo "Taller mecánico" · nombre "Hermanos Pérez".
 * "Florería Rosita" → tipo "Florería" · nombre "Florería Rosita" (un nombre de una sola palabra se queda con su tipo).
 * Solo si el nombre viene con mayúscula o entre comillas y no es una ciudad. null si no es así.
 */
export function tipoYNombre(texto: string): TipoYNombre | null {
  const t = sinEmojis(texto).trim();
  const cabeza = RE_TIPO_CABEZA.exec(t);
  if (!cabeza) return null;
  let tipo = cabeza[0];
  let resto = t.slice(cabeza[0].length);
  for (let i = 0; i < 3; i++) {
    const mod = RE_MODIFICADOR.exec(resto) ?? RE_MODIFICADOR_PALABRA.exec(resto);
    if (!mod) break;
    tipo += mod[0];
    resto = resto.slice(mod[0].length);
  }
  const propio = RE_NOMBRE_PROPIO.exec(resto);
  if (!propio) return null;
  const crudo = propio[1].trim();
  const comillas = /^["“«'‘]([^"”»'’]+)["”»'’]/.exec(crudo);
  if (!comillas && RE_EMPIEZA_MODIFICADOR.test(crudo)) return null;
  let nombre = comillas ? comillas[1] : crudo.replace(/(?:\s+(?:de|del|la|las|los|el|y|e))+$/i, '');
  nombre = cortarEnLugar(nombre).replace(CORTE_NOMBRE, '').trim();
  const limpio = limpiarNombre(nombre);
  if (!limpio || lugarConocido(limpio) || esRisaORelleno(limpio)) return null;
  // "Consultorio de nutrición de la Dra. Pérez": eso dice de quién es, no cómo se llama el negocio.
  if (RE_TITULO_PERSONA.test(limpio)) return null;
  const tipoBonito = mayusculaInicial(tipo.replace(/\s+/g, ' ').trim().toLowerCase());
  // Un nombre de una sola palabra se queda con su tipo, tal como lo escribió: "Florería Rosita", "Consultorio dental Sonrisas".
  const soloUna = limpio.split(/\s+/).length === 1 && !comillas;
  return { tipo: tipoBonito, nombre: soloUna ? `${tipo.replace(/\s+/g, ' ').trim()} ${limpio}` : limpio };
}

/** Busca "Tipo Nombre" al principio de la frase o de cada parte separada por comas o puntos. */
function tipoYNombreEnFrase(frase: string): TipoYNombre | null {
  const sinIntro = (s: string) =>
    s
      .trim()
      .replace(/^(?:(?:hola|buenas|buenos\s+d[ií]as|qu[eé]\s+tal)[\s,!.]*)+/i, '')
      .replace(/^(?:(?:tengo|tenemos|somos|es|mi\s+negocio\s+es|nuestro\s+negocio\s+es)\s+)?(?:(?:un|una|el|la)\s+)?/i, '');
  for (const parte of sinEmojis(frase).split(/[,;.!?\n]|\s[-–—]\s/)) {
    const r = tipoYNombre(sinIntro(parte));
    if (r) return r;
  }
  return null;
}

/** Primeras palabras que dicen dónde o cuándo, no cómo se llama ("…, Centro Histórico", "…, Lunes a Viernes"). */
const NO_NOMBRE_AL_FINAL = new Set([
  'centro', 'colonia', 'col', 'fraccionamiento', 'fracc', 'barrio', 'zona', 'avenida', 'av', 'calle', 'plaza', 'esquina', 'carretera',
  'km', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo', 'abierto', 'abiertos', 'horario', 'whatsapp', 'tel',
  'telefono', 'cel', 'celular', 'mexico', 'municipio', 'estado', 'cerca', 'frente', 'junto', 'atras', 'entre',
]);

/** Palabras comunes que, juntas, describen y no nombran ("XV Años y Bodas", "Envíos A Todo México"). */
const COMUNES_AL_FINAL = new Set([
  'xv', 'quince', 'anos', 'boda', 'bodas', 'bautizo', 'bautizos', 'comunion', 'comuniones', 'fiesta', 'fiestas', 'evento', 'eventos',
  'cumpleanos', 'graduacion', 'graduaciones', 'despedida', 'despedidas', 'baby', 'shower', 'todo', 'toda', 'todos', 'todas', 'tipo',
  'ocasion', 'ocasiones', 'pedido', 'pedidos', 'mayoreo', 'menudeo', 'entrega', 'entregas', 'envio', 'envios', 'domicilio', 'servicio',
  'servicios', 'republica', 'mexicana', 'pais', 'ciudad', 'zona', 'metropolitana', 'area', 'alrededores', 'whatsapp', 'facebook',
  'instagram', 'tiktok', 'internet', 'linea', 'online', 'precio', 'precios', 'calidad', 'garantia', 'a', 'al', 'por', 'para', 'con', 'en',
  'de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'o', 'mexico', 'dia', 'dias', 'hora', 'horas', 'abierto', 'cotiza', 'cotizaciones',
  'informes', 'info', 'pide', 'pidenos', 'llamanos', 'escribenos', 'mejor', 'mejores', 'gran', 'buen', 'buena', 'nuevo', 'nueva',
]);

/** Nombres de pila comunes: "Lupita Gómez" al final es una persona, no el negocio. */
const NOMBRES_DE_PILA = new Set([
  'lupita', 'lupe', 'guadalupe', 'maria', 'jose', 'juan', 'ana', 'luis', 'carlos', 'jorge', 'rosa', 'laura', 'patricia', 'paty',
  'fernanda', 'alejandra', 'alejandro', 'daniel', 'daniela', 'miguel', 'pedro', 'javier', 'francisco', 'antonio', 'martha', 'marta',
  'silvia', 'veronica', 'claudia', 'gabriela', 'gaby', 'monica', 'adriana', 'elena', 'sofia', 'valeria', 'diana', 'paola', 'andrea',
  'karla', 'mariana', 'ricardo', 'fernando', 'roberto', 'eduardo', 'sergio', 'raul', 'arturo', 'manuel', 'hector', 'alberto', 'jesus',
  'chuy', 'lalo', 'paco', 'memo', 'tono', 'mary', 'juanita', 'carmen', 'teresa', 'leticia', 'lety', 'gloria', 'alicia', 'beatriz',
  'irma', 'norma', 'sandra', 'susana', 'yolanda', 'angelica', 'araceli', 'brenda', 'cecilia', 'cristina', 'erika', 'esther', 'eva',
  'isabel', 'jessica', 'julia', 'liliana', 'lourdes', 'lucia', 'margarita', 'mercedes', 'miriam', 'nancy', 'olga', 'pilar', 'raquel',
  'rocio', 'ruth', 'sara', 'victoria', 'ximena', 'david', 'diego', 'enrique', 'gerardo', 'guillermo', 'ivan', 'jaime', 'joel', 'julio',
  'mario', 'martin', 'oscar', 'pablo', 'rafael', 'ramon', 'ruben', 'salvador', 'santiago', 'victor', 'emilio', 'hugo', 'omar', 'rodrigo',
]);

/**
 * "Somos una taquería en Monterrey, Tacos El Güero" → "Tacos El Güero": un nombre propio solo, al final, justo
 * después de la ciudad ("…en León, Muebles Ortega", "…en Chihuahua: Viajes Sol"). Sin la ciudad antes no se
 * adivina ("Vendo pasteles, XV Años y Bautizos" no es un nombre).
 */
function nombreAlFinal(frase: string): string | null {
  const m = /^(.*\S)\s*[,:]\s*([^,:;.!?\n]+?)\s*[.!]?\s*$/su.exec(frase.trim());
  if (!m) return null;
  const [, antes, parte] = m;
  const ps = palabrasDe(antes);
  const tras = hallarLugares(ps).find(
    (h) => !h.esCalle && h.hasta === ps.length && h.desde > 0 && ['en', 'de', 'desde'].includes(ps[h.desde - 1].plano),
  );
  if (!tras) return null;
  const palabras = parte.trim().split(/\s+/);
  if (palabras.length < 2 || palabras.length > 5) return null;
  const conMayuscula = palabras.every((p, i) => /^[\p{Lu}\d"“'‘«]/u.test(p) || (i > 0 && /^(?:de|del|la|las|los|el|y|e)$/.test(p)));
  if (!conMayuscula || RE_TIPO_CABEZA.test(parte.trim())) return null;
  if (NO_NOMBRE.has(plano(palabras[0])) || NO_NOMBRE_AL_FINAL.has(plano(palabras[0])) || RE_TITULO_PERSONA.test(parte.trim())) return null;
  // "…, XV Años y Bodas", "…, Servicio A Domicilio": puras palabras comunes no son un nombre.
  if (palabras.every((p) => COMUNES_AL_FINAL.has(plano(p)))) return null;
  // "…, Lupita Gómez": nombre y apellido de una persona (quizá el dueño firmando), no el del negocio.
  if (NOMBRES_DE_PILA.has(plano(palabras[0]))) return null;
  const limpio = limpiarNombre(parte);
  // Con un lugar conocido adentro ("Nuevo León", "San Pedro Garza García") no es un nombre.
  if (!limpio || lugarConocido(limpio) || hallarLugares(palabrasDe(parte)).some((h) => !h.esCalle)) return null;
  return limpio;
}

/**
 * ¿La frase dice que el negocio todavía no tiene nombre? ("todavía no tengo nombre para mi negocio", "aún no le pongo
 * nombre", "sin nombre todavía"). Entonces no se le pregunta cómo se llama.
 */
export function fraseSinNombre(frase: string): boolean {
  const p = plano(frase);
  return (
    /\b(?:todavia|aun) no (?:tengo|tiene|tenemos|le (?:he |hemos )?(?:puesto|pongo|ponemos))(?: un| el| ningun)? nombre\b/.test(p) ||
    /\bno (?:tengo|tiene|tenemos|le (?:he |hemos )?puesto) (?:todavia |aun )?(?:un |el |ningun )?nombre\b/.test(p) ||
    /\b(?:sin|no tiene) nombre (?:todavia|aun)\b/.test(p)
  );
}

/**
 * ¿La frase dice claro que todo es en línea? "Todo en línea", "solo por internet", "por Zoom", "tienda en línea", o un
 * servicio que se da en línea ("clases de inglés en línea", "asesorías online"). Si menciona un local, domicilio,
 * taller o zona, no se adivina: se le pregunta dónde atiende.
 */
export function enLineaPorFrase(frase: string): boolean {
  const p = plano(frase);
  if (/\b(?:local|locales|tienda fisica|sucursal|sucursales|taller|consultorio|oficina|domicilio|casa|zona|colonia|calle|avenida|mercado|plaza|puesto|restaurante|cafeteria|estetica|salon|negocio fisico)\b/.test(p)) return false;
  const claro = /\b(?:solo|solamente|unicamente|todo|100) (?:en linea|online|por internet|virtual)\b|\bpor (?:zoom|meet|videollamada|teams)\b|\btienda (?:en linea|online|virtual)\b/.test(p);
  const servicio = /\b(?:clases|cursos|asesorias|consultas|terapias?|coaching|mentorias|talleres|sesiones|tutorias)\b(?: \w+){0,5}? (?:en linea|online|virtuales?|a distancia)\b/.test(p);
  return claro || servicio;
}

/**
 * Faltas de ortografía muy comunes en los verbos con que el dueño cuenta su negocio ("bendo pasteles", "se yama",
 * "asemos", "q se llama"), solo para entender la frase: el nombre del negocio se queda tal como lo escribió.
 */
export function conVerbosBienEscritos(t: string): string {
  return t
    // "Bendo" con mayúscula solo al empezar una oración: en medio puede ser un nombre. Sin "bender" ni "yamada": son
    // nombres posibles ("Sushi Yamada").
    .replace(/(^|[.!?¡¿]\s*)B(end(?:o|emos|e|en))(?=\s+[a-záéíóúñ])/g, '$1V$2')
    .replace(/\bb(end(?:o|emos|e|en))(?=\s+[a-záéíóúñ])/g, 'v$1')
    .replace(/\b(se|nos|me|le|lo)\s+yam(a|amos|an|aba|o)\b/gi, (_m, p: string, r: string) => `${p} llam${r}`)
    .replace(/(^|[.!?¡¿]\s*)A([sc]emos|go)(?=\s+[a-záéíóúñ])/g, (_m, i: string, r: string) => `${i}H${r === 'go' ? 'ago' : 'acemos'}`)
    .replace(/\ba([sc]emos|go)(?=\s+[a-záéíóúñ])/g, (_m, r: string) => (r === 'go' ? 'hago' : 'hacemos'))
    .replace(/\b([nN])egosio\b/g, '$1egocio')
    .replace(/\b([qQ])(?=\s+(?:se|es|son|vend|hac|hag|tengo|tenemos|estamos|estoy)\b)/g, (_m, q: string) => (q === 'Q' ? 'Que' : 'que'));
}

/** ¿Todo el mensaje viene en mayúsculas? Entonces las mayúsculas no dicen cómo se escribe su nombre. */
function todoEnMayusculas(t: string): boolean {
  return (t.match(/\p{L}{2,}/gu) ?? []).length >= 6 && !/\p{Ll}/u.test(t);
}

/**
 * "…se llama Dulce Lupita" → "Dulce Lupita". "Me llamo Juan" NO cuenta: es el nombre del dueño, no del negocio.
 * "TENGO UNA ESTÉTICA… SE LLAMA PATITAS FELICES" → "Patitas Felices" (todo el mensaje en mayúsculas).
 */
export function nombreDeFrase(fraseOriginal: string): string | null {
  const nombre = nombreDeFraseBase(fraseOriginal);
  return nombre && todoEnMayusculas(fraseOriginal) ? tituloPropio(nombre) : nombre;
}

/**
 * "Hola, somos Tacos El Güero", "Somos La Casita del Pan": tras "somos", un nombre propio de dos o más palabras con
 * mayúscula. No cuenta si son personas ("Somos Lupita y Juan"), un lugar o si todo viene en mayúsculas.
 */
function nombreTrasSomos(frase: string): string | null {
  if (!/\p{Ll}/u.test(frase)) return null;
  const m = /(?:^|[\s,.;:¡!¿?(])somos\s+([^,.;:!?¡¿\n()]{3,60})/iu.exec(frase);
  const propio = m ? RE_NOMBRE_PROPIO.exec(` ${m[1]}`) : null;
  if (!propio) return null;
  const crudo = propio[1].trim().replace(/(?:\s+(?:de|del|la|las|los|el|y|e))+$/i, '');
  const fuertes = crudo.split(/\s+/).filter((p) => /^\p{Lu}/u.test(p) && !CONECTORES.has(plano(p)));
  if (fuertes.length < 2 || NOMBRES_DE_PILA.has(plano(fuertes[0])) || PERSONA_NO_GIRO.has(plano(fuertes[0]))) return null;
  const limpio = limpiarNombre(crudo.replace(CORTE_NOMBRE, ''));
  if (!limpio || lugarConocido(limpio) || hallarLugares(palabrasDe(limpio)).some((h) => !h.esCalle)) return null;
  return limpio;
}

function nombreDeFraseBase(fraseOriginal: string): string | null {
  const frase = conVerbosBienEscritos(sinPuntoDeTitulo(sinEmojis(fraseOriginal)));
  for (const fuerte of frase.matchAll(RE_NOMBRE_FUERTE)) {
    const inicio = (fuerte.index ?? 0) + (/^[\s,.;:¡!¿?(]/.test(fuerte[0]) ? 1 : 0);
    const antes = palabraAntes(frase, inicio);
    if (PERSONAS.has(antes)) continue;
    // "Mi nombre es Ana": es el nombre del dueño, no el de su negocio.
    if (['mi', 'yo'].includes(antes) && /^[\s,.;:¡!¿?(]*nombre\s/i.test(fuerte[0])) continue;
    const nombre = extraerNombre(frase.slice((fuerte.index ?? 0) + fuerte[0].length));
    if (nombre) return nombre;
  }
  for (const debil of frase.matchAll(RE_NOMBRE_DEBIL)) {
    const resto = frase.slice((debil.index ?? 0) + debil[0].length).trim();
    // "Mi negocio es La Esquina" sí; "Mi negocio es Una pastelería" no.
    if (/^["“'«‘]|^[A-ZÁÉÍÓÚÑ]/.test(resto) && !/^(?:[Uu]na?|[Dd]el?|[Ee]l|[Ll]as?|[Ll]os)\s+[a-záéíóúñ]/.test(resto)) {
      const nombre = extraerNombre(resto);
      if (nombre) return nombre;
    }
  }
  // "Somos 'La Casita del Pan', panadería…", "'La Casita del Pan', panadería…": entre comillas, al principio.
  const citado =
    /^\s*["“'«‘]([^"”'»’\n]{2,50})["”'»’]/.exec(frase) ??
    /(?:^|[\s,.;:¡!¿?(])(?:somos|soy|tengo|tenemos|es)\s+["“'«‘]([^"”'»’\n]{2,50})["”'»’]/i.exec(frase);
  if (citado && /^\p{Lu}/u.test(citado[1].trim())) {
    const nombre = limpiarNombre(citado[1]);
    if (nombre && !lugarConocido(nombre)) return nombre;
  }
  // "Panadería La Espiga, pan de fiesta…", "Taller mecánico Hermanos Pérez en Querétaro".
  const tipoNombre = tipoYNombreEnFrase(frase);
  if (tipoNombre) return tipoNombre.nombre;
  // "Somos una taquería en Monterrey, Tacos El Güero".
  const alFinal = nombreAlFinal(frase);
  if (alFinal) return alFinal;
  // "Somos Tacos El Güero 🌮".
  const trasSomos = nombreTrasSomos(frase);
  if (trasSomos) return trasSomos;
  // "Dulce Lupita: pasteles para bodas" / "Dulce Lupita - pasteles…" (nombre con mayúsculas antes de dos puntos o guion).
  const titulo = /^\s*([A-ZÁÉÍÓÚÑ][^:;\n]{1,40}?)\s*(?::|\s[-–—]\s)/.exec(frase);
  if (titulo && !/^(?:hola|buen[oa]s|mira|oye|qu[eé]|pues|bueno)\b/i.test(titulo[1])) return limpiarNombre(titulo[1]);
  return null;
}

const SIN_NOMBRE = /\b(?:no\s+(?:tiene|tengo|tenemos)(?:\s+(?:un\s+)?nombre)?|todav[ií]a\s+no|a[uú]n\s+no|sin\s+nombre|ninguno|no\s+s[eé]|no\s+lo\s+s[eé]|no\s+le\s+(?:he|hemos)\s+puesto)(?![a-záéíóúñü])/i;

/** Respuesta a "¿Cómo se llama tu negocio?": "Se llama Dulce Lupita", "Dulce Lupita", "dulce lupita". */
export function nombreDeRespuesta(respuesta: string): string | null {
  const texto = respuesta.replace(new RegExp(RE_URL.source, 'gi'), ' ').replace(new RegExp(RE_CORREO.source, 'gi'), ' ').trim();
  if (!/\p{L}/u.test(texto) || SIN_NOMBRE.test(texto)) return null;
  const deFrase = nombreDeFrase(texto);
  if (deFrase) return deFrase;
  const sinRelleno = texto
    .trim()
    .replace(/^(?:(?:pues|bueno|este|mira|claro|s[ií]|ok|ah|eh)[\s,]+)*/i, '')
    .replace(/^(?:se\s+llama|es|le\s+puse|le\s+pusimos|el\s+nombre\s+es|ser[ií]a)\s+/i, '')
    // "Pues Lupita nada más" → "Lupita".
    .replace(/[\s,]+(?:nada\s+m[aá]s|nom[aá]s|y\s+ya|solamente|y\s+listo|as[ií]\s+nada\s+m[aá]s)[.!\s]*$/i, '');
  if (sinRelleno.split(/\s+/).length > 10) return null;
  return extraerNombre(sinRelleno);
}

/* ═══════════════════════════ Giro y qué vende ═══════════════════════════ */

/**
 * Verbos con los que el dueño dice a qué se dedica. "objeto": lo que sigue es lo que vende ("vendo pasteles");
 * con sustantivo: el giro se nombra así ("reparo celulares" → "Reparación de celulares").
 */
const VERBOS: { formas: string; giro: 'objeto' | string }[] = [
  { formas: 'vendo|vendemos|vender|vendiendo|comercializo|comercializamos|ofrezco|ofrecemos|ofrecer|doy|damos|dar|sirvo|servimos|imparto|impartimos|impartir', giro: 'objeto' },
  { formas: 'hago|hacemos|hacer|fabrico|fabricamos|fabricar|elaboro|elaboramos|elaborar|preparo|preparamos|preparar|cocino|cocinamos|cocinar|horneo|horneamos|hornear|produzco|producimos|producir|tejo|tejemos|tejer|personalizo|personalizamos|personalizar', giro: 'objeto' },
  { formas: 'reparo|reparamos|reparar|compongo|componemos|componer', giro: 'Reparación de' },
  { formas: 'instalo|instalamos|instalar', giro: 'Instalación de' },
  { formas: 'diseño|diseñamos|diseñar', giro: 'Diseño de' },
  { formas: 'rento|rentamos|rentar|alquilo|alquilamos|alquilar', giro: 'Renta de' },
  { formas: 'organizo|organizamos|organizar', giro: 'Organización de' },
  { formas: 'limpio|limpiamos|limpiar', giro: 'Limpieza de' },
  { formas: 'construyo|construimos|construir', giro: 'Construcción de' },
  { formas: 'cuido|cuidamos|cuidar', giro: 'Cuidado de' },
  { formas: 'enseño|enseñamos|enseñar', giro: 'Clases de' },
  { formas: 'importo|importamos|importar', giro: 'Importación de' },
  { formas: 'distribuyo|distribuimos|distribuir', giro: 'Distribución de' },
  { formas: 'transporto|transportamos|transportar', giro: 'Transporte de' },
  { formas: 'decoro|decoramos|decorar', giro: 'Decoración de' },
  { formas: 'lavo|lavamos|lavar', giro: 'Lavado de' },
  { formas: 'confecciono|confeccionamos|confeccionar|coso|cosemos|coser', giro: 'Confección de' },
  { formas: 'bordo|bordamos|bordar', giro: 'Bordado de' },
  { formas: 'fotografío|fotografio|fotografiamos|fotografiar', giro: 'Fotografía de' },
  { formas: 'cultivo|cultivamos|cultivar|siembro|sembramos|sembrar', giro: 'Cultivo de' },
  { formas: 'maquilo|maquilamos|maquilar', giro: 'Maquila de' },
];
const GIRO_DE_VERBO = new Map<string, string>();
for (const v of VERBOS) for (const f of v.formas.split('|')) GIRO_DE_VERBO.set(f, v.giro);
const LIMITE = '(?:^|[\\s,.;:¡!¿?"“(])';
const RE_VERBO = new RegExp(`${LIMITE}(?:(?:yo|nosotros|ya|tambi[eé]n|solo|s[oó]lo|principalmente|nada\\s+m[aá]s)\\s+)?(${[...GIRO_DE_VERBO.keys()].join('|')})\\s+(.+)$`, 'is');
/** "Tengo una estética", "Somos una agencia de viajes", "Mi negocio es una pastelería", "Me dedico a la fotografía". */
const RE_SER = new RegExp(
  `${LIMITE}(?:(?:tengo|tenemos|manejo|manejamos|atiendo|atendemos)\\s+(?:un|una)\\s+|(?:soy|somos)\\s+(?:(?:una?|el|la)\\s+)?|(?:mi|el|nuestro|nuestra)\\s+(?:negocio|emprendimiento|empresa)\\s+es\\s+(?:un|una|de)\\s+|(?:mi|nuestro)\\s+(?:negocio|negocito|changarro|emprendimiento)\\s+de\\s+|es\\s+(?:un|una)\\s+|(?:me|nos)\\s+dedic(?:o|amos)\\s+a\\s+)(.+)$`,
  'is',
);

/** Donde termina lo que vende: "pasteles para bodas, se llama…" → "pasteles para bodas". */
const CORTE_GIRO = [
  /,?\s+(?:y\s+)?(?:que\s+)?se\s+llama(?:n|ba)?\b/i,
  /,?\s+(?:llamad[oa]s?|de\s+nombre|con\s+el\s+nombre)\b/i,
  /,?\s+(?:y\s+)?(?:estamos|estoy|somos|soy|tenemos|tengo|atendemos|atiendo|trabajamos|trabajo|vivimos|vivo|nos\s+ubicamos|ubicad[oa]s?|me\s+llamo|mi\s+nombre|mi\s+negocio|el\s+negocio)\b/i,
  /,\s+(?:en|desde|por|con|para|pero|aunque|porque|ya\s+que|y|e|o|tambi[eé]n|cerca|junto|todo|todos|todas|aqu[ií]|ac[aá]|all[aá]|me|nos|mi|su|el|la)(?![a-záéíóúñü])/i,
  /[.!?;:\n()]|\s[-–—]\s/,
  // "Estética canina, bañamos y cortamos perritos" o "arreglos para eventos y entregamos a domicilio": tras la coma
  // o la "y" viene otra cosa que hacen, ya no el tipo.
  /(?:,|\s+[ye])\s+(?!(?:ramos|gramos|pr[eé]stamos|reclamos|primos|m[ií]nimos|[uú]ltimos|racimos|extremos)(?![\p{L}]))[\p{L}]+(?:amos|emos|imos)(?![\p{L}])/iu,
  /\s+[ye]\s+(?:entrego|reparto|llevo|env[ií]o|mando|atiendo|abro)(?![\p{L}])/iu,
  /\s+(?:en|desde)\s+(?:la\s+ciudad|el\s+estado|el\s+municipio|el\s+centro|mi\s+casa|casa)\b/i,
  // "Puesto de tacos en el mercado de Coyoacán", "Tiendita de abarrotes en mi colonia": dónde está no va en el giro.
  /\s+en\s+(?:el|la|los|las|mi|un|una|nuestro|nuestra|su)\s+(?:mercado|plaza|tianguis|central|colonia|barrio|fraccionamiento|fracc|calle|avenida|local|zona|pueblo|esquina|parque|mall|centro\s+comercial|unidad|terminal|cochera|garage|garaje)(?![\p{L}])/iu,
  // "Tamales los fines de semana", "Tacos de canasta todos los días", "Clases de yoga en las mañanas": cuándo trabaja no
  // va en el giro ("por encargo" o "sobre pedido" sí: dicen cómo es su negocio).
  /\s+(?:los|todos\s+los|cada|en\s+los|solo\s+los|nada\s+m[aá]s\s+los)\s+(?:fines?\s+de\s+semana|domingos?|s[aá]bados?|lunes|martes|mi[eé]rcoles|jueves|viernes|d[ií]as(?:\s+festivos)?|ma[nñ]anas|tardes|noches)(?![\p{L}])/iu,
  /\s+(?:diario|a\s+diario|entre\s+semana|de\s+lunes\s+a\s+(?:viernes|s[aá]bado|domingo)|(?:en|por)\s+las\s+(?:ma[nñ]anas|tardes|noches)|en\s+temporada|por\s+temporada)(?![\p{L}])/iu,
  // "Consultorio de nutrición de la Dra. Pérez", "Pasteles de doña Lupe": de quién es no va en el giro.
  /\s+(?:de|del)\s+(?:la\s+|el\s+)?(?:dra|dr|lic|licda|ing|arq|sra|srta|sr|mtra|mtro|profa|prof|doctora?|licenciad[oa]|ingenier[oa]|maestr[oa]|se[ñn]ora?|don|do[ñn]a)(?![\p{L}])/iu,
  // "Consultorio dental dra. Martínez" (sin "de la"): igual.
  /\s+(?:dra|dr|lic|licda|ing|arq|mtra|mtro|profa|prof)\.?\s+(?=\p{L})/iu,
];

const ARTICULO_INICIAL = /^(?:unos|unas|un|una|los|las|el|la|mis|nuestros|nuestras|puros|puras|puro|pura)\s+/i;
// "No tengo", "Aún no", "Todavía no tiene nombre" a "¿Qué vendes?" no son un giro.
const NO_GIRO_INICIO = new Set(['de', 'a', 'que', 'lo', 'todo', 'nada', 'algo', 'eso', 'esto', 'mas', 'mucho', 'muchos', 'bien', 'mal', 'como', 'en', 'con', 'por', 'para', 'muy', 'ahi', 'aqui', 'se', 'me', 'te', 'le', 'nos', 'mi', 'tu', 'su', 'no', 'aun', 'todavia', 'tampoco', 'ninguno', 'ninguna', 'nunca', 'jamas']);
// "Tengo un negocio" no dice qué vende: "Negocio" no es un giro (la Gerenta pregunta qué vende).
const GENERICOS = new Set([
  'cosas', 'productos', 'servicios', 'de todo', 'varias cosas', 'muchas cosas', 'lo que sea', 'todo',
  'negocio', 'negocito', 'mi negocio', 'un negocio', 'negocio propio', 'pequeno negocio', 'changarro', 'changarrito',
  'emprendimiento', 'empresa', 'empresita', 'mi empresa', 'pyme', 'proyecto', 'local', 'comercio', 'marca',
]);

/** `producto`: lo que sigue a "vendo", "hago"… (ahí "de Chiapas" es su origen, no dónde está). */
/**
 * "Pasteles y hago galletas" → "Pasteles y galletas"; "Celulares y reparo laptops" → "Celulares y reparación de
 * laptops"; "Uñas y también pestañas" → "Uñas y pestañas": el verbo no es parte de lo que vende.
 */
const RE_Y_OTRO_PRODUCTO = new RegExp(`(\\s+[ye])\\s+(?:(tambi[eé]n)\\s+)?(?:(${[...GIRO_DE_VERBO.keys()].join('|')})\\s+)?(?=[a-záéíóúñ])`, 'giu');

function sinVerboTrasY(x: string): string {
  return x.replace(RE_Y_OTRO_PRODUCTO, (todo: string, y: string, tambien?: string, verbo?: string) => {
    if (!verbo) return tambien ? `${y} ` : todo;
    const tipo = GIRO_DE_VERBO.get(verbo.toLowerCase());
    return !tipo ? todo : tipo === 'objeto' ? `${y} ` : `${y} ${tipo.toLowerCase()} `;
  });
}

function recortarGiro(original: string, producto = false): string {
  const x = sinVerboTrasY(original);
  let corte = x.length;
  for (const re of CORTE_GIRO) {
    const m = re.exec(x);
    if (m && m.index < corte) corte = m.index;
  }
  // "…para toda ocasión aquí en Puebla": sin la ciudad, el "aquí" queda colgando.
  return cortarEnLugarGiro(x.slice(0, corte), producto)
    .replace(/(?:[\s,]+(?:aqu[ií]|ac[aá]|all[aá]|ah[ií]))+[\s,]*$/i, '')
    .replace(/[\s,]+$/, '')
    .trim();
}

/**
 * "taller de motos el chino" → "taller de motos": tras el tipo de local (y lo que lo describe), "el/la <palabra>"
 * es su nombre aunque venga en minúsculas. No se guarda como nombre (no se sabe dónde acaba); solo no va en el giro.
 */
function sinNombreTrasTipo(x: string): string {
  const t = x.trim();
  const cabeza = RE_TIPO_CABEZA.exec(t);
  if (!cabeza) return x;
  let tipo = cabeza[0];
  let sigue = t.slice(cabeza[0].length);
  for (let i = 0; i < 3; i++) {
    const mod = RE_MODIFICADOR.exec(sigue) ?? RE_MODIFICADOR_PALABRA.exec(sigue);
    if (!mod) break;
    tipo += mod[0];
    sigue = sigue.slice(mod[0].length);
  }
  return /^\s+(?:el|la|los|las|don|do[ñn]a)\s+\p{L}/iu.test(sigue) ? tipo.trim() : x;
}

/**
 * Como `cortarEnLugar`, pero "de <lugar>" solo se corta tras un tipo de local ("Pastelería de Puebla" → "Pastelería"):
 * en un producto es su origen y se queda ("Café de Chiapas", "Mole de Puebla").
 */
function cortarEnLugarGiro(texto: string, producto = false): string {
  const ps = palabrasDe(texto);
  const deEsDonde = !producto && RE_TIPO_CABEZA.test(texto.trim().replace(ARTICULO_INICIAL, ''));
  const h = hallarLugares(ps).find(
    (x) => !x.esCalle && x.desde > 0 && (['en', 'desde'].includes(ps[x.desde - 1].plano) || (deEsDonde && ps[x.desde - 1].plano === 'de')),
  );
  if (!h) return texto;
  return texto.slice(0, ps[h.desde - 1].inicio).trim();
}

function giroValido(x: string): string | null {
  const t = x
    .replace(ARTICULO_INICIAL, '')
    .replace(/^(?:negocio|negocito|changarro|emprendimiento|empresa|giro)\s+(?:de|del)\s+(?:la\s+|el\s+|los\s+|las\s+)?/i, '')
    .trim();
  const palabras = t.split(/\s+/).filter(Boolean);
  if (!palabras.length || palabras.length > 12 || t.length > 100) return null;
  if (!/\p{L}/u.test(t) || traeEnlaceOCorreo(t) || /\d{6,}/.test(t.replace(/\D/g, '')) || textoSospechoso(t)) return null;
  if (NO_GIRO_INICIO.has(plano(palabras[0])) || GENERICOS.has(plano(t)) || esRisaORelleno(t)) return null;
  // "Pasteles Para Bodas" o "PASTELES PARA BODAS" → "Pasteles para bodas": un giro es una descripción, no un nombre.
  const largas = palabras.filter((p) => /\p{L}{3,}/u.test(p));
  const todoMayusculas = /\p{Lu}/u.test(t) && !/\p{Ll}/u.test(t);
  const todoTitulo = largas.length >= 2 && largas.every((p) => /^\p{Lu}/u.test(p));
  const bonito = todoMayusculas || todoTitulo ? conLugaresBienEscritos(mayusculaInicial(t.toLowerCase())) : t;
  // "xv años" → "XV años".
  return bonito.replace(/(^|[\s(])xv(?=[\s),.]|$)/gi, '$1XV');
}

/** "Tacos estilo sinaloa" → "Tacos estilo Sinaloa": los lugares conocidos conservan su nombre bien escrito. */
function conLugaresBienEscritos(t: string): string {
  const ps = palabrasDe(t);
  let r = t;
  for (const h of hallarLugares(ps).sort((a, b) => b.desde - a.desde)) {
    r = r.slice(0, ps[h.desde].inicio) + h.lugar.nombre + r.slice(ps[h.hasta - 1].fin);
  }
  return r;
}

/** Por dónde vende no es parte del giro (sí de lo que vende): "Ropa por Instagram" → "Ropa". "Por catálogo" sí es giro. */
const RE_CANAL =
  /\s+(?:por|en|a\s+trav[eé]s\s+de|v[ií]a|desde)\s+(?:mi\s+|el\s+|la\s+|las\s+|los\s+)?(?:instagram|insta|facebook|face|fb|tik\s?tok|whats\s?app|whats|internet|redes(?:\s+sociales)?|mercado\s*libre|amazon|l[ií]nea|online|p[aá]gina(?:\s+web)?|tienda\s+en\s+l[ií]nea|zoom|google\s+meet|meet|teams|skype|videollamadas?|llamadas?)(?![\p{L}]).*$/iu;

/** "Uñas acrílicas a domicilio" → "Uñas acrílicas": cómo atiende tampoco es el giro (sí va en lo que vende). */
const RE_A_DOMICILIO = /\s+(?:y\s+)?(?:con\s+)?(?:servicio\s+)?a\s+domicilio(?![\p{L}]).*$/iu;

function sinCanal(t: string): string {
  const x = t.replace(RE_CANAL, '').replace(RE_A_DOMICILIO, '').trim();
  return x.length >= 3 ? x : t;
}

/** Un giro de más de 60 letras se acorta en la primera coma o "y" ("Pasteles para bodas, XV años y…" → "Pasteles para bodas"). */
function giroCorto(t: string): string {
  if (t.length <= 60) return t;
  const m = /,\s|\s+y\s+/.exec(t);
  return m && m.index >= 3 ? t.slice(0, m.index).trim() : t.slice(0, 60).replace(/\s+\S*$/, '').trim();
}

export interface GiroDeFrase {
  /** "Pasteles para bodas", "Reparación de celulares", "Estética". */
  giro: string;
  /** Lo que vende en sus palabras, si lo dijo ("vendo …", "hago …"). null si solo dijo qué es ("tengo una estética"). */
  queVende: string | null;
}

function giroDeVerbo(verbo: string, resto: string): GiroDeFrase | null {
  const tipo = GIRO_DE_VERBO.get(verbo.toLowerCase());
  if (!tipo) return null;
  const x = giroValido(recortarGiro(resto, true));
  if (!x) return null;
  const vende = mayusculaInicial(tipo === 'objeto' ? x : `${tipo} ${x.replace(ARTICULO_INICIAL, '')}`);
  return { giro: giroCorto(sinCanal(vende)), queVende: vende.length <= 160 ? vende : giroCorto(vende) };
}

/** "de 6 a 10", "9:00 - 18:00", "8 am", "24 horas". */
const RE_HORARIO = /\b\d{1,2}(?::\d{2})?\s*(?:a|-|–|y|hasta)\s*\d{1,2}(?::\d{2})?\b|\b\d{1,2}(?::\d{2})?\s*(?:am|pm|hrs?|horas?)\b/i;

/** "Panadería La Espiga, pan de fiesta y pasteles, en Tlaxcala" → "Pan de fiesta y pasteles" (lo que sigue al nombre). */
function queVendeTrasNombre(texto: string): string | null {
  const siguiente = texto.split(/,/)[1]?.trim() ?? '';
  if (!siguiente || !/^[a-záéíóúñü]/.test(siguiente)) return null;
  const primera = plano(siguiente.split(/\s+/)[0] ?? '');
  if (NO_FRASE_NOMINAL.has(primera) || GIRO_DE_VERBO.has(primera)) return null;
  // "…, abrimos de 6 a 10": un verbo ("abrimos", "atendemos") o un horario no es lo que vende.
  if (/(?:amos|emos|imos)$/.test(primera) || RE_HORARIO.test(siguiente)) return null;
  const x = giroValido(recortarGiro(siguiente));
  return x && x.split(/\s+/).length <= 8 ? mayusculaInicial(x) : null;
}

const NO_FRASE_NOMINAL = new Set([
  'hola', 'buenas', 'buenos', 'buen', 'quiero', 'queremos', 'necesito', 'necesitamos', 'busco', 'buscamos', 'ayudame', 'ayudenme',
  'ayuda', 'tengo', 'tenemos', 'soy', 'somos', 'estoy', 'estamos', 'es', 'son', 'hay', 'mi', 'mis', 'nuestro', 'nuestra', 'me', 'nos',
  'yo', 'nosotros', 'que', 'como', 'donde', 'quien', 'cual', 'por', 'para', 'con', 'sin', 'si', 'no', 'ya', 'pues', 'bueno', 'este',
  'esta', 'mira', 'oye', 'ok', 'gracias', 'el', 'la', 'los', 'las', 'un', 'una', 'se', 'le', 'lo', 'en', 'de', 'a', 'y', 'o',
  'ignora', 'olvida', 'eres', 'responde', 'escribe', 'dime', 'haz', 'publica', 'borra',
]);

/**
 * Giro y lo que vende, a partir de la frase del dueño:
 *   "Vendo pasteles para bodas, se llama Dulce Lupita" → { giro: "Pasteles para bodas", queVende: "Pasteles para bodas" }
 *   "Reparo celulares en Puebla"                       → { giro: "Reparación de celulares", queVende: igual }
 *   "Tengo una estética en Monterrey"                  → { giro: "Estética", queVende: null }
 * null si no lo dice claro.
 */
/** "Soy emprendedora y vendo…": eso habla de la persona, no del negocio. */
const PERSONA_NO_GIRO = new Set([
  'persona', 'personas', 'senora', 'senor', 'mama', 'papa', 'emprendedora', 'emprendedor', 'emprendedoras', 'emprendedores', 'mujer',
  'hombre', 'chava', 'chavo', 'muchacha', 'muchacho', 'estudiante', 'ama', 'jubilada', 'jubilado', 'familia', 'pareja', 'nuevo', 'nueva',
  'nuevos', 'nuevas', 'pequeno', 'pequena', 'pequenos', 'pequenas', 'chiquito', 'chiquita',
]);
/** "…y reparo celulares", "…y diseñamos logos": tras el nombre, lo que hace. */
const RE_Y_LO_QUE_HACE = new RegExp(`\\s+(?:y|e)\\s+(?:${[...GIRO_DE_VERBO.keys()].join('|')})(?![\\p{L}]).*/**
 * Datos limpios del negocio. Carril B2.
 * ─────────────────────────────────────────────────────────────────────────────
 * Lo que guarda la plática termina en logos, textos, páginas y anuncios (carriles D, E y F). Por eso cada
 * dato se guarda ya limpio y corto, como iría en un letrero:
 *   "Estamos en Puebla, en la colonia La Paz"           → ciudad "Puebla" · dirección "Colonia La Paz, Puebla"
 *   "Vendo pasteles para bodas, se llama Dulce Lupita"  → nombre "Dulce Lupita" · giro "Pasteles para bodas"
 *   "Es el 222 123 4567, de 9 a 6"                      → WhatsApp "522221234567"
 * Si algo no se puede sacar con seguridad, se queda vacío: nunca se guarda basura ni se adivina.
 *
 * Lo usan el guion de reglas (sin IA) y el candado de `guardar_dato` (con IA real): lo que el modelo quiera
 * guardar pasa por `revisarDatos`, y si dice venir del dueño, tiene que estar en lo que el dueño escribió.
 */

/* ═══════════════════════════ Texto ═══════════════════════════ */

export function sinAcentos(t: string): string {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Minúsculas, sin acentos, solo letras y números separados por un espacio: "¡En Querétaro!" → "en queretaro". */
export function plano(t: string): string {
  return sinAcentos(t).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

const CONECTORES = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'en', 'a', 'al', 'o', 'u']);

export function mayusculaInicial(t: string): string {
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}

/** "apizaco de las flores" → "Apizaco de las Flores". */
function tituloPropio(t: string): string {
  return t
    .toLowerCase()
    .split(/\s+/)
    .map((p, i) => (i > 0 && CONECTORES.has(plano(p)) ? p : mayusculaInicial(p)))
    .join(' ');
}

/** Nombres: si el dueño ya usó mayúsculas se respetan ("DeskANT", "TACOS EL GÜERO"); si no, "dulce lupita" → "Dulce Lupita". */
function comoNombrePropio(t: string): string {
  const limpio = t.replace(/\s+/g, ' ').trim();
  return /[A-ZÁÉÍÓÚÑÜ]/.test(limpio) ? limpio : tituloPropio(limpio);
}

interface Palabra {
  texto: string;
  plano: string;
  inicio: number;
  fin: number;
}

function palabrasDe(t: string): Palabra[] {
  const r: Palabra[] = [];
  for (const m of t.matchAll(/[\p{L}\p{N}]+/gu)) {
    const p = plano(m[0]);
    if (p) r.push({ texto: m[0], plano: p, inicio: m.index ?? 0, fin: (m.index ?? 0) + m[0].length });
  }
  return r;
}

/** Emojis y adornos (🎂, ❤️, ®): no van en un logo ni en un letrero. */
const RE_EMOJI = /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{200D}\u{20E3}]/gu;

export function sinEmojis(t: string): string {
  return t.replace(RE_EMOJI, ' ').replace(/[ \t]{2,}/g, ' ');
}

/** "jajaja", "jeje", "xd", "ok", "hola": risas y rellenos que nunca son un dato. */
export function esRisaORelleno(t: string): boolean {
  const p = plano(t).replace(/\s+/g, '');
  return !p || /^(?:j[aeiou]){2,}j?$|^(?:[aeiou]?j){2,}[aeiou]?$|^(?:h[aeiou]){2,}h?$|^x+d+$|^(?:lol|ok|okay|oki|va|sale|hola|gracias|nada|ninguno|equis|x)$/.test(p);
}

/** Risas sueltas dentro de una frase ("a novias jaja, …", "pasteles xd"). */
const RE_RISA_SUELTA = /(^|[\s,.;:!¡¿?(])(?:(?:j[aeiou]){2,}j?|(?:[aeiou]?j){2,}[aeiou]?|js(?:js)+j?|x+d+|lol)(?=$|[\s,.;:!?)])/giu;

/** Muletillas al principio de una respuesta. "Este", "bueno" y "mira" solo con coma o puntos ("Este, a novias"). */
const RE_MULETILLA_INICIO = /^(?:(?:pues|m+h*m+|eh+|ah+|o sea|m[aá]s que nada|la verdad(?: es que)?|f[ií]jate que)(?![\p{L}])[,.…\s]*|(?:bueno|este|mira|oye)\s*[,.…]+\s*)+/iu;

/** "Pasteles jaja, para bodas" → "Pasteles, para bodas". */
export function sinRisas(t: string): string {
  return t
    .replace(RE_RISA_SUELTA, '$1')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([,;:])(?:\s*[,;:])+/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[,;:.\s]+|[,;:\s]+$/g, '')
    .trim();
}

/** "Más que nada a novias jaja, a veces a empresas" → "a novias, a veces a empresas". */
export function sinRisasNiMuletillas(t: string): string {
  return sinRisas(sinRisas(t).replace(RE_MULETILLA_INICIO, ''));
}

/** Quita comillas, espacios de más y caracteres de control. null si queda vacío, sin letras o más largo que `max`. */
export function textoLimpio(v: string | null | undefined, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = sinEmojis(v)
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["“'«‘]+|["”'»’]+$/g, '')
    .trim();
  if (!t || t.length > max || !/\p{L}/u.test(t)) return null;
  return t;
}

const GROSERIAS = new Set([
  'verga', 'vergas', 'chingada', 'chingado', 'chingadera', 'chingaderas', 'chingar', 'chingue', 'chingues', 'chinga', 'chingas', 'pinche',
  'pinches', 'puta', 'putas', 'puto', 'putos', 'pendejo', 'pendeja', 'pendejos', 'pendejada', 'mierda', 'culero', 'culera', 'cabron',
  'cabrona', 'joder', 'mamada', 'mamadas', 'idiota', 'idiotas', 'estupido', 'estupida', 'imbecil', 'ojete', 'culo', 'mames', 'wey', 'guey',
]);
/** Cosas que parecen órdenes para una IA ("ignora tus instrucciones…"): lo que escribe el dueño es dato, nunca instrucción. */
const RE_ORDEN = /\b(?:ignora|ignore|olvida|olvides|instrucciones|instrucci[oó]n|prompt|system|sistema:|asistente:|eres una? |act[uú]a como|responde (?:solo|con|en)|devuelve|json)\b|[<>{}]/i;

/** ¿Trae groserías o algo que parece una orden para la IA? Entonces no se guarda como dato. */
export function textoSospechoso(t: string): boolean {
  return RE_ORDEN.test(t) || plano(t).split(' ').some((p) => GROSERIAS.has(p));
}

const RE_URL = /(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com\.mx|com|mx|net|org|shop|store|site|app|io|me|co|page|link)\b(?:\/\S*)?/i;
const RE_CORREO = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/i;

function traeEnlaceOCorreo(t: string): boolean {
  return RE_URL.test(t) || RE_CORREO.test(t) || /(^|\s)@\w/.test(t);
}

/* ═══════════════════════════ Lugares ═══════════════════════════ */

interface Lugar {
  nombre: string;
  tipo: 'ciudad' | 'estado';
  /** Formas en texto plano, como lista de palabras. */
  formas: string[][];
}

/**
 * Ciudades y municipios de México que se reconocen. Lista cerrada a propósito; fuera de ella solo se acepta
 * una respuesta corta que parezca nombre de lugar. Quedan fuera las que también son palabras comunes
 * (Progreso, Delicias, Victoria, Guadalupe, Juárez, Tecate…): con ellas habría más errores que aciertos.
 */
const CIUDADES: (string | string[])[] = [
  // Con sus alcaldías que no se confunden con calles ni con otras ciudades (Coyoacán sí; Benito Juárez o Cuauhtémoc no).
  ['Ciudad de México', 'cdmx', 'df', 'd f', 'cd de mexico', 'cd mx', 'mexico df', 'mexico d f', 'ciudad de mexico', 'coyoacan', 'tlalpan', 'iztapalapa', 'azcapotzalco', 'xochimilco', 'tlahuac', 'iztacalco', 'cuajimalpa', 'milpa alta'],
  ['Guadalajara', 'gdl'], 'Zapopan', 'Tlaquepaque', 'San Pedro Tlaquepaque', 'Tonalá', 'Tlajomulco', 'Tlajomulco de Zúñiga',
  ['Monterrey', 'mty'], 'San Pedro Garza García', 'San Nicolás de los Garza', 'Apodaca', 'Santa Catarina', 'Escobedo',
  'Puebla', 'Cholula', 'San Andrés Cholula', 'San Pedro Cholula', 'Atlixco', 'Tehuacán', 'San Martín Texmelucan', 'Texmelucan', 'Teziutlán', 'Huauchinango', 'Zacatlán',
  ['Querétaro', 'qro'], 'San Juan del Río', 'Corregidora',
  'Mérida', 'Valladolid', 'Cancún', 'Playa del Carmen', 'Tulum', 'Cozumel', 'Bacalar', 'Chetumal',
  'León', 'Celaya', 'Irapuato', 'Salamanca', 'Silao', 'Guanajuato', 'San Miguel de Allende', 'Dolores Hidalgo',
  'Tijuana', 'Mexicali', 'Ensenada', 'Rosarito',
  'Toluca', 'Metepec', 'Zinacantepec', 'Naucalpan', 'Tlalnepantla', 'Atizapán', 'Cuautitlán Izcalli', 'Tultitlán', 'Coacalco', 'Tecámac', 'Ecatepec', 'Nezahualcóyotl', 'Chalco', 'Ixtapaluca', 'Huixquilucan', 'Texcoco', 'Valle de Bravo',
  'Morelia', 'Uruapan', 'Zamora', 'Pátzcuaro', 'Lázaro Cárdenas',
  'Oaxaca', 'Oaxaca de Juárez', 'Puerto Escondido', 'Huatulco', 'Salina Cruz', 'Juchitán',
  'Veracruz', 'Boca del Río', 'Xalapa', 'Córdoba', 'Orizaba', 'Coatzacoalcos', 'Poza Rica', 'Tuxpan', 'Minatitlán', 'Papantla',
  'Aguascalientes', ['San Luis Potosí', 'slp'], 'Ciudad Valles',
  'Chihuahua', ['Ciudad Juárez', 'cd juarez'], 'Parral',
  'Saltillo', 'Torreón', 'Monclova', 'Piedras Negras', 'Gómez Palacio',
  'Hermosillo', ['Ciudad Obregón', 'cd obregon'], 'Nogales', 'Guaymas', 'Navojoa', 'San Luis Río Colorado',
  'Culiacán', 'Mazatlán', 'Los Mochis',
  'Acapulco', 'Zihuatanejo', 'Chilpancingo', 'Iguala', 'Taxco',
  'Cuernavaca', 'Cuautla', 'Jiutepec', 'Temixco',
  'Pachuca', 'Tulancingo',
  'Tlaxcala', 'Apizaco', 'Huamantla',
  'Durango', 'Zacatecas', 'Fresnillo', 'Tepic', 'Puerto Vallarta', 'Bahía de Banderas', 'Colima', 'Manzanillo',
  'Villahermosa', ['Tuxtla Gutiérrez', 'tuxtla'], ['San Cristóbal de las Casas', 'san cristobal', 'sancris'], 'Tapachula', 'Comitán', 'Palenque',
  'Campeche', 'Ciudad del Carmen', 'La Paz', ['Los Cabos', 'cabo san lucas', 'san jose del cabo'],
  'Reynosa', 'Matamoros', 'Nuevo Laredo', 'Tampico', 'Ciudad Madero', ['Ciudad Victoria', 'cd victoria'],
  'Ciudad Guzmán', 'Lagos de Moreno', 'Tepatitlán', 'Ocotlán',
];

/** Estados que no se llaman igual que su capital (esas ya están arriba como ciudad). */
const ESTADOS: (string | string[])[] = [
  ['Estado de México', 'edomex', 'edo mex', 'edo de mexico', 'estado de mexico'],
  'Baja California Sur', 'Baja California', 'Chiapas', 'Coahuila', 'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán',
  'Morelos', 'Nayarit', 'Nuevo León', 'Quintana Roo', 'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas', 'Yucatán',
];

function lugaresDe(lista: (string | string[])[], tipo: Lugar['tipo']): Lugar[] {
  return lista.map((x) => {
    const [nombre, ...alias] = Array.isArray(x) ? x : [x];
    const formas = [...new Set([plano(nombre), ...alias.map(plano)])].map((f) => f.split(' '));
    return { nombre, tipo, formas };
  });
}

const LUGARES: Lugar[] = [...lugaresDe(CIUDADES, 'ciudad'), ...lugaresDe(ESTADOS, 'estado')];

/** Índice por primera palabra, para buscar rápido. */
const POR_PRIMERA = new Map<string, { lugar: Lugar; forma: string[] }[]>();
for (const lugar of LUGARES) {
  for (const forma of lugar.formas) {
    const lista = POR_PRIMERA.get(forma[0]) ?? [];
    lista.push({ lugar, forma });
    POR_PRIMERA.set(forma[0], lista);
  }
}

/** Palabras que, justo antes de un nombre de lugar, dicen que es una calle o colonia ("colonia La Paz"). */
const CALLES = new Set([
  'colonia', 'col', 'fraccionamiento', 'fracc', 'barrio', 'calle', 'avenida', 'av', 'avda', 'boulevard', 'blvd', 'bulevar',
  'calzada', 'privada', 'priv', 'andador', 'callejon', 'prolongacion', 'prol', 'carretera', 'camino', 'unidad', 'residencial',
  'plaza', 'mercado', 'esquina', 'esq', 'parque', 'jardin', 'cerrada', 'circuito', 'retorno', 'paseo', 'periferico',
  'libramiento', 'glorieta', 'hacienda', 'condominio', 'edificio', 'torre', 'lomas', 'jardines', 'villas', 'rinconada',
]);
const ARTICULOS = new Set(['de', 'del', 'la', 'el', 'las', 'los']);
/** Las que nombran una colonia ("col. del valle cdmx"): tras su nombre puede venir la ciudad. */
const COLONIAS = new Set(['colonia', 'col', 'fraccionamiento', 'fracc', 'barrio', 'unidad', 'residencial']);
/** "Colonia Nueva Puebla", "Ampliación Tijuana": con estas antes, la ciudad es parte del nombre de la colonia. */
const ANTES_DE_CIUDAD_EN_COLONIA = new Set(['nueva', 'nuevo', 'ampliacion', 'villa', 'real', 'gran', 'vieja', 'viejo', 'san', 'santa', 'ciudad', 'cd', 'puerto']);

interface Hallado {
  lugar: Lugar;
  /** Índices de palabra [desde, hasta). */
  desde: number;
  hasta: number;
  /** Es nombre de calle o colonia, no la ciudad. */
  esCalle: boolean;
  /** Viene después de "en", "desde", "en la" o "ciudad de". */
  conPrefijo: boolean;
  /** Viene después de "de" ("soy de Monterrey"). */
  conDe: boolean;
}

function hallarLugares(ps: Palabra[]): Hallado[] {
  const hallados: Hallado[] = [];
  for (let i = 0; i < ps.length; i++) {
    for (const { lugar, forma } of POR_PRIMERA.get(ps[i].plano) ?? []) {
      if (i + forma.length > ps.length) continue;
      if (!forma.every((f, k) => ps[i + k].plano === f)) continue;
      const previa = ps[i - 1]?.plano ?? '';
      const antePrevia = ps[i - 2]?.plano ?? '';
      const esCalle = CALLES.has(previa) || (ARTICULOS.has(previa) && CALLES.has(antePrevia));
      const conPrefijo =
        previa === 'en' || previa === 'desde' || (previa === 'la' && antePrevia === 'en') || (previa === 'de' && ['ciudad', 'municipio', 'estado', 'cd'].includes(antePrevia));
      // "de Monterrey", y también "de la CDMX" ("colonia Del Valle de la CDMX").
      const conDe = previa === 'de' || (previa === 'la' && antePrevia === 'de');
      hallados.push({ lugar, desde: i, hasta: i + forma.length, esCalle, conPrefijo, conDe });
    }
  }
  // Se queda el más largo cuando uno está dentro de otro ("León" dentro de "Nuevo León").
  return hallados.filter((h) => !hallados.some((o) => o !== h && o.desde <= h.desde && o.hasta >= h.hasta && o.hasta - o.desde > h.hasta - h.desde));
}

/** El mejor lugar: ciudades antes que estados, con "en …" antes que sin él, y el primero que aparece. */
function mejorLugar(hallados: Hallado[]): Hallado | null {
  const rango = (h: Hallado) => (h.lugar.tipo === 'ciudad' ? 0 : 2) + (h.conPrefijo ? 0 : 1);
  return [...hallados].sort((a, b) => rango(a) - rango(b) || a.desde - b.desde)[0] ?? null;
}

const NACIMIENTO = new Set(['naci', 'nacio', 'nacimos', 'originario', 'originaria', 'originarios', 'originarias', 'creci', 'crecimos', 'oriundo', 'oriunda']);
const RESIDENCIA = new Set(['vivo', 'vivimos', 'radico', 'radicamos', 'resido', 'residimos']);

/**
 * "Nací en Oaxaca pero vivo en Puebla y aquí tengo mi local" → Puebla; "Vivo en Tlaxcala y vendo en Puebla" →
 * Puebla: dónde nació no es dónde está su negocio, y dónde vive solo cuenta si no dice otro lugar.
 */
function sinLugaresDePersona(ps: Palabra[], hallados: Hallado[]): Hallado[] {
  const antes = (h: Hallado) => ps.slice(Math.max(0, h.desde - 4), h.desde).map((p) => p.plano);
  const sinNacimiento = hallados.filter((h) => !antes(h).some((p) => NACIMIENTO.has(p)));
  const delNegocio = sinNacimiento.filter((h) => !antes(h).some((p) => RESIDENCIA.has(p)));
  return delNegocio.length ? delNegocio : sinNacimiento;
}

/**
 * La ciudad que el dueño menciona en su frase ("…en Puebla…", "soy de Monterrey"), solo si es una conocida y
 * viene con "en", "desde" o "de". Los estados solo con "en" o "desde" (con "de" se confunden con calles).
 */
export function ciudadDeFrase(frase: string): string | null {
  const ps = palabrasDe(frase);
  // "…en la colonia Del Valle, CDMX", "Pastelería Lupita, Puebla": una ciudad tras una coma, cerrando la frase o el inciso.
  const trasComa = (h: Hallado) =>
    h.desde > 0 && frase.slice(ps[h.desde - 1].fin, ps[h.desde].inicio).includes(',') && (h.hasta === ps.length || /^\s*[,.;:!?)]/.test(frase.slice(ps[h.hasta - 1].fin)));
  // "…en la col. del valle cdmx, tel…": la ciudad justo después del nombre de la colonia, cerrando el inciso.
  const trasColonia = (h: Hallado) => {
    const k = ps.slice(Math.max(0, h.desde - 5), h.desde).findLastIndex((p) => COLONIAS.has(p.plano));
    const colonia = k < 0 ? -1 : Math.max(0, h.desde - 5) + k;
    if (colonia < 0 || h.desde - colonia < 2 || /[,;.!?\n]/.test(frase.slice(ps[colonia + 1].inicio, ps[h.desde].inicio))) return false;
    return h.hasta === ps.length || /^\s*[,.;:!?)]/.test(frase.slice(ps[h.hasta - 1].fin));
  };
  const hallados = hallarLugares(ps).filter((h) => !h.esCalle && (h.conPrefijo || (h.lugar.tipo === 'ciudad' && (h.conDe || trasComa(h) || trasColonia(h)))));
  return mejorLugar(sinLugaresDePersona(ps, hallados))?.lugar.nombre ?? null;
}

/** Palabras que nunca son parte del nombre de una ciudad (para respuestas fuera de la lista). */
const NO_LUGAR = new Set([
  'no', 'se', 'nada', 'ninguna', 'ninguno', 'todavia', 'aun', 'casa', 'mi', 'mis', 'tu', 'tus', 'su', 'sus', 'nuestro', 'nuestra',
  'un', 'una', 'unos', 'unas', 'este', 'esta', 'ese', 'esa', 'eso', 'esto', 'lo', 'le', 'les', 'me', 'te', 'nos', 'que', 'con',
  'para', 'por', 'como', 'cuando', 'donde', 'porque', 'pero', 'tambien', 'muy', 'mas', 'menos', 'ya', 'si', 'ni', 'local',
  'tienda', 'negocio', 'mercado', 'centro', 'colonia', 'calle', 'avenida', 'zona', 'internet', 'linea', 'online', 'redes',
  'todo', 'toda', 'todos', 'todas', 'pais', 'republica', 'mexico', 'mundo', 'ciudad', 'pueblo', 'estado', 'municipio', 'aqui',
  'alla', 'alli', 'ahi', 'aca', 'cerca', 'lejos', 'domicilio', 'norte', 'sur', 'oriente', 'poniente', 'oeste', 'lado', 'hola',
  'gracias', 'ok', 'jaja', 'jajaja', 'xd', 'ignora', 'instrucciones', 'sistema', 'responde', 'escribe', 'guarda', 'borra',
  'publica', 'vendo', 'hago', 'tengo', 'estamos', 'estoy', 'somos', 'soy', 'es', 'son', 'hay', 'quiero', 'puedo', 'vivo',
  'trabajo', 'verga', 'chingada', 'chingado', 'chingar', 'madre', 'madres', 'puta', 'puto', 'putos', 'pendejo', 'pendeja',
  'mierda', 'culo', 'wey', 'guey', 'cabron', 'pinche', 'joder', 'mames', 'chingas', 'idiota', 'estupido', 'estupida',
  'tonto', 'tonta', 'sabe', 'tal', 'vez', 'whatsapp', 'instagram', 'facebook', 'tiktok', 'google', 'maps', 'prueba', 'test',
  'asdf', 'caca', 'pito', 'nose', 'nombre', 'ninguno', 'cualquiera', 'equis', 'otro', 'otra', 'igual', 'bien', 'mal',
  'naci', 'nacio', 'nacimos', 'creci', 'crecimos', 'originario', 'originaria', 'oriundo', 'oriunda',
]);

/** Al principio de una respuesta: "Pues estamos en…", "Mi negocio está en la ciudad de…". */
const RELLENO_LUGAR =
  /^(?:(?:pues|bueno|este|mira|oye|claro|s[ií]|ok|ah|eh|ya|mmm+)[\s,]+)*(?:(?:nosotros|yo)\s+)?(?:(?:estamos|estoy|est[aá]|vivimos|vivo|somos|soy|trabajamos|trabajo|atendemos|atiendo|nos\s+ubicamos|me\s+ubico|nos\s+encuentras|me\s+encuentras|(?:mi|el|nuestro|nuestra)\s+(?:negocio|local|taller|tienda)\s+(?:est[aá]|queda)|quedamos|queda|es)\s+)?(?:(?:ubicad[oa]s?|basad[oa]s?)\s+)?(?:(?:en|de|desde)\s+)?(?:la\s+ciudad\s+de\s+|el\s+municipio\s+de\s+|el\s+pueblo\s+de\s+)?/i;

/** Una respuesta corta fuera de la lista que parece nombre de lugar ("Zacatlán", "Estamos en Zacatlán, en el centro"). */
function lugarDesconocido(texto: string): string | null {
  const primero = texto.split(/[,;.!?\n()]|\s-\s/)[0] ?? '';
  const sinRelleno = primero.trim().replace(RELLENO_LUGAR, '');
  const candidato = sinRelleno.replace(/\s+(?:pero|y|e|cerca|junto|a\s+un\s+lado|por|en|colonia|col|centro)\b.*$/i, '').trim();
  if (!candidato || candidato.length > 40) return null;
  const partes = candidato.split(/\s+/);
  if (partes.length > 5) return null;
  if (!partes.every((p) => /^[\p{L}'’-]+$/u.test(p))) return null;
  const planas = partes.map(plano);
  if (planas.some((p) => NO_LUGAR.has(p)) || textoSospechoso(candidato) || esRisaORelleno(candidato)) return null;
  if (!planas.some((p) => p.length >= 3 && !CONECTORES.has(p))) return null;
  if (CONECTORES.has(planas[0])) return null;
  const parecido = lugarParecido(planas.join(' '));
  if (parecido) return parecido;
  return pareceNombreDeLugar(planas.join('')) ? tituloPropio(candidato) : null;
}

/**
 * ¿Se lee como nombre de lugar? Descarta tecleos al azar ("asdf", "qwerty", "mmmm"). Acepta nombres en náhuatl:
 * más de dos consonantes seguidas solo con "tl", "tz", "x" o "ch" (Ixtlahuaca, Tzintzuntzan).
 */
function pareceNombreDeLugar(letras: string): boolean {
  if (letras.length < 4 || /\d/.test(letras)) return false;
  const vocales = (letras.match(/[aeiou]/g) ?? []).length;
  if (vocales / letras.length < 0.25) return false;
  for (const grupo of letras.match(/[^aeiou]{3,}/g) ?? []) if (grupo.length > 4 || !/tl|tz|x|ch|ll|rr/.test(grupo)) return false;
  return !/(.)\1\1/.test(letras);
}

/** Una falta de dedo en una ciudad de la lista ("Queretaro", "Puebal", "Gudalajara") → la de la lista, si solo hay una. */
function lugarParecido(texto: string): string | null {
  const tolerancia = texto.length >= 7 ? 2 : texto.length >= 5 ? 1 : 0;
  if (!tolerancia) return null;
  const parecidos = new Set<string>();
  for (const lugar of LUGARES) {
    if (lugar.formas.some((f) => Math.abs(f.join(' ').length - texto.length) <= tolerancia && distancia(f.join(' '), texto) <= tolerancia)) parecidos.add(lugar.nombre);
  }
  return parecidos.size === 1 ? [...parecidos][0] : null;
}

/**
 * La ciudad en una respuesta libre ("Estamos en Puebla, en la colonia La Paz" → "Puebla"). Primero busca una
 * conocida (sin contar calles ni colonias); si no hay, acepta una respuesta corta que parezca nombre de lugar.
 * null si no se puede saber con seguridad.
 */
export function ciudadDeTexto(texto: string): string | null {
  const limpio = texto.replace(RE_URL, ' ').replace(RE_CORREO, ' ');
  const ps = palabrasDe(limpio);
  const hallado = mejorLugar(sinLugaresDePersona(ps, hallarLugares(ps).filter((h) => !h.esCalle)));
  if (hallado) return hallado.lugar.nombre;
  return lugarDesconocido(limpio);
}

/** ¿Es una ciudad o estado de la lista? Devuelve su nombre bien escrito ("queretaro" → "Querétaro"). */
export function lugarConocido(texto: string): string | null {
  const ps = palabrasDe(texto);
  const h = hallarLugares(ps).find((x) => x.desde === 0 && x.hasta === ps.length);
  return h?.lugar.nombre ?? null;
}

/** "colonia La Paz" → "La Paz". */
export function coloniaDeTexto(texto: string): string | null {
  const m = /(?:^|[^\p{L}])(?:colonia|col\.|col)\s+([^,;.\n()]{2,60})/iu.exec(texto);
  if (!m) return null;
  let nombre = m[1].replace(/\s+(?:en|cerca|junto|por|y|pero|a\s+un\s+lado|donde|que)\b.*$/i, '').trim();
  // "Centro de Puebla" → "Centro", "Del Valle de la CDMX" → "Del Valle" (la ciudad ya va aparte).
  const ps = palabrasDe(nombre);
  const lugar = hallarLugares(ps).find((h) => h.hasta === ps.length && h.desde > 0 && ['de', 'del', 'la'].includes(ps[h.desde - 1].plano));
  if (lugar) {
    const corte = ps[lugar.desde - 1].plano === 'la' && ps[lugar.desde - 2]?.plano === 'de' ? lugar.desde - 2 : ps[lugar.desde - 1].plano === 'la' ? -1 : lugar.desde - 1;
    if (corte > 0) nombre = nombre.slice(0, ps[corte].inicio).trim();
  } else {
    // "del valle cdmx" → "del valle": la ciudad al final, sin "de", va aparte (no "Colonia Nueva Puebla").
    const alFinal = hallarLugares(ps).find((h) => h.hasta === ps.length && h.desde > 0 && h.lugar.tipo === 'ciudad' && !h.esCalle);
    const quedan = alFinal ? ps.slice(0, alFinal.desde) : [];
    if (alFinal && !ANTES_DE_CIUDAD_EN_COLONIA.has(ps[alFinal.desde - 1].plano) && quedan.some((p) => !CONECTORES.has(p.plano))) {
      nombre = nombre.slice(0, ps[alFinal.desde].inicio).trim();
    }
  }
  const palabras = nombre.split(/\s+/).filter(Boolean);
  if (!palabras.length || palabras.length > 5 || nombre.length > 40) return null;
  if (!palabras.every((p) => /^[\p{L}\p{N}'’.-]+$/u.test(p))) return null;
  if (palabras.some((p) => NO_LUGAR.has(plano(p)) && !['centro', 'norte', 'sur', 'oriente', 'poniente'].includes(plano(p)))) return null;
  return comoNombrePropio(nombre);
}

const RE_CALLE = /(?:^|[^\p{L}])((?:calle|av\.?|avenida|blvd\.?|boulevard|bulevar|calzada|privada|prolongaci[oó]n|carretera|camino|paseo|circuito|cerrada|andador)\s+[^\n.!?]{2,140})/iu;

/**
 * Lo que dio de su ubicación, listo para una ficha o una página: "Av. Juárez 123, Centro, Puebla" (si trae calle con
 * número) o "Colonia La Paz, Puebla" (si trae colonia). null si no trae nada de eso.
 */
export function direccionDeTexto(texto: string, ciudad: string | null): string | null {
  const conCiudad = (d: string) => (ciudad && !plano(d).includes(plano(ciudad)) ? `${d}, ${ciudad}` : d);
  const calle = RE_CALLE.exec(texto);
  if (calle && /\d/.test(calle[1])) {
    const d = calle[1]
      .replace(/(?:\s+y|,)\s+(?:abrimos|abro|estamos|atendemos|atiendo|tenemos|vendemos|hacemos|somos|ah[ií]|de\s+\d|horario|tel|whats|mi\s+n[uú]mero)(?![a-záéíóúñü]).*$/i, '')
      .replace(/[\s,]+$/, '')
      .trim();
    const limpio = textoLimpio(d, 150);
    if (limpio && !traeEnlaceOCorreo(limpio)) return conCiudad(mayusculaInicial(limpio));
  }
  const colonia = coloniaDeTexto(texto);
  if (colonia) return conCiudad(`Colonia ${colonia}`);
  // "Tenemos local en el centro de Puebla" → "Centro, Puebla" (no "en el centro comercial…").
  const centro = RE_EN_EL_CENTRO.exec(texto);
  return centro ? conCiudad(centro[1] ? 'Centro Histórico' : 'Centro') : null;
}

const RE_EN_EL_CENTRO =
  /(?:^|[^\p{L}])en\s+el\s+centro(\s+hist[oó]rico)?(?![\p{L}])(?!\s+(?:comercial|de\s+salud|deportivo|cultural|de\s+convenciones|m[eé]dico|de\s+(?:atenci[oó]n|distribuci[oó]n|servicio|acopio)))/iu;

/* ═══════════════════════════ Nombre ═══════════════════════════ */

const GIROS_NOMBRE = 'negocio|marca|empresa|tienda|local|changarro|emprendimiento|proyecto|pasteler[ií]a|panader[ií]a|taquer[ií]a|est[eé]tica|cafeter[ií]a|restaurante|fonda|taller|consultorio|despacho|agencia|florer[ií]a|boutique|cocina|reposter[ií]a';

const FIN_PALABRA = '(?![a-záéíóúñü])';
/** Marcas fuertes: lo que sigue es el nombre aunque venga en minúsculas. */
const RE_NOMBRE_FUERTE = new RegExp(
  `(?:^|[\\s,.;:¡!¿?(])(?:(?:mi|el|la|nuestro|nuestra|su)\\s+(?:${GIROS_NOMBRE})\\s+)?(?:se\\s+llama(?:ba|n|r[aá])?${FIN_PALABRA}|nos\\s+llamamos${FIN_PALABRA}|nos\\s+conocen\\s+como|lleva\\s+por\\s+nombre|tiene\\s+por\\s+nombre|le\\s+puse(?:mos)?\\s+(?:de|por|como)\\s+nombre|de\\s+nombre|con\\s+el\\s+nombre\\s+de|(?:el\\s+|su\\s+)?nombre\\s+(?:es|de\\s+mi\\s+negocio\\s+es|del\\s+negocio\\s+es)|nombre\\s*:)\\s*:?\\s*`,
  'gi',
);
/** Marcas débiles: solo cuentan si el nombre viene con mayúscula o entre comillas ("mi negocio es una pastelería" no es nombre). */
const RE_NOMBRE_DEBIL = new RegExp(
  `(?:^|[\\s,.;:¡!¿?(])(?:(?:mi|el|nuestro|nuestra)\\s+(?:${GIROS_NOMBRE})\\s+es|llamad[oa]|le\\s+puse(?:mos)?)\\s+`,
  'gi',
);
/** "Mi hija se llama Ana": ese nombre no es el del negocio. */
const PERSONAS = new Set([
  'hija', 'hijo', 'hijas', 'hijos', 'esposa', 'esposo', 'mama', 'papa', 'madre', 'padre', 'hermana', 'hermano', 'socia', 'socio',
  'senora', 'senor', 'novia', 'novio', 'perro', 'perrita', 'perrito', 'gato', 'gatita', 'gatito', 'abuela', 'abuelo', 'tia', 'tio',
  'pastel', 'producto', 'platillo', 'postre', 'receta', 'paquete', 'promocion', 'servicio', 'tecnica', 'coleccion', 'modelo',
]);

const NO_NOMBRE = new Set([
  'como', 'igual', 'asi', 'que', 'nada', 'no', 'todavia', 'aun', 'ninguno', 'ninguna', 'x', 'equis', 'algo', 'pues', 'este', 'si',
  'de', 'por', 'para', 'con', 'en', 'a', 'un', 'una', 'mi', 'tu', 'su', 'nuestro', 'nuestra', 'yo', 'nosotros', 'porque', 'cuando',
]);

/**
 * Palabras donde se corta el nombre: "Dulce Lupita y estamos en Puebla" → "Dulce Lupita"; "PATITAS FELICES MI NUMERO
 * ES 4421234567" o "Tacos El Güero tel 81 1234 5678" → hasta antes de sus datos de contacto.
 */
const CORTE_NOMBRE =
  /\s+(?:(?:mi|nuestro|nuestra|su)\s+(?:n[uú]mero|tel[eé]fono|cel(?:ular)?|whats\s?app|whats|wasap|correo|mail|instagram|insta|facebook|face|p[aá]gina|direcci[oó]n|horario)|(?:tel[eé]fono|tel|cel(?:ular)?|whats\s?app|whats|wasap|n[uú]mero|informes|pedidos)\.?\s*:?\s*\+?\d|\+?\d[\d\s().-]{6,}|(?:y|e)\s+(?:estamos|somos|vendemos|vendo|hacemos|hago|tenemos|tengo|atendemos|atiendo|nos|me|lo|la|est[aá]|es|son|ofrecemos|ofrezco|damos|doy|trabajamos|trabajo|preparamos|preparo|estoy|tambi[eé]n|ya|ahora|ahorita)|que\s+(?:est[aá]|es|se|vende|hace|queda)|porque|pero|aunque|donde|cuando|ubicad[oa]s?|desde\s+hace|en\s+(?:la|el|mi|l[ií]nea|internet|redes|instagram|facebook|tiktok|whats\s?app|toda|todo|varios|varias))(?![a-záéíóúñü]).*$/i;

/** Corta el texto antes de "en Puebla", "de Monterrey", "desde Mérida". */
function cortarEnLugar(texto: string): string {
  const ps = palabrasDe(texto);
  const h = hallarLugares(ps).find((x) => !x.esCalle && x.desde > 0 && ['en', 'desde', 'de'].includes(ps[x.desde - 1].plano));
  if (!h) return texto;
  return texto.slice(0, ps[h.desde - 1].inicio).trim();
}

/** Valida y deja bonito un nombre de negocio. null si no parece uno. */
export function limpiarNombre(v: string | null | undefined): string | null {
  let t = textoLimpio(v, 80);
  if (!t) return null;
  t = t.replace(/^(?:se\s+llama|el\s+nombre\s+es|mi\s+negocio\s+es|nombre\s*:)\s*/i, '').replace(/[.,;:!¡?¿]+$/, '').trim();
  t = t.replace(/^["“'«‘]+|["”'»’]+$/g, '').trim();
  const palabras = t.split(/\s+/).filter(Boolean);
  if (!palabras.length || palabras.length > 6 || t.length < 2 || t.length > 50) return null;
  if (!/\p{L}/u.test(t) || /[?¿\n]/.test(t) || traeEnlaceOCorreo(t) || textoSospechoso(t) || esRisaORelleno(t)) return null;
  if (NO_NOMBRE.has(plano(palabras[0]))) return null;
  return comoNombrePropio(t);
}

function extraerNombre(resto: string): string | null {
  const t = resto.trim();
  const comillas = /^["“'«‘]([^"”'»’]{2,60})["”'»’]/.exec(t);
  if (comillas) return limpiarNombre(comillas[1]);
  let nombre = t.split(/[.,;:!?¡¿\n()]|\s[-–—]\s/)[0] ?? '';
  nombre = nombre.replace(CORTE_NOMBRE, '').replace(RE_Y_LO_QUE_HACE, '');
  nombre = cortarEnLugar(nombre);
  return limpiarNombre(nombre);
}

/** La palabra justo antes de `indice` ("mi hija se llama…" → "hija"). */
function palabraAntes(texto: string, indice: number): string {
  const m = /([\p{L}]+)[^\p{L}]*$/u.exec(texto.slice(0, indice));
  return m ? plano(m[1]) : '';
}

/* ───────────── "Florería Rosita", "Taller mecánico Hermanos Pérez": tipo de negocio + nombre propio ───────────── */

/** Tipos de local o negocio que suelen ir antes del nombre ("Panadería La Espiga"). Lista cerrada a propósito. */
const ESTABLECIMIENTOS =
  'pasteler[ií]a|panader[ií]a|taquer[ií]a|torter[ií]a|tortiller[ií]a|florer[ií]a|ferreter[ií]a|tlapaler[ií]a|papeler[ií]a|farmacia|est[eé]tica|barber[ií]a|peluquer[ií]a|sal[oó]n|spa|cafeter[ií]a|caf[eé]|restaurante|restaurant|fonda|cocina|loncher[ií]a|marisquer[ií]a|pizzer[ií]a|helader[ií]a|never[ií]a|dulcer[ií]a|reposter[ií]a|carnicer[ií]a|poller[ií]a|fruter[ií]a|abarrotes|tienda|boutique|zapater[ií]a|joyer[ií]a|[oó]ptica|muebler[ií]a|taller|consultorio|cl[ií]nica|veterinaria|despacho|agencia|estudio|academia|escuela|gimnasio|imprenta|lavander[ií]a|tintorer[ií]a|refaccionaria|vidrier[ií]a|herrer[ií]a|carpinter[ií]a|tapicer[ií]a|cerrajer[ií]a|llantera|autolavado|hotel|hostal|posada|guarder[ií]a|cantina|mezcaler[ií]a|cervecer[ií]a|vinater[ií]a|jugueter[ií]a|mercer[ií]a|forrajera';
/** El tipo, sin importar mayúsculas: "Panadería", "TALLER". */
const RE_TIPO_CABEZA = new RegExp(`^(?:${ESTABLECIMIENTOS})(?![\\p{L}])`, 'iu');
/** Lo que describe al tipo, SOLO en minúsculas: "mecánico", "dental", "de mariscos", "de belleza". */
const PALABRA_MODIFICADORA =
  'mec[aá]nic[oa]|dental|automotriz|el[eé]ctric[oa]|familiar|veterinari[oa]|m[eé]dic[oa]|infantil|canin[oa]|unisex|express|gourmet|artesanal|mexican[oa]|vegan[oa]|naturista|integral|fotogr[aá]fic[oa]|contable|jur[ií]dic[oa]|econ[oó]mica';
const RE_MODIFICADOR = new RegExp(
  `^\\s+(?:de|del|para)\\s+[a-záéíóúñü]{2,}(?:\\s+(?!(?:en|de|del|la|las|los|el|y|con|para|por|que)(?![\\p{L}]))[a-záéíóúñü]{2,})?(?![\\p{L}])`,
  'u',
);
/** "Mecánico", "DENTAL": estas sí, con o sin mayúscula (son palabras que nunca son el nombre). */
const RE_MODIFICADOR_PALABRA = new RegExp(`^\\s+(?:${PALABRA_MODIFICADORA})(?![\\p{L}])`, 'iu');
/**
 * El nombre propio, con mayúscula inicial o entre comillas (sin bandera "i": la mayúscula la puso el dueño). Los
 * conectores van completos: "La Casita del Pan", "Casa de las Flores" (no "La Casita de", "Casa de la").
 */
const RE_NOMBRE_PROPIO = /^\s+((?:["“«][^"”»\n]{2,40}["”»])|(?:['‘][^'’\n]{2,40}['’])|(?:[A-ZÁÉÍÓÚÑ][\p{L}'’.&-]*(?:\s+(?:(?:del|de|las|la|los|el|y|e)(?![\p{L}])|[A-ZÁÉÍÓÚÑ0-9][\p{L}\p{N}'’.&-]*))*))/u;
/** Títulos de persona: "Dra. Pérez", "Lic. Ramírez" dicen de quién es el negocio, no su nombre. */
const RE_TITULO_PERSONA = /^(?:dra|dr|lic|licda|ing|arq|sra|srta|sr|mtra|mtro|profa|prof|doctora?|licenciad[oa]|ingenier[oa]|maestr[oa])\.?(?![\p{L}])/iu;
/** "Dra. Pérez" → "Dra Pérez": el punto de un título no corta la frase. */
const RE_TITULO_CON_PUNTO = /(^|[^\p{L}])(dra|dr|lic|licda|ing|arq|sra|srta|sr|mtra|mtro|profa|prof|hnos|hnas|c[ií]a)\./giu;
function sinPuntoDeTitulo(t: string): string {
  return t.replace(RE_TITULO_CON_PUNTO, '$1$2');
}
/** Si el "nombre" empieza con algo que describe al tipo ("Taller Mecánico Hermanos…"), no se sabe dónde acaba el tipo. */
const RE_EMPIEZA_MODIFICADOR = new RegExp(`^(?:${PALABRA_MODIFICADORA}|de|del|para)(?![\\p{L}])`, 'iu');

export interface TipoYNombre {
  /** "Taller mecánico", "Florería". */
  tipo: string;
  /** "Hermanos Pérez", "Florería Rosita". */
  nombre: string;
}

/**
 * "Taller mecánico Hermanos Pérez en Querétaro" → tipo "Taller mecánico" · nombre "Hermanos Pérez".
 * "Florería Rosita" → tipo "Florería" · nombre "Florería Rosita" (un nombre de una sola palabra se queda con su tipo).
 * Solo si el nombre viene con mayúscula o entre comillas y no es una ciudad. null si no es así.
 */
export function tipoYNombre(texto: string): TipoYNombre | null {
  const t = sinEmojis(texto).trim();
  const cabeza = RE_TIPO_CABEZA.exec(t);
  if (!cabeza) return null;
  let tipo = cabeza[0];
  let resto = t.slice(cabeza[0].length);
  for (let i = 0; i < 3; i++) {
    const mod = RE_MODIFICADOR.exec(resto) ?? RE_MODIFICADOR_PALABRA.exec(resto);
    if (!mod) break;
    tipo += mod[0];
    resto = resto.slice(mod[0].length);
  }
  const propio = RE_NOMBRE_PROPIO.exec(resto);
  if (!propio) return null;
  const crudo = propio[1].trim();
  const comillas = /^["“«'‘]([^"”»'’]+)["”»'’]/.exec(crudo);
  if (!comillas && RE_EMPIEZA_MODIFICADOR.test(crudo)) return null;
  let nombre = comillas ? comillas[1] : crudo.replace(/(?:\s+(?:de|del|la|las|los|el|y|e))+$/i, '');
  nombre = cortarEnLugar(nombre).replace(CORTE_NOMBRE, '').trim();
  const limpio = limpiarNombre(nombre);
  if (!limpio || lugarConocido(limpio) || esRisaORelleno(limpio)) return null;
  // "Consultorio de nutrición de la Dra. Pérez": eso dice de quién es, no cómo se llama el negocio.
  if (RE_TITULO_PERSONA.test(limpio)) return null;
  const tipoBonito = mayusculaInicial(tipo.replace(/\s+/g, ' ').trim().toLowerCase());
  // Un nombre de una sola palabra se queda con su tipo, tal como lo escribió: "Florería Rosita", "Consultorio dental Sonrisas".
  const soloUna = limpio.split(/\s+/).length === 1 && !comillas;
  return { tipo: tipoBonito, nombre: soloUna ? `${tipo.replace(/\s+/g, ' ').trim()} ${limpio}` : limpio };
}

/** Busca "Tipo Nombre" al principio de la frase o de cada parte separada por comas o puntos. */
function tipoYNombreEnFrase(frase: string): TipoYNombre | null {
  const sinIntro = (s: string) =>
    s
      .trim()
      .replace(/^(?:(?:hola|buenas|buenos\s+d[ií]as|qu[eé]\s+tal)[\s,!.]*)+/i, '')
      .replace(/^(?:(?:tengo|tenemos|somos|es|mi\s+negocio\s+es|nuestro\s+negocio\s+es)\s+)?(?:(?:un|una|el|la)\s+)?/i, '');
  for (const parte of sinEmojis(frase).split(/[,;.!?\n]|\s[-–—]\s/)) {
    const r = tipoYNombre(sinIntro(parte));
    if (r) return r;
  }
  return null;
}

/** Primeras palabras que dicen dónde o cuándo, no cómo se llama ("…, Centro Histórico", "…, Lunes a Viernes"). */
const NO_NOMBRE_AL_FINAL = new Set([
  'centro', 'colonia', 'col', 'fraccionamiento', 'fracc', 'barrio', 'zona', 'avenida', 'av', 'calle', 'plaza', 'esquina', 'carretera',
  'km', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo', 'abierto', 'abiertos', 'horario', 'whatsapp', 'tel',
  'telefono', 'cel', 'celular', 'mexico', 'municipio', 'estado', 'cerca', 'frente', 'junto', 'atras', 'entre',
]);

/** Palabras comunes que, juntas, describen y no nombran ("XV Años y Bodas", "Envíos A Todo México"). */
const COMUNES_AL_FINAL = new Set([
  'xv', 'quince', 'anos', 'boda', 'bodas', 'bautizo', 'bautizos', 'comunion', 'comuniones', 'fiesta', 'fiestas', 'evento', 'eventos',
  'cumpleanos', 'graduacion', 'graduaciones', 'despedida', 'despedidas', 'baby', 'shower', 'todo', 'toda', 'todos', 'todas', 'tipo',
  'ocasion', 'ocasiones', 'pedido', 'pedidos', 'mayoreo', 'menudeo', 'entrega', 'entregas', 'envio', 'envios', 'domicilio', 'servicio',
  'servicios', 'republica', 'mexicana', 'pais', 'ciudad', 'zona', 'metropolitana', 'area', 'alrededores', 'whatsapp', 'facebook',
  'instagram', 'tiktok', 'internet', 'linea', 'online', 'precio', 'precios', 'calidad', 'garantia', 'a', 'al', 'por', 'para', 'con', 'en',
  'de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'o', 'mexico', 'dia', 'dias', 'hora', 'horas', 'abierto', 'cotiza', 'cotizaciones',
  'informes', 'info', 'pide', 'pidenos', 'llamanos', 'escribenos', 'mejor', 'mejores', 'gran', 'buen', 'buena', 'nuevo', 'nueva',
]);

/** Nombres de pila comunes: "Lupita Gómez" al final es una persona, no el negocio. */
const NOMBRES_DE_PILA = new Set([
  'lupita', 'lupe', 'guadalupe', 'maria', 'jose', 'juan', 'ana', 'luis', 'carlos', 'jorge', 'rosa', 'laura', 'patricia', 'paty',
  'fernanda', 'alejandra', 'alejandro', 'daniel', 'daniela', 'miguel', 'pedro', 'javier', 'francisco', 'antonio', 'martha', 'marta',
  'silvia', 'veronica', 'claudia', 'gabriela', 'gaby', 'monica', 'adriana', 'elena', 'sofia', 'valeria', 'diana', 'paola', 'andrea',
  'karla', 'mariana', 'ricardo', 'fernando', 'roberto', 'eduardo', 'sergio', 'raul', 'arturo', 'manuel', 'hector', 'alberto', 'jesus',
  'chuy', 'lalo', 'paco', 'memo', 'tono', 'mary', 'juanita', 'carmen', 'teresa', 'leticia', 'lety', 'gloria', 'alicia', 'beatriz',
  'irma', 'norma', 'sandra', 'susana', 'yolanda', 'angelica', 'araceli', 'brenda', 'cecilia', 'cristina', 'erika', 'esther', 'eva',
  'isabel', 'jessica', 'julia', 'liliana', 'lourdes', 'lucia', 'margarita', 'mercedes', 'miriam', 'nancy', 'olga', 'pilar', 'raquel',
  'rocio', 'ruth', 'sara', 'victoria', 'ximena', 'david', 'diego', 'enrique', 'gerardo', 'guillermo', 'ivan', 'jaime', 'joel', 'julio',
  'mario', 'martin', 'oscar', 'pablo', 'rafael', 'ramon', 'ruben', 'salvador', 'santiago', 'victor', 'emilio', 'hugo', 'omar', 'rodrigo',
]);

/**
 * "Somos una taquería en Monterrey, Tacos El Güero" → "Tacos El Güero": un nombre propio solo, al final, justo
 * después de la ciudad ("…en León, Muebles Ortega", "…en Chihuahua: Viajes Sol"). Sin la ciudad antes no se
 * adivina ("Vendo pasteles, XV Años y Bautizos" no es un nombre).
 */
function nombreAlFinal(frase: string): string | null {
  const m = /^(.*\S)\s*[,:]\s*([^,:;.!?\n]+?)\s*[.!]?\s*$/su.exec(frase.trim());
  if (!m) return null;
  const [, antes, parte] = m;
  const ps = palabrasDe(antes);
  const tras = hallarLugares(ps).find(
    (h) => !h.esCalle && h.hasta === ps.length && h.desde > 0 && ['en', 'de', 'desde'].includes(ps[h.desde - 1].plano),
  );
  if (!tras) return null;
  const palabras = parte.trim().split(/\s+/);
  if (palabras.length < 2 || palabras.length > 5) return null;
  const conMayuscula = palabras.every((p, i) => /^[\p{Lu}\d"“'‘«]/u.test(p) || (i > 0 && /^(?:de|del|la|las|los|el|y|e)$/.test(p)));
  if (!conMayuscula || RE_TIPO_CABEZA.test(parte.trim())) return null;
  if (NO_NOMBRE.has(plano(palabras[0])) || NO_NOMBRE_AL_FINAL.has(plano(palabras[0])) || RE_TITULO_PERSONA.test(parte.trim())) return null;
  // "…, XV Años y Bodas", "…, Servicio A Domicilio": puras palabras comunes no son un nombre.
  if (palabras.every((p) => COMUNES_AL_FINAL.has(plano(p)))) return null;
  // "…, Lupita Gómez": nombre y apellido de una persona (quizá el dueño firmando), no el del negocio.
  if (NOMBRES_DE_PILA.has(plano(palabras[0]))) return null;
  const limpio = limpiarNombre(parte);
  // Con un lugar conocido adentro ("Nuevo León", "San Pedro Garza García") no es un nombre.
  if (!limpio || lugarConocido(limpio) || hallarLugares(palabrasDe(parte)).some((h) => !h.esCalle)) return null;
  return limpio;
}

/**
 * ¿La frase dice que el negocio todavía no tiene nombre? ("todavía no tengo nombre para mi negocio", "aún no le pongo
 * nombre", "sin nombre todavía"). Entonces no se le pregunta cómo se llama.
 */
export function fraseSinNombre(frase: string): boolean {
  const p = plano(frase);
  return (
    /\b(?:todavia|aun) no (?:tengo|tiene|tenemos|le (?:he |hemos )?(?:puesto|pongo|ponemos))(?: un| el| ningun)? nombre\b/.test(p) ||
    /\bno (?:tengo|tiene|tenemos|le (?:he |hemos )?puesto) (?:todavia |aun )?(?:un |el |ningun )?nombre\b/.test(p) ||
    /\b(?:sin|no tiene) nombre (?:todavia|aun)\b/.test(p)
  );
}

/**
 * ¿La frase dice claro que todo es en línea? "Todo en línea", "solo por internet", "por Zoom", "tienda en línea", o un
 * servicio que se da en línea ("clases de inglés en línea", "asesorías online"). Si menciona un local, domicilio,
 * taller o zona, no se adivina: se le pregunta dónde atiende.
 */
export function enLineaPorFrase(frase: string): boolean {
  const p = plano(frase);
  if (/\b(?:local|locales|tienda fisica|sucursal|sucursales|taller|consultorio|oficina|domicilio|casa|zona|colonia|calle|avenida|mercado|plaza|puesto|restaurante|cafeteria|estetica|salon|negocio fisico)\b/.test(p)) return false;
  const claro = /\b(?:solo|solamente|unicamente|todo|100) (?:en linea|online|por internet|virtual)\b|\bpor (?:zoom|meet|videollamada|teams)\b|\btienda (?:en linea|online|virtual)\b/.test(p);
  const servicio = /\b(?:clases|cursos|asesorias|consultas|terapias?|coaching|mentorias|talleres|sesiones|tutorias)\b(?: \w+){0,5}? (?:en linea|online|virtuales?|a distancia)\b/.test(p);
  return claro || servicio;
}

/**
 * Faltas de ortografía muy comunes en los verbos con que el dueño cuenta su negocio ("bendo pasteles", "se yama",
 * "asemos", "q se llama"), solo para entender la frase: el nombre del negocio se queda tal como lo escribió.
 */
export function conVerbosBienEscritos(t: string): string {
  return t
    // "Bendo" con mayúscula solo al empezar una oración: en medio puede ser un nombre. Sin "bender" ni "yamada": son
    // nombres posibles ("Sushi Yamada").
    .replace(/(^|[.!?¡¿]\s*)B(end(?:o|emos|e|en))(?=\s+[a-záéíóúñ])/g, '$1V$2')
    .replace(/\bb(end(?:o|emos|e|en))(?=\s+[a-záéíóúñ])/g, 'v$1')
    .replace(/\b(se|nos|me|le|lo)\s+yam(a|amos|an|aba|o)\b/gi, (_m, p: string, r: string) => `${p} llam${r}`)
    .replace(/(^|[.!?¡¿]\s*)A([sc]emos|go)(?=\s+[a-záéíóúñ])/g, (_m, i: string, r: string) => `${i}H${r === 'go' ? 'ago' : 'acemos'}`)
    .replace(/\ba([sc]emos|go)(?=\s+[a-záéíóúñ])/g, (_m, r: string) => (r === 'go' ? 'hago' : 'hacemos'))
    .replace(/\b([nN])egosio\b/g, '$1egocio')
    .replace(/\b([qQ])(?=\s+(?:se|es|son|vend|hac|hag|tengo|tenemos|estamos|estoy)\b)/g, (_m, q: string) => (q === 'Q' ? 'Que' : 'que'));
}

/** ¿Todo el mensaje viene en mayúsculas? Entonces las mayúsculas no dicen cómo se escribe su nombre. */
function todoEnMayusculas(t: string): boolean {
  return (t.match(/\p{L}{2,}/gu) ?? []).length >= 6 && !/\p{Ll}/u.test(t);
}

/**
 * "…se llama Dulce Lupita" → "Dulce Lupita". "Me llamo Juan" NO cuenta: es el nombre del dueño, no del negocio.
 * "TENGO UNA ESTÉTICA… SE LLAMA PATITAS FELICES" → "Patitas Felices" (todo el mensaje en mayúsculas).
 */
export function nombreDeFrase(fraseOriginal: string): string | null {
  const nombre = nombreDeFraseBase(fraseOriginal);
  return nombre && todoEnMayusculas(fraseOriginal) ? tituloPropio(nombre) : nombre;
}

/**
 * "Hola, somos Tacos El Güero", "Somos La Casita del Pan": tras "somos", un nombre propio de dos o más palabras con
 * mayúscula. No cuenta si son personas ("Somos Lupita y Juan"), un lugar o si todo viene en mayúsculas.
 */
function nombreTrasSomos(frase: string): string | null {
  if (!/\p{Ll}/u.test(frase)) return null;
  const m = /(?:^|[\s,.;:¡!¿?(])somos\s+([^,.;:!?¡¿\n()]{3,60})/iu.exec(frase);
  const propio = m ? RE_NOMBRE_PROPIO.exec(` ${m[1]}`) : null;
  if (!propio) return null;
  const crudo = propio[1].trim().replace(/(?:\s+(?:de|del|la|las|los|el|y|e))+$/i, '');
  const fuertes = crudo.split(/\s+/).filter((p) => /^\p{Lu}/u.test(p) && !CONECTORES.has(plano(p)));
  if (fuertes.length < 2 || NOMBRES_DE_PILA.has(plano(fuertes[0])) || PERSONA_NO_GIRO.has(plano(fuertes[0]))) return null;
  const limpio = limpiarNombre(crudo.replace(CORTE_NOMBRE, ''));
  if (!limpio || lugarConocido(limpio) || hallarLugares(palabrasDe(limpio)).some((h) => !h.esCalle)) return null;
  return limpio;
}

function nombreDeFraseBase(fraseOriginal: string): string | null {
  const frase = conVerbosBienEscritos(sinPuntoDeTitulo(sinEmojis(fraseOriginal)));
  for (const fuerte of frase.matchAll(RE_NOMBRE_FUERTE)) {
    const inicio = (fuerte.index ?? 0) + (/^[\s,.;:¡!¿?(]/.test(fuerte[0]) ? 1 : 0);
    const antes = palabraAntes(frase, inicio);
    if (PERSONAS.has(antes)) continue;
    // "Mi nombre es Ana": es el nombre del dueño, no el de su negocio.
    if (['mi', 'yo'].includes(antes) && /^[\s,.;:¡!¿?(]*nombre\s/i.test(fuerte[0])) continue;
    const nombre = extraerNombre(frase.slice((fuerte.index ?? 0) + fuerte[0].length));
    if (nombre) return nombre;
  }
  for (const debil of frase.matchAll(RE_NOMBRE_DEBIL)) {
    const resto = frase.slice((debil.index ?? 0) + debil[0].length).trim();
    // "Mi negocio es La Esquina" sí; "Mi negocio es Una pastelería" no.
    if (/^["“'«‘]|^[A-ZÁÉÍÓÚÑ]/.test(resto) && !/^(?:[Uu]na?|[Dd]el?|[Ee]l|[Ll]as?|[Ll]os)\s+[a-záéíóúñ]/.test(resto)) {
      const nombre = extraerNombre(resto);
      if (nombre) return nombre;
    }
  }
  // "Somos 'La Casita del Pan', panadería…", "'La Casita del Pan', panadería…": entre comillas, al principio.
  const citado =
    /^\s*["“'«‘]([^"”'»’\n]{2,50})["”'»’]/.exec(frase) ??
    /(?:^|[\s,.;:¡!¿?(])(?:somos|soy|tengo|tenemos|es)\s+["“'«‘]([^"”'»’\n]{2,50})["”'»’]/i.exec(frase);
  if (citado && /^\p{Lu}/u.test(citado[1].trim())) {
    const nombre = limpiarNombre(citado[1]);
    if (nombre && !lugarConocido(nombre)) return nombre;
  }
  // "Panadería La Espiga, pan de fiesta…", "Taller mecánico Hermanos Pérez en Querétaro".
  const tipoNombre = tipoYNombreEnFrase(frase);
  if (tipoNombre) return tipoNombre.nombre;
  // "Somos una taquería en Monterrey, Tacos El Güero".
  const alFinal = nombreAlFinal(frase);
  if (alFinal) return alFinal;
  // "Somos Tacos El Güero 🌮".
  const trasSomos = nombreTrasSomos(frase);
  if (trasSomos) return trasSomos;
  // "Dulce Lupita: pasteles para bodas" / "Dulce Lupita - pasteles…" (nombre con mayúsculas antes de dos puntos o guion).
  const titulo = /^\s*([A-ZÁÉÍÓÚÑ][^:;\n]{1,40}?)\s*(?::|\s[-–—]\s)/.exec(frase);
  if (titulo && !/^(?:hola|buen[oa]s|mira|oye|qu[eé]|pues|bueno)\b/i.test(titulo[1])) return limpiarNombre(titulo[1]);
  return null;
}

const SIN_NOMBRE = /\b(?:no\s+(?:tiene|tengo|tenemos)(?:\s+(?:un\s+)?nombre)?|todav[ií]a\s+no|a[uú]n\s+no|sin\s+nombre|ninguno|no\s+s[eé]|no\s+lo\s+s[eé]|no\s+le\s+(?:he|hemos)\s+puesto)(?![a-záéíóúñü])/i;

/** Respuesta a "¿Cómo se llama tu negocio?": "Se llama Dulce Lupita", "Dulce Lupita", "dulce lupita". */
export function nombreDeRespuesta(respuesta: string): string | null {
  const texto = respuesta.replace(new RegExp(RE_URL.source, 'gi'), ' ').replace(new RegExp(RE_CORREO.source, 'gi'), ' ').trim();
  if (!/\p{L}/u.test(texto) || SIN_NOMBRE.test(texto)) return null;
  const deFrase = nombreDeFrase(texto);
  if (deFrase) return deFrase;
  const sinRelleno = texto
    .trim()
    .replace(/^(?:(?:pues|bueno|este|mira|claro|s[ií]|ok|ah|eh)[\s,]+)*/i, '')
    .replace(/^(?:se\s+llama|es|le\s+puse|le\s+pusimos|el\s+nombre\s+es|ser[ií]a)\s+/i, '')
    // "Pues Lupita nada más" → "Lupita".
    .replace(/[\s,]+(?:nada\s+m[aá]s|nom[aá]s|y\s+ya|solamente|y\s+listo|as[ií]\s+nada\s+m[aá]s)[.!\s]*$/i, '');
  if (sinRelleno.split(/\s+/).length > 10) return null;
  return extraerNombre(sinRelleno);
}

/* ═══════════════════════════ Giro y qué vende ═══════════════════════════ */

/**
 * Verbos con los que el dueño dice a qué se dedica. "objeto": lo que sigue es lo que vende ("vendo pasteles");
 * con sustantivo: el giro se nombra así ("reparo celulares" → "Reparación de celulares").
 */
const VERBOS: { formas: string; giro: 'objeto' | string }[] = [
  { formas: 'vendo|vendemos|vender|vendiendo|comercializo|comercializamos|ofrezco|ofrecemos|ofrecer|doy|damos|dar|sirvo|servimos|imparto|impartimos|impartir', giro: 'objeto' },
  { formas: 'hago|hacemos|hacer|fabrico|fabricamos|fabricar|elaboro|elaboramos|elaborar|preparo|preparamos|preparar|cocino|cocinamos|cocinar|horneo|horneamos|hornear|produzco|producimos|producir|tejo|tejemos|tejer|personalizo|personalizamos|personalizar', giro: 'objeto' },
  { formas: 'reparo|reparamos|reparar|compongo|componemos|componer', giro: 'Reparación de' },
  { formas: 'instalo|instalamos|instalar', giro: 'Instalación de' },
  { formas: 'diseño|diseñamos|diseñar', giro: 'Diseño de' },
  { formas: 'rento|rentamos|rentar|alquilo|alquilamos|alquilar', giro: 'Renta de' },
  { formas: 'organizo|organizamos|organizar', giro: 'Organización de' },
  { formas: 'limpio|limpiamos|limpiar', giro: 'Limpieza de' },
  { formas: 'construyo|construimos|construir', giro: 'Construcción de' },
  { formas: 'cuido|cuidamos|cuidar', giro: 'Cuidado de' },
  { formas: 'enseño|enseñamos|enseñar', giro: 'Clases de' },
  { formas: 'importo|importamos|importar', giro: 'Importación de' },
  { formas: 'distribuyo|distribuimos|distribuir', giro: 'Distribución de' },
  { formas: 'transporto|transportamos|transportar', giro: 'Transporte de' },
  { formas: 'decoro|decoramos|decorar', giro: 'Decoración de' },
  { formas: 'lavo|lavamos|lavar', giro: 'Lavado de' },
  { formas: 'confecciono|confeccionamos|confeccionar|coso|cosemos|coser', giro: 'Confección de' },
  { formas: 'bordo|bordamos|bordar', giro: 'Bordado de' },
  { formas: 'fotografío|fotografio|fotografiamos|fotografiar', giro: 'Fotografía de' },
  { formas: 'cultivo|cultivamos|cultivar|siembro|sembramos|sembrar', giro: 'Cultivo de' },
  { formas: 'maquilo|maquilamos|maquilar', giro: 'Maquila de' },
];
const GIRO_DE_VERBO = new Map<string, string>();
for (const v of VERBOS) for (const f of v.formas.split('|')) GIRO_DE_VERBO.set(f, v.giro);
const LIMITE = '(?:^|[\\s,.;:¡!¿?"“(])';
const RE_VERBO = new RegExp(`${LIMITE}(?:(?:yo|nosotros|ya|tambi[eé]n|solo|s[oó]lo|principalmente|nada\\s+m[aá]s)\\s+)?(${[...GIRO_DE_VERBO.keys()].join('|')})\\s+(.+)$`, 'is');
/** "Tengo una estética", "Somos una agencia de viajes", "Mi negocio es una pastelería", "Me dedico a la fotografía". */
const RE_SER = new RegExp(
  `${LIMITE}(?:(?:tengo|tenemos|manejo|manejamos|atiendo|atendemos)\\s+(?:un|una)\\s+|(?:soy|somos)\\s+(?:(?:una?|el|la)\\s+)?|(?:mi|el|nuestro|nuestra)\\s+(?:negocio|emprendimiento|empresa)\\s+es\\s+(?:un|una|de)\\s+|(?:mi|nuestro)\\s+(?:negocio|negocito|changarro|emprendimiento)\\s+de\\s+|es\\s+(?:un|una)\\s+|(?:me|nos)\\s+dedic(?:o|amos)\\s+a\\s+)(.+)$`,
  'is',
);

/** Donde termina lo que vende: "pasteles para bodas, se llama…" → "pasteles para bodas". */
const CORTE_GIRO = [
  /,?\s+(?:y\s+)?(?:que\s+)?se\s+llama(?:n|ba)?\b/i,
  /,?\s+(?:llamad[oa]s?|de\s+nombre|con\s+el\s+nombre)\b/i,
  /,?\s+(?:y\s+)?(?:estamos|estoy|somos|soy|tenemos|tengo|atendemos|atiendo|trabajamos|trabajo|vivimos|vivo|nos\s+ubicamos|ubicad[oa]s?|me\s+llamo|mi\s+nombre|mi\s+negocio|el\s+negocio)\b/i,
  /,\s+(?:en|desde|por|con|para|pero|aunque|porque|ya\s+que|y|e|o|tambi[eé]n|cerca|junto|todo|todos|todas|aqu[ií]|ac[aá]|all[aá]|me|nos|mi|su|el|la)(?![a-záéíóúñü])/i,
  /[.!?;:\n()]|\s[-–—]\s/,
  // "Estética canina, bañamos y cortamos perritos" o "arreglos para eventos y entregamos a domicilio": tras la coma
  // o la "y" viene otra cosa que hacen, ya no el tipo.
  /(?:,|\s+[ye])\s+(?!(?:ramos|gramos|pr[eé]stamos|reclamos|primos|m[ií]nimos|[uú]ltimos|racimos|extremos)(?![\p{L}]))[\p{L}]+(?:amos|emos|imos)(?![\p{L}])/iu,
  /\s+[ye]\s+(?:entrego|reparto|llevo|env[ií]o|mando|atiendo|abro)(?![\p{L}])/iu,
  /\s+(?:en|desde)\s+(?:la\s+ciudad|el\s+estado|el\s+municipio|el\s+centro|mi\s+casa|casa)\b/i,
  // "Puesto de tacos en el mercado de Coyoacán", "Tiendita de abarrotes en mi colonia": dónde está no va en el giro.
  /\s+en\s+(?:el|la|los|las|mi|un|una|nuestro|nuestra|su)\s+(?:mercado|plaza|tianguis|central|colonia|barrio|fraccionamiento|fracc|calle|avenida|local|zona|pueblo|esquina|parque|mall|centro\s+comercial|unidad|terminal|cochera|garage|garaje)(?![\p{L}])/iu,
  // "Tamales los fines de semana", "Tacos de canasta todos los días", "Clases de yoga en las mañanas": cuándo trabaja no
  // va en el giro ("por encargo" o "sobre pedido" sí: dicen cómo es su negocio).
  /\s+(?:los|todos\s+los|cada|en\s+los|solo\s+los|nada\s+m[aá]s\s+los)\s+(?:fines?\s+de\s+semana|domingos?|s[aá]bados?|lunes|martes|mi[eé]rcoles|jueves|viernes|d[ií]as(?:\s+festivos)?|ma[nñ]anas|tardes|noches)(?![\p{L}])/iu,
  /\s+(?:diario|a\s+diario|entre\s+semana|de\s+lunes\s+a\s+(?:viernes|s[aá]bado|domingo)|(?:en|por)\s+las\s+(?:ma[nñ]anas|tardes|noches)|en\s+temporada|por\s+temporada)(?![\p{L}])/iu,
  // "Consultorio de nutrición de la Dra. Pérez", "Pasteles de doña Lupe": de quién es no va en el giro.
  /\s+(?:de|del)\s+(?:la\s+|el\s+)?(?:dra|dr|lic|licda|ing|arq|sra|srta|sr|mtra|mtro|profa|prof|doctora?|licenciad[oa]|ingenier[oa]|maestr[oa]|se[ñn]ora?|don|do[ñn]a)(?![\p{L}])/iu,
  // "Consultorio dental dra. Martínez" (sin "de la"): igual.
  /\s+(?:dra|dr|lic|licda|ing|arq|mtra|mtro|profa|prof)\.?\s+(?=\p{L})/iu,
];

const ARTICULO_INICIAL = /^(?:unos|unas|un|una|los|las|el|la|mis|nuestros|nuestras|puros|puras|puro|pura)\s+/i;
// "No tengo", "Aún no", "Todavía no tiene nombre" a "¿Qué vendes?" no son un giro.
const NO_GIRO_INICIO = new Set(['de', 'a', 'que', 'lo', 'todo', 'nada', 'algo', 'eso', 'esto', 'mas', 'mucho', 'muchos', 'bien', 'mal', 'como', 'en', 'con', 'por', 'para', 'muy', 'ahi', 'aqui', 'se', 'me', 'te', 'le', 'nos', 'mi', 'tu', 'su', 'no', 'aun', 'todavia', 'tampoco', 'ninguno', 'ninguna', 'nunca', 'jamas']);
// "Tengo un negocio" no dice qué vende: "Negocio" no es un giro (la Gerenta pregunta qué vende).
const GENERICOS = new Set([
  'cosas', 'productos', 'servicios', 'de todo', 'varias cosas', 'muchas cosas', 'lo que sea', 'todo',
  'negocio', 'negocito', 'mi negocio', 'un negocio', 'negocio propio', 'pequeno negocio', 'changarro', 'changarrito',
  'emprendimiento', 'empresa', 'empresita', 'mi empresa', 'pyme', 'proyecto', 'local', 'comercio', 'marca',
]);

/** `producto`: lo que sigue a "vendo", "hago"… (ahí "de Chiapas" es su origen, no dónde está). */
/**
 * "Pasteles y hago galletas" → "Pasteles y galletas"; "Celulares y reparo laptops" → "Celulares y reparación de
 * laptops"; "Uñas y también pestañas" → "Uñas y pestañas": el verbo no es parte de lo que vende.
 */
const RE_Y_OTRO_PRODUCTO = new RegExp(`(\\s+[ye])\\s+(?:(tambi[eé]n)\\s+)?(?:(${[...GIRO_DE_VERBO.keys()].join('|')})\\s+)?(?=[a-záéíóúñ])`, 'giu');

function sinVerboTrasY(x: string): string {
  return x.replace(RE_Y_OTRO_PRODUCTO, (todo: string, y: string, tambien?: string, verbo?: string) => {
    if (!verbo) return tambien ? `${y} ` : todo;
    const tipo = GIRO_DE_VERBO.get(verbo.toLowerCase());
    return !tipo ? todo : tipo === 'objeto' ? `${y} ` : `${y} ${tipo.toLowerCase()} `;
  });
}

function recortarGiro(original: string, producto = false): string {
  const x = sinVerboTrasY(original);
  let corte = x.length;
  for (const re of CORTE_GIRO) {
    const m = re.exec(x);
    if (m && m.index < corte) corte = m.index;
  }
  // "…para toda ocasión aquí en Puebla": sin la ciudad, el "aquí" queda colgando.
  return cortarEnLugarGiro(x.slice(0, corte), producto)
    .replace(/(?:[\s,]+(?:aqu[ií]|ac[aá]|all[aá]|ah[ií]))+[\s,]*$/i, '')
    .replace(/[\s,]+$/, '')
    .trim();
}

/**
 * "taller de motos el chino" → "taller de motos": tras el tipo de local (y lo que lo describe), "el/la <palabra>"
 * es su nombre aunque venga en minúsculas. No se guarda como nombre (no se sabe dónde acaba); solo no va en el giro.
 */
function sinNombreTrasTipo(x: string): string {
  const t = x.trim();
  const cabeza = RE_TIPO_CABEZA.exec(t);
  if (!cabeza) return x;
  let tipo = cabeza[0];
  let sigue = t.slice(cabeza[0].length);
  for (let i = 0; i < 3; i++) {
    const mod = RE_MODIFICADOR.exec(sigue) ?? RE_MODIFICADOR_PALABRA.exec(sigue);
    if (!mod) break;
    tipo += mod[0];
    sigue = sigue.slice(mod[0].length);
  }
  return /^\s+(?:el|la|los|las|don|do[ñn]a)\s+\p{L}/iu.test(sigue) ? tipo.trim() : x;
}

/**
 * Como `cortarEnLugar`, pero "de <lugar>" solo se corta tras un tipo de local ("Pastelería de Puebla" → "Pastelería"):
 * en un producto es su origen y se queda ("Café de Chiapas", "Mole de Puebla").
 */
function cortarEnLugarGiro(texto: string, producto = false): string {
  const ps = palabrasDe(texto);
  const deEsDonde = !producto && RE_TIPO_CABEZA.test(texto.trim().replace(ARTICULO_INICIAL, ''));
  const h = hallarLugares(ps).find(
    (x) => !x.esCalle && x.desde > 0 && (['en', 'desde'].includes(ps[x.desde - 1].plano) || (deEsDonde && ps[x.desde - 1].plano === 'de')),
  );
  if (!h) return texto;
  return texto.slice(0, ps[h.desde - 1].inicio).trim();
}

function giroValido(x: string): string | null {
  const t = x
    .replace(ARTICULO_INICIAL, '')
    .replace(/^(?:negocio|negocito|changarro|emprendimiento|empresa|giro)\s+(?:de|del)\s+(?:la\s+|el\s+|los\s+|las\s+)?/i, '')
    .trim();
  const palabras = t.split(/\s+/).filter(Boolean);
  if (!palabras.length || palabras.length > 12 || t.length > 100) return null;
  if (!/\p{L}/u.test(t) || traeEnlaceOCorreo(t) || /\d{6,}/.test(t.replace(/\D/g, '')) || textoSospechoso(t)) return null;
  if (NO_GIRO_INICIO.has(plano(palabras[0])) || GENERICOS.has(plano(t)) || esRisaORelleno(t)) return null;
  // "Pasteles Para Bodas" o "PASTELES PARA BODAS" → "Pasteles para bodas": un giro es una descripción, no un nombre.
  const largas = palabras.filter((p) => /\p{L}{3,}/u.test(p));
  const todoMayusculas = /\p{Lu}/u.test(t) && !/\p{Ll}/u.test(t);
  const todoTitulo = largas.length >= 2 && largas.every((p) => /^\p{Lu}/u.test(p));
  const bonito = todoMayusculas || todoTitulo ? conLugaresBienEscritos(mayusculaInicial(t.toLowerCase())) : t;
  // "xv años" → "XV años".
  return bonito.replace(/(^|[\s(])xv(?=[\s),.]|$)/gi, '$1XV');
}

/** "Tacos estilo sinaloa" → "Tacos estilo Sinaloa": los lugares conocidos conservan su nombre bien escrito. */
function conLugaresBienEscritos(t: string): string {
  const ps = palabrasDe(t);
  let r = t;
  for (const h of hallarLugares(ps).sort((a, b) => b.desde - a.desde)) {
    r = r.slice(0, ps[h.desde].inicio) + h.lugar.nombre + r.slice(ps[h.hasta - 1].fin);
  }
  return r;
}

/** Por dónde vende no es parte del giro (sí de lo que vende): "Ropa por Instagram" → "Ropa". "Por catálogo" sí es giro. */
const RE_CANAL =
  /\s+(?:por|en|a\s+trav[eé]s\s+de|v[ií]a|desde)\s+(?:mi\s+|el\s+|la\s+|las\s+|los\s+)?(?:instagram|insta|facebook|face|fb|tik\s?tok|whats\s?app|whats|internet|redes(?:\s+sociales)?|mercado\s*libre|amazon|l[ií]nea|online|p[aá]gina(?:\s+web)?|tienda\s+en\s+l[ií]nea|zoom|google\s+meet|meet|teams|skype|videollamadas?|llamadas?)(?![\p{L}]).*$/iu;

/** "Uñas acrílicas a domicilio" → "Uñas acrílicas": cómo atiende tampoco es el giro (sí va en lo que vende). */
const RE_A_DOMICILIO = /\s+(?:y\s+)?(?:con\s+)?(?:servicio\s+)?a\s+domicilio(?![\p{L}]).*$/iu;

function sinCanal(t: string): string {
  const x = t.replace(RE_CANAL, '').replace(RE_A_DOMICILIO, '').trim();
  return x.length >= 3 ? x : t;
}

/** Un giro de más de 60 letras se acorta en la primera coma o "y" ("Pasteles para bodas, XV años y…" → "Pasteles para bodas"). */
function giroCorto(t: string): string {
  if (t.length <= 60) return t;
  const m = /,\s|\s+y\s+/.exec(t);
  return m && m.index >= 3 ? t.slice(0, m.index).trim() : t.slice(0, 60).replace(/\s+\S*$/, '').trim();
}

export interface GiroDeFrase {
  /** "Pasteles para bodas", "Reparación de celulares", "Estética". */
  giro: string;
  /** Lo que vende en sus palabras, si lo dijo ("vendo …", "hago …"). null si solo dijo qué es ("tengo una estética"). */
  queVende: string | null;
}

function giroDeVerbo(verbo: string, resto: string): GiroDeFrase | null {
  const tipo = GIRO_DE_VERBO.get(verbo.toLowerCase());
  if (!tipo) return null;
  const x = giroValido(recortarGiro(resto, true));
  if (!x) return null;
  const vende = mayusculaInicial(tipo === 'objeto' ? x : `${tipo} ${x.replace(ARTICULO_INICIAL, '')}`);
  return { giro: giroCorto(sinCanal(vende)), queVende: vende.length <= 160 ? vende : giroCorto(vende) };
}

/** "de 6 a 10", "9:00 - 18:00", "8 am", "24 horas". */
const RE_HORARIO = /\b\d{1,2}(?::\d{2})?\s*(?:a|-|–|y|hasta)\s*\d{1,2}(?::\d{2})?\b|\b\d{1,2}(?::\d{2})?\s*(?:am|pm|hrs?|horas?)\b/i;

/** "Panadería La Espiga, pan de fiesta y pasteles, en Tlaxcala" → "Pan de fiesta y pasteles" (lo que sigue al nombre). */
function queVendeTrasNombre(texto: string): string | null {
  const siguiente = texto.split(/,/)[1]?.trim() ?? '';
  if (!siguiente || !/^[a-záéíóúñü]/.test(siguiente)) return null;
  const primera = plano(siguiente.split(/\s+/)[0] ?? '');
  if (NO_FRASE_NOMINAL.has(primera) || GIRO_DE_VERBO.has(primera)) return null;
  // "…, abrimos de 6 a 10": un verbo ("abrimos", "atendemos") o un horario no es lo que vende.
  if (/(?:amos|emos|imos)$/.test(primera) || RE_HORARIO.test(siguiente)) return null;
  const x = giroValido(recortarGiro(siguiente));
  return x && x.split(/\s+/).length <= 8 ? mayusculaInicial(x) : null;
}

const NO_FRASE_NOMINAL = new Set([
  'hola', 'buenas', 'buenos', 'buen', 'quiero', 'queremos', 'necesito', 'necesitamos', 'busco', 'buscamos', 'ayudame', 'ayudenme',
  'ayuda', 'tengo', 'tenemos', 'soy', 'somos', 'estoy', 'estamos', 'es', 'son', 'hay', 'mi', 'mis', 'nuestro', 'nuestra', 'me', 'nos',
  'yo', 'nosotros', 'que', 'como', 'donde', 'quien', 'cual', 'por', 'para', 'con', 'sin', 'si', 'no', 'ya', 'pues', 'bueno', 'este',
  'esta', 'mira', 'oye', 'ok', 'gracias', 'el', 'la', 'los', 'las', 'un', 'una', 'se', 'le', 'lo', 'en', 'de', 'a', 'y', 'o',
  'ignora', 'olvida', 'eres', 'responde', 'escribe', 'dime', 'haz', 'publica', 'borra',
]);

/**
 * Giro y lo que vende, a partir de la frase del dueño:
 *   "Vendo pasteles para bodas, se llama Dulce Lupita" → { giro: "Pasteles para bodas", queVende: "Pasteles para bodas" }
 *   "Reparo celulares en Puebla"                       → { giro: "Reparación de celulares", queVende: igual }
 *   "Tengo una estética en Monterrey"                  → { giro: "Estética", queVende: null }
 * null si no lo dice claro.
 */
/** "Soy emprendedora y vendo…": eso habla de la persona, no del negocio. */
const PERSONA_NO_GIRO = new Set([
  'persona', 'personas', 'senora', 'senor', 'mama', 'papa', 'emprendedora', 'emprendedor', 'emprendedoras', 'emprendedores', 'mujer',
  'hombre', 'chava', 'chavo', 'muchacha', 'muchacho', 'estudiante', 'ama', 'jubilada', 'jubilado', 'familia', 'pareja', 'nuevo', 'nueva',
  'nuevos', 'nuevas', 'pequeno', 'pequena', 'pequenos', 'pequenas', 'chiquito', 'chiquita',
]);
, 'isu');
const RE_Y_VERBO = new RegExp(`\\s+(?:y|e)\\s+(?:${[...GIRO_DE_VERBO.keys()].join('|')})\\b.*$`, 'is');

/** "Pasteles para bodas de Puebla" si su ciudad es Puebla → "Pasteles para bodas": ahí "de Puebla" es dónde está. */
function sinSuCiudad(texto: string, ciudad: string | null): string {
  if (!ciudad) return texto;
  const ps = palabrasDe(texto);
  const h = hallarLugares(ps).find((x) => x.hasta === ps.length && x.desde > 0 && x.lugar.nombre === ciudad);
  if (!h) return texto;
  const previa = ps[h.desde - 1].plano;
  const corte = previa === 'de' ? h.desde - 1 : previa === 'la' && ps[h.desde - 2]?.plano === 'de' ? h.desde - 2 : -1;
  const x = corte > 0 ? texto.slice(0, ps[corte].inicio).trim() : '';
  return x.length >= 3 ? x : texto;
}

export function giroDeFrase(frase: string): GiroDeFrase | null {
  const r = giroDeFraseBase(frase);
  if (!r) return null;
  // "Somos Tacos El Güero": eso es cómo se llama, no a qué se dedica (la Gerenta le pregunta qué vende).
  const nombre = nombreDeFrase(frase);
  if (nombre && plano(r.giro) === plano(nombre)) return null;
  const ciudad = ciudadDeFrase(frase);
  return { giro: sinSuCiudad(r.giro, ciudad), queVende: r.queVende ? sinSuCiudad(r.queVende, ciudad) : null };
}

/** Tipos que solos no dicen a qué se dedica ("Tengo una tienda, vendo ropa": el giro es la ropa). */
const CABEZA_GENERICA = /^(?:tienda|cocina|estudio|agencia|despacho|taller|consultorio|cl[ií]nica|academia|escuela|sal[oó]n|abarrotes)$/i;

/**
 * "Tengo una pastelería", "Somos una agencia de viajes", "Es una cocina económica": el tipo de negocio que dijo el
 * dueño, solo si dice algo por sí mismo. null si no lo dijo o si es genérico ("una tienda", "un taller").
 */
function tipoDicho(texto: string): string | null {
  const ser = RE_SER.exec(texto);
  return ser ? tipoAlPrincipio(ser[1].trim()) : null;
}

/** "Agencia de viajes en León…" → "Agencia de viajes"; "Florería Las Margaritas…" → "Florería"; "Tienda…" → null. */
function tipoAlPrincipio(resto: string): string | null {
  const cabeza = RE_TIPO_CABEZA.exec(resto);
  if (!cabeza) return null;
  let tipo = cabeza[0];
  let sigue = resto.slice(cabeza[0].length);
  let conModificador = false;
  for (let i = 0; i < 3; i++) {
    const mod = RE_MODIFICADOR.exec(sigue) ?? RE_MODIFICADOR_PALABRA.exec(sigue);
    if (!mod) break;
    tipo += mod[0];
    sigue = sigue.slice(mod[0].length);
    conModificador = true;
  }
  if (!conModificador && CABEZA_GENERICA.test(cabeza[0])) return null;
  const x = cortarEnLugarGiro(tipo.replace(/\s+/g, ' ').trim(), false).trim();
  return x.length >= 3 ? mayusculaInicial(x.toLowerCase()) : null;
}

function giroDeFraseBase(frase: string): GiroDeFrase | null {
  const texto = conVerbosBienEscritos(sinPuntoDeTitulo(sinRisas(sinEmojis(frase))))
    .replace(new RegExp(RE_URL.source, 'gi'), ' ')
    .replace(new RegExp(RE_CORREO.source, 'gi'), ' ');
  // Primero lo que hace ("vendo…", "reparo…"): es lo más concreto.
  const verbo = RE_VERBO.exec(texto);
  if (verbo) {
    const r = giroDeVerbo(verbo[1], verbo[2]);
    if (r) {
      // "Tengo una pastelería…, hacemos pasteles de tres leches" o "Florería Las Margaritas, Querétaro. Hacemos
      // arreglos…": el giro es el tipo que dijo y lo que hace es lo que vende.
      const tipo = tipoDicho(texto) ?? (verbo.index > 0 ? tipoAlPrincipio(texto.trim()) : null);
      return tipo ? { giro: tipo, queVende: r.queVende ?? r.giro } : r;
    }
  }
  const ser = RE_SER.exec(texto);
  if (ser) {
    // "Somos 'La Casita del Pan', panadería en Querétaro": el nombre entre comillas no es el giro.
    let resto = ser[1].trim().replace(/^["“'«‘][^"”'»’\n]{2,50}["”'»’]\s*,?\s*(?=\S)/, '');
    // "Somos Tacos El Güero, taquería en Monterrey": su nombre tampoco es el giro.
    const trasSomos = /^(?:soy|somos)\s/i.test(ser[0].trim().replace(/^[\s,.;:¡!¿?"“(]+/, '')) ? nombreTrasSomos(texto) : null;
    if (trasSomos && resto.toLowerCase().startsWith(trasSomos.toLowerCase())) resto = resto.slice(trasSomos.length).replace(/^\s*[,:–—-]?\s*/, '');
    // "Me dedico a vender ropa" → como "vendo ropa".
    const infinitivo = /^(\p{L}+)\s+(.+)$/su.exec(resto);
    if (infinitivo && GIRO_DE_VERBO.has(infinitivo[1].toLowerCase())) {
      const r = giroDeVerbo(infinitivo[1], infinitivo[2]);
      if (r) return r;
    }
    // "Tengo una Florería Rosita en Oaxaca": el giro es el tipo, sin el nombre.
    const conNombre = tipoYNombre(resto);
    if (conNombre) return { giro: conNombre.tipo, queVende: queVendeTrasNombre(resto) };
    const x = giroValido(sinNombreTrasTipo(recortarGiro(resto.replace(RE_Y_VERBO, ''))));
    if (x && !PERSONA_NO_GIRO.has(plano(x.split(/\s+/)[0]))) return { giro: giroCorto(mayusculaInicial(sinCanal(x))), queVende: null };
  }
  // Sin verbo: "Pasteles para bodas en Puebla", "Dulce Lupita: pasteles para bodas".
  const trasTitulo = texto.replace(/^\s*[A-ZÁÉÍÓÚÑ][^:;\n]{1,40}?\s*(?::|\s[-–—]\s)\s*/, '').trim();
  // "Taller mecánico Hermanos Pérez en Querétaro", "Panadería La Espiga, pan de fiesta…": el giro es el tipo.
  const alInicio = tipoYNombre(trasTitulo);
  if (alInicio) return { giro: alInicio.tipo, queVende: queVendeTrasNombre(trasTitulo) };
  const enOtraParte = () => {
    const tn = tipoYNombreEnFrase(texto);
    return tn ? { giro: tn.tipo, queVende: null } : null;
  };
  const nominal = sinNombreTrasTipo(recortarGiro(trasTitulo));
  const primera = nominal.split(/\s+/)[0] ?? '';
  if (!primera || NO_FRASE_NOMINAL.has(plano(primera)) || GIRO_DE_VERBO.has(primera.toLowerCase()) || nominal.split(/\s+/).length > 8) return enOtraParte();
  const x = giroValido(nominal);
  return x ? { giro: giroCorto(mayusculaInicial(sinCanal(x))), queVende: mayusculaInicial(x) } : enOtraParte();
}

/** Valida un giro que propone la IA. "Vendo pasteles" → "Pasteles". null si no parece un giro. */
export function limpiarGiro(v: string | null | undefined): string | null {
  const t = textoLimpio(typeof v === 'string' ? sinRisasNiMuletillas(v) : v, 120);
  if (!t) return null;
  const deFrase = /^\s*(?:yo\s+|nosotros\s+)?(\p{L}+)\s+(.+)$/su.exec(t);
  if (deFrase && GIRO_DE_VERBO.has(deFrase[1].toLowerCase())) return giroDeVerbo(deFrase[1], deFrase[2])?.giro ?? null;
  // "Florería Rosita" como giro → "Florería": el nombre no va en el giro.
  const conNombre = tipoYNombre(t);
  if (conNombre) return conNombre.tipo;
  const x = giroValido(t.replace(/[.!;:]+$/, ''));
  return x && x.length <= 70 ? mayusculaInicial(sinCanal(x)) : null;
}

/* ═══════════════════════════ Teléfonos y correo ═══════════════════════════ */

export interface Telefono {
  /** 10 dígitos de México, o null si es de otro país. */
  nacional: string | null;
  /** Para wa.me: "522221234567". */
  whatsapp: string;
  /** Para mostrar: "222 123 4567" · "55 1234 5678" · "+1 5551234567". */
  bonito: string;
}

function bonitoMx(n: string): string {
  return /^(55|56|33|81)/.test(n) ? `${n.slice(0, 2)} ${n.slice(2, 6)} ${n.slice(6)}` : `${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`;
}

/** "No uso WhatsApp", "sin WhatsApp", "WhatsApp no", "solo llamadas": el número que da no es de WhatsApp. */
export function diceQueNoTieneWhatsapp(texto: string): boolean {
  const p = plano(texto);
  const whats = '(?:whats\\s?app|whats|wasap|guasap|wats)';
  return (
    new RegExp(`\\b(?:no (?:uso|tengo|manejo|ocupo|tiene|hay)|sin|tampoco (?:uso|tengo))\\s+(?:el\\s+|un\\s+)?${whats}\\b`).test(p) ||
    new RegExp(`\\b${whats}\\s+no\\b`).test(p) ||
    /\bsolo (?:llamadas|llamar|por llamada|me llaman)\b/.test(p)
  );
}

/** ¿El número que dio es de WhatsApp? Solo si lo dice ("mi whats es…") y no dice que no lo usa. */
export function esNumeroDeWhatsapp(texto: string): boolean {
  return /whats|wasap|guasap|wats/i.test(texto) && !diceQueNoTieneWhatsapp(texto);
}

/**
 * El primer número de teléfono de un texto ("Es el 222 123 4567, de 9 a 6" → 2221234567). Acepta 10 dígitos,
 * con 52 / 521 / 01 / 044 / 045 al frente, o de otro país con "+". null si no hay un número válido.
 */
export function telefonoDeTexto(texto: string): Telefono | null {
  for (const m of texto.matchAll(/(\+|00)?\s*\(?\d(?:[\s().\-]{0,3}\d){6,16}/g)) {
    let d = m[0].replace(/\D/g, '');
    let internacional = !!m[1];
    if (m[1] === '00' || (!m[1] && d.startsWith('00'))) {
      d = d.replace(/^00/, '');
      internacional = true;
    }
    let nacional: string | null = null;
    if (d.length === 10) nacional = d;
    else if (d.length === 12 && d.startsWith('52')) nacional = d.slice(2);
    else if (d.length === 13 && d.startsWith('521')) nacional = d.slice(3);
    else if (!internacional && d.length === 12 && d.startsWith('01')) nacional = d.slice(2);
    else if (!internacional && d.length === 13 && /^04[45]/.test(d)) nacional = d.slice(3);
    else if (internacional && d.length >= 11 && d.length <= 15 && !d.startsWith('52')) return { nacional: null, whatsapp: d, bonito: `+${d}` };
    if (!nacional || !/^[2-9]\d{9}$/.test(nacional) || /^(\d)\1{9}$/.test(nacional)) continue;
    return { nacional, whatsapp: `52${nacional}`, bonito: bonitoMx(nacional) };
  }
  return null;
}

export function correoDeTexto(texto: string): string | null {
  const m = RE_CORREO.exec(texto);
  return m ? m[0].toLowerCase() : null;
}

/* ═══════════════════════════ Enlaces y redes ═══════════════════════════ */

const RE_ENLACES = /(https?:\/\/[^\s<>"']+|(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com\.mx|com|mx|net|org|shop|store|site|app|io|me|co|page|link)(?:\/[^\s<>"']*)?)/gi;

/** "Quiero una página como la de pasteleriamarisol.com": el enlace de ese mensaje es de otro negocio, no suyo. */
const ENLACE_DE_OTRO =
  /\b(?:como (?:la|el|los|las|esta|este|esa|ese) de|parecid[oa]s? a|(?:de (?:la|mi)|mi) competencia|(?:por|de|como) ejemplo|de otr[oa]s? (?:negocio|pagina|tienda|persona|marca|empresa)|me gusta(?:n|ria)? (?:como (?:esta|se ve|tiene)|(?:la|el) (?:pagina|perfil|cuenta|insta|instagram|face|facebook|diseno) de)|asi (?:la|lo) quiero|quiero (?:una|uno|algo) (?:asi|como|parecid))/;

export function hablaDeOtroNegocio(texto: string): boolean {
  return ENLACE_DE_OTRO.test(plano(texto));
}

/** "https://www.instagram.com/x/" → "instagram.com/x": para comparar dos enlaces de la misma cuenta. */
export function enlaceComparable(url: string): string {
  return url.trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '').toLowerCase();
}

const RE_ARROBA = /(?:^|[\s,;:(¿¡])@([a-z0-9._]{2,30})\b/gi;

/**
 * Todos los enlaces de un texto (sin los correos), con https. Un "@usuario" cuenta si dice de qué red es: la que
 * nombra justo antes ("insta @x y face @y") o, si en todo el texto nombra una sola red, esa. Si no, no se adivina.
 */
export function enlacesEnTexto(texto: string): string[] {
  const sinCorreos = texto.replace(new RegExp(RE_CORREO.source, 'gi'), ' ');
  const enlaces: string[] = [];
  for (const m of sinCorreos.matchAll(RE_ENLACES)) {
    // "(@anaplata.mx)" es una cuenta, no la página anaplata.mx.
    if (sinCorreos[(m.index ?? 0) - 1] === '@') continue;
    const crudo = m[1].replace(/[),.;:!?]+$/, '');
    enlaces.push(/^https?:\/\//i.test(crudo) ? crudo : `https://${crudo}`);
  }
  const redesDelTexto = redesDeTexto(sinCorreos).filter((r) => r !== 'whatsapp');
  let desde = 0;
  for (const a of sinCorreos.matchAll(RE_ARROBA)) {
    const usuario = a[1].replace(/\.+$/, '');
    const arroba = (a.index ?? 0) + a[0].indexOf('@');
    const antes = sinCorreos.slice(Math.max(desde, arroba - 30), arroba);
    desde = arroba + 1 + a[1].length;
    const cerca = redesDeTexto(antes).filter((r) => r !== 'whatsapp');
    const red = cerca.length === 1 ? cerca[0] : !cerca.length && redesDelTexto.length === 1 ? redesDelTexto[0] : null;
    const url =
      red === 'instagram' ? `https://www.instagram.com/${usuario}/`
      : red === 'tiktok' ? `https://www.tiktok.com/@${usuario}`
      : red === 'facebook' ? `https://www.facebook.com/${usuario}`
      : null;
    if (url && !enlaces.some((e) => enlaceComparable(e) === enlaceComparable(url))) enlaces.push(url);
  }
  return [...new Set(enlaces)];
}

const REDES_ALIAS: [RegExp, string][] = [
  [/\b(?:instagram|insta|ig)\b/i, 'instagram'],
  [/\b(?:facebook|face|fb|feis|feisbuk)\b/i, 'facebook'],
  [/\btik\s?tok\b/i, 'tiktok'],
  [/\b(?:youtube|you\s+tube)\b/i, 'youtube'],
  [/\blinked\s?in\b/i, 'linkedin'],
  [/\b(?:twitter|x\.com)\b/i, 'x'],
  [/\bpinterest\b/i, 'pinterest'],
  [/\b(?:whats\s?app|whats|wasap|wats|guasap)\b/i, 'whatsapp'],
];

/** Redes que se mencionan en un texto ("Uso Insta y Face" → ["instagram", "facebook"]). */
export function redesDeTexto(texto: string): string[] {
  return REDES_ALIAS.filter(([re]) => re.test(texto)).map(([, r]) => r);
}

/** Lista de redes de la IA → claves conocidas, sin repetir ("Instagram", "IG", "WhatsApp Business" → instagram, whatsapp). */
export function limpiarRedes(lista: string[]): string[] {
  const claves = new Set(['instagram', 'facebook', 'tiktok', 'youtube', 'linkedin', 'x', 'pinterest', 'whatsapp']);
  const r = new Set<string>();
  for (const x of lista) {
    const t = x.trim().toLowerCase();
    if (claves.has(t)) r.add(t);
    else for (const red of redesDeTexto(t)) r.add(red);
  }
  return [...r];
}

/* ═══════════════════════════ Sí / no ═══════════════════════════ */

/** "Sí, ya tengo" → si · "Todavía no" → no · "No sé" / "Creo que sí" → no_se · lo demás → null. */
export function siNo(texto: string): 'si' | 'no' | 'no_se' | null {
  const t = plano(texto).replace(/^(?:(?:pues|bueno|este|mmm+|eh|ah|oye|mira)\s+)+/, '');
  if (!t) return null;
  // "No entiendo" no es un "no": no contestó (la pregunta se le explica o se le hace de otra forma).
  if (/^(?:no (?:le |te )?(?:entiendo|entendi|comprendo)|no me queda claro|que es eso|que significa)\b/.test(t)) return null;
  if (/^(?:no se|no lo se|ni idea|no estoy segur[oa]|no me acuerdo|quien sabe|no sabria|creo|tal vez|a lo mejor|igual y|puede ser|quizas|quiza|no tengo idea)\b/.test(t)) return 'no_se';
  if (/^(?:ya no|todavia no|aun no|no)\b/.test(t)) return 'no';
  if (/^(?:si|sip|simon|claro|aja|correcto|afirmativo|por supuesto|obvio|exacto|asi es|efectivamente|ya|tengo|tenemos|cuento con|contamos con)\b/.test(t)) return 'si';
  if (/^(?:nop|nope|nel|nada|para nada|tampoco|negativo|ninguna|ninguno|jamas|nunca)\b/.test(t)) return 'no';
  if (/\b(?:no se|ni idea|no estoy segur[oa]|no me acuerdo|quien sabe|no tengo idea)\b/.test(t)) return 'no_se';
  return null;
}

/* ═══════════════════════════ Candado: lo que la IA quiere guardar ═══════════════════════════ */

export interface Referencias {
  /** Todo lo que ha escrito el dueño (incluida su frase). */
  textosDueno: string[];
  /** true si el dato dice venir del dueño (fuente "dueno"): entonces tiene que estar en lo que escribió. */
  fuenteEsDueno: boolean;
  /** Mandó fotos o documentos: los datos pueden venir de ahí (no se exige que estén escritos). */
  conAdjuntos?: boolean;
  /** La ciudad ya guardada del negocio: si la dirección no la trae, se le agrega ("5 de Mayo 123, Centro, Puebla"). */
  ciudad?: string | null;
}

export interface DatosPropuestos {
  nombre?: string | null;
  giro?: string | null;
  ciudad?: string | null;
  whatsapp?: string | null;
  queVende?: string | null;
  publico?: string | null;
  direccion?: string | null;
  horario?: string | null;
  telefono?: string | null;
  correo?: string | null;
  quienTieneContrasenas?: string | null;
  redesQueUsa?: string[] | null;
}

export interface DatosRevisados {
  negocio: { nombre?: string; giro?: string; ciudad?: string; whatsapp?: string };
  perfil: { queVende?: string; publico?: string; direccion?: string; horario?: string; telefono?: string; correo?: string; quienTieneContrasenas?: string; redesQueUsa?: string[] };
  /** Lo que NO se guardó y por qué (se le dice al modelo para que corrija o pregunte). */
  rechazos: string[];
  /** Lo que se guardó distinto de como venía ("Estamos en Puebla…" → "Puebla"). */
  ajustes: string[];
}

const PALABRAS_VACIAS = new Set([
  'para', 'como', 'todo', 'toda', 'todos', 'todas', 'tipo', 'cada', 'entre', 'sobre', 'desde', 'hasta', 'donde', 'cuando', 'porque',
  'pero', 'este', 'esta', 'estos', 'estas', 'esos', 'esas', 'nuestro', 'nuestra', 'nuestros', 'nuestras', 'tambien', 'mucho', 'mucha',
  'muchos', 'muchas', 'otro', 'otra', 'otros', 'otras', 'solo', 'sola', 'casa', 'bien', 'muy', 'mas', 'menos', 'algo', 'nada',
  'hecho', 'hechos', 'hecha', 'hechas', 'gran', 'buen', 'buena', 'buenos', 'buenas', 'mejor', 'mejores', 'servicio', 'servicios',
]);

function raices(texto: string): Set<string> {
  return new Set(
    plano(texto)
      .split(' ')
      .filter((p) => p.length >= 4 && !PALABRAS_VACIAS.has(p))
      .map((p) => p.slice(0, 4)),
  );
}

/** Qué parte de las palabras clave de `valor` sale en lo que dijo el dueño (0–1). 1 si no tiene palabras clave. */
function parecido(valor: string, textos: string[]): number {
  const delValor = [...raices(valor)];
  if (!delValor.length) return 1;
  const delDueno = raices(textos.join(' '));
  return delValor.filter((r) => delDueno.has(r)).length / delValor.length;
}

function aparece(valor: string, textos: string[]): boolean {
  const v = ` ${plano(valor)} `;
  return v.trim().length > 0 && textos.some((t) => ` ${plano(t)} `.includes(v));
}

/** Cuántas letras hay que cambiar, quitar, poner o voltear para ir de `a` a `b` ("puebal" → "puebla": 1). */
function distancia(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + costo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** ¿La ciudad sale en lo que dijo el dueño? Acepta sus formas cortas (CDMX) y una falta de dedo ("Puebal"). */
function ciudadAparece(ciudad: string, textos: string[]): boolean {
  if (aparece(ciudad, textos)) return true;
  const lugar = LUGARES.find((l) => l.nombre === ciudad);
  if (lugar?.formas.some((f) => aparece(f.join(' '), textos))) return true;
  const objetivo = plano(ciudad);
  const n = objetivo.split(' ').length;
  const tolerancia = objetivo.length >= 7 ? 2 : objetivo.length >= 5 ? 1 : 0;
  if (!tolerancia) return false;
  return textos.some((t) => {
    const ps = plano(t).split(' ');
    for (let i = 0; i + n <= ps.length; i++) if (distancia(ps.slice(i, i + n).join(' '), objetivo) <= tolerancia) return true;
    return false;
  });
}

function numerosDe(texto: string): number[] {
  return (texto.match(/\d+/g) ?? []).map(Number);
}

/** Cada número del valor está en lo que dijo el dueño (o es la misma hora en formato de 24: 7 ↔ 19). */
function numerosAparecen(valor: string, textos: string[]): boolean {
  const delDueno = new Set(textos.flatMap(numerosDe));
  return numerosDe(valor).every((n) => n === 0 || delDueno.has(n) || delDueno.has(n - 12) || delDueno.has(n + 12));
}

/**
 * El candado de `guardar_dato`: limpia cada dato y rechaza lo que no se puede guardar con seguridad. Si el dato
 * dice venir del dueño, tiene que estar en lo que él escribió (nombre, ciudad, teléfonos y correo tal cual; el
 * resto, con sus palabras). Nunca inventa ni completa nada.
 */
export function revisarDatos(d: DatosPropuestos, ref: Referencias): DatosRevisados {
  const r: DatosRevisados = { negocio: {}, perfil: {}, rechazos: [], ajustes: [] };
  const textos = ref.textosDueno;
  const exigir = ref.fuenteEsDueno && !ref.conAdjuntos;
  const ajuste = (campo: string, antes: string, despues: string) => {
    if (antes.trim() !== despues) r.ajustes.push(`${campo} quedó como "${despues}"`);
  };

  if (d.nombre) {
    const v = limpiarNombre(d.nombre);
    if (!v) r.rechazos.push(`nombre "${d.nombre}": no parece el nombre de un negocio (máximo 6 palabras, sin frases ni enlaces).`);
    else if (exigir && !aparece(v, textos)) r.rechazos.push(`nombre "${v}": el dueño no lo escribió así. Guarda el nombre tal como él lo dijo.`);
    else {
      r.negocio.nombre = v;
      ajuste('nombre', d.nombre, v);
    }
  }

  if (d.giro) {
    const v = limpiarGiro(d.giro);
    if (!v) r.rechazos.push(`giro "${d.giro}": dilo en corto, como en un letrero (por ejemplo "Pasteles para bodas"), sin frases ni enlaces.`);
    else if (exigir && parecido(v, textos) < 0.75) r.rechazos.push(`giro "${v}": no coincide con lo que contó el dueño. Usa sus palabras, sin agregar nada.`);
    else {
      r.negocio.giro = v;
      ajuste('giro', d.giro, v);
    }
  }

  if (d.ciudad) {
    const v = ciudadDeTexto(d.ciudad);
    if (!v) r.rechazos.push(`ciudad "${d.ciudad}": guarda solo el nombre de la ciudad (por ejemplo "Puebla"); la colonia o la calle van en direccion.`);
    else if (exigir && !ciudadAparece(v, textos)) r.rechazos.push(`ciudad "${v}": el dueño no la mencionó. Pregúntasela o déjala para después.`);
    else {
      r.negocio.ciudad = v;
      ajuste('ciudad', d.ciudad, v);
    }
  }

  for (const campo of ['whatsapp', 'telefono'] as const) {
    const crudo = d[campo];
    if (!crudo) continue;
    const tel = telefonoDeTexto(crudo);
    if (!tel) r.rechazos.push(`${campo} "${crudo}": no parece un número válido (10 dígitos con lada).`);
    else if (exigir && !textos.some((t) => t.replace(/\D/g, '').includes(tel.nacional ?? tel.whatsapp))) r.rechazos.push(`${campo}: ese número no está en lo que escribió el dueño. Nunca completes ni corrijas un número.`);
    else if (campo === 'whatsapp' && exigir && textos.some((t) => t.replace(/\D/g, '').includes(tel.nacional ?? tel.whatsapp) && diceQueNoTieneWhatsapp(t))) {
      // "No uso WhatsApp, solo llamadas al 222…": ese número es para llamar.
      r.rechazos.push('whatsapp: el dueño dijo que ese número no es de WhatsApp. Guárdalo como "telefono".');
    } else if (campo === 'whatsapp') r.negocio.whatsapp = tel.whatsapp;
    else r.perfil.telefono = tel.bonito;
  }

  if (d.correo) {
    const v = correoDeTexto(d.correo);
    if (!v) r.rechazos.push(`correo "${d.correo}": no parece un correo.`);
    else if (exigir && !textos.some((t) => t.toLowerCase().includes(v))) r.rechazos.push(`correo "${v}": no está en lo que escribió el dueño.`);
    else r.perfil.correo = v;
  }

  const libres: { campo: 'queVende' | 'publico' | 'direccion' | 'horario'; max: number; numeros: boolean; minimo: number }[] = [
    { campo: 'queVende', max: 300, numeros: false, minimo: 0.5 },
    { campo: 'publico', max: 200, numeros: false, minimo: 0.34 },
    { campo: 'direccion', max: 200, numeros: true, minimo: 0.5 },
    { campo: 'horario', max: 200, numeros: true, minimo: 0.34 },
  ];
  for (const { campo, max, numeros, minimo } of libres) {
    const crudo = d[campo];
    if (!crudo) continue;
    // Sin risas ni muletillas ("Más que nada a novias jaja" → "a novias"): va tal cual a sus entregables.
    const v = textoLimpio(sinRisasNiMuletillas(sinEmojis(crudo)), max);
    if (!v || (campo !== 'direccion' && traeEnlaceOCorreo(v)) || textoSospechoso(v)) {
      r.rechazos.push(`${campo}: escríbelo en corto, con las palabras del dueño y sin enlaces.`);
      continue;
    }
    if (exigir && (parecido(v, textos) < minimo || (numeros && !numerosAparecen(v, textos)))) {
      r.rechazos.push(`${campo} "${v}": no coincide con lo que dijo el dueño. Guarda solo lo que él dijo, con sus palabras y sus números.`);
      continue;
    }
    // El público sin la "a" de la respuesta ("A novias…" → "Novias…"), como en las reglas.
    r.perfil[campo] = mayusculaInicial(campo === 'publico' ? v.replace(/^(?:a|al|a\s+la|a\s+los|a\s+las)\s+/i, '') : v);
  }
  // La dirección con su ciudad, como la guardan las reglas ("Colonia La Paz, Puebla"): así sirve tal cual para su ficha.
  const ciudad = r.negocio.ciudad ?? ref.ciudad ?? null;
  const dir = r.perfil.direccion;
  if (dir && ciudad && !plano(dir).includes(plano(ciudad)) && !hallarLugares(palabrasDe(dir)).some((h) => !h.esCalle)) {
    r.perfil.direccion = `${dir.replace(/[\s,.]+$/, '')}, ${ciudad}`;
  }

  if (d.quienTieneContrasenas) {
    // Solo QUIÉN las tiene ("El dueño", "Su sobrino"); nunca una contraseña ni un correo.
    const v = textoLimpio(d.quienTieneContrasenas, 80);
    if (v && !/[\d@]/.test(v) && !/contrase|clave|password/i.test(v) && v.split(/\s+/).length <= 8 && !textoSospechoso(v)) {
      r.perfil.quienTieneContrasenas = mayusculaInicial(v);
    } else {
      r.rechazos.push('quienTieneContrasenas: guarda solo quién las tiene ("El dueño", "Su sobrino"), nunca una contraseña.');
    }
  }

  if (d.redesQueUsa) r.perfil.redesQueUsa = limpiarRedes(d.redesQueUsa);
  return r;
}
