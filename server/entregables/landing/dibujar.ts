/**
 * Dibujo puro de la landing (y de la página 404).
 *
 *   dibujarLanding(contenido, kit, negocio, { borrador })
 *
 * Diseño (segunda vuelta, carril D2):
 *  - Primero celular: la primera pantalla dice qué vende, a quién y qué hacer (un botón claro).
 *  - Cada familia de giro tiene su composición (cálido, creativo, oficio, empresa, industrial, tienda):
 *    no es la misma página para todos. Colores, letras y logo salen del kit con contraste comprobado.
 *  - El cotizador muestra en vivo el mensaje que se va a mandar, como burbuja de chat.
 *  - Barra de acción fija en celular que aparece al bajar (no tapa nada al abrir).
 *
 * Seguridad (sin cambios de fondo): todo texto y atributo escapado, JSON-LD con escaparJsonLd,
 * direcciones validadas (https:, tel:, mailto:, wa.me y rutas propias), cero recursos de otros sitios.
 */
import type { FilaNegocio, KitMarca } from '../../tipos';
import { contenidoAInformes } from './cotizador';
import type { ContenidoLanding, IconoBloque, VarianteLanding } from './esquema';
import { estiloDe, formaDeEstilo, icono, iconoDeRed, kitParaPagina, paletaPagina, type FormaEstilo, type NombreIcono } from './estilo';
import { giroDe } from '../../render/giros';
import { iconoSvg } from '../../render/iconos';
import { estiloDeContenido, fotosParaProductos, ilustracionSvg, repartirImagenes } from './imagenes';
import {
  asegurarContraste,
  escaparAtributo,
  escaparHtml,
  escaparJsonLd,
  formatearTelefonoVisible,
  hexARgba,
  normalizarWhatsapp,
  resolverFuentesMarca,
  sanitizarSvgLogo,
  slugSeguro,
  urlWhatsapp,
  validarUrl,
} from './seguridad';
import { faviconDe, limpiarCiudad, usuarioVisible } from './textos';
import { sanearUbicacionLanding } from './ubicacion';

export interface OpcionesDibujoLanding {
  borrador?: boolean;
  /** Si es el HTML descargable autocontenido, evita mostrar cinta de borrador. */
  autocontenido?: boolean;
  /** URL pública absoluta de la página (para og:url y schema.org). */
  urlCanonico?: string | null;
  /** Solo el cotizador, para incrustarlo en la página propia del dueño (`/s/:slug/cotizador`). */
  soloCotizador?: boolean;
}

/* ═══════════════════════════ Utilidades de texto ═══════════════════════════ */

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** "2026-11-20" → "noviembre de 2026". Si no se entiende, devuelve null (no se inventa una fecha). */
export function fechaResena(fecha: string | null | undefined): string | null {
  if (!fecha) return null;
  const m = /^(\d{4})-(\d{2})/.exec(fecha.trim());
  if (!m) return null;
  const mes = Number(m[2]);
  if (mes < 1 || mes > 12) return null;
  return `${MESES[mes - 1]} de ${m[1]}`;
}

/** "¿Para cuántas personas aproximado?" → "Para cuántas personas aproximado" (respaldo de etiquetaCorta). */
export function etiquetaCortaDe(campo: { etiqueta: string; etiquetaCorta?: string | null }): string {
  const corta = campo.etiquetaCorta?.trim();
  if (corta) return corta;
  const limpia = campo.etiqueta.replace(/[¿?¡!:]/g, '').replace(/\s+/g, ' ').trim();
  return limpia ? limpia.charAt(0).toUpperCase() + limpia.slice(1) : 'Detalle';
}

/**
 * Escuelas, academias, cursos y clases: ahí no se "cotiza", se piden informes. Se decide por el giro (no por la frase:
 * "Pastelería y cursos de repostería" sigue siendo pastelería) o porque el cotizador pregunta qué quiere aprender.
 */
export function esDeInformes(giro: string | null | undefined, campos: { etiqueta: string; etiquetaCorta?: string | null }[] = []): boolean {
  const g = (giro ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const ESCUELA =
    /^(?:escuela|academia|colegio|instituto|universidad|kinder|guarderia|preescolar|primaria|secundaria|preparatoria|bachillerato|centro de (?:idiomas|estudios|capacitacion)|cursos?|clases|diplomados?|regularizacion|tutorias?)\b/;
  if (ESCUELA.test(g) || /\b(?:escuela|academia|colegio|universidad|preparatoria|licenciaturas?|maestrias?)\b/.test(g)) return true;
  return campos.some((c) => /aprender|estudiar|\bcarrera\b|licenciatura|\bnivel escolar\b|inscrib/i.test(`${c.etiqueta} ${c.etiquetaCorta ?? ''}`));
}

/**
 * Consultorios, clínicas, estéticas y barberías: ahí no se "cotiza", se agenda una cita (dentista, médico, psicóloga,
 * nutrióloga, fisioterapia, veterinaria, estética, barbería, uñas, spa…). Lo que arregla equipos no cuenta.
 */
export function esDeCitas(giro: string | null | undefined): boolean {
  const g = (giro ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/celular|comput|laptop|tablet|consola|\bbici|\bautos?\b|carros?\b|electrodomest/.test(g)) return false;
  return /dental|dentist|odontolog|ortodonc|\bmedic[oa]s?\b|\bmedicina\b|doctor|consultorio|\bclinica\b|psicolog|terapia|terapeut|nutriolog|nutricion|fisioterap|quiropract|veterinari|estetic|barber|peluquer|salon de belleza|\bunas\b|\bspa\b|masaje|podolog|optica|optometr|dermatolog|ginecolog|pediatr|tatuaj/.test(g);
}

/** Cómo habla la página de su cotizador: de pedidos (comida), de informes (escuelas), de citas o de cotizaciones. */
export function modoCotizador(
  contenido: Pick<ContenidoLanding, 'heroe' | 'cotizador'>,
  giro: string | null | undefined,
): 'pedido' | 'informes' | 'cita' | 'cotizar' {
  if (/\bpedido\b/i.test(`${contenido.heroe.ctaPrincipal} ${contenido.cotizador.titulo}`) && !/cotiza/i.test(contenido.heroe.ctaPrincipal)) return 'pedido';
  if (esDeInformes(giro, contenido.cotizador.campos)) return 'informes';
  if (/\bcitas?\b/i.test(`${contenido.heroe.ctaPrincipal} ${contenido.cotizador.titulo}`) && !/cotiza/i.test(contenido.heroe.ctaPrincipal)) return 'cita';
  if (esDeCitas(giro)) return 'cita';
  return 'cotizar';
}

function inicialesDe(nombre: string): string {
  const palabras = nombre
    .split(/\s+/)
    .map((p) => p.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter((p) => p && !/^(de|del|la|las|el|los|y)$/i.test(p));
  return (palabras.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || nombre.trim().charAt(0).toUpperCase() || 'N').slice(0, 2);
}

function tipoSchemaOrg(variante: VarianteLanding, giro: string | null): string {
  const g = (giro ?? '').toLowerCase();
  if (/pastel|reposter|panader/.test(g)) return 'Bakery';
  if (/restauran|taquer|comida/.test(g)) return 'Restaurant';
  if (/cafeter/.test(g)) return 'CafeOrCoffeeShop';
  if (/est[eé]tic|barber|\bsal[oó]n(?:es)?(?!\s+(?:de|para)\s+(?:fiestas|eventos|juegos|baile|usos|xv|quince|bodas|graduaciones|bautizos|reuniones|banquetes))(?![a-zñ])/.test(g)) return 'BeautySalon';
  if (/\bbici/.test(g)) return 'BikeStore';
  if (variante === 'local_alimentos') return 'FoodEstablishment';
  if (variante === 'tienda_online') return 'Store';
  if (variante === 'servicios_b2b') return 'ProfessionalService';
  return 'LocalBusiness';
}

function construirSchemaOrg(
  contenido: ContenidoLanding,
  negocio: FilaNegocio,
  ciudad: string | null,
  kit: KitMarca,
  urlCanonico: string | null,
  imagen: string | null,
): Record<string, unknown>[] {
  const esquemas: Record<string, unknown>[] = [];
  const nombre = nombreParaPagina(contenido, kit, negocio);
  const tieneUbicacion = Boolean(contenido.contacto.direccion || ciudad);

  if (tieneUbicacion || contenido.contacto.telefono || contenido.contacto.redes.length > 0) {
    const entidad: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': tipoSchemaOrg(contenido.variante, negocio.giro),
      name: nombre,
      description: contenido.seo.descripcion,
    };
    if (urlCanonico) entidad.url = urlCanonico;
    if (imagen) entidad.image = imagen;
    if (contenido.contacto.telefono) entidad.telephone = contenido.contacto.telefono;
    if (contenido.contacto.correo) entidad.email = contenido.contacto.correo;
    if (contenido.contacto.direccion) {
      entidad.address = {
        '@type': 'PostalAddress',
        streetAddress: contenido.contacto.direccion,
        ...(ciudad ? { addressLocality: ciudad } : {}),
        addressCountry: 'MX',
      };
    } else if (ciudad) {
      entidad.areaServed = ciudad;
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
        acceptedAnswer: { '@type': 'Answer', text: f.respuesta },
      })),
    });
  }

  return esquemas;
}

/**
 * Nombre que muestra la página: el que el dueño confirmó (aunque lo haya dicho después de armarla),
 * luego el que se guardó con esta versión; jamás "Tu negocio" (H-26).
 */
export function nombreParaPagina(contenido: { nombre?: string }, kit: KitMarca, negocio: Pick<FilaNegocio, 'nombre'>): string {
  const kitNombre = kit.nombre && kit.nombre.trim() !== 'Tu negocio' ? kit.nombre : null;
  return (negocio.nombre || contenido.nombre || kitNombre || 'Mi negocio').trim();
}

/**
 * El WhatsApp que el dueño confirmó después de armar la página (la ficha se lo pregunta: "¿A qué número quieres que
 * te lleguen las cotizaciones?"): la página guardada o publicada lo toma al dibujarse, sin rehacerla (igual que el
 * nombre, H-26). Solo el de su negocio (`negocio.whatsapp`), nunca uno leído de otro lado.
 */
export function conWhatsappDelDueno(contenido: ContenidoLanding, negocio: Pick<FilaNegocio, 'whatsapp'>, nombre: string): ContenidoLanding {
  if (contenido.contacto.whatsapp) return contenido;
  const whatsapp = normalizarWhatsapp(negocio.whatsapp ?? null);
  if (!whatsapp) return contenido;
  const mensaje = contenido.contacto.mensajeWhatsappGeneral?.trim();
  return {
    ...contenido,
    contacto: {
      ...contenido.contacto,
      whatsapp,
      mensajeWhatsappGeneral: mensaje && mensaje.length >= 5 ? mensaje : `Hola, ${nombre}. Vi su página y me gustaría más información.`,
    },
  };
}

const ICONO_PUNTO: Record<IconoBloque, NombreIcono> = {
  estrella: 'estrella',
  corazon: 'corazon',
  reloj: 'reloj',
  escudo: 'escudo',
  paleta: 'paleta',
  caja: 'caja',
  herramienta: 'herramienta',
  ubicacion: 'ubicacion',
  mensaje: 'mensaje',
  chispa: 'chispa',
};

/* ═══════════════════════════ Dibujador principal ═══════════════════════════ */

/**
 * Función pura que genera el HTML completo de la landing a partir de datos verificados.
 * La usan igual `server/rutas/publico.ts` (borrador y publicada) y el archivo descargable.
 */
export function dibujarLanding(
  contenidoGuardado: ContenidoLanding,
  kitOriginal: KitMarca,
  negocio: FilaNegocio,
  opciones: OpcionesDibujoLanding = {},
): string {
  // Una página guardada antes del candado de ubicación (o ya publicada) se corrige sola al dibujarse:
  // sin dirección que contradiga la ciudad del dueño ni textos que afirmen otro estado o una calle sin confirmar.
  // Y si el dueño ya dio su WhatsApp después de armarla, el cotizador y los botones lo usan.
  const contenidoBase = conWhatsappDelDueno(
    sanearUbicacionLanding(contenidoGuardado, negocio),
    negocio,
    nombreParaPagina(contenidoGuardado, kitOriginal, negocio),
  );
  // Escuelas: la página habla de informes, también en lo que ya estaba guardado o publicado.
  const contenido = modoCotizador(contenidoBase, negocio.giro) === 'informes' ? contenidoAInformes(contenidoBase) : contenidoBase;
  const borrador = Boolean(opciones.borrador) && !opciones.autocontenido;
  const ocultas = new Set(contenido.seccionesOcultas ?? []);
  const nombreNegocio = nombreParaPagina(contenido, kitOriginal, negocio);
  const iniciales = inicialesDe(nombreNegocio);
  const ciudad = limpiarCiudad(negocio.ciudad);

  const kit = kitParaPagina(kitOriginal, `${negocio.giro ?? ''} ${negocio.frase ?? ''}`);
  const c = paletaPagina(kit, contenido.tema);
  const formaBase: FormaEstilo = contenido.estilo ? formaDeEstilo(contenido.estilo) : estiloDe(contenido.variante);
  // En oscuro, la portada «sólida» (del color del botón, que ahí es el más claro) sería lo más brillante de la
  // página: va sobre el tono profundo de su marca.
  const forma: FormaEstilo = contenido.tema === 'oscuro' && formaBase.heroe === 'solido' ? { ...formaBase, heroe: 'oscuro' } : formaBase;
  const claseTema = contenido.tema === 'oscuro' ? ' tema-oscuro' : '';
  const fuentes = resolverFuentesMarca(kit.tipografias.titulos, kit.tipografias.cuerpo);

  // En el archivo descargable las rutas propias se vuelven absolutas (si conocemos la dirección pública).
  const urlCanonicoSeguro = validarUrl(opciones.urlCanonico);
  const origenPublico = urlCanonicoSeguro ? new URL(urlCanonicoSeguro).origin : null;
  const propia = (ruta: string | null): string | null => {
    if (!ruta) return null;
    const segura = validarUrl(ruta, { permitirRelativaPropia: true });
    if (!segura) return null;
    if (segura.startsWith('/') && opciones.autocontenido && origenPublico) return `${origenPublico}${segura}`;
    return segura;
  };
  const cssFuentes = opciones.autocontenido && origenPublico
    ? fuentes.cssFontFace.replace(/url\('\/recursos\//g, `url('${origenPublico}/recursos/`)
    : fuentes.cssFontFace;

  /* ── Logo ── */
  const logoSvgLimpio = sanitizarSvgLogo(kitOriginal.logo.svg);
  const logoImgUrl = kitOriginal.logo.colorId ? propia(`/f/${encodeURIComponent(kitOriginal.logo.colorId)}/logo.png`) : null;
  // El ícono solo (sin letras) se lee mejor en tamaños chicos: encabezado y sello del arco.
  const iconoImgUrl = kitOriginal.logo.iconoId ? propia(`/f/${encodeURIComponent(kitOriginal.logo.iconoId)}/logo.png`) : null;
  const marcaHtml = iconoImgUrl
    ? `<img src="${escaparAtributo(iconoImgUrl)}" alt="" class="marca-icono" width="40" height="40"><span class="marca-nombre">${escaparHtml(nombreNegocio)}</span>`
    : logoImgUrl
    ? `<img src="${escaparAtributo(logoImgUrl)}" alt="${escaparAtributo(nombreNegocio)}" class="marca-img" height="40">`
    : logoSvgLimpio
      ? `<span class="marca-svg" role="img" aria-label="${escaparAtributo(nombreNegocio)}">${logoSvgLimpio}</span>`
      : `<span class="marca-monograma" aria-hidden="true">${escaparHtml(iniciales)}</span><span class="marca-nombre">${escaparHtml(nombreNegocio)}</span>`;

  /* ── Canales de contacto (solo confirmados) ── */
  const whatsappNumero = contenido.contacto.whatsapp;
  const urlWaGeneral = whatsappNumero ? validarUrl(urlWhatsapp(whatsappNumero, contenido.contacto.mensajeWhatsappGeneral)) : null;
  const telefonoHref = contenido.contacto.telefono ? validarUrl(`tel:${contenido.contacto.telefono.replace(/[^0-9+]/g, '')}`) : null;
  const correoHref = contenido.contacto.correo ? validarUrl(`mailto:${contenido.contacto.correo}`) : null;
  const redes = ocultas.has('redes')
    ? []
    : contenido.contacto.redes
        .map((r) => ({ ...r, href: validarUrl(r.url) }))
        .filter((r): r is typeof r & { href: string } => Boolean(r.href));
  const canal: 'whatsapp' | 'correo' | 'telefono' | 'redes' | 'ninguno' = urlWaGeneral
    ? 'whatsapp'
    : correoHref
      ? 'correo'
      : telefonoHref
        ? 'telefono'
        : redes.length > 0
          ? 'redes'
          : 'ninguno';

  /* ── Secciones visibles ── */
  const mostrarOferta = contenido.oferta.items.length > 0;
  const fotos = ocultas.has('galeria')
    ? []
    : contenido.fotos.map((f) => ({ ...f, src: propia(f.url) })).filter((f): f is typeof f & { src: string } => Boolean(f.src));
  // Fotos de uso libre (solo de ambiente, con su crédito al pie) e ilustraciones propias, según el estilo elegido.
  const ambiente = (contenido.ambiente ?? [])
    .filter((a) => a && a.origen === 'libre' && a.credito && validarUrl(a.credito.fuenteUrl))
    .map((a) => ({ ...a, src: propia(a.url) }))
    .filter((a): a is typeof a & { src: string } => Boolean(a.src));
  const imagenes = repartirImagenes(estiloDeContenido(contenido), fotos, ambiente);
  const mostrarCotizador = contenido.cotizador.activo && !ocultas.has('cotizador') && contenido.cotizador.campos.length > 0;
  const mostrarResenas = !ocultas.has('resenas') && contenido.resenas.items.length > 0;
  const mostrarFaq = contenido.preguntasFrecuentes.mostrar && !ocultas.has('preguntas') && contenido.preguntasFrecuentes.items.length > 0;
  const mostrarMapa = contenido.contacto.mostrarMapa && !ocultas.has('mapa') && Boolean(contenido.contacto.direccion);
  const urlMapa = mostrarMapa ? validarUrl(contenido.contacto.urlMapa) : null;
  const calificacion = contenido.resenas.calificacion && contenido.resenas.total ? contenido.resenas : null;
  const fuenteResenas = validarUrl(contenido.resenas.fuenteUrl);

  const tituloOferta = tituloSeccionOferta(contenido.variante);
  // Si la página habla de pedidos (tamales, tacos…), los rótulos fijos también: "Pedir", no "Cotizar".
  // Escuelas, cursos y clases no "cotizan": se piden informes.
  const modo = modoCotizador(contenido, negocio.giro);
  const hablaDePedido = modo === 'pedido';
  const hablaDeInformes = modo === 'informes';
  // Consultorios, estéticas y barberías: se agenda una cita (no se cotiza).
  const hablaDeCita = modo === 'cita';
  const verboCotizar = hablaDePedido ? 'Pedir' : hablaDeInformes ? 'Informes' : hablaDeCita ? 'Agendar' : 'Cotizar';
  const navItems: { href: string; texto: string }[] = [
    ...(mostrarOferta ? [{ href: '#servicios', texto: tituloOferta }] : [{ href: '#que-hacemos', texto: 'Nosotros' }]),
    ...(mostrarCotizador ? [{ href: '#cotizador', texto: verboCotizar }] : []),
    ...(mostrarResenas ? [{ href: '#resenas', texto: 'Opiniones' }] : []),
    ...(mostrarFaq ? [{ href: '#preguntas', texto: 'Preguntas' }] : []),
    { href: '#contacto', texto: 'Contacto' },
  ];

  /* ── Llamados a la acción ── */
  const ctaHref = mostrarCotizador ? '#cotizador' : urlWaGeneral ?? telefonoHref ?? '#contacto';
  const ctaEsWa = !mostrarCotizador && Boolean(urlWaGeneral);
  const ctaExterno = /^https:/.test(ctaHref);
  const ctaDiceCotiza = !contenido.heroe.ctaPrincipal || /cotiza/i.test(contenido.heroe.ctaPrincipal);
  const textoCta =
    hablaDeInformes && mostrarCotizador && ctaDiceCotiza
      ? 'Pide informes'
      : hablaDeCita && mostrarCotizador && ctaDiceCotiza
        ? 'Agenda tu cita'
        : contenido.heroe.ctaPrincipal || (mostrarCotizador ? 'Pide tu cotización' : 'Escríbenos');
  const ctaSecundario = mostrarCotizador && urlWaGeneral
    ? { href: urlWaGeneral, texto: contenido.heroe.ctaSecundario || 'Escribir por WhatsApp', wa: true }
    : null;

  const etiquetaHeroe = contenido.heroe.etiqueta?.trim() || null;
  const sinAcentos = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const ciudadYaDicha = Boolean(
    ciudad && sinAcentos(`${etiquetaHeroe ?? ''} ${contenido.heroe.titular} ${contenido.heroe.subtitulo}`).includes(sinAcentos(ciudad)),
  );

  /* ── Pruebas reales para la primera pantalla (nada inventado) ── */
  const pruebas: string[] = [];
  if (calificacion) {
    pruebas.push(
      `<span class="prueba">${icono('estrella_llena', 16)}<strong>${escaparHtml(calificacion.calificacion!.toFixed(1))}</strong> · ${escaparHtml(String(calificacion.total))} reseñas en Google</span>`,
    );
  }
  if (ciudad && !ciudadYaDicha) {
    pruebas.push(`<span class="prueba">${icono('ubicacion', 16)}${escaparHtml(ciudad)}</span>`);
  }

  /* ── JSON-LD y etiquetas para compartir ── */
  const imagenCompartir = contenido.imagenCompartir && origenPublico ? `${origenPublico}${validarUrl(contenido.imagenCompartir, { permitirRelativaPropia: true }) ?? ''}` : null;
  const imagenCompartirSegura = imagenCompartir && validarUrl(imagenCompartir) ? imagenCompartir : null;
  const scriptsSchema = construirSchemaOrg(contenido, negocio, ciudad, kit, urlCanonicoSeguro, imagenCompartirSegura)
    .map((s) => `<script type="application/ld+json">${escaparJsonLd(s)}</script>`)
    .join('\n  ');

  /* ═══════════ Partes del HTML ═══════════ */

  const botonWa = (texto: string, clase = '') =>
    urlWaGeneral
      ? `<a class="btn btn-wa ${clase}" href="${escaparAtributo(urlWaGeneral)}" target="_blank" rel="noopener noreferrer">${icono('whatsapp')}<span>${escaparHtml(texto)}</span></a>`
      : '';

  const encabezadoHtml = `<header class="encabezado">
    <div class="contenedor encabezado-fila">
      <a href="#inicio" class="marca">${marcaHtml}</a>
      <nav class="nav" aria-label="Secciones de la página">
        ${navItems.map((n) => `<a class="nav-enlace" href="${n.href}">${escaparHtml(n.texto)}</a>`).join('')}
      </nav>
      ${
        urlWaGeneral
          ? `<a class="btn btn-wa btn-chico encabezado-cta" href="${escaparAtributo(urlWaGeneral)}" target="_blank" rel="noopener noreferrer" aria-label="Escribir por WhatsApp">${icono('whatsapp', 18)}<span>WhatsApp</span></a>`
          : mostrarCotizador
            ? `<a class="btn btn-primario btn-chico encabezado-cta" href="#cotizador">${verboCotizar}</a>`
            : ''
      }
    </div>
  </header>`;

  /* ── Visual del héroe ── */
  const productosVisual = contenido.oferta.items.slice(0, 3);
  // Portada con foto (del negocio o de ambiente), ilustrada con los colores de la marca, o solo con sus colores.
  const portada = imagenes.portada;
  const modoHeroe: 'foto' | 'ilustrado' | 'colores' = portada ? 'foto' : imagenes.ilustrada ? 'ilustrado' : 'colores';
  // El giro que dio el dueño manda; su frase y lo que vende solo si el giro no dice nada.
  const giroTexto = [negocio.giro, negocio.frase, negocio.perfil?.queVende];
  const coloresArte = { fondo: c.tinte, primario: c.marca, secundario: c.profundo, acento: c.acento };
  const medidasAtrib = (x: { ancho: number | null; alto: number | null }) => (x.ancho && x.alto ? ` width="${Math.round(x.ancho)}" height="${Math.round(x.alto)}"` : '');
  // Lo principal de la foto no se corta al recortarla (en celular se ve solo una parte de lo ancho).
  const focoAtrib = (x: { foco?: number }) => (typeof x.foco === 'number' && x.foco !== 50 ? ` style="object-position:${Math.max(0, Math.min(100, Math.round(x.foco)))}% 50%"` : '');
  let visual: FormaEstilo['visual'] = forma.visual;
  if (visual === 'productos' && productosVisual.length < 2) visual = 'arco';
  if (visual === 'lista' && !mostrarCotizador) visual = 'arco';

  const selloHtml = iconoImgUrl || logoImgUrl
    ? `<img class="sello-img" src="${escaparAtributo((iconoImgUrl || logoImgUrl) as string)}" alt="">`
    : logoSvgLimpio
      ? `<span class="sello-svg" aria-hidden="true">${logoSvgLimpio}</span>`
      : `<span class="sello-monograma" aria-hidden="true">${escaparHtml(iniciales)}</span>`;

  // Con foto, cada familia compone su portada a su modo: a todo lo ancho con velo (cálido), dividida en diagonal
  // (empresa e industria) o enmarcada junto al texto, sobre su propio fondo (oficio, tienda y creativo).
  const fotoEnMarco = modoHeroe === 'foto' && portada !== null && (forma.estilo === 'oficio' || forma.estilo === 'tienda' || forma.estilo === 'creativo');

  let visualHtml = '';
  if (modoHeroe === 'foto') {
    visualHtml = fotoEnMarco && portada
      ? `<div class="visual-ilustracion visual-foto">
          <img class="ilustracion" src="${escaparAtributo(portada.src)}" alt="${escaparAtributo(portada.alt)}"${medidasAtrib(portada)}${focoAtrib(portada)} fetchpriority="high" decoding="async">
          <span class="vi-sello">${selloHtml}</span>
        </div>`
      : '';
  } else if (modoHeroe === 'ilustrado') {
    visualHtml = `<div class="visual-ilustracion">
          ${ilustracionSvg(giroTexto, coloresArte, forma.estilo === 'calido' ? 2 : 0, 960, 840)}
          <span class="vi-sello">${selloHtml}</span>
        </div>`;
  } else if (visual === 'arco') {
    const lema = kit.eslogan?.trim() || null;
    visualHtml = `<div class="visual-arco">
          <span class="arco-orbita" aria-hidden="true"></span>
          <div class="arco">
            <div class="arco-sello">${selloHtml}</div>
            <p class="arco-nombre">${escaparHtml(nombreNegocio)}</p>
            ${lema ? `<p class="arco-lema">“${escaparHtml(lema)}”</p>` : ''}
            ${
              calificacion
                ? `<p class="arco-estrellas" aria-label="${escaparAtributo(`${calificacion.calificacion!.toFixed(1)} de 5 en Google`)}">${icono('estrella_llena', 15).repeat(5)}<span>${escaparHtml(calificacion.calificacion!.toFixed(1))}</span></p>`
                : ciudad
                  ? `<p class="arco-ciudad">${icono('ubicacion', 15)}${escaparHtml(ciudad)}</p>`
                  : ''
            }
          </div>
          <span class="arco-punto arco-punto--1" aria-hidden="true"></span>
          <span class="arco-punto arco-punto--2" aria-hidden="true"></span>
        </div>`;
  } else if (visual === 'productos') {
    visualHtml = `<div class="visual-productos">
          ${productosVisual
            .map(
              (p, i) => `<div class="vp-tarjeta vp-tarjeta--${i + 1}">
              <span class="vp-inicial" aria-hidden="true">${escaparHtml(inicialesDe(p.nombre).slice(0, 1))}</span>
              <span class="vp-txt"><strong>${escaparHtml(p.nombre)}</strong><span>${p.precioConfirmado ? escaparHtml(p.precioConfirmado) : hablaDePedido ? 'Pídelo' : hablaDeInformes ? 'Pide informes' : 'Pregunta el precio'}</span></span>
            </div>`,
            )
            .join('')}
        </div>`;
  } else {
    const camposVisual = contenido.cotizador.campos.slice(0, 4);
    visualHtml = `<div class="visual-lista">
          <p class="vl-titulo">${icono('chispa', 18)}${hablaDePedido ? 'Para tu pedido solo necesitamos' : hablaDeInformes ? 'Para darte informes solo necesitamos' : hablaDeCita ? 'Para agendar tu cita solo necesitamos' : 'Para cotizarte solo necesitamos'}</p>
          <ol class="vl-pasos">
            ${camposVisual.map((campo, i) => `<li><span class="vl-num">${i + 1}</span><span>${escaparHtml(etiquetaCortaDe(campo))}</span></li>`).join('')}
          </ol>
          <a class="vl-enlace" href="#cotizador">${hablaDePedido ? 'Empezar mi pedido' : hablaDeInformes ? 'Pedir informes' : hablaDeCita ? 'Agendar mi cita' : 'Empezar mi cotización'} ${icono('flecha', 18)}</a>
        </div>`;
  }

  const fondoPortada = portada && !fotoEnMarco
    ? `<img class="heroe-fondo" src="${escaparAtributo(portada.src)}" alt="${escaparAtributo(portada.alt)}"${medidasAtrib(portada)}${focoAtrib(portada)} fetchpriority="high" decoding="async">
      <span class="heroe-velo" aria-hidden="true"></span>`
    : '';
  // Un título largo baja de tamaño para que ninguna palabra se parta ("acompañamient-o").
  const largoTitular = contenido.heroe.titular.trim().length;
  const claseTitular = largoTitular > 70 ? ' heroe--titulo-muy-largo' : largoTitular > 42 ? ' heroe--titulo-largo' : '';
  // Empresas e industria: en computadora, texto sobre su color profundo y la foto a la derecha con un corte en diagonal.
  const fotoDividida = modoHeroe === 'foto' && (forma.estilo === 'empresa' || forma.estilo === 'industrial');
  const heroeHtml = `<section id="inicio" class="heroe ${modoHeroe === 'foto' && !fotoEnMarco ? 'heroe--foto' : `heroe--${forma.heroe}`}${fotoDividida ? ' heroe--dividido' : ''}${modoHeroe === 'ilustrado' ? ' heroe--ilustrado' : ''}${fotoEnMarco ? ' heroe--marco' : ''}${claseTitular}">
      ${fondoPortada}
      <div class="contenedor heroe-malla">
        <div class="heroe-texto">
          ${etiquetaHeroe ? `<p class="ceja ceja--heroe">${escaparHtml(etiquetaHeroe)}</p>` : ''}
          <h1>${escaparHtml(contenido.heroe.titular)}</h1>
          <p class="heroe-sub">${escaparHtml(contenido.heroe.subtitulo)}</p>
          <div class="heroe-acciones" id="heroe-acciones">
            <a class="btn ${ctaEsWa ? 'btn-wa' : 'btn-heroe'}" href="${escaparAtributo(ctaHref)}"${ctaExterno ? ' target="_blank" rel="noopener noreferrer"' : ''}>${ctaEsWa ? icono('whatsapp') : ''}<span>${escaparHtml(textoCta)}</span>${ctaEsWa ? '' : icono('flecha', 18)}</a>
            ${
              ctaSecundario
                ? `<a class="btn btn-heroe-sec" href="${escaparAtributo(ctaSecundario.href)}" target="_blank" rel="noopener noreferrer">${icono('whatsapp', 18)}<span>${escaparHtml(ctaSecundario.texto)}</span></a>`
                : ''
            }
          </div>
          ${pruebas.length > 0 ? `<div class="pruebas">${pruebas.join('')}</div>` : ''}
        </div>
        ${visualHtml ? `<div class="heroe-visual">${visualHtml}</div>` : ''}
      </div>
    </section>
    ${
      borrador && imagenes.ambienteUsado.length > 0
        ? `<div class="contenedor"><p class="nota-dueno nota-dueno--fotos"><strong>Solo tú ves esta nota:</strong> las fotos son de muestra, de un banco de imágenes libre (su crédito va al pie). No son de tu negocio: mándame las tuyas en el chat y las pongo en su lugar.</p></div>`
        : ''
    }`;

  /* ── Qué hacemos (introducción + razones) ── */
  const puntos = contenido.queHacemos.puntos.slice(0, 4);
  const razonesHtml =
    puntos.length > 0
      ? `<ul class="razones">
          ${puntos
            .map(
              (p) => `<li class="razon revelar">
              <span class="razon-icono">${icono(ICONO_PUNTO[p.icono] ?? 'chispa', 22)}</span>
              <span><strong>${escaparHtml(p.titulo)}</strong><span>${escaparHtml(p.descripcion)}</span></span>
            </li>`,
            )
            .join('')}
        </ul>`
      : '';
  // Con imagen, "Nosotros" va en dos columnas con su foto (o ilustración) del lado contrario al texto de la portada.
  const figuraNosotros = imagenes.nosotros
    ? `<figure class="nosotros-figura revelar"><img src="${escaparAtributo(imagenes.nosotros.src)}" alt="${escaparAtributo(imagenes.nosotros.alt)}"${medidasAtrib(imagenes.nosotros)}${focoAtrib(imagenes.nosotros)} loading="lazy" decoding="async"></figure>`
    : imagenes.ilustrada
      ? `<figure class="nosotros-figura nosotros-figura--ilustrada revelar" aria-hidden="true">${ilustracionSvg(giroTexto, coloresArte, forma.estilo === 'calido' ? 0 : 2, 800, 880)}</figure>`
      : '';
  const queHacemosHtml = figuraNosotros
    ? `<section id="que-hacemos" class="seccion seccion--nosotros">
      <div class="contenedor nosotros">
        ${figuraNosotros}
        <div class="nosotros-texto">
          <div class="encabezado-sec revelar">
            <p class="ceja">Nosotros</p>
            <h2>${escaparHtml(contenido.queHacemos.titulo)}</h2>
            <p class="intro">${escaparHtml(contenido.queHacemos.introduccion)}</p>
          </div>
          ${razonesHtml}
        </div>
      </div>
    </section>`
    : `<section id="que-hacemos" class="seccion">
      <div class="contenedor dos-columnas">
        <div class="encabezado-sec revelar">
          <p class="ceja">Nosotros</p>
          <h2>${escaparHtml(contenido.queHacemos.titulo)}</h2>
          <p class="intro">${escaparHtml(contenido.queHacemos.introduccion)}</p>
        </div>
        ${razonesHtml}
      </div>
    </section>`;

  /* ── Productos o servicios ── */
  const botonItem = hablaDePedido ? 'Lo quiero' : hablaDeInformes ? 'Pedir informes' : hablaDeCita ? 'Agendar' : 'Cotizar esto';
  // Solo fotos del negocio que nombran ese producto (nunca una de ambiente): así la tarjeta enseña lo que vende.
  const fotosItems = forma.oferta === 'renglones' ? [] : fotosParaProductos(contenido.oferta.items.map((i) => i.nombre), fotos);
  const fotoItemHtml = (i: number) => {
    const f = fotosItems[i];
    return f
      ? `<div class="item-foto"><img src="${escaparAtributo(f.src)}" alt="${escaparAtributo(f.alt)}"${medidasAtrib({ ancho: f.ancho ?? null, alto: f.alto ?? null })} loading="lazy" decoding="async"></div>`
      : '';
  };
  // Sin foto suya, cada tarjeta lleva un ícono de su giro (dibujado aquí, con sus colores): más carácter que una letra.
  const iconosGiro = giroDe(...giroTexto).iconos;
  const iconoItem = (i: number, lado: number, clase: string) => {
    const nombre = iconosGiro[i % iconosGiro.length];
    return `<span class="${clase}" aria-hidden="true"><svg viewBox="0 0 120 120" width="${lado}" height="${lado}" focusable="false">${iconoSvg(nombre, { a: c.marcaTexto, b: c.acento })}</svg></span>`;
  };
  // Tapiz muy tenue con los íconos de su giro para el fondo del cotizador (un SVG propio, sin recursos de otros sitios).
  const patronGiro = (() => {
    const lugares = [
      [18, 22, -12],
      [150, 52, 10],
      [78, 152, -6],
    ];
    const piezas = iconosGiro
      .slice(0, 3)
      .map((n, i) => `<g transform="translate(${lugares[i][0]} ${lugares[i][1]}) rotate(${lugares[i][2]} 32 32) scale(0.55)">${iconoSvg(n, { a: c.marca, b: c.marca, mono: c.marca })}</g>`)
      .join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="260" viewBox="0 0 260 260"><g opacity="0.06">${piezas}</g></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  })();
  const ofertaHtml = mostrarOferta
    ? `<section id="servicios" class="seccion seccion--tinte">
      <div class="contenedor">
        <div class="encabezado-sec revelar">
          <p class="ceja">${escaparHtml(tituloOferta)}</p>
          <h2>${escaparHtml(contenido.oferta.titulo)}</h2>
          ${contenido.oferta.subtitulo ? `<p class="intro">${escaparHtml(contenido.oferta.subtitulo)}</p>` : ''}
        </div>
        <div class="oferta oferta--${forma.oferta} ${contenido.oferta.items.length === 1 ? 'oferta--uno' : ''}">
          ${contenido.oferta.items
            .map(
              (item, i) => `<article class="item revelar${fotosItems[i] ? ' item--foto' : ''}">
              ${fotosItems[i] ? fotoItemHtml(i) : forma.oferta === 'catalogo' ? `<div class="item-portada item-portada--${(i % 3) + 1}" aria-hidden="true">${iconoItem(i, 72, 'item-portada-icono')}</div>` : ''}
              ${forma.oferta === 'renglones' ? `<span class="item-num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>` : ''}
              <div class="item-cuerpo">
                ${!fotosItems[i] && forma.oferta === 'tarjetas' ? iconoItem(i, 30, 'item-icono') : ''}
                <div class="item-top">
                  <h3>${escaparHtml(item.nombre)}</h3>
                  ${item.etiqueta ? `<span class="item-etiqueta">${escaparHtml(item.etiqueta)}</span>` : ''}
                </div>
                ${item.descripcion ? `<p>${escaparHtml(item.descripcion)}</p>` : ''}
                <div class="item-pie">
                  ${item.precioConfirmado ? `<span class="item-precio">${escaparHtml(item.precioConfirmado)}</span>` : ''}
                  ${
                    mostrarCotizador
                      ? `<button type="button" class="item-cotizar" data-cotizar-item="${escaparAtributo(item.nombre)}" aria-label="${escaparAtributo(`${botonItem}: ${item.nombre}`)}">${botonItem} ${icono('flecha', 16)}</button>`
                      : ''
                  }
                </div>
              </div>
            </article>`,
            )
            .join('\n')}
        </div>
      </div>
    </section>`
    : '';

  /* ── Galería (solo fotos reales del negocio) ── */
  // Con portada de foto, las primeras ya se ven arriba: la galería sale cuando hay de sobra para lucirla.
  const galeriaHtml = (imagenes.portada?.delNegocio ? fotos.length >= 3 : fotos.length >= 1)
    ? `<section id="galeria" class="seccion">
      <div class="contenedor">
        <div class="encabezado-sec revelar">
          <p class="ceja">Galería</p>
          <h2>Nuestro trabajo</h2>
        </div>
        <div class="galeria">
          ${fotos.map((f) => `<figure><img src="${escaparAtributo(f.src)}" alt="${escaparAtributo(f.alt)}" loading="lazy" width="480" height="360"></figure>`).join('\n')}
        </div>
      </div>
    </section>`
    : '';

  /* ── Cotizador ── */
  const camposHtml = contenido.cotizador.campos
    .map((campo) => {
      const idDom = `campo-${escaparAtributo(slugSeguro(campo.id, 'campo'))}`;
      if (campo.tipoCampo === 'opciones' && campo.opciones.length > 0) {
        const botones = campo.opciones
          .map((op) => {
            const precioTxt =
              contenido.cotizador.mostrarEstimado && typeof op.precioConfirmadoNumero === 'number'
                ? ` · $${op.precioConfirmadoNumero.toLocaleString('es-MX')}`
                : '';
            return `<button type="button" class="chip" data-campo="${escaparAtributo(campo.id)}" data-valor="${escaparAtributo(op.valor)}" data-precio="${contenido.cotizador.mostrarEstimado && op.precioConfirmadoNumero != null ? op.precioConfirmadoNumero : ''}" aria-pressed="false">${escaparHtml(op.etiqueta)}${escaparHtml(precioTxt)}</button>`;
          })
          .join('');
        return `<div class="campo" role="group" aria-labelledby="${idDom}-lbl">
          <span class="campo-etiqueta" id="${idDom}-lbl">${escaparHtml(campo.etiqueta)}</span>
          <div class="chips">${botones}</div>
        </div>`;
      }
      const tipoInput = campo.tipoCampo === 'numero' ? 'number' : campo.tipoCampo === 'fecha' ? 'date' : 'text';
      const extra = campo.tipoCampo === 'numero' ? ' min="1" step="1" inputmode="numeric"' : campo.tipoCampo === 'texto' ? ' maxlength="160" autocomplete="off"' : '';
      return `<div class="campo">
        <label class="campo-etiqueta" for="${idDom}">${escaparHtml(campo.etiqueta)}</label>
        <input class="entrada" id="${idDom}" data-campo-entrada="${escaparAtributo(campo.id)}" type="${tipoInput}"${extra}${campo.placeholder ? ` placeholder="${escaparAtributo(campo.placeholder)}"` : ''}>
      </div>`;
    })
    .join('\n');

  const prefijo = contenido.cotizador.prefijoMensaje.trim();
  const saludo =
    hablaDeInformes && (!prefijo || /cotiza/i.test(prefijo))
      ? `Hola, ${nombreNegocio}. Me gustaría pedir informes:`
      : hablaDeCita && (!prefijo || /cotiza/i.test(prefijo))
        ? `Hola, ${nombreNegocio}. Me gustaría agendar una cita:`
        : prefijo || `Hola, ${nombreNegocio}. Me gustaría cotizar:`;
  const tituloCotizador =
    hablaDeInformes && /cotiza/i.test(contenido.cotizador.titulo)
      ? 'Pide informes en un minuto'
      : hablaDeCita && /cotiza/i.test(contenido.cotizador.titulo)
        ? 'Agenda tu cita en un minuto'
        : contenido.cotizador.titulo;
  const datosCotizador = {
    canal,
    /** Dirección base ya validada a la que se agrega el mensaje (solo WhatsApp o correo confirmados). */
    destino: canal === 'whatsapp' && whatsappNumero ? validarUrl(urlWhatsapp(whatsappNumero)) : canal === 'correo' ? correoHref : null,
    asunto: `${hablaDePedido ? 'Pedido' : hablaDeInformes ? 'Informes' : hablaDeCita ? 'Cita' : 'Cotización'} desde la página de ${nombreNegocio}`,
    saludo,
    mostrarEstimado: Boolean(contenido.cotizador.mostrarEstimado),
    campos: contenido.cotizador.campos.map((campo) => ({
      id: campo.id,
      corta: etiquetaCortaDe(campo),
      tipoCampo: campo.tipoCampo,
      opciones: campo.opciones.map((o) => ({ valor: o.valor, precio: contenido.cotizador.mostrarEstimado ? o.precioConfirmadoNumero : null })),
    })),
  };

  const redPrincipal = redes[0] ?? null;
  const textoEnviar = canal === 'whatsapp'
    ? contenido.cotizador.textoBoton && contenido.cotizador.textoBoton.length <= 24 ? contenido.cotizador.textoBoton : 'Enviar por WhatsApp'
    : canal === 'correo'
      ? 'Enviar por correo'
      : 'Copiar mi solicitud';
  const accionesCotizador = canal === 'whatsapp'
    ? `<a class="btn btn-wa btn-ancho" id="cotizador-enviar" href="${escaparAtributo(urlWaGeneral!)}" target="_blank" rel="noopener noreferrer">${icono('whatsapp')}<span>${escaparHtml(textoEnviar)}</span></a>
            <p class="nota-envio">Se abre WhatsApp con tu mensaje ya escrito. Tú decides si lo mandas.</p>`
    : canal === 'correo'
      ? `<a class="btn btn-primario btn-ancho" id="cotizador-enviar" href="${escaparAtributo(correoHref!)}">${icono('correo')}<span>Enviar por correo</span></a>
            <button type="button" class="btn btn-suave btn-ancho" id="cotizador-copiar">${icono('copiar')}<span>Copiar mi solicitud</span></button>
            <p class="nota-envio">Se abre tu correo con la solicitud ya escrita.</p>`
      : `<button type="button" class="btn btn-primario btn-ancho" id="cotizador-copiar">${icono('copiar')}<span>Copiar mi solicitud</span></button>
            <p class="nota-envio">${
              canal === 'telefono' && telefonoHref
                ? `Cópiala y mándala por mensaje o llámanos al <a href="${escaparAtributo(telefonoHref)}">${escaparHtml(formatearTelefonoVisible(contenido.contacto.telefono))}</a>.`
                : canal === 'redes' && redPrincipal
                  ? `Cópiala y pégala en un mensaje a nuestro <a href="${escaparAtributo(redPrincipal.href)}" target="_blank" rel="noopener noreferrer">${escaparHtml(redPrincipal.nombre)}</a>.`
                  : contenido.contacto.direccion
                    ? 'Guárdala en tu celular y muéstrala cuando nos visites.'
                    : borrador
                      ? 'Se copia completa, lista para pegar.'
                      : 'Guárdala: muy pronto podrás mandárnosla desde aquí mismo.'
            }</p>`;

  const notaDuenoCotizador = borrador && canal !== 'whatsapp'
    ? `<p class="nota-dueno"><strong>Solo tú ves esta nota:</strong> en cuanto nos pases tu WhatsApp, este botón mandará la solicitud directo a tu teléfono.</p>`
    : '';

  const pasos = [
    { t: 'Elige', d: 'Marca lo que necesitas.' },
    {
      t: 'Envía',
      d: canal === 'whatsapp' ? 'Sale por WhatsApp, ya escrito.' : canal === 'correo' ? 'Sale por correo, ya escrito.' : 'Copia tu mensaje listo.',
    },
    { t: 'Recibe', d: hablaDePedido ? 'Te confirmamos tu pedido.' : hablaDeInformes ? 'Te mandamos la información.' : hablaDeCita ? 'Te confirmamos día y hora.' : 'Te contestamos con tu cotización.' },
  ];

  const cotizadorHtml = mostrarCotizador
    ? `<section id="cotizador" class="seccion seccion--cotizador">
      <div class="contenedor">
        <div class="encabezado-sec encabezado-sec--centro revelar">
          <p class="ceja">${hablaDePedido ? 'Tu pedido' : hablaDeInformes ? 'Informes' : hablaDeCita ? 'Tu cita' : 'Cotizador'}</p>
          <h2>${escaparHtml(tituloCotizador)}</h2>
          <p class="intro">${escaparHtml(contenido.cotizador.subtitulo)}</p>
        </div>
        <ol class="pasos">
          ${pasos.map((p, i) => `<li><span class="paso-num">${i + 1}</span><span><strong>${p.t}</strong> ${escaparHtml(p.d)}</span></li>`).join('')}
        </ol>
        ${
          borrador
            ? `<p class="nota-dueno nota-prueba"><strong>Pruébalo como si fueras tu cliente:</strong> elige opciones y mira el mensaje que te llegaría.${
                contenido.cotizador.mostrarEstimado ? ' La referencia sale solo de los precios que tú nos diste.' : ' Sin tu lista de precios no mostramos montos: llega una solicitud y tú contestas con tu precio.'
              } Aquí nada se manda solo.</p>`
            : ''
        }
        <div class="cotizador">
          <form class="cotizador-campos" action="#" onsubmit="return false" aria-label="${hablaDePedido ? 'Opciones para tu pedido' : hablaDeInformes ? 'Opciones para pedir informes' : hablaDeCita ? 'Opciones para tu cita' : 'Opciones para tu cotización'}">
            ${camposHtml}
          </form>
          <aside class="cotizador-resumen" aria-label="Tu mensaje">
            <p class="resumen-titulo">Así se verá tu mensaje</p>
            <div class="burbuja ${canal === 'whatsapp' ? 'burbuja--wa' : ''}">
              <p class="burbuja-texto" id="cotizador-previo" aria-live="polite">${escaparHtml(saludo.replace(/:\s*$/, '.'))}</p>
              <span class="burbuja-hora" aria-hidden="true">${icono('check', 14)}${icono('check', 14)}</span>
            </div>
            ${
              // Sin precios confirmados no hay montos: el bloque ni siquiera va en la página.
              contenido.cotizador.mostrarEstimado
                ? `<div class="estimado" id="cotizador-estimado" hidden>
              <span class="estimado-nota">Referencia con nuestros precios</span>
              <span class="estimado-monto" id="cotizador-monto"></span>
              <span class="estimado-nota">El precio final se confirma contigo.</span>
            </div>`
                : ''
            }
            ${accionesCotizador}
            ${notaDuenoCotizador}
          </aside>
        </div>
      </div>
    </section>`
    : '';

  /* ── Reseñas reales ── */
  const resenasHtml = mostrarResenas
    ? `<section id="resenas" class="seccion">
      <div class="contenedor">
        <div class="encabezado-sec revelar">
          <p class="ceja">Opiniones reales</p>
          <h2>Lo que dicen nuestros clientes</h2>
        </div>
        <div class="resenas resenas--${Math.min(4, contenido.resenas.items.length + (calificacion ? 1 : 0))}">
          ${
            calificacion
              ? `<div class="resumen-resenas">
            <span class="nota-grande">${escaparHtml(calificacion.calificacion!.toFixed(1))}</span>
            <span class="estrellas" aria-label="${escaparAtributo(`${calificacion.calificacion!.toFixed(1)} de 5 estrellas`)}">${Array.from({ length: 5 }, (_, i) => icono(i < Math.round(calificacion.calificacion!) ? 'estrella_llena' : 'estrella', 20)).join('')}</span>
            <span class="resumen-detalle">${escaparHtml(String(calificacion.total))} reseñas en Google Maps</span>
            ${fuenteResenas ? `<a class="resumen-enlace" href="${escaparAtributo(fuenteResenas)}" target="_blank" rel="noopener noreferrer">Verlas todas ${icono('flecha', 16)}</a>` : ''}
          </div>`
              : ''
          }
          ${contenido.resenas.items
            .map((r) => {
              const n = r.estrellas != null ? Math.max(0, Math.min(5, Math.round(r.estrellas))) : null;
              const fuente = validarUrl(r.fuenteUrl ?? contenido.resenas.fuenteUrl);
              const cuando = fechaResena(r.fecha);
              return `<figure class="resena revelar">
              ${n != null ? `<span class="estrellas" aria-label="${n} de 5 estrellas">${icono('estrella_llena', 16).repeat(n)}</span>` : ''}
              <blockquote>${escaparHtml(r.texto)}</blockquote>
              <figcaption><strong>${escaparHtml(r.autor)}</strong><span>${fuente ? `<a href="${escaparAtributo(fuente)}" target="_blank" rel="noopener noreferrer">Google Maps</a>` : 'Google Maps'}${cuando ? ` · ${escaparHtml(cuando)}` : ''}</span></figcaption>
            </figure>`;
            })
            .join('\n')}
        </div>
      </div>
    </section>`
    : '';

  /* ── Preguntas frecuentes ── */
  const faqHtml = mostrarFaq
    ? `<section id="preguntas" class="seccion seccion--tinte">
      <div class="contenedor dos-columnas dos-columnas--faq">
        <div class="encabezado-sec revelar">
          <p class="ceja">Dudas comunes</p>
          <h2>${escaparHtml(contenido.preguntasFrecuentes.titulo)}</h2>
        </div>
        <div class="faq">
          ${contenido.preguntasFrecuentes.items
            .map(
              (f) => `<details class="faq-item">
              <summary><span>${escaparHtml(f.pregunta)}</span><span class="faq-mas" aria-hidden="true"></span></summary>
              <p>${escaparHtml(f.respuesta)}</p>
            </details>`,
            )
            .join('\n')}
        </div>
      </div>
    </section>`
    : '';

  /* ── Contacto ── */
  const filasContacto: string[] = [];
  if (urlWaGeneral && whatsappNumero) {
    filasContacto.push(`<li><span class="dato-icono dato-icono--wa">${icono('whatsapp')}</span><span><span class="dato-etq">WhatsApp</span><a href="${escaparAtributo(urlWaGeneral)}" target="_blank" rel="noopener noreferrer">${escaparHtml(formatearTelefonoVisible(whatsappNumero))}</a></span></li>`);
  }
  if (telefonoHref && contenido.contacto.telefono) {
    filasContacto.push(`<li><span class="dato-icono">${icono('telefono')}</span><span><span class="dato-etq">Teléfono</span><a href="${escaparAtributo(telefonoHref)}">${escaparHtml(formatearTelefonoVisible(contenido.contacto.telefono))}</a></span></li>`);
  }
  if (correoHref && contenido.contacto.correo) {
    filasContacto.push(`<li><span class="dato-icono">${icono('correo')}</span><span><span class="dato-etq">Correo</span><a href="${escaparAtributo(correoHref)}">${escaparHtml(contenido.contacto.correo)}</a></span></li>`);
  }
  // Sin el mapa ("quita el mapa"), la dirección confirmada sigue a la vista como un dato más.
  const urlComoLlegar = contenido.contacto.direccion && !mostrarMapa ? validarUrl(contenido.contacto.urlMapa) : null;
  if (contenido.contacto.direccion && !mostrarMapa) {
    filasContacto.push(`<li><span class="dato-icono">${icono('ubicacion')}</span><span><span class="dato-etq">Dirección</span>${
      urlComoLlegar
        ? `<a href="${escaparAtributo(urlComoLlegar)}" target="_blank" rel="noopener noreferrer">${escaparHtml(contenido.contacto.direccion)}</a>`
        : `<span>${escaparHtml(contenido.contacto.direccion)}</span>`
    }</span></li>`);
  }
  if (contenido.contacto.horario.length > 0) {
    filasContacto.push(`<li><span class="dato-icono">${icono('reloj')}</span><span><span class="dato-etq">Horario</span><span class="horario">${contenido.contacto.horario.map((h) => `<span>${escaparHtml(h)}</span>`).join('')}</span></span></li>`);
  }
  const redesHtml = redes.length > 0
    ? `<div class="redes">
          ${redes
            .map(
              (r) =>
                `<a class="red" href="${escaparAtributo(r.href)}" target="_blank" rel="noopener noreferrer">${icono(iconoDeRed(r.tipo), 18)}<span>${escaparHtml(r.nombre)}${usuarioVisible(r.usuario) ? ` <span class="red-usuario">@${escaparHtml(usuarioVisible(r.usuario) as string)}</span>` : ''}</span></a>`,
            )
            .join('')}
        </div>`
    : '';

  const mapaSvg = `<svg viewBox="0 0 400 170" width="100%" height="170" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <rect width="400" height="170" fill="${c.tinte}"/>
      <path d="M-10 46 C 90 30, 170 64, 410 34" stroke="${c.superficie}" stroke-width="14" fill="none"/>
      <path d="M-10 128 C 120 110, 260 150, 410 118" stroke="${c.superficie}" stroke-width="10" fill="none"/>
      <path d="M96 -10 C 104 60, 84 120, 112 180" stroke="${c.superficie}" stroke-width="9" fill="none"/>
      <path d="M300 -10 C 286 70, 318 110, 296 180" stroke="${c.superficie}" stroke-width="12" fill="none"/>
      <rect x="128" y="62" width="44" height="34" rx="6" fill="${hexARgba(c.marca, 0.12)}"/>
      <rect x="236" y="74" width="36" height="28" rx="6" fill="${hexARgba(c.acento, 0.18)}"/>
      <circle cx="204" cy="84" r="30" fill="${hexARgba(c.marca, 0.16)}"/>
      <path d="M204 56c-11 0-19 8.4-19 18.6C185 89 204 106 204 106s19-17 19-31.4C223 64.4 215 56 204 56Z" fill="${c.boton}"/>
      <circle cx="204" cy="74" r="7" fill="${c.sobreBoton}"/>
    </svg>`;

  const cierreAcciones = [
    urlWaGeneral ? botonWa('Escríbenos por WhatsApp', 'btn-cierre') : '',
    !urlWaGeneral && mostrarCotizador ? `<a class="btn btn-cierre-claro" href="#cotizador">${escaparHtml(textoCta)}</a>` : '',
    telefonoHref && contenido.contacto.telefono ? `<a class="btn btn-cierre-linea" href="${escaparAtributo(telefonoHref)}">${icono('telefono', 18)}<span>Llamar</span></a>` : '',
  ].filter(Boolean);

  const hayDatosContacto = filasContacto.length > 0 || redes.length > 0 || mostrarMapa;
  // El cierre lleva de fondo la tercera foto (o una ilustración oscura de la marca), con un velo para leer bien.
  const fondoCierre = imagenes.cierre
    ? `<img class="cierre-fondo" src="${escaparAtributo(imagenes.cierre.src)}" alt=""${medidasAtrib(imagenes.cierre)}${focoAtrib(imagenes.cierre)} loading="lazy" decoding="async"><span class="cierre-velo" aria-hidden="true"></span>`
    : imagenes.ilustrada
      ? `<span class="cierre-arte" aria-hidden="true">${ilustracionSvg(giroTexto, coloresArte, 3, 1200, 520)}</span><span class="cierre-velo" aria-hidden="true"></span>`
      : '';
  const contactoHtml = `<section id="contacto" class="seccion seccion--contacto">
      <div class="contenedor">
        <div class="cierre revelar${fondoCierre ? ' cierre--imagen' : ''}">
          ${fondoCierre}
          <div>
            <h2>${escaparHtml(contenido.contacto.titulo)}</h2>
            <p>${escaparHtml(contenido.contacto.textoInvitacion)}</p>
          </div>
          ${cierreAcciones.length > 0 ? `<div class="cierre-acciones">${cierreAcciones.join('')}</div>` : ''}
        </div>
        ${
          hayDatosContacto
            ? `<div class="contacto ${mostrarMapa && (filasContacto.length > 0 || redes.length > 0) ? 'contacto--dos' : ''}">
          ${
            filasContacto.length > 0 || redes.length > 0
              ? `<div class="tarjeta-contacto">
            <h3>Contacto</h3>
            ${filasContacto.length > 0 ? `<ul class="datos">${filasContacto.join('')}</ul>` : ''}
            ${redes.length > 0 ? `<p class="dato-etq dato-etq--redes">Síguenos</p>${redesHtml}` : ''}
          </div>`
              : ''
          }
          ${
            mostrarMapa && contenido.contacto.direccion
              ? `<div class="tarjeta-mapa">
            <div class="mapa">${mapaSvg}</div>
            <div class="mapa-cuerpo">
              <h3>Dónde estamos</h3>
              <p>${escaparHtml(contenido.contacto.direccion)}</p>
              ${urlMapa ? `<a class="btn btn-suave btn-chico" href="${escaparAtributo(urlMapa)}" target="_blank" rel="noopener noreferrer">${icono('ubicacion', 18)}<span>Cómo llegar</span></a>` : ''}
            </div>
          </div>`
              : ''
          }
        </div>`
            : ''
        }
      </div>
    </section>`;

  /* ── Pie ── */
  // Aviso de privacidad (H-41): la nota de "borrador, revísalo con tu asesor" es para el dueño, así que solo
  // sale en su vista previa. Publicada (o descargada para subirla), sus clientes ven el aviso a secas.
  const tituloPrivacidad = borrador
    ? contenido.avisoPrivacidad.titulo
    : contenido.avisoPrivacidad.titulo.replace(/\s*\(borrador\)\s*$/i, '').trim() || 'Aviso de privacidad';
  const parrafoPrivacidad = (p: string) => {
    // "1. Quién es responsable de tus datos: …" → el encabezado en negritas.
    const m = /^(\d+\.\s+[^:.]{3,70}):\s+(.+)$/s.exec(p);
    return m ? `<p><strong>${escaparHtml(m[1])}.</strong> ${escaparHtml(m[2])}</p>` : `<p>${escaparHtml(p)}</p>`;
  };
  // Fotos ajenas: "Imágenes ilustrativas" con el crédito de cada una (autor, licencia y enlace a su fuente).
  const creditosHtml =
    imagenes.ambienteUsado.length > 0
      ? `<p class="pie-creditos"><strong>Imágenes ilustrativas.</strong> ${imagenes.ambienteUsado
          .map((a) => {
            const fuente = validarUrl(a.credito.fuenteUrl);
            const licencia = validarUrl(a.credito.licenciaUrl);
            const titulo = `«${escaparHtml(a.credito.titulo)}»`;
            return `<span class="credito">${fuente ? `<a href="${escaparAtributo(fuente)}" target="_blank" rel="noopener noreferrer">${titulo}</a>` : titulo}, de ${escaparHtml(a.credito.autor)} · ${
              licencia ? `<a href="${escaparAtributo(licencia)}" target="_blank" rel="noopener noreferrer license">${escaparHtml(a.credito.licencia)}</a>` : escaparHtml(a.credito.licencia)
            } · ${escaparHtml(a.credito.catalogo)}</span>`;
          })
          .join('<span aria-hidden="true"> · </span>')}</p>`
      : '';
  const pieHtml = `<footer class="pie">
    <div class="contenedor">
      <div class="pie-fila">
        <div>
          <p class="pie-nombre">${escaparHtml(nombreNegocio)}</p>
          <p class="pie-sub">${ciudad ? `${escaparHtml(ciudad)} · ` : ''}© ${new Date().getFullYear()}</p>
        </div>
        <p class="pie-credito">Hecho con DeskANT · Punto Empresarios Club</p>
      </div>
      ${creditosHtml}
      <details class="privacidad" id="aviso-privacidad">
        <summary>${escaparHtml(tituloPrivacidad)}</summary>
        <div class="privacidad-cuerpo">
          ${borrador ? `<p class="privacidad-nota"><strong>Solo tú ves esta nota:</strong> ${escaparHtml(contenido.avisoPrivacidad.notaBorrador)}</p>` : ''}
          ${contenido.avisoPrivacidad.parrafos.map(parrafoPrivacidad).join('')}
        </div>
      </details>
    </div>
  </footer>`;

  /* ── Barra de acción en celular (aparece al bajar) ── */
  const barraHtml = mostrarCotizador || urlWaGeneral || telefonoHref
    ? `<div class="barra-movil" id="barra-movil">
      ${mostrarCotizador ? `<a class="btn btn-primario" href="#cotizador">${escaparHtml(textoCta.length <= 22 ? textoCta : verboCotizar)}</a>` : ''}
      ${
        urlWaGeneral
          ? `<a class="btn btn-wa ${mostrarCotizador ? 'btn-cuadro' : ''}" href="${escaparAtributo(urlWaGeneral)}" target="_blank" rel="noopener noreferrer" aria-label="Escribir por WhatsApp a ${escaparAtributo(nombreNegocio)}">${icono('whatsapp', 22)}${mostrarCotizador ? '' : '<span>Escribir por WhatsApp</span>'}</a>`
          : telefonoHref
            ? `<a class="btn btn-suave ${mostrarCotizador ? 'btn-cuadro' : ''}" href="${escaparAtributo(telefonoHref)}" aria-label="Llamar a ${escaparAtributo(nombreNegocio)}">${icono('telefono', 22)}${mostrarCotizador ? '' : '<span>Llamar</span>'}</a>`
            : ''
      }
    </div>`
    : '';

  /* ═══════════ Estilos ═══════════ */
  const sobreHeroe = forma.heroe === 'solido' ? c.sobreBoton : forma.heroe === 'oscuro' ? c.sobreProfundo : c.texto;
  const subHeroe = forma.heroe === 'solido' ? c.sobreBoton : forma.heroe === 'oscuro' ? c.sobreProfundoSuave : c.textoSuave;
  const fondoHeroe = forma.heroe === 'solido' ? c.boton : forma.heroe === 'oscuro' ? c.profundo : c.fondo;
  const cejaHeroe = forma.heroe === 'oscuro' ? c.acentoSobreProfundo : forma.heroe === 'solido' ? c.sobreBoton : c.marcaTexto;
  const ctaFondo = forma.heroe === 'solido' ? '#FFFFFF' : forma.heroe === 'oscuro' ? c.botonSobreProfundo : c.boton;
  const ctaTexto = forma.heroe === 'solido' ? asegurarContraste(c.marca, '#FFFFFF', 4.6) : forma.heroe === 'oscuro' ? c.textoBotonSobreProfundo : c.sobreBoton;
  const pesoT = fuentes.pesoTitulos;
  const titulosMayus = forma.estilo === 'industrial' && /oswald|bebas/i.test(kit.tipografias.titulos);

  const css = `
${cssFuentes}
:root{
  --marca:${c.marca};--boton:${c.boton};--sobre-boton:${c.sobreBoton};--acento:${c.acento};--acento-texto:${c.acentoTexto};
  --marca-texto:${c.marcaTexto};--fondo:${c.fondo};--superficie:${c.superficie};--texto:${c.texto};--suave:${c.textoSuave};
  --tinte:${c.tinte};--tinte-acento:${c.tinteAcento};--borde:${c.borde};--borde-marca:${c.bordeMarca};
  --profundo:${c.profundo};--sobre-profundo:${c.sobreProfundo};--sobre-profundo-suave:${c.sobreProfundoSuave};
  --r:${forma.radio}px;--rb:${forma.radioBoton}px;--rc:${forma.radioChip}px;
  --f-t:${fuentes.pilaTitulos};--f-c:${fuentes.pilaCuerpo};
  --sombra:0 1px 2px ${hexARgba(c.texto, 0.05)},0 8px 24px ${hexARgba(c.texto, 0.07)};
}
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;font-family:var(--f-c);background:var(--fondo);color:var(--texto);line-height:1.6;font-size:16px;overflow-x:hidden;-webkit-font-smoothing:antialiased}
img{max-width:100%;height:auto;display:block}
a{color:var(--marca-texto);text-underline-offset:3px;text-decoration-thickness:1.5px}
:focus-visible{outline:3px solid var(--acento);outline-offset:3px}
h1,h2,h3{font-family:var(--f-t);font-weight:${pesoT};line-height:1.12;margin:0;letter-spacing:-0.015em;color:inherit;overflow-wrap:break-word;hyphens:auto;text-wrap:balance}
${titulosMayus ? 'h1,h2{text-transform:uppercase;letter-spacing:0.01em}' : ''}
p{margin:0}
section{scroll-margin-top:72px}
.contenedor{width:100%;max-width:1120px;margin:0 auto;padding:0 20px}
.saltar{position:fixed;left:12px;top:8px;transform:translateY(-220%);background:var(--boton);color:var(--sobre-boton);padding:10px 16px;border-radius:8px;z-index:100;text-decoration:none;font-weight:700}
.saltar:focus{transform:none}

/* Cinta de borrador */
.cinta{background:#1F2937;color:#FFFBEB;font-size:13px;font-weight:600;text-align:center;padding:9px 14px;border-bottom:2px solid #F59E0B;line-height:1.4}
.cinta::before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:#F59E0B;margin-right:8px;vertical-align:middle}
.nota-prueba{max-width:980px;margin:0 auto 16px}
.nota-dueno{margin-top:14px;padding:12px 14px;border:1.5px dashed #D97706;border-radius:12px;background:#FFFBEB;color:#78350F;font-size:13.5px;line-height:1.5}

/* Encabezado */
.encabezado{position:sticky;top:0;z-index:40;background:${hexARgba(c.fondo, 0.92)};backdrop-filter:saturate(1.4) blur(12px);-webkit-backdrop-filter:saturate(1.4) blur(12px);border-bottom:1px solid var(--borde)}
.encabezado-fila{display:flex;align-items:center;gap:16px;min-height:64px}
.marca{display:inline-flex;align-items:center;gap:10px;text-decoration:none;color:var(--texto);min-height:44px;min-width:0;flex:1 1 auto}
.marca-img{height:40px;width:auto;max-width:170px;object-fit:contain}
.marca-icono{width:40px;height:40px;object-fit:contain;flex-shrink:0}
.marca-svg{display:inline-flex;height:40px;max-width:170px}
.marca-svg svg{height:100%;width:auto;max-width:170px}
.marca-monograma{width:38px;height:38px;border-radius:${Math.min(forma.radio, 12)}px;background:var(--boton);color:var(--sobre-boton);display:inline-flex;align-items:center;justify-content:center;font-family:var(--f-t);font-weight:${pesoT};font-size:16px;flex-shrink:0;letter-spacing:0}
.marca-nombre{font-family:var(--f-t);font-weight:${pesoT};font-size:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.nav{display:none;align-items:center;gap:2px}
.nav-enlace{text-decoration:none;color:var(--texto);font-size:14.5px;font-weight:600;padding:10px 12px;border-radius:10px;min-height:44px;display:inline-flex;align-items:center}
.nav-enlace:hover{background:var(--tinte)}
.encabezado-cta{flex-shrink:0}

/* Botones */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:50px;padding:12px 22px;border-radius:var(--rb);font-family:var(--f-c);font-size:16px;font-weight:700;line-height:1.2;text-decoration:none;cursor:pointer;border:2px solid transparent;transition:transform .12s ease,filter .15s ease,background .15s ease;text-align:center}
.btn:active{transform:scale(.985)}
.btn:hover{filter:brightness(.96)}
.btn-chico{min-height:44px;padding:8px 16px;font-size:14.5px}
.btn-ancho{width:100%}
.btn-primario{background:var(--boton);color:var(--sobre-boton)}
.btn-suave{background:var(--superficie);color:var(--texto);border-color:var(--borde-marca)}
.btn-wa{background:#128C4A;color:#FFFFFF}
.btn-cuadro{flex:0 0 52px;width:52px;padding:0}

/* Héroe */
.heroe{position:relative;overflow:hidden;background:${fondoHeroe};color:${sobreHeroe};padding:36px 0 44px}
.heroe--suave{background:radial-gradient(120% 70% at 100% 0%, ${c.tinteAcento} 0%, transparent 60%),radial-gradient(90% 60% at 0% 100%, ${c.tinte} 0%, transparent 70%),${c.fondo}}
.heroe--puntos{background-color:${c.fondo};background-image:radial-gradient(${hexARgba(c.marca, 0.16)} 1.2px, transparent 1.4px),linear-gradient(160deg, ${c.tinte} 0%, ${c.fondo} 60%);background-size:20px 20px,100% 100%}
.heroe--oscuro{background:radial-gradient(70% 90% at 95% 10%, ${hexARgba(c.marca, 0.42)} 0%, transparent 60%),linear-gradient(${hexARgba('#FFFFFF', 0.045)} 1px, transparent 1px) 0 0/100% 32px,linear-gradient(90deg, ${hexARgba('#FFFFFF', 0.045)} 1px, transparent 1px) 0 0/32px 100%,${c.profundo}}
.heroe--solido{background:radial-gradient(90% 80% at 100% 0%, ${hexARgba('#FFFFFF', 0.16)} 0%, transparent 55%),${c.boton}}
.heroe-malla{display:grid;grid-template-columns:minmax(0,1fr);gap:32px;align-items:center}
.ceja{font-size:13px;font-weight:700;color:var(--marca-texto);margin:0 0 12px;display:inline-flex;align-items:center;gap:8px}
${
  forma.ceja === 'pildora'
    ? `.ceja{padding:6px 14px;border-radius:999px;background:var(--superficie);border:1px solid var(--borde-marca)}`
    : forma.ceja === 'mayusculas'
      ? `.ceja{text-transform:uppercase;letter-spacing:.12em;font-size:12px}.ceja::before{content:"";width:22px;height:2px;background:currentColor}`
      : `.ceja::before{content:"";width:18px;height:3px;border-radius:2px;background:var(--acento)}`
}
.ceja--heroe{color:${cejaHeroe};${forma.heroe === 'solido' || forma.heroe === 'oscuro' ? 'background:transparent;border-color:' + hexARgba(sobreHeroe, 0.35) + ';' : ''}}
.heroe h1{font-size:clamp(34px, 9vw, 60px);line-height:1.06;letter-spacing:-0.025em;margin-bottom:16px}
.heroe-sub{font-size:clamp(17px, 4.4vw, 20px);line-height:1.55;color:${subHeroe};max-width:46ch;margin-bottom:26px}
.heroe-acciones{display:flex;flex-direction:column;gap:12px}
.btn-heroe{background:${ctaFondo};color:${ctaTexto};min-height:54px;font-size:17px;box-shadow:0 10px 24px ${hexARgba(forma.heroe === 'suave' || forma.heroe === 'puntos' ? c.boton : '#000000', 0.22)}}
.btn-heroe-sec{background:transparent;color:${sobreHeroe};border-color:${hexARgba(sobreHeroe, forma.heroe === 'suave' || forma.heroe === 'puntos' ? 0.22 : 0.45)}}
.pruebas{display:flex;flex-wrap:wrap;gap:8px 18px;margin-top:22px}
.prueba{display:inline-flex;align-items:center;gap:7px;font-size:14px;color:${subHeroe}}
.prueba strong{color:${sobreHeroe}}
.prueba svg{color:${forma.heroe === 'oscuro' ? c.acentoSobreProfundo : forma.heroe === 'solido' ? sobreHeroe : '#D97706'}}
.heroe-visual{position:relative}

/* Visual: arco (cálido) */
.visual-arco{position:relative;max-width:290px;margin:0 auto;padding:14px}
.arco{position:relative;z-index:1;border-radius:999px 999px var(--r) var(--r);background:linear-gradient(170deg, var(--superficie) 0%, ${c.tinte} 100%);border:1px solid var(--borde-marca);box-shadow:0 24px 48px ${hexARgba(c.marca, 0.16)};padding:44px 22px 26px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px}
.arco::after{content:"";position:absolute;inset:10px;border-radius:999px 999px calc(var(--r) - 6px) calc(var(--r) - 6px);border:1px solid ${hexARgba(c.acento, 0.55)};pointer-events:none}
.arco-sello{width:88px;height:88px;border-radius:50%;background:var(--boton);color:var(--sobre-boton);display:flex;align-items:center;justify-content:center;box-shadow:0 10px 22px ${hexARgba(c.boton, 0.3)};overflow:hidden}
.sello-monograma{font-family:var(--f-t);font-weight:${pesoT};font-size:38px;letter-spacing:0}
.sello-img,.sello-svg{width:100%;height:100%;object-fit:contain;background:#FFFFFF;padding:14px;display:flex;align-items:center;justify-content:center}
.sello-svg svg{width:100%;height:auto}
.arco-nombre{font-family:var(--f-t);font-weight:${pesoT};font-size:24px;line-height:1.15;color:var(--texto);margin-top:6px;overflow-wrap:anywhere}
.arco-lema{font-size:15px;color:var(--suave);font-style:italic;max-width:24ch}
.arco-estrellas,.arco-ciudad{display:inline-flex;align-items:center;gap:3px;color:#D97706;font-weight:700;font-size:14px}
.arco-estrellas span{color:var(--texto);margin-left:6px}
.arco-ciudad{color:var(--suave);gap:6px}
.arco-orbita{position:absolute;right:-6px;top:-4px;width:120px;height:120px;border-radius:50%;border:1.5px solid ${hexARgba(c.acento, 0.6)}}
.arco-punto{position:absolute;border-radius:50%;z-index:2}
.arco-punto--1{width:22px;height:22px;background:var(--acento);left:8px;top:38%}
.arco-punto--2{width:12px;height:12px;background:var(--boton);right:14px;bottom:18%}

/* Visual: productos */
.visual-productos{display:grid;gap:12px;max-width:380px;margin:0 auto}
.vp-tarjeta{display:flex;align-items:center;gap:14px;background:var(--superficie);border:1px solid var(--borde);border-radius:var(--r);padding:14px 16px;box-shadow:var(--sombra)}
.vp-tarjeta--2{margin-left:22px}
.vp-tarjeta--3{margin-left:44px}
.vp-inicial{width:46px;height:46px;flex-shrink:0;border-radius:calc(var(--r) - 4px);display:flex;align-items:center;justify-content:center;font-family:var(--f-t);font-weight:${pesoT};font-size:20px;background:var(--boton);color:var(--sobre-boton)}
.vp-tarjeta--2 .vp-inicial{background:${c.tinteAcento};color:${asegurarContraste(c.acento, c.tinteAcento, 4.6)}}
.vp-tarjeta--3 .vp-inicial{background:${c.tinte};color:var(--marca-texto)}
.vp-txt{display:flex;flex-direction:column;min-width:0}
.vp-txt strong{font-size:15px;line-height:1.3;color:var(--texto)}
.vp-txt span{font-size:13.5px;color:var(--suave)}

/* Visual: lista para cotizar */
.visual-lista{background:var(--superficie);color:var(--texto);border-radius:var(--r);padding:22px;box-shadow:0 24px 50px ${hexARgba('#000000', 0.18)};max-width:400px;margin:0 auto;border:1px solid var(--borde)}
.vl-titulo{display:flex;align-items:center;gap:8px;font-weight:700;font-size:15px;color:var(--marca-texto);margin-bottom:14px}
.vl-pasos{list-style:none;margin:0 0 16px;padding:0;display:grid;gap:8px}
.vl-pasos li{display:flex;align-items:center;gap:12px;padding:11px 12px;border-radius:calc(var(--r) - 2px);background:var(--fondo);border:1px solid var(--borde);font-weight:600;font-size:15px}
.vl-num{width:28px;height:28px;flex-shrink:0;border-radius:50%;background:var(--boton);color:var(--sobre-boton);display:inline-flex;align-items:center;justify-content:center;font-size:13px;font-weight:800}
.vl-enlace{display:inline-flex;align-items:center;gap:6px;font-weight:700;text-decoration:none;min-height:44px}

/* Portada con foto (del negocio o de ambiente): la foto a todo lo ancho y un velo del color profundo de la marca */
.heroe--foto{background:${c.profundo};color:#FFFFFF;display:flex;align-items:flex-end;min-height:min(680px, 84svh);padding:120px 0 40px;isolation:isolate}
.heroe-fondo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2;background:${c.profundo};color:transparent}
.heroe-velo{position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg, ${hexARgba(c.profundo, 0.1)} 0%, ${hexARgba(c.profundo, 0.45)} 38%, ${hexARgba(c.profundo, 0.9)} 72%, ${hexARgba(c.profundo, 0.96)} 100%)}
.heroe--foto .heroe-malla{width:100%;grid-template-columns:minmax(0,1fr)}
.heroe--foto .heroe-texto{max-width:700px}
.heroe--titulo-largo h1{font-size:clamp(30px, 8vw, 50px)}
.heroe--titulo-muy-largo h1{font-size:clamp(27px, 7vw, 44px)}
.heroe--foto h1{color:#FFFFFF;text-shadow:0 2px 24px ${hexARgba('#000000', 0.25)}}
.heroe--foto .heroe-sub{color:${hexARgba('#FFFFFF', 0.9)}}
.heroe--foto .ceja--heroe{color:#FFFFFF;background:${hexARgba('#000000', 0.22)};border-color:${hexARgba('#FFFFFF', 0.4)};backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.heroe--foto .ceja--heroe::before{background:${c.acentoSobreProfundo}}
.heroe--foto .btn-heroe{background:${c.botonSobreProfundo};color:${c.textoBotonSobreProfundo};box-shadow:0 12px 28px ${hexARgba('#000000', 0.3)}}
.heroe--foto .btn-heroe-sec{color:#FFFFFF;border-color:${hexARgba('#FFFFFF', 0.55)};background:${hexARgba('#000000', 0.18)}}
.heroe--foto .prueba{color:${hexARgba('#FFFFFF', 0.86)}}
.heroe--foto .prueba strong{color:#FFFFFF}
.heroe--foto .prueba svg{color:${c.acentoSobreProfundo}}
.nota-dueno--fotos{margin:16px auto 0;max-width:980px}

/* Portada ilustrada: dibujo propio con los colores de la marca */
.visual-ilustracion{position:relative;max-width:520px;margin:0 auto}
.visual-ilustracion .ilustracion{display:block;width:100%;height:auto;aspect-ratio:8/7;border-radius:${forma.estilo === 'calido' ? `999px 999px var(--r) var(--r)` : 'var(--r)'};box-shadow:0 28px 56px ${hexARgba(c.marca, 0.2)};background:${c.tinte}}
.vi-sello{position:absolute;left:-6px;bottom:-14px;width:84px;height:84px;border-radius:50%;background:var(--boton);color:var(--sobre-boton);display:flex;align-items:center;justify-content:center;border:4px solid var(--fondo);box-shadow:0 10px 24px ${hexARgba(c.texto, 0.18)};overflow:hidden}
.vi-sello .sello-monograma{font-size:30px}
.heroe--ilustrado .heroe-malla,.heroe--marco .heroe-malla{gap:40px}
.visual-foto .ilustracion{object-fit:cover;color:transparent}

/* Nosotros con foto o ilustración */
.nosotros{display:grid;gap:28px;align-items:center}
.nosotros-figura{margin:0;border-radius:var(--r);overflow:hidden;background:var(--tinte);box-shadow:0 22px 48px ${hexARgba(c.texto, 0.14)};position:relative}
.nosotros-figura img,.nosotros-figura .ilustracion{display:block;width:100%;height:auto;aspect-ratio:16/11;object-fit:cover;color:transparent}
.nosotros-figura::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 1px ${hexARgba('#000000', 0.08)};pointer-events:none}
.nosotros-texto{display:grid;gap:22px}
.nosotros-texto .encabezado-sec{margin-bottom:0}

/* Ícono del giro en las tarjetas sin foto */
.item-icono{width:52px;height:52px;flex-shrink:0;border-radius:${Math.max(10, forma.radio - 6)}px;background:var(--tinte);display:inline-flex;align-items:center;justify-content:center}
.item-portada-icono{display:inline-flex;align-items:center;justify-content:center;width:104px;height:104px;border-radius:50%;background:${hexARgba('#FFFFFF', 0.75)};box-shadow:0 10px 24px ${hexARgba(c.texto, 0.08)}}
.oferta--catalogo .item-portada{height:150px;background:linear-gradient(135deg, ${c.tinte}, ${c.tinteAcento})}
.oferta--catalogo .item-portada--2{background:linear-gradient(135deg, ${c.tinteAcento}, ${c.fondo})}
.oferta--catalogo .item-portada--3{background:linear-gradient(135deg, ${c.fondo}, ${c.tinte})}

/* Tarjetas con la foto del negocio */
.item-foto{aspect-ratio:4/3;overflow:hidden;background:var(--tinte)}
.item-foto img{width:100%;height:100%;object-fit:cover;color:transparent;transition:transform .4s ease}
.oferta--tarjetas .item--foto .item-cuerpo{border-top:0}

/* Cierre con imagen de fondo */
.cierre--imagen{isolation:isolate;background:${c.profundo}}
.cierre--imagen::after{display:none}
.cierre.cierre--imagen > .cierre-fondo,.cierre.cierre--imagen > .cierre-arte{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0;color:transparent}
.cierre-arte .ilustracion{width:100%;height:100%;display:block}
.cierre.cierre--imagen > .cierre-velo{position:absolute;inset:0;z-index:0;background:linear-gradient(100deg, ${hexARgba(c.profundo, 0.9)} 0%, ${hexARgba(c.profundo, 0.74)} 50%, ${hexARgba(c.profundo, 0.42)} 100%)}
.cierre--imagen > div{position:relative;z-index:1}

/* Créditos de las fotos de ambiente */
.pie-creditos{margin-top:16px;font-size:12.5px;line-height:1.6;color:${c.sobreProfundoSuave}}
.pie-creditos strong{color:#FFFFFF}
.pie-creditos a{color:${c.sobreProfundoSuave};text-decoration:underline;text-underline-offset:2px}
.credito{display:inline}

/* Secciones */
.seccion{padding:56px 0}
.seccion--tinte{background:var(--tinte)}
.encabezado-sec{margin-bottom:28px;max-width:640px}
.encabezado-sec--centro{margin-left:auto;margin-right:auto;text-align:center}
.encabezado-sec h2{font-size:clamp(28px, 7vw, 42px);margin-bottom:12px}
.intro{font-size:17px;color:var(--suave);line-height:1.6}
.dos-columnas{display:grid;gap:8px}

/* Razones */
.razones{list-style:none;margin:0;padding:0;display:grid;gap:14px}
.razon{display:flex;gap:14px;align-items:flex-start;background:var(--superficie);border:1px solid var(--borde);border-radius:var(--r);padding:18px}
.razon-icono{width:46px;height:46px;flex-shrink:0;border-radius:calc(var(--r) - 6px);background:var(--tinte);color:var(--marca-texto);display:flex;align-items:center;justify-content:center}
.razon strong{display:block;font-size:17px;margin-bottom:3px}
.razon span span{display:block;color:var(--suave);font-size:15px;line-height:1.55}

/* Oferta */
.oferta{display:grid;gap:16px}
.item{background:var(--superficie);border:1px solid var(--borde);border-radius:var(--r);overflow:hidden;display:flex;flex-direction:column}
.item-cuerpo{padding:20px;display:flex;flex-direction:column;gap:10px;flex:1}
.item-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
.item h3{font-size:20px}
.item p{color:var(--suave);font-size:15px;line-height:1.55}
.item-etiqueta{font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;background:var(--tinte-acento);color:${asegurarContraste(c.acento, c.tinteAcento, 4.6)};white-space:nowrap}
.item-pie{margin-top:auto;padding-top:6px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.item-precio{font-size:20px;font-weight:800;color:var(--texto)}
.item-cotizar{appearance:none;background:none;border:0;padding:10px 0;min-height:44px;font:inherit;font-weight:700;font-size:15px;color:var(--marca-texto);cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.item-cotizar:hover{text-decoration:underline}
.oferta--tarjetas .item{box-shadow:var(--sombra)}
.oferta--tarjetas .item-cuerpo{border-top:5px solid var(--boton)}
.oferta--tarjetas .item:nth-child(3n+2) .item-cuerpo{border-top-color:var(--acento)}
.oferta--tarjetas .item:nth-child(3n+3) .item-cuerpo{border-top-color:var(--borde-marca)}
.item-portada{height:120px;display:flex;align-items:center;justify-content:center;font-family:var(--f-t);font-weight:${pesoT};font-size:52px;background:linear-gradient(135deg, var(--boton), ${c.profundo});color:var(--sobre-boton)}
.item-portada--2{background:linear-gradient(135deg, ${c.tinteAcento}, ${c.tinte});color:var(--marca-texto)}
.item-portada--3{background:linear-gradient(135deg, ${c.profundo}, var(--boton));color:#FFFFFF}
.oferta--renglones{gap:0;border-top:1px solid var(--borde)}
.oferta--renglones .item{flex-direction:row;border:0;border-bottom:1px solid var(--borde);border-radius:0;background:transparent;gap:16px;padding:22px 0}
.oferta--renglones .item-cuerpo{padding:0}
.item-num{font-family:var(--f-t);font-weight:${pesoT};font-size:15px;color:var(--marca-texto);padding-top:4px;min-width:28px}

/* Galería */
.galeria{display:grid;grid-template-columns:repeat(2, minmax(0,1fr));gap:10px}
.galeria figure{margin:0;border-radius:calc(var(--r) - 4px);overflow:hidden;background:var(--tinte)}
.galeria img{width:100%;aspect-ratio:1/1;object-fit:cover;color:transparent}

/* Cotizador */
.seccion--cotizador{background:${patronGiro} 0 0/260px 260px,linear-gradient(180deg, var(--fondo) 0%, var(--tinte) 100%)}
.pasos{list-style:none;margin:0 auto 24px;padding:0;display:grid;grid-template-columns:repeat(3, minmax(0,1fr));gap:10px;max-width:980px}
.pasos li{display:flex;flex-direction:column;align-items:flex-start;gap:8px;font-size:13.5px;line-height:1.4;color:var(--suave)}
.pasos strong{display:block;color:var(--texto);font-size:14.5px}
.paso-num{width:30px;height:30px;flex-shrink:0;border-radius:50%;background:var(--boton);color:var(--sobre-boton);display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:14px}
.cotizador{display:grid;gap:18px;max-width:980px;margin:0 auto}
.cotizador-campos{background:var(--superficie);border:1px solid var(--borde);border-radius:var(--r);padding:22px 18px;box-shadow:var(--sombra);display:grid;gap:22px;margin:0}
.campo{display:flex;flex-direction:column;gap:10px}
.campo-etiqueta{font-size:16px;font-weight:700;color:var(--texto)}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{appearance:none;border:1.5px solid var(--borde);background:var(--fondo);color:var(--texto);min-height:44px;padding:9px 15px;border-radius:var(--rc);font-family:var(--f-c);font-size:15px;font-weight:600;cursor:pointer;transition:background .12s ease,border-color .12s ease,color .12s ease;text-align:left}
.chip:hover{border-color:var(--boton)}
.chip[aria-pressed="true"]{background:var(--boton);border-color:var(--boton);color:var(--sobre-boton)}
.chip[aria-pressed="true"]::before{content:"✓ ";font-weight:800}
.entrada{width:100%;min-height:50px;padding:12px 14px;border:1.5px solid var(--borde);border-radius:calc(var(--rc) > 20px ? 14px : var(--rc));border-radius:${Math.min(forma.radioChip, 14)}px;background:var(--fondo);color:var(--texto);font-family:var(--f-c);font-size:16px}
.entrada::placeholder{color:${asegurarContraste(c.textoSuave, c.fondo, 4.5)};opacity:1}
.entrada:focus{border-color:var(--boton);background:var(--superficie);outline:none;box-shadow:0 0 0 3px ${hexARgba(c.boton, 0.2)}}
.cotizador-resumen{background:var(--superficie);border:1px solid var(--borde);border-radius:var(--r);padding:20px 18px;box-shadow:var(--sombra);display:flex;flex-direction:column;gap:14px;align-self:start}
.resumen-titulo{font-size:14px;font-weight:700;color:var(--suave);text-transform:uppercase;letter-spacing:.08em}
body.tema-oscuro .burbuja{background:#F4F0EA;border-color:#DDD6CC}
body.tema-oscuro{--sombra:0 1px 2px rgba(0,0,0,.4),0 10px 28px rgba(0,0,0,.45);color-scheme:dark}
.burbuja{position:relative;background:var(--fondo);border:1px solid var(--borde);border-radius:16px 16px 16px 4px;padding:14px 16px 26px;font-size:15px;line-height:1.55;color:#111B21}
.burbuja--wa{background:#E7FFDB;border-color:#C9EFB5;border-radius:16px 16px 4px 16px}
.burbuja-texto{white-space:pre-wrap;overflow-wrap:anywhere;color:#111B21}
.burbuja-hora{position:absolute;right:10px;bottom:6px;display:inline-flex;color:#53BDEB}
.burbuja-hora svg + svg{margin-left:-9px}
.estimado{background:var(--tinte-acento);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:2px}
.estimado-monto{font-size:24px;font-weight:800;color:var(--texto)}
.estimado-nota{font-size:13px;color:var(--suave)}
.nota-envio{font-size:13.5px;color:var(--suave);text-align:center;line-height:1.5}

/* Reseñas */
.resumen-resenas{background:var(--profundo);color:var(--sobre-profundo);border-radius:var(--r);padding:24px;display:flex;flex-direction:column;align-items:flex-start;gap:8px}
.resumen-resenas .estrellas{color:#FBBF24}
.nota-grande{font-family:var(--f-t);font-weight:${pesoT};font-size:60px;line-height:1;color:#FFFFFF}
.resumen-detalle{font-size:15px;color:var(--sobre-profundo-suave)}
.resumen-enlace{margin-top:auto;display:inline-flex;align-items:center;gap:6px;min-height:44px;color:#FFFFFF;font-weight:700;font-size:15px}
.estrellas{display:inline-flex;gap:2px;color:#D97706}
.resenas{display:grid;gap:16px}
.resena{margin:0;background:var(--superficie);border:1px solid var(--borde);border-radius:var(--r);padding:22px;display:flex;flex-direction:column;gap:12px;box-shadow:var(--sombra);position:relative}
.resena::before{content:"“";position:absolute;right:18px;top:2px;font-family:Georgia,serif;font-size:72px;line-height:1;color:${hexARgba(c.marca, 0.18)}}
.resena blockquote{margin:0;font-size:17px;line-height:1.55;color:var(--texto)}
.resena figcaption{margin-top:auto;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:14px;color:var(--suave)}
.resena figcaption strong{color:var(--texto)}
.resena figcaption a{display:inline-block;padding:6px 0;margin:-6px 0}

/* Preguntas */
.faq{display:grid;gap:10px}
.faq-item{background:var(--superficie);border:1px solid var(--borde);border-radius:calc(var(--r) - 4px)}
.faq-item summary{list-style:none;cursor:pointer;padding:16px 18px;font-weight:700;font-size:16px;min-height:56px;display:flex;align-items:center;justify-content:space-between;gap:14px}
.faq-item summary::-webkit-details-marker{display:none}
.faq-mas{width:28px;height:28px;flex-shrink:0;border-radius:50%;background:var(--tinte);position:relative}
.faq-mas::before,.faq-mas::after{content:"";position:absolute;left:50%;top:50%;width:12px;height:2px;background:var(--marca-texto);transform:translate(-50%,-50%);transition:transform .2s ease}
.faq-mas::after{transform:translate(-50%,-50%) rotate(90deg)}
.faq-item[open] .faq-mas::after{transform:translate(-50%,-50%) rotate(0deg)}
.faq-item p{padding:0 18px 18px;color:var(--suave);font-size:15.5px;line-height:1.6}

/* Contacto y cierre */
.cierre{background:${c.profundo};color:${c.sobreProfundo};border-radius:var(--r);padding:30px 22px;display:grid;gap:20px;position:relative;overflow:hidden}
.cierre::after{content:"";position:absolute;right:-90px;top:-90px;width:170px;height:170px;border-radius:50%;background:${hexARgba(c.marca, 0.3)}}
.cierre > *{position:relative;z-index:1}
.cierre h2{font-size:clamp(26px, 6.4vw, 38px);margin-bottom:10px}
.cierre p{color:${c.sobreProfundoSuave};font-size:16.5px;max-width:52ch}
.cierre-acciones{display:flex;flex-direction:column;gap:10px}
.btn-cierre-claro{background:#FFFFFF;color:${asegurarContraste(c.marca, '#FFFFFF', 4.6)}}
.btn-cierre-linea{background:transparent;color:#FFFFFF;border-color:${hexARgba('#FFFFFF', 0.45)}}
.contacto{display:grid;gap:16px;margin-top:16px}
.tarjeta-contacto,.tarjeta-mapa{background:var(--superficie);border:1px solid var(--borde);border-radius:var(--r);overflow:hidden}
.tarjeta-contacto{padding:22px}
.tarjeta-contacto h3,.mapa-cuerpo h3{font-size:20px;margin-bottom:14px}
.datos{list-style:none;margin:0;padding:0;display:grid;gap:14px}
.datos li{display:flex;align-items:flex-start;gap:12px;font-size:16px}
.datos a{font-weight:700;text-decoration:none;color:var(--texto);display:inline-block;padding:2px 0}
.datos a:hover{text-decoration:underline}
.dato-icono{width:42px;height:42px;flex-shrink:0;border-radius:12px;background:var(--tinte);color:var(--marca-texto);display:flex;align-items:center;justify-content:center}
.dato-icono--wa{background:#E7F6EC;color:#128C4A}
.dato-etq{display:block;font-size:13px;color:var(--suave);font-weight:600}
.dato-etq--redes{margin:18px 0 10px}
.horario{display:flex;flex-direction:column;font-size:15px}
.redes{display:flex;flex-wrap:wrap;gap:8px}
.red{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:8px 14px;border-radius:999px;border:1px solid var(--borde-marca);color:var(--texto);text-decoration:none;font-weight:700;font-size:14.5px;background:var(--superficie)}
.red:hover{background:var(--tinte)}
.red-usuario{font-weight:500;color:var(--suave)}
.mapa{border-bottom:1px solid var(--borde);line-height:0}
.mapa-cuerpo{padding:20px 22px 22px;display:flex;flex-direction:column;gap:12px;align-items:flex-start}
.mapa-cuerpo h3{margin-bottom:0}
.mapa-cuerpo p{color:var(--suave)}

/* Pie */
.pie{background:${c.profundo};color:${c.sobreProfundoSuave};padding:34px 0 110px;font-size:14px}
.pie-fila{display:flex;flex-direction:column;gap:14px;padding-bottom:20px;border-bottom:1px solid ${hexARgba('#FFFFFF', 0.14)}}
.pie-nombre{font-family:var(--f-t);font-weight:${pesoT};font-size:20px;color:#FFFFFF}
.pie-sub{margin-top:2px}
.pie-credito{font-weight:600;color:#FFFFFF}
.privacidad{margin-top:16px}
.privacidad summary{cursor:pointer;min-height:44px;display:flex;align-items:center;gap:10px;font-weight:700;color:#FFFFFF;list-style:none}
.privacidad summary::-webkit-details-marker{display:none}
.privacidad summary::after{content:"+";display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;border:1px solid ${hexARgba('#FFFFFF', 0.4)};font-weight:600;line-height:1}
.privacidad[open] summary::after{content:"\\2212"}
.privacidad-cuerpo{padding:4px 0 6px;display:grid;gap:10px;max-width:760px;line-height:1.6}
.privacidad-nota{background:#FEF3C7;color:#78350F;border-radius:10px;padding:10px 12px;font-weight:600;font-size:13.5px}

/* Barra de acción en celular */
.barra-movil{position:fixed;left:12px;right:12px;bottom:12px;z-index:50;display:flex;gap:10px;padding:8px;border-radius:calc(var(--rb) > 30px ? 999px : var(--rb));border-radius:${forma.radioBoton > 30 ? 999 : forma.radioBoton + 8}px;background:${hexARgba('#FFFFFF', 0.94)};backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 12px 32px ${hexARgba('#000000', 0.2)};transform:translateY(140%);opacity:0;visibility:hidden;transition:transform .25s ease,opacity .25s ease,visibility 0s linear .25s}
.barra-movil.visible{transform:none;opacity:1;visibility:visible;transition:transform .25s ease,opacity .25s ease}
.barra-movil .btn{flex:1 1 auto;min-height:50px}
.barra-movil .btn-cuadro{flex:0 0 50px}

/* Pantallas medianas y grandes */
@media (min-width: 640px){
  .heroe-acciones{flex-direction:row;flex-wrap:wrap}
  .pasos{grid-template-columns:repeat(3, minmax(0,1fr))}
  .galeria{grid-template-columns:repeat(3, minmax(0,1fr))}
  .resenas--2,.resenas--3,.resenas--4{grid-template-columns:repeat(2, minmax(0,1fr))}
  .oferta--tarjetas,.oferta--catalogo{grid-template-columns:repeat(2, minmax(0,1fr))}
  .cierre-acciones{flex-direction:row;flex-wrap:wrap}
}
@media (min-width: 960px){
  .contenedor{padding:0 32px}
  .nav{display:flex}
  .marca{flex:0 1 auto;margin-right:auto}
  .heroe{padding:80px 0 88px}
  .heroe-malla{grid-template-columns:minmax(0,1.12fr) minmax(0,0.88fr);gap:56px}
  .heroe--foto{padding:120px 0 96px;min-height:min(760px, 88vh);align-items:center}
  .heroe-velo{background:linear-gradient(90deg, ${hexARgba(c.profundo, 0.95)} 0%, ${hexARgba(c.profundo, 0.88)} 42%, ${hexARgba(c.profundo, 0.55)} 62%, ${hexARgba(c.profundo, 0.12)} 100%)}
  .heroe--foto:not(.heroe--dividido) .heroe-texto{max-width:620px}
  .heroe--foto .heroe-sub{text-shadow:0 1px 12px ${hexARgba('#000000', 0.35)}}
  .heroe--foto .heroe-malla{grid-template-columns:minmax(0,1fr)}
  .heroe--foto h1{font-size:clamp(44px, 5.2vw, 68px)}
  .heroe--dividido .heroe-fondo{left:52%;width:48%;clip-path:polygon(10% 0,100% 0,100% 100%,0 100%)}
  .heroe--dividido .heroe-velo{background:radial-gradient(55% 80% at 18% 30%, ${hexARgba(c.marca, 0.38)} 0%, transparent 70%)}
  .heroe--dividido .heroe-texto{max-width:min(560px, calc(52vw - max(32px, (100vw - 1120px) / 2 + 32px) - 40px))}
  .heroe--dividido h1{font-size:clamp(40px, 4.4vw, 58px)}
  .heroe--dividido .ceja--heroe{background:transparent;backdrop-filter:none;-webkit-backdrop-filter:none}
  .heroe--foto.heroe--titulo-largo h1,.heroe--titulo-largo h1{font-size:clamp(38px, 4.3vw, 56px)}
  .heroe--foto.heroe--titulo-muy-largo h1,.heroe--titulo-muy-largo h1{font-size:clamp(34px, 3.7vw, 48px)}
  .nosotros{grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:64px}
  .nosotros-figura img,.nosotros-figura .ilustracion{aspect-ratio:1/1}
  .cierre--imagen{min-height:300px;padding:56px 52px}
  .vi-sello{width:100px;height:100px;left:-18px;bottom:-18px}
  .visual-arco{max-width:340px;padding:18px}
  .arco{padding:54px 24px 30px}
  .arco-sello{width:104px;height:104px}
  .seccion{padding:84px 0}
  .dos-columnas{grid-template-columns:minmax(0,0.9fr) minmax(0,1.1fr);gap:56px;align-items:start}
  .dos-columnas--faq{grid-template-columns:minmax(0,0.75fr) minmax(0,1.25fr)}
  .oferta--tarjetas,.oferta--catalogo{grid-template-columns:repeat(3, minmax(0,1fr))}
  .oferta--uno{grid-template-columns:minmax(0,640px)}
  .resenas--3{grid-template-columns:repeat(3, minmax(0,1fr))}
  .resenas--4{grid-template-columns:repeat(4, minmax(0,1fr))}
  .cotizador{grid-template-columns:minmax(0,1.2fr) minmax(0,0.8fr);gap:24px}
  .cotizador-campos{padding:30px}
  .cotizador-resumen{position:sticky;top:88px;padding:24px}
  .cierre{grid-template-columns:minmax(0,1.3fr) auto;align-items:center;padding:44px}
  .cierre::after{right:-60px;top:-60px;width:220px;height:220px;background:${hexARgba(c.marca, 0.45)}}
  .dos-columnas > .encabezado-sec{position:sticky;top:96px}
  .cierre-acciones{flex-direction:column}
  .contacto--dos{grid-template-columns:repeat(2, minmax(0,1fr))}
  .pie{padding:40px 0 44px}
  .pie-fila{flex-direction:row;align-items:center;justify-content:space-between}
  .barra-movil{display:none}
  .galeria{grid-template-columns:repeat(4, minmax(0,1fr))}
}
/* En celular el botón de WhatsApp de arriba va solo con su ícono: así cabe el nombre completo ("Norte Consultores"). */
@media (max-width: 480px){
  .encabezado-cta.btn-wa span{display:none}
  .encabezado-cta.btn-wa{width:44px;padding:0}
}
@media (max-width: 380px){
  .contenedor{padding:0 16px}
  .encabezado-cta{padding:0 14px}
}
/* Movimiento discreto: la portada entra y las secciones aparecen al bajar (solo con JavaScript; sin él, todo se ve). */
@keyframes entrar{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.heroe-texto > *{animation:entrar .7s cubic-bezier(.2,.7,.2,1) both}
.heroe-texto > :nth-child(2){animation-delay:.06s}
.heroe-texto > :nth-child(3){animation-delay:.12s}
.heroe-texto > :nth-child(4){animation-delay:.18s}
.heroe-texto > :nth-child(5){animation-delay:.24s}
.js .revelar{opacity:0;transform:translateY(16px);transition:opacity .6s ease,transform .6s cubic-bezier(.2,.7,.2,1)}
.js .revelar.visible{opacity:1;transform:none}
@media print{.js .revelar{opacity:1;transform:none}}
@media (prefers-reduced-motion: reduce){
  html{scroll-behavior:auto}
  *{transition:none!important}
  .heroe-texto > *{animation:none}
  .js .revelar{opacity:1;transform:none}
}
`.trim();

  /* ═══════════ JavaScript mínimo propio ═══════════ */
  const script = `
(function(){
  var d = document;
  var rev = d.querySelectorAll('.revelar');
  if ('IntersectionObserver' in window) {
    var vio = new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting) { e.target.classList.add('visible'); vio.unobserve(e.target); } }); }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    rev.forEach(function(el){ vio.observe(el); });
  } else rev.forEach(function(el){ el.classList.add('visible'); });
  var barra = d.getElementById('barra-movil');
  var acciones = d.getElementById('heroe-acciones');
  if (barra && acciones && 'IntersectionObserver' in window) {
    new IntersectionObserver(function(e){ barra.classList.toggle('visible', !e[0].isIntersecting && e[0].boundingClientRect.top < 0); }).observe(acciones);
  }

  var nodo = d.getElementById('datos-cotizador');
  if (!nodo) return;
  var cfg;
  try { cfg = JSON.parse(nodo.textContent || '{}'); } catch (e) { return; }
  var estado = {}, precios = {};
  var previo = d.getElementById('cotizador-previo');
  var enviar = d.getElementById('cotizador-enviar');
  var copiar = d.getElementById('cotizador-copiar');
  var caja = d.getElementById('cotizador-estimado');
  var monto = d.getElementById('cotizador-monto');
  var hoy = new Date();
  var hoyTxt = hoy.getFullYear() + '-' + ('0' + (hoy.getMonth() + 1)).slice(-2) + '-' + ('0' + hoy.getDate()).slice(-2);
  d.querySelectorAll('input[type="date"]').forEach(function(i){ i.min = hoyTxt; });

  function fecha(v){
    var p = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(v);
    if (!p) return v;
    try { return new Date(+p[1], +p[2] - 1, +p[3], 12).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return v; }
  }
  function estimado(){
    if (!cfg.mostrarEstimado) return null;
    var suma = 0, hay = false, factor = 1;
    (cfg.campos || []).forEach(function(c){
      if (typeof precios[c.id] === 'number' && precios[c.id] > 0) { suma += precios[c.id]; hay = true; }
      if (c.tipoCampo === 'numero') {
        var n = parseInt(estado[c.id], 10);
        if (!isNaN(n) && n > 0 && n <= 10000) factor = n;
      }
    });
    return hay ? Math.round(suma * factor) : null;
  }
  function mensaje(){
    var l = [];
    (cfg.campos || []).forEach(function(c){
      var v = (estado[c.id] || '').toString().trim();
      if (!v) return;
      l.push('• ' + c.corta + ': ' + (c.tipoCampo === 'fecha' ? fecha(v) : v));
    });
    var saludo = cfg.saludo || '';
    if (!l.length) return saludo.replace(/:\\s*$/, '.');
    var e = estimado();
    if (e !== null) l.push('• Precio de referencia: $' + e.toLocaleString('es-MX') + ' MXN');
    return saludo + '\\n' + l.join('\\n') + '\\n\\n¡Gracias!';
  }
  function actualizar(){
    var m = mensaje();
    if (previo) previo.textContent = m;
    if (enviar && cfg.destino) enviar.setAttribute('href', cfg.destino + (cfg.canal === 'correo' ? '?subject=' + encodeURIComponent(cfg.asunto || '') + '&body=' : '?text=') + encodeURIComponent(m));
    if (caja && monto) {
      var e = estimado();
      caja.hidden = e === null;
      if (e !== null) monto.textContent = '$' + e.toLocaleString('es-MX') + ' MXN';
    }
  }
  d.querySelectorAll('.chip[data-campo]').forEach(function(b){
    b.addEventListener('click', function(){
      var id = b.getAttribute('data-campo');
      var activo = b.getAttribute('aria-pressed') === 'true';
      d.querySelectorAll('.chip[data-campo]').forEach(function(o){ if (o.getAttribute('data-campo') === id) o.setAttribute('aria-pressed', 'false'); });
      if (activo) { estado[id] = ''; precios[id] = null; }
      else {
        b.setAttribute('aria-pressed', 'true');
        estado[id] = b.getAttribute('data-valor') || '';
        var p = b.getAttribute('data-precio');
        precios[id] = p ? Number(p) : null;
      }
      actualizar();
    });
  });
  d.querySelectorAll('[data-campo-entrada]').forEach(function(i){
    i.addEventListener('input', function(){ estado[i.getAttribute('data-campo-entrada')] = i.value; actualizar(); });
  });
  d.querySelectorAll('[data-cotizar-item]').forEach(function(b){
    b.addEventListener('click', function(){
      var nombre = (b.getAttribute('data-cotizar-item') || '').toLowerCase();
      var chip = null;
      d.querySelectorAll('.chip[data-campo]').forEach(function(o){ if (!chip && (o.getAttribute('data-valor') || '').toLowerCase() === nombre) chip = o; });
      if (chip) { if (chip.getAttribute('aria-pressed') !== 'true') chip.click(); }
      else {
        var t = d.querySelector('input[data-campo-entrada][type="text"]');
        if (t) { t.value = b.getAttribute('data-cotizar-item') || ''; estado[t.getAttribute('data-campo-entrada')] = t.value; actualizar(); }
      }
      var s = d.getElementById('cotizador');
      if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
  if (copiar) {
    copiar.addEventListener('click', function(){
      var m = mensaje();
      var listo = function(){
        var t = copiar.querySelector('span');
        if (!t) return;
        var antes = t.textContent;
        t.textContent = '¡Copiada! Ya puedes pegarla';
        setTimeout(function(){ t.textContent = antes; }, 2400);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(m).then(listo, function(){});
      else {
        var ta = d.createElement('textarea');
        ta.value = m; ta.style.position = 'fixed'; ta.style.opacity = '0';
        d.body.appendChild(ta); ta.select();
        try { d.execCommand('copy'); listo(); } catch (e) {}
        d.body.removeChild(ta);
      }
    });
  }
  actualizar();
})();
`.trim();

  // Solo el cotizador, para incrustarlo en la página propia del dueño: mismo dibujo y mismo código, sin lo demás.
  if (opciones.soloCotizador) {
    const cuerpoSolo = mostrarCotizador
      ? cotizadorHtml
      : `<section class="seccion"><div class="contenedor"><p class="intro">Este negocio todavía no tiene cotizador.</p></div></section>`;
    return `<!doctype html>
<html lang="es-MX">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escaparHtml(`${hablaDePedido ? 'Haz tu pedido' : hablaDeInformes ? 'Pide informes' : hablaDeCita ? 'Agenda tu cita' : 'Cotiza'} · ${nombreNegocio}`)}</title>
  <meta name="robots" content="noindex">
  <style>${css}
body.solo-cotizador{background:transparent}
.solo-cotizador .seccion--cotizador{padding:20px 0 12px}
.solo-firma{text-align:center;font-size:12.5px;color:var(--texto-suave,#6b7280);padding:0 16px 14px}
.solo-firma a{color:inherit}</style>
</head>
<body class="estilo-${forma.estilo}${claseTema} solo-cotizador">
  ${borrador ? '<div class="cinta" role="status">Vista previa de tu cotizador · Funciona en tu página en cuanto publiques</div>' : ''}
  <main id="contenido-principal">${cuerpoSolo}</main>
  ${urlCanonicoSeguro ? `<p class="solo-firma">Cotizador de <a href="${escaparAtributo(urlCanonicoSeguro.replace(/\/cotizador$/, ''))}" target="_blank" rel="noopener">${escaparHtml(nombreNegocio)}</a></p>` : ''}
  ${mostrarCotizador ? `<script id="datos-cotizador" type="application/json">${escaparJsonLd(datosCotizador)}</script>` : ''}
  <script>${script}</script>
</body>
</html>`;
  }

  return `<!doctype html>
<html lang="es-MX">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${escaparHtml(contenido.seo.titulo)}</title>
  <meta name="description" content="${escaparAtributo(contenido.seo.descripcion)}">
  ${borrador ? '<meta name="robots" content="noindex, nofollow">' : ''}
  ${urlCanonicoSeguro && !borrador ? `<link rel="canonical" href="${escaparAtributo(urlCanonicoSeguro)}">` : ''}
  <meta property="og:type" content="website">
  <meta property="og:locale" content="es_MX">
  <meta property="og:site_name" content="${escaparAtributo(nombreNegocio)}">
  <meta property="og:title" content="${escaparAtributo(contenido.seo.titulo)}">
  <meta property="og:description" content="${escaparAtributo(contenido.seo.descripcion)}">
  ${urlCanonicoSeguro ? `<meta property="og:url" content="${escaparAtributo(urlCanonicoSeguro)}">` : ''}
  ${imagenCompartirSegura ? `<meta property="og:image" content="${escaparAtributo(imagenCompartirSegura)}">\n  <meta property="og:image:width" content="1200">\n  <meta property="og:image:height" content="628">` : ''}
  <meta name="twitter:card" content="${imagenCompartirSegura ? 'summary_large_image' : 'summary'}">
  <meta name="twitter:title" content="${escaparAtributo(contenido.seo.titulo)}">
  <meta name="twitter:description" content="${escaparAtributo(contenido.seo.descripcion)}">
  <meta name="theme-color" content="${c.boton}">
  <link rel="icon" href="${escaparAtributo(faviconDe(iniciales, c.boton, c.sobreBoton))}">
  ${portada ? `<link rel="preload" as="image" href="${escaparAtributo(portada.src)}" fetchpriority="high">` : ''}
  ${scriptsSchema}
  <script>document.documentElement.className += ' js';</script>
  <style>${css}</style>
</head>
<body class="estilo-${forma.estilo}${claseTema}">
  <a class="saltar" href="#contenido-principal">Ir al contenido</a>
  ${borrador ? '<div class="cinta" role="status">Vista previa: aún no publicada · Solo tú la puedes ver hasta que confirmes</div>' : ''}
  ${encabezadoHtml}
  <main id="contenido-principal">
    ${heroeHtml}
    ${ofertaHtml}
    ${queHacemosHtml}
    ${galeriaHtml}
    ${cotizadorHtml}
    ${resenasHtml}
    ${faqHtml}
    ${contactoHtml}
  </main>
  ${pieHtml}
  ${barraHtml}
  ${mostrarCotizador ? `<script id="datos-cotizador" type="application/json">${escaparJsonLd(datosCotizador)}</script>` : ''}
  <script>${script}</script>
</body>
</html>`;
}

/** Página 404 amable en español llano, sin tecnicismos ni recursos externos. */
export function dibujarPagina404(tipo: 'landing' | 'liga_unica' | 'borrador' | 'no_disponible' = 'landing'): string {
  const titulo =
    tipo === 'no_disponible'
      ? 'Esta página no se pudo mostrar ahorita'
      : tipo === 'borrador'
      ? 'Esta vista previa no está disponible'
      : tipo === 'liga_unica'
        ? 'Esta liga todavía no está publicada'
        : 'Esta página todavía no está publicada';

  const descripcion =
    tipo === 'no_disponible'
      ? 'Vuelve a intentarlo en un momento.'
      : tipo === 'borrador'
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

/** Nombre corto de la sección de productos o servicios según la variante (rótulo y menú). */
export function tituloSeccionOferta(variante: VarianteLanding): string {
  switch (variante) {
    case 'tienda_online':
      return 'Catálogo';
    case 'local_alimentos':
    case 'manufactura':
      return 'Productos';
    case 'a_pedido':
      return 'Trabajos';
    default:
      return 'Servicios';
  }
}
