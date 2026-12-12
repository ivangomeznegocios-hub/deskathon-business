/**
 * Constructora P0 (imprescindible): `qr_resenas`
 * Genera código QR (`qrcode`) apuntando a la liga de escribir reseña en Google
 * (`https://search.google.com/local/writereview?placeid=…` si hay `placeId`, o a su ficha
 * confirmada de Maps), mensaje listo para WhatsApp, tarjeta imprimible con marca en PNG y PDF (`pdf-lib`).
 *
 * El destino solo sale de lo que es del dueño: el enlace que él escribió, su ficha confirmada (ver
 * `conFichaPropia`), su página o un activo `google_maps` confirmado. Sin eso NO hay QR (nunca a una ficha
 * parecida ni a una búsqueda de su nombre, que puede mostrar otro negocio): se entrega el mensaje para pedir
 * reseñas y cómo sacar su enlace en cuanto tenga su ficha.
 */
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import QRCode from 'qrcode';
import satori from 'satori';
import { z } from 'zod';
import type { BloqueVista } from '../../../shared/contrato';
import { hayRecurso, leerRecurso } from '../../nucleo/recursos';
import type { Constructora, ContextoConstruccion, KitMarca, ResultadoConstruccion } from '../../tipos';
import {
  REGLAS_COMUNES_F,
  construirResumenDatos,
  guardarArchivoTexto,
  nombreNegocio,
  paletaSegura,
} from '../redes/comun';
import { avisoDeCambios, direccionParaGuardar, direccionVisual } from '../redes/direccion';
import { crearMiniaturaMarca, svgAPngSeguro, textoSinEmojis } from '../redes/imagenes';
import { describirFichaParecida, enlacesMapsDelDueno, esEnlaceDeResena, fichaSinConfirmar } from '../redes/fichaPropia';
import { datosBase, loQueRecibio, preguntaResena } from '../redes/negocio';
import { AVISO_RESPALDO, ajustarSinCorte, generarConRespaldo, limpiarTexto } from '../redes/seguro';

const EsquemaQr = z.object({
  tituloTarjeta: z.string().describe('Pregunta corta para la tarjeta, máximo 40 caracteres.'),
  subtituloTarjeta: z.string().describe('Una frase clara, máximo 100 caracteres.'),
  mensajeWhatsapp: z.string().describe('Mensaje para mandar por WhatsApp, 2 o 3 frases, máximo 350 caracteres, con el enlace indicado.'),
  consejoCuandoPedir: z.string().describe('Una frase: cuándo conviene pedir la reseña.'),
});

type DatoQr = z.infer<typeof EsquemaQr>;

function luminancia(hex: string): number {
  const c = hex.replace('#', '');
  const r = parseInt(c.slice(0, 2), 16) / 255;
  const g = parseInt(c.slice(2, 4), 16) / 255;
  const b = parseInt(c.slice(4, 6), 16) / 255;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function colorSeguroQr(hex: string): string {
  // Para que cualquier celular escanee el QR sin batallar, el código debe ser bien oscuro
  return luminancia(hex) < 0.28 ? hex : '#1E1B1D';
}

function textoSobre(hex: string): string {
  return luminancia(hex) > 0.56 ? '#1F1B1D' : '#FFFFFF';
}

/** Lo que lleva el mensaje mientras no hay enlace (nunca se inventa uno). */
const MARCADOR_ENLACE = '[tu enlace para pedir reseñas]';

type TipoDestino = 'writereview' | 'ficha' | 'pendiente';

function resolverDestinoResena(ctx: ContextoConstruccion): { destino: string; tipoDestino: TipoDestino } {
  // 1. El enlace que el dueño escribió en su plática (de reseñas o de su ficha).
  const delDueno = enlacesMapsDelDueno(ctx);
  const resenaDelDueno = delDueno.find(esEnlaceDeResena);
  if (resenaDelDueno) return { destino: resenaDelDueno, tipoDestino: 'writereview' };
  // 2. Su ficha: `ctx.lecturas.google` solo llega si está confirmada como suya.
  const g = ctx.lecturas.google;
  if (g?.placeId && g.placeId.trim().length > 0) {
    return {
      destino: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(g.placeId.trim())}`,
      tipoDestino: 'writereview',
    };
  }
  const sitioExtra = ctx.lecturas.sitio as { enlaceResenas?: string | null; mapas?: string[] } | undefined;
  if (sitioExtra?.enlaceResenas && /^https?:\/\//i.test(sitioExtra.enlaceResenas.trim())) {
    return { destino: sitioExtra.enlaceResenas.trim(), tipoDestino: 'writereview' };
  }
  if (delDueno[0]) return { destino: delDueno[0], tipoDestino: 'ficha' };
  if (g?.url && g.url.trim().length > 0) {
    return { destino: g.url.trim(), tipoDestino: 'ficha' };
  }
  const activoMaps = ctx.activos.find((a) => a.tipo === 'google_maps' && a.confirmado === 'si' && a.url);
  if (activoMaps) {
    return { destino: activoMaps.url, tipoDestino: 'ficha' };
  }
  // El mapa que enlaza su propia página (no el que va incrustado, que no sirve para reseñar).
  const mapaDeSuPagina = (sitioExtra?.mapas ?? []).find((u) => /^https?:\/\//i.test(u) && !/\/maps\/embed|output=embed/i.test(u));
  if (mapaDeSuPagina) {
    return { destino: mapaDeSuPagina, tipoDestino: 'ficha' };
  }
  // Sin ficha confirmada como suya no hay QR: ni a una ficha parecida ni a una búsqueda de su nombre.
  return { destino: '', tipoDestino: 'pendiente' };
}

function cargarFuenteTarjeta(kit: KitMarca) {
  const leer = (ruta: string): ArrayBuffer => {
    const bytes = leerRecurso(ruta);
    const copia = new Uint8Array(bytes.byteLength);
    copia.set(bytes);
    return copia.buffer;
  };
  const mapa: Record<string, { slug: string; solo400?: boolean }> = {
    'playfair display': { slug: 'playfair-display' },
    'dm serif display': { slug: 'dm-serif-display', solo400: true },
    fraunces: { slug: 'fraunces' },
    lora: { slug: 'lora' },
    'libre baskerville': { slug: 'libre-baskerville' },
    'plus jakarta sans': { slug: 'plus-jakarta-sans' },
    poppins: { slug: 'poppins' },
    montserrat: { slug: 'montserrat' },
    inter: { slug: 'inter' },
    nunito: { slug: 'nunito' },
    quicksand: { slug: 'quicksand' },
    raleway: { slug: 'raleway' },
    'josefin sans': { slug: 'josefin-sans' },
    'bebas neue': { slug: 'bebas-neue', solo400: true },
    oswald: { slug: 'oswald' },
    pacifico: { slug: 'pacifico', solo400: true },
    caveat: { slug: 'caveat' },
    'pixelify sans': { slug: 'pixelify-sans' },
  };
  const titulos = kit.tipografias?.titulos?.trim() || 'Plus Jakarta Sans';
  const cuerpo = kit.tipografias?.cuerpo?.trim() || 'Plus Jakarta Sans';
  const fonts: { name: string; data: ArrayBuffer; weight: 400 | 700; style: 'normal' }[] = [];
  const vistas = new Set<string>();

  for (const fam of [titulos, cuerpo, 'Plus Jakarta Sans']) {
    const k = fam.toLowerCase();
    if (vistas.has(k)) continue;
    vistas.add(k);
    const info = mapa[k] ?? { slug: 'plus-jakarta-sans' };
    const r400 = hayRecurso(`fuentes/${info.slug}-400.woff`) ? `fuentes/${info.slug}-400.woff` : 'fuentes/plus-jakarta-sans-400.woff';
    const r700 =
      !info.solo400 && hayRecurso(`fuentes/${info.slug}-700.woff`)
        ? `fuentes/${info.slug}-700.woff`
        : r400;
    fonts.push({ name: fam, data: leer(r400), weight: 400, style: 'normal' });
    fonts.push({ name: fam, data: leer(r700), weight: 700, style: 'normal' });
  }
  return { titulos, cuerpo, fonts };
}

async function renderizarTarjetaPng(
  kit: KitMarca,
  nombre: string,
  tituloTarjeta: string,
  subtituloTarjeta: string,
  qrPngBytes: Uint8Array,
): Promise<Uint8Array> {
  const col = paletaSegura(kit);
  const { titulos, cuerpo, fonts } = cargarFuenteTarjeta(kit);
  const qrDataUri = `data:image/png;base64,${Buffer.from(qrPngBytes).toString('base64')}`;
  const inkEncabezado = textoSobre(col.primario);

  const estrella = (key: number) => ({
    type: 'svg',
    props: {
      key,
      width: 38,
      height: 38,
      viewBox: '0 0 24 24',
      children: {
        type: 'path',
        props: {
          d: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
          fill: col.acento,
        },
      },
    },
  });

  const arbol = {
    type: 'div',
    props: {
      style: {
        width: '1080px',
        height: '1350px',
        boxSizing: 'border-box',
        display: 'flex',
        backgroundColor: col.primario,
        padding: '18px',
        fontFamily: cuerpo,
      },
      children: {
        type: 'div',
        props: {
          style: {
            width: '1044px',
            height: '1314px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            backgroundColor: col.fondo,
            overflow: 'hidden',
          },
          children: [
        // Encabezado con el color de la marca
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: col.primario,
              color: inkEncabezado,
              padding: '54px 64px 48px',
              gap: '14px',
            },
            children: [
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    fontSize: '26px',
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    opacity: 0.9,
                  },
                  children: nombre.toUpperCase(),
                },
              },
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    fontFamily: titulos,
                    fontSize: '56px',
                    fontWeight: 700,
                    textAlign: 'center',
                    lineHeight: 1.12,
                  },
                  children: tituloTarjeta,
                },
              },
            ],
          },
        },
        // Zona central con estrellas, subtítulo y el QR grande y nítido
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              flex: 1,
              padding: '44px 72px',
              gap: '30px',
            },
            children: [
              {
                type: 'div',
                props: {
                  style: { display: 'flex', gap: '12px' },
                  children: [0, 1, 2, 3, 4].map(estrella),
                },
              },
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    fontSize: '32px',
                    lineHeight: 1.38,
                    color: col.texto,
                    textAlign: 'center',
                    maxWidth: '820px',
                  },
                  children: subtituloTarjeta,
                },
              },
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    padding: '28px',
                    backgroundColor: '#FFFFFF',
                    borderRadius: '32px',
                    border: `6px solid ${col.acento}`,
                  },
                  children: {
                    type: 'img',
                    props: {
                      src: qrDataUri,
                      width: 470,
                      height: 470,
                      style: { width: '470px', height: '470px' },
                    },
                  },
                },
              },
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    backgroundColor: col.secundario,
                    color: textoSobre(col.secundario),
                    fontSize: '26px',
                    fontWeight: 700,
                    padding: '14px 34px',
                    borderRadius: '999px',
                  },
                  children: 'Apunta tu cámara aquí',
                },
              },
            ],
          },
        },
        // Pie de tarjeta
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              padding: '26px 48px',
              borderTop: `3px solid ${col.acento}`,
              fontSize: '24px',
              color: col.texto,
              opacity: 0.85,
            },
            children: kit.eslogan ? `${nombre} · ${kit.eslogan}` : `¡Gracias por apoyar a ${nombre}!`,
          },
        },
          ],
        },
      },
    },
  };

  const svg = await satori(arbol as never, { width: 1080, height: 1350, fonts });
  return svgAPngSeguro(svg, 1080);
}

async function construirTarjetaPdf(
  tarjetaPng: Uint8Array,
  nombre: string,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Tarjeta QR de reseñas - ${nombre}`);
  pdf.setCreator('DeskANT');

  // Hoja tamaño carta (8.5 × 11 in = 612 × 792 pt)
  const pagina = pdf.addPage([612, 792]);
  const imagen = await pdf.embedPng(tarjetaPng);
  const fuente = await pdf.embedFont(StandardFonts.Helvetica);

  // Tarjeta centrada en tamaño listo para mostrador (aprox 14 × 17.5 cm = 396 × 495 pt)
  const cardW = 396;
  const cardH = 495;
  const x = (612 - cardW) / 2;
  const y = (792 - cardH) / 2 + 24;

  // Guías discretas de corte
  pagina.drawRectangle({
    x: x - 6,
    y: y - 6,
    width: cardW + 12,
    height: cardH + 12,
    borderColor: rgb(0.72, 0.72, 0.72),
    borderWidth: 0.8,
    borderDashArray: [4, 4],
  });

  pagina.drawImage(imagen, { x, y, width: cardW, height: cardH });

  const nota = `Tarjeta de reseñas para ${nombre} · Imprime en opalina o cartulina y recorta por la línea punteada.`;
  const anchoNota = fuente.widthOfTextAtSize(nota, 10);
  pagina.drawText(nota, {
    x: Math.max(36, (612 - anchoNota) / 2),
    y: 72,
    size: 10,
    font: fuente,
    color: rgb(0.35, 0.35, 0.35),
  });

  return pdf.save();
}

function construirSimulado(ctx: ContextoConstruccion, destino: string, tipoDestino: TipoDestino): DatoQr {
  const base = datosBase(ctx);
  const ligaTexto = tipoDestino === 'pendiente' ? MARCADOR_ENLACE : destino;
  return {
    tituloTarjeta: preguntaResena(base),
    subtituloTarjeta: base.tieneNombre
      ? `Escanea el código y cuéntalo en Google. Tu opinión ayuda muchísimo a ${base.nombre}.`
      : 'Escanea el código y cuéntalo en Google. Tu opinión nos ayuda muchísimo.',
    mensajeWhatsapp: `¡Hola! Gracias por confiar en ${base.tieneNombre ? base.nombre : 'nosotros'}. Si te gustó ${loQueRecibio(base)}, ¿nos ayudas con una reseña en Google? Toma un minuto y nos ayuda mucho a que más gente nos conozca: ${ligaTexto}`,
    consejoCuandoPedir: 'Pídela justo cuando tu cliente te dice que le encantó, mientras lo tiene fresco.',
  };
}

export const construirQrResenas: Constructora = async (ctx) => {
  await ctx.avance('Preparando tu QR de reseñas…', 0.2);

  const nombre = nombreNegocio(ctx);
  const { destino, tipoDestino } = resolverDestinoResena(ctx);
  // Dirección visual (F6): la tarjeta va con los colores y letras de su marca y con lo que pidió al rehacer.
  const direccion = direccionVisual(ctx, 'qr');
  const col = paletaSegura(direccion.kit);

  const sistema = `Eres la hormiguita de Visibilidad de DeskANT.
Tu tarea: escribir los textos breves y cálidos para la tarjeta imprimible con QR de reseñas y el mensaje de WhatsApp para pedir reseñas a clientes felices.

Reglas:
- Español de México, de tú, amable y nada rogón ni robótico.
- tituloTarjeta: máximo 50 caracteres (ej. "¿Te gustó tu pastel?" o "¿Te gustó cómo te atendimos?").
- subtituloTarjeta: máximo 100 caracteres, claro y directo.
- mensajeWhatsapp: listo para copiar y mandar por WhatsApp; incluye ${tipoDestino === 'pendiente' ? `el marcador ${MARCADOR_ENLACE} tal cual (todavía no hay enlace: no escribas ninguno)` : `exactamente este enlace: ${destino}`}.
- NO inventes descuentos ni premios a cambio de reseñas (Google prohíbe pagar o regalar cosas por reseñas).

${REGLAS_COMUNES_F}`;

  const entrada = construirResumenDatos(
    ctx,
    tipoDestino === 'pendiente'
      ? `Todavía no hay una ficha de Google confirmada como suya, así que no hay enlace para el QR. El mensaje lleva el marcador ${MARCADOR_ENLACE}.`
      : `Enlace de destino del QR (${tipoDestino}): ${destino}`,
  );

  const respaldo = construirSimulado(ctx, destino, tipoDestino);
  const ia = await generarConRespaldo(ctx, {
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaQr,
    esfuerzo: 'low',
    maxTokens: 3000,
    etiqueta: 'construir:qr_resenas',
    reservaMs: 25_000,
    maxMs: 60_000,
    respaldo: () => respaldo,
  });
  const elegir = (v: string | undefined, min: number, max: number, alterno: string) => {
    const t = limpiarTexto(v ?? '');
    return t.length >= min && t.length <= max ? t : alterno;
  };
  const dato: DatoQr = {
    tituloTarjeta: elegir(ia.dato.tituloTarjeta, 6, 48, respaldo.tituloTarjeta),
    subtituloTarjeta: elegir(ia.dato.subtituloTarjeta, 10, 110, respaldo.subtituloTarjeta),
    mensajeWhatsapp: elegir(ia.dato.mensajeWhatsapp, 20, 420, respaldo.mensajeWhatsapp),
    consejoCuandoPedir: elegir(ia.dato.consejoCuandoPedir, 15, 260, respaldo.consejoCuandoPedir),
  };
  // Nada de premios ni descuentos a cambio de reseñas (Google lo prohíbe).
  if (/descuento|regalo|gratis|premio|promoci|cup[oó]n/i.test(dato.mensajeWhatsapp)) dato.mensajeWhatsapp = respaldo.mensajeWhatsapp;
  // El único enlace posible es el destino confirmado; sin destino, ninguno (solo el marcador).
  const enlacesDelMensaje = dato.mensajeWhatsapp.match(/https?:\/\/\S+/gi) ?? [];
  if (enlacesDelMensaje.some((u) => !destino || !u.startsWith(destino.slice(0, 40)))) dato.mensajeWhatsapp = respaldo.mensajeWhatsapp;
  if (tipoDestino === 'pendiente' && !dato.mensajeWhatsapp.includes(MARCADOR_ENLACE)) dato.mensajeWhatsapp = `${dato.mensajeWhatsapp.trim()} ${MARCADOR_ENLACE}`;

  if (tipoDestino === 'pendiente') return entregarSinFicha(ctx, dato, ia.fallo, ia.deIA);

  await ctx.avance('Dibujando tu QR y tarjeta…', 0.55);

  const colorQr = colorSeguroQr(col.secundario);
  const qrBuffer = await QRCode.toBuffer(destino, {
    type: 'png',
    width: 600,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: colorQr, light: '#FFFFFF' },
  });
  const qrBytes = new Uint8Array(qrBuffer);

  const tarjetaPng = await renderizarTarjetaPng(
    direccion.kit,
    nombre,
    ajustarSinCorte(textoSinEmojis(dato.tituloTarjeta), 56),
    ajustarSinCorte(textoSinEmojis(dato.subtituloTarjeta), 108),
    qrBytes,
  );
  const tarjetaPdf = await construirTarjetaPdf(tarjetaPng, nombre);

  const mensajeFinal = !dato.mensajeWhatsapp.includes(destino) ? `${dato.mensajeWhatsapp.trim()}\n${destino}` : dato.mensajeWhatsapp.trim();

  const textoArchivo = [
    `QR Y MENSAJE PARA PEDIR RESEÑAS — ${nombre.toUpperCase()}`,
    '='.repeat(56),
    '',
    `Enlace del QR: ${destino}`,
    tipoDestino === 'writereview'
      ? '(Lleva directo al cuadro de escribir reseña en Google)'
      : '(Lleva a tu ficha en Google Maps; ahí tocan "Opiniones" → "Escribir una opinión")',
    '',
    'MENSAJE LISTO PARA WHATSAPP:',
    mensajeFinal,
    '',
    'CUÁNDO PEDIRLA:',
    dato.consejoCuandoPedir,
    '',
    'ARCHIVOS INCLUIDOS:',
    '- qr-resenas.png: solo el código QR en alta calidad.',
    '- tarjeta-resenas.png: tarjeta lista para compartir o imprimir.',
    '- tarjeta-resenas.pdf: hoja tamaño carta lista para imprimir y recortar.',
    '',
  ].join('\n');

  await ctx.avance('Guardando tus archivos…', 0.85);

  const [archQr, archTarjetaPng, archTarjetaPdf, archTxt, miniatura] = await Promise.all([
    ctx.archivos.guardar({ nombre: 'qr-resenas.png', mime: 'image/png', bytes: qrBytes, origen: 'generado' }),
    ctx.archivos.guardar({ nombre: 'tarjeta-resenas.png', mime: 'image/png', bytes: tarjetaPng, origen: 'generado' }),
    ctx.archivos.guardar({ nombre: 'tarjeta-resenas.pdf', mime: 'application/pdf', bytes: tarjetaPdf, origen: 'generado' }),
    guardarArchivoTexto(ctx, 'mensaje-pedir-resenas.txt', textoArchivo),
    crearMiniaturaMarca(ctx, 'miniatura-qr-resenas.png', 'Pedir reseñas', 'QR + tarjeta lista'),
  ]);

  // Lo visual primero (vuelta del dueño): su QR y su tarjeta arriba; los avisos, abajo.
  const vista: BloqueVista[] = [
    {
      tipo: 'qr',
      titulo: 'Tu código QR para pedir reseñas',
      imagenUrl: archQr.url,
      destino,
      mensaje: mensajeFinal,
    },
    {
      tipo: 'imagen',
      titulo: 'Tarjeta lista para imprimir (PNG y PDF)',
      url: archTarjetaPng.url,
      alt: `Tarjeta imprimible con QR de reseñas para ${nombre}`,
      fondo: 'claro',
    },
  ];
  if (ia.fallo) vista.push({ tipo: 'aviso', tono: 'info', texto: AVISO_RESPALDO });
  const cambiosImagen = avisoDeCambios(direccion);
  if (cambiosImagen) vista.push({ tipo: 'aviso', tono: 'info', texto: cambiosImagen });

  if (tipoDestino === 'ficha') {
    vista.push({
      tipo: 'aviso',
      tono: 'info',
      texto:
        'Tu QR abre tu ficha de Google Maps; ahí tus clientes tocan "Escribir una opinión". Si en Google Business copias tu enlace de "Pedir opiniones" y me lo pasas, lo cambio para que abra directo las estrellas.',
    });
  }

  vista.push(
    {
      tipo: 'campos',
      titulo: 'Listo para copiar y mandar por WhatsApp',
      campos: [
        { etiqueta: 'Mensaje para WhatsApp', valor: mensajeFinal, copiable: true },
        { etiqueta: 'Enlace del QR', valor: destino, copiable: true },
      ],
    },
    {
      tipo: 'archivo',
      titulo: 'Tarjeta imprimible en tamaño carta (PDF)',
      archivo: archTarjetaPdf,
      vistaUrl: archTarjetaPng.url,
    },
    {
      tipo: 'pasos',
      titulo: 'Cómo sacarle provecho',
      pasos: [
        {
          titulo: 'Imprime el PDF en opalina o cartulina',
          detalle: 'Pon la tarjeta junto a tu caja, en tu mostrador o dentro de las bolsas de entrega.',
        },
        {
          titulo: 'Manda el mensaje de WhatsApp a tus clientes felices',
          detalle: dato.consejoCuandoPedir,
        },
      ],
    },
  );

  await ctx.avance('Tu QR y tarjeta están listos', 1);

  return {
    titulo: 'Tu QR para pedir reseñas',
    contenido: { ...dato, destino, tipoDestino, mensajeFinal, deIA: ia.deIA, direccion: direccionParaGuardar(direccion) },
    vista,
    archivos: [archQr, archTarjetaPng, archTarjetaPdf, archTxt],
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    inspeccion: {
      rubrica:
        'QR real escaneable con el enlace confirmado (sin placeId inventado), mensaje cálido para WhatsApp sin ofrecer descuentos a cambio de reseñas, tarjeta imprimible con los colores del negocio en PNG y PDF.',
    },
  };
};

/**
 * Sin ficha confirmada como suya: no hay QR (no queremos que sus clientes terminen reseñando otro lugar).
 * Se entrega el mensaje para pedir reseñas, cómo sacar su enlace y la promesa clara de hacer el QR y la
 * tarjeta en cuanto lo pegue en el chat.
 */
async function entregarSinFicha(ctx: ContextoConstruccion, dato: DatoQr, falloIA: boolean, deIA: boolean): Promise<ResultadoConstruccion> {
  const base = datosBase(ctx);
  const parecida = fichaSinConfirmar(ctx);
  const mensaje = dato.mensajeWhatsapp.trim();
  const pasos = [
    {
      titulo: 'Crea tu ficha de Google (o ábrela si ya tienes una)',
      detalle: 'Te la dejé lista para copiar en «Tu ficha de Google», aquí mismo. Es gratis.',
      enlace: { texto: 'Ir a Google Business', url: 'https://business.google.com/' },
    },
    {
      titulo: 'Toca «Pedir opiniones»',
      detalle: 'En tu perfil de negocio busca «Pedir opiniones» (a veces dice «Obtener más opiniones») y copia el enlace que te da Google.',
    },
    {
      titulo: 'Pégame ese enlace aquí en el chat',
      detalle: 'Con él te hago el código QR y la tarjeta para imprimir, con tus colores, y lo pongo en tu mensaje.',
    },
  ];

  const textoArchivo = [
    `CÓMO PEDIR RESEÑAS${base.tieneNombre ? ` — ${base.nombre.toUpperCase()}` : ''}`,
    '='.repeat(56),
    '',
    'Todavía no tengo una ficha de Google confirmada como tuya, así que no armé un código QR: no quiero que tus clientes terminen reseñando otro lugar.',
    '',
    'CÓMO SACAR TU ENLACE PARA PEDIR RESEÑAS:',
    ...pasos.map((p, i) => `${i + 1}. ${p.titulo} — ${p.detalle}${p.enlace ? ` (${p.enlace.url})` : ''}`),
    '',
    `MENSAJE LISTO PARA WHATSAPP (cambia ${MARCADOR_ENLACE} por tu enlace):`,
    mensaje,
    '',
    'CUÁNDO PEDIRLA:',
    dato.consejoCuandoPedir,
    '',
  ].join('\n');

  await ctx.avance('Guardando tu mensaje…', 0.85);
  const [archTxt, miniatura] = await Promise.all([
    guardarArchivoTexto(ctx, 'como-pedir-resenas.txt', textoArchivo),
    crearMiniaturaMarca(ctx, 'miniatura-qr-resenas.png', 'Pedir reseñas', 'Tu mensaje listo'),
  ]);

  const vista: BloqueVista[] = [];
  if (falloIA) vista.push({ tipo: 'aviso', tono: 'info', texto: AVISO_RESPALDO });
  vista.push({
    tipo: 'aviso',
    tono: 'info',
    texto:
      'Todavía no tengo una ficha de Google confirmada como tuya, así que no armé un código QR: no quiero que tus clientes terminen reseñando otro lugar. En cuanto tengas tu ficha, pégame aquí tu enlace para pedir opiniones y te hago el QR y la tarjeta para imprimir.',
  });
  if (parecida) {
    vista.push({
      tipo: 'aviso',
      tono: 'info',
      texto: `En Google Maps vi una ficha con un nombre parecido (${describirFichaParecida(parecida)}), pero no coincide con tus datos, así que no la usé. Si sí es tuya, pégame su enlace y con ese te hago el QR.`,
    });
  }
  vista.push(
    { tipo: 'pasos', titulo: 'Cómo sacar tu enlace para pedir reseñas', pasos },
    {
      tipo: 'campos',
      titulo: 'Tu mensaje para pedir reseñas',
      campos: [
        { etiqueta: `Mensaje para WhatsApp (cambia ${MARCADOR_ENLACE} por tu enlace)`, valor: mensaje, copiable: true },
        { etiqueta: 'Cuándo pedirla', valor: dato.consejoCuandoPedir, copiable: false },
      ],
    },
  );

  await ctx.avance('Tu mensaje para pedir reseñas está listo', 1);
  return {
    titulo: 'Tu mensaje para pedir reseñas',
    contenido: { ...dato, destino: null, tipoDestino: 'pendiente', mensajeFinal: mensaje, fichaParecidaSinConfirmar: parecida ? describirFichaParecida(parecida) : null, deIA },
    vista,
    archivos: [archTxt],
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    // H-46: sin pregunta propia en la plática; la de la ficha ya lo cubre y los pasos de arriba dicen cómo pasarlo.
    inspeccion: {
      rubrica:
        'Sin ficha de Google confirmada como suya NO debe haber código QR ni enlace a otro lugar (ni a una ficha parecida ni a una búsqueda de su nombre): mensaje cálido con el marcador para su enlace, pasos claros para sacar su enlace de "Pedir opiniones", sin ofrecer descuentos a cambio de reseñas. Español de México de tú, sin tecnicismos.',
    },
  };
}
