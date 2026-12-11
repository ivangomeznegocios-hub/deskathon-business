/**
 * Constructora P0: `busquedas_objetivo`
 * Las 5–8 búsquedas reales de Google donde le conviene aparecer al negocio,
 * cómo está hoy según los hallazgos (sin inventar posiciones) y qué texto usar y dónde.
 */
import { z } from 'zod';
import type { BloqueVista } from '../../../shared/contrato';
import type { Constructora, ContextoConstruccion } from '../../tipos';
import {
  REGLAS_COMUNES_F,
  construirResumenDatos,
  guardarArchivoTexto,
  nombreNegocio,
  truncar,
} from '../redes/comun';
import { crearMiniaturaMarca } from '../redes/imagenes';

const EsquemaBusquedas = z.object({
  explicacion: z.string().min(20).max(420),
  busquedas: z
    .array(
      z.object({
        busqueda: z.string().min(3).max(90),
        comoEstasHoy: z.string().min(4).max(140),
        queTextoUsar: z.string().min(8).max(200),
      }),
    )
    .min(5)
    .max(8),
  frasesParaCopiar: z
    .array(
      z.object({
        donde: z.string().min(3).max(70),
        texto: z.string().min(10).max(240),
      }),
    )
    .min(2)
    .max(4),
});

type DatoBusquedas = z.infer<typeof EsquemaBusquedas>;

function construirSimulado(ctx: ContextoConstruccion): DatoBusquedas {
  const nombre = nombreNegocio(ctx);
  const ciudad = ctx.negocio.ciudad?.trim() || null;
  const enCiudad = ciudad ? ` en ${ciudad}` : '';
  const giro = (ctx.negocio.giro || ctx.negocio.perfil.queVende || 'servicios locales').toLowerCase();
  const productos = ctx.negocio.perfil.productos ?? [];
  const p1 = productos[0]?.nombre.toLowerCase() ?? giro;
  const p2 = productos[1]?.nombre.toLowerCase() ?? null;
  const p3 = productos[2]?.nombre.toLowerCase() ?? null;
  const tieneFicha = Boolean(ctx.lecturas.google);

  const hallazgoGoogle = ctx.hallazgos.find((h) => /google|aparec|busc/i.test(h.resumen));
  const estadoGiro = hallazgoGoogle
    ? truncar(hallazgoGoogle.resumen, 90)
    : tieneFicha
      ? 'Por fortalecer con tu ficha completa y tu página'
      : 'Aún sin ficha completa ni página propia';

  const busquedas: DatoBusquedas['busquedas'] = [
    {
      busqueda: nombre,
      comoEstasHoy: tieneFicha || ctx.activos.length > 0 ? 'Apareces por tus perfiles o ficha' : 'Por confirmar cuando publiques tu página y ficha',
      queTextoUsar: `Usa siempre "${nombre}" igual en tu página, tu ficha de Google y tus redes.`,
    },
    {
      busqueda: `${p1}${enCiudad}`,
      comoEstasHoy: estadoGiro,
      queTextoUsar: `Incluye la frase exacta "${p1}${enCiudad}" en el título de tu página y en la descripción de Google.`,
    },
    {
      busqueda: `${giro}${enCiudad}`,
      comoEstasHoy: 'Por posicionar',
      queTextoUsar: `Pon "${giro}${enCiudad}" en los primeros dos renglones de tu ficha de Google y biografías.`,
    },
    {
      busqueda: `${p1} cerca de mí`,
      comoEstasHoy: tieneFicha ? 'Puedes salir en Maps al completar horario y fotos' : 'Requiere abrir y completar tu ficha de Google',
      queTextoUsar: 'Completa dirección, horario, categoría principal y pide reseñas a tus clientes.',
    },
    {
      busqueda: `cotizar ${p1}${enCiudad}`,
      comoEstasHoy: 'Por posicionar',
      queTextoUsar: `Agrega en tu página una sección clara de "Cotiza ${p1}${enCiudad} por WhatsApp".`,
    },
  ];

  if (p2) {
    busquedas.push({
      busqueda: `${p2}${enCiudad}`,
      comoEstasHoy: 'Por posicionar',
      queTextoUsar: `Agrégalo en la lista de servicios de Google y dedícale una publicación al mes.`,
    });
  }
  if (p3) {
    busquedas.push({
      busqueda: `${p3}${enCiudad}`,
      comoEstasHoy: 'Por posicionar',
      queTextoUsar: `Inclúyelo como servicio en tu ficha y en la sección de productos de tu página.`,
    });
  } else {
    busquedas.push({
      busqueda: `${p1} a domicilio${enCiudad}`,
      comoEstasHoy: 'Por comprobar',
      queTextoUsar: 'Solo úsalo si sí entregas a domicilio: menciónalo claro en tu descripción.',
    });
  }

  return {
    explicacion: `Cuando alguien necesita lo que vendes, escribe frases sencillas en Google. Si esas mismas palabras aparecen de forma natural en tu página, tu ficha de Google y tus perfiles, es mucho más fácil que te encuentren a ti.`,
    busquedas: busquedas.slice(0, 7),
    frasesParaCopiar: [
      {
        donde: 'Título principal de tu página',
        texto: `${nombre} · ${p1.charAt(0).toUpperCase() + p1.slice(1)}${enCiudad}`,
      },
      {
        donde: 'Inicio de tu ficha de Google y perfiles',
        texto: `En ${nombre} hacemos ${p1}${p2 ? ` y ${p2}` : ''}${enCiudad}. Cotiza fácil y directo.`,
      },
    ],
  };
}

export const construirBusquedasObjetivo: Constructora = async (ctx) => {
  await ctx.avance('Eligiendo tus búsquedas en Google…', 0.25);

  const nombre = nombreNegocio(ctx);

  const sistema = `Eres la hormiguita de Visibilidad de DeskANT.
Tu tarea: proponer entre 5 y 8 búsquedas reales de Google donde le conviene aparecer a este negocio, explicar cómo está hoy según los hallazgos (sin inventar posiciones ni cifras) y qué texto concreto usar y dónde ponerlo.

Reglas estrictas:
- Entre 5 y 8 búsquedas en español natural de México (tal como las escribe un cliente real en Google: incluye el nombre del negocio, qué vende + ciudad si aplica, productos confirmados y búsquedas con intención de pedir/cotizar).
- En "comoEstasHoy": usa ÚNICAMENTE lo que dicen los hallazgos de la revisión o el estado real de sus activos. Si una búsqueda no se midió explícitamente, escribe honestamente "Por posicionar" o "Por comprobar" — NUNCA inventes "Posición #12" ni "1,200 búsquedas al mes".
- En "queTextoUsar": da indicaciones concretas y fáciles de aplicar (título de página, ficha de Google, servicios, publicaciones).
- CERO tecnicismos: NO escribas "SEO", "keywords", "meta description", "SERP", "ranking", "long-tail", "tráfico orgánico". Usa "búsquedas", "palabras con las que te buscan", "aparecer en Google".

${REGLAS_COMUNES_F}`;

  const entrada = construirResumenDatos(
    ctx,
    'Genera de 5 a 8 búsquedas objetivo y 2 a 4 frases listas para copiar en su página y ficha de Google.',
  );

  const { dato } = await ctx.ia.generarEstructurado({
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaBusquedas,
    limite: Math.max(Date.now() + 15_000, ctx.limite - 15_000),
    etiqueta: 'construir:busquedas_objetivo',
    simulado: () => construirSimulado(ctx),
  });

  await ctx.avance('Ordenando tus frases clave…', 0.75);

  const txt = [
    `DÓNDE TE CONVIENE APARECER EN GOOGLE — ${nombre.toUpperCase()}`,
    '='.repeat(58),
    '',
    dato.explicacion,
    '',
    'BÚSQUEDAS OBJETIVO:',
    ...dato.busquedas.map(
      (b, i) => `${i + 1}. "${b.busqueda}"\n   Cómo estás hoy: ${b.comoEstasHoy}\n   Qué texto usar: ${b.queTextoUsar}`,
    ),
    '',
    'FRASES LISTAS PARA COPIAR:',
    ...dato.frasesParaCopiar.map((f) => `- ${f.donde}:\n  ${f.texto}`),
    '',
  ].join('\n');

  const [archivo, miniatura] = await Promise.all([
    guardarArchivoTexto(ctx, 'busquedas-objetivo.txt', txt),
    crearMiniaturaMarca(ctx, 'miniatura-busquedas.png', 'Google', `${dato.busquedas.length} búsquedas clave`),
  ]);

  const vista: BloqueVista[] = [
    {
      tipo: 'tabla',
      titulo: 'Las búsquedas donde te conviene aparecer',
      columnas: ['Búsqueda', 'Cómo estás hoy', 'Qué texto usar y dónde'],
      filas: dato.busquedas.map((b) => [b.busqueda, b.comoEstasHoy, b.queTextoUsar]),
    },
    {
      tipo: 'campos',
      titulo: 'Frases listas para usar en tu página y ficha',
      campos: dato.frasesParaCopiar.map((f) => ({
        etiqueta: f.donde,
        valor: f.texto,
        copiable: true,
      })),
    },
    {
      tipo: 'texto',
      titulo: 'Cómo funciona esto',
      texto: dato.explicacion,
    },
  ];

  await ctx.avance('Tus búsquedas clave están listas', 1);

  return {
    titulo: 'Dónde te conviene aparecer',
    contenido: dato,
    vista,
    archivos: [archivo],
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    inspeccion: {
      rubrica:
        'Debe traer 5 a 8 búsquedas realistas en español de México, sin posiciones ni volúmenes inventados, con textos concretos para usar y cero tecnicismos (sin "SEO", "keywords", "SERP").',
    },
  };
};
