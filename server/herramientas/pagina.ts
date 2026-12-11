/**
 * LECTOR DE PÁGINAS · baja la página pública de un negocio y saca lo que sirve para revisarla:
 * título, descripción, vista para celular, https, peso, teléfonos, WhatsApp, correos, redes enlazadas,
 * colores, logo, datos del negocio (schema.org), señales de cotizador, tienda o agenda, y la velocidad
 * en celular (PageSpeed). Código, no IA. Nunca lanza: si no abre, `abre: false` y el motivo.
 * Carril C.
 */
import type { Archivos, LecturaPagina } from '../tipos';
import { agrupar, coloresDeCss, esColorDeMarca, hexARgb, rgbAHex } from './colores';
import { medir, type MedicionVelocidad } from './pagespeed';
import { decodificar, normalizarDireccion, traer, conTope, rastro } from './red';
import { correosEnTexto, formatoTelefono, htmlATexto, limpiar, telefonoMx, telefonosEnTexto } from './texto';

export interface DatosNegocioPagina {
  tipo: string | null;
  nombre: string | null;
  telefono: string | null;
  direccion: string | null;
  horario: string[];
}

/** `LecturaPagina` + lo demás que leemos. Se guarda completa como lectura `sitio`. */
export interface LecturaPaginaAmplia extends LecturaPagina {
  /** Dirección final después de redirecciones. */
  urlFinal: string | null;
  estadoHttp: number | null;
  /** Por qué no abrió (en palabras), si no abrió. */
  motivo: string | null;
  /** Cuántas veces se intentó abrir antes de darla por no abierta (2 = se reintentó). */
  intentos?: number;
  /** Milisegundos que tardó en contestar desde nuestro servidor. */
  respuestaMs: number | null;
  nombreSitio: string | null;
  h1: string[];
  logoUrl: string | null;
  /** Imagen para compartir (og:image). */
  imagenPrincipal: string | null;
  icono: string | null;
  /** <meta name="theme-color">. */
  temaColor: string | null;
  /** Tipografías que la página declara (Google Fonts y CSS). */
  tipografias: string[];
  /** Con qué está hecha: WordPress, Wix, Shopify… */
  plataforma: string | null;
  /** Vive en un subdominio gratuito (wixsite.com, negocio.site…). */
  subdominioGratis: boolean;
  /** Enlaces a Google Maps que trae la página. */
  mapas: string[];
  /** Liga para escribir reseña en Google, si la trae. */
  enlaceResenas: string | null;
  enlacesWhatsapp: string[];
  formularios: number;
  senales: {
    cotiza: boolean;
    precios: boolean;
    tienda: boolean;
    agenda: boolean;
    enConstruccion: boolean;
    avisoPrivacidad: boolean;
    /** Tiene el píxel de anuncios de Meta (Facebook/Instagram) para medir lo que traen los anuncios. */
    pixelMeta?: boolean;
    /** Tiene la etiqueta de conversiones de Google Ads. */
    etiquetaGoogleAds?: boolean;
  };
  /** Datos de negocio declarados en la página (schema.org). */
  datosNegocio: DatosNegocioPagina | null;
  /** Captura de cómo se ve en celular (de PageSpeed), si se pudo guardar. */
  capturaId: string | null;
  /** Detalle de la medición de velocidad. */
  medicion: { fuenteUrl: string; medidoEn: string; pesoTotalKb: number | null; primerContenido: number | null } | null;
  /** Por qué no hay velocidad, si no la hay. */
  motivoVelocidad: string | null;
}

export interface OpcionesLeerPagina {
  /** Para bajar el logo y la captura (si no viene, quedan en null). */
  archivos?: Archivos;
  /** Medir velocidad con PageSpeed (por defecto sí). */
  velocidad?: boolean;
  /** Tope total. Por defecto 75 s (PageSpeed tarda). La página sola usa 15 s. */
  tiempoMs?: number;
  /** Solo pruebas. */
  permitirInternas?: boolean;
}

/* ───────────── HTML ───────────── */

function atributos(etiqueta: string): Record<string, string> {
  const res: Record<string, string> = {};
  const cuerpo = etiqueta.replace(/^<\s*[a-z0-9:-]+/i, '').replace(/\/?>$/, '');
  for (const m of cuerpo.matchAll(/([a-zA-Z_:@][-a-zA-Z0-9_:.@]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
    const k = m[1].toLowerCase();
    if (!(k in res)) res[k] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  return res;
}

function etiquetas(html: string, nombre: string): Record<string, string>[] {
  const re = new RegExp(`<${nombre}\\b[^>]*>`, 'gi');
  return [...html.matchAll(re)].map((m) => atributos(m[0]));
}

function absoluta(href: string | undefined | null, base: string): string | null {
  if (!href) return null;
  const h = href.trim();
  if (!h || /^(javascript|data|about|blob):/i.test(h)) return null;
  try {
    return new URL(h, base).toString();
  } catch {
    return null;
  }
}

/* ───────────── Enlaces a redes ───────────── */

const RUTAS_NO_PERFIL = /^(p|reel|reels|tv|explore|accounts|stories|share|sharer|sharer\.php|dialog|plugins|tr|login|intent|hashtag|search|watch|embed|home|i|privacy|legal|help|about|policies|terms|signup|direct|web|developers|business|ads|groups\/?$)$/i;

/** Clasifica un enlace a red social y lo deja en su forma de perfil. null si no es perfil. */
export function clasificarRed(href: string): { red: string; url: string } | null {
  let u: URL;
  try {
    u = new URL(href);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase().replace(/^(www|m|mobile|web|es-la|es|mx|business)\./, '');
  const partes = u.pathname.split('/').filter(Boolean);
  const primera = partes[0] ?? '';
  if (host === 'instagram.com' || host === 'instagr.am') {
    if (!primera || RUTAS_NO_PERFIL.test(primera)) return null;
    return { red: 'instagram', url: `https://www.instagram.com/${primera.toLowerCase()}/` };
  }
  if (host === 'facebook.com' || host === 'fb.com' || host === 'fb.me') {
    if (primera === 'profile.php') {
      const id = u.searchParams.get('id');
      return id ? { red: 'facebook', url: `https://www.facebook.com/profile.php?id=${id}` } : null;
    }
    if (primera === 'pages' && partes.length >= 2) return { red: 'facebook', url: `https://www.facebook.com/${partes.slice(1, 3).join('/')}` };
    if (!primera || RUTAS_NO_PERFIL.test(primera) || primera === 'groups' || primera === 'events' || primera === 'photo.php') return null;
    return { red: 'facebook', url: `https://www.facebook.com/${primera}` };
  }
  if (host === 'tiktok.com') {
    if (!primera.startsWith('@')) return null;
    return { red: 'tiktok', url: `https://www.tiktok.com/${primera.toLowerCase()}` };
  }
  if (host === 'youtube.com' || host === 'youtu.be') {
    if (primera.startsWith('@')) return { red: 'youtube', url: `https://www.youtube.com/${primera}` };
    if (['channel', 'c', 'user'].includes(primera) && partes[1]) return { red: 'youtube', url: `https://www.youtube.com/${primera}/${partes[1]}` };
    return null;
  }
  if (host === 'linkedin.com') {
    if (['company', 'in', 'school'].includes(primera) && partes[1]) return { red: 'linkedin', url: `https://www.linkedin.com/${primera}/${partes[1]}` };
    return null;
  }
  if (host === 'x.com' || host === 'twitter.com') {
    if (!primera || RUTAS_NO_PERFIL.test(primera)) return null;
    return { red: 'x', url: `https://x.com/${primera}` };
  }
  if (host.endsWith('pinterest.com') || host.endsWith('pinterest.com.mx') || host === 'pin.it') {
    if (!primera || RUTAS_NO_PERFIL.test(primera) || primera === 'pin') return null;
    return { red: 'pinterest', url: `https://www.pinterest.com/${primera}/` };
  }
  if (host === 'threads.net' || host === 'threads.com') {
    if (!primera.startsWith('@')) return null;
    return { red: 'threads', url: `https://www.threads.net/${primera}` };
  }
  return null;
}

/**
 * Cuentas de las plataformas y de las propias redes que vienen en las plantillas ("facebook.com/wix",
 * "instagram.com/wordpress"): no son del negocio.
 */
const CUENTAS_DE_PLATAFORMA = /^(wix|wixcom|wixespanol|wordpress|wordpressdotcom|woocommerce|elementor|shopify|squarespace|godaddy|hostinger|webflow|jimdo|weebly|tiendanube|wpengine|canva|facebook|instagram|meta|tiktok|youtube|google|twitter|x|linkedin|pinterest|yourpage|yourusername|username|tuusuario|tupagina)$/i;

export function esCuentaDePlataforma(url: string): boolean {
  const c = clasificarRed(url);
  if (!c) return false;
  const usuario = c.url.replace(/^https:\/\/(www\.)?[^/]+\//, '').replace(/^@/, '').replace(/\/$/, '').split('/').pop() ?? '';
  return CUENTAS_DE_PLATAFORMA.test(usuario);
}

/** "https://wa.me/5212221234567?text=hola" → "https://wa.me/522221234567". null si no es liga de WhatsApp. */
export function normalizarWhatsapp(href: string): string | null {
  let u: URL;
  try {
    u = new URL(href);
  } catch {
    const m = /^whatsapp:\/\/send\?(?:.*&)?phone=(\d+)/i.exec(href);
    const t = m ? telefonoMx(m[1]) : null;
    return t ? `https://wa.me/52${t}` : null;
  }
  const host = u.hostname.replace(/^www\./, '');
  let numero: string | null = null;
  if (host === 'wa.me') numero = u.pathname.replace(/\D/g, '');
  else if (/^(api|web)\.whatsapp\.com$/.test(host) || host === 'whatsapp.com') numero = (u.searchParams.get('phone') ?? '').replace(/\D/g, '');
  else if (host === 'wa.link' || host === 'walink.co' || host === 'wa.msg.link') return u.toString();
  else return null;
  if (!numero) return host === 'wa.me' ? null : u.toString();
  const t = telefonoMx(numero);
  return t ? `https://wa.me/52${t}` : `https://wa.me/${numero}`;
}

function esMapa(href: string): boolean {
  return /(^https?:\/\/)?(maps\.google\.[a-z.]+|www\.google\.[a-z.]+\/maps|google\.[a-z.]+\/maps|goo\.gl\/maps|maps\.app\.goo\.gl|g\.page|g\.co\/kgs)/i.test(href);
}

function esEnlaceResenas(href: string): boolean {
  return /search\.google\.com\/local\/writereview|g\.page\/r\/[^/]+\/review|writereview\?placeid/i.test(href);
}

/* ───────────── Plataforma ───────────── */

const PLATAFORMAS: [RegExp, string][] = [
  [/static\.wixstatic\.com|wix-warmup-data|_wixCssImports|X-Wix-/i, 'Wix'],
  [/cdn\.shopify\.com|Shopify\.theme/i, 'Shopify'],
  [/tiendanube|nuvemshop/i, 'Tiendanube'],
  [/wp-content\/|wp-includes\//i, 'WordPress'],
  [/static1\.squarespace\.com|squarespace-cdn/i, 'Squarespace'],
  [/img1\.wsimg\.com|godaddysites\.com/i, 'GoDaddy'],
  [/webnode/i, 'Webnode'],
  [/jimdo/i, 'Jimdo'],
  [/blogger\.com|blogspot\.com/i, 'Blogger'],
  [/weebly/i, 'Weebly'],
  [/zyrosite|userapp\.zyrosite|hostinger/i, 'Hostinger'],
  [/site123/i, 'SITE123'],
  [/strikingly/i, 'Strikingly'],
  [/website-files\.com|webflow/i, 'Webflow'],
  [/framerusercontent|framer\.website/i, 'Framer'],
  [/carrd\.co/i, 'Carrd'],
  [/multiscreensite|dudaone|irp\.cdn-website\.com/i, 'Duda'],
  [/linktr\.ee|linktree/i, 'Linktree'],
  [/beacons\.ai/i, 'Beacons'],
  [/mercadoshops/i, 'Mercado Shops'],
  [/canva\.site|my\.canva/i, 'Canva'],
];

const SUBDOMINIOS_GRATIS = [
  'wixsite.com', 'negocio.site', 'business.site', 'blogspot.com', 'wordpress.com', 'godaddysites.com', 'square.site', 'webnode.mx',
  'webnode.com', 'webnode.es', 'jimdosite.com', 'jimdofree.com', 'weebly.com', 'mystrikingly.com', 'strikingly.com', 'carrd.co',
  'linktr.ee', 'beacons.ai', 'myshopify.com', 'mitiendanube.com', 'mercadoshops.com.mx', 'site123.me', 'zyrosite.com', 'webflow.io',
  'framer.website', 'framer.ai', 'github.io', 'netlify.app', 'vercel.app', 'canva.site', 'my.canva.site', 'ueniweb.com', 'odoo.com',
  'wixstudio.com', 'squarespace.com', 'hostingersite.com', 'web.app', 'firebaseapp.com', 'glitch.me', 'pages.dev',
];

export function esSubdominioGratis(host: string): boolean {
  const h = host.toLowerCase().replace(/^www\./, '');
  return SUBDOMINIOS_GRATIS.some((s) => h === s || h.endsWith(`.${s}`)) || h === 'linktr.ee' || h === 'beacons.ai';
}

/* ───────────── schema.org ───────────── */

function nodosLd(html: string): Record<string, unknown>[] {
  const nodos: Record<string, unknown>[] = [];
  const visitar = (v: unknown, hondo = 0) => {
    if (!v || typeof v !== 'object' || hondo > 6) return;
    if (Array.isArray(v)) {
      for (const x of v) visitar(x, hondo + 1);
      return;
    }
    const o = v as Record<string, unknown>;
    if (o['@type']) nodos.push(o);
    if (o['@graph']) visitar(o['@graph'], hondo + 1);
  };
  for (const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      visitar(JSON.parse(m[1].trim().replace(/^<!\[CDATA\[|\]\]>$/g, '')));
    } catch {
      /* JSON roto: se ignora */
    }
  }
  return nodos;
}

const TIPOS_NEGOCIO = /LocalBusiness|Organization|Store|Shop|Restaurant|Bakery|Cafe|Bar|Salon|Spa|Clinic|Dentist|Physician|Hotel|Service|Corporation|Company|Agency|Gym|Florist|Food|Brand|Place|Professional/i;

function texto1(v: unknown): string | null {
  if (typeof v === 'string') return limpiar(v) || null;
  if (Array.isArray(v)) return texto1(v[0]);
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return texto1(o.url ?? o.name ?? o['@id']);
  }
  return null;
}

function direccionLd(v: unknown): string | null {
  if (typeof v === 'string') return limpiar(v) || null;
  if (Array.isArray(v)) return direccionLd(v[0]);
  if (v && typeof v === 'object') {
    const a = v as Record<string, unknown>;
    const partes = [a.streetAddress, a.addressLocality, a.addressRegion, a.postalCode].map((x) => (typeof x === 'string' ? limpiar(x) : '')).filter(Boolean);
    return partes.length ? partes.join(', ') : null;
  }
  return null;
}

function horarioLd(o: Record<string, unknown>): string[] {
  const res: string[] = [];
  const oh = o.openingHours;
  if (typeof oh === 'string') res.push(limpiar(oh));
  else if (Array.isArray(oh)) for (const x of oh) if (typeof x === 'string') res.push(limpiar(x));
  const spec = o.openingHoursSpecification;
  const lista = Array.isArray(spec) ? spec : spec ? [spec] : [];
  for (const s of lista) {
    if (!s || typeof s !== 'object') continue;
    const e = s as Record<string, unknown>;
    const dias = (Array.isArray(e.dayOfWeek) ? e.dayOfWeek : [e.dayOfWeek]).filter((d): d is string => typeof d === 'string').map((d) => d.replace(/^https?:\/\/schema\.org\//, ''));
    if (dias.length && typeof e.opens === 'string' && typeof e.closes === 'string') res.push(`${dias.join(', ')}: ${e.opens}–${e.closes}`);
  }
  return res.slice(0, 10);
}

/* ───────────── Análisis puro ───────────── */

export interface AnalisisHtml {
  titulo: string | null;
  descripcion: string | null;
  nombreSitio: string | null;
  vistaMovil: boolean;
  h1: string[];
  telefonos: string[];
  whatsapp: string | null;
  enlacesWhatsapp: string[];
  correos: string[];
  redes: string[];
  mapas: string[];
  enlaceResenas: string | null;
  logoUrl: string | null;
  imagenPrincipal: string | null;
  icono: string | null;
  temaColor: string | null;
  hojasEstilo: string[];
  cssEnLinea: string;
  tipografias: string[];
  plataforma: string | null;
  formularios: number;
  senales: LecturaPaginaAmplia['senales'];
  datosNegocio: DatosNegocioPagina | null;
  textoPrincipal: string | null;
}

const GENERICAS = /^(sans-serif|serif|monospace|cursive|fantasy|system-ui|inherit|initial|unset|var\(|-apple-system|blinkmacsystemfont|segoe ui|roboto|helvetica|helvetica neue|arial|times|times new roman|georgia|verdana|tahoma|ui-sans-serif|ui-serif|apple color emoji|segoe ui emoji|font ?awesome|dashicons|eicons|icomoon|material icons|glyphicons|wix(madefor)?)/i;

/**
 * Nombre legible de una tipografía: quita los sufijos de las plataformas ("futura-lt-w01" → "Futura",
 * "dinneuzeitgroteskltw01-_812426" → "Dinneuzeitgrotesk", "din-next-w01" → "Din Next").
 */
export function nombreTipografia(crudo: string): string {
  let n = crudo.trim().replace(/[_-]+\d{3,}$/, '').replace(/(lt)?w0\d$/i, '').replace(/[-_](lt|w0\d|w1\d)\b/gi, '').replace(/[-_]+$/, '');
  if (/^[a-z0-9 _-]+$/.test(n)) n = n.replace(/[-_]+/g, ' ').replace(/\b([a-z])/g, (x) => x.toUpperCase());
  return n.trim();
}

export function tipografiasDe(html: string, css: string): string[] {
  const res = new Map<string, number>();
  for (const m of html.matchAll(/fonts\.googleapis\.com\/css2?\?([^"'\s>]+)/gi)) {
    const q = m[1].replace(/&amp;/g, '&');
    for (const f of q.matchAll(/family=([^&:|]+)/g)) {
      for (const nombre of decodeURIComponent(f[1].replace(/\+/g, ' ')).split('|')) {
        const n = nombre.split(':')[0].trim();
        if (n) res.set(n, (res.get(n) ?? 0) + 10);
      }
    }
  }
  for (const m of css.matchAll(/font-family\s*:\s*([^;}{]+)/gi)) {
    const primera = m[1]
      .split(',')[0]
      .replace(/!important/gi, '')
      .replace(/["']/g, '')
      .replace(/[\s_-]*(extra|semi|ultra)?[\s_-]*(bold|light|medium|regular|black|thin|italic|book|heavy)\b.*$/i, '')
      .trim();
    const limpia = nombreTipografia(primera);
    if (limpia && !GENERICAS.test(limpia) && limpia.length < 40) res.set(limpia, (res.get(limpia) ?? 0) + 1);
  }
  return [...res.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n).slice(0, 5);
}

export function analizarHtml(html: string, base: string): AnalisisHtml {
  const metas = etiquetas(html, 'meta');
  const meta = (k: string) => {
    const m = metas.find((a) => (a.name ?? a.property ?? a.itemprop ?? '').toLowerCase() === k && a.content != null);
    return m ? limpiar(m.content) || null : null;
  };
  const tituloCrudo = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  const titulo = limpiar(tituloCrudo, 200) || meta('og:title');
  const descripcion = meta('description') ?? meta('og:description') ?? meta('twitter:description');
  const vp = metas.find((a) => (a.name ?? '').toLowerCase() === 'viewport');
  const vistaMovil = !!vp && /width\s*=\s*device-width|initial-scale/i.test(vp.content ?? '');
  const h1 = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => limpiar(htmlATexto(m[1]), 160)).filter(Boolean).slice(0, 4);

  // Enlaces
  const anclas = etiquetas(html, 'a');
  const hrefs = anclas.map((a) => a.href).filter(Boolean) as string[];
  const ld = nodosLd(html);
  const sameAs: string[] = [];
  for (const n of ld) {
    const s = n.sameAs;
    if (typeof s === 'string') sameAs.push(s);
    else if (Array.isArray(s)) for (const x of s) if (typeof x === 'string') sameAs.push(x);
  }
  const redes = new Map<string, string>();
  const mapas = new Set<string>();
  const wa = new Set<string>();
  const tel = new Set<string>();
  const correos = new Set<string>();
  let enlaceResenas: string | null = null;
  for (const crudo of [...hrefs, ...sameAs]) {
    const h = crudo.trim();
    if (/^tel:/i.test(h)) {
      const t = telefonoMx(decodeURIComponent(h.slice(4)));
      if (t) tel.add(t);
      continue;
    }
    if (/^mailto:/i.test(h)) {
      const c = decodeURIComponent(h.slice(7).split('?')[0]).trim().toLowerCase();
      if (/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(c)) correos.add(c);
      continue;
    }
    if (/^whatsapp:/i.test(h)) {
      const w = normalizarWhatsapp(h);
      if (w) wa.add(w);
      continue;
    }
    const abs = absoluta(h, base);
    if (!abs) continue;
    const w = normalizarWhatsapp(abs);
    if (w) {
      wa.add(w);
      continue;
    }
    if (esEnlaceResenas(abs)) {
      enlaceResenas ??= abs;
      continue;
    }
    if (esMapa(abs)) {
      mapas.add(abs);
      continue;
    }
    const r = clasificarRed(abs);
    if (r && !redes.has(r.url) && !esCuentaDePlataforma(r.url)) redes.set(r.url, r.red);
  }
  for (const f of etiquetas(html, 'iframe')) {
    const src = absoluta(f.src, base);
    if (src && esMapa(src)) mapas.add(src);
  }

  // Texto visible
  const cuerpo = /<body\b[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html;
  const visible = htmlATexto(cuerpo);
  for (const t of telefonosEnTexto(visible)) tel.add(t);
  for (const c of correosEnTexto(visible)) correos.add(c);

  // Imágenes y logo
  const links = etiquetas(html, 'link');
  const rel = (r: string) => links.find((l) => (l.rel ?? '').toLowerCase().split(/\s+/).includes(r) && l.href);
  let logoUrl: string | null = null;
  for (const n of ld) {
    if (n.logo && TIPOS_NEGOCIO.test(String(n['@type']))) {
      logoUrl = absoluta(texto1(n.logo), base);
      if (logoUrl) break;
    }
  }
  if (!logoUrl) {
    const imgs = etiquetas(html, 'img');
    const logo = imgs.find((i) => /logo/i.test(`${i.class ?? ''} ${i.id ?? ''} ${i.alt ?? ''} ${i.src ?? ''} ${i['data-src'] ?? ''}`) && (i.src || i['data-src']));
    if (logo) logoUrl = absoluta(logo['data-src'] || logo.src, base);
  }
  const iconoCrudo = absoluta(rel('apple-touch-icon')?.href ?? rel('icon')?.href ?? rel('shortcut')?.href, base);
  // Los iconos genéricos de la plataforma (el de Wix, un .ico) no son el logo del negocio.
  const icono = iconoCrudo && !ICONO_GENERICO.test(iconoCrudo) ? iconoCrudo : null;
  if (!logoUrl && rel('apple-touch-icon') && icono) logoUrl = icono;
  if (logoUrl && ICONO_GENERICO.test(logoUrl)) logoUrl = null;
  const imagenPrincipal = absoluta(meta('og:image') ?? meta('twitter:image'), base);

  // Estilos
  // Las hojas propias del sitio primero (style.css, main.css, la del tema…); las librerías comunes no traen
  // los colores del negocio (animaciones, carruseles, iconos, rejillas).
  const LIBRERIAS = /fonts\.googleapis|font-?awesome|fontawesome|bootstrap(\.min)?\.css|cdnjs|jsdelivr|unpkg|dashicons|wp-includes|elementor\/assets\/lib|jquery|animate(\.min)?\.css|owl\.(carousel|theme)|slick(-theme)?(\.min)?\.css|swiper|chosen|select2|ionicons|simple-line-icons|line-awesome|themify-icons|flaticon|icofont|bootstrap-icons|meanmenu|magnific|fancybox|lightbox|flexslider|aos(\.min)?\.css|normalize|reset(\.min)?\.css|nice-select|slicknav|datepicker|intl-tel-input|toastr|sweetalert|photoswipe|lightgallery|glightbox|splide|tiny-slider|hamburgers|hover(\.min)?\.css|perfect-scrollbar|mmenu|woocommerce-(layout|smallscreen)|block-library/i;
  const PROPIAS = /\/(style|styles|main|custom|theme|site|app|global|estilos?|principal|responsive)[\w.-]*\.css|\/wp-content\/themes\/|\/assets\/css\/(?!.*(?:min\.css))/i;
  const hojasEstilo = links
    .filter((l) => (l.rel ?? '').toLowerCase().includes('stylesheet') && l.href)
    .map((l) => absoluta(l.href, base))
    .filter((u): u is string => !!u && !LIBRERIAS.test(u))
    .map((u, i) => ({ u, orden: (PROPIAS.test(u) ? 0 : 100) + i }))
    .sort((a, b) => a.orden - b.orden)
    .map((x) => x.u);
  const cssEnLinea = [
    ...[...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]),
    ...[...html.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)].map((m) => `x{${m[1]}}`),
  ].join('\n');
  const temaColor = (() => {
    const t = meta('theme-color');
    const c = t ? hexARgb(t) : null;
    return c ? rgbAHex(c) : null;
  })();

  // Plataforma
  const generador = meta('generator');
  let plataforma: string | null = null;
  if (generador) plataforma = PLATAFORMAS.find(([re]) => re.test(generador))?.[1] ?? generador.split(/\s+\d/)[0].slice(0, 40);
  plataforma ??= PLATAFORMAS.find(([re]) => re.test(html))?.[1] ?? null;

  // Señales
  const formularios = (html.match(/<form\b/gi) ?? []).length;
  const botones = [...html.matchAll(/<(button|a)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => htmlATexto(m[2])).join(' \n ');
  const todo = `${visible}\n${botones}`;
  const corto = visible.length < 700;
  const sinComentarios = html.replace(/<!--[\s\S]*?-->/g, '');
  const senales: AnalisisHtml['senales'] = {
    cotiza: /cotiza|cotizaci[oó]n|presupuesto|solicita (?:tu |un )?precio|pide (?:tu |un )?precio|calcula (?:tu|el) precio/i.test(todo),
    precios: /\$\s?\d{1,3}(?:[,.]\d{3})*(?:\.\d{2})?(?!\d)|\b\d+(?:[.,]\d+)?\s?(?:mxn|pesos)\b/i.test(visible),
    tienda: /agregar al carrito|añadir al carrito|add to cart|comprar ahora|data-add-to-cart|woocommerce|cdn\.shopify\.com|tiendanube/i.test(html),
    agenda: /calendly\.com|agendapro|reservo\.cl|simplybook|setmore|booksy|fresha\.com|agenda tu cita|reserva tu cita|agenda una cita|haz tu reservaci[oó]n/i.test(html),
    enConstruccion:
      /this domain is for sale|este dominio est[aá] en venta|domain parking|parked free|welcome to nginx|apache2? (ubuntu|debian)? ?default page|index of \/|it works!/i.test(`${titulo ?? ''}\n${visible.slice(0, 2000)}`) ||
      (corto && /en construcci[oó]n|coming soon|pr[oó]ximamente|under construction|sitio en mantenimiento|estamos trabajando en/i.test(`${titulo ?? ''}\n${visible}`)),
    avisoPrivacidad: /aviso de privacidad/i.test(todo),
    // Sin contar el código comentado (que no corre).
    pixelMeta: /fbq\(\s*['"]init['"]|connect\.facebook\.net\/[\w_]+\/fbevents\.js|facebook\.com\/tr\?id=\d/i.test(sinComentarios),
    etiquetaGoogleAds: /['"]AW-\d{6,}['"]|googleadservices\.com\/pagead\/conversion/i.test(sinComentarios),
  };

  // Datos de negocio
  const negocioLd = ld.find((n) => TIPOS_NEGOCIO.test(String(n['@type'])) && (n.telephone || n.address || n.openingHours || n.openingHoursSpecification)) ?? ld.find((n) => TIPOS_NEGOCIO.test(String(n['@type'])));
  let datosNegocio: DatosNegocioPagina | null = null;
  if (negocioLd) {
    const telLd = typeof negocioLd.telephone === 'string' ? telefonoMx(negocioLd.telephone) : null;
    if (telLd) tel.add(telLd);
    datosNegocio = {
      tipo: String(Array.isArray(negocioLd['@type']) ? negocioLd['@type'][0] : negocioLd['@type']),
      nombre: texto1(negocioLd.name),
      telefono: telLd ? formatoTelefono(telLd) : typeof negocioLd.telephone === 'string' ? limpiar(negocioLd.telephone) : null,
      direccion: direccionLd(negocioLd.address),
      horario: horarioLd(negocioLd),
    };
  }

  const principal = /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(cuerpo)?.[1];
  const legible = (principal ? htmlATexto(principal) : visible)
    .split('\n')
    .filter((l) => !/cookie|javascript|ir directamente al contenido|skip to content/i.test(l))
    .join('\n');
  const textoPrincipal = limpiar(legible || visible, 1500) || null;
  const nombreSitio = meta('og:site_name') ?? datosNegocio?.nombre ?? null;
  const enlacesWhatsapp = [...wa];

  return {
    titulo: titulo || null,
    descripcion,
    nombreSitio,
    vistaMovil,
    h1,
    telefonos: [...tel].map(formatoTelefono),
    whatsapp: enlacesWhatsapp.find((w) => /^https:\/\/wa\.me\/\d+$/.test(w)) ?? enlacesWhatsapp[0] ?? null,
    enlacesWhatsapp,
    correos: [...correos].slice(0, 5),
    redes: [...redes.keys()],
    mapas: [...mapas].slice(0, 5),
    enlaceResenas,
    logoUrl,
    imagenPrincipal,
    icono,
    temaColor,
    hojasEstilo: hojasEstilo.slice(0, 4),
    cssEnLinea,
    tipografias: tipografiasDe(html, cssEnLinea),
    plataforma,
    formularios,
    senales,
    datosNegocio,
    textoPrincipal,
  };
}

const ICONO_GENERICO = /parastorage\.com\/client\/pfavico|wix\.com\/favicon|wixstatic\.com\/.*favicon|cdn\.shopify\.com\/.*default|\/wp-includes\/|\.ico(\?|$)/i;

/** Colores de marca de la página: theme-color primero, luego los más usados del CSS. */
export function coloresDePagina(temaColor: string | null, css: string): string[] {
  const lista = agrupar(coloresDeCss(css, 30));
  const marca = lista.filter((c) => esColorDeMarca(c.hex)).map((c) => c.hex);
  const res = [...(temaColor && esColorDeMarca(temaColor) ? [temaColor] : []), ...marca];
  return [...new Set(res)].slice(0, 5);
}

function extension(mime: string | null | undefined, url: string): string {
  const m = (mime ?? '').toLowerCase();
  if (m.includes('svg')) return 'svg';
  if (m.includes('png')) return 'png';
  if (m.includes('webp')) return 'webp';
  if (m.includes('gif')) return 'gif';
  if (m.includes('icon') || /\.ico(\?|$)/i.test(url)) return 'ico';
  return 'jpg';
}

/* ───────────── Lector ───────────── */

function vacia(url: string, motivo: string, estado: number | null = null): LecturaPaginaAmplia {
  return {
    url,
    abre: false,
    https: /^https:/i.test(url),
    titulo: null,
    descripcion: null,
    vistaMovil: false,
    pesoKb: null,
    velocidadMovil: null,
    segundosCarga: null,
    telefonos: [],
    whatsapp: null,
    correos: [],
    redes: [],
    colores: [],
    logoId: null,
    textoPrincipal: null,
    leidoEn: new Date().toISOString(),
    urlFinal: null,
    estadoHttp: estado,
    motivo,
    respuestaMs: null,
    nombreSitio: null,
    h1: [],
    logoUrl: null,
    imagenPrincipal: null,
    icono: null,
    temaColor: null,
    tipografias: [],
    plataforma: null,
    subdominioGratis: false,
    mapas: [],
    enlaceResenas: null,
    enlacesWhatsapp: [],
    formularios: 0,
    senales: { cotiza: false, precios: false, tienda: false, agenda: false, enConstruccion: false, avisoPrivacidad: false, pixelMeta: false, etiquetaGoogleAds: false },
    datosNegocio: null,
    capturaId: null,
    medicion: null,
    motivoVelocidad: null,
  };
}

const MOTIVO_FALLO: Record<string, string> = {
  direccion_invalida: 'La dirección no es válida.',
  direccion_privada: 'La dirección no es pública.',
  sin_respuesta: 'La página no respondió.',
  tiempo: 'La página tardó demasiado en responder.',
  demasiadas_redirecciones: 'La página da demasiadas vueltas al abrirla.',
};

/** Lee una página pública. Nunca lanza. */
export async function leerPagina(url: string, o: OpcionesLeerPagina = {}): Promise<LecturaPaginaAmplia> {
  const inicio = Date.now();
  const tope = o.tiempoMs ?? 75_000;
  const direccion = normalizarDireccion(url);
  if (!direccion) return vacia(url, MOTIVO_FALLO.direccion_invalida);

  // La velocidad corre en paralelo desde el principio (es lo que más tarda).
  const velocidad: Promise<Awaited<ReturnType<typeof medir>> | null> =
    o.velocidad === false ? Promise.resolve(null) : conTope(medir(direccion, { tiempoMs: Math.max(5_000, tope - 3_000) }), tope - 1_000, null);

  let r = await traer(direccion, { tiempoMs: Math.min(15_000, tope), maxBytes: 2_500_000, permitirInternas: o.permitirInternas });
  // Si dio https y no abrió, probamos http (algunas páginas viejas no tienen candado).
  if (!r.ok && /^https:/i.test(direccion) && r.motivo === 'sin_respuesta') {
    const alterna = direccion.replace(/^https:/i, 'http:');
    const r2 = await traer(alterna, { tiempoMs: 10_000, maxBytes: 2_500_000, permitirInternas: o.permitirInternas });
    if (r2.ok) r = r2;
  }
  if (!r.ok) {
    const v = await velocidad.catch(() => null);
    const l = vacia(direccion, MOTIVO_FALLO[r.motivo] ?? 'La página no abrió.');
    l.respuestaMs = r.ms;
    if (v && !v.ok) l.motivoVelocidad = v.detalle;
    return l;
  }
  if (r.estado >= 400) {
    void velocidad.catch(() => null);
    const l = vacia(direccion, r.estado === 404 ? 'La página dice que no existe (404).' : r.estado === 403 ? 'La página no deja leerse desde fuera.' : `La página respondió con un problema (${r.estado}).`, r.estado);
    l.urlFinal = r.url;
    l.respuestaMs = r.ms;
    return l;
  }
  const html = decodificar(r);
  const a = analizarHtml(html, r.url);

  // Hojas de estilo propias (pocas, chicas y en paralelo) para los colores.
  const hojas = await Promise.all(
    a.hojasEstilo.map(async (h) => {
      const x = await traer(h, { tiempoMs: 6_000, maxBytes: 400_000, permitirInternas: o.permitirInternas });
      return x.ok && x.estado < 400 ? decodificar(x) : '';
    }),
  );
  const css = `${a.cssEnLinea}\n${hojas.join('\n')}`;
  const colores = coloresDePagina(a.temaColor, css);
  const tipografias = tipografiasDe(html, css);

  const lectura: LecturaPaginaAmplia = {
    ...vacia(direccion, ''),
    url: direccion,
    abre: true,
    https: /^https:/i.test(r.url),
    titulo: a.titulo,
    descripcion: a.descripcion,
    vistaMovil: a.vistaMovil,
    pesoKb: Math.round(r.pesoBytes / 1024),
    telefonos: a.telefonos,
    whatsapp: a.whatsapp,
    correos: a.correos,
    redes: a.redes,
    colores,
    textoPrincipal: a.textoPrincipal,
    urlFinal: r.url,
    estadoHttp: r.estado,
    motivo: null,
    respuestaMs: r.ms,
    nombreSitio: a.nombreSitio,
    h1: a.h1,
    logoUrl: a.logoUrl,
    imagenPrincipal: a.imagenPrincipal,
    icono: a.icono,
    temaColor: a.temaColor,
    tipografias,
    plataforma: a.plataforma,
    subdominioGratis: esSubdominioGratis(new URL(r.url).hostname),
    mapas: a.mapas,
    enlaceResenas: a.enlaceResenas,
    enlacesWhatsapp: a.enlacesWhatsapp,
    formularios: a.formularios,
    senales: a.senales,
    datosNegocio: a.datosNegocio,
  };

  // Logo (si hay dónde guardarlo). Lo que llegue tarde ya no cambia la lectura entregada.
  const tareas: Promise<unknown>[] = [];
  let entregada = false;
  if (o.archivos && a.logoUrl) {
    tareas.push(
      o.archivos
        .traer(a.logoUrl, `logo-sitio.${extension(null, a.logoUrl)}`)
        .then((ref) => {
          if (!entregada && ref && /^image\//.test(ref.mime)) lectura.logoId = ref.id;
        })
        .catch(() => undefined),
    );
  }

  // Velocidad.
  const restante = Math.max(1_000, tope - (Date.now() - inicio));
  const v = await conTope(velocidad, restante, null);
  if (v?.ok) {
    const m: MedicionVelocidad = v.medicion;
    lectura.velocidadMovil = m.puntaje;
    lectura.segundosCarga = m.segundosCarga;
    lectura.medicion = { fuenteUrl: m.fuenteUrl, medidoEn: m.medidoEn, pesoTotalKb: m.pesoTotalKb, primerContenido: m.primerContenido };
    if (m.captura && o.archivos) {
      tareas.push(
        o.archivos
          .guardar({ nombre: 'tu-pagina-en-celular.jpg', mime: 'image/jpeg', bytes: m.captura, origen: 'leido', fuenteUrl: lectura.urlFinal ?? direccion })
          .then((ref) => {
            if (!entregada) lectura.capturaId = ref.id;
          })
          .catch(() => undefined),
      );
    }
  } else {
    lectura.motivoVelocidad = v ? v.detalle : o.velocidad === false ? 'No se pidió medir la velocidad.' : 'La medición de velocidad no terminó a tiempo.';
  }
  // Con tope: si guardar el logo o la captura se atora, la lectura sale sin ellos (nunca se queda esperando).
  const guardados = await conTope(Promise.all(tareas).then(() => true), Math.max(5_000, Math.min(20_000, tope - (Date.now() - inicio))), false);
  if (!guardados) rastro('página', direccion, 'el logo o la captura no se guardaron a tiempo', `${Date.now() - inicio} ms`);
  entregada = true;
  lectura.leidoEn = new Date().toISOString();
  return lectura;
}
