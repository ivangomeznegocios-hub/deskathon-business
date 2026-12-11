/**
 * Constructora P0 (imprescindible): `respuestas_resenas`
 * Redacta una respuesta cálida y concreta para CADA reseña real leída en
 * `ctx.lecturas.google.resenas` (primero las que siguen sin respuesta).
 * Si no hay reseñas leídas, NUNCA inventa: explica cómo conseguirlas y remite al QR.
 */
import { z } from 'zod';
import type { BloqueVista } from '../../../shared/contrato';
import type { Constructora, ContextoConstruccion } from '../../tipos';
import {
  REGLAS_COMUNES_F,
  construirResumenDatos,
  guardarArchivoTexto,
  nombreNegocio,
  telefonoMostrable,
} from '../redes/comun';
import { crearMiniaturaMarca } from '../redes/imagenes';

const EsquemaRespuestas = z.object({
  respuestas: z.array(
    z.object({
      indice: z.number().int().min(0),
      respuesta: z.string().min(15).max(700),
    }),
  ),
});

interface ResenaReal {
  autor: string;
  estrellas: number | null;
  texto: string;
  fecha: string | null;
  respondida: boolean;
  respuesta: string | null;
}

function respuestaSimuladaPara(r: ResenaReal, nombre: string, telefono: string | null, indice: number): string {
  const primerNombre = r.autor.trim().split(/\s+/)[0] || 'hola';
  const txt = r.texto.trim().toLowerCase();
  const soloEstrellas = txt.length === 0;
  const esMala = (r.estrellas ?? 5) <= 3 || /tarde|mal|problema|demora|lento|caro|error|queja|fr[ií]o|retras/i.test(txt);

  if (soloEstrellas && esMala) {
    const contacto = telefono
      ? `Si gustas contarnos qué pasó al ${telefono}, nos encantaría escucharte y mejorar.`
      : 'Si gustas contarnos por mensaje qué podemos mejorar, te escuchamos con toda atención.';
    return `${primerNombre}, gracias por darnos tu calificación. Sentimos mucho no haber estado a la altura esta vez en ${nombre}. ${contacto}`;
  }
  if (soloEstrellas) {
    return `¡Muchas gracias por tus ${r.estrellas ?? 5} estrellas, ${primerNombre}! Nos da muchísimo gusto saber que te llevaste una buena experiencia en ${nombre}. ¡Aquí te esperamos pronto!`;
  }

  if (esMala) {
    const detalleProblema = /tarde|retras|demora|esper/i.test(txt)
      ? 'una sincera disculpa por el retraso en la entrega. Ya revisamos nuestros tiempos y rutas para llegar siempre con margen'
      : 'una sincera disculpa por el inconveniente. Tomamos muy en serio lo que nos compartes para corregirlo de inmediato';
    const contacto = telefono
      ? `Si gustas, escríbenos directo al ${telefono} para platicarlo contigo personalmente.`
      : 'Si gustas, escríbenos directo por mensaje para atenderlo contigo personalmente.';
    return `${primerNombre}, gracias por decírnoslo con honestidad y ${detalleProblema}. ${contacto} Ojalá nos des otra oportunidad de atenderte en ${nombre} como mereces.`;
  }

  if (/boda|novi|matrimoni/i.test(txt)) {
    return `¡Muchas gracias, ${primerNombre}! Qué honor haber sido parte de un día tan especial como su boda. Les deseamos muchísima felicidad y aquí tienen su casa en ${nombre} para muchos aniversarios más.`;
  }
  if (/cumplea|hijos|familia|fiesta/i.test(txt)) {
    return `¡Gracias de corazón, ${primerNombre}! Nos llena de alegría acompañarlos en las celebraciones de tu familia. Aquí en ${nombre} siempre los recibimos con muchísimo gusto.`;
  }

  const variantes = [
    `¡Muchísimas gracias, ${primerNombre}! Qué gusto leer tu comentario y saber que te llevaste una gran experiencia en ${nombre}. Aquí te esperamos cuando se te vuelva a ofrecer.`,
    `¡Gracias por tomarte el tiempo de escribirnos, ${primerNombre}! Comentarios así nos motivan todos los días en ${nombre}. ¡Será un gusto volver a atenderte pronto!`,
  ];
  return variantes[indice % variantes.length];
}

export const construirRespuestasResenas: Constructora = async (ctx) => {
  await ctx.avance('Leyendo tus reseñas reales…', 0.2);

  const g = ctx.lecturas.google;
  const realesRaw = g?.resenas ?? [];
  const nombre = nombreNegocio(ctx);

  // Caso sin reseñas leídas: JAMÁS inventar reseñas
  if (realesRaw.length === 0) {
    await ctx.avance('Preparando tu guía para reseñas…', 0.7);

    const textoArchivo = [
      `RESEÑAS EN GOOGLE — ${nombre.toUpperCase()}`,
      '='.repeat(52),
      '',
      'Todavía no encontramos reseñas públicas leídas en tu ficha de Google.',
      'No inventamos ninguna reseña: las reseñas valen justo porque son de tus clientes reales.',
      '',
      'CÓMO CONSEGUIR TUS PRIMERAS 5 RESEÑAS ESTA SEMANA:',
      '1. Abre tu entregable "Tu QR para pedir reseñas" aquí mismo en Visibilidad.',
      '2. Escoge a 5 clientes que hayan quedado felices recientemente.',
      '3. Mándales el mensaje listo de WhatsApp con tu enlace directo.',
      '4. Coloca la tarjeta imprimible del QR en tu mostrador, caja o entregas.',
      '5. En cuanto te escriban sus primeras reseñas, respóndelas dentro de las primeras 48 horas.',
      '',
    ].join('\n');

    const [archivo, miniatura] = await Promise.all([
      guardarArchivoTexto(ctx, 'guia-primeras-resenas.txt', textoArchivo),
      crearMiniaturaMarca(ctx, 'miniatura-resenas.png', 'Reseñas', 'Cómo conseguirlas'),
    ]);

    const vista: BloqueVista[] = [
      {
        tipo: 'aviso',
        tono: 'info',
        texto:
          'Todavía no encontramos reseñas públicas leídas en Google para tu negocio. Nunca inventamos reseñas ni respuestas de clientes ficticios.',
      },
      {
        tipo: 'texto',
        titulo: 'Cómo conseguir tus primeras reseñas',
        texto:
          'Las reseñas reales son de lo primero que ve un cliente nuevo antes de escribirte. La forma más fácil de juntar las primeras 5 es pedirlas justo cuando entregas un trabajo y el cliente te dice que le encantó.',
      },
      {
        tipo: 'pasos',
        titulo: 'Qué hacer hoy mismo',
        pasos: [
          {
            titulo: 'Usa tu QR y mensaje listo para pedir reseñas',
            detalle: 'Lo tienes aquí mismo en tu túnel de Visibilidad ("Pedir reseñas").',
          },
          {
            titulo: 'Escríbele a 5 clientes felices de este mes',
            detalle: 'Pega el mensaje por WhatsApp; en menos de un minuto te pueden dejar su comentario.',
          },
          {
            titulo: 'Si ya tienes reseñas pero no pudimos leerlas',
            detalle: 'Súbenos una captura de tus reseñas aquí en el chat y te redactamos las respuestas.',
          },
        ],
      },
    ];

    await ctx.avance('Guía de reseñas lista', 1);

    return {
      titulo: 'Respuestas a tus reseñas',
      contenido: { totalLeidas: 0, sinRespuesta: 0, respuestas: [] },
      vista,
      archivos: [archivo],
      miniatura,
      salidas: { descargar: true, conectar: 'no' },
      preguntas: [
        {
          texto: 'No pudimos leer reseñas en Google todavía. Si ya tienes reseñas ahí y quieres que te redacte las respuestas, mándame una captura.',
          botones: [{ valor: 'despues', texto: 'Aún no tengo / después' }],
          pide: { tipo: 'captura', texto: 'Captura de tus reseñas en Google Maps (si ya tienes)' },
        },
      ],
      inspeccion: {
        rubrica:
          'Sin reseñas reales leídas, NO debe inventar reseñas ni autores. Debe explicar con calidez cómo conseguirlas y remitir al QR para pedir reseñas.',
      },
    };
  }

  // Ordenar: primero las que NO tienen respuesta (y entre ellas, las de menos estrellas primero para atender urgente)
  const ordenadas = realesRaw
    .slice()
    .sort((a, b) => {
      if (a.respondida !== b.respondida) return a.respondida ? 1 : -1;
      return (a.estrellas ?? 5) - (b.estrellas ?? 5);
    })
    .slice(0, 20);

  const sinRespuestaCount = ordenadas.filter((r) => !r.respondida).length;
  const telefono = telefonoMostrable(ctx);

  const listadoResenas = ordenadas
    .map(
      (r, idx) =>
        `[${idx}] Autor: ${r.autor} | Estrellas: ${r.estrellas ?? 'sin dato'} | Fecha: ${r.fecha ?? 'sin fecha'} | Estado: ${r.respondida ? 'YA RESPONDIDA' : 'SIN RESPUESTA'} | Comentario exacto: ${r.texto.trim() ? `"${r.texto}"` : '(Solo dejó estrellas, sin texto escrito)'}`,
    )
    .join('\n');

  const sistema = `Eres la hormiguita de Visibilidad de DeskANT.
Tu tarea: redactar UNA respuesta lista para copiar para CADA reseña real listada abajo (devuelve el mismo índice 0..${ordenadas.length - 1}).

Reglas de oro para responder reseñas:
- Español de México, de tú, cálido, natural y humano. CERO respuestas acartonadas tipo "Estimado cliente, agradecemos su valiosa opinión".
- Menciona algo concreto de lo que dijo el cliente (su producto, su experiencia, su nombre) para que se note que lo leyeron de verdad.
- Si es una reseña buena (4 o 5 estrellas): agradece por su nombre, celebra el detalle que mencionó e invítalo a regresar.
- Si es una reseña regular o mala (1 a 3 estrellas o trae una queja):
  1) Agradece que lo haya dicho.
  2) Asume la falla con humildad, SIN pelear ni poner excusas.
  3) Ofrece una solución concreta o canal de atención (${telefono ? `puedes mencionar el teléfono/WhatsApp confirmado ${telefono}` : 'invítalo a escribirles directo por mensaje sin inventar teléfonos'}).
- NUNCA inventes descuentos, reembolsos ni regalos gratis que el dueño no ofreció.
- Breves y sinceras: entre 2 y 4 frases por respuesta.

${REGLAS_COMUNES_F}`;

  const entrada = construirResumenDatos(
    ctx,
    `RESEÑAS REALES A RESPONDER (en este orden):\n${listadoResenas}`,
  );

  await ctx.avance('Redactando tus respuestas…', 0.5);

  const { dato } = await ctx.ia.generarEstructurado({
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaRespuestas,
    limite: Math.max(Date.now() + 15_000, ctx.limite - 15_000),
    etiqueta: 'construir:respuestas_resenas',
    simulado: () => ({
      respuestas: ordenadas.map((r, indice) => ({
        indice,
        respuesta: respuestaSimuladaPara(r, nombre, telefono, indice),
      })),
    }),
  });

  const porIndice = new Map(dato.respuestas.map((x) => [x.indice, x.respuesta]));

  // Anclamos siempre autor, estrellas, texto y fecha a los datos REALES leídos
  const itemsFinales = ordenadas.map((r, idx) => {
    const respuesta = porIndice.get(idx)?.trim() || respuestaSimuladaPara(r, nombre, telefono, idx);
    const fechaEtiqueta = r.respondida
      ? `${r.fecha ? `${r.fecha} · ` : ''}Ya tenía respuesta`
      : `${r.fecha ? `${r.fecha} · ` : ''}Sin respuesta`;
    return {
      autor: r.autor,
      estrellas: r.estrellas,
      texto: r.texto.trim() || `(Solo dejó ${r.estrellas ?? ''} estrellas, sin comentario escrito)`,
      fecha: fechaEtiqueta,
      respuesta,
      fuenteUrl: g?.url,
      respondidaAntes: r.respondida,
    };
  });

  await ctx.avance('Guardando tus respuestas listas…', 0.85);

  const lineasTxt = [
    `RESPUESTAS A TUS RESEÑAS DE GOOGLE — ${nombre.toUpperCase()}`,
    `Total leídas: ${itemsFinales.length} · Sin respuesta: ${sinRespuestaCount}`,
    '='.repeat(58),
    '',
    ...itemsFinales.flatMap((item, i) => [
      `${i + 1}. ${item.autor} (${item.estrellas ?? '?'} estrellas · ${item.fecha})`,
      `   Comentario: "${item.texto}"`,
      `   Respuesta lista para copiar:`,
      `   ${item.respuesta}`,
      '',
    ]),
  ].join('\n');

  const [archivo, miniatura] = await Promise.all([
    guardarArchivoTexto(ctx, 'respuestas-resenas.txt', lineasTxt),
    crearMiniaturaMarca(
      ctx,
      'miniatura-resenas.png',
      'Reseñas',
      sinRespuestaCount > 0 ? `${sinRespuestaCount} por responder` : `${itemsFinales.length} respuestas`,
    ),
  ]);

  const vista: BloqueVista[] = [
    {
      tipo: 'aviso',
      tono: sinRespuestaCount > 0 ? 'riesgo' : 'bien',
      texto:
        sinRespuestaCount > 0
          ? `Leímos ${itemsFinales.length} reseña(s) real(es) en Google Maps: ${sinRespuestaCount} siguen sin respuesta y van primero para que las contestes hoy.`
          : `Leímos ${itemsFinales.length} reseña(s) real(es) en Google Maps. Todas ya tenían respuesta; aquí te dejamos sugerencias más cálidas por si quieres mejorar alguna.`,
    },
    {
      tipo: 'resenas',
      titulo: 'Respuestas listas para copiar',
      resenas: itemsFinales.map(({ respondidaAntes: _omit, ...vistaItem }) => vistaItem),
    },
    {
      tipo: 'pasos',
      titulo: 'Cómo publicar tus respuestas en Google',
      pasos: [
        {
          titulo: 'Abre tus reseñas en Google Business',
          detalle: 'Entra con tu correo de Gmail y abre la sección "Leer reseñas".',
          enlace: { texto: 'Abrir Google Business', url: 'https://business.google.com/' },
        },
        {
          titulo: 'Toca "Responder" en cada comentario y pega el texto',
          detalle: 'Si quieres ajustar un nombre o un detalle antes de enviar, puedes editarlo libremente.',
        },
      ],
    },
  ];

  await ctx.avance('Respuestas listas para copiar', 1);

  return {
    titulo: 'Respuestas a tus reseñas',
    contenido: { totalLeidas: itemsFinales.length, sinRespuesta: sinRespuestaCount, resenas: itemsFinales },
    vista,
    archivos: [archivo],
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    inspeccion: {
      rubrica:
        'Cada respuesta debe corresponder únicamente a una reseña real leída (sin inventar reseñas), primero las no respondidas, tono cálido y concreto en español de México de tú, y en reseñas negativas agradecer, asumir sin pelear y ofrecer seguimiento sin inventar descuentos.',
    },
  };
};
