/**
 * Constructora P1 · Plantillas de publicación e historia (`plantillas`, carril E).
 * Genera 3 plantillas de publicación y 2 de historia listas para reutilizar con la marca del dueño.
 */
import { imagen } from '../../ia/tipos';
import { motorPlantillas } from '../../render';
import type { Constructora, ResultadoConstruccion } from '../../tipos';
import { guardarMiniaturaMarca, nombreNegocio, slugificar } from './apoyo';

export const construirPlantillasMarca: Constructora = async (ctx): Promise<ResultadoConstruccion> => {
  await ctx.avance('Armando tus plantillas de marca…', 0.2);

  const nombre = nombreNegocio(ctx);
  const slug = slugificar(nombre);
  const giro = ctx.negocio.giro ?? ctx.negocio.frase ?? 'general';
  const queVende = ctx.negocio.perfil?.queVende?.trim() || ctx.negocio.giro?.trim() || 'Lo que ofrecemos para ti';
  const ciudad = ctx.negocio.ciudad?.trim();

  const [arte0, arte1, arte2] = await Promise.all([
    motorPlantillas.arteDe(giro, 0),
    motorPlantillas.arteDe(giro, 1),
    motorPlantillas.arteDe(giro, 2),
  ]);

  const piezas = [
    {
      archivo: `plantilla-publicacion-1-producto-${slug}.png`,
      pie: 'Publicación 1 · Producto o servicio (1080×1080)',
      formato: 'cuadrado' as const,
      plantilla: 'foto_marco',
      etiqueta: 'Destacado',
      titulo: `Conoce lo que hacemos en ${nombre}`,
      texto: `${queVende}${ciudad ? ` en ${ciudad}` : ''}. Cambia la foto por una tuya y listo.`,
      llamada: 'Escríbenos por WhatsApp',
      foto: arte0?.bytes,
      variante: 0,
    },
    {
      archivo: `plantilla-publicacion-2-tip-${slug}.png`,
      pie: 'Publicación 2 · Consejo práctico (1080×1080)',
      formato: 'cuadrado' as const,
      plantilla: 'tip',
      etiqueta: 'Tip rápido',
      titulo: 'Comparte un consejo útil para tus clientes',
      texto: 'Usa esta tarjeta para responder la pregunta que más te hacen antes de comprar.',
      llamada: 'Guarda este consejo',
      foto: null,
      variante: 1,
    },
    {
      archivo: `plantilla-publicacion-3-testimonio-${slug}.png`,
      pie: 'Publicación 3 · Opinión de cliente (1080×1350)',
      formato: 'vertical' as const,
      plantilla: 'cita',
      etiqueta: 'Clientes felices',
      titulo: 'Pon aquí la frase más bonita que te haya dejado un cliente real.',
      texto: `Nombre del cliente · ${nombre}`,
      llamada: '',
      foto: null,
      variante: 0,
    },
    {
      archivo: `plantilla-historia-1-promo-${slug}.png`,
      pie: 'Historia 1 · Aviso o temporada (1080×1920)',
      formato: 'historia' as const,
      plantilla: 'promocion',
      etiqueta: 'Agenda abierta',
      titulo: 'Anuncia fechas disponibles o algo nuevo',
      texto: 'Ideal para recordar cómo hacer un pedido o apartar lugar sin rodeos.',
      llamada: 'Mándanos mensaje',
      foto: arte1?.bytes,
      variante: 1,
    },
    {
      archivo: `plantilla-historia-2-horario-${slug}.png`,
      pie: 'Historia 2 · Horario o recordatorio (1080×1920)',
      formato: 'historia' as const,
      plantilla: 'fecha_horario',
      etiqueta: 'Cómo pedir',
      titulo: `Atendemos tus pedidos${ciudad ? ` en ${ciudad}` : ''}`,
      texto: ctx.negocio.perfil?.horario || 'Coloca aquí tu horario confirmado o los días en que recibes pedidos.',
      llamada: 'Cotiza hoy',
      foto: arte2?.bytes,
      variante: 0,
    },
  ];

  await ctx.avance('Dibujando publicaciones e historias…', 0.6);

  const compuestas = await Promise.all(
    piezas.map((pieza) =>
      motorPlantillas.componer({
        formato: pieza.formato,
        plantilla: pieza.plantilla,
        kit: ctx.kit,
        etiqueta: pieza.etiqueta,
        titulo: pieza.titulo,
        texto: pieza.texto,
        llamada: pieza.llamada,
        foto: pieza.foto,
        variante: pieza.variante,
        salida: 'png',
      }),
    ),
  );

  const refs = await Promise.all(
    compuestas.map((img, i) =>
      ctx.archivos.guardar({
        nombre: piezas[i].archivo,
        mime: img.mime,
        bytes: img.bytes,
        origen: 'generado',
      }),
    ),
  );

  const miniatura = await guardarMiniaturaMarca(ctx, {
    nombreArchivo: 'miniatura-plantillas.png',
    kit: ctx.kit,
    etiqueta: '5 plantillas',
    titulo: 'Posts e historias',
    barrasColores: [ctx.kit.colores.primario, ctx.kit.colores.secundario, ctx.kit.colores.acento],
  });

  return {
    titulo: 'Tus plantillas de publicación e historia',
    contenido: piezas.map((p, i) => ({
      archivo: p.archivo,
      formato: p.formato,
      plantilla: compuestas[i].plantilla,
      pie: p.pie,
    })),
    vista: [
      {
        tipo: 'aviso',
        tono: 'info',
        texto: 'Aquí tienes 3 diseños para publicaciones y 2 para historias con tus colores, tus letras y tu logo, listos para usar en tus redes.',
      },
      {
        tipo: 'galeria',
        titulo: '3 publicaciones y 2 historias listas',
        imagenes: refs.map((ref, i) => ({
          url: ref.url,
          alt: piezas[i].pie,
          pie: piezas[i].pie,
          fondo: 'claro' as const,
        })),
      },
    ],
    archivos: refs,
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    inspeccion: {
      rubrica: [
        '3 plantillas de publicación y 2 de historia coherentes con la paleta y tipografías de marca.',
        'Márgenes seguros respetados (especialmente arriba y abajo en historias 1080×1920).',
        'Sin textos encimados ni datos inventados del negocio.',
      ].join('\n'),
      material: [imagen(compuestas[0].bytes, 'image/png'), imagen(compuestas[3].bytes, 'image/png')],
    },
  };
};
