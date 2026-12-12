/**
 * Utilidades de seguridad, escape, contraste WCAG y tipografías locales para sitios públicos.
 * Regla dura: ningún texto libre o atributo del negocio/modelo pasa sin escapar,
 * y ninguna URL fuera de https:, tel:, mailto: o rutas propias seguras entra al HTML.
 */
import { listarRecursos } from '../../nucleo/recursos';

const MAPA_HTML: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escapa cualquier texto para incrustarlo en contenido HTML. */
export function escaparHtml(valor: string | null | undefined): string {
  if (!valor) return '';
  return String(valor).replace(/[&<>"']/g, (c) => MAPA_HTML[c] ?? c);
}

/** Escapa texto para atributos HTML, limpiando además caracteres de control. */
export function escaparAtributo(valor: string | null | undefined): string {
  if (!valor) return '';
  return escaparHtml(String(valor).replace(/[\u0000-\u001F\u007F]/g, ' ').trim());
}

/** Serializa JSON-LD de forma segura para que nunca pueda romper la etiqueta <script>. */
export function escaparJsonLd(datos: unknown): string {
  return JSON.stringify(datos)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * Valida una URL para href/src.
 * Permite solo: https:, tel:, mailto: (y wa.me que es https:) y, si se habilita,
 * rutas relativas propias bajo /f/, /s/, /l/ o /recursos/.
 */
export function validarUrl(
  url: string | null | undefined,
  opciones: { permitirRelativaPropia?: boolean; permitirAnchor?: boolean } = {},
): string | null {
  if (!url) return null;
  const limpia = String(url).trim().replace(/[\u0000-\u001F\u007F]/g, '');
  if (!limpia) return null;

  if (opciones.permitirAnchor && /^#[a-zA-Z][a-zA-Z0-9_-]{0,60}$/.test(limpia)) {
    return limpia;
  }

  if (opciones.permitirRelativaPropia) {
    if (
      /^\/(f|s|l|recursos)\/[^\s"'<>\\]+$/.test(limpia) &&
      !limpia.includes('..') &&
      !limpia.startsWith('//')
    ) {
      return limpia;
    }
  }

  // Bloquea explícitamente esquemas peligrosos o relativos ambiguos
  if (/^(javascript|vbscript|data|file|blob):/i.test(limpia)) return null;
  if (limpia.startsWith('//')) return null;

  try {
    const parsed = new URL(limpia);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    if (parsed.protocol === 'mailto:') {
      const correo = parsed.pathname.trim();
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) ? `mailto:${correo}` : null;
    }
    if (parsed.protocol === 'tel:') {
      const tel = limpia.slice(4).replace(/[^0-9+]/g, '');
      return tel.length >= 7 ? `tel:${tel}` : null;
    }
    return null;
  } catch {
    return null;
  }
}

/** Normaliza un número de WhatsApp para wa.me (solo dígitos). Devuelve null si no parece válido. */
export function normalizarWhatsapp(numero: string | null | undefined): string | null {
  if (!numero) return null;
  const digitos = String(numero).replace(/\D/g, '');
  if (digitos.length === 10) {
    // Número mexicano de 10 dígitos → formato internacional para WhatsApp
    return `52${digitos}`;
  }
  if (digitos.length >= 11 && digitos.length <= 15) {
    return digitos;
  }
  return null;
}

/** Construye una liga segura de WhatsApp (https://wa.me/...). */
export function urlWhatsapp(numeroNormalizado: string, mensaje?: string): string {
  const limpio = numeroNormalizado.replace(/\D/g, '');
  const base = `https://wa.me/${limpio}`;
  if (!mensaje || !mensaje.trim()) return base;
  return `${base}?text=${encodeURIComponent(mensaje.trim())}`;
}

/** Muestra un número mexicano de forma amigable para leer (p. ej. 222 123 4567). */
export function formatearTelefonoVisible(numero: string | null | undefined): string {
  if (!numero) return '';
  const d = String(numero).replace(/\D/g, '');
  let local = d;
  if (d.length === 13 && d.startsWith('521')) local = d.slice(3);
  else if (d.length === 12 && d.startsWith('52')) local = d.slice(2);
  if (local.length === 10) {
    if (/^(55|33|81)/.test(local)) {
      return `${local.slice(0, 2)} ${local.slice(2, 6)} ${local.slice(6)}`;
    }
    return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
  }
  return String(numero).trim();
}

/** Genera un slug URL-safe en español a partir del nombre del negocio. */
export function slugSeguro(texto: string | null | undefined, respaldo = 'mi-negocio'): string {
  if (!texto) return respaldo;
  const limpio = texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return limpio || respaldo;
}

/* ═══════════════════════════ Colores y contraste WCAG ═══════════════════════════ */

const REGEX_HEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function validarColorHex(color: string | null | undefined, respaldo: string): string {
  if (!color || !REGEX_HEX.test(color.trim())) return respaldo;
  const limpio = color.trim();
  if (limpio.length === 4) {
    return `#${limpio[1]}${limpio[1]}${limpio[2]}${limpio[2]}${limpio[3]}${limpio[3]}`.toUpperCase();
  }
  return limpio.toUpperCase();
}

function hexARgb(hex: string): [number, number, number] {
  const normal = validarColorHex(hex, '#1F3A5F');
  return [
    parseInt(normal.slice(1, 3), 16),
    parseInt(normal.slice(3, 5), 16),
    parseInt(normal.slice(5, 7), 16),
  ];
}

function rgbAHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

/** Mezcla dos colores hex (peso = 0..1 del primer color). */
export function mezclarHex(colorA: string, colorB: string, pesoA: number): string {
  const [r1, g1, b1] = hexARgb(colorA);
  const [r2, g2, b2] = hexARgb(colorB);
  const p = Math.max(0, Math.min(1, pesoA));
  return rgbAHex(r1 * p + r2 * (1 - p), g1 * p + g2 * (1 - p), b1 * p + b2 * (1 - p));
}

export function luminancia(hex: string): number {
  const [r, g, b] = hexARgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function ratioContraste(hexA: string, hexB: string): number {
  const l1 = luminancia(hexA);
  const l2 = luminancia(hexB);
  const clara = Math.max(l1, l2);
  const oscura = Math.min(l1, l2);
  return (clara + 0.05) / (oscura + 0.05);
}

/** Elige blanco o carbón oscuro según cuál dé mejor contraste WCAG sobre el fondo. */
export function colorTextoSobre(fondoHex: string, oscuro = '#18181B', claro = '#FFFFFF'): string {
  // Si el color es oscuro o saturado medio (luminancia <= 0.32), el blanco se lee mucho más limpio.
  if (luminancia(fondoHex) <= 0.32) return claro;
  return ratioContraste(claro, fondoHex) >= ratioContraste(oscuro, fondoHex) ? claro : oscuro;
}

/**
 * Devuelve un par { fondo, texto } garantizando contraste WCAG AA (>= 4.5:1) para botones y encabezados.
 * Conserva el matiz de marca del color base: si es vibrante/medio, usa texto blanco y oscurece
 * sutilmente el fondo solo lo mínimo necesario para superar 4.5:1.
 */
export function parBotonContraste(colorMarcaHex: string): { fondo: string; texto: string } {
  const base = validarColorHex(colorMarcaHex, '#1F3A5F');
  // Si el color es claro (ej. amarillo o pastel), usar texto oscuro garantiza > 7:1 sin cambiar el color
  if (luminancia(base) > 0.42) {
    return { fondo: base, texto: '#18181B' };
  }
  if (ratioContraste('#FFFFFF', base) >= 4.5) {
    return { fondo: base, texto: '#FFFFFF' };
  }
  for (let paso = 1; paso <= 10; paso++) {
    const candidato = mezclarHex('#000000', base, paso * 0.06);
    if (ratioContraste('#FFFFFF', candidato) >= 4.5) {
      return { fondo: candidato, texto: '#FFFFFF' };
    }
  }
  return { fondo: base, texto: colorTextoSobre(base) };
}

/**
 * Ajusta un color de texto sobre un fondo hasta alcanzar al menos `minRatio` (4.5 por defecto).
 * Oscurece o aclara progresivamente conservando el matiz de la marca.
 */
export function asegurarContraste(textoHex: string, fondoHex: string, minRatio = 4.5): string {
  const fg = validarColorHex(textoHex, '#231F20');
  const bg = validarColorHex(fondoHex, '#FFFDF9');
  if (ratioContraste(fg, bg) >= minRatio) return fg;

  const fondoEsClaro = luminancia(bg) > 0.35;
  const meta = fondoEsClaro ? '#111111' : '#FFFFFF';
  for (let paso = 1; paso <= 10; paso++) {
    const candidato = mezclarHex(meta, fg, paso / 10);
    if (ratioContraste(candidato, bg) >= minRatio) return candidato;
  }
  return meta;
}

/** Convierte un hex en rgba(...) seguro para sombras y fondos translúcidos. */
export function hexARgba(hex: string, alfa: number): string {
  const [r, g, b] = hexARgb(hex);
  const a = Math.max(0, Math.min(1, alfa));
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

/* ═══════════════════════════ Tipografías locales ═══════════════════════════ */

const ESTILO_FAMILIA: Record<string, string> = {
  'playfair display': "Georgia, 'Times New Roman', serif",
  lora: "Georgia, 'Times New Roman', serif",
  'dm serif display': "Georgia, 'Times New Roman', serif",
  fraunces: "Georgia, 'Times New Roman', serif",
  'libre baskerville': "Georgia, 'Times New Roman', serif",
  pacifico: "'Brush Script MT', 'Segoe Script', cursive",
  caveat: "'Segoe Script', 'Comic Sans MS', cursive",
  'bebas neue': "Impact, 'Arial Narrow', sans-serif",
  oswald: "'Arial Narrow', 'Trebuchet MS', sans-serif",
  nunito: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  quicksand: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  poppins: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  montserrat: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  inter: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  raleway: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  'josefin sans': "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  'plus jakarta sans': "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  'pixelify sans': "system-ui, -apple-system, 'Segoe UI', sans-serif",
};

export interface FuentesResueltas {
  cssFontFace: string;
  pilaTitulos: string;
  pilaCuerpo: string;
  /** Peso real disponible para títulos (700 si existe el archivo; si no, 400 para no forzar negritas falsas). */
  pesoTitulos: 400 | 700;
}

function sanitizarNombreFamilia(familia: string | null | undefined): string {
  if (!familia) return 'Plus Jakarta Sans';
  return familia.replace(/[^a-zA-Z0-9\s-]/g, '').trim().slice(0, 48) || 'Plus Jakarta Sans';
}

function slugFuente(familia: string): string {
  return familia.toLowerCase().replace(/\s+/g, '-');
}

/**
 * Busca archivos .woff2 en `recursos/fuentes/` (que copia el carril E) para las tipografías del kit.
 * Si todavía no están en disco, entrega pilas limpias del sistema sin ningún recurso externo.
 */
export function resolverFuentesMarca(titulos: string | null | undefined, cuerpo: string | null | undefined): FuentesResueltas {
  const famTitulos = sanitizarNombreFamilia(titulos);
  const famCuerpo = sanitizarNombreFamilia(cuerpo);
  const archivos = listarRecursos('fuentes');

  const familiasUnicas = Array.from(new Set([famTitulos, famCuerpo]));
  const reglas: string[] = [];
  const cargadas = new Set<string>();

  for (const fam of familiasUnicas) {
    const slug = slugFuente(fam);
    // Busca archivos tipo playfair-display-400.woff2, playfair-display-700.woff2 o variantes
    const candidatos = archivos.filter((f) => f.toLowerCase().startsWith(`${slug}-`) && f.toLowerCase().endsWith('.woff2'));
    for (const archivo of candidatos) {
      const mPeso = /-(\d{3})\.woff2$/i.exec(archivo);
      const peso = mPeso ? mPeso[1] : '400';
      const rutaSegura = `/recursos/fuentes/${encodeURIComponent(archivo)}`;
      reglas.push(
        `@font-face{font-family:'${fam}';src:url('${rutaSegura}') format('woff2');font-weight:${peso};font-style:normal;font-display:swap;}`,
      );
      cargadas.add(fam);
    }
  }

  const respaldoTitulos = ESTILO_FAMILIA[famTitulos.toLowerCase()] ?? "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  const respaldoCuerpo = ESTILO_FAMILIA[famCuerpo.toLowerCase()] ?? "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  const titulosCon700 = archivos.some((f) => f.toLowerCase() === `${slugFuente(famTitulos)}-700.woff2`);

  return {
    cssFontFace: reglas.join('\n'),
    pilaTitulos: cargadas.has(famTitulos) ? `'${famTitulos}', ${respaldoTitulos}` : respaldoTitulos,
    pilaCuerpo: cargadas.has(famCuerpo) ? `'${famCuerpo}', ${respaldoCuerpo}` : respaldoCuerpo,
    pesoTitulos: cargadas.has(famTitulos) && !titulosCon700 ? 400 : 700,
  };
}

/* ═══════════════════════════ Sanitizador de SVG de logo ═══════════════════════════ */

/**
 * Sanitiza un SVG del kit de marca antes de incrustarlo.
 * Si contiene elementos peligrosos o no parece un <svg>, devuelve null para usar el respaldo.
 */
export function sanitizarSvgLogo(svg: string | null | undefined): string | null {
  if (!svg) return null;
  const trimmed = svg.trim();
  if (!/^<svg[\s>]/i.test(trimmed) || !/<\/svg>\s*$/i.test(trimmed)) return null;
  // Un logo normal pesa ~10 000; con un nombre de ~50 letras, ~32 000 (E3, 22:46). Margen para nombres más largos.
  if (trimmed.length > 80_000) return null;

  // Rechaza cualquier script, foreignObject, iframe, event handlers o esquemas peligrosos
  if (/<(script|foreignObject|iframe|object|embed|link|meta|style)/i.test(trimmed)) return null;
  if (/\son[a-z]+\s*=/i.test(trimmed)) return null;
  if (/(javascript|vbscript|data:text\/html):/i.test(trimmed)) return null;
  if (/xlink:href\s*=\s*["']\s*https?:/i.test(trimmed)) return null;
  if (/href\s*=\s*["']\s*https?:/i.test(trimmed)) return null;

  return trimmed;
}

/* ═══════════════════════════ Cabeceras HTTP de seguridad ═══════════════════════════ */

export function cabecerasSeguridadHtml(opciones: { borrador: boolean; incrustable?: boolean }): Record<string, string> {
  // CSP estricta: cero recursos de otros sitios, cero eval, solo estilos/scripts propios inline
  // y fuentes/imágenes servidas por nuestro propio servidor ('self' y data: para SVG inline).
  // Quién puede enmarcarla: la página y su borrador se enseñan dentro de la app y dentro del panel de Deska.
  // Deska las dibuja en un marco SUYO y pide que la página no lo deje fuera ("no frame-ancestors that leaves
  // Deska out"), sin decir desde qué dirección las enmarca; y `*` solo cubre direcciones http(s). Por eso no
  // llevan `frame-ancestors`: son páginas públicas (o de liga privada), sin sesión ni nada delicado que cuidar.
  const csp = [
    "default-src 'none'",
    "style-src 'unsafe-inline'",
    "script-src 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'none'",
    "form-action 'self' https://wa.me",
    "base-uri 'none'",
    "object-src 'none'",
    // El cotizador publicado se puede insertar en la página propia del dueño (cualquier sitio): solo trae lo público.
    ...(opciones.incrustable && !opciones.borrador ? ['frame-ancestors *'] : []),
  ].join('; ');

  const headers: Record<string, string> = {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': csp,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };

  if (opciones.borrador) {
    headers['X-Robots-Tag'] = 'noindex, nofollow, noarchive';
    headers['Cache-Control'] = 'no-store, max-age=0';
  } else {
    // La red la guarda (s-maxage) para no despertar al servidor en cada visita; poco tiempo, para que al volver a
    // publicar el dueño vea su página nueva casi enseguida. Los borradores, los 404 y los 503 no se guardan.
    headers['Cache-Control'] = 'public, max-age=30, s-maxage=30, stale-while-revalidate=60';
  }

  return headers;
}
