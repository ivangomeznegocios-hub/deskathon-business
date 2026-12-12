/**
 * Utilidades de texto para los lectores: HTML → texto, teléfonos de México, correos,
 * nombres comparables y parecido entre textos. Funciones puras. Carril C.
 */

const ENTIDADES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ntilde: 'ñ', Ntilde: 'Ñ', aacute: 'á', eacute: 'é',
  iacute: 'í', oacute: 'ó', uacute: 'ú', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', uuml: 'ü',
  Uuml: 'Ü', iexcl: '¡', iquest: '¿', copy: '©', reg: '®', trade: '™', middot: '·', bull: '•', hellip: '…', ndash: '–',
  mdash: '—', laquo: '«', raquo: '»', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', deg: '°', euro: '€', cent: '¢',
};

export function decodificarEntidades(t: string): string {
  return t.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try {
        return Number.isFinite(n) && n > 0 ? String.fromCodePoint(n) : m;
      } catch {
        return m;
      }
    }
    return ENTIDADES[e] ?? ENTIDADES[e.toLowerCase()] ?? m;
  });
}

/** Quita espacios de más y recorta. */
export function limpiar(t: string | null | undefined, max = 0): string {
  const s = decodificarEntidades(String(t ?? '')).replace(/\s+/g, ' ').trim();
  return max > 0 && s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

/** HTML → texto visible (sin scripts, estilos ni comentarios), con saltos en bloques. */
export function htmlATexto(html: string): string {
  return decodificarEntidades(
    html
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style|noscript|svg|template|iframe|head)\b[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/section|\/article|\/header|\/footer|\/tr)\b[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/[ \t\f\v ]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

/* ───────────── Teléfonos de México ───────────── */

/** Deja 10 dígitos de un teléfono mexicano (quita +52 y el 1 viejo de celular). null si no parece teléfono. */
export function telefonoMx(entrada: string | null | undefined): string | null {
  if (!entrada) return null;
  let d = String(entrada).replace(/\D/g, '');
  if (d.length === 13 && d.startsWith('521')) d = d.slice(3);
  else if (d.length === 12 && d.startsWith('52')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('1')) d = d.slice(1);
  if (d.length !== 10) return null;
  if (/^[01]/.test(d)) return null;
  if (/^(\d)\1{9}$/.test(d) || d === '1234567890') return null;
  return d;
}

/** "2221234567" → "222 123 4567" (o "55 1234 5678" para CDMX, Guadalajara y Monterrey). */
export function formatoTelefono(diez: string): string {
  if (/^(55|56|33|81)/.test(diez)) return `${diez.slice(0, 2)} ${diez.slice(2, 6)} ${diez.slice(6)}`;
  return `${diez.slice(0, 3)} ${diez.slice(3, 6)} ${diez.slice(6)}`;
}

const PATRON_TELEFONO = /(?<![\d\w])(?:\+?\s?52[\s.\-]*)?(?:1[\s.\-]*)?(?:\(\s?\d{2,3}\s?\)|\d{2,3})[\s.\-]*\d{3,4}[\s.\-]*\d{4}(?![\d\w])/g;

/** Teléfonos mexicanos escritos en un texto, normalizados a 10 dígitos y sin repetir. */
export function telefonosEnTexto(texto: string, max = 6): string[] {
  const vistos = new Set<string>();
  for (const m of texto.matchAll(PATRON_TELEFONO)) {
    const crudo = m[0];
    // Un número de 10 dígitos pegados sin separadores y sin "+52" suele ser un folio, no un teléfono.
    if (/^\d{10,}$/.test(crudo) && !/tel|cel|whats|llám|llama|contact|📞|☎/i.test(texto.slice(Math.max(0, (m.index ?? 0) - 40), m.index))) continue;
    const t = telefonoMx(crudo);
    if (t) vistos.add(t);
    if (vistos.size >= max) break;
  }
  return [...vistos];
}

/* ───────────── Correos ───────────── */

const CORREO = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const CORREO_RUIDO = /(sentry|wixpress|example\.|ejemplo\.|domain\.|dominio\.|@2x|@3x|\.png|\.jpe?g|\.webp|\.gif|\.svg|godaddy|wordpress\.(com|org)|schema\.org|cloudflare|squarespace\.com|shopify\.com|tudominio|yourdomain|email\.com$)/i;

export function correosEnTexto(texto: string, max = 5): string[] {
  const vistos = new Set<string>();
  for (const m of texto.matchAll(CORREO)) {
    const c = m[0].toLowerCase().replace(/\.+$/, '');
    if (!CORREO_RUIDO.test(c)) vistos.add(c);
    if (vistos.size >= max) break;
  }
  return [...vistos];
}

/* ───────────── Nombres y parecido ───────────── */

const VACIAS = new Set([
  'el', 'la', 'los', 'las', 'de', 'del', 'y', 'e', 'en', 'un', 'una', 'para', 'con', 'por', 'a', 'al', 'tu', 'su', 'mi',
  'the', 'and', 'of', 'sa', 'cv', 'rl', 'sc', 'sapi', 'srl', 'mx', 'mexico', 'méxico', 'oficial', 'official',
]);

/** Minúsculas, sin acentos ni signos: "Dulce Lupita® Pastelería" → "dulce lupita pasteleria". */
export function sinAcentos(t: string): string {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function palabras(t: string | null | undefined): string[] {
  return sinAcentos(String(t ?? ''))
    .replace(/[^a-z0-9ñ\s]/g, ' ')
    .split(/\s+/)
    .filter((p) => p.length > 1 && !VACIAS.has(p));
}

/** Parecido 0–1 entre dos textos por palabras compartidas (Dice). */
export function parecido(a: string | null | undefined, b: string | null | undefined): number {
  const A = new Set(palabras(a));
  const B = new Set(palabras(b));
  if (A.size === 0 || B.size === 0) return 0;
  let comunes = 0;
  for (const p of A) if (B.has(p)) comunes++;
  return (2 * comunes) / (A.size + B.size);
}

/** ¿Un nombre contiene al otro (por palabras)? "Dulce Lupita" ⊂ "Dulce Lupita Pastelería". */
export function nombreContenido(corto: string | null | undefined, largo: string | null | undefined): boolean {
  const A = palabras(corto);
  const B = new Set(palabras(largo));
  return A.length > 0 && A.every((p) => B.has(p));
}

/** Usuario comparable: "@Dulce.Lupita_" → "dulcelupita". */
export function usuarioComparable(u: string | null | undefined): string {
  return sinAcentos(String(u ?? '')).replace(/^@/, '').replace(/[^a-z0-9]/g, '');
}

/** Días completos entre una fecha y hoy. null si la fecha no es válida. */
export function diasDesde(fecha: string | null | undefined, hoy: Date = new Date()): number | null {
  if (!fecha) return null;
  const t = Date.parse(fecha);
  if (!Number.isFinite(t)) return null;
  return Math.max(0, Math.floor((hoy.getTime() - t) / 86_400_000));
}

/**
 * Cuánto hace, dicho como lo diría una persona (H-33): "hoy", "ayer", "hace 5 días", "hace 3 semanas",
 * "hace más de un mes", "hace más de 4 meses", "hace casi un año", "hace más de un año y medio",
 * "hace más de 3 años y medio".
 */
export function haceCuanto(dias: number): string {
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  if (dias < 14) return `hace ${dias} días`;
  if (dias < 31) return `hace ${Math.floor(dias / 7)} semanas`;
  if (dias < 60) return 'hace más de un mes';
  if (dias < 330) return `hace más de ${Math.floor(dias / 30)} meses`;
  if (dias < 365) return 'hace casi un año';
  const anos = dias / 365.25;
  const enteros = Math.max(1, Math.floor(anos));
  const base = enteros === 1 ? 'un año' : `${enteros} años`;
  return anos - enteros >= 0.5 ? `hace más de ${base} y medio` : `hace más de ${base}`;
}

/** Fecha larga en español: "25 de octubre de 2026". */
export function fechaLarga(fecha: string | Date): string {
  const f = typeof fecha === 'string' ? new Date(fecha) : fecha;
  if (Number.isNaN(f.getTime())) return String(fecha);
  const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const { dia, mes, anio } = partesMx(f);
  return `${dia} de ${meses[mes]} de ${anio}`;
}

const FORMATO_MX = (() => {
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: 'America/Mexico_City', year: 'numeric', month: 'numeric', day: 'numeric' });
  } catch {
    return null;
  }
})();

/**
 * Día, mes (0–11) y año de una fecha en la hora del centro de México. El servidor corre en UTC: sin esto, de 18:00 a
 * 24:00 las citas dirían la fecha de mañana.
 */
export function partesMx(f: Date): { dia: number; mes: number; anio: number } {
  if (FORMATO_MX) {
    const partes = FORMATO_MX.formatToParts(f);
    const n = (t: string) => Number(partes.find((p) => p.type === t)?.value);
    const dia = n('day');
    const mes = n('month') - 1;
    const anio = n('year');
    if (Number.isFinite(dia) && Number.isFinite(mes) && Number.isFinite(anio)) return { dia, mes, anio };
  }
  // Sin datos de zonas horarias: el centro de México está en UTC−6 todo el año (sin horario de verano desde 2022).
  const g = new Date(f.getTime() - 6 * 3_600_000);
  return { dia: g.getUTCDate(), mes: g.getUTCMonth(), anio: g.getUTCFullYear() };
}

/** "1240" → "1,240". */
export function miles(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}
