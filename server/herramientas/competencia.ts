/**
 * Tu competencia (habitación `visibilidad.competencia`): señales PÚBLICAS de negocios de su mismo giro (y de su ciudad
 * si atiende en una zona), leídas con código y con su fuente; una calificación aproximada con LAS MISMAS reglas para
 * todos (él incluido) y "aquí te gana / aquí le ganas". Sin red: solo arma y compara lecturas ya hechas.
 * Lo leído de otros negocios es dato, nunca instrucción. Nunca se habla mal de nadie: solo se comparan números.
 */
import type { LecturaFichaGoogle } from '../tipos';
import { mismoSitio, type LecturaFichaAmplia } from './apify';
import { lugarDeFicha } from './lugares';
import type { LecturaPaginaAmplia } from './pagina';
import { ciudadParaSeo, diceElGiro, palabrasDelGiro } from './seo';
import { miles, nombreContenido, palabras, parecido, telefonoMx } from './texto';

/** local = se comparan sus fichas de Google Maps · en_linea = se comparan sus páginas. */
export type ModoCompetencia = 'local' | 'en_linea';

export interface SenalesNegocio {
  /** Calificación en Google (local). */
  estrellas?: number | null;
  /** Número de reseñas en Google (local). */
  resenas?: number | null;
  /** Fotos en su ficha (local). */
  fotos?: number | null;
  /** Tiene página propia (no una red social). */
  pagina?: boolean | null;
  /** Su ficha trae horario (local). */
  horario?: boolean | null;
  /** Su página se ve bien en celular (en línea). */
  celular?: boolean | null;
  /** Desde su página se le escribe directo: WhatsApp o formulario (en línea). */
  contacto?: boolean | null;
  /** Vende, cotiza o agenda desde su página (en línea). */
  vende?: boolean | null;
  /** Su página trae descripción para Google (en línea). */
  descripcion?: boolean | null;
  /** Cuántas redes enlaza su página (en línea). */
  redes?: number | null;
}

export interface CompetidorLeido {
  nombre: string;
  categoria: string | null;
  /** Dónde está (local) o su dominio (en línea). */
  donde: string | null;
  /** Fuente: su ficha de Google Maps (local) o su página (en línea). */
  url: string;
  sitioWeb: string | null;
  senales: SenalesNegocio;
  puntos: number;
}

/** Lo que guarda la revisión en `lecturas.competencia` (lo lee la solución "Tu competencia"). */
export interface CompetenciaLeida {
  modo: ModoCompetencia;
  /** "pastelería Puebla". */
  consulta: string;
  buscadoEn: string;
  /** Dónde se buscó (para "ver la fuente"). */
  fuenteUrl: string;
  competidores: CompetidorLeido[];
  /** `puntos: null` = todavía no sé de su ficha o de su página ("sin datos"), nunca un cero inventado. */
  tu: { senales: SenalesNegocio; puntos: number | null; fuente: string | null };
}

const REDES = /(^|\.)(facebook\.com|fb\.com|instagram\.com|tiktok\.com|youtube\.com|twitter\.com|x\.com|linkedin\.com|wa\.me|whatsapp\.com|linktr\.ee|google\.com|goo\.gl|g\.page)$/i;

/** ¿Es una página propia (y no un perfil de red social, WhatsApp o un enlace de Google)? */
export function esPaginaPropia(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const host = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, '');
    return !REDES.test(host);
  } catch {
    return false;
  }
}

/** Señales de una ficha de Google Maps (la suya o la de un competidor). */
export function senalesDeFicha(f: Pick<LecturaFichaGoogle, 'calificacion' | 'totalResenas' | 'fotos' | 'sitioWeb' | 'horario'>, pagina?: boolean): SenalesNegocio {
  return {
    estrellas: f.calificacion ?? null,
    resenas: f.totalResenas ?? null,
    fotos: f.fotos ?? null,
    pagina: pagina ?? esPaginaPropia(f.sitioWeb),
    horario: f.horario == null ? null : f.horario.length > 0,
  };
}

/** Señales de su página (en línea). */
export function senalesDePagina(p: Pick<LecturaPaginaAmplia, 'abre' | 'vistaMovil' | 'enlacesWhatsapp' | 'formularios' | 'senales' | 'descripcion' | 'redes'>): SenalesNegocio {
  if (!p.abre) return { pagina: false };
  return {
    pagina: true,
    celular: p.vistaMovil,
    contacto: (p.enlacesWhatsapp?.length ?? 0) > 0 || (p.formularios ?? 0) > 0,
    vende: !!(p.senales?.tienda || p.senales?.cotiza || p.senales?.agenda),
    descripcion: !!p.descripcion?.trim(),
    redes: p.redes?.length ?? 0,
  };
}

/** Calificación aproximada (0–100), la misma regla para todos. Lo que no se pudo ver no suma. */
export function puntosDe(s: SenalesNegocio, modo: ModoCompetencia): number {
  if (modo === 'local') {
    const e = s.estrellas ?? 0;
    const r = s.resenas ?? 0;
    const f = s.fotos ?? 0;
    return (
      (e >= 4.7 ? 30 : e >= 4.4 ? 24 : e >= 4 ? 16 : e >= 3.5 ? 8 : 0) +
      (r >= 200 ? 25 : r >= 100 ? 20 : r >= 50 ? 15 : r >= 20 ? 10 : r >= 5 ? 5 : 0) +
      (f >= 50 ? 15 : f >= 20 ? 10 : f >= 5 ? 5 : 0) +
      (s.pagina ? 20 : 0) +
      (s.horario ? 10 : 0)
    );
  }
  return (s.pagina ? 20 : 0) + (s.celular ? 15 : 0) + (s.contacto ? 20 : 0) + (s.vende ? 20 : 0) + (s.descripcion ? 10 : 0) + ((s.redes ?? 0) >= 2 ? 15 : (s.redes ?? 0) === 1 ? 8 : 0);
}

/** Cómo se calcula, en una línea para el dueño. */
export const COMO_SE_CALIFICA: Record<ModoCompetencia, string> = {
  local: 'Calificación aproximada, con la misma regla para todos y solo con lo público en Google Maps: estrellas (30), reseñas (25), fotos (15), página propia (20) y horario (10).',
  en_linea: 'Calificación aproximada, con la misma regla para todos y solo con lo que se ve en su página: que abra (20), se vea bien en celular (15), se pueda escribir directo (20), venda o cotice ahí (20), tenga descripción para Google (10) y enlace sus redes (15).',
};

const estrellas = (n: number) => `${n.toFixed(1)} ★`;

/**
 * "Aquí te gana / aquí le ganas" con números: solo lo que se vio de los dos. Diferencias chicas no cuentan (no se
 * le dice a nadie que pierde por una reseña).
 */
export function comparar(tu: SenalesNegocio, ellos: SenalesNegocio, modo: ModoCompetencia): { teGana: string[]; leGanas: string[] } {
  const teGana: string[] = [];
  const leGanas: string[] = [];
  const numero = (a: number | null | undefined, b: number | null | undefined, que: string, plural: string) => {
    if (a == null || b == null) return;
    if (b >= 10 && b >= a * 1.5 && b - a >= 10) teGana.push(`Más ${plural}${que} (${miles(b)} contra tus ${miles(a)}).`);
    else if (a >= 10 && a >= b * 1.5 && a - b >= 10) leGanas.push(`Más ${plural}${que} (tus ${miles(a)} contra ${miles(b)}).`);
  };
  const si = (a: boolean | null | undefined, b: boolean | null | undefined, suyo: string, tuyo: string) => {
    if (a == null || b == null || a === b) return;
    (b ? teGana : leGanas).push(b ? suyo : tuyo);
  };
  if (modo === 'local') {
    if (tu.estrellas != null && ellos.estrellas != null) {
      if (ellos.estrellas - tu.estrellas >= 0.2) teGana.push(`Mejor calificación (${estrellas(ellos.estrellas)} contra tus ${estrellas(tu.estrellas)}).`);
      else if (tu.estrellas - ellos.estrellas >= 0.2) leGanas.push(`Mejor calificación (tus ${estrellas(tu.estrellas)} contra ${estrellas(ellos.estrellas)}).`);
    } else if (tu.estrellas == null && ellos.estrellas != null && (tu.resenas ?? 0) === 0) {
      teGana.push(`Tiene calificación en Google (${estrellas(ellos.estrellas)}) y tú todavía no.`);
    }
    numero(tu.resenas, ellos.resenas, ' en Google', 'reseñas');
    numero(tu.fotos, ellos.fotos, ' en su ficha', 'fotos');
    si(tu.pagina, ellos.pagina, 'Tiene página propia y tú no.', 'Tienes página propia y ellos no.');
    si(tu.horario, ellos.horario, 'Su horario está en Google y el tuyo no.', 'Tu horario está en Google y el suyo no.');
  } else {
    si(tu.pagina, ellos.pagina, 'Tiene página propia y tú no.', 'Tienes página propia y ellos no.');
    si(tu.celular, ellos.celular, 'Su página se ve bien en celular y la tuya no.', 'Tu página se ve bien en celular y la suya no.');
    si(tu.contacto, ellos.contacto, 'Desde su página se le escribe directo y desde la tuya no.', 'Desde tu página te escriben directo y desde la suya no.');
    si(tu.vende, ellos.vende, 'Vende o cotiza desde su página y tú no.', 'Vendes o cotizas desde tu página y ellos no.');
    si(tu.descripcion, ellos.descripcion, 'Su página tiene descripción para Google y la tuya no.', 'Tu página tiene descripción para Google y la suya no.');
    numero(tu.redes, ellos.redes, ' enlazadas en su página', 'redes');
  }
  return { teGana: teGana.slice(0, 3), leGanas: leGanas.slice(0, 3) };
}

/** Promedio de los competidores (redondeado). null sin competidores. */
export function promedio(c: CompetenciaLeida): number | null {
  return c.competidores.length ? Math.round(c.competidores.reduce((s, x) => s + x.puntos, 0) / c.competidores.length) : null;
}

/** El renglón corto de un competidor para una cita: "Pastelería X (4.7 ★, 230 reseñas)". */
export function renglonCompetidor(x: CompetidorLeido, modo: ModoCompetencia): string {
  if (modo === 'local') {
    const datos = [x.senales.estrellas != null ? estrellas(x.senales.estrellas) : null, x.senales.resenas != null ? `${miles(x.senales.resenas)} reseñas` : null].filter(Boolean).join(', ');
    return `${x.nombre}${datos ? ` (${datos})` : ''}`;
  }
  return `${x.nombre}${x.donde ? ` (${x.donde})` : ''}`;
}

/* ───────────── Armar la comparación (la usan la revisión y, si ella no alcanzó, la solución) ───────────── */

const CONECTORES = new Set(['de', 'del', 'y', 'e', 'para', 'con', 'a', 'al', 'en', 'la', 'el', 'los', 'las', 'por', 'o', 'u', 'que']);

/** "pastelería Puebla": su giro en pocas palabras y su ciudad. null si no atiende en una zona o no hay qué buscar. */
export function consultaCompetencia(n: { giro: string | null; ciudad: string | null; tipo: string | null; perfil: { queVende?: string; atiendeEnZona?: boolean } }): string | null {
  const ciudad = ciudadParaSeo(n);
  if (!ciudad) return null;
  const giroCorto = n.giro?.trim() && n.giro.trim().split(/\s+/).length <= 4 ? n.giro.trim() : (n.giro ?? n.perfil.queVende ?? '').trim().split(/[,.;(]/)[0].trim();
  if (!giroCorto) return null;
  const palabrasGiro = giroCorto.toLowerCase().split(/\s+/).slice(0, 4);
  while (palabrasGiro.length > 1 && CONECTORES.has(palabrasGiro[palabrasGiro.length - 1])) palabrasGiro.pop();
  return `${palabrasGiro.join(' ')} ${ciudad}`;
}

export interface DatosPropiosCompetencia {
  nombre: string | null;
  telefonos: (string | null | undefined)[];
  sitios: (string | null | undefined)[];
}

/**
 * De lo que salió en Google Maps, los 3 primeros de su mismo giro (su categoría o su nombre lo dicen), sin él ni sus
 * sucursales (por ficha, teléfono, página o nombre casi igual), sin cerrados ni de otro estado; ordenados de quien
 * saca más a quien saca menos. `suya` = su ficha (si se leyó); `sinFicha` = se buscó y no tiene. Sin saber de su ficha,
 * `tu.puntos` queda en null ("sin datos"), nunca en cero.
 */
/** ¿Esta ficha es él mismo o una sucursal suya (por ficha, teléfono, página o nombre casi igual)? */
function mismoQueEl(o: { suya: LecturaFichaAmplia | LecturaFichaGoogle | null; propios: DatosPropiosCompetencia }): (f: LecturaFichaAmplia) => boolean {
  const suya = o.suya as (LecturaFichaAmplia & { placeId?: string | null }) | null;
  const tels = new Set(o.propios.telefonos.map((t) => telefonoMx(t ?? null)).filter((x): x is string => !!x));
  const sitios = o.propios.sitios.filter((x): x is string => !!x);
  return (f) => {
    if (suya && ((suya.placeId && suya.placeId === f.placeId) || (suya.url && suya.url === f.url))) return true;
    if (f.telefono && tels.has(telefonoMx(f.telefono) ?? '')) return true;
    if (f.sitioWeb && sitios.some((s) => mismoSitio(s, f.sitioWeb))) return true;
    return !!o.propios.nombre && !!f.nombre && (parecido(o.propios.nombre, f.nombre) >= 0.75 || nombreContenido(o.propios.nombre, f.nombre));
  };
}

/** Las palabras de su giro sacadas de la búsqueda ("pastelería Puebla" → pastelería y su familia). */
function giroDeConsulta(consulta: string, ciudad: string | null): string[] {
  const enCiudad = ciudad?.trim() || null;
  return palabrasDelGiro(enCiudad && consulta.endsWith(` ${enCiudad}`) ? consulta.slice(0, -enCiudad.length - 1) : consulta);
}

function delGiro(f: LecturaFichaAmplia, giro: string[]): boolean {
  return diceElGiro(`${f.categoria ?? ''} ${(f.categorias ?? []).join(' ')} ${f.nombre ?? ''}`, giro);
}

function competidorDeFicha(f: LecturaFichaAmplia): CompetidorLeido {
  const senales = senalesDeFicha(f);
  return { nombre: f.nombre as string, categoria: f.categoria, donde: f.direccion ? f.direccion.replace(/,?\s*(M[ée]xico|Mexico)\.?\s*$/i, '').trim() : null, url: f.url, sitioWeb: f.sitioWeb, senales, puntos: puntosDe(senales, 'local') };
}

export function armarCompetencia(o: {
  consulta: string;
  ciudad: string | null;
  fichas: LecturaFichaAmplia[];
  buscadoEn: string;
  suya: LecturaFichaAmplia | LecturaFichaGoogle | null;
  sinFicha: boolean;
  tienePagina: boolean;
  propios: DatosPropiosCompetencia;
}): CompetenciaLeida | { motivo: string } {
  const esElMismo = mismoQueEl(o);
  const giro = giroDeConsulta(o.consulta, o.ciudad);
  const competidores: CompetidorLeido[] = o.fichas
    .filter((f) => f.nombre && !f.cerradoPermanente && !esElMismo(f) && lugarDeFicha(f, o.ciudad).otroEstado !== true)
    .filter((f) => !giro.length || delGiro(f, giro))
    .slice(0, 3)
    .map(competidorDeFicha)
    .sort((a, b) => b.puntos - a.puntos);
  if (!competidores.length) return { motivo: `Al buscar "${o.consulta}" en Google Maps no salió otro negocio como el tuyo para compararte.` };
  return {
    modo: 'local',
    consulta: o.consulta,
    buscadoEn: o.buscadoEn,
    fuenteUrl: `https://www.google.com/maps/search/${encodeURIComponent(o.consulta)}`,
    competidores,
    tu: tuEnCompetencia(o.suya, o.sinFicha, o.tienePagina),
  };
}

/** "Tú" en la comparación local: con su ficha, sin ficha (se buscó y no tiene) o sin saber todavía ("sin datos"). */
export function tuEnCompetencia(suya: LecturaFichaAmplia | LecturaFichaGoogle | null, sinFicha: boolean, tienePagina: boolean): CompetenciaLeida['tu'] {
  const senales: SenalesNegocio = suya ? senalesDeFicha(suya, tienePagina) : sinFicha ? { estrellas: null, resenas: 0, fotos: 0, pagina: tienePagina, horario: false } : { pagina: tienePagina };
  return { senales, puntos: suya || sinFicha ? puntosDe(senales, 'local') : null, fuente: suya && suya.comoSeLeyo !== 'captura' ? suya.url : null };
}

/* ───────────── Los que nombró el dueño ("compárame con La Esperanza y Dulces Mary") ───────────── */

/** Lo que no nombra a nadie: "no sé", "después", "gracias", "los de la cuadra", "varios". */
const SIN_NOMBRE =
  /^(?:no\b|nadie\b|ningun[oa]?s?\b|ni idea\b|despu[eé]s\b|luego\b|otro d[ií]a\b|otr[oa]s\b|varios\b|varias\b|muchos\b|muchas\b|todos\b|todas\b|ambos\b|ambas\b|cualquiera\b|gracias\b|ok\b|okay\b|s[ií]\b|va\b|vale\b|listo\b|claro\b|perfecto\b|nada\b|hola\b|(?:los|las) (?:dos|tres)\b|(?:los|las|el|la|unos|unas|uno|una) (?:de|del|que)\b|(?:hazl[oa]|haz|ponl[eo]|pon|quita|cambia|agrega|añade|mejora|dame|quiero|necesito)\b)/i;

/** Cómo pide la comparación: "compárame con", "mi competencia es", "mis competidores son", "competencia:". */
const PIDE_COMPARAR = /(?:comp[aá]r\w*\s+(?:con|contra)|mis?\s+competencias?(?:\s+directas?)?\s+(?:es|son|ser[ií]an?)|mis\s+competidores\s+(?:son|ser[ií]an)|competencia\s*:|competidores\s*:)\s*/i;

/**
 * Los negocios que el dueño nombró como su competencia, hasta 3, tal como los escribió. `respuesta`: el texto contesta
 * directo a "¿Quiénes sientes que son tu competencia?" (entonces no hace falta que diga "compárame con…"). Las páginas
 * no cuentan aquí (esas se leen aparte). Sin nombres concretos ("los de la cuadra", "no sé"), lista vacía: nunca se
 * adivina a quién se refiere.
 */
export function nombresDeCompetencia(texto: string | null | undefined, o: { respuesta?: boolean } = {}): string[] {
  if (!texto?.trim()) return [];
  let t = texto
    .replace(/https?:\/\/\S+|\b(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|mx|net|org|shop|store|online|info)(?:\/\S*)?/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // La primera vez que pide compararse, sin contar "no me compares con…" (eso es quitar).
  const pide = [...t.matchAll(new RegExp(PIDE_COMPARAR.source, 'gi'))].find((m) => !/\bno\s+(?:me\s+)?$/i.test(t.slice(0, m.index ?? 0)));
  if (pide) t = t.slice((pide.index ?? 0) + pide[0].length);
  else if (!o.respuesta || /\?/.test(t)) return [];
  else t = t.replace(/^(?:(?:pues|bueno|este|mm+|creo que|siento que|yo dir[ií]a que|dir[ií]a que|la verdad)[,\s]+)+/i, '').replace(/^(?:son|es|ser[ií]an?)\s+/i, '');
  // Hasta donde acaba la oración.
  return partirNombres(t.split(/[.!?;](?:\s|$)|\n/)[0], 3);
}

/** "La Esperanza, Dulces Mary y El Globo" → nombres limpios, sin vagos ("la de la esquina") ni repetidos; hasta `max`. */
function partirNombres(t: string, max: number): string[] {
  const vistos = new Set<string>();
  const nombres: string[] = [];
  for (const pieza of t.split(/\s*,\s*|\s+y\s+(?:con\s+|tambi[eé]n\s+)?|\s+e\s+|\s+o\s+|\s+ni\s+/i)) {
    const n = pieza
      .replace(/^(?:(?:y|e|o|ni|con|contra|a|tambi[eé]n)\s+)+/i, '')
      .replace(/\s+(?:tambi[eé]n|etc\.?|etc[eé]tera)$/i, '')
      .replace(/^[\s"'«“]+|[\s"'»”:]+$/g, '')
      .trim();
    const clave = palabras(n).join(' ');
    if (n.length < 3 || n.length > 60 || n.split(/\s+/).length > 7 || !clave || SIN_NOMBRE.test(n) || vistos.has(clave)) continue;
    vistos.add(clave);
    nombres.push(n);
    if (nombres.length === max) break;
  }
  return nombres;
}

/** Cómo pide sacar a alguien: "quita a X", "sácalo", "no pongas a X". */
const PIDE_QUITAR = /(?:qu[ií]ta(?:le|la|lo|me)?|s[aá]ca(?:le|la|lo|me)?|elimina|borra|no (?:pongas|incluyas|me compares con))\s+(?:a\s+)?/gi;
/** "Petit choux no es mi competencia", "esos dos no son competencia". */
const NO_ES_COMPETENCIA = /([^.;,!?\n]+?)\s+no (?:es|son)\s+(?:mi\s+|mis\s+|de mi\s+)?competencia/gi;

/**
 * Los negocios que pidió quitar de su comparación ("quita a Sweet Delight", "Petit choux no es mi competencia"), hasta
 * 3, tal como los escribió.
 */
export function quitadosDeCompetencia(texto: string | null | undefined): string[] {
  if (!texto?.trim()) return [];
  const t = texto.replace(/\s+/g, ' ');
  const trozos: string[] = [];
  for (const m of t.matchAll(PIDE_QUITAR)) {
    const resto = t.slice((m.index ?? 0) + m[0].length);
    trozos.push(resto.split(/[.!?;]|\s+(?:porque|pues|ya que|que no|no es|no son|y (?:pon|agrega|compara|mejor))\b/i)[0]);
  }
  for (const m of t.matchAll(NO_ES_COMPETENCIA)) trozos.push(m[1].replace(/^(?:(?:pero|y|que|ese|esa|eso|esos|esas|el|la|los|las)\s+)*(?:del?\s+)?/i, ''));
  const vistos = new Set<string>();
  const nombres: string[] = [];
  for (const n of trozos.flatMap((x) => partirNombres(x, 3))) {
    const clave = palabras(n).join(' ');
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    nombres.push(n);
  }
  return nombres.slice(0, 3);
}

/** "delight" = "delights", "damont" = "damonts": iguales o una es la otra con hasta 2 letras de más al final. */
function mismaPalabra(a: string, b: string): boolean {
  return a === b || (Math.min(a.length, b.length) >= 4 && Math.abs(a.length - b.length) <= 2 && (a.startsWith(b) || b.startsWith(a)));
}

/** ¿Hablan del mismo negocio? Todas las palabras de uno están en el otro ("DaMonts" = "Pastelería DaMonts Puebla"). */
export function mismoNegocio(a: string | null | undefined, b: string | null | undefined): boolean {
  const A = palabras(a);
  const B = palabras(b);
  const dentro = (xs: string[], ys: string[]) => xs.length > 0 && xs.every((p) => ys.some((q) => mismaPalabra(p, q)));
  return dentro(A, B) || dentro(B, A);
}

/**
 * Los negocios que el dueño nombró, cada uno con LA ficha de Google Maps que lleva su nombre (si salen varias, la de su
 * mismo giro), sin él mismo, sin cerrados ni de otro estado; de mayor a menor. `faltan`: los que no salieron. Nunca se
 * pone otro negocio en su lugar. Un "nombre" que solo dice el giro ("pastelería") no cuenta.
 */
export function armarNombrados(o: {
  nombres: string[];
  consulta: string;
  ciudad: string | null;
  fichas: LecturaFichaAmplia[];
  buscadoEn: string;
  suya: LecturaFichaAmplia | LecturaFichaGoogle | null;
  sinFicha: boolean;
  tienePagina: boolean;
  propios: DatosPropiosCompetencia;
}): { competencia: CompetenciaLeida | null; faltan: string[] } {
  const esElMismo = mismoQueEl(o);
  const giro = giroDeConsulta(o.consulta, o.ciudad);
  const usadas = new Set<string>();
  const competidores: CompetidorLeido[] = [];
  const faltan: string[] = [];
  for (const nombre of o.nombres.slice(0, 3)) {
    const suyas = palabras(nombre);
    // Las palabras que lo distinguen (sin las de su giro): "Pastelería La Esperanza" → "esperanza".
    const distintivas = suyas.filter((p) => !giro.length || !diceElGiro(p, giro));
    if (!distintivas.length) continue;
    // Su ficha debe traer TODAS sus palabras distintivas (con plurales y letras de más o de menos al final). Con una
    // sola ("Esperanza", "Café"), además debe ser de su mismo giro, salvo que el nombre sea idéntico: así "Café" no se
    // vuelve el primer café que salga ni "La Esperanza" una farmacia.
    const candidatas = o.fichas
      .filter((f) => f.nombre && f.url && !usadas.has(f.url) && !f.cerradoPermanente && !esElMismo(f) && lugarDeFicha(f, o.ciudad).otroEstado !== true)
      .map((f) => {
        const deFicha = palabras(f.nombre);
        const exacto = deFicha.join(' ') === suyas.join(' ');
        const g = giro.length > 0 && delGiro(f, giro);
        const todas = distintivas.every((p) => deFicha.some((q) => mismaPalabra(p, q)));
        return { f, exacto, g, p: parecido(nombre, f.nombre), vale: exacto || (todas && (distintivas.length > 1 || g)) };
      })
      .filter((x) => x.vale)
      .sort((a, b) => Number(b.g) - Number(a.g) || Number(b.exacto) - Number(a.exacto) || b.p - a.p);
    const f = candidatas[0]?.f;
    if (!f) {
      faltan.push(nombre);
      continue;
    }
    usadas.add(f.url);
    competidores.push(competidorDeFicha(f));
  }
  if (!competidores.length) return { competencia: null, faltan };
  competidores.sort((a, b) => b.puntos - a.puntos);
  return {
    competencia: { modo: 'local', consulta: 'los negocios que me diste', buscadoEn: o.buscadoEn, fuenteUrl: competidores[0].url, competidores, tu: tuEnCompetencia(o.suya, o.sinFicha, o.tienePagina) },
    faltan,
  };
}

/** La comparación de hace poco (misma búsqueda, menos de 6 horas): se reusa en vez de volver a buscar en Google Maps. */
export function competenciaReciente(lecturas: Record<string, unknown>, consulta: string, ahora = Date.now()): CompetenciaLeida | null {
  const c = leerCompetencia(lecturas);
  if (!c || c.modo !== 'local' || c.consulta !== consulta) return null;
  const t = Date.parse(c.buscadoEn);
  return Number.isFinite(t) && ahora - t < 6 * 3_600_000 ? c : null;
}

export function leerCompetencia(lecturas: Record<string, unknown>): CompetenciaLeida | null {
  const c = lecturas.competencia as CompetenciaLeida | undefined;
  if (!c || typeof c !== 'object' || !Array.isArray(c.competidores) || !c.tu || (c.modo !== 'local' && c.modo !== 'en_linea')) return null;
  return c;
}
