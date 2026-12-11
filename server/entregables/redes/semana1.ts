/**
 * Constructora P0 (imprescindible): `semana1`
 * Calendario de la semana 1 (arrancando el lunes siguiente) + 7 publicaciones listas
 * con imagen de marca, texto y hashtags (3–6 locales y de giro).
 * Resuelve dos cámaras: `redes.contenido` y `redes.frecuencia`.
 */
import { z } from 'zod';
import type { ArchivoRef, BloqueVista, PublicacionVista } from '../../../shared/contrato';
import type { Constructora, ContextoConstruccion } from '../../tipos';
import {
  REGLAS_COMUNES_F,
  armarHashtag,
  cargarFotosReales,
  construirResumenDatos,
  diasSemanaSiguiente,
  enlaceWhatsapp,
  guardarArchivoTexto,
  minusculaConMarcas,
  nombreNegocio,
  redesElegidasDelNegocio,
  slugLimpio,
  truncar,
  unirListaEs,
  urlPrincipalNegocio,
} from './comun';
import {
  componerImagenMarca,
  crearMiniaturaMarca,
  generarFotoSegura,
  obtenerArteSeguro,
} from './imagenes';

const EsquemaSemana1 = z.object({
  intro: z.string().min(15).max(320),
  publicaciones: z
    .array(
      z.object({
        dia: z.string().min(4).max(20),
        red: z.string().min(2).max(40),
        hora: z.string().min(3).max(20),
        enfoque: z.string().min(3).max(40),
        etiquetaImagen: z.string().min(2).max(26),
        tituloImagen: z.string().min(4).max(60),
        subtituloImagen: z.string().min(6).max(110),
        llamadaImagen: z.string().min(3).max(38),
        texto: z.string().min(25).max(750),
        hashtags: z.array(z.string().min(2).max(36)).min(3).max(6),
      }),
    )
    .length(7),
});

type DatoSemana1 = z.infer<typeof EsquemaSemana1>;

function limpiarHashtag(raw: string): string {
  const limpio = raw.trim().replace(/^#+/, '').replace(/\s+/g, '');
  return limpio ? `#${limpio}` : '#TuNegocio';
}

function construirSimulado(ctx: ContextoConstruccion, dias: { dia: string; fecha: string }[]): DatoSemana1 {
  const nombre = nombreNegocio(ctx);
  const giro = ctx.negocio.giro || ctx.negocio.perfil.queVende || 'nuestro trabajo';
  const ciudad = ctx.negocio.ciudad?.trim() || null;
  const productos = ctx.negocio.perfil.productos ?? [];
  const p1 = productos[0]?.nombre ?? giro;
  const p2 = productos[1]?.nombre ?? productos[0]?.nombre ?? giro;
  const redes = redesElegidasDelNegocio(ctx).filter((r) => !/whatsapp/i.test(r));
  const redPrincipal = redes[0] ?? 'Instagram';
  const redSecundaria = redes[1] ?? redPrincipal;
  const esEmpresas = ctx.negocio.cliente === 'empresas';
  const tieneWhatsapp = Boolean(enlaceWhatsapp(ctx));
  const destino = urlPrincipalNegocio(ctx);
  const llamadaContacto = tieneWhatsapp
    ? 'Escríbenos por WhatsApp'
    : destino?.origen === 'landing' || destino?.origen === 'sitio'
      ? 'Cotiza en nuestra página'
      : 'Mándanos mensaje';

  // Prueba social: SOLO usar una reseña real leída si existe con >= 4 estrellas
  const resenaReal = ctx.lecturas.google?.resenas.find((r) => (r.estrellas ?? 5) >= 4 && r.texto.trim().length >= 12);

  const tagNegocio = armarHashtag(nombre);
  const tagCiudad = ciudad ? armarHashtag(ciudad) : '#NegocioLocal';
  const tagGiro = armarHashtag(p1);
  const tagExtra = ciudad ? armarHashtag(`${p1.split(/\s+/)[0] ?? 'Servicio'} ${ciudad}`) : '#HechoEnMexico';
  const hashtagsBase = [tagNegocio, tagGiro, tagCiudad, tagExtra].filter((v, i, a) => a.indexOf(v) === i);
  while (hashtagsBase.length < 3) hashtagsBase.push('#Mexico');

  const eslogan = ctx.kit.eslogan ? ` ${ctx.kit.eslogan}.` : '';
  const enCiudad = ciudad ? ` en ${ciudad}` : '';
  const detalleProductos =
    productos.length >= 2
      ? `Hacemos ${unirListaEs(productos.slice(0, 3).map((p) => p.nombre.toLowerCase()))}, todo preparado con cuidado.`
      : `Cuidamos cada detalle de ${p1.toLowerCase()} para que quedes encantado.`;

  const postSabado = resenaReal
    ? {
        dia: dias[5].dia,
        red: redPrincipal,
        hora: esEmpresas ? '10:30 am' : '11:00 am',
        enfoque: 'prueba_social',
        etiquetaImagen: 'Reseña real',
        tituloImagen: truncar(resenaReal.texto.replace(/^["“]|["”]$/g, ''), 56),
        subtituloImagen: `— ${resenaReal.autor}, reseña en Google`,
        llamadaImagen: llamadaContacto,
        texto: `"${resenaReal.texto}"\n\nMuchas gracias, ${resenaReal.autor}, por darte el tiempo de compartir tu experiencia con ${nombre}. Comentarios así nos motivan todos los días. Si buscas ${p1.toLowerCase()}${enCiudad}, ${minusculaConMarcas(llamadaContacto)} y platicamos tu idea.`,
        hashtags: hashtagsBase,
      }
    : {
        dia: dias[5].dia,
        red: redPrincipal,
        hora: esEmpresas ? '10:30 am' : '11:00 am',
        enfoque: 'preguntas_frecuentes',
        etiquetaImagen: 'Cómo pedir',
        tituloImagen: '¿Cómo pedir con nosotros?',
        subtituloImagen: 'Tres pasos sencillos para atenderte rápido y sin vueltas.',
        llamadaImagen: llamadaContacto,
        texto: `¿Primera vez que nos contactas? Es muy fácil:\n1. Cuéntanos qué necesitas (${p1.toLowerCase()}${productos[1] ? ` o ${p2.toLowerCase()}` : ''}).\n2. Definimos los detalles juntos.\n3. Confirmamos tu fecha y listo.\n\n${llamadaContacto} y resolvemos cualquier duda.`,
        hashtags: hashtagsBase,
      };

  const notaAjuste = ctx.instruccion ? ` (Ajustado según pediste: ${truncar(ctx.instruccion, 50)})` : '';

  return {
    intro: `Preparamos tu semana 1 para ${nombre} con variedad: producto, proceso, consejos útiles y llamadas directas para que te escriban.${notaAjuste}`,
    publicaciones: [
      {
        dia: dias[0].dia,
        red: redPrincipal,
        hora: esEmpresas ? '9:30 am' : '7:00 pm',
        enfoque: 'presentacion',
        etiquetaImagen: 'Bienvenidos',
        tituloImagen: truncar(`${p1} a tu medida`, 46),
        subtituloImagen: truncar(`En ${nombre} cuidamos cada detalle${enCiudad}.${eslogan}`, 95),
        llamadaImagen: llamadaContacto,
        texto: `En ${nombre} hacemos ${p1.toLowerCase()}${enCiudad}.${eslogan} Cuéntanos qué tienes en mente y te ayudamos a elegir la mejor opción para ti. ${llamadaContacto} para cotizar sin compromiso.`,
        hashtags: hashtagsBase,
      },
      {
        dia: dias[1].dia,
        red: redPrincipal,
        hora: esEmpresas ? '12:00 pm' : '1:00 pm',
        enfoque: 'producto',
        etiquetaImagen: 'Destacado',
        tituloImagen: truncar(`Conoce ${p2.toLowerCase()}`, 46),
        subtituloImagen: truncar(detalleProductos, 95),
        llamadaImagen: 'Pide informes',
        texto: `${detalleProductos}\n\nSi todavía no sabes qué opción te conviene más, escríbenos y te orientamos según lo que buscas. ${llamadaContacto} hoy mismo.`,
        hashtags: hashtagsBase,
      },
      {
        dia: dias[2].dia,
        red: redSecundaria,
        hora: esEmpresas ? '11:00 am' : '7:00 pm',
        enfoque: 'proceso',
        etiquetaImagen: 'Paso a paso',
        tituloImagen: 'Así preparamos tu pedido',
        subtituloImagen: 'Desde tu primera idea hasta que lo recibes en tus manos.',
        llamadaImagen: 'Cuéntanos tu idea',
        texto: `Cada trabajo en ${nombre} empieza escuchando exactamente lo que necesitas. Nos tomamos el tiempo de cuidar los acabados y mantenerte al tanto en todo momento. ¿Tienes un proyecto o fecha próxima? ${llamadaContacto}.`,
        hashtags: hashtagsBase,
      },
      {
        dia: dias[3].dia,
        red: redPrincipal,
        hora: esEmpresas ? '10:00 am' : '8:00 pm',
        enfoque: 'invitacion',
        etiquetaImagen: 'Cotiza hoy',
        tituloImagen: 'Planea con tiempo tu pedido',
        subtituloImagen: truncar(`Atendemos${enCiudad || ' tu pedido'} con trato directo y respuesta rápida.`, 95),
        llamadaImagen: llamadaContacto,
        texto: `¿Ya tienes fecha en mente? Planear con anticipación te da más opciones y cero carreras de último minuto. En ${nombre} te ayudamos a armar tu cotización en minutos. ${llamadaContacto} y apartamos tu espacio.`,
        hashtags: hashtagsBase,
      },
      {
        dia: dias[4].dia,
        red: redSecundaria,
        hora: esEmpresas ? '1:00 pm' : '6:00 pm',
        enfoque: 'consejo',
        etiquetaImagen: 'Consejo',
        tituloImagen: '3 detalles que marcan la diferencia',
        subtituloImagen: truncar(`Antes de elegir ${p1.toLowerCase()}, revisa estos puntos clave.`, 95),
        llamadaImagen: 'Guarda este consejo',
        texto: `Antes de encargar ${p1.toLowerCase()}, toma en cuenta tres cosas:\n1. Define cuándo lo necesitas para trabajar sin prisas.\n2. Ten una referencia clara del estilo que te gusta.\n3. Pregunta siempre por recomendaciones según tu caso.\n\nGuarda esta publicación para cuando la necesites y si tienes dudas, ${minusculaConMarcas(llamadaContacto)}.`,
        hashtags: hashtagsBase,
      },
      postSabado,
      {
        dia: dias[6].dia,
        red: redPrincipal,
        hora: esEmpresas ? '5:00 pm' : '12:00 pm',
        enfoque: 'interaccion',
        etiquetaImagen: 'Te leemos',
        tituloImagen: '¿Qué te gustaría ver por aquí?',
        subtituloImagen: 'Cuéntanos qué dudas tienes o qué opción te llama más la atención.',
        llamadaImagen: 'Déjanos un comentario',
        texto: `Nos encanta escucharte para compartirte justo lo que te sirve. ¿Qué duda tienes sobre ${p1.toLowerCase()} o qué te gustaría que mostremos la próxima semana? Déjalo en los comentarios o ${minusculaConMarcas(llamadaContacto)}.`,
        hashtags: hashtagsBase,
      },
    ],
  };
}

export const construirSemana1: Constructora = async (ctx) => {
  await ctx.avance('Planeando tu semana 1…', 0.15);

  const dias = diasSemanaSiguiente();
  const resenasReales = (ctx.lecturas.google?.resenas ?? []).filter((r) => (r.estrellas ?? 5) >= 4 && r.texto.trim().length > 0);
  const hayPruebaSocialReal = resenasReales.length > 0;
  const redesSugeridas = redesElegidasDelNegocio(ctx).filter((r) => !/whatsapp/i.test(r));

  const sistema = `Eres la hormiguita especialista en Redes Sociales de DeskANT.
Tu tarea: crear el calendario de la SEMANA 1 y 7 publicaciones completas (una para cada día, de Lunes a Domingo) listas para publicar mañana sin corregir nada.

Reglas de oficio para la Semana 1:
- Exactamente 7 publicaciones en orden: ${dias.map((d) => `${d.dia} (${d.fecha})`).join(', ')}.
- Usa las redes adecuadas para este negocio (${redesSugeridas.length > 0 ? redesSugeridas.join(', ') : 'Instagram / Facebook'}).
- Mezcla variada de enfoques en los 7 días:
  1) Mostrar producto o servicio principal
  2) Variedad o detalle confirmado de lo que vende
  3) Detrás de cámaras / cómo se trabaja
  4) Invitación directa a pedir o cotizar
  5) Consejo útil relacionado con su giro
  6) ${hayPruebaSocialReal ? 'Prueba social usando UNA reseña REAL de las listadas arriba (cita fiel, sin inventar palabras)' : 'Cómo pedir paso a paso o duda frecuente real (NO inventes testimonios ni reseñas porque no hay ninguna leída)'}
  7) Pregunta amigable o cierre de semana para generar conversación
- Cada publicación debe tener un llamado claro (escribir por WhatsApp si hay número confirmado, visitar su página si existe, o mandar mensaje).
- Horarios razonables para el público de este negocio en México (ej. "7:00 pm", "1:00 pm", "11:00 am"; si es a empresas, horarios laborales).
- Entre 3 y 6 hashtags útiles (locales y de giro, cortos, con #, NUNCA 30).
- Para la imagen de cada publicación:
  - etiquetaImagen: 1 a 3 palabras (ej. "A tu medida", "Consejo útil", "Detrás del taller")
  - tituloImagen: frase breve y llamativa de 3 a 6 palabras (máx 45 caracteres)
  - subtituloImagen: apoyo corto y concreto (máx 90 caracteres)
  - llamadaImagen: acción corta de 2 a 4 palabras (ej. "Cotiza por WhatsApp")
- CERO precios inventados, CERO promociones o descuentos inventados, CERO horarios inventados, CERO reseñas inventadas.

${REGLAS_COMUNES_F}`;

  const entrada = construirResumenDatos(
    ctx,
    `Fechas exactas de esta semana 1: ${dias.map((d) => `${d.dia} ${d.fecha}`).join(', ')}.`,
  );

  const { dato } = await ctx.ia.generarEstructurado({
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaSemana1,
    limite: Math.max(Date.now() + 15_000, ctx.limite - 25_000),
    etiqueta: 'construir:semana1',
    simulado: () => construirSimulado(ctx, dias),
  });

  await ctx.avance('Diseñando tus 7 imágenes…', 0.45);

  // Cargar fotos reales del negocio (subidas por el dueño o de publicaciones confirmadas)
  const fotosReales = await cargarFotosReales(ctx, 7);
  const giroArte = ctx.negocio.giro || ctx.negocio.perfil.queVende || '';

  let usoAmbientacion = false;

  // Asignar fotos: fotos reales primero (evitando repetir la misma 7 veces), luego arteDe, luego tipografía pura
  const imagenesResultados = await Promise.all(
    dato.publicaciones.map(async (pub, i) => {
      let fotoBytes: Uint8Array | null = null;
      let fotoMime: string | undefined;

      const esPostSoloTexto = /consejo|prueba_social|interaccion|preguntas/i.test(pub.enfoque);

      if (fotosReales.length > 0 && (!esPostSoloTexto || fotosReales.length >= 6)) {
        const idxFoto = i < fotosReales.length ? i : fotosReales.length >= 4 ? i % fotosReales.length : -1;
        if (idxFoto >= 0) {
          fotoBytes = fotosReales[idxFoto].bytes;
          fotoMime = fotosReales[idxFoto].mime;
        }
      }

      if (!fotoBytes && !esPostSoloTexto && giroArte) {
        const arte = await obtenerArteSeguro(giroArte, i);
        if (arte) {
          fotoBytes = arte.bytes;
          fotoMime = arte.mime;
          usoAmbientacion = true;
        } else if (i === 0) {
          // Solo intentamos generador gratuito de ambientación si está encendido y para 1 toma de ambiente
          const gen = await generarFotoSegura(`Ambientación cálida para ${giroArte}, sin texto`, 'cuadrado');
          if (gen) {
            fotoBytes = gen.bytes;
            fotoMime = gen.mime;
            usoAmbientacion = true;
          }
        }
      }

      const plantillaPorEnfoque = /prueba_social/i.test(pub.enfoque)
        ? 'cita'
        : /consejo/i.test(pub.enfoque)
          ? 'tip'
          : /invitacion/i.test(pub.enfoque)
            ? 'promocion'
            : /interaccion|preguntas/i.test(pub.enfoque)
              ? 'tipografia'
              : fotoBytes
                ? i % 2 === 0
                  ? 'foto_franja'
                  : 'foto_marco'
                : 'auto';

      const compuesta = await componerImagenMarca({
        formato: 'cuadrado',
        plantilla: plantillaPorEnfoque,
        kit: ctx.kit,
        titulo: pub.tituloImagen,
        texto: pub.subtituloImagen,
        etiqueta: pub.etiquetaImagen,
        llamada: pub.llamadaImagen,
        foto: fotoBytes,
        fotoMime,
        variante: i,
        salida: fotoBytes ? 'jpeg' : 'png',
      });

      const diaSlug = slugLimpio(dias[i]?.dia ?? pub.dia) || `dia-${i + 1}`;
      const ext = compuesta.mime === 'image/jpeg' ? 'jpg' : 'png';
      const nombreArch = `${String(i + 1).padStart(2, '0')}-${diaSlug}.${ext}`;
      const archivo = await ctx.archivos.guardar({
        nombre: nombreArch,
        mime: compuesta.mime,
        bytes: compuesta.bytes,
        origen: 'generado',
      });

      return { archivo, pub, fechaInfo: dias[i] ?? { dia: pub.dia, fecha: '', iso: '' } };
    }),
  );

  await ctx.avance('Armando tus textos listos…', 0.85);

  const publicacionesVista: PublicacionVista[] = imagenesResultados.map(({ archivo, pub, fechaInfo }) => ({
    dia: fechaInfo.fecha ? `${fechaInfo.dia} · ${fechaInfo.fecha}` : fechaInfo.dia,
    red: pub.red,
    hora: pub.hora,
    imagenUrl: archivo.url,
    texto: pub.texto,
    hashtags: pub.hashtags.slice(0, 6).map(limpiarHashtag),
    formato: 'cuadrado',
  }));

  const calendarioDias = imagenesResultados.map(({ pub, fechaInfo }) => ({
    dia: fechaInfo.dia,
    fecha: fechaInfo.fecha,
    red: pub.red,
    titulo: pub.tituloImagen,
    hora: pub.hora,
  }));

  const lineasTxt: string[] = [
    `SEMANA 1 DE REDES SOCIALES — ${nombreNegocio(ctx).toUpperCase()}`,
    `Del ${dias[0].dia} ${dias[0].fecha} al ${dias[6].dia} ${dias[6].fecha}`,
    '='.repeat(58),
    '',
    dato.intro,
    '',
    'CALENDARIO RÁPIDO:',
    ...calendarioDias.map((d, i) => `  ${i + 1}. ${d.dia} ${d.fecha} (${d.hora}) · ${d.red} — ${d.titulo}`),
    '',
    'PUBLICACIONES LISTAS PARA COPIAR Y PEGAR:',
    '',
  ];

  for (let i = 0; i < imagenesResultados.length; i++) {
    const { archivo, pub, fechaInfo } = imagenesResultados[i];
    const tags = pub.hashtags.slice(0, 6).map(limpiarHashtag).join(' ');
    lineasTxt.push(`--- DÍA ${i + 1}: ${fechaInfo.dia.toUpperCase()} ${fechaInfo.fecha} · ${pub.hora} · ${pub.red} ---`);
    lineasTxt.push(`Imagen: ${archivo.nombre}`);
    lineasTxt.push('');
    lineasTxt.push(pub.texto);
    lineasTxt.push('');
    lineasTxt.push(tags);
    lineasTxt.push('');
  }

  const [archivoTextos, miniatura] = await Promise.all([
    guardarArchivoTexto(ctx, 'semana-1-textos.txt', lineasTxt.join('\n')),
    crearMiniaturaMarca(ctx, 'miniatura-semana1.png', 'Semana 1', '7 publicaciones listas'),
  ]);

  const archivos: ArchivoRef[] = [...imagenesResultados.map((r) => r.archivo), archivoTextos];

  const vista: BloqueVista[] = [];
  if (usoAmbientacion) {
    vista.push({
      tipo: 'aviso',
      tono: 'info',
      texto: 'Estas imágenes son de ambientación; cámbialas por fotos tuyas cuando quieras: súbelas aquí en el chat.',
    });
  } else if (fotosReales.length === 0) {
    vista.push({
      tipo: 'aviso',
      tono: 'info',
      texto: 'Diseñamos las 7 imágenes con tus colores y letras porque todavía no tenemos fotos tuyas. Si subes 3 o 4 fotos de tu trabajo aquí en el chat, las rehacemos con tus fotos reales.',
    });
  }

  vista.push(
    {
      tipo: 'calendario',
      titulo: `Tu semana 1 (${dias[0].fecha} al ${dias[6].fecha})`,
      dias: calendarioDias,
    },
    {
      tipo: 'publicaciones',
      titulo: 'Tus 7 publicaciones listas',
      publicaciones: publicacionesVista,
    },
  );

  const preguntas =
    fotosReales.length === 0
      ? [
          {
            texto: '¿Tienes 3 o 4 fotos de tus productos o de tu negocio? Si me las pasas por aquí, vuelvo a armar estas 7 publicaciones con tus fotos reales.',
            botones: [{ valor: 'despues', texto: 'Después te las paso' }],
            pide: { tipo: 'foto' as const, texto: 'Sube 3 o 4 fotos reales de tu negocio o productos' },
          },
        ]
      : undefined;

  await ctx.avance('Tu semana 1 está lista', 1);

  return {
    titulo: 'Tu semana 1 de redes',
    contenido: { ...dato, fechas: dias, usoAmbientacion, fotosRealesUsadas: fotosReales.length },
    vista,
    archivos,
    miniatura,
    salidas: { descargar: true, conectar: 'pronto' },
    preguntas,
    inspeccion: {
      rubrica:
        'Debe traer calendario con 7 días (empezando el lunes siguiente) y 7 publicaciones completas con imagen, texto natural en español de México de tú, 3 a 6 hashtags locales/de giro y un llamado claro. Cero precios, horarios, promociones o reseñas inventadas. Sin tecnicismos.',
    },
  };
};
