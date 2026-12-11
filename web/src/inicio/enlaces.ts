/**
 * Encuentra las direcciones que el dueño pegó dentro de su frase (con o sin "https://").
 * Función pura: la prueba está en enlaces.test.ts.
 *
 *   detectarEnlaces('Mi insta es instagram.com/dulce y mi face https://fb.com/dulce.')
 *   → ['https://instagram.com/dulce', 'https://fb.com/dulce']
 */

/** Terminaciones de dominio que aceptamos sin "https://" ni "www." (en minúsculas, para no confundir "pasteles.Me"). */
const TERMINACIONES = [
  'com', 'mx', 'net', 'org', 'shop', 'store', 'tienda', 'app', 'io', 'co', 'me', 'site', 'online', 'info', 'biz',
  'blog', 'page', 'link', 'ly', 'gl', 'bio', 'lat', 'club', 'ee', 'be', 'es', 'us', 'tv', 'xyz', 'dev', 'ai', 'art',
  'design', 'studio', 'pro', 'website', 'space', 'cafe', 'fit', 'beauty', 'gg', 'to', 'cc', 'la',
];

const NO_URL = `[^\\s<>"'“”‘’]`;
const CON_ESQUEMA = new RegExp(`\\bhttps?:\\/\\/${NO_URL}+`, 'gi');
const CON_WWW = new RegExp(`(?<![\\w@.\\/-])www\\.${NO_URL}+`, 'gi');
// Sin bandera "i": el dominio puede llevar mayúsculas, la terminación no.
const DOMINIO_SUELTO = new RegExp(
  `(?<![\\w@.\\/:-])(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\\.)+(?:${TERMINACIONES.join('|')})(?:\\.mx)?(?![\\w-])(?:\\/${NO_URL}*)?`,
  'g',
);

const PUNTUACION_FINAL = /[.,;:!?¡¿»"'”’\]}]+$/;

function limpiarFinal(url: string): string {
  let u = url;
  for (;;) {
    const antes = u;
    u = u.replace(PUNTUACION_FINAL, '');
    // Un ")" final solo se queda si abre "(" dentro de la dirección.
    if (u.endsWith(')') && (u.match(/\(/g)?.length ?? 0) < (u.match(/\)/g)?.length ?? 0)) u = u.slice(0, -1);
    if (u === antes) return u;
  }
}

function normalizar(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

function claveDe(url: string): string {
  return url
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/+$/, '')
    .toLowerCase();
}

export function detectarEnlaces(texto: string): string[] {
  if (!texto) return [];
  let resto = texto;
  const encontrados: { pos: number; url: string }[] = [];

  for (const patron of [CON_ESQUEMA, CON_WWW, DOMINIO_SUELTO]) {
    patron.lastIndex = 0;
    const tapar: [number, number][] = [];
    for (const m of resto.matchAll(patron)) {
      const limpio = limpiarFinal(m[0]);
      if (!limpio || !/\.[A-Za-z]{2,}/.test(limpio)) continue;
      encontrados.push({ pos: m.index ?? 0, url: normalizar(limpio) });
      tapar.push([m.index ?? 0, (m.index ?? 0) + m[0].length]);
    }
    // Tapa lo ya encontrado para que el siguiente patrón no lo cuente dos veces.
    for (const [a, b] of tapar) resto = resto.slice(0, a) + ' '.repeat(b - a) + resto.slice(b);
  }

  encontrados.sort((a, b) => a.pos - b.pos);
  const vistos = new Set<string>();
  const salida: string[] = [];
  for (const { url } of encontrados) {
    const clave = claveDe(url);
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    salida.push(url);
  }
  return salida;
}
