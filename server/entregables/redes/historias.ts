/**
 * Constructora P1: `historias_guiones`
 * 3 historias verticales (imagen 1080×1920 con marca + texto/idea de sticker)
 * y 2 guiones cortos de video (Reels / TikTok) fáciles de grabar con celular.
 * Punto 17 de la vuelta del dueño: a lo más 2 guiones, el formato recomendado, la pregunta "¿Quieres salir a
 * cuadro?" (bloque `opciones`; si no quiere, los guiones van sin su cara: manos, trabajo y voz) y el aviso de que
 * muy pronto podrá grabarse aquí mismo. Nada se descarga como nota.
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
  nombreNegocio,
  pedidoDelDueno,
  redesElegidasDelNegocio,
} from './comun';
import { avisoDeCambios, direccionParaGuardar, direccionVisual, disenoPara } from './direccion';
import { estiloDeImagenes, ilustracionDelGiro } from './estilo';
import { componerImagenMarca, crearMiniaturaMarca } from './imagenes';
import { type DatosBase, datosBase, normalizar, ofertaBreve } from './negocio';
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
      // Estética de mascotas: a quien se consiente es al peludo.
      if (/perr|canin|mascot|gato|felin|peludo/.test(normalizar(base.oferta))) {
        return { titulo: '¿Cada cuánto consientes a tu peludo?', sticker: 'Encuesta: "Cada mes" / "En ocasiones"' };
      }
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

export const OPCION_A_CUADRO = 'a_cuadro';
export const OPCION_SIN_CARA = 'sin_cara';

export const AVISO_GRABAR_AQUI = 'Muy pronto vas a poder grabarte aquí mismo con tu guion en pantalla y te entregamos el video editado con tus colores.';

/** ¿Quiere salir a cuadro? La opción de esta vez, lo que pidió con palabras o lo que eligió antes (al rehacer). */
function eleccionCuadro(ctx: ContextoConstruccion): string | null {
  const o = ctx.opcionElegida?.trim();
  if (o === OPCION_A_CUADRO || o === OPCION_SIN_CARA) return o;
  const pidio = pedidoDelDueno(ctx.instruccion) ?? '';
  if (/(no|sin)\s+(quiero\s+)?(salir|aparecer|mi cara|cara)|me da pena/i.test(pidio)) return OPCION_SIN_CARA;
  const antes = (ctx.anterior?.contenido as { salirACuadro?: string } | null | undefined)?.salirACuadro;
  return antes === OPCION_A_CUADRO || antes === OPCION_SIN_CARA ? antes : null;
}

/** Sin su cara: lo que "se ve" con él a cuadro pasa a manos, trabajo y texto en pantalla; lo que dice, a voz. */
export function sinCara(escenas: { momento: string; seVe: string; seDice: string }[]): { momento: string; seVe: string; seDice: string }[] {
  return escenas.map((e, i) =>
    /(^|\s)tú(\s|,|$)|te ves|a cuadro|saludando|sonrisa|tu cara|a la c[aá]mara|dedos|hablas|despid/i.test(e.seVe)
      ? { ...e, seVe: i === 0 ? 'Tu trabajo o tu lugar, con el título en pantalla.' : i === escenas.length - 1 ? 'El resultado terminado, con tu contacto en pantalla.' : 'Tus manos trabajando, de cerca y con buena luz.' }
      : e,
  );
}

/** Dónde conviene subir los videos: las redes que tiene o le convienen y que sí tienen video corto. */
function dondeVideo(redes: string[]): string {
  const con = [
    /instagram/i.test(redes.join(' ')) ? 'Reels de Instagram' : null,
    /tiktok/i.test(redes.join(' ')) ? 'TikTok' : null,
    /facebook/i.test(redes.join(' ')) && !/instagram/i.test(redes.join(' ')) ? 'Reels de Facebook' : null,
    /youtube/i.test(redes.join(' ')) ? 'Shorts de YouTube' : null,
  ].filter((x): x is string => Boolean(x));
  const lista = con.length > 0 ? con : ['Reels de Instagram', 'TikTok'];
  return lista.length === 1 ? lista[0] : `${lista.slice(0, -1).join(', ')} y ${lista[lista.length - 1]}`;
}

export const construirHistoriasGuiones: Constructora = async (ctx) => {
  await ctx.avance('Escribiendo tus historias y guiones…', 0.2);
  const cuadro = eleccionCuadro(ctx);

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
- Escenas cortas: "seVe" máximo 90 caracteres y "seDice" máximo 140, en voz natural.
${cuadro === OPCION_SIN_CARA ? '- El dueño NO quiere salir a cuadro: en ninguna escena se le ve la cara. Usa sus manos, su trabajo, su lugar y texto en pantalla; lo que se dice va como voz.\n' : cuadro === OPCION_A_CUADRO ? '- El dueño sí quiere salir a cuadro: que hable a la cámara al inicio y al final.\n' : ''}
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
      if (!g || escenas.length < 3) return cuadro === OPCION_SIN_CARA ? { ...r, escenas: sinCara(r.escenas) } : r;
      const listas = { titulo: t(g.titulo, 80, r.titulo, 4), duracion: t(g.duracion, 30, r.duracion), objetivo: t(g.objetivo, 160, r.objetivo, 8), escenas };
      return cuadro === OPCION_SIN_CARA ? { ...listas, escenas: sinCara(listas.escenas) } : listas;
    }).slice(0, 2),
    consejoGrabacion: t(consejoIA, 280, respaldo.consejoGrabacion, 15),
  };

  await ctx.avance('Diseñando tus 3 historias verticales…', 0.55);

  // Fotos reales solo donde lucen: la encuesta (1) y la invitación (3). La 2 es una lista de pasos.
  // Sin fotos del negocio no se usa arte genérico: el diseño de marca basta. Si el dueño ya eligió un estilo en otra
  // solución (semana 1, anuncios: `notas.estilo_imagenes`), se respeta aquí también (§5: no se le pregunta dos veces).
  const fotosReales = await cargarFotosReales(ctx, 2);
  const preferido = estiloDeImagenes(ctx, fotosReales.length > 0);
  const usar = preferido.elegido ? preferido.estilo : fotosReales.length ? 'fotos' : 'colores';
  const fotoPara = async (k: number) => (usar === 'fotos' ? (fotosReales[k] ?? null) : usar === 'ilustraciones' ? await ilustracionDelGiro(ctx, k) : null);
  const fotoDe = [await fotoPara(0), null, await fotoPara(1)];
  // Dirección visual (F6): colores y letras con lo que pidió al rehacer; la variante de cada historia según el negocio
  // y la versión (antes las mismas tres maquetas para todos).
  const direccion = direccionVisual(ctx, 'historias');
  const disenos: Array<{ plantilla: string; variante: number }> = [
    disenoPara([fotoDe[0] ? 'foto_franja' : 'tipografia'], direccion, 0),
    disenoPara(['tip'], direccion, 1),
    disenoPara(['promocion'], direccion, 2),
  ];
  const usoAmbientacion = false;

  const imagenesHistorias = await Promise.all(
    dato.historias.map(async (hist, i) => {
      const foto = fotoDe[i];
      const img = await componerImagenMarca({
        formato: 'historia',
        plantilla: disenos[i].plantilla as Parameters<typeof componerImagenMarca>[0]['plantilla'],
        kit: direccion.kit,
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

  const miniatura = await crearMiniaturaMarca(ctx, 'miniatura-historias.png', 'Historias y video', '3 historias + 2 guiones');

  const archivos: ArchivoRef[] = imagenesHistorias.map((r) => r.arch);

  // Lo visual primero (vuelta del dueño): sus historias arriba; los avisos, abajo.
  const vista: BloqueVista[] = [
    {
      tipo: 'publicaciones',
      titulo: 'Tus 3 historias listas (formato vertical)',
      publicaciones: publicacionesHistorias,
    },
  ];
  if (ia.fallo) vista.push({ tipo: 'aviso', tono: 'info', texto: AVISO_RESPALDO });
  const cambiosImagen = avisoDeCambios(direccion);
  if (cambiosImagen) vista.push({ tipo: 'aviso', tono: 'info', texto: cambiosImagen });
  if (fotosReales.length === 0 && usar === 'colores') {
    vista.push({
      tipo: 'aviso',
      tono: 'info',
      texto: 'Van con tus colores. Con fotos de tu trabajo, la encuesta y la invitación se ven todavía mejor.',
    });
  }

  vista.push(
    {
      tipo: 'campos',
      titulo: 'Cómo grabarlos',
      campos: [
        { etiqueta: 'Formato', valor: 'Video vertical, con tu celular' },
        { etiqueta: 'Duración', valor: dato.guiones[0]?.duracion ?? '20 a 30 segundos' },
        { etiqueta: 'Dónde subirlos', valor: dondeVideo(redes) },
      ],
    },
    {
      tipo: 'opciones',
      pregunta: '¿Quieres salir a cuadro?',
      opciones: [
        { id: OPCION_A_CUADRO, titulo: 'Sí, salgo a cuadro', descripcion: 'Hablas a la cámara al inicio y al final.' },
        { id: OPCION_SIN_CARA, titulo: 'Prefiero no salir', descripcion: 'Solo tus manos, tu trabajo y tu voz.' },
      ],
      elegida: cuadro,
    },
    ...dato.guiones.map(
      (g): BloqueVista => ({
        tipo: 'guion',
        titulo: g.titulo,
        duracion: g.duracion,
        escenas: g.escenas,
      }),
    ),
    { tipo: 'texto', titulo: 'Para grabar fácil', texto: dato.consejoGrabacion },
    { tipo: 'aviso', tono: 'info', texto: AVISO_GRABAR_AQUI },
  );

  await ctx.avance('Historias y guiones listos', 1);

  return {
    titulo: 'Tus historias y guiones',
    contenido: { ...dato, usoAmbientacion, deIA: ia.deIA, salirACuadro: cuadro, direccion: direccionParaGuardar(direccion) },
    vista,
    archivos,
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    inspeccion: {
      rubrica: `Debe incluir 3 historias verticales con imagen de marca y sticker sugerido + a lo más 2 guiones cortos fáciles de grabar con celular, con el formato recomendado y la pregunta de si quiere salir a cuadro.${cuadro === OPCION_SIN_CARA ? ' El dueño NO quiere salir a cuadro: ninguna escena debe mostrar su cara.' : ''} Español de México de tú, sin tecnicismos ni datos inventados.`,
    },
  };
};
