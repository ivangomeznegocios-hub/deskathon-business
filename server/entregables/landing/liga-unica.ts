/**
 * Entregable P1: Liga única (`/l/<negocio>`) para la biografía de redes sociales.
 * Reúne todos los enlaces confirmados del negocio en una página mínima, rápida y bonita en celular.
 */
import type { ArchivoRef, BloqueVista } from '../../../shared/contrato';
import type { Constructora, ContextoConstruccion, FilaNegocio, KitMarca, ResultadoConstruccion } from '../../tipos';
import {
  EsquemaLigaUnicaIA,
  type ContenidoLigaUnica,
  type EnlaceLigaUnica,
  type LigaUnicaIA,
} from './esquema';
import { generarMiniaturaLiga, generarQrPng } from './recursos-visuales';
import {
  asegurarContraste,
  escaparAtributo,
  escaparHtml,
  formatearTelefonoVisible,
  hexARgba,
  luminancia,
  mezclarHex,
  normalizarWhatsapp,
  parBotonContraste,
  resolverFuentesMarca,
  sanitizarSvgLogo,
  slugSeguro,
  urlWhatsapp,
  validarColorHex,
  validarUrl,
} from './seguridad';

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

function iconoEnlace(tipo: EnlaceLigaUnica['tipo']): string {
  const base = 'width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  switch (tipo) {
    case 'whatsapp':
      return `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .14 5.35.14 11.92c0 2.1.55 4.15 1.6 5.96L0 24l6.29-1.65a11.88 11.88 0 0 0 5.77 1.47h.01c6.57 0 11.92-5.35 11.92-11.92 0-3.18-1.24-6.17-3.47-8.42ZM12.06 21.8h-.01a9.87 9.87 0 0 1-5.04-1.38l-.36-.21-3.73.98 1-3.64-.24-.37a9.86 9.86 0 0 1-1.52-5.26c0-5.46 4.44-9.9 9.91-9.9 2.65 0 5.13 1.03 7 2.9a9.84 9.84 0 0 1 2.9 7c0 5.46-4.44 9.88-9.91 9.88Z"/></svg>`;
    case 'pagina':
      return `<svg ${base}><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;
    case 'google_maps':
      return `<svg ${base}><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`;
    case 'telefono':
      return `<svg ${base}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`;
    case 'correo':
      return `<svg ${base}><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>`;
    default:
      return `<svg ${base}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`;
  }
}

/** Función pura que dibuja la página mínima de Liga Única (`/l/<slug>` y borrador). */
export function dibujarLigaUnica(
  contenido: ContenidoLigaUnica,
  kit: KitMarca,
  negocio: FilaNegocio,
  opciones: OpcionesDibujoLiga = {},
): string {
  const borrador = Boolean(opciones.borrador) && !opciones.autocontenido;
  const nombre = (contenido.nombre || negocio.nombre || kit.nombre || 'Tu negocio').trim();
  const iniciales = nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'N';

  const botonPrimario = parBotonContraste(validarColorHex(kit.colores.primario, '#1F3A5F'));
  const primario = botonPrimario.fondo;
  const secundario = validarColorHex(kit.colores.secundario, '#2E4F7A');
  const acento = validarColorHex(kit.colores.acento, '#D97706');
  const fondoBase = validarColorHex(kit.colores.fondo, '#FFFDF9');
  const fondo = luminancia(fondoBase) < 0.25 ? '#FAF8F5' : fondoBase;
  const texto = asegurarContraste(validarColorHex(kit.colores.texto, '#231F20'), fondo, 5.5);
  const textoSuave = asegurarContraste(mezclarHex(texto, fondo, 0.72), fondo, 4.5);
  const sobrePrimario = botonPrimario.texto;
  const borde = mezclarHex(texto, fondo, 0.14);
  const fuentes = resolverFuentesMarca(kit.tipografias.titulos, kit.tipografias.cuerpo);

  const logoSvgLimpio = sanitizarSvgLogo(kit.logo.svg);
  const logoImgUrl = kit.logo.iconoId || kit.logo.colorId
    ? validarUrl(`/f/${encodeURIComponent(kit.logo.iconoId || kit.logo.colorId || '')}/logo`, { permitirRelativaPropia: true })
    : null;

  const avatarHtml = logoImgUrl
    ? `<img class="avatar-img" src="${escaparAtributo(logoImgUrl)}" alt="${escaparAtributo(nombre)}">`
    : logoSvgLimpio
      ? `<div class="avatar-svg" aria-hidden="true">${logoSvgLimpio}</div>`
      : `<div class="avatar-monograma" aria-hidden="true">${escaparHtml(iniciales)}</div>`;

  const enlacesValidos = contenido.enlaces
    .map((e) => ({
      ...e,
      urlSegura: validarUrl(e.url, { permitirRelativaPropia: true }),
    }))
    .filter((e): e is EnlaceLigaUnica & { urlSegura: string } => Boolean(e.urlSegura));

  const urlCanonicoSeguro = validarUrl(opciones.urlCanonico);

  return `<!doctype html>
<html lang="es-MX">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escaparHtml(nombre)} · Enlaces oficiales</title>
  <meta name="description" content="${escaparAtributo(contenido.subtitulo)}">
  ${borrador ? '<meta name="robots" content="noindex, nofollow">' : ''}
  <meta property="og:type" content="website">
  <meta property="og:locale" content="es_MX">
  <meta property="og:title" content="${escaparAtributo(`${nombre} · Enlaces oficiales`)}">
  <meta property="og:description" content="${escaparAtributo(contenido.subtitulo)}">
  ${urlCanonicoSeguro ? `<meta property="og:url" content="${escaparAtributo(urlCanonicoSeguro)}">` : ''}
  <meta name="theme-color" content="${primario}">
  <style>
${fuentes.cssFontFace}
*,*::before,*::after{box-sizing:border-box}
body{
  margin:0;min-height:100vh;
  font-family:${fuentes.pilaCuerpo};
  background:linear-gradient(160deg, ${mezclarHex(primario, fondo, 0.14)} 0%, ${fondo} 52%, ${mezclarHex(acento, fondo, 0.10)} 100%);
  color:${texto};
  display:flex;flex-direction:column;
}
a:focus-visible{outline:3px solid ${acento};outline-offset:2px}
.cinta-borrador{
  background:#1F2937;color:#FFFBEB;font-size:13px;font-weight:600;
  text-align:center;padding:9px 14px;border-bottom:2px solid #F59E0B;
}
main{
  flex:1;width:100%;max-width:460px;margin:0 auto;padding:34px 18px 28px;
  display:flex;flex-direction:column;align-items:center;
}
.avatar-monograma,.avatar-svg,.avatar-img{
  width:84px;height:84px;border-radius:24px;margin-bottom:14px;
  box-shadow:0 12px 28px ${hexARgba(primario, 0.24)};
}
.avatar-monograma{
  background:linear-gradient(135deg, ${primario}, ${secundario});
  color:${sobrePrimario};display:flex;align-items:center;justify-content:center;
  font-family:${fuentes.pilaTitulos};font-size:30px;font-weight:800;
}
.avatar-svg{background:#FFFFFF;padding:12px;border:1px solid ${borde};display:flex;align-items:center;justify-content:center}
.avatar-svg svg{width:100%;height:100%;object-fit:contain}
.avatar-img{object-fit:cover;background:#FFFFFF;border:2px solid #FFFFFF}
h1{font-family:${fuentes.pilaTitulos};font-size:26px;margin:0 0 6px;text-align:center;line-height:1.2}
.subtitulo{margin:0 0 8px;color:${textoSuave};font-size:15px;text-align:center;line-height:1.5;max-width:36ch}
.ciudad{
  font-size:12px;font-weight:700;padding:4px 12px;border-radius:999px;
  background:#FFFFFF;border:1px solid ${borde};color:${textoSuave};margin-bottom:22px;
}
.lista{width:100%;display:flex;flex-direction:column;gap:12px;margin-top:8px}
.enlace{
  width:100%;min-height:56px;padding:13px 18px;border-radius:16px;
  background:#FFFFFF;border:1.5px solid ${borde};color:${texto};
  text-decoration:none;display:flex;align-items:center;gap:13px;
  box-shadow:0 6px 18px ${hexARgba(texto, 0.05)};
  transition:transform .12s ease,border-color .15s ease,background .15s ease;
}
.enlace:hover{border-color:${primario};transform:translateY(-1px)}
.enlace:active{transform:scale(0.99)}
.enlace-destacado{
  background:${primario};border-color:${primario};color:${sobrePrimario};
  box-shadow:0 10px 24px ${hexARgba(primario, 0.28)};
}
.enlace-destacado:hover{opacity:0.95;border-color:${primario}}
.enlace-whatsapp{
  background:#128C4A;border-color:#128C4A;color:#FFFFFF;
  box-shadow:0 10px 24px rgba(18,140,74,0.26);
}
.enlace-whatsapp:hover{background:#0E733D;border-color:#0E733D}
.enlace-ico{
  width:38px;height:38px;border-radius:11px;flex-shrink:0;
  background:${hexARgba(primario, 0.11)};color:${asegurarContraste(primario, '#FFFFFF', 4.5)};
  display:inline-flex;align-items:center;justify-content:center;
}
.enlace-destacado .enlace-ico,.enlace-whatsapp .enlace-ico{
  background:rgba(255,255,255,0.18);color:currentColor;
}
.enlace-txt{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
.enlace-tit{font-weight:700;font-size:15px;line-height:1.25}
.enlace-desc{font-size:13px;opacity:0.82;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vacio{text-align:center;color:${textoSuave};font-size:14px;padding:18px;background:#FFFFFF;border-radius:14px;border:1px solid ${borde}}
.nota{margin-top:20px;font-size:13px;color:${textoSuave};text-align:center}
footer{padding:16px 18px 24px;text-align:center;font-size:12px;color:${textoSuave}}
  </style>
</head>
<body>
  ${borrador ? '<div class="cinta-borrador" role="status">Vista previa: aún no publicada · Solo tú la puedes ver</div>' : ''}
  <main>
    ${avatarHtml}
    <h1>${escaparHtml(nombre)}</h1>
    <p class="subtitulo">${escaparHtml(contenido.subtitulo)}</p>
    ${contenido.ciudad ? `<div class="ciudad">${escaparHtml(contenido.ciudad)}</div>` : ''}

    <nav class="lista" aria-label="Enlaces de ${escaparAtributo(nombre)}">
      ${
        enlacesValidos.length > 0
          ? enlacesValidos
              .map((e) => {
                const esExterno = e.urlSegura.startsWith('https://');
                const claseExtra = e.destacado
                  ? e.tipo === 'whatsapp'
                    ? ' enlace-whatsapp'
                    : ' enlace-destacado'
                  : '';
                return `<a class="enlace${claseExtra}" href="${escaparAtributo(e.urlSegura)}"${esExterno ? ' target="_blank" rel="noopener noreferrer"' : ''}>
                  <span class="enlace-ico">${iconoEnlace(e.tipo)}</span>
                  <span class="enlace-txt">
                    <span class="enlace-tit">${escaparHtml(e.etiqueta)}</span>
                    ${e.descripcion ? `<span class="enlace-desc">${escaparHtml(e.descripcion)}</span>` : ''}
                  </span>
                </a>`;
              })
              .join('\n')
          : '<div class="vacio">Aquí aparecerán todos tus enlaces en cuanto nos confirmes tu WhatsApp o tus redes.</div>'
      }
    </nav>

    ${contenido.notaPie ? `<p class="nota">${escaparHtml(contenido.notaPie)}</p>` : ''}
  </main>
  <footer>Hecho con DeskANT · Punto Empresarios Club</footer>
</body>
</html>`;
}

/* ═══════════════════════════ Constructora P1: liga_unica ═══════════════════════════ */

export const construirLigaUnica: Constructora = async (ctx: ContextoConstruccion): Promise<ResultadoConstruccion> => {
  await ctx.avance('Juntando todos tus enlaces…', 0.25);

  const nombre = (ctx.negocio.nombre || ctx.kit.nombre || 'Tu negocio').trim();
  const slug = slugSeguro(ctx.negocio.slug || nombre, 'mi-negocio');
  const whatsapp = normalizarWhatsapp(ctx.negocio.whatsapp || ctx.lecturas.sitio?.whatsapp || null);
  const landingPrevia = ctx.otros.find((o) => o.tipo === 'landing');
  const urlLanding = landingPrevia?.publicadoUrl || (landingPrevia ? `/s/${slug}` : null);

  const simulado: LigaUnicaIA = {
    subtitulo: ctx.kit.eslogan || ctx.negocio.perfil.queVende || ctx.negocio.giro || `Enlaces oficiales de ${nombre}`,
    etiquetaPrincipal: urlLanding ? 'Ver nuestra página y cotizar' : whatsapp ? 'Escríbenos por WhatsApp' : 'Conoce más de nosotros',
    notaPie: ctx.negocio.ciudad ? `Atención en ${ctx.negocio.ciudad}` : null,
  };

  const { dato: ia } = await ctx.ia.generarEstructurado({
    rol: 'constructora',
    sistema: [
      'Eres la hormiguita de Infraestructura de DeskANT.',
      'Redacta un subtítulo breve y un texto de botón principal para la página de liga única (bio de redes) de un negocio en México.',
      'Español de México, de tú, claro y sin tecnicismos. No inventes datos ni promesas.',
    ].join('\n'),
    entrada: JSON.stringify({
      nombre,
      giro: ctx.negocio.giro,
      queVende: ctx.negocio.perfil.queVende || ctx.negocio.frase,
      eslogan: ctx.kit.eslogan,
      ciudad: ctx.negocio.ciudad,
      tieneLanding: Boolean(urlLanding),
      tieneWhatsapp: Boolean(whatsapp),
      instruccion: ctx.instruccion,
      anterior: ctx.anterior?.contenido ?? null,
    }),
    esquema: EsquemaLigaUnicaIA,
    esfuerzo: 'low',
    maxTokens: 500,
    limite: ctx.limite - 15_000,
    etiqueta: 'construir:liga_unica',
    simulado,
  });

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
      etiqueta: ia.etiquetaPrincipal,
      descripcion: 'Cotizador, información y contacto',
      url: urlLanding,
      tipo: 'pagina',
      destacado: true,
    });
  }

  if (whatsapp) {
    agregar({
      etiqueta: enlaces.length === 0 ? ia.etiquetaPrincipal : 'Escribir por WhatsApp',
      descripcion: formatearTelefonoVisible(whatsapp),
      url: urlWhatsapp(whatsapp, `Hola ${nombre}, vengo de sus redes y me gustaría información.`),
      tipo: 'whatsapp',
      destacado: enlaces.length === 0,
    });
  }

  for (const a of ctx.activos) {
    if (a.confirmado !== 'si' || a.tipo === 'whatsapp') continue;
    const tipoMapeado: EnlaceLigaUnica['tipo'] = a.tipo === 'sitio' ? 'pagina' : a.tipo;
    const lectura = ctx.lecturas[a.tipo] as { usuario?: string | null } | undefined;
    agregar({
      etiqueta: ETIQUETA_TIPO[tipoMapeado] ?? a.titulo ?? 'Enlace',
      descripcion: lectura?.usuario ? `@${lectura.usuario.replace(/^@/, '')}` : a.titulo ?? null,
      url: a.url,
      tipo: tipoMapeado,
    });
  }

  if (ctx.lecturas.google?.url) {
    agregar({
      etiqueta: 'Cómo llegar (Google Maps)',
      descripcion: ctx.negocio.perfil.direccion || ctx.lecturas.google.direccion || 'Ver ubicación y reseñas',
      url: ctx.lecturas.google.url,
      tipo: 'google_maps',
    });
  }

  const tel = ctx.negocio.perfil.telefono || ctx.lecturas.google?.telefono;
  if (tel) {
    agregar({
      etiqueta: 'Llamar por teléfono',
      descripcion: formatearTelefonoVisible(tel),
      url: `tel:${tel.replace(/[^0-9+]/g, '')}`,
      tipo: 'telefono',
    });
  }

  if (ctx.negocio.perfil.correo) {
    agregar({
      etiqueta: 'Enviar correo',
      descripcion: ctx.negocio.perfil.correo,
      url: `mailto:${ctx.negocio.perfil.correo}`,
      tipo: 'correo',
    });
  }

  const contenido: ContenidoLigaUnica = {
    versionEsquema: 1,
    nombre,
    subtitulo: ia.subtitulo.trim(),
    ciudad: ctx.negocio.ciudad?.trim() || null,
    enlaces,
    notaPie: ia.notaPie?.trim() || null,
    generadoEn: new Date().toISOString(),
  };

  await ctx.avance('Dibujando tu liga única…', 0.72);

  const urlPublicaLiga = ctx.urlPublica(`/l/${slug}`);
  const htmlDescargable = dibujarLigaUnica(contenido, ctx.kit, ctx.negocio, {
    borrador: false,
    autocontenido: true,
    urlCanonico: urlPublicaLiga,
  });

  const archivoHtml = await ctx.archivos.guardar({
    nombre: `liga-unica-${slug}.html`,
    mime: 'text/html; charset=utf-8',
    bytes: new TextEncoder().encode(htmlDescargable),
    origen: 'generado',
  });

  const archivos: ArchivoRef[] = [archivoHtml];
  let archivoQr: ArchivoRef | null = null;
  try {
    const qrBytes = await generarQrPng(urlPublicaLiga, ctx.kit.colores.primario);
    archivoQr = await ctx.archivos.guardar({
      nombre: `qr-liga-${slug}.png`,
      mime: 'image/png',
      bytes: qrBytes,
      origen: 'generado',
    });
    archivos.push(archivoQr);
  } catch (err) {
    ctx.bitacora('No se pudo generar el QR de la liga única', { error: String(err) });
  }

  let miniatura: ArchivoRef | null = null;
  const miniaturaImg = await generarMiniaturaLiga(contenido, ctx.kit);
  if (miniaturaImg) {
    const ext = miniaturaImg.mime === 'image/jpeg' ? 'jpg' : 'png';
    miniatura = await ctx.archivos.guardar({
      nombre: `miniatura-liga-${slug}.${ext}`,
      mime: miniaturaImg.mime,
      bytes: miniaturaImg.bytes,
      origen: 'generado',
    });
  }

  const vista: BloqueVista[] = [
    {
      tipo: 'sitio',
      titulo: 'Tu liga única',
      url: `/l/borrador/${ctx.entregableId}${ctx.version > 1 ? `?v=${ctx.version}` : ''}`,
      alto: 520,
    },
    {
      tipo: 'aviso',
      tono: 'info',
      texto: `Reúne ${enlaces.length} enlace(s) confirmado(s) en un solo lugar para poner en tu biografía de redes. Nada se publica sin tu confirmación.`,
    },
  ];

  if (archivoQr) {
    vista.push({
      tipo: 'qr',
      titulo: 'QR de tu liga única',
      imagenUrl: archivoQr.url,
      destino: urlPublicaLiga,
      mensaje: 'Pon esta dirección en la biografía de tus redes cuando confirmes la publicación.',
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
    preguntas:
      enlaces.length < 2
        ? [
            {
              texto: '¿Tienes alguna otra red social o número de WhatsApp que quieras sumar a tu liga única?',
              botones: [{ valor: 'despues', texto: 'Así está bien por ahora' }],
            },
          ]
        : [],
  };
};
