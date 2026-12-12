/**
 * Entregable P1: Liga única (`/l/<negocio>`) para la biografía de redes sociales.
 * Reúne todos los enlaces confirmados del negocio en una página mínima, rápida y bonita en celular,
 * con los mismos colores, letras y logo que su página (y la paleta del giro si la marca aún es neutra).
 */
import type { ArchivoRef, BloqueVista } from '../../../shared/contrato';
import type { Constructora, ContextoConstruccion, FilaNegocio, KitMarca, ResultadoConstruccion } from '../../tipos';
import {
  EsquemaLigaUnicaIA,
  esContenidoLanding,
  type ContenidoLigaUnica,
  type EnlaceLigaUnica,
  type LigaUnicaIA,
} from './esquema';
import { icono, iconoDeRed, kitParaPagina, paletaPagina } from './estilo';
import { estiloDeContenido, ilustracionSvg } from './imagenes';
import { avisoDatosDelComentario, comentarioDelDueno, preguntaDatosDelComentario, sinPreguntasRepetidas } from './preguntas';
import { generarMiniaturaLiga, generarQrPng } from './recursos-visuales';
import {
  escaparAtributo,
  escaparHtml,
  formatearTelefonoVisible,
  hexARgba,
  normalizarWhatsapp,
  resolverFuentesMarca,
  sanitizarSvgLogo,
  slugSeguro,
  urlWhatsapp,
  validarUrl,
} from './seguridad';
import { aNosotros, avisoDelComentario, capitalizar, faviconDe, limpiarCiudad, limpiarFrase, nombreDePaginaEnEnlace, pareceInventado, queVendeComoNombre, tituloCorto, usuarioDeEnlace, usuarioVisible } from './textos';
import { datoDelPerfil, datosDelComentarioSinGuardar, problemaDeUbicacion, revisarDireccion, revisarFichaGoogle } from './ubicacion';

export interface OpcionesDibujoLiga {
  borrador?: boolean;
  autocontenido?: boolean;
  urlCanonico?: string | null;
}

const ETIQUETA_TIPO: Record<EnlaceLigaUnica['tipo'], string> = {
  pagina: 'Nuestra página web',
  whatsapp: 'Escribir por WhatsApp',
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  x: 'X',
  pinterest: 'Pinterest',
  google_maps: 'Cómo llegar (Google Maps)',
  marketplace: 'Tienda en línea',
  telefono: 'Llamar por teléfono',
  correo: 'Enviar correo',
  otro: 'Enlace',
};

function inicialesDe(nombre: string): string {
  const palabras = nombre
    .split(/\s+/)
    .map((p) => p.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter((p) => p && !/^(de|del|la|las|el|los|y)$/i.test(p));
  return (palabras.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || 'N').slice(0, 2);
}

const sinAcentosMinusculas = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Decide qué se muestra como eslogan y qué como subtítulo sin decir dos veces lo mismo: si el subtítulo es el
 * eslogan, el eslogan no se repite; si el subtítulo lo trae dentro, se le quita (y se conserva lo demás).
 */
export function separarEslogan(subtituloOriginal: string, esloganKit: string | null): { eslogan: string | null; subtitulo: string } {
  const subtitulo = (subtituloOriginal ?? '').trim();
  const eslogan = esloganKit?.trim().replace(/^[“"«]+|[”"»]+$/g, '').trim() || null;
  if (!eslogan) return { eslogan: null, subtitulo };
  const e = sinAcentosMinusculas(eslogan).replace(/[.!¡¿?\s]+$/g, '');
  const s = sinAcentosMinusculas(subtitulo);
  if (!e || s.replace(/[.!¡¿?\s]+$/g, '') === e) return { eslogan: null, subtitulo };
  const i = s.indexOf(e);
  if (i < 0) return { eslogan, subtitulo };
  // Las posiciones sirven para el texto original solo si quitar acentos no cambió el largo (texto raro: no se toca).
  if (s.length !== subtitulo.length) return { eslogan, subtitulo };
  const antes = subtitulo.slice(0, i).replace(/[\s“"«·,;:–—-]+$/g, '').trim();
  const despues = subtitulo.slice(i + e.length).replace(/^[\s”"»!.?·,;:–—-]+/g, '').trim();
  const resto = [antes, despues].filter(Boolean).join(antes && !/[.!?…]$/.test(antes) ? '. ' : ' ').trim();
  const conMayuscula = resto.charAt(0).toUpperCase() + resto.slice(1);
  return resto.length >= 12 ? { eslogan, subtitulo: conMayuscula } : { eslogan: null, subtitulo };
}

/** Función pura que dibuja la página mínima de Liga Única (`/l/<slug>` y borrador). */
export function dibujarLigaUnica(
  contenido: ContenidoLigaUnica,
  kitOriginal: KitMarca,
  negocio: FilaNegocio,
  opciones: OpcionesDibujoLiga = {},
): string {
  const borrador = Boolean(opciones.borrador) && !opciones.autocontenido;
  const nombre = (negocio.nombre || contenido.nombre || (kitOriginal.nombre !== 'Tu negocio' ? kitOriginal.nombre : '') || 'Mi negocio').trim();
  const iniciales = inicialesDe(nombre);
  const kit = kitParaPagina(kitOriginal, `${negocio.giro ?? ''} ${negocio.frase ?? ''}`);
  const c = paletaPagina(kit);
  const fuentes = resolverFuentesMarca(kit.tipografias.titulos, kit.tipografias.cuerpo);
  const ciudad = limpiarCiudad(contenido.ciudad);
  // El eslogan va aparte, entre comillas: si el subtítulo ya lo trae (la IA a veces lo pega al final), no se repite.
  const esloganKit = kitOriginal.eslogan?.trim() || null;
  const { eslogan, subtitulo } = separarEslogan(contenido.subtitulo, esloganKit);

  const urlCanonicoSeguro = validarUrl(opciones.urlCanonico);
  const origenPublico = urlCanonicoSeguro ? new URL(urlCanonicoSeguro).origin : null;
  const propia = (ruta: string): string | null => {
    const segura = validarUrl(ruta, { permitirRelativaPropia: true });
    if (!segura) return null;
    return segura.startsWith('/') && opciones.autocontenido && origenPublico ? `${origenPublico}${segura}` : segura;
  };
  const cssFuentes = opciones.autocontenido && origenPublico
    ? fuentes.cssFontFace.replace(/url\('\/recursos\//g, `url('${origenPublico}/recursos/`)
    : fuentes.cssFontFace;

  // Logo: el ícono va en el círculo; el logo completo (con nombre) se muestra a lo ancho, sin recortarlo.
  const logoSvgLimpio = sanitizarSvgLogo(kitOriginal.logo.svg);
  const iconoUrl = kitOriginal.logo.iconoId ? propia(`/f/${encodeURIComponent(kitOriginal.logo.iconoId)}/logo.png`) : null;
  const logoColorUrl = !iconoUrl && kitOriginal.logo.colorId ? propia(`/f/${encodeURIComponent(kitOriginal.logo.colorId)}/logo.png`) : null;
  const avatarHtml = iconoUrl
    ? `<img class="avatar avatar-img" src="${escaparAtributo(iconoUrl)}" alt="" width="96" height="96">`
    : logoColorUrl
      ? `<div class="logo-plato"><img class="logo-ancho" src="${escaparAtributo(logoColorUrl)}" alt="" height="64"></div>`
      : logoSvgLimpio
        ? `<div class="logo-plato"><div class="logo-svg" aria-hidden="true">${logoSvgLimpio}</div></div>`
        : `<div class="avatar avatar-monograma" aria-hidden="true">${escaparHtml(iniciales)}</div>`;

  // Portada (D5): la misma foto de su página, o una ilustración con sus colores; "solo mis colores", sin portada.
  const estilo = contenido.estiloImagenes ?? 'ilustraciones';
  const fotoPortada = estilo === 'fotos' && contenido.portada ? { ...contenido.portada, src: propia(contenido.portada.url) } : null;
  const creditoPortada = fotoPortada?.src && fotoPortada.credito && validarUrl(fotoPortada.credito.fuenteUrl) ? fotoPortada.credito : null;
  const portadaHtml =
    fotoPortada?.src
      ? `<div class="portada"><img src="${escaparAtributo(fotoPortada.src)}" alt="${escaparAtributo(creditoPortada ? `${fotoPortada.alt} (imagen ilustrativa)` : fotoPortada.alt)}"${
          fotoPortada.ancho && fotoPortada.alto ? ` width="${Math.round(fotoPortada.ancho)}" height="${Math.round(fotoPortada.alto)}"` : ''
        }${typeof fotoPortada.foco === 'number' && fotoPortada.foco !== 50 ? ` style="object-position:${Math.round(fotoPortada.foco)}% 50%"` : ''} fetchpriority="high" decoding="async"></div>`
      : estilo !== 'colores'
        ? `<div class="portada portada--arte" aria-hidden="true">${ilustracionSvg(
            [negocio.giro, negocio.frase, negocio.perfil?.queVende],
            { fondo: c.tinte, primario: c.marca, secundario: c.profundo, acento: c.acento },
            // En una franja ancha y baja se lee mejor el "acercamiento" (el ícono del giro en grande sobre su color).
            3,
            960,
            400,
          )}</div>`
        : '';
  const creditoHtml = creditoPortada
    ? `<p class="credito-portada">Imagen ilustrativa: <a href="${escaparAtributo(validarUrl(creditoPortada.fuenteUrl) as string)}" target="_blank" rel="noopener noreferrer">«${escaparHtml(creditoPortada.titulo)}»</a>, de ${escaparHtml(creditoPortada.autor)} · ${
        validarUrl(creditoPortada.licenciaUrl)
          ? `<a href="${escaparAtributo(validarUrl(creditoPortada.licenciaUrl) as string)}" target="_blank" rel="noopener noreferrer license">${escaparHtml(creditoPortada.licencia)}</a>`
          : escaparHtml(creditoPortada.licencia)
      } · ${escaparHtml(creditoPortada.catalogo)}</p>`
    : '';

  // Una liga guardada antes del candado de ubicación se corrige sola: sin "Cómo llegar" a una dirección
  // que contradice la ciudad del dueño.
  const ciudadDueno = negocio.ciudad ?? contenido.ciudad;
  // Si el dueño dio su WhatsApp después de armarla, la liga lo toma al dibujarse (después de su página, si la hay).
  const whatsappTardio = contenido.enlaces.some((e) => e.tipo === 'whatsapp') ? null : normalizarWhatsapp(negocio.whatsapp ?? null);
  const enlacesGuardados = whatsappTardio
    ? (() => {
        const lista = [...contenido.enlaces];
        const pos = lista[0]?.tipo === 'pagina' ? 1 : 0;
        lista.splice(pos, 0, {
          etiqueta: 'Escribir por WhatsApp',
          descripcion: formatearTelefonoVisible(whatsappTardio),
          url: urlWhatsapp(whatsappTardio, `Hola, ${nombre}. Vengo de sus redes y me gustaría información.`),
          tipo: 'whatsapp',
          destacado: pos === 0,
        });
        return lista;
      })()
    : contenido.enlaces;
  // Una liga guardada con "@people" (o "@profile.php") se corrige sola: el nombre de la página o nada.
  const sinUsuarioFalso = (e: EnlaceLigaUnica): EnlaceLigaUnica =>
    e.descripcion?.startsWith('@') && !usuarioVisible(e.descripcion) ? { ...e, descripcion: nombreDePaginaEnEnlace(e.url) } : e;
  const enlacesValidos = enlacesGuardados
    .filter((e) => e.tipo !== 'google_maps' || revisarDireccion(e.descripcion, ciudadDueno).coincide !== 'no')
    .map(sinUsuarioFalso)
    .map((e) => ({ ...e, urlSegura: e.url.startsWith('/') ? propia(e.url) : validarUrl(e.url) }))
    .filter((e): e is EnlaceLigaUnica & { urlSegura: string } => Boolean(e.urlSegura));

  const iconoDe = (tipo: EnlaceLigaUnica['tipo']) => icono(tipo === 'pagina' ? 'globo' : iconoDeRed(tipo), 20);

  const favicon = faviconDe(iniciales, c.boton, c.sobreBoton);

  return `<!doctype html>
<html lang="es-MX">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${escaparHtml(nombre)} · Enlaces oficiales</title>
  <meta name="description" content="${escaparAtributo(contenido.subtitulo)}">
  ${borrador ? '<meta name="robots" content="noindex, nofollow">' : ''}
  <link rel="icon" href="${escaparAtributo(favicon)}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="es_MX">
  <meta property="og:title" content="${escaparAtributo(`${nombre} · Enlaces oficiales`)}">
  <meta property="og:description" content="${escaparAtributo(contenido.subtitulo)}">
  ${urlCanonicoSeguro ? `<meta property="og:url" content="${escaparAtributo(urlCanonicoSeguro)}">` : ''}
  <meta name="theme-color" content="${c.boton}">
  <style>
${cssFuentes}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;font-family:${fuentes.pilaCuerpo};color:${c.texto};display:flex;flex-direction:column;-webkit-font-smoothing:antialiased;
  background:radial-gradient(120% 60% at 50% -10%, ${c.tinteAcento} 0%, transparent 60%),radial-gradient(90% 50% at 100% 100%, ${c.tinte} 0%, transparent 70%),${c.fondo}}
a{color:inherit}
:focus-visible{outline:3px solid ${c.acento};outline-offset:3px}
.cinta{background:#1F2937;color:#FFFBEB;font-size:13px;font-weight:600;text-align:center;padding:9px 14px;border-bottom:2px solid #F59E0B}
main{flex:1;width:100%;max-width:480px;margin:0 auto;padding:40px 20px 28px;display:flex;flex-direction:column;align-items:center;text-align:center}
.avatar{width:96px;height:96px;border-radius:50%;margin-bottom:16px;box-shadow:0 0 0 4px #FFFFFF,0 14px 30px ${hexARgba(c.boton, 0.28)}}
.avatar-monograma{background:linear-gradient(135deg, ${c.boton}, ${c.profundo});color:${c.sobreBoton};display:flex;align-items:center;justify-content:center;font-family:${fuentes.pilaTitulos};font-weight:${fuentes.pesoTitulos};font-size:34px;letter-spacing:0}
.avatar-img{object-fit:cover;background:#FFFFFF}
.logo-ancho{height:64px;width:auto;max-width:240px;object-fit:contain;margin-bottom:16px}
.logo-svg{height:64px;max-width:240px;margin-bottom:16px;display:flex;justify-content:center}
.logo-svg svg{height:100%;width:auto;max-width:240px}
h1{font-family:${fuentes.pilaTitulos};font-weight:${fuentes.pesoTitulos};font-size:28px;line-height:1.15;margin:0 0 6px;overflow-wrap:break-word;text-wrap:balance}
.eslogan{margin:0 0 8px;font-style:italic;color:${c.marcaTexto};font-size:15px}
.subtitulo{margin:0 0 14px;color:${c.textoSuave};font-size:16px;line-height:1.5;max-width:34ch}
.ciudad{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:700;padding:6px 12px;border-radius:999px;background:#FFFFFF;border:1px solid ${c.borde};color:${c.textoSuave};margin-bottom:24px}
.ciudad svg{color:${c.marcaTexto}}
.lista{width:100%;display:flex;flex-direction:column;gap:12px}
.enlace{width:100%;min-height:60px;padding:12px 16px;border-radius:18px;background:#FFFFFF;border:1.5px solid ${c.borde};color:${c.texto};text-decoration:none;display:flex;align-items:center;gap:14px;text-align:left;box-shadow:0 6px 18px ${hexARgba(c.texto, 0.05)};transition:transform .12s ease,border-color .15s ease}
.enlace:hover{border-color:${c.boton};transform:translateY(-1px)}
.enlace:active{transform:scale(.99)}
.enlace-destacado{background:${c.boton};border-color:${c.boton};color:${c.sobreBoton};box-shadow:0 12px 26px ${hexARgba(c.boton, 0.3)}}
.enlace-whatsapp{background:#128C4A;border-color:#128C4A;color:#FFFFFF;box-shadow:0 12px 26px rgba(18,140,74,0.28)}
.enlace-ico{width:40px;height:40px;border-radius:12px;flex-shrink:0;background:${c.tinte};color:${c.marcaTexto};display:inline-flex;align-items:center;justify-content:center}
.enlace-destacado .enlace-ico,.enlace-whatsapp .enlace-ico{background:rgba(255,255,255,0.2);color:currentColor}
.enlace-txt{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
.enlace-tit{font-weight:700;font-size:16px;line-height:1.25}
.enlace-desc{font-size:13.5px;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.enlace-flecha{flex-shrink:0;opacity:.55}
.vacio{color:${c.textoSuave};font-size:14px;padding:18px;background:#FFFFFF;border-radius:16px;border:1px dashed ${c.bordeMarca}}
.nota{margin-top:22px;font-size:13.5px;color:${c.textoSuave}}
footer{padding:18px 20px 26px;text-align:center;font-size:12.5px;color:${c.textoSuave}}
.portada{width:100%;max-width:720px;margin:0 auto;height:176px;overflow:hidden;border-radius:0 0 28px 28px;background:${c.tinte};position:relative}
.portada img,.portada .ilustracion{display:block;width:100%;height:100%;object-fit:cover;color:transparent}
.portada::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg, transparent 55%, ${hexARgba(c.profundo, 0.18)} 100%);pointer-events:none}
.con-portada main{padding-top:0}
.con-portada .avatar,.con-portada .logo-plato{margin-top:-52px;position:relative;z-index:1}
.con-portada .avatar{box-shadow:0 0 0 5px ${c.fondo},0 14px 30px ${hexARgba(c.boton, 0.28)}}
.logo-plato{background:#FFFFFF;border-radius:20px;padding:12px 18px;box-shadow:0 12px 28px ${hexARgba(c.texto, 0.12)};margin-bottom:16px}
.logo-plato .logo-ancho,.logo-plato .logo-svg{margin-bottom:0}
.credito-portada{margin:10px auto 0;max-width:560px;font-size:11.5px;line-height:1.5;color:${c.textoSuave}}
.credito-portada a{color:inherit}
@media (min-width: 640px){.portada{height:220px}}
  </style>
</head>
<body${portadaHtml ? ' class="con-portada"' : ''}>
  ${borrador ? '<div class="cinta" role="status">Vista previa: aún no publicada · Solo tú la puedes ver</div>' : ''}
  ${portadaHtml}
  <main>
    ${avatarHtml}
    <h1>${escaparHtml(nombre)}</h1>
    ${eslogan ? `<p class="eslogan">“${escaparHtml(eslogan)}”</p>` : ''}
    <p class="subtitulo">${escaparHtml(subtitulo)}</p>
    ${ciudad ? `<div class="ciudad">${icono('ubicacion', 15)}${escaparHtml(ciudad)}</div>` : '<div style="height:10px"></div>'}

    <nav class="lista" aria-label="Enlaces de ${escaparAtributo(nombre)}">
      ${
        enlacesValidos.length > 0
          ? enlacesValidos
              .map((e) => {
                const esExterno = /^https:/.test(e.urlSegura) && !(origenPublico && e.urlSegura.startsWith(origenPublico));
                const claseExtra = e.destacado ? (e.tipo === 'whatsapp' ? ' enlace-whatsapp' : ' enlace-destacado') : '';
                return `<a class="enlace${claseExtra}" href="${escaparAtributo(e.urlSegura)}"${esExterno ? ' target="_blank" rel="noopener noreferrer"' : ''}>
        <span class="enlace-ico">${iconoDe(e.tipo)}</span>
        <span class="enlace-txt"><span class="enlace-tit">${escaparHtml(e.etiqueta)}</span>${e.descripcion ? `<span class="enlace-desc">${escaparHtml(e.descripcion)}</span>` : ''}</span>
        <span class="enlace-flecha">${icono('flecha', 18)}</span>
      </a>`;
              })
              .join('\n      ')
          : borrador
            ? '<div class="vacio">Aquí aparecerán tus enlaces en cuanto confirmes tu WhatsApp o tus redes.</div>'
            : ''
      }
    </nav>

    ${contenido.notaPie ? `<p class="nota">${escaparHtml(contenido.notaPie)}</p>` : ''}
  </main>
  <footer>Hecho con DeskANT · Punto Empresarios Club${creditoHtml}</footer>
</body>
</html>`;
}

/* ═══════════════════════════ Constructora P1: liga_unica ═══════════════════════════ */

export const construirLigaUnica: Constructora = async (ctx: ContextoConstruccion): Promise<ResultadoConstruccion> => {
  await ctx.avance('Juntando todos tus enlaces…', 0.25);

  const landingPrevia = ctx.otros.find((o) => o.tipo === 'landing');
  // Sin nombre confirmado (H-26): el mismo nombre provisional que la página, o lo que vende; nunca "Tu negocio".
  const kitNombre = ctx.kit.nombre && ctx.kit.nombre.trim() !== 'Tu negocio' ? ctx.kit.nombre : null;
  const nombreLanding = (landingPrevia?.contenido as { nombre?: string } | null | undefined)?.nombre ?? null;
  const fraseLimpia = limpiarFrase(ctx.negocio.perfil.queVende || ctx.negocio.frase || '') || ctx.negocio.giro || '';
  const nombreConfirmado = (ctx.negocio.nombre || kitNombre || '').trim();
  const nombre = nombreConfirmado || (nombreLanding || tituloCorto(queVendeComoNombre(fraseLimpia), 40) || 'Mi negocio').trim();
  const nombreProvisional = !nombreConfirmado;
  const slug = slugSeguro(ctx.negocio.slug || nombre, 'mi-negocio');
  const whatsapp = normalizarWhatsapp(ctx.negocio.whatsapp || ctx.lecturas.sitio?.whatsapp || null);
  const urlLanding = landingPrevia?.publicadoUrl || (landingPrevia ? `/s/${slug}` : null);
  const ciudad = limpiarCiudad(ctx.negocio.ciudad);
  const queVende = limpiarFrase(ctx.negocio.perfil.queVende || ctx.negocio.frase || '', nombre) || ctx.negocio.giro || '';
  const queVendeCorto = queVende ? capitalizar(tituloCorto(aNosotros(queVende), 90)) : '';
  const queVendeTexto =
    queVendeCorto && queVendeCorto.toLowerCase() !== nombre.toLowerCase()
      ? queVendeCorto
      : ciudad
        ? `Enlaces oficiales · ${ciudad}`
        : 'Enlaces oficiales';

  // Si la página habla de pedidos (tamales, tacos…), la liga también: "hacer tu pedido", no "cotizar".
  const paginaPrevia = landingPrevia?.contenido as { heroe?: { ctaPrincipal?: string }; cotizador?: { titulo?: string } } | null | undefined;
  const ctaPagina = paginaPrevia?.heroe?.ctaPrincipal ?? '';
  const hablaDePedido = /\bpedido\b/i.test(`${ctaPagina} ${paginaPrevia?.cotizador?.titulo ?? ''}`) && !/cotiza/i.test(ctaPagina);

  const simulado: LigaUnicaIA = {
    subtitulo: queVendeTexto,
    etiquetaPrincipal: urlLanding
      ? hablaDePedido ? 'Ver nuestra página y pedir' : 'Ver nuestra página y cotizar'
      : whatsapp ? 'Escríbenos por WhatsApp' : 'Conoce más de nosotros',
    notaPie: null,
  };

  let ia: LigaUnicaIA = simulado;
  let textosReescritos = false;
  if (ctx.quedaMs() > 30_000) {
    try {
      const r = await ctx.ia.generarEstructurado({
        rol: 'constructora',
        sistema: [
          'Eres la hormiguita de Infraestructura de DeskANT.',
          'Redacta un subtítulo breve (qué vende, en una frase) y el texto del botón principal para la página de liga única (enlace de la biografía de redes) de un negocio en México.',
          'Español de México, de tú, claro y sin tecnicismos. No inventes datos, promesas, precios ni horarios. notaPie: null salvo que el dueño lo pida.',
          'El eslogan ya se muestra aparte, arriba del subtítulo: no lo repitas en el subtítulo.',
        ].join('\n'),
        entrada: JSON.stringify({
          nombre,
          giro: ctx.negocio.giro,
          queVende,
          eslogan: ctx.kit.eslogan,
          ciudad,
          tieneLanding: Boolean(urlLanding),
          ...(urlLanding ? { enSuPaginaElCliente: hablaDePedido ? 'hace su pedido' : 'pide su cotización' } : {}),
          tieneWhatsapp: Boolean(whatsapp),
          instruccion: ctx.instruccion,
          anterior: ctx.anterior?.contenido ?? null,
        }),
        esquema: EsquemaLigaUnicaIA,
        esfuerzo: 'low',
        maxTokens: 1500,
        limite: Math.min(ctx.limite - 20_000, Date.now() + 60_000),
        etiqueta: 'construir:liga_unica',
        simulado,
      });
      ia = r.dato;
      textosReescritos = r.uso.modelo !== 'simulado';
    } catch (err) {
      ctx.bitacora('La IA no terminó los textos de la liga única; se usan los datos confirmados', { error: String(err).slice(0, 300) });
    }
  }
  const confirmado = `${ctx.negocio.frase} ${queVende} ${ctx.kit.eslogan ?? ''} ${ciudad ?? ''}`;
  const seguro = (t: string | null | undefined, alterno: string | null) =>
    t &&
    t.trim() &&
    !pareceInventado(t, confirmado, false) &&
    (whatsapp || !/whats\s*app/i.test(t)) &&
    !problemaDeUbicacion(t, { ciudad, direccion: null, telefonos: [whatsapp], horario: [], textoConfirmado: confirmado })
      ? t.trim()
      : alterno;

  // Ensambla SOLO enlaces reales y confirmados
  const enlaces: EnlaceLigaUnica[] = [];
  const vistos = new Set<string>();
  const agregar = (e: EnlaceLigaUnica) => {
    const valida = validarUrl(e.url, { permitirRelativaPropia: true });
    if (!valida || vistos.has(valida)) return;
    vistos.add(valida);
    enlaces.push({ ...e, url: valida });
  };

  if (urlLanding) {
    agregar({
      etiqueta: seguro(ia.etiquetaPrincipal, simulado.etiquetaPrincipal) ?? simulado.etiquetaPrincipal,
      descripcion: hablaDePedido ? 'Tu pedido, información y contacto' : 'Cotizador, información y contacto',
      url: urlLanding,
      tipo: 'pagina',
      destacado: true,
    });
  }

  if (whatsapp) {
    agregar({
      etiqueta: 'Escribir por WhatsApp',
      descripcion: formatearTelefonoVisible(whatsapp),
      url: urlWhatsapp(whatsapp, `Hola, ${nombre}. Vengo de sus redes y me gustaría información.`),
      tipo: 'whatsapp',
      destacado: enlaces.length === 0,
    });
  }

  // Dirección y ficha confirmadas (de una ficha ajena no se usa nada).
  const revisada = revisarFichaGoogle({ negocio: ctx.negocio, activos: ctx.activos, lecturas: ctx.lecturas, hilo: ctx.hilo });
  const ficha = revisada.ficha;
  const perfil = ctx.negocio.perfil;
  const direccionPerfil = datoDelPerfil('direccion', perfil.direccion, revisada, ctx.lecturas);
  const direccionCandidata = direccionPerfil || ficha?.direccion?.trim() || null;
  const direccion = direccionCandidata && revisarDireccion(direccionCandidata, ctx.negocio.ciudad).coincide !== 'no' ? direccionCandidata : null;

  const tiposVistos = new Set<string>();
  for (const a of ctx.activos) {
    if (a.confirmado !== 'si' || a.tipo === 'whatsapp') continue;
    const tipoMapeado: EnlaceLigaUnica['tipo'] = a.tipo === 'sitio' ? 'pagina' : a.tipo;
    // Una sola entrada por red social (dos páginas de Facebook confirmadas confunden al cliente).
    const esRed = !['sitio', 'otro', 'marketplace', 'google_maps'].includes(a.tipo);
    if (esRed && tiposVistos.has(a.tipo)) continue;
    const lectura = ctx.lecturas[a.tipo] as { url?: string | null; usuario?: string | null; nombre?: string | null } | undefined;
    const usuario = esRed ? usuarioDeEnlace(a.url, lectura) : null;
    const antes = enlaces.length;
    agregar({
      etiqueta: ETIQUETA_TIPO[tipoMapeado] ?? a.titulo ?? 'Enlace',
      // Sin usuario de verdad ("facebook.com/people/Dulce-Lupita/…"), el nombre de la página; nunca "@people".
      // Su enlace de Maps lleva la dirección confirmada (no el título del enlace).
      descripcion:
        a.tipo === 'google_maps'
          ? direccion || 'Ver ubicación y reseñas'
          : usuario
            ? `@${usuario}`
            : (esRed ? nombreDePaginaEnEnlace(a.url, lectura) : null) ?? a.titulo ?? null,
      url: a.url,
      tipo: tipoMapeado,
    });
    if (esRed && enlaces.length > antes) tiposVistos.add(a.tipo);
  }

  // Google Maps de la ficha solo si es suya (un nombre parecido no basta) y su dirección no contradice su ciudad.
  if (ficha?.url && (direccion || !direccionCandidata)) {
    agregar({
      etiqueta: 'Cómo llegar (Google Maps)',
      descripcion: direccion || 'Ver ubicación y reseñas',
      url: ficha.url,
      tipo: 'google_maps',
    });
  }

  const tel = datoDelPerfil('telefono', perfil.telefono, revisada, ctx.lecturas) || ficha?.telefono;
  if (tel) {
    agregar({ etiqueta: 'Llamar por teléfono', descripcion: formatearTelefonoVisible(tel), url: `tel:${tel.replace(/[^0-9+]/g, '')}`, tipo: 'telefono' });
  }

  if (ctx.negocio.perfil.correo) {
    agregar({ etiqueta: 'Enviar correo', descripcion: ctx.negocio.perfil.correo, url: `mailto:${ctx.negocio.perfil.correo}`, tipo: 'correo' });
  }

  // Portada: la misma de su página (con el mismo estilo que eligió para ella); sin página, ilustración.
  const pagina = esContenidoLanding(landingPrevia?.contenido) ? landingPrevia!.contenido : null;
  const estiloPagina = pagina ? estiloDeContenido(pagina) : null;
  const fotoNegocio = pagina?.fotos?.[0] ?? null;
  const fotoAmbiente = pagina?.ambiente?.[0] ?? null;
  const portada: ContenidoLigaUnica['portada'] =
    estiloPagina === 'fotos'
      ? fotoNegocio
        ? { url: fotoNegocio.url, alt: fotoNegocio.alt, ancho: fotoNegocio.ancho ?? null, alto: fotoNegocio.alto ?? null, credito: null, foco: fotoNegocio.foco ?? 50 }
        : fotoAmbiente
          ? { url: fotoAmbiente.url, alt: fotoAmbiente.alt, ancho: fotoAmbiente.ancho, alto: fotoAmbiente.alto, credito: fotoAmbiente.credito, foco: fotoAmbiente.foco ?? 50 }
          : null
      : null;

  const contenido: ContenidoLigaUnica = {
    versionEsquema: 1,
    nombre,
    subtitulo: seguro(ia.subtitulo, simulado.subtitulo) ?? simulado.subtitulo,
    ciudad,
    enlaces,
    notaPie: seguro(ia.notaPie, null),
    estiloImagenes: estiloPagina === 'fotos' && !portada ? 'ilustraciones' : estiloPagina ?? 'ilustraciones',
    ...(portada ? { portada } : {}),
    generadoEn: new Date().toISOString(),
  };

  await ctx.avance('Dibujando tu liga única…', 0.72);

  const urlPublicaLiga = ctx.urlPublica(`/l/${slug}`);
  const htmlDescargable = dibujarLigaUnica(contenido, ctx.kit, ctx.negocio, { borrador: false, autocontenido: true, urlCanonico: urlPublicaLiga });

  const archivoHtml = await ctx.archivos.guardar({
    nombre: `liga-unica-${slug}.html`,
    mime: 'text/html; charset=utf-8',
    bytes: new TextEncoder().encode(htmlDescargable),
    origen: 'generado',
  });

  const kitPagina = kitParaPagina(ctx.kit, `${ctx.negocio.giro ?? ''} ${ctx.negocio.frase ?? ''}`);
  const archivos: ArchivoRef[] = [archivoHtml];
  let archivoQr: ArchivoRef | null = null;
  try {
    const qrBytes = await generarQrPng(urlPublicaLiga, kitPagina.colores.primario);
    archivoQr = await ctx.archivos.guardar({ nombre: `qr-liga-${slug}.png`, mime: 'image/png', bytes: qrBytes, origen: 'generado' });
    archivos.push(archivoQr);
  } catch (err) {
    ctx.bitacora('No se pudo generar el QR de la liga única', { error: String(err) });
  }

  let miniatura: ArchivoRef | null = null;
  const miniaturaImg = await generarMiniaturaLiga(contenido, kitPagina).catch(() => null);
  if (miniaturaImg) {
    const ext = miniaturaImg.mime === 'image/jpeg' ? 'jpg' : 'png';
    miniatura = await ctx.archivos.guardar({ nombre: `miniatura-liga-${slug}.${ext}`, mime: miniaturaImg.mime, bytes: miniaturaImg.bytes, origen: 'generado' });
  }

  const n = enlaces.length;
  const vista: BloqueVista[] = [
    { tipo: 'sitio', titulo: 'Tu liga única', url: `/l/borrador/${ctx.entregableId}${ctx.version > 1 ? `?v=${ctx.version}` : ''}`, alto: 560 },
    {
      tipo: 'aviso',
      tono: 'info',
      texto: `Reúne ${n === 1 ? 'tu enlace confirmado' : `tus ${n} enlaces confirmados`} en un solo lugar, para ponerlo en la biografía de tus redes. Nada se publica sin tu confirmación.`,
    },
  ];
  if (nombreProvisional) {
    vista.push({
      tipo: 'aviso',
      tono: 'info',
      texto: `Tu negocio todavía no tiene nombre, así que tu liga dice «${nombre}». En cuanto me digas cómo se llama, la ajusto.`,
    });
  }
  const avisoComentario = avisoDelComentario(ctx.instruccion, textosReescritos);
  if (avisoComentario) vista.push({ tipo: 'aviso', tono: 'info', texto: avisoComentario });
  // Su WhatsApp, teléfono o dirección que escribió en el comentario y no están guardados: se le dice, no se ignora.
  const pendientes = (() => {
    try {
      const platica = ctx.hilo.filter((m) => m.autor === 'dueno').map((m) => m.texto);
      return datosDelComentarioSinGuardar(comentarioDelDueno(ctx.instruccion), { ciudad: ctx.negocio.ciudad, direccion, telefonos: [whatsapp, tel], horario: [] }, platica).filter(
        (t) => t !== 'horario',
      );
    } catch {
      return [];
    }
  })();
  const avisoPendientes = avisoDatosDelComentario(pendientes, 'tu liga');
  if (avisoPendientes) vista.push({ tipo: 'aviso', tono: 'info', texto: avisoPendientes });
  const preguntaPendientes = preguntaDatosDelComentario(pendientes, 'tu liga');
  if (archivoQr) {
    vista.push({
      tipo: 'qr',
      titulo: 'QR de tu liga única',
      imagenUrl: archivoQr.url,
      destino: urlPublicaLiga,
      mensaje: 'Pon esta dirección en la biografía de tus redes. Funciona en cuanto esté publicada.',
    });
  }

  await ctx.avance('Tu liga única quedó lista', 1);

  return {
    titulo: 'Tu liga única',
    contenido,
    vista,
    archivos,
    miniatura,
    salidas: { descargar: true, conectar: 'publicar' },
    // Sin insistir: si ya se le preguntó en esta plática, no se repite al rehacerla.
    preguntas: [
      ...(preguntaPendientes ? sinPreguntasRepetidas([preguntaPendientes], ctx.hilo, { porDatoPedido: false }) : []),
      ...sinPreguntasRepetidas(
        n < 2 && !preguntaPendientes
          ? [
              {
                texto: '¿Tienes alguna otra red social o número de WhatsApp que quieras sumar a tu liga única?',
                botones: [{ valor: 'despues', texto: 'Así está bien por ahora' }],
              },
            ]
          : [],
        ctx.hilo,
      ),
    ],
  };
};
