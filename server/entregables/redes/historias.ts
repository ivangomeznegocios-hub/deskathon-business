/**
 * Constructora P1: `historias_guiones`
 * 3 historias verticales (imagen 1080×1920 con marca + texto/idea de sticker)
 * y 2 guiones cortos de video (Reels / TikTok) fáciles de grabar con celular.
 */
import { z } from 'zod';
import type { ArchivoRef, BloqueVista, PublicacionVista } from '../../../shared/contrato';
import type { Constructora, ContextoConstruccion } from '../../tipos';
import {
  REGLAS_COMUNES_F,
  armarHashtag,
  cargarFotosReales,
  construirResumenDatos,
  enlaceWhatsapp,
  guardarArchivoTexto,
  nombreNegocio,
  redesElegidasDelNegocio,
} from './comun';
import { componerImagenMarca, crearMiniaturaMarca } from './imagenes';
import { type DatosBase, datosBase, ofertaBreve } from './negocio';
import { AVISO_RESPALDO, ajustarSinCorte, generarConRespaldo, limpiarTexto, primeraQueQuepa } from './seguro';

const EsquemaHistoriasGuiones = z.object({
  historias: z
    .array(
      z.object({
        orden: z.string().describe('Por ejemplo "Historia 1 · Encuesta".'),
        etiquetaImagen: z.string().describe('1 a 3 palabras.'),
        tituloImagen: z.string().describe('Máximo 48 caracteres.'),
        subtituloImagen: z.string().describe('Máximo 95 caracteres. En la historia 2 van 3 pasos así: "1. … 2. … 3. …" (máximo 150 caracteres).'),
        llamadaImagen: z.string().describe('2 a 4 palabras.'),
        stickerSugerido: z.string().describe('Qué sticker poner y con qué texto.'),
        textoAcompanamiento: z.string().describe('Cómo usarla, una o dos frases.'),
      }),
    )
    .describe('Exactamente 3: encuesta, así trabajas, invitación.'),
  guiones: z
    .array(
      z.object({
        titulo: z.string(),
        duracion: z.string().describe('Por ejemplo "25 a 30 segundos".'),
        objetivo: z.string(),
        escenas: z.array(z.object({ momento: z.string(), seVe: z.string(), seDice: z.string() })).describe('3 a 5 escenas.'),
      }),
    )
    .describe('Exactamente 2 guiones.'),
  consejoGrabacion: z.string().describe('Solo cómo grabar con el celular (luz, sonido, encuadre, duración), máximo 280 caracteres. Nada de datos del negocio.'),
});

type DatoHistorias = z.infer<typeof EsquemaHistoriasGuiones>;

function encuestaDe(base: DatosBase): { titulo: string; sticker: string } {
  if (base.productos.length >= 2) {
    return { titulo: base.arquetipo === 'comida' ? '¿Qué se te antoja más?' : '¿Cuál te gusta más?', sticker: `Encuesta: "${ajustarSinCorte(base.productos[0], 24)}" / "${ajustarSinCorte(base.productos[1], 24)}"` };
  }
  switch (base.arquetipo) {
    case 'servicio':
      return { titulo: '¿Esperas a que algo falle para arreglarlo?', sticker: 'Encuesta: "Sí, siempre 😅" / "Reviso antes"' };
    case 'comida':
    case 'a_pedido':
      return { titulo: '¿Para qué ocasión nos pedirías?', sticker: 'Encuesta: "Cumpleaños" / "Otra fiesta"' };
    case 'belleza':
      return { titulo: '¿Cada cuánto te consientes?', sticker: 'Encuesta: "Cada mes" / "En ocasiones"' };
    case 'salud':
      return { titulo: '¿Cuándo fue tu última revisión?', sticker: 'Encuesta: "Este año" / "Ya ni me acuerdo"' };
    case 'educacion':
      return { titulo: '¿Qué te gustaría aprender?', sticker: 'Cajita de preguntas: "Cuéntanos qué te gustaría aprender"' };
    case 'empresas':
      return { titulo: '¿Qué cuidas más en un proveedor?', sticker: 'Encuesta: "Tiempos de entrega" / "Calidad"' };
    case 'tienda':
      return { titulo: '¿Qué estás buscando?', sticker: 'Cajita de preguntas: "¿Qué te gustaría encontrar?"' };
    default:
      return { titulo: '¿Ya nos conocías?', sticker: 'Encuesta: "Sí" / "Apenas"' };
  }
}

function construirSimulado(ctx: ContextoConstruccion): DatoHistorias {
  const base = datosBase(ctx);
  const v = base.vocab;
  const contacto = enlaceWhatsapp(ctx) ? 'Escríbenos por WhatsApp' : 'Mándanos mensaje directo';
  const contactoMin = contacto.charAt(0).toLowerCase() + contacto.slice(1);
  const encuesta = encuestaDe(base);
  const queBuscan = (base.productos[0] ?? ofertaBreve(base, 28)).toLowerCase();
  const minus = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
  const aperturaConsejo = /^\d/.test(v.consejo.titulo)
    ? `Te comparto ${minus(v.consejo.titulo)}. Guárdalo para cuando lo necesites.`
    : `${v.consejo.titulo}, toma nota. Guárdalo para cuando lo necesites.`;

  return {
    historias: [
      {
        orden: 'Historia 1 · Encuesta',
        etiquetaImagen: 'Encuesta',
        tituloImagen: encuesta.titulo,
        subtituloImagen: 'Responde en la encuesta de abajo',
        llamadaImagen: 'Vota aquí',
        stickerSugerido: encuesta.sticker,
        textoAcompanamiento: 'Pon el sticker abajo al centro, donde se toca fácil. Al otro día comparte el resultado.',
      },
      {
        orden: 'Historia 2 · Así trabajamos',
        etiquetaImagen: 'Paso a paso',
        tituloImagen: v.proceso.titulo,
        subtituloImagen: `1. ${v.proceso.antes} 2. ${v.pasos[1]} 3. ${v.proceso.despues}`,
        llamadaImagen: 'Pregúntanos',
        stickerSugerido: 'Cajita de preguntas: "¿Qué te gustaría saber de cómo trabajamos?"',
        textoAcompanamiento: 'Contesta en otra historia las preguntas que te lleguen: así la gente ve que sí respondes.',
      },
      {
        orden: 'Historia 3 · Invitación',
        etiquetaImagen: 'Escríbenos',
        tituloImagen: primeraQueQuepa(48, `¿Buscas ${queBuscan}${base.enCiudad}?`, `¿Buscas ${queBuscan}?`, `¿Buscas ${ofertaBreve(base, 36).toLowerCase()}?`),
        subtituloImagen: `${contacto} y cuéntanos qué necesitas.`,
        llamadaImagen: base.contacto.corta,
        stickerSugerido: enlaceWhatsapp(ctx) ? 'Sticker de enlace a tu WhatsApp' : 'Cajita de preguntas: "¿Qué necesitas? Te contestamos por mensaje"',
        textoAcompanamiento: 'Cierra las 3 historias invitando a escribirte en un toque.',
      },
    ],
    guiones: [
      {
        titulo: base.tieneNombre ? `Así trabajamos en ${base.nombre}` : 'Así trabajamos',
        duracion: '25 a 30 segundos',
        objetivo: 'Que la gente vea tu trabajo real y te tenga confianza.',
        escenas: [
          {
            momento: '0–3 seg',
            seVe: 'Tú saludando a la cámara en tu lugar de trabajo.',
            seDice: base.tieneNombre ? `¡Hola! Así trabajamos en ${base.nombre}.` : '¡Hola! Te enseño cómo trabajamos.',
          },
          { momento: '4–12 seg', seVe: 'Clips cortos de cómo empiezas: escuchar, revisar o preparar.', seDice: `Primero, ${minus(v.proceso.antes)}.` },
          { momento: '13–22 seg', seVe: 'Tus manos trabajando, de cerca y con buena luz.', seDice: `Después, ${minus(v.pasos[1])}, y nos ponemos manos a la obra.` },
          { momento: '23–30 seg', seVe: 'El resultado terminado y tú señalando hacia abajo.', seDice: `${v.proceso.despues}. ${base.esEmpresas ? '¿Platicamos?' : '¿Te late?'} ${contacto}.` },
        ],
      },
      {
        titulo: v.consejo.titulo,
        duracion: '20 a 30 segundos',
        objetivo: 'Dar un consejo útil para que te guarden y te recomienden.',
        escenas: [
          { momento: '0–3 seg', seVe: 'Tú a cuadro, con luz de frente.', seDice: aperturaConsejo },
          { momento: '4–20 seg', seVe: 'Cuentas con los dedos mientras hablas.', seDice: `Uno: ${minus(v.consejo.puntos[0])}. Dos: ${minus(v.consejo.puntos[1])}. Tres: ${minus(v.consejo.puntos[2])}.` },
          { momento: '21–28 seg', seVe: 'Tú despidiéndote con una sonrisa.', seDice: `Y si te queda alguna duda, ${contactoMin}.` },
        ],
      },
    ],
    consejoGrabacion:
      'Graba en vertical con la cámara de atrás de tu celular, cerca de una ventana con luz de día. No necesitas micrófono: habla claro, despacio y en un lugar sin ruido.',
  };
}

export const construirHistoriasGuiones: Constructora = async (ctx) => {
  await ctx.avance('Escribiendo tus historias y guiones…', 0.2);

  const nombre = nombreNegocio(ctx);
  const redes = redesElegidasDelNegocio(ctx);
  const redHistoria = redes.find((r) => /instagram|facebook/i.test(r)) ?? redes[0] ?? 'Instagram';

  const sistema = `Eres la hormiguita especialista en Redes Sociales de DeskANT.
Tu tarea: crear 3 historias verticales listas para publicar en secuencia y 2 guiones de video corto (25 a 45 segundos) súper fáciles de grabar con un celular normal.

Reglas:
- Exactamente 3 historias pensadas para subir el mismo día (1: interacción/encuesta, 2: proceso o producto real, 3: invitación directa a escribirte).
- Cada historia lleva texto muy corto para la imagen vertical (título máx 48 caracteres, subtítulo máx 95 caracteres) y la sugerencia exacta de qué sticker interactivo poner.
- Exactamente 2 guiones de video corto con 3 a 5 escenas claras (momento, qué se ve en cámara, qué se dice en voz natural mexicana).
- CERO precios inventados, CERO promociones inventadas, CERO horarios inventados, CERO tecnicismos ("hook", "storytelling", "CTA", "engagement", "algoritmo").
- El consejo para grabar habla solo de cómo grabar (luz, sonido, encuadre, duración): nada de teléfonos ni de otros datos del negocio.

${REGLAS_COMUNES_F}`;

  const entrada = construirResumenDatos(ctx, 'Crea las 3 historias y los 2 guiones fáciles de grabar.');

  const respaldo = construirSimulado(ctx);
  const ia = await generarConRespaldo(ctx, {
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaHistoriasGuiones,
    esfuerzo: 'low',
    maxTokens: 6000,
    etiqueta: 'construir:historias_guiones',
    reservaMs: 35_000,
    maxMs: 100_000,
    respaldo: () => respaldo,
  });
  // Lo que el dueño lee, dice o pega va en frases completas: nunca cortado con "…".
  const t = (x: string | undefined, max: number, alt: string, min = 2) => {
    const v = limpiarTexto(x ?? '');
    return v.length >= min ? ajustarSinCorte(v, max) : alt;
  };
  // El consejo para grabar es solo de grabación: se quitan las frases con teléfonos u otros datos del negocio.
  const consejoIA = limpiarTexto(ia.dato.consejoGrabacion ?? '')
    .split(/(?<=[.!?])\s+/)
    .filter((f) => !/\d{2,4}[\s.-]?\d{3,4}[\s.-]?\d{4}|tel[eé]fono|whats|google|instagram|facebook/i.test(f))
    .join(' ');
  const historiasIA = Array.isArray(ia.dato.historias) ? ia.dato.historias : [];
  const guionesIA = Array.isArray(ia.dato.guiones) ? ia.dato.guiones : [];
  const dato: DatoHistorias = {
    historias: respaldo.historias.map((r, i) => {
      const h = historiasIA[i];
      if (!h) return r;
      return {
        orden: t(h.orden, 40, r.orden),
        etiquetaImagen: t(h.etiquetaImagen, 22, r.etiquetaImagen),
        tituloImagen: t(h.tituloImagen, 52, r.tituloImagen, 4),
        subtituloImagen:
          i === 1
            ? /^1[.)]\s.+\s2[.)]\s.+\s3[.)]\s/.test(limpiarTexto(h.subtituloImagen ?? '')) && limpiarTexto(h.subtituloImagen ?? '').length <= 170
              ? limpiarTexto(h.subtituloImagen ?? '')
              : r.subtituloImagen
            : t(h.subtituloImagen, 110, r.subtituloImagen, 4),
        llamadaImagen: t(h.llamadaImagen, 26, r.llamadaImagen),
        stickerSugerido: t(h.stickerSugerido, 140, r.stickerSugerido, 6),
        textoAcompanamiento: t(h.textoAcompanamiento, 280, r.textoAcompanamiento, 10),
      };
    }),
    guiones: respaldo.guiones.map((r, i) => {
      const g = guionesIA[i];
      const escenas = (Array.isArray(g?.escenas) ? g.escenas : [])
        .map((e) => ({ momento: t(e.momento, 36, ''), seVe: t(e.seVe, 220, '', 6), seDice: t(e.seDice, 280, '', 6) }))
        .filter((e) => e.momento && e.seVe && e.seDice)
        .slice(0, 5);
      if (!g || escenas.length < 3) return r;
      return { titulo: t(g.titulo, 80, r.titulo, 4), duracion: t(g.duracion, 30, r.duracion), objetivo: t(g.objetivo, 160, r.objetivo, 8), escenas };
    }),
    consejoGrabacion: t(consejoIA, 280, respaldo.consejoGrabacion, 15),
  };

  await ctx.avance('Diseñando tus 3 historias verticales…', 0.55);

  // Fotos reales solo donde lucen: la encuesta (1) y la invitación (3). La 2 es una lista de pasos.
  // Sin fotos del negocio no se usa arte genérico: el diseño de marca basta.
  const fotosReales = await cargarFotosReales(ctx, 2);
  const fotoDe = [fotosReales[0] ?? null, null, fotosReales[1] ?? null];
  const disenos: Array<{ plantilla: string; variante: number }> = [
    { plantilla: fotoDe[0] ? 'foto_franja' : 'tipografia', variante: 1 },
    { plantilla: 'tip', variante: 2 },
    { plantilla: 'promocion', variante: 1 },
  ];
  const usoAmbientacion = false;

  const imagenesHistorias = await Promise.all(
    dato.historias.map(async (hist, i) => {
      const foto = fotoDe[i];
      const img = await componerImagenMarca({
        formato: 'historia',
        plantilla: disenos[i].plantilla as Parameters<typeof componerImagenMarca>[0]['plantilla'],
        kit: ctx.kit,
        titulo: hist.tituloImagen,
        texto: hist.subtituloImagen,
        etiqueta: hist.etiquetaImagen,
        llamada: hist.llamadaImagen,
        foto: foto?.bytes ?? null,
        fotoMime: foto?.mime,
        variante: disenos[i].variante,
        salida: foto ? 'jpeg' : 'png',
      });

      const ext = img.mime === 'image/jpeg' ? 'jpg' : 'png';
      const arch = await ctx.archivos.guardar({
        nombre: `historia-0${i + 1}.${ext}`,
        mime: img.mime,
        bytes: img.bytes,
        origen: 'generado',
      });
      return { arch, hist };
    }),
  );

  await ctx.avance('Guardando tus guiones…', 0.85);

  const tagMarca = armarHashtag(nombre);
  const publicacionesHistorias: PublicacionVista[] = imagenesHistorias.map(({ arch, hist }) => ({
    dia: hist.orden,
    red: redHistoria,
    imagenUrl: arch.url,
    texto: `${hist.textoAcompanamiento}\nSticker sugerido: ${hist.stickerSugerido}`,
    hashtags: [tagMarca],
    formato: 'historia',
  }));

  const lineasTxt: string[] = [
    `HISTORIAS Y GUIONES DE VIDEO CORTO — ${nombre.toUpperCase()}`,
    '='.repeat(58),
    '',
    '=== 3 HISTORIAS EN SECUENCIA ===',
    ...imagenesHistorias.flatMap(({ arch, hist }, i) => [
      `${i + 1}. ${hist.orden} (archivo: ${arch.nombre})`,
      `   Título en imagen: ${hist.tituloImagen}`,
      `   Sticker sugerido: ${hist.stickerSugerido}`,
      `   Cómo usarla: ${hist.textoAcompanamiento}`,
      '',
    ]),
    '=== 2 GUIONES DE VIDEO CORTO (REELS / TIKTOK) ===',
    ...dato.guiones.flatMap((g, i) => [
      `GUION ${i + 1}: ${g.titulo} (${g.duracion})`,
      `Objetivo: ${g.objetivo}`,
      ...g.escenas.map((e) => `  [${e.momento}]\n    Qué se ve: ${e.seVe}\n    Qué dices: "${e.seDice}"`),
      '',
    ]),
    'CONSEJO RÁPIDO PARA GRABAR CON TU CELULAR:',
    dato.consejoGrabacion,
    '',
  ];

  const [archivoTxt, miniatura] = await Promise.all([
    guardarArchivoTexto(ctx, 'historias-y-guiones.txt', lineasTxt.join('\n')),
    crearMiniaturaMarca(ctx, 'miniatura-historias.png', 'Historias y video', '3 historias + 2 guiones'),
  ]);

  const archivos: ArchivoRef[] = [...imagenesHistorias.map((r) => r.arch), archivoTxt];

  const vista: BloqueVista[] = [];
  if (ia.fallo) vista.push({ tipo: 'aviso', tono: 'info', texto: AVISO_RESPALDO });
  if (fotosReales.length === 0) {
    vista.push({
      tipo: 'aviso',
      tono: 'info',
      texto: 'Las armé con tus colores. Si me pasas fotos de tu trabajo, la encuesta y la invitación se ven todavía mejor con ellas.',
    });
  }

  vista.push(
    {
      tipo: 'publicaciones',
      titulo: 'Tus 3 historias listas (formato vertical)',
      publicaciones: publicacionesHistorias,
    },
    ...dato.guiones.map(
      (g): BloqueVista => ({
        tipo: 'guion',
        titulo: g.titulo,
        duracion: g.duracion,
        escenas: g.escenas,
      }),
    ),
    {
      tipo: 'texto',
      titulo: 'Consejo para grabar fácil con tu celular',
      texto: dato.consejoGrabacion,
    },
  );

  await ctx.avance('Historias y guiones listos', 1);

  return {
    titulo: 'Tus historias y guiones',
    contenido: { ...dato, usoAmbientacion, deIA: ia.deIA },
    vista,
    archivos,
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    inspeccion: {
      rubrica:
        'Debe incluir 3 historias verticales con imagen de marca y sticker sugerido + 2 guiones cortos fáciles de grabar con celular. Español de México de tú, sin tecnicismos ni datos inventados.',
    },
  };
};
