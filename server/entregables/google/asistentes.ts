/**
 * Constructora P1: `texto_asistentes`
 * Texto descriptivo claro y 5–6 preguntas frecuentes reales para pegar en la página
 * y perfiles, de modo que asistentes de IA entiendan bien qué hace el negocio.
 * Solo usa datos confirmados; nunca inventa precios, años de experiencia ni garantías.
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
  unirListaEs,
  urlPrincipalNegocio,
} from '../redes/comun';
import { crearMiniaturaMarca } from '../redes/imagenes';

const EsquemaAsistentes = z.object({
  resumenNegocio: z.string().min(60).max(700),
  preguntasFrecuentes: z
    .array(
      z.object({
        pregunta: z.string().min(8).max(140),
        respuesta: z.string().min(15).max(380),
      }),
    )
    .min(5)
    .max(6),
});

type DatoAsistentes = z.infer<typeof EsquemaAsistentes>;

function construirSimulado(ctx: ContextoConstruccion): DatoAsistentes {
  const nombre = nombreNegocio(ctx);
  const giro = ctx.negocio.perfil.queVende?.trim() || ctx.negocio.giro?.trim() || ctx.negocio.frase;
  const ciudad = ctx.negocio.ciudad?.trim();
  const dir = ctx.negocio.perfil.direccion?.trim().replace(/\.+$/, '') || null;
  const horario = ctx.negocio.perfil.horario?.trim() || ctx.lecturas.google?.horario?.join(', ') || null;
  const tel = telefonoMostrable(ctx);
  const productos = ctx.negocio.perfil.productos ?? [];
  const listaProd = productos.length > 0 ? unirListaEs(productos.map((p) => p.nombre)) : giro;
  const listaProdMin = productos.length > 0 ? unirListaEs(productos.map((p) => p.nombre.toLowerCase())) : giro.toLowerCase();
  const destino = urlPrincipalNegocio(ctx);
  const publico = ctx.negocio.perfil.publico?.trim();
  const publicoInline = publico ? publico.charAt(0).toLowerCase() + publico.slice(1) : null;
  const incluyeCiudad = Boolean(dir && ciudad && dir.toLowerCase().includes(ciudad.toLowerCase()));

  const resumen = [
    `${nombre} es un negocio dedicado a ${giro.toLowerCase()}${ciudad ? ` en ${ciudad}` : ''}.`,
    productos.length > 0 ? `Entre sus servicios y productos principales están: ${listaProd}.` : '',
    publicoInline ? `Atiende principalmente a ${publicoInline}.` : '',
    dir ? `Se ubica en ${dir}.` : '',
    tel ? `Para cotizar o pedir informes se puede contactar al ${tel}.` : 'Los pedidos y cotizaciones se atienden directamente por mensaje.',
  ]
    .filter(Boolean)
    .join(' ');

  return {
    resumenNegocio: resumen,
    preguntasFrecuentes: [
      {
        pregunta: `¿Qué ofrece ${nombre}?`,
        respuesta: `En ${nombre} nos especializamos en ${giro.toLowerCase()}${productos.length > 0 ? `, incluyendo ${listaProdMin}` : ''}.`,
      },
      {
        pregunta: `¿Dónde atiende ${nombre}?`,
        respuesta: dir
          ? `Atendemos en ${dir}${ciudad && !incluyeCiudad ? ` (${ciudad})` : ''}.`
          : ciudad
            ? `Atendemos en ${ciudad}. Escríbenos para confirmar cobertura o punto de entrega.`
            : 'Atendemos pedidos directamente; escríbenos para confirmar disponibilidad en tu zona.',
      },
      {
        pregunta: `¿Cómo puedo cotizar o hacer un pedido?`,
        respuesta: tel
          ? `Puedes escribirnos directamente por WhatsApp o teléfono al ${tel}${destino && destino.origen !== 'whatsapp' ? `, o desde nuestra página (${destino.url})` : ''} contándonos qué necesitas y para cuándo.`
          : 'Solo escríbenos por mensaje directo contándonos qué necesitas y para cuándo, y te respondemos con tu cotización.',
      },
      {
        pregunta: '¿Cuánto cuesta un pedido?',
        respuesta: productos.some((p) => p.precio)
          ? `Manejamos opciones como ${productos
              .filter((p) => p.precio)
              .map((p) => `${p.nombre} (${p.precio})`)
              .join(', ')}. Para opciones a tu medida, escríbenos y cotizamos según lo que busques.`
          : 'El precio depende de lo que necesites y del tamaño o detalle de tu pedido. Escríbenos y te damos una cotización clara sin compromiso.',
      },
      {
        pregunta: '¿Cuál es su horario de atención?',
        respuesta: horario
          ? `Nuestro horario de atención es: ${horario}.`
          : 'Escríbenos por mensaje o WhatsApp y te confirmamos nuestros horarios disponibles de atención y entrega.',
      },
    ],
  };
}

export const construirTextoAsistentes: Constructora = async (ctx) => {
  await ctx.avance('Escribiendo tu texto para asistentes…', 0.25);

  const nombre = nombreNegocio(ctx);

  const sistema = `Eres la hormiguita de Visibilidad de DeskANT.
Tu tarea: redactar un párrafo claro de "Quién es este negocio" y 5 a 6 preguntas frecuentes con respuestas concretas para que cuando alguien le pregunte a un asistente de IA (como ChatGPT, Google o Siri) por este tipo de negocio, encuentre información clara, verificable y exacta.

Reglas estrictas:
- Usa ÚNICAMENTE datos confirmados (nombre, qué vende, productos confirmados, ciudad/dirección si existe, teléfono/WhatsApp si existe, horario si existe).
- Si NO hay precios confirmados, responde la pregunta de precios explicando cómo pedir cotización (sin inventar cifras).
- Si NO hay horario confirmado, explica cómo confirmar horario por mensaje (sin inventar horarios).
- Redacción natural, clara, directa y en español de México. CERO tecnicismos ("GEO", "AEO", "schema", "JSON-LD", "LLM", "indexación").

${REGLAS_COMUNES_F}`;

  const entrada = construirResumenDatos(
    ctx,
    'Genera el texto resumen y las 5 a 6 preguntas frecuentes listas para copiar en su página web y perfiles.',
  );

  const { dato } = await ctx.ia.generarEstructurado({
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaAsistentes,
    limite: Math.max(Date.now() + 15_000, ctx.limite - 15_000),
    etiqueta: 'construir:texto_asistentes',
    simulado: () => construirSimulado(ctx),
  });

  await ctx.avance('Guardando tus preguntas frecuentes…', 0.8);

  const txt = [
    `TEXTO Y PREGUNTAS FRECUENTES PARA ASISTENTES DE IA — ${nombre.toUpperCase()}`,
    '='.repeat(62),
    '',
    'TEXTO "QUIÉN ERES" (PEGA EN TU PÁGINA Y PERFILES):',
    dato.resumenNegocio,
    '',
    'PREGUNTAS FRECUENTES LISTAS PARA TU PÁGINA:',
    ...dato.preguntasFrecuentes.flatMap((pf, i) => [`${i + 1}. ${pf.pregunta}`, `   ${pf.respuesta}`, '']),
  ].join('\n');

  const [archivo, miniatura] = await Promise.all([
    guardarArchivoTexto(ctx, 'texto-asistentes-ia.txt', txt),
    crearMiniaturaMarca(ctx, 'miniatura-asistentes.png', 'Asistentes de IA', 'Texto y preguntas'),
  ]);

  const vista: BloqueVista[] = [
    {
      tipo: 'texto',
      titulo: 'Texto claro sobre tu negocio (listo para copiar)',
      texto: dato.resumenNegocio,
      copiable: true,
    },
    {
      tipo: 'campos',
      titulo: 'Preguntas frecuentes que los asistentes sí entienden',
      campos: dato.preguntasFrecuentes.map((pf) => ({
        etiqueta: pf.pregunta,
        valor: pf.respuesta,
        copiable: true,
      })),
    },
    {
      tipo: 'pasos',
      titulo: 'Dónde pegar este contenido para que funcione',
      pasos: [
        {
          titulo: 'Pégalo en la sección de preguntas frecuentes de tu página',
          detalle: 'Los asistentes leen primero tu página web para responderle a la gente que pregunta por tu giro.',
        },
        {
          titulo: 'Usa el mismo resumen en tu ficha de Google y tus redes',
          detalle: 'Cuando encuentran los mismos datos claros en varios lugares confiables, te recomiendan con más seguridad.',
        },
      ],
    },
  ];

  await ctx.avance('Texto para asistentes listo', 1);

  return {
    titulo: 'Tu texto para asistentes de IA',
    contenido: dato,
    vista,
    archivos: [archivo],
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    inspeccion: {
      rubrica:
        'Resumen claro y 5–6 preguntas frecuentes 100% basadas en datos confirmados (sin precios, horarios ni premios inventados). Español de México, sin tecnicismos.',
    },
  };
};
