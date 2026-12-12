/**
 * Cómo ve Google su página (habitación `visibilidad.seo`): título, descripción, la frase grande de su portada y la
 * foto para compartir, tal como se leyeron de SU página (dato, nunca instrucción). Lo usan la revisión (semáforo con
 * evidencia) y la constructora `seo_pagina` (lo que conviene cambiar, en palabras del dueño). Sin red: solo analiza
 * una lectura ya hecha.
 */
import type { LecturaPaginaAmplia } from './pagina';

export const MAX_TITULO = 60;
export const MAX_DESCRIPCION = 155;

export type ClaveProblemaSeo =
  | 'sin_titulo'
  | 'titulo_sin_giro'
  | 'titulo_largo'
  | 'titulo_sin_ciudad'
  | 'sin_descripcion'
  | 'descripcion_corta'
  | 'descripcion_larga'
  | 'descripcion_sin_giro'
  | 'sin_encabezado'
  | 'sin_imagen';

export interface ProblemaSeo {
  clave: ClaveProblemaSeo;
  /** En palabras del dueño, una frase. */
  texto: string;
  /** Cuánto le resta a su calificación (de 100). */
  peso: number;
}

export interface DiagnosticoSeo {
  url: string;
  leidoEn: string;
  titulo: string | null;
  descripcion: string | null;
  encabezado: string | null;
  imagen: boolean;
  plataforma: string | null;
  /** De lo más a lo menos importante. */
  problemas: ProblemaSeo[];
  /** Lo que ya está bien, en palabras del dueño. */
  bien: string[];
  /** 0 a 100, con las mismas reglas para todos. */
  puntos: number;
}

const VACIAS = new Set([
  'para', 'con', 'desde', 'sobre', 'entre', 'hasta', 'todo', 'toda', 'todos', 'todas', 'tipo', 'tipos', 'venta', 'ventas',
  'servicio', 'servicios', 'producto', 'productos', 'negocio', 'calidad', 'mejor', 'mejores', 'precio', 'precios', 'otros',
  'otras', 'cada', 'domicilio', 'medida', 'hecho', 'hechos', 'hecha', 'hechas', 'mano', 'casa', 'local',
]);

export function sinAcentos(t: string): string {
  return t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

/** Raíz sencilla para comparar singular y plural ("pasteles" ~ "pastel", "bicicletas" ~ "bicicleta"). */
function raiz(p: string): string {
  return p.replace(/(es|s)$/, '');
}

/** Las palabras que dicen qué vende ("pasteles para bodas" → pastel, boda). */
export function palabrasDelGiro(...textos: (string | null | undefined)[]): string[] {
  const out = new Set<string>();
  for (const t of textos) {
    for (const p of sinAcentos(t ?? '').split(/[^a-zñ]+/)) {
      if (p.length >= 4 && !VACIAS.has(p)) out.add(raiz(p));
    }
  }
  return [...out];
}

/** Misma palabra o de la misma familia ("pastel" ~ "pastelería", "boda" ~ "bodas"). */
function deLaFamilia(a: string, b: string): boolean {
  return a === b || (a.length >= 5 && b.startsWith(a)) || (b.length >= 5 && a.startsWith(b));
}

/** ¿El texto dice alguna de esas palabras (o una de su familia)? */
export function diceElGiro(texto: string | null | undefined, palabras: string[]): boolean {
  if (!texto || palabras.length === 0) return false;
  const suyas = [...new Set(sinAcentos(texto).split(/[^a-zñ]+/).filter((p) => p.length >= 3).map(raiz))];
  return palabras.some((p) => suyas.some((s) => deLaFamilia(p, s)));
}

export function diceLaCiudad(texto: string | null | undefined, ciudad: string | null | undefined): boolean {
  if (!texto || !ciudad) return false;
  const c = sinAcentos(ciudad).split(/[,(]/)[0].trim();
  return c.length >= 3 && sinAcentos(texto).includes(c);
}

const GENERICO = /^(inicio|home|p[aá]gina principal|bienvenid[oa]s?|welcome|mi sitio|sitio web|untitled|sin t[ií]tulo)$/i;

/** Ligas de enlaces (no páginas): ahí no se cambia lo que muestra Google. */
export function esLigaDeEnlaces(plataforma: string | null | undefined): boolean {
  return /^(linktree|beacons)$/i.test(plataforma?.trim() ?? '');
}

/** Lo que vende (giro, lo que dijo y sus productos): para ver si su título y su descripción lo dicen. */
export function giroParaSeo(n: { giro: string | null; perfil: { queVende?: string; productos?: { nombre: string }[] } }): string[] {
  return [n.giro, n.perfil.queVende, ...(n.perfil.productos ?? []).slice(0, 4).map((p) => p.nombre)].filter((x): x is string => !!x?.trim());
}

/**
 * La ciudad solo cuenta si atiende en una zona: a quien vende en línea no se le pide. Si todavía no se sabe cómo
 * vende (al principio de la plática), con su ciudad se toma como local.
 */
export function ciudadParaSeo(n: { ciudad: string | null; tipo: string | null; perfil: { atiendeEnZona?: boolean } }): string | null {
  const local = n.perfil.atiendeEnZona === true || n.tipo === 'fisico' || n.tipo === 'mixto' || (n.tipo == null && n.perfil.atiendeEnZona !== false);
  return local ? n.ciudad?.trim() || null : null;
}

/**
 * Revisa lo que Google toma de su página. `giro` es lo que vende (y sus productos); `ciudad`, solo si atiende en una
 * zona (si vende en línea, no se le pide la ciudad).
 */
export function analizarSeo(sitio: LecturaPaginaAmplia, d: { giro: string[]; ciudad: string | null }): DiagnosticoSeo {
  const titulo = sitio.titulo?.replace(/\s+/g, ' ').trim() || null;
  const descripcion = sitio.descripcion?.replace(/\s+/g, ' ').trim() || null;
  const encabezado = sitio.h1?.map((h) => h.replace(/\s+/g, ' ').trim()).find((h) => h.length > 0) ?? null;
  const palabras = palabrasDelGiro(...d.giro);
  const problemas: ProblemaSeo[] = [];
  const bien: string[] = [];

  if (!titulo) problemas.push({ clave: 'sin_titulo', texto: 'Tu página no tiene título: en Google sale sin decir qué vendes.', peso: 30 });
  else {
    const generico = GENERICO.test(titulo);
    const conGiro = !generico && diceElGiro(titulo, palabras);
    if (generico) problemas.push({ clave: 'titulo_sin_giro', texto: `Tu título dice "${recortar(titulo, 50)}": no dice quién eres ni qué vendes.`, peso: 25 });
    else if (!conGiro && palabras.length) problemas.push({ clave: 'titulo_sin_giro', texto: `Tu título dice "${recortar(titulo, 50)}": no dice qué vendes.`, peso: 20 });
    else if (conGiro) bien.push('Tu título dice qué vendes.');
    if (titulo.length > 65) problemas.push({ clave: 'titulo_largo', texto: `Tu título tiene ${titulo.length} letras: Google lo corta después de unas ${MAX_TITULO}.`, peso: 6 });
    if (d.ciudad && !diceLaCiudad(titulo, d.ciudad) && !diceLaCiudad(descripcion, d.ciudad)) {
      problemas.push({ clave: 'titulo_sin_ciudad', texto: `Ni tu título ni tu descripción dicen ${d.ciudad}: a quien busca cerca le cuesta ubicarte.`, peso: 10 });
    }
  }
  if (!descripcion) problemas.push({ clave: 'sin_descripcion', texto: 'No tiene descripción: Google pone cualquier pedazo de tu página.', peso: 20 });
  else if (descripcion.length < 50) problemas.push({ clave: 'descripcion_corta', texto: 'Tu descripción es muy corta: aprovéchala para decir qué vendes y cómo pedir.', peso: 8 });
  else if (descripcion.length > 170) problemas.push({ clave: 'descripcion_larga', texto: `Tu descripción tiene ${descripcion.length} letras: Google la corta después de unas ${MAX_DESCRIPCION}.`, peso: 4 });
  else if (palabras.length && !diceElGiro(descripcion, palabras)) problemas.push({ clave: 'descripcion_sin_giro', texto: 'Tu descripción no dice qué vendes: es lo que lee quien te encuentra en Google.', peso: 8 });
  else bien.push('Tienes una descripción de buen tamaño.');
  if (!encabezado) problemas.push({ clave: 'sin_encabezado', texto: 'Tu portada no tiene una frase grande que diga qué vendes.', peso: 10 });
  if (!sitio.imagenPrincipal) problemas.push({ clave: 'sin_imagen', texto: 'Cuando compartes tu página por WhatsApp, sale sin foto.', peso: 5 });
  else bien.push('Al compartirla, sale con foto.');

  problemas.sort((a, b) => b.peso - a.peso);
  const puntos = Math.max(0, 100 - problemas.reduce((s, p) => s + p.peso, 0));
  return {
    url: sitio.urlFinal ?? sitio.url,
    leidoEn: sitio.leidoEn,
    titulo,
    descripcion,
    encabezado,
    imagen: !!sitio.imagenPrincipal,
    plataforma: sitio.plataforma ?? null,
    problemas,
    bien,
    puntos,
  };
}

function recortar(t: string, max: number): string {
  if (t.length <= max) return t;
  const corte = t.slice(0, max);
  const espacio = corte.lastIndexOf(' ');
  return `${(espacio > max * 0.5 ? corte.slice(0, espacio) : corte).replace(/[\s,;:.|·–-]+$/, '')}…`;
}
