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
  minusculaConMarcas,
  nombreNegocio,
  redesElegidasDelNegocio,
  truncar,
} from './comun';
import { componerImagenMarca, crearMiniaturaMarca, obtenerArteSeguro } from './imagenes';

const EsquemaHistoriasGuiones = z.object({
  historias: z
    .array(
      z.object({
        orden: z.string().min(3).max(40),
        etiquetaImagen: z.string().min(2).max(26),
        tituloImagen: z.string().min(4).max(56),
        subtituloImagen: z.string().min(6).max(110),
        llamadaImagen: z.string().min(3).max(38),
        stickerSugerido: z.string().min(6).max(120),
        textoAcompanamiento: z.string().min(10).max(280),
      }),
    )
    .length(3),
  guiones: z
    .array(
      z.object({
        titulo: z.string().min(4).max(80),
        duracion: z.string().min(3).max(30),
        objetivo: z.string().min(8).max(160),
        escenas: z
          .array(
            z.object({
              momento: z.string().min(2).max(36),
              seVe: z.string().min(8).max(220),
              seDice: z.string().min(8).max(260),
            }),
          )
          .min(3)
          .max(5),
      }),
    )
    .length(2),
  consejoGrabacion: z.string().min(15).max(260),
});

type DatoHistorias = z.infer<typeof EsquemaHistoriasGuiones>;

function construirSimulado(ctx: ContextoConstruccion): DatoHistorias {
  const nombre = nombreNegocio(ctx);
  const ciudad = ctx.negocio.ciudad?.trim();
  const enCiudad = ciudad ? ` en ${ciudad}` : '';
  const productos = ctx.negocio.perfil.productos ?? [];
  const p1 = productos[0]?.nombre ?? ctx.negocio.perfil.queVende ?? ctx.negocio.giro ?? 'nuestro servicio';
  const p2 = productos[1]?.nombre ?? p1;
  const contacto = enlaceWhatsapp(ctx) ? 'Escríbenos por WhatsApp' : 'Mándanos mensaje directo';

  return {
    historias: [
      {
        orden: 'Historia 1 · Encuesta rápida',
        etiquetaImagen: 'Encuesta',
        tituloImagen: truncar(`¿Cuál prefieres para ${p1.toLowerCase()}?`, 48),
        subtituloImagen: 'Vota aquí abajo y te mostramos opciones reales esta semana.',
        llamadaImagen: 'Toca tu favorito',
        stickerSugerido: `Sticker de encuesta: "Clásico" / "Personalizado"`,
        textoAcompanamiento: `Pon el sticker de encuesta en el centro abajo para que la gente toque sin esfuerzo.`,
      },
      {
        orden: 'Historia 2 · Detrás de cámaras',
        etiquetaImagen: 'En proceso',
        tituloImagen: 'Así trabajamos cada pedido',
        subtituloImagen: truncar(`Cuidamos cada detalle de ${p2.toLowerCase()} hecho a tu medida.`, 96),
        llamadaImagen: 'Pregúntanos tus dudas',
        stickerSugerido: 'Sticker de cajita de preguntas: "¿Qué duda tienes sobre cómo pedir?"',
        textoAcompanamiento: `Ideal para subir después de tomar una foto rápida de tu lugar de trabajo o de un pedido en preparación.`,
      },
      {
        orden: 'Historia 3 · Invitación directa',
        etiquetaImagen: 'Cotiza fácil',
        tituloImagen: truncar(`¿Buscas ${p1.toLowerCase()}${enCiudad}?`, 48),
        subtituloImagen: `En ${nombre} te atendemos directo y armamos tu cotización sin compromiso.`,
        llamadaImagen: contacto,
        stickerSugerido: enlaceWhatsapp(ctx)
          ? 'Sticker de enlace apuntando directo a tu WhatsApp'
          : 'Sticker de "Envíame mensaje" o enlace a tu página',
        textoAcompanamiento: `Cierra la secuencia de 3 historias invitando a escribirte en un toque.`,
      },
    ],
    guiones: [
      {
        titulo: `Cómo nace un pedido en ${nombre}`,
        duracion: '25 a 30 segundos',
        objetivo: 'Mostrar tu trabajo real en pocos segundos para generar confianza inmediata.',
        escenas: [
          {
            momento: '0–4 seg (Gancho)',
            seVe: `Toma cercana con tu celular del resultado final de ${p1.toLowerCase()}, bien iluminado junto a una ventana.`,
            seDice: `¿Alguna vez te has preguntado cuánto cuidado lleva hacer ${p1.toLowerCase()} a tu medida? Te enseño rápido.`,
          },
          {
            momento: '5–15 seg (Proceso)',
            seVe: 'Dos o tres clips cortos de 3 segundos mostrando tus manos preparando o revisando los detalles.',
            seDice: `En ${nombre} empezamos escuchando exactamente lo que buscas. Cuidamos cada paso para que quede tal como lo imaginaste.`,
          },
          {
            momento: '16–24 seg (Resultado)',
            seVe: 'Plano abierto del trabajo listo, girando despacio la cámara.',
            seDice: `Así queda terminado, listo para entregarse${enCiudad}.`,
          },
          {
            momento: '25–30 seg (Cierre)',
            seVe: 'Tú sonriendo a la cámara o sosteniendo el trabajo terminado.',
            seDice: `Si necesitas uno así, ${minusculaConMarcas(contacto)} y lo platicamos sin compromiso.`,
          },
        ],
      },
      {
        titulo: `3 cosas que conviene saber antes de pedir ${p1.toLowerCase()}`,
        duracion: '30 a 40 segundos',
        objetivo: 'Responder las dudas más frecuentes para que te escriban clientes mejor informados.',
        escenas: [
          {
            momento: '0–5 seg (Gancho)',
            seVe: 'Tú frente a la cámara en tu espacio de trabajo, con luz natural de frente.',
            seDice: `Si vas a encargar ${p1.toLowerCase()}${enCiudad}, checa estas tres cosas antes de pedir para que te salga increíble.`,
          },
          {
            momento: '6–16 seg (Punto 1 y 2)',
            seVe: 'Muestras una foto o ejemplo real mientras cuentas con los dedos.',
            seDice: 'Uno: dinos con tiempo cuándo lo necesitas para trabajar sin prisas. Dos: ten a la mano una idea o referencia de lo que te gusta.',
          },
          {
            momento: '17–28 seg (Punto 3)',
            seVe: 'Toma de detalle de tu trabajo o catálogo.',
            seDice: `Tres: pregúntanos sin pena qué opción se ajusta mejor a tu idea; en ${nombre} te orientamos paso a paso.`,
          },
          {
            momento: '29–35 seg (Cierre)',
            seVe: 'Tú despidiéndote con una sonrisa y señalando hacia abajo donde va el texto.',
            seDice: `Guarda este video para cuando lo necesites y ${minusculaConMarcas(contacto)} para cotizar el tuyo.`,
          },
        ],
      },
    ],
    consejoGrabacion:
      'Graba en vertical con la cámara trasera de tu celular cerca de una ventana con luz de día. No necesitas micrófono profesional: habla claro, despacio y en un lugar sin ruido de fondo.',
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

${REGLAS_COMUNES_F}`;

  const entrada = construirResumenDatos(ctx, 'Crea las 3 historias y los 2 guiones fáciles de grabar.');

  const { dato } = await ctx.ia.generarEstructurado({
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaHistoriasGuiones,
    limite: Math.max(Date.now() + 15_000, ctx.limite - 20_000),
    etiqueta: 'construir:historias_guiones',
    simulado: () => construirSimulado(ctx),
  });

  await ctx.avance('Diseñando tus 3 historias verticales…', 0.55);

  const fotosReales = await cargarFotosReales(ctx, 3);
  const giroArte = ctx.negocio.giro || ctx.negocio.perfil.queVende || '';
  let usoAmbientacion = false;

  const imagenesHistorias = await Promise.all(
    dato.historias.map(async (hist, i) => {
      let foto: Uint8Array | null = null;
      let fotoMime: string | undefined;

      if (fotosReales[i]) {
        foto = fotosReales[i].bytes;
        fotoMime = fotosReales[i].mime;
      } else if (giroArte && i === 1) {
        const arte = await obtenerArteSeguro(giroArte, i + 2);
        if (arte) {
          foto = arte.bytes;
          fotoMime = arte.mime;
          usoAmbientacion = true;
        }
      }

      const img = await componerImagenMarca({
        formato: 'historia',
        plantilla: i === 2 ? 'promocion' : i === 0 ? 'tip' : 'auto',
        kit: ctx.kit,
        titulo: hist.tituloImagen,
        texto: hist.subtituloImagen,
        etiqueta: hist.etiquetaImagen,
        llamada: hist.llamadaImagen,
        foto,
        fotoMime,
        variante: i + 1,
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
  if (usoAmbientacion) {
    vista.push({
      tipo: 'aviso',
      tono: 'info',
      texto: 'Estas imágenes son de ambientación; cámbialas por fotos tuyas cuando quieras: súbelas aquí en el chat.',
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
    contenido: { ...dato, usoAmbientacion },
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
