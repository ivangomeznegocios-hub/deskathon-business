/**
 * Renderizador puro de sitios públicos (Landing y página 404).
 *
 * Firma exigida por el encargo:
 *   dibujarLanding(contenido, kit, negocio, { borrador })
 *
 * Reglas de diseño y seguridad:
 *  - Un solo HTML ligero (< 150 KB sin fotos), mobile-first, cero recursos de terceros.
 *  - Todo texto y atributo pasa por escaparHtml / escaparAtributo; JSON-LD por escaparJsonLd.
 *  - URLs estrictamente validadas (https:, tel:, mailto:, wa.me, rutas propias /f/ y /recursos/).
 *  - Contraste calculado automáticamente a partir de kit.colores (WCAG AA).
 *  - Botones táctiles ≥ 44px; foco visible; semántica HTML5; lang="es-MX".
 *  - En modo borrador: cinta clara "Vista previa: aún no publicada".
 */
import type { FilaNegocio, KitMarca } from '../../tipos';
import type { ContenidoLanding, IconoBloque, VarianteLanding } from './esquema';
import {
  asegurarContraste,
  escaparAtributo,
  escaparHtml,
  escaparJsonLd,
  formatearTelefonoVisible,
  hexARgba,
  luminancia,
  mezclarHex,
  parBotonContraste,
  resolverFuentesMarca,
  sanitizarSvgLogo,
  slugSeguro,
  urlWhatsapp,
  validarColorHex,
  validarUrl,
} from './seguridad';

export interface OpcionesDibujoLanding {
  borrador?: boolean;
  /** Si es el HTML descargable autocontenido, evita mostrar cinta de borrador. */
  autocontenido?: boolean;
  /** URL pública absoluta de la página (para og:url y schema.org). */
  urlCanonico?: string | null;
}

/* ═══════════════════════════ Íconos SVG inline livianos ═══════════════════════════ */

function iconoSvg(icono: IconoBloque | 'whatsapp' | 'mapa' | 'reloj' | 'telefono' | 'correo' | 'menu' | 'cerrar' | 'copiar' | 'flecha' | 'check' | 'estrella_llena' | 'red'): string {
  const base = 'width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  switch (icono) {
    case 'estrella':
      return `<svg ${base}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
    case 'estrella_llena':
      return `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
    case 'corazon':
      return `<svg ${base}><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`;
    case 'reloj':
      return `<svg ${base}><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`;
    case 'escudo':
      return `<svg ${base}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`;
    case 'paleta':
      return `<svg ${base}><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8Z"/></svg>`;
    case 'caja':
      return `<svg ${base}><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>`;
    case 'herramienta':
      return `<svg ${base}><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`;
    case 'ubicacion':
    case 'mapa':
      return `<svg ${base}><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`;
    case 'mensaje':
      return `<svg ${base}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
    case 'chispa':
      return `<svg ${base}><path d="m12 3-1.91 5.81a2 2 0 0 1-1.28 1.28L3 12l5.81 1.91a2 2 0 0 1 1.28 1.28L12 21l1.91-5.81a2 2 0 0 1 1.28-1.28L21 12l-5.81-1.91a2 2 0 0 1-1.28-1.28L12 3Z"/></svg>`;
    case 'whatsapp':
      return `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .14 5.35.14 11.92c0 2.1.55 4.15 1.6 5.96L0 24l6.29-1.65a11.88 11.88 0 0 0 5.77 1.47h.01c6.57 0 11.92-5.35 11.92-11.92 0-3.18-1.24-6.17-3.47-8.42ZM12.06 21.8h-.01a9.87 9.87 0 0 1-5.04-1.38l-.36-.21-3.73.98 1-3.64-.24-.37a9.86 9.86 0 0 1-1.52-5.26c0-5.46 4.44-9.9 9.91-9.9 2.65 0 5.13 1.03 7 2.9a9.84 9.84 0 0 1 2.9 7c0 5.46-4.44 9.88-9.91 9.88Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z"/></svg>`;
    case 'telefono':
      return `<svg ${base}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`;
    case 'correo':
      return `<svg ${base}><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>`;
    case 'menu':
      return `<svg ${base}><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="18" y2="18"/></svg>`;
    case 'cerrar':
      return `<svg ${base}><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
    case 'copiar':
      return `<svg ${base}><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`;
    case 'flecha':
      return `<svg ${base}><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`;
    case 'check':
      return `<svg ${base}><polyline points="20 6 9 17 4 12"/></svg>`;
    case 'red':
      return `<svg ${base}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`;
  }
}

/* ═══════════════════════════ Estilos por variante ═══════════════════════════ */

function tokensVariante(variante: VarianteLanding): {
  radioTarjeta: string;
  radioBoton: string;
  radioChip: string;
  heroGradienteAngulo: string;
} {
  switch (variante) {
    case 'local_alimentos':
      return { radioTarjeta: '22px', radioBoton: '999px', radioChip: '999px', heroGradienteAngulo: '135deg' };
    case 'servicios_b2b':
      return { radioTarjeta: '12px', radioBoton: '10px', radioChip: '8px', heroGradienteAngulo: '160deg' };
    case 'manufactura':
      return { radioTarjeta: '10px', radioBoton: '8px', radioChip: '8px', heroGradienteAngulo: '150deg' };
    case 'tienda_online':
      return { radioTarjeta: '16px', radioBoton: '12px', radioChip: '10px', heroGradienteAngulo: '140deg' };
    case 'a_pedido':
      return { radioTarjeta: '18px', radioBoton: '14px', radioChip: '12px', heroGradienteAngulo: '130deg' };
    default:
      return { radioTarjeta: '18px', radioBoton: '12px', radioChip: '12px', heroGradienteAngulo: '145deg' };
  }
}

function tipoSchemaOrg(variante: VarianteLanding, giro: string | null): string {
  const g = (giro ?? '').toLowerCase();
  if (/pastel|reposter|panader/.test(g)) return 'Bakery';
  if (/restauran|taquer|comida/.test(g)) return 'Restaurant';
  if (/cafeter/.test(g)) return 'CafeOrCoffeeShop';
  if (/est[eé]tic|barber|sal[oó]n/.test(g)) return 'BeautySalon';
  if (variante === 'tienda_online') return 'Store';
  if (variante === 'servicios_b2b') return 'ProfessionalService';
  return 'LocalBusiness';
}

function construirSchemaOrg(
  contenido: ContenidoLanding,
  negocio: FilaNegocio,
  kit: KitMarca,
  urlCanonico: string | null,
): Record<string, unknown>[] {
  const esquemas: Record<string, unknown>[] = [];
  const nombre = negocio.nombre ?? kit.nombre ?? 'Negocio';
  const tieneUbicacion = Boolean(contenido.contacto.direccion || negocio.ciudad);

  if (tieneUbicacion || contenido.contacto.telefono || contenido.contacto.redes.length > 0) {
    const entidad: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': tipoSchemaOrg(contenido.variante, negocio.giro),
      name: nombre,
      description: contenido.seo.descripcion,
    };
    if (urlCanonico) entidad.url = urlCanonico;
    if (contenido.contacto.telefono) entidad.telephone = contenido.contacto.telefono;
    if (contenido.contacto.correo) entidad.email = contenido.contacto.correo;
    if (contenido.contacto.direccion) {
      entidad.address = {
        '@type': 'PostalAddress',
        streetAddress: contenido.contacto.direccion,
        ...(negocio.ciudad ? { addressLocality: negocio.ciudad } : {}),
        addressCountry: 'MX',
      };
    } else if (negocio.ciudad) {
      entidad.areaServed = negocio.ciudad;
    }
    if (contenido.contacto.redes.length > 0) {
      entidad.sameAs = contenido.contacto.redes.map((r) => r.url);
    }
    if (contenido.resenas.calificacion && contenido.resenas.total) {
      entidad.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: contenido.resenas.calificacion,
        reviewCount: contenido.resenas.total,
      };
    }
    esquemas.push(entidad);
  }

  if (
    contenido.preguntasFrecuentes.mostrar &&
    !contenido.seccionesOcultas.includes('preguntas') &&
    contenido.preguntasFrecuentes.items.length > 0
  ) {
    esquemas.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: contenido.preguntasFrecuentes.items.map((f) => ({
        '@type': 'Question',
        name: f.pregunta,
        acceptedAnswer: {
          '@type': 'Answer',
          text: f.respuesta,
        },
      })),
    });
  }

  return esquemas;
}

/* ═══════════════════════════ Dibujador principal ═══════════════════════════ */

/**
 * Función pura que genera el HTML completo de la landing a partir de datos verificados.
 * Usada tanto por `server/rutas/publico.ts` como para el archivo descargable del dueño.
 */
export function dibujarLanding(
  contenido: ContenidoLanding,
  kit: KitMarca,
  negocio: FilaNegocio,
  opciones: OpcionesDibujoLanding = {},
): string {
  const borrador = Boolean(opciones.borrador) && !opciones.autocontenido;
  const ocultas = new Set(contenido.seccionesOcultas ?? []);
  const nombreNegocio = (negocio.nombre || kit.nombre || 'Tu negocio').trim();
  const iniciales = nombreNegocio
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'N';

  // Paleta segura + contraste garantizado WCAG AA
  const primarioMarca = validarColorHex(kit.colores.primario, '#1F3A5F');
  const botonPrimario = parBotonContraste(primarioMarca);
  const primario = botonPrimario.fondo;
  const secundario = validarColorHex(kit.colores.secundario, '#2E4F7A');
  const acento = validarColorHex(kit.colores.acento, '#D97706');
  const fondoBase = validarColorHex(kit.colores.fondo, '#FFFDF9');
  // Si el fondo del kit fuera demasiado oscuro, usamos su versión clara para mantener legibilidad limpia en tarjetas
  const fondo = luminancia(fondoBase) < 0.25 ? '#FAF8F5' : fondoBase;
  const texto = asegurarContraste(validarColorHex(kit.colores.texto, '#231F20'), fondo, 5.5);
  const textoSuave = asegurarContraste(mezclarHex(texto, fondo, 0.72), fondo, 4.5);
  const superficie = '#FFFFFF';
  const superficieTinte = mezclarHex(primarioMarca, fondo, 0.07);
  const borde = mezclarHex(texto, fondo, 0.12);
  const bordeFuerte = mezclarHex(primarioMarca, fondo, 0.28);

  const textoSobrePrimario = botonPrimario.texto;
  const acentoTexto = asegurarContraste(acento, superficie, 4.5);
  const primarioTexto = asegurarContraste(primarioMarca, superficie, 4.5);

  const fuentes = resolverFuentesMarca(kit.tipografias.titulos, kit.tipografias.cuerpo);
  const forma = tokensVariante(contenido.variante);

  // Logo seguro
  const logoSvgLimpio = sanitizarSvgLogo(kit.logo.svg);
  const logoImgUrl = kit.logo.colorId ? validarUrl(`/f/${encodeURIComponent(kit.logo.colorId)}/logo`, { permitirRelativaPropia: true }) : null;

  const marcaHtml = logoImgUrl
    ? `<img src="${escaparAtributo(logoImgUrl)}" alt="${escaparAtributo(nombreNegocio)}" class="marca-img" height="36">`
    : logoSvgLimpio
      ? `<span class="marca-svg" aria-hidden="true">${logoSvgLimpio}</span><span class="marca-nombre">${escaparHtml(nombreNegocio)}</span>`
      : `<span class="marca-monograma" aria-hidden="true">${escaparHtml(iniciales)}</span><span class="marca-nombre">${escaparHtml(nombreNegocio)}</span>`;

  // Datos de contacto validados
  const whatsappNumero = contenido.contacto.whatsapp;
  const urlWaGeneral = whatsappNumero
    ? validarUrl(urlWhatsapp(whatsappNumero, contenido.contacto.mensajeWhatsappGeneral))
    : null;
  const urlMapa = contenido.contacto.mostrarMapa ? validarUrl(contenido.contacto.urlMapa) : null;
  const telefonoHref = contenido.contacto.telefono
    ? validarUrl(`tel:${contenido.contacto.telefono.replace(/[^0-9+]/g, '')}`)
    : null;
  const correoHref = contenido.contacto.correo ? validarUrl(`mailto:${contenido.contacto.correo}`) : null;

  // Secciones visibles
  const mostrarOferta = contenido.oferta.items.length > 0;
  const mostrarFotos = !ocultas.has('galeria') && contenido.fotos.length > 0;
  const mostrarCotizador = contenido.cotizador.activo && !ocultas.has('cotizador') && contenido.cotizador.campos.length > 0;
  const mostrarResenas = !ocultas.has('resenas') && contenido.resenas.items.length > 0;
  const mostrarFaq =
    contenido.preguntasFrecuentes.mostrar &&
    !ocultas.has('preguntas') &&
    contenido.preguntasFrecuentes.items.length > 0;
  const mostrarMapa = contenido.contacto.mostrarMapa && !ocultas.has('mapa') && Boolean(contenido.contacto.direccion);
  const mostrarRedes = !ocultas.has('redes') && contenido.contacto.redes.length > 0;

  // Navegación
  const navItems: { href: string; texto: string }[] = [
    { href: '#que-hacemos', texto: 'Qué hacemos' },
    ...(mostrarOferta ? [{ href: '#servicios', texto: contenido.variante === 'tienda_online' ? 'Catálogo' : 'Servicios' }] : []),
    ...(mostrarCotizador ? [{ href: '#cotizador', texto: 'Cotizar' }] : []),
    ...(mostrarResenas ? [{ href: '#resenas', texto: 'Reseñas' }] : []),
    ...(mostrarFaq ? [{ href: '#preguntas', texto: 'Preguntas' }] : []),
    { href: '#contacto', texto: 'Contacto' },
  ];

  // Datos confirmados para la franja de confianza (solo lo real, jamás inventado)
  const insigniasConfianza: string[] = [];
  if (contenido.resenas.calificacion && contenido.resenas.total) {
    insigniasConfianza.push(`${contenido.resenas.calificacion.toFixed(1)} ★ (${contenido.resenas.total} reseñas en Google)`);
  }
  if (negocio.ciudad) {
    insigniasConfianza.push(negocio.ciudad);
  }
  if (urlWaGeneral) {
    insigniasConfianza.push('Atención directa por WhatsApp');
  }
  if (contenido.contacto.horario.length > 0) {
    insigniasConfianza.push('Horario confirmado');
  }

  // Foto principal del hero si existe alguna foto real
  const fotoHero = mostrarFotos
    ? contenido.fotos.find((f) => validarUrl(f.url, { permitirRelativaPropia: true }))
    : null;
  const fotoHeroUrl = fotoHero ? validarUrl(fotoHero.url, { permitirRelativaPropia: true }) : null;

  // Datos para el script del cotizador (pasados de forma segura en un bloque JSON escapado)
  const datosCotizadorCliente = {
    whatsapp: whatsappNumero,
    negocio: nombreNegocio,
    prefijo: contenido.cotizador.prefijoMensaje,
    mostrarEstimado: Boolean(contenido.cotizador.mostrarEstimado),
    campos: contenido.cotizador.campos.map((c) => ({
      id: c.id,
      etiqueta: c.etiqueta,
      tipoCampo: c.tipoCampo,
      requerido: c.requerido,
      opciones: c.opciones.map((o) => ({
        etiqueta: o.etiqueta,
        valor: o.valor,
        precio: contenido.cotizador.mostrarEstimado ? o.precioConfirmadoNumero : null,
      })),
    })),
  };

  // JSON-LD schema.org
  const urlCanonicoSeguro = validarUrl(opciones.urlCanonico);
  const schemas = construirSchemaOrg(contenido, negocio, kit, urlCanonicoSeguro);
  const scriptsSchema = schemas
    .map((s) => `<script type="application/ld+json">${escaparJsonLd(s)}</script>`)
    .join('\n  ');

  // CTA principal del hero: apunta a #cotizador si existe, o a WhatsApp si no hay cotizador, o a #contacto
  const hrefCtaHero = mostrarCotizador ? '#cotizador' : urlWaGeneral ?? '#contacto';
  const esCtaHeroExterno = !mostrarCotizador && Boolean(urlWaGeneral);
  const hrefCtaSecundario = urlWaGeneral && mostrarCotizador
    ? urlWaGeneral
    : mostrarOferta
      ? '#servicios'
      : '#contacto';
  const textoCtaSecundario =
    contenido.heroe.ctaSecundario ||
    (urlWaGeneral && mostrarCotizador ? 'Escribir por WhatsApp' : mostrarOferta ? 'Ver opciones' : 'Contacto');
  const esSecundarioExterno = hrefCtaSecundario.startsWith('https://');

  const css = `
${fuentes.cssFontFace}
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{
  margin:0;
  font-family:${fuentes.pilaCuerpo};
  background:${fondo};
  color:${texto};
  line-height:1.6;
  font-size:16px;
  overflow-x:hidden;
}
img{max-width:100%;height:auto;display:block}
a{color:${primarioTexto};text-decoration-thickness:1.5px;text-underline-offset:3px}
a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible{
  outline:3px solid ${acento};
  outline-offset:2px;
}
h1,h2,h3,h4{
  font-family:${fuentes.pilaTitulos};
  line-height:1.18;
  letter-spacing:-0.015em;
  margin:0;
  color:${texto};
}
.contenedor{width:100%;max-width:1060px;margin:0 auto;padding:0 18px}
.solo-lector{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);border:0}
.saltar{position:fixed;left:12px;top:8px;transform:translateY(-220%);background:${primario};color:${textoSobrePrimario};padding:10px 16px;border-radius:8px;z-index:100;text-decoration:none;font-weight:700}
.saltar:focus{transform:translateY(0)}

/* Cinta borrador */
.cinta-borrador{
  background:#1F2937;
  color:#FFFBEB;
  font-size:13px;
  font-weight:600;
  text-align:center;
  padding:9px 14px;
  border-bottom:2px solid #F59E0B;
  display:flex;
  align-items:center;
  justify-content:center;
  gap:8px;
  flex-wrap:wrap;
}
.cinta-punto{width:8px;height:8px;border-radius:999px;background:#F59E0B;display:inline-block}

/* Encabezado */
.encabezado{
  position:sticky;
  top:0;
  z-index:40;
  background:${hexARgba(fondo, 0.94)};
  backdrop-filter:blur(10px);
  border-bottom:1px solid ${borde};
}
.encabezado-fila{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:12px;
  min-height:64px;
}
.marca{
  display:inline-flex;
  align-items:center;
  gap:10px;
  text-decoration:none;
  color:${texto};
  font-weight:800;
  min-height:44px;
  max-width:72%;
}
.marca-monograma{
  width:38px;height:38px;border-radius:11px;
  background:${primario};color:${textoSobrePrimario};
  display:inline-flex;align-items:center;justify-content:center;
  font-family:${fuentes.pilaTitulos};font-size:16px;font-weight:800;flex-shrink:0;
}
.marca-svg{width:38px;height:38px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
.marca-svg svg{width:100%;height:100%;object-fit:contain}
.marca-img{height:36px;width:auto;max-width:160px;object-fit:contain;border-radius:6px}
.marca-nombre{
  font-family:${fuentes.pilaTitulos};
  font-size:18px;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
}
.nav-escritorio{display:none;align-items:center;gap:6px}
.nav-enlace{
  text-decoration:none;color:${texto};font-size:14px;font-weight:600;
  padding:10px 12px;border-radius:10px;min-height:44px;display:inline-flex;align-items:center;
  transition:background .15s ease;
}
.nav-enlace:hover{background:${superficieTinte}}
.btn-menu{
  appearance:none;border:1px solid ${borde};background:${superficie};color:${texto};
  width:44px;height:44px;border-radius:11px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;
}
.nav-movil{
  display:none;flex-direction:column;gap:4px;padding:10px 18px 18px;
  border-top:1px solid ${borde};background:${superficie};
}
.nav-movil.abierto{display:flex}
.nav-movil a{
  text-decoration:none;color:${texto};font-weight:600;padding:12px 10px;border-radius:10px;min-height:44px;display:flex;align-items:center;
}
.nav-movil a:hover{background:${superficieTinte}}

/* Botones (siempre >= 44px de alto) */
.btn{
  display:inline-flex;align-items:center;justify-content:center;gap:9px;
  min-height:48px;padding:12px 22px;border-radius:${forma.radioBoton};
  font-family:${fuentes.pilaCuerpo};font-size:15px;font-weight:700;
  text-decoration:none;cursor:pointer;border:2px solid transparent;
  transition:transform .12s ease,opacity .15s ease,background .15s ease,border-color .15s ease;
  text-align:center;line-height:1.2;
}
.btn:active{transform:scale(0.985)}
.btn-primario{background:${primario};color:${textoSobrePrimario};box-shadow:0 8px 20px ${hexARgba(primario, 0.24)}}
.btn-primario:hover{opacity:0.94}
.btn-secundario{background:${superficie};color:${texto};border-color:${bordeFuerte}}
.btn-secundario:hover{background:${superficieTinte}}
.btn-whatsapp{background:#128C4A;color:#FFFFFF;box-shadow:0 8px 20px rgba(18,140,74,0.26)}
.btn-whatsapp:hover{background:#0E733D}
.btn-chico{min-height:44px;padding:9px 15px;font-size:14px}

/* Hero */
.heroe{
  padding:34px 0 42px;
  background:linear-gradient(${forma.heroGradienteAngulo}, ${mezclarHex(primario, fondo, 0.11)} 0%, ${fondo} 55%, ${mezclarHex(acento, fondo, 0.09)} 100%);
  border-bottom:1px solid ${borde};
}
.heroe-malla{display:grid;grid-template-columns:1fr;gap:26px;align-items:center}
.heroe-etiqueta{
  display:inline-flex;align-items:center;gap:7px;
  padding:6px 13px;border-radius:999px;
  background:${superficie};border:1px solid ${bordeFuerte};
  color:${primarioTexto};font-size:13px;font-weight:700;margin-bottom:14px;
}
.heroe h1{font-size:clamp(30px, 7.2vw, 48px);margin-bottom:14px}
.heroe-sub{font-size:clamp(16px, 4vw, 19px);color:${textoSuave};margin:0 0 22px;max-width:58ch}
.heroe-acciones{display:flex;flex-wrap:wrap;gap:12px}
.heroe-acciones .btn{flex:1 1 200px}
.insignias{display:flex;flex-wrap:wrap;gap:8px;margin-top:20px}
.insignia{
  display:inline-flex;align-items:center;gap:6px;
  font-size:13px;font-weight:600;color:${textoSuave};
  background:${hexARgba(superficie, 0.85)};border:1px solid ${borde};
  padding:6px 12px;border-radius:999px;
}
.heroe-visual{
  border-radius:${forma.radioTarjeta};overflow:hidden;
  border:1px solid ${borde};background:${superficie};
  box-shadow:0 18px 40px ${hexARgba(texto, 0.08)};
}
.heroe-foto{width:100%;aspect-ratio:4/3;object-fit:cover}
.heroe-tarjeta-resumen{
  padding:24px;
  background:linear-gradient(155deg, ${primario} 0%, ${secundario} 100%);
  color:${textoSobrePrimario};
  display:flex;flex-direction:column;gap:16px;
}
.heroe-tarjeta-resumen h2{color:${textoSobrePrimario};font-size:21px}
.heroe-tarjeta-resumen p{margin:0;opacity:0.92;font-size:15px}
.heroe-resumen-lista{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.heroe-resumen-lista li{
  display:flex;align-items:flex-start;gap:10px;
  background:${hexARgba(textoSobrePrimario, 0.12)};
  padding:10px 12px;border-radius:12px;font-size:14px;font-weight:600;
}

/* Secciones */
.seccion{padding:46px 0}
.seccion-suave{background:${superficieTinte};border-top:1px solid ${borde};border-bottom:1px solid ${borde}}
.encabezado-sec{margin-bottom:26px;max-width:66ch}
.encabezado-sec h2{font-size:clamp(24px, 5.5vw, 34px);margin-bottom:8px}
.encabezado-sec p{margin:0;color:${textoSuave};font-size:16px}

/* Mallas y tarjetas */
.malla-3{display:grid;grid-template-columns:1fr;gap:16px}
.malla-2{display:grid;grid-template-columns:1fr;gap:16px}
.tarjeta{
  background:${superficie};border:1px solid ${borde};border-radius:${forma.radioTarjeta};
  padding:20px;box-shadow:0 4px 16px ${hexARgba(texto, 0.04)};
  display:flex;flex-direction:column;gap:10px;
}
.icono-caja{
  width:42px;height:42px;border-radius:12px;
  background:${mezclarHex(primario, superficie, 0.12)};
  color:${primarioTexto};
  display:inline-flex;align-items:center;justify-content:center;
}
.tarjeta h3{font-size:19px}
.tarjeta p{margin:0;color:${textoSuave};font-size:15px}

/* Productos / servicios */
.oferta-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
.etiqueta-item{
  font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;
  background:${mezclarHex(acento, superficie, 0.16)};color:${acentoTexto};white-space:nowrap;
}
.precio-item{font-size:19px;font-weight:800;color:${primarioTexto};margin-top:4px}
.oferta-pie{margin-top:auto;padding-top:8px}

/* Galería */
.galeria{display:grid;grid-template-columns:repeat(auto-fill, minmax(160px, 1fr));gap:12px}
.galeria figure{margin:0;border-radius:14px;overflow:hidden;border:1px solid ${borde};background:${superficie}}
.galeria img{width:100%;aspect-ratio:4/3;object-fit:cover}

/* Cotizador */
.cotizador-caja{
  background:${superficie};
  border:2px solid ${bordeFuerte};
  border-radius:${forma.radioTarjeta};
  padding:22px;
  box-shadow:0 14px 34px ${hexARgba(primario, 0.10)};
  display:grid;grid-template-columns:1fr;gap:24px;
}
.campo{display:flex;flex-direction:column;gap:8px;margin-bottom:16px}
.campo:last-child{margin-bottom:0}
.campo-etiqueta{font-size:15px;font-weight:700;color:${texto}}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{
  appearance:none;border:1.5px solid ${borde};background:${fondo};color:${texto};
  min-height:44px;padding:9px 14px;border-radius:${forma.radioChip};
  font-family:${fuentes.pilaCuerpo};font-size:14px;font-weight:600;
  cursor:pointer;display:inline-flex;align-items:center;gap:6px;
  transition:background .12s ease,border-color .12s ease,color .12s ease;
}
.chip:hover{border-color:${primario}}
.chip[aria-pressed="true"]{
  background:${primario};color:${textoSobrePrimario};border-color:${primario};
}
.entrada{
  width:100%;min-height:46px;padding:10px 14px;
  border:1.5px solid ${borde};border-radius:12px;
  background:${fondo};color:${texto};font-family:${fuentes.pilaCuerpo};font-size:16px;
}
.entrada:focus{border-color:${primario};background:${superficie}}
.resumen-cotizador{
  background:${superficieTinte};border:1px solid ${borde};border-radius:16px;
  padding:18px;display:flex;flex-direction:column;gap:14px;
}
.resumen-cotizador h3{font-size:18px}
.mensaje-previo{
  background:${superficie};border:1px solid ${borde};border-radius:12px;
  padding:14px;font-size:14px;white-space:pre-wrap;color:${texto};min-height:84px;
}
.estimado-caja{
  background:${superficie};border-left:4px solid ${acento};border-radius:10px;
  padding:12px 14px;display:flex;flex-direction:column;gap:2px;
}
.estimado-monto{font-size:22px;font-weight:800;color:${primarioTexto}}
.estimado-nota{font-size:12px;color:${textoSuave}}
.aviso-cotizador{font-size:13px;color:${textoSuave};margin:0}

/* Reseñas */
.resena-estrellas{display:inline-flex;gap:2px;color:#D97706}
.resena-cita{font-size:15px;color:${texto};margin:0}
.resena-meta{font-size:13px;color:${textoSuave};margin-top:auto;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}

/* Preguntas frecuentes */
.faq-lista{display:grid;gap:10px}
.faq-item{
  background:${superficie};border:1px solid ${borde};border-radius:14px;overflow:hidden;
}
.faq-item summary{
  list-style:none;cursor:pointer;padding:16px 18px;font-weight:700;font-size:16px;
  min-height:52px;display:flex;align-items:center;justify-content:space-between;gap:12px;
}
.faq-item summary::-webkit-details-marker{display:none}
.faq-mas{
  width:28px;height:28px;border-radius:999px;background:${superficieTinte};color:${primarioTexto};
  display:inline-flex;align-items:center;justify-content:center;font-weight:800;flex-shrink:0;
  transition:transform .2s ease;
}
.faq-item[open] .faq-mas{transform:rotate(45deg)}
.faq-resp{padding:0 18px 16px;color:${textoSuave};font-size:15px;margin:0}

/* Contacto y mapa propio */
.mapa-tarjeta{padding:0;overflow:hidden}
.mapa-ilustracion{
  position:relative;height:160px;background:${mezclarHex(primario, fondo, 0.14)};
  display:flex;align-items:center;justify-content:center;border-bottom:1px solid ${borde};
}
.mapa-cuerpo{padding:18px;display:flex;flex-direction:column;gap:12px}
.lista-contacto{list-style:none;margin:0;padding:0;display:grid;gap:12px}
.lista-contacto li{display:flex;align-items:flex-start;gap:10px;font-size:15px}
.lista-horario{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:4px;font-size:14px;color:${textoSuave}}
.redes-fila{display:flex;flex-wrap:wrap;gap:10px;margin-top:8px}
.red-chip{
  display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:8px 15px;
  border-radius:999px;border:1px solid ${bordeFuerte};background:${superficie};
  color:${texto};text-decoration:none;font-weight:700;font-size:14px;
}
.red-chip:hover{background:${superficieTinte}}

/* Aviso de privacidad */
.privacidad-detalles{
  margin-top:18px;background:${superficie};border:1px solid ${borde};border-radius:14px;
}
.privacidad-detalles summary{
  cursor:pointer;padding:13px 16px;font-weight:700;font-size:14px;min-height:44px;
  display:flex;align-items:center;justify-content:space-between;color:${texto};
}
.privacidad-cuerpo{padding:0 16px 16px;font-size:14px;color:${textoSuave}}
.privacidad-nota{
  background:#FEF3C7;color:#78350F;border-radius:10px;padding:10px 12px;
  font-size:13px;font-weight:600;margin:0 0 12px;
}
.privacidad-cuerpo p{margin:0 0 10px}

/* Pie */
.pie{
  padding:30px 0 92px;
  border-top:1px solid ${borde};
  background:${superficie};
  font-size:14px;color:${textoSuave};
}
.pie-fila{display:flex;flex-direction:column;gap:8px}
.pie-credito{font-weight:600;color:${texto}}

/* Botón flotante de WhatsApp */
.wa-flotante{
  position:fixed;right:16px;bottom:16px;z-index:45;
  display:inline-flex;align-items:center;gap:9px;
  min-height:52px;padding:0 18px;border-radius:999px;
  background:#128C4A;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:15px;
  box-shadow:0 10px 26px rgba(18,140,74,0.36);
}
.wa-flotante:hover{background:#0E733D}

/* Escritorio */
@media (min-width: 768px){
  .contenedor{padding:0 24px}
  .nav-escritorio{display:flex}
  .btn-menu,.nav-movil{display:none!important}
  .heroe{padding:64px 0 70px}
  .heroe-malla{grid-template-columns:1.18fr 0.82fr;gap:42px}
  .heroe-acciones .btn{flex:0 1 auto}
  .seccion{padding:68px 0}
  .malla-3{grid-template-columns:repeat(3, 1fr);gap:20px}
  .malla-2{grid-template-columns:repeat(2, 1fr);gap:20px}
  .cotizador-caja{grid-template-columns:1.15fr 0.85fr;padding:30px;gap:30px}
  .pie{padding:36px 0 44px}
  .pie-fila{flex-direction:row;align-items:center;justify-content:space-between}
}
@media (prefers-reduced-motion: reduce){
  html{scroll-behavior:auto}
  *{transition:none!important}
}
`.trim();

  // Renderizado de campos del cotizador
  const camposHtml = contenido.cotizador.campos
    .map((campo) => {
      const idDom = `campo-${escaparAtributo(slugSeguro(campo.id, 'campo'))}`;
      if (campo.tipoCampo === 'opciones' && campo.opciones.length > 0) {
        const botones = campo.opciones
          .map((op, idx) => {
            const precioTxt =
              contenido.cotizador.mostrarEstimado && typeof op.precioConfirmadoNumero === 'number'
                ? ` · $${op.precioConfirmadoNumero.toLocaleString('es-MX')}`
                : '';
            return `<button type="button" class="chip" data-campo="${escaparAtributo(campo.id)}" data-valor="${escaparAtributo(op.valor)}" data-precio="${contenido.cotizador.mostrarEstimado && op.precioConfirmadoNumero != null ? op.precioConfirmadoNumero : ''}" aria-pressed="${idx === 0 ? 'true' : 'false'}">${escaparHtml(op.etiqueta)}${escaparHtml(precioTxt)}</button>`;
          })
          .join('');
        return `<div class="campo" role="group" aria-labelledby="${idDom}-lbl">
          <span class="campo-etiqueta" id="${idDom}-lbl">${escaparHtml(campo.etiqueta)}</span>
          <div class="chips">${botones}</div>
        </div>`;
      }

      const tipoInput = campo.tipoCampo === 'numero' ? 'number' : campo.tipoCampo === 'fecha' ? 'date' : 'text';
      const extraAttrs = campo.tipoCampo === 'numero' ? ' min="1" step="1" inputmode="numeric"' : '';
      return `<div class="campo">
        <label class="campo-etiqueta" for="${idDom}">${escaparHtml(campo.etiqueta)}</label>
        <input class="entrada" id="${idDom}" data-campo-entrada="${escaparAtributo(campo.id)}" type="${tipoInput}"${extraAttrs} placeholder="${escaparAtributo(campo.placeholder ?? '')}"${campo.requerido ? ' required' : ''}>
      </div>`;
    })
    .join('\n');

  // Renderizado de reseñas reales
  const resenasHtml = mostrarResenas
    ? `<section id="resenas" class="seccion seccion-suave">
      <div class="contenedor">
        <div class="encabezado-sec">
          <h2>Lo que dicen nuestros clientes</h2>
          <p>${
            contenido.resenas.calificacion && contenido.resenas.total
              ? `Calificación de ${contenido.resenas.calificacion.toFixed(1)} estrellas con ${contenido.resenas.total} reseñas reales en Google Maps.`
              : 'Opiniones reales publicadas en Google Maps.'
          }</p>
        </div>
        <div class="${contenido.resenas.items.length === 2 ? 'malla-2' : 'malla-3'}">
          ${contenido.resenas.items
            .map((r) => {
              const nEstrellas = Math.max(0, Math.min(5, Math.round(r.estrellas ?? 5)));
              const estrellas = r.estrellas != null
                ? `<div class="resena-estrellas" aria-label="${nEstrellas} de 5 estrellas">${iconoSvg('estrella_llena').repeat(nEstrellas)}</div>`
                : '';
              const fuente = validarUrl(r.fuenteUrl ?? contenido.resenas.fuenteUrl);
              return `<article class="tarjeta">
                ${estrellas}
                <p class="resena-cita">“${escaparHtml(r.texto)}”</p>
                <div class="resena-meta">
                  <strong>${escaparHtml(r.autor)}</strong>
                  <span>${fuente ? `<a href="${escaparAtributo(fuente)}" target="_blank" rel="noopener noreferrer">Google Maps</a>` : 'Google Maps'}${r.fecha ? ` · ${escaparHtml(r.fecha)}` : ''}</span>
                </div>
              </article>`;
            })
            .join('\n')}
        </div>
      </div>
    </section>`
    : '';

  // Renderizado de galería de fotos reales
  const galeriaHtml = mostrarFotos
    ? `<section id="galeria" class="seccion">
      <div class="contenedor">
        <div class="encabezado-sec">
          <h2>Nuestro trabajo</h2>
          <p>Fotos reales de ${escaparHtml(nombreNegocio)}.</p>
        </div>
        <div class="galeria">
          ${contenido.fotos
            .map((f) => {
              const src = validarUrl(f.url, { permitirRelativaPropia: true });
              if (!src) return '';
              return `<figure><img src="${escaparAtributo(src)}" alt="${escaparAtributo(f.alt)}" loading="lazy"></figure>`;
            })
            .join('\n')}
        </div>
      </div>
    </section>`
    : '';

  // Ilustración de mapa propio sin recursos de terceros (solo si hay dirección)
  const mapaVisualSvg = `<svg viewBox="0 0 420 160" width="100%" height="160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="420" height="160" fill="${mezclarHex(primario, fondo, 0.10)}"/>
    <path d="M-10 42 L430 18 M-10 118 L430 96 M84 -10 L110 170 M292 -10 L268 170" stroke="${superficie}" stroke-width="10" opacity="0.85"/>
    <path d="M-10 80 L430 132 M186 -10 L218 170" stroke="${superficie}" stroke-width="6" opacity="0.7"/>
    <circle cx="210" cy="82" r="28" fill="${hexARgba(primario, 0.18)}"/>
    <circle cx="210" cy="82" r="14" fill="${primario}"/>
    <circle cx="210" cy="82" r="5" fill="${textoSobrePrimario}"/>
  </svg>`;

  // JavaScript mínimo propio (cotizador, botón "Cotizar esto", menú móvil, copiar solicitud)
  const scriptPropio = `
(function(){
  var btnMenu = document.getElementById('btn-menu');
  var navMovil = document.getElementById('nav-movil');
  if (btnMenu && navMovil) {
    btnMenu.addEventListener('click', function(){
      var abierto = navMovil.classList.toggle('abierto');
      btnMenu.setAttribute('aria-expanded', abierto ? 'true' : 'false');
    });
    navMovil.querySelectorAll('a').forEach(function(a){
      a.addEventListener('click', function(){
        navMovil.classList.remove('abierto');
        btnMenu.setAttribute('aria-expanded', 'false');
      });
    });
  }

  var nodoDatos = document.getElementById('datos-cotizador');
  if (!nodoDatos) return;
  var cfg;
  try { cfg = JSON.parse(nodoDatos.textContent || '{}'); } catch (e) { return; }

  var estado = {};
  var precios = {};
  (cfg.campos || []).forEach(function(c){
    if (c.tipoCampo === 'opciones' && c.opciones && c.opciones.length > 0) {
      estado[c.id] = c.opciones[0].valor;
      if (typeof c.opciones[0].precio === 'number') precios[c.id] = c.opciones[0].precio;
    } else {
      estado[c.id] = '';
    }
  });

  var previo = document.getElementById('cotizador-previo');
  var btnEnviar = document.getElementById('cotizador-enviar');
  var btnCopiar = document.getElementById('cotizador-copiar');
  var estimadoCaja = document.getElementById('cotizador-estimado');
  var estimadoMonto = document.getElementById('cotizador-monto');

  function armarMensaje(){
    var lineas = [cfg.prefijo || ('Hola, quiero cotizar con ' + (cfg.negocio || '') + ':')];
    (cfg.campos || []).forEach(function(c){
      var v = (estado[c.id] || '').toString().trim();
      if (v) lineas.push('- ' + c.etiqueta + ': ' + v);
    });
    var estimado = calcularEstimado();
    if (estimado !== null) {
      lineas.push('- Referencia aproximada: $' + estimado.toLocaleString('es-MX') + ' MXN');
    }
    return lineas.join('\\n');
  }

  function calcularEstimado(){
    if (!cfg.mostrarEstimado) return null;
    var suma = 0;
    var hayPrecio = false;
    var factor = 1;
    (cfg.campos || []).forEach(function(c){
      if (typeof precios[c.id] === 'number' && precios[c.id] > 0) {
        suma += precios[c.id];
        hayPrecio = true;
      }
      if (c.tipoCampo === 'numero' && /cant|piez|docen|unid|volum/i.test(c.id + ' ' + c.etiqueta)) {
        var n = parseInt(estado[c.id], 10);
        if (!isNaN(n) && n > 0 && n <= 10000) factor = n;
      }
    });
    return hayPrecio ? Math.round(suma * factor) : null;
  }

  function actualizar(){
    var msg = armarMensaje();
    if (previo) previo.textContent = msg;
    ${
      urlWaGeneral
        ? `if (btnEnviar && cfg.whatsapp) {
      btnEnviar.setAttribute('href', 'https://wa.me/' + cfg.whatsapp + '?text=' + encodeURIComponent(msg));
    }`
        : ''
    }
    if (estimadoCaja && estimadoMonto) {
      var est = calcularEstimado();
      if (est !== null) {
        estimadoCaja.hidden = false;
        estimadoMonto.textContent = '$' + est.toLocaleString('es-MX') + ' MXN';
      } else {
        estimadoCaja.hidden = true;
      }
    }
  }

  document.querySelectorAll('.chip[data-campo]').forEach(function(btn){
    btn.addEventListener('click', function(){
      var cid = btn.getAttribute('data-campo');
      var val = btn.getAttribute('data-valor') || '';
      var pr = btn.getAttribute('data-precio');
      document.querySelectorAll('.chip[data-campo]').forEach(function(otro){
        if (otro.getAttribute('data-campo') === cid) {
          otro.setAttribute('aria-pressed', otro === btn ? 'true' : 'false');
        }
      });
      estado[cid] = val;
      precios[cid] = pr ? Number(pr) : null;
      actualizar();
    });
  });

  document.querySelectorAll('[data-campo-entrada]').forEach(function(inp){
    inp.addEventListener('input', function(){
      var cid = inp.getAttribute('data-campo-entrada');
      estado[cid] = inp.value;
      actualizar();
    });
  });

  document.querySelectorAll('[data-cotizar-item]').forEach(function(btn){
    btn.addEventListener('click', function(){
      var nombre = btn.getAttribute('data-cotizar-item') || '';
      var aplicado = false;
      document.querySelectorAll('.chip[data-campo]').forEach(function(chip){
        if (!aplicado && (chip.getAttribute('data-valor') || '').toLowerCase() === nombre.toLowerCase()) {
          chip.click();
          aplicado = true;
        }
      });
      if (!aplicado) {
        var primeroTexto = document.querySelector('input[data-campo-entrada][type="text"]');
        if (primeroTexto) {
          primeroTexto.value = nombre;
          estado[primeroTexto.getAttribute('data-campo-entrada')] = nombre;
          actualizar();
        }
      }
      var sec = document.getElementById('cotizador');
      if (sec) sec.scrollIntoView({ behavior: 'smooth' });
    });
  });

  if (btnCopiar) {
    btnCopiar.addEventListener('click', function(){
      var msg = armarMensaje();
      var listo = function(){
        var original = btnCopiar.getAttribute('data-original') || btnCopiar.textContent;
        btnCopiar.setAttribute('data-original', original);
        btnCopiar.textContent = '¡Solicitud copiada!';
        setTimeout(function(){ btnCopiar.textContent = original; }, 2200);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(msg).then(listo).catch(function(){});
      } else {
        var ta = document.createElement('textarea');
        ta.value = msg;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); listo(); } catch (e) {}
        document.body.removeChild(ta);
      }
    });
  }

  actualizar();
})();
`.trim();

  return `<!doctype html>
<html lang="es-MX">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escaparHtml(contenido.seo.titulo)}</title>
  <meta name="description" content="${escaparAtributo(contenido.seo.descripcion)}">
  ${borrador ? '<meta name="robots" content="noindex, nofollow">' : ''}
  <meta property="og:type" content="website">
  <meta property="og:locale" content="es_MX">
  <meta property="og:title" content="${escaparAtributo(contenido.seo.titulo)}">
  <meta property="og:description" content="${escaparAtributo(contenido.seo.descripcion)}">
  ${urlCanonicoSeguro ? `<meta property="og:url" content="${escaparAtributo(urlCanonicoSeguro)}">` : ''}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escaparAtributo(contenido.seo.titulo)}">
  <meta name="twitter:description" content="${escaparAtributo(contenido.seo.descripcion)}">
  <meta name="theme-color" content="${primario}">
  ${scriptsSchema}
  <style>${css}</style>
</head>
<body>
  <a class="saltar" href="#contenido-principal">Ir al contenido</a>

  ${
    borrador
      ? `<div class="cinta-borrador" role="status"><span class="cinta-punto" aria-hidden="true"></span><span>Vista previa: aún no publicada · Solo tú la puedes ver hasta que confirmes</span></div>`
      : ''
  }

  <header class="encabezado">
    <div class="contenedor encabezado-fila">
      <a href="#inicio" class="marca">${marcaHtml}</a>
      <nav class="nav-escritorio" aria-label="Secciones de la página">
        ${navItems.map((n) => `<a class="nav-enlace" href="${n.href}">${escaparHtml(n.texto)}</a>`).join('')}
        ${
          urlWaGeneral
            ? `<a class="btn btn-whatsapp btn-chico" href="${escaparAtributo(urlWaGeneral)}" target="_blank" rel="noopener noreferrer">${iconoSvg('whatsapp')}<span>WhatsApp</span></a>`
            : ''
        }
      </nav>
      <button type="button" class="btn-menu" id="btn-menu" aria-label="Abrir menú" aria-expanded="false" aria-controls="nav-movil">
        ${iconoSvg('menu')}
      </button>
    </div>
    <nav class="nav-movil" id="nav-movil" aria-label="Menú móvil">
      ${navItems.map((n) => `<a href="${n.href}">${escaparHtml(n.texto)}</a>`).join('')}
      ${
        urlWaGeneral
          ? `<a class="btn btn-whatsapp" href="${escaparAtributo(urlWaGeneral)}" target="_blank" rel="noopener noreferrer">${iconoSvg('whatsapp')}<span>Escribir por WhatsApp</span></a>`
          : ''
      }
    </nav>
  </header>

  <main id="contenido-principal">
    <section id="inicio" class="heroe">
      <div class="contenedor heroe-malla">
        <div>
          ${contenido.heroe.etiqueta ? `<div class="heroe-etiqueta">${escaparHtml(contenido.heroe.etiqueta)}</div>` : ''}
          <h1>${escaparHtml(contenido.heroe.titular)}</h1>
          <p class="heroe-sub">${escaparHtml(contenido.heroe.subtitulo)}</p>
          <div class="heroe-acciones">
            <a class="btn ${esCtaHeroExterno ? 'btn-whatsapp' : 'btn-primario'}" href="${escaparAtributo(hrefCtaHero)}"${esCtaHeroExterno ? ' target="_blank" rel="noopener noreferrer"' : ''}>
              ${esCtaHeroExterno ? iconoSvg('whatsapp') : ''}
              <span>${escaparHtml(contenido.heroe.ctaPrincipal)}</span>
              ${esCtaHeroExterno ? '' : iconoSvg('flecha')}
            </a>
            <a class="btn btn-secundario" href="${escaparAtributo(hrefCtaSecundario)}"${esSecundarioExterno ? ' target="_blank" rel="noopener noreferrer"' : ''}>
              ${esSecundarioExterno && hrefCtaSecundario.includes('wa.me') ? iconoSvg('whatsapp') : ''}
              <span>${escaparHtml(textoCtaSecundario)}</span>
            </a>
          </div>
          ${
            insigniasConfianza.length > 0
              ? `<div class="insignias">${insigniasConfianza.map((i) => `<span class="insignia">${escaparHtml(i)}</span>`).join('')}</div>`
              : ''
          }
        </div>

        <div class="heroe-visual">
          ${
            fotoHeroUrl
              ? `<img class="heroe-foto" src="${escaparAtributo(fotoHeroUrl)}" alt="${escaparAtributo(fotoHero?.alt ?? nombreNegocio)}">`
              : `<div class="heroe-tarjeta-resumen">
                  <h2>${escaparHtml(nombreNegocio)}</h2>
                  ${kit.eslogan ? `<p>${escaparHtml(kit.eslogan)}</p>` : ''}
                  <ul class="heroe-resumen-lista">
                    ${contenido.queHacemos.puntos
                      .slice(0, 3)
                      .map((p) => `<li><span>${iconoSvg('check')}</span><span>${escaparHtml(p.titulo)}</span></li>`)
                      .join('')}
                  </ul>
                </div>`
          }
        </div>
      </div>
    </section>

    <section id="que-hacemos" class="seccion">
      <div class="contenedor">
        <div class="encabezado-sec">
          <h2>${escaparHtml(contenido.queHacemos.titulo)}</h2>
          <p>${escaparHtml(contenido.queHacemos.introduccion)}</p>
        </div>
        <div class="malla-3">
          ${contenido.queHacemos.puntos
            .map(
              (p) => `<article class="tarjeta">
                <div class="icono-caja">${iconoSvg(p.icono)}</div>
                <h3>${escaparHtml(p.titulo)}</h3>
                <p>${escaparHtml(p.descripcion)}</p>
              </article>`,
            )
            .join('\n')}
        </div>
      </div>
    </section>

    ${
      mostrarOferta
        ? `<section id="servicios" class="seccion seccion-suave">
      <div class="contenedor">
        <div class="encabezado-sec">
          <h2>${escaparHtml(contenido.oferta.titulo)}</h2>
          ${contenido.oferta.subtitulo ? `<p>${escaparHtml(contenido.oferta.subtitulo)}</p>` : ''}
        </div>
        <div class="malla-3">
          ${contenido.oferta.items
            .map(
              (item) => `<article class="tarjeta">
                <div class="oferta-top">
                  <h3>${escaparHtml(item.nombre)}</h3>
                  ${item.etiqueta ? `<span class="etiqueta-item">${escaparHtml(item.etiqueta)}</span>` : ''}
                </div>
                <p>${escaparHtml(item.descripcion)}</p>
                ${item.precioConfirmado ? `<div class="precio-item">${escaparHtml(item.precioConfirmado)}</div>` : ''}
                ${
                  mostrarCotizador
                    ? `<div class="oferta-pie"><button type="button" class="btn btn-secundario btn-chico" data-cotizar-item="${escaparAtributo(item.nombre)}">Cotizar esto</button></div>`
                    : ''
                }
              </article>`,
            )
            .join('\n')}
        </div>
      </div>
    </section>`
        : ''
    }

    ${galeriaHtml}

    ${
      mostrarCotizador
        ? `<section id="cotizador" class="seccion">
      <div class="contenedor">
        <div class="encabezado-sec">
          <h2>${escaparHtml(contenido.cotizador.titulo)}</h2>
          <p>${escaparHtml(contenido.cotizador.subtitulo)}</p>
        </div>
        <div class="cotizador-caja">
          <div>
            ${camposHtml}
          </div>
          <div class="resumen-cotizador">
            <h3>Tu solicitud lista</h3>
            <div class="estimado-caja" id="cotizador-estimado" hidden>
              <span class="estimado-nota">Estimado orientativo</span>
              <span class="estimado-monto" id="cotizador-monto"></span>
              <span class="estimado-nota">Se confirma contigo al cerrar el pedido.</span>
            </div>
            <div class="mensaje-previo" id="cotizador-previo" aria-live="polite"></div>
            ${
              urlWaGeneral
                ? `<a class="btn btn-whatsapp" id="cotizador-enviar" href="${escaparAtributo(urlWaGeneral)}" target="_blank" rel="noopener noreferrer">${iconoSvg('whatsapp')}<span>${escaparHtml(contenido.cotizador.textoBoton)}</span></a>`
                : `<button type="button" class="btn btn-primario" id="cotizador-copiar">${iconoSvg('copiar')}<span>Copiar mi solicitud</span></button>`
            }
            <p class="aviso-cotizador">${
              urlWaGeneral
                ? 'Al tocar el botón se abre WhatsApp con tu mensaje ya escrito. Sin compromiso.'
                : 'Copia tu solicitud lista para enviarla por el medio de contacto que prefieras.'
            }</p>
          </div>
        </div>
      </div>
    </section>`
        : ''
    }

    ${resenasHtml}

    ${
      mostrarFaq
        ? `<section id="preguntas" class="seccion">
      <div class="contenedor">
        <div class="encabezado-sec">
          <h2>${escaparHtml(contenido.preguntasFrecuentes.titulo)}</h2>
        </div>
        <div class="faq-lista">
          ${contenido.preguntasFrecuentes.items
            .map(
              (f) => `<details class="faq-item">
                <summary><span>${escaparHtml(f.pregunta)}</span><span class="faq-mas" aria-hidden="true">+</span></summary>
                <p class="faq-resp">${escaparHtml(f.respuesta)}</p>
              </details>`,
            )
            .join('\n')}
        </div>
      </div>
    </section>`
        : ''
    }

    <section id="contacto" class="seccion seccion-suave">
      <div class="contenedor">
        <div class="encabezado-sec">
          <h2>${escaparHtml(contenido.contacto.titulo)}</h2>
          <p>${escaparHtml(contenido.contacto.textoInvitacion)}</p>
        </div>
        <div class="${mostrarMapa ? 'malla-2' : ''}">
          <div class="tarjeta">
            <h3>Cómo contactarnos</h3>
            <ul class="lista-contacto">
              ${
                urlWaGeneral && whatsappNumero
                  ? `<li><span class="icono-caja">${iconoSvg('whatsapp')}</span><div><strong>WhatsApp</strong><br><a href="${escaparAtributo(urlWaGeneral)}" target="_blank" rel="noopener noreferrer">${escaparHtml(formatearTelefonoVisible(whatsappNumero))}</a></div></li>`
                  : ''
              }
              ${
                telefonoHref && contenido.contacto.telefono
                  ? `<li><span class="icono-caja">${iconoSvg('telefono')}</span><div><strong>Teléfono</strong><br><a href="${escaparAtributo(telefonoHref)}">${escaparHtml(formatearTelefonoVisible(contenido.contacto.telefono))}</a></div></li>`
                  : ''
              }
              ${
                correoHref && contenido.contacto.correo
                  ? `<li><span class="icono-caja">${iconoSvg('correo')}</span><div><strong>Correo</strong><br><a href="${escaparAtributo(correoHref)}">${escaparHtml(contenido.contacto.correo)}</a></div></li>`
                  : ''
              }
              ${
                contenido.contacto.horario.length > 0
                  ? `<li><span class="icono-caja">${iconoSvg('reloj')}</span><div><strong>Horario</strong><ul class="lista-horario">${contenido.contacto.horario.map((h) => `<li>${escaparHtml(h)}</li>`).join('')}</ul></div></li>`
                  : ''
              }
              ${
                !urlWaGeneral && !telefonoHref && !correoHref && contenido.contacto.horario.length === 0 && !mostrarRedes
                  ? `<li><span>Escríbenos pronto por nuestros canales oficiales de ${escaparHtml(nombreNegocio)}.</span></li>`
                  : ''
              }
            </ul>

            ${
              urlWaGeneral
                ? `<div style="margin-top:8px"><a class="btn btn-whatsapp" href="${escaparAtributo(urlWaGeneral)}" target="_blank" rel="noopener noreferrer">${iconoSvg('whatsapp')}<span>Escribir por WhatsApp</span></a></div>`
                : ''
            }

            ${
              mostrarRedes
                ? `<div style="margin-top:8px">
                    <strong style="font-size:14px">Síguenos en redes</strong>
                    <div class="redes-fila">
                      ${contenido.contacto.redes
                        .map((r) => {
                          const href = validarUrl(r.url);
                          if (!href) return '';
                          return `<a class="red-chip" href="${escaparAtributo(href)}" target="_blank" rel="noopener noreferrer">${iconoSvg('red')}<span>${escaparHtml(r.nombre)}${r.usuario ? ` · @${escaparHtml(r.usuario.replace(/^@/, ''))}` : ''}</span></a>`;
                        })
                        .join('')}
                    </div>
                  </div>`
                : ''
            }
          </div>

          ${
            mostrarMapa && contenido.contacto.direccion
              ? `<div class="tarjeta mapa-tarjeta">
                  <div class="mapa-ilustracion">${mapaVisualSvg}</div>
                  <div class="mapa-cuerpo">
                    <h3>Dónde estamos</h3>
                    <p>${escaparHtml(contenido.contacto.direccion)}</p>
                    ${
                      urlMapa
                        ? `<div><a class="btn btn-secundario btn-chico" href="${escaparAtributo(urlMapa)}" target="_blank" rel="noopener noreferrer">${iconoSvg('mapa')}<span>Abrir en Google Maps</span></a></div>`
                        : ''
                    }
                  </div>
                </div>`
              : ''
          }
        </div>
      </div>
    </section>
  </main>

  <footer class="pie">
    <div class="contenedor">
      <div class="pie-fila">
        <div>© ${new Date().getFullYear()} ${escaparHtml(nombreNegocio)}${negocio.ciudad ? ` · ${escaparHtml(negocio.ciudad)}` : ''}</div>
        <div class="pie-credito">Hecho con DeskANT · Punto Empresarios Club</div>
      </div>
      <details class="privacidad-detalles" id="aviso-privacidad">
        <summary><span>${escaparHtml(contenido.avisoPrivacidad.titulo)}</span><span>Ver texto</span></summary>
        <div class="privacidad-cuerpo">
          <p class="privacidad-nota">${escaparHtml(contenido.avisoPrivacidad.notaBorrador)}</p>
          ${contenido.avisoPrivacidad.parrafos.map((p) => `<p>${escaparHtml(p)}</p>`).join('')}
        </div>
      </details>
    </div>
  </footer>

  ${
    urlWaGeneral
      ? `<a class="wa-flotante" href="${escaparAtributo(urlWaGeneral)}" target="_blank" rel="noopener noreferrer" aria-label="Escribir por WhatsApp a ${escaparAtributo(nombreNegocio)}">${iconoSvg('whatsapp')}<span>WhatsApp</span></a>`
      : ''
  }

  ${mostrarCotizador ? `<script id="datos-cotizador" type="application/json">${escaparJsonLd(datosCotizadorCliente)}</script>` : ''}
  <script>${scriptPropio}</script>
</body>
</html>`;
}

/** Página 404 amable en español llano, sin tecnicismos ni recursos externos. */
export function dibujarPagina404(tipo: 'landing' | 'liga_unica' | 'borrador' = 'landing'): string {
  const titulo =
    tipo === 'borrador'
      ? 'Esta vista previa no está disponible'
      : tipo === 'liga_unica'
        ? 'Esta liga todavía no está publicada'
        : 'Esta página todavía no está publicada';

  const descripcion =
    tipo === 'borrador'
      ? 'Puede que el enlace haya cambiado o que la hormiguita todavía esté armando esta vista previa.'
      : 'Si es tu negocio, entra a DeskANT y confirma la publicación cuando estés listo. Nada se publica sin tu confirmación.';

  return `<!doctype html>
<html lang="es-MX">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>${escaparHtml(titulo)} · DeskANT</title>
  <style>
    *,*::before,*::after{box-sizing:border-box}
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;background:#FAF6F0;color:#231F20}
    .caja{max-width:460px;width:100%;background:#FFFFFF;border:1px solid #E7DDCF;border-radius:20px;padding:30px 24px;text-align:center;box-shadow:0 12px 32px rgba(35,31,32,0.06)}
    .insignia{display:inline-flex;align-items:center;justify-content:center;width:54px;height:54px;border-radius:16px;background:#FEF3C7;color:#B45309;font-size:24px;font-weight:800;margin-bottom:16px}
    h1{margin:0 0 10px;font-size:23px;line-height:1.25}
    p{margin:0 0 18px;color:#57534E;font-size:15px;line-height:1.6}
    .pie{font-size:13px;color:#78716C;border-top:1px solid #F1EAE0;padding-top:14px}
  </style>
</head>
<body>
  <main class="caja">
    <div class="insignia" aria-hidden="true">?</div>
    <h1>${escaparHtml(titulo)}</h1>
    <p>${escaparHtml(descripcion)}</p>
    <div class="pie">DeskANT · Punto Empresarios Club</div>
  </main>
</body>
</html>`;
}
