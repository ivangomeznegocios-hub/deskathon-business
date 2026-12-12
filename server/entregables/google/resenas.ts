/**
 * Constructora P0 (imprescindible): `respuestas_resenas`
 * Una respuesta cálida y concreta para CADA reseña real leída en Google (primero las que siguen sin
 * respuesta y, entre ellas, las de menos estrellas). Nunca inventa reseñas.
 *
 * Segunda vuelta (F2):
 * - Sin reseñas: lo dice con honestidad (y distingue "tu ficha no tiene" de "no pude leerla") y deja
 *   respuestas modelo para 5, 3 y 1 estrella, listas para cuando lleguen, más cómo conseguir las primeras.
 * - Las respuestas armadas por código ya no prometen cosas que el dueño no dijo (ni "ya revisamos
 *   nuestras rutas"): agradecen, se disculpan sin excusas y ofrecen seguir la plática en privado.
 * - Cada respuesta es distinta: menciona lo que el cliente contó.
 */
import { z } from 'zod';
import type { BloqueVista } from '../../../shared/contrato';
import type { Constructora, ContextoConstruccion } from '../../tipos';
import { REGLAS_COMUNES_F, construirResumenDatos, guardarArchivoTexto, unirListaEs } from '../redes/comun';
import { enlacesMapsDelDueno, fichaSinConfirmar, yaSePidioLaFicha } from '../redes/fichaPropia';
import { crearMiniaturaMarca } from '../redes/imagenes';
import { type DatosBase, datosBase, fechaHumana, loQueRecibio, normalizar, telefonoDelDueno } from '../redes/negocio';
import { AVISO_RESPALDO, generarConRespaldo, limpiarTexto } from '../redes/seguro';
import { comoTeVeGoogleHoy } from './hoy';

const EsquemaRespuestas = z.object({
  respuestas: z
    .array(
      z.object({
        indice: z.number().describe('El número de la reseña que respondes.'),
        respuesta: z.string().describe('2 a 4 frases, máximo 600 caracteres.'),
      }),
    )
    .describe('Una por reseña, con el mismo índice.'),
});

type DatoRespuestas = z.infer<typeof EsquemaRespuestas>;

interface ResenaReal {
  autor: string;
  estrellas: number | null;
  texto: string;
  fecha: string | null;
  respondida: boolean;
  respuesta: string | null;
}

function primerNombre(autor: string): string {
  const p = autor.trim().split(/\s+/)[0] ?? '';
  return /^[A-Za-zÁÉÍÓÚÑáéíóúñü]{2,}$/.test(p) ? p : '';
}

function esNegativa(r: ResenaReal): boolean {
  const t = normalizar(r.texto);
  return (r.estrellas ?? 5) <= 2 || ((r.estrellas ?? 5) <= 3 && t.length > 0) || /\b(tarde|retras|demor|mal(a|o)?\b|pesim|nunca|grosero|caro|queja|no me|fr[ií]o|sucio)/.test(t);
}

/** Artículo para un producto: "el pastel de boda", "la mesa de postres", "los cupcakes". */
function conArticulo(producto: string): string {
  const p = producto.trim().toLowerCase();
  const primera = normalizar(p.split(/\s+/)[0] ?? '');
  if (/^(el|la|los|las)\s/.test(p)) return p;
  if (primera.endsWith('as')) return `las ${p}`;
  if (primera.endsWith('s')) return `los ${p}`;
  if (/(a|ion|dad|tud|umbre)$/.test(primera)) return `la ${p}`;
  return `el ${p}`;
}

interface Detalle {
  tipo: 'producto' | 'ocasion' | 'cualidad';
  frase: string;
}

/** Algo concreto que mencionó el cliente, para que se note que se leyó. */
function detalleDe(r: ResenaReal, base: DatosBase): Detalle | null {
  const t = normalizar(r.texto);
  for (const p of base.productos) {
    const clave = normalizar(p).split(/\s+/).find((w) => w.length >= 5);
    if (clave && t.includes(clave)) return { tipo: 'producto', frase: conArticulo(p) };
  }
  const ocasiones: [RegExp, string][] = [
    [/boda|novi|matrimoni/, 'tu boda'],
    [/xv\b|quince/, 'tus XV años'],
    [/cumplea|fiesta|hijos|familia|bautiz|comunion|celebra/, 'tus celebraciones'],
  ];
  for (const [re, d] of ocasiones) if (re.test(t)) return { tipo: 'ocasion', frase: d };
  const cualidades: [RegExp, string][] = [
    [/atencion|amable|trato|atent/, 'la atención'],
    [/sabor|rico|delicios|riquisim/, 'el sabor'],
    [/rapid|puntual/, 'lo rápido'],
    [/precio/, 'el precio'],
  ];
  for (const [re, d] of cualidades) if (re.test(t)) return { tipo: 'cualidad', frase: d };
  return null;
}

function contactoPrivado(ctx: ContextoConstruccion): string {
  const tel = telefonoDelDueno(ctx);
  if (ctx.negocio.whatsapp && tel) return `escríbenos por WhatsApp al ${tel.mostrar}`;
  if (tel) return `llámanos o escríbenos al ${tel.mostrar}`;
  return 'mándanos mensaje directo';
}

function respuestaPorCodigo(ctx: ContextoConstruccion, base: DatosBase, r: ResenaReal, indice: number): string {
  const n = primerNombre(r.autor);
  const hola = n ? `${n}, ` : '';
  const conNombre = n ? `, ${n}` : '';
  const t = normalizar(r.texto);
  const detalle = detalleDe(r, base);
  const contacto = contactoPrivado(ctx);
  const soloEstrellas = r.texto.trim().length === 0;
  const loBueno = detalle && detalle.tipo !== 'ocasion' ? `Qué bueno que te gustó ${detalle.frase}` : null;

  if (esNegativa(r)) {
    if (soloEstrellas) {
      return `${hola}gracias por tu calificación. Lamentamos que tu experiencia ${base.tieneNombre ? `con ${base.nombre}` : 'con nosotros'} no haya sido buena. Nos ayudaría mucho saber qué pasó: ${contacto} y lo platicamos.`;
    }
    const falla = /tarde|retras/.test(t) ? 'el retraso' : /esper|demor/.test(t) ? 'la espera' : 'lo que pasó';
    const arranque = loBueno && /pero|aunque|sin embargo/.test(t) ? `${hola}gracias por tu reseña. ${loBueno}, y una disculpa por ${falla}` : `${hola}gracias por decírnoslo, y una disculpa por ${falla}`;
    return `${arranque}: no es lo que queremos para nadie. Queremos entender bien qué pasó para hacerlo mejor; ${contacto} y lo vemos contigo.`;
  }
  if ((r.estrellas ?? 5) === 3) {
    return `Gracias por tu reseña${conNombre}. ${loBueno ? `${loBueno}; ` : ''}nos quedamos con ganas de que tu experiencia fuera de cinco estrellas. Si nos cuentas qué podemos mejorar, ${contacto}.`;
  }
  if (soloEstrellas) {
    const variantes = [
      `¡Gracias por tus ${r.estrellas ?? 5} estrellas${conNombre}! Nos alegra mucho que te haya gustado. Aquí estamos para cuando nos necesites.`,
      `¡Muchas gracias${conNombre}! Que nos califiques así nos anima a seguir. Te esperamos pronto${base.tieneNombre ? ` en ${base.nombre}` : ''}.`,
    ];
    return variantes[indice % variantes.length];
  }
  const aperturas = [`¡Muchas gracias${conNombre}!`, `¡Qué gusto leerte${conNombre}!`, `¡Gracias por escribirnos${conNombre}!`, `¡Mil gracias${conNombre}!`];
  const medio = !detalle
    ? `Nos alegra mucho que te haya gustado ${loQueRecibio(base)}.`
    : detalle.tipo === 'ocasion'
      ? `Qué gusto ser parte de ${detalle.frase}.`
      : detalle.tipo === 'producto'
        ? `Nos alegra mucho que te haya gustado ${detalle.frase}.`
        : `Nos alegra mucho que te haya gustado ${detalle.frase}.`;
  const fiel = /siempre|cada vez|otra vez|de nuevo|nunca falla|desde hace/.test(t) ? ' Gracias por seguir confiando en nosotros.' : '';
  const cierres = ['Aquí te esperamos cuando se te ofrezca.', 'Ojalá pronto nos toque atenderte otra vez.', 'Comentarios así nos animan a seguir.', base.tieneNombre ? `Un abrazo de parte de todo ${base.nombre}.` : 'Un abrazo de parte de todo el equipo.'];
  return `${aperturas[indice % aperturas.length]} ${medio}${fiel} ${cierres[(indice + 1) % cierres.length]}`;
}

function plantillasSinResenas(ctx: ContextoConstruccion, base: DatosBase): { etiqueta: string; valor: string }[] {
  const contacto = contactoPrivado(ctx);
  return [
    {
      etiqueta: 'Si te dejan 5 estrellas',
      valor: `¡Muchas gracias, [nombre]! Nos alegra mucho que te haya gustado ${loQueRecibio(base)}. Aquí estamos para cuando nos necesites otra vez.`,
    },
    {
      etiqueta: 'Si te dejan 3 estrellas',
      valor: `Gracias por tu reseña, [nombre]. Nos quedamos con ganas de que tu experiencia fuera de cinco estrellas. Si nos cuentas qué podemos mejorar, ${contacto}.`,
    },
    {
      etiqueta: 'Si te dejan 1 o 2 estrellas',
      valor: `[nombre], gracias por decírnoslo y una disculpa: no es lo que queremos para nadie. Queremos entender bien qué pasó; ${contacto} y lo vemos contigo.`,
    },
    {
      etiqueta: 'Si solo dejan estrellas, sin comentario',
      valor: `¡Gracias por tus estrellas, [nombre]! Nos anima mucho. Te esperamos pronto${base.tieneNombre ? ` en ${base.nombre}` : ''}.`,
    },
  ];
}

export const construirRespuestasResenas: Constructora = async (ctx) => {
  await ctx.avance('Leyendo tus reseñas reales…', 0.2);

  const base = datosBase(ctx);
  // Solo reseñas de su ficha confirmada (`conFichaPropia` quita la de otro negocio con nombre parecido).
  const g = ctx.lecturas.google;
  const parecida = fichaSinConfirmar(ctx);
  const realesRaw = (g?.resenas ?? []).filter((r) => r && typeof r.autor === 'string');
  const resenasEnGris = ctx.camaras.some((c) => (c.clave === 'visibilidad.resenas' || c.clave === 'visibilidad.ficha') && c.semaforo === 'gris');

  // ── Sin reseñas leídas: nunca inventar. Se dice con honestidad y se deja algo útil.
  if (realesRaw.length === 0) {
    await ctx.avance('Preparando tus respuestas modelo…', 0.6);
    const fichaLeidaSinResenas = Boolean(g) && (g?.totalResenas ?? 0) === 0;
    // El QR solo existe si hay a dónde llevarlo (su ficha confirmada o su enlace); si no, primero el mensaje.
    const hayDestinoQr = Boolean(g) || enlacesMapsDelDueno(ctx).length > 0 || ctx.activos.some((a) => a.tipo === 'google_maps' && a.confirmado === 'si');
    const usarQr = hayDestinoQr
      ? { texto: 'Usa tu QR y tu mensaje para pedir reseñas', titulo: 'Usa tu QR y tu mensaje listo', detalle: 'Están en "Pedir reseñas", aquí mismo en Visibilidad.' }
      : {
          texto: 'Usa tu mensaje para pedir reseñas; el QR te lo hago en cuanto tengas tu ficha',
          titulo: 'Usa tu mensaje listo (y tu QR, en cuanto tengas ficha)',
          detalle: 'Están en "Pedir reseñas", aquí mismo en Visibilidad.',
        };
    const plantillas = plantillasSinResenas(ctx, base);
    // Por el canal que sí tiene (sin WhatsApp no se lo pedimos por WhatsApp) y en el momento que toca a su giro.
    const momento = base.vocab.unidad === 'cita' ? 'justo después de su cita' : base.vocab.unidad === 'clase' ? 'justo después de la clase' : 'justo después de entregar';
    const canal = ctx.negocio.whatsapp ? 'Por WhatsApp, con tu mensaje listo' : 'Con tu mensaje listo';
    const textoAviso = parecida
      ? 'En Google Maps encontré una ficha con un nombre parecido, pero no coincide con tus datos, así que no tomé sus reseñas como tuyas. No invento ninguna: te dejo respuestas modelo para cuando lleguen las tuyas y cómo conseguir las primeras.'
      : fichaLeidaSinResenas
      ? 'Tu ficha de Google todavía no tiene reseñas. Es normal al principio, y es justo lo que más ayuda a que te elijan. Te dejo respuestas modelo para cuando lleguen y cómo conseguir las primeras.'
      : g
        ? 'Tu ficha dice que tiene reseñas, pero no pude leerlas. Si me mandas una captura, te escribo una respuesta para cada una. Mientras, te dejo respuestas modelo.'
        : resenasEnGris || !ctx.activos.some((a) => a.tipo === 'google_maps')
          ? 'No pude leer reseñas tuyas en Google (no encontré tu ficha). No invento ninguna. Te dejo respuestas modelo para cuando lleguen y cómo conseguir las primeras.'
          : 'No pude leer tus reseñas de Google. No invento ninguna. Te dejo respuestas modelo para cuando lleguen.';

    const textoArchivo = [
      `RESEÑAS EN GOOGLE — ${base.nombre.toUpperCase()}`,
      '='.repeat(52),
      '',
      textoAviso,
      '',
      'RESPUESTAS MODELO (cambia [nombre] por el nombre de tu cliente):',
      '',
      ...plantillas.flatMap((p) => [`${p.etiqueta}:`, p.valor, '']),
      'CÓMO CONSEGUIR TUS PRIMERAS 5 RESEÑAS:',
      `1. ${usarQr.texto} (en "Pedir reseñas", aquí mismo).`,
      `2. Escríbele hoy a 5 ${base.vocab.publico} que ya confían en ti (${canal.charAt(0).toLowerCase()}${canal.slice(1)}); de aquí en adelante, pide la reseña ${momento}.`,
      '3. Pon la tarjeta con el QR donde entregas o cobras.',
      '4. Contesta cada reseña en uno o dos días: los nuevos clientes se fijan en eso.',
      '',
    ].join('\n');

    const [archivo, miniatura] = await Promise.all([
      guardarArchivoTexto(ctx, 'respuestas-modelo-resenas.txt', textoArchivo),
      crearMiniaturaMarca(ctx, 'miniatura-resenas.png', 'Reseñas', 'Respuestas listas'),
    ]);

    const vista: BloqueVista[] = [
      { tipo: 'aviso', tono: 'info', texto: textoAviso },
      { tipo: 'campos', titulo: 'Respuestas modelo para cuando lleguen', campos: plantillas.map((p) => ({ ...p, copiable: true })) },
      {
        tipo: 'pasos',
        titulo: 'Cómo conseguir tus primeras reseñas',
        pasos: [
          { titulo: usarQr.titulo, detalle: usarQr.detalle },
          { titulo: `Escríbele hoy a 5 ${base.vocab.publico} que ya confían en ti`, detalle: `${canal}: en un minuto te dejan su comentario. De aquí en adelante, pide la reseña ${momento}.` },
          { titulo: 'Contesta cada reseña en uno o dos días', detalle: 'Copia la respuesta modelo que toque y cambia [nombre] por el nombre de tu cliente.' },
        ],
      },
    ];

    await ctx.avance('Tus respuestas modelo están listas', 1);
    return {
      titulo: 'Respuestas modelo para tus reseñas',
      contenido: { totalLeidas: 0, sinRespuesta: 0, respuestas: [], plantillas, modelo: true },
      vista,
      archivos: [archivo],
      miniatura,
      salidas: { descargar: true, conectar: 'no' },
      // H-46: sin ficha confirmada, la pregunta por la ficha (de la revisión o de "Tu ficha de Google") ya lo cubre.
      preguntas:
        (ctx.lecturas.google?.totalResenas ?? 0) > 0 && !yaSePidioLaFicha(ctx)
          ? [
              {
                texto: 'Tu ficha tiene reseñas que no pude leer. Si me mandas una captura, te escribo una respuesta para cada una.',
                botones: [{ valor: 'despues', texto: 'Después' }],
                pide: { tipo: 'captura', texto: 'Captura de tus reseñas en Google Maps' },
              },
            ]
          : undefined,
      inspeccion: {
        rubrica: 'Sin reseñas reales leídas NO debe inventar reseñas ni autores: lo dice con honestidad, deja respuestas modelo marcadas como tales y explica cómo conseguir las primeras.',
      },
    };
  }

  // ── Con reseñas reales: primero las sin respuesta y, entre ellas, las de menos estrellas.
  const ordenadas = realesRaw
    .slice()
    .sort((a, b) => (a.respondida !== b.respondida ? (a.respondida ? 1 : -1) : (a.estrellas ?? 5) - (b.estrellas ?? 5)))
    .slice(0, 20);
  const sinRespuestaCount = ordenadas.filter((r) => !r.respondida).length;
  const contacto = contactoPrivado(ctx);

  const listadoResenas = ordenadas
    .map(
      (r, idx) =>
        `[${idx}] ${r.autor} · ${r.estrellas ?? 'sin dato'} estrellas · ${r.respondida ? 'ya respondida' : 'SIN RESPUESTA'} · Comentario exacto: ${r.texto.trim() ? `"${r.texto.trim()}"` : '(solo dejó estrellas)'}`,
    )
    .join('\n');

  const sistema = `Eres la hormiguita de Visibilidad de DeskANT. Escribe UNA respuesta lista para copiar para CADA reseña real de "${base.nombre}" (mismo índice, 0 a ${ordenadas.length - 1}). El dueño la pega tal cual en Google.

Cómo:
- Español de México, de tú, cálido y humano, como lo diría el dueño. Nada de "Estimado cliente, agradecemos su valiosa opinión".
- Usa el nombre de pila si se ve real y menciona algo concreto de lo que contó (el producto, la ocasión, la atención) para que se note que se leyó.
- 4 o 5 estrellas: agradece, celebra lo que mencionó, invita a volver. 2 a 4 frases.
- 1 a 3 estrellas o con queja: agradece que lo dijera, discúlpate sin excusas ni pelear, y ofrece seguir en privado: "${contacto}". Nunca expongas datos del cliente.
- Nunca prometas reembolsos, descuentos, regalos ni cambios que el dueño no haya dicho (nada de "ya corregimos", "ya hablamos con el equipo").
- Que no se parezcan entre sí: cambia el arranque y el cierre en cada una.

${REGLAS_COMUNES_F}`;
  const entrada = construirResumenDatos(ctx, `=== RESEÑAS REALES A RESPONDER (en este orden) ===\n${listadoResenas}`);

  await ctx.avance('Escribiendo tus respuestas…', 0.45);
  const respaldo = (): DatoRespuestas => ({ respuestas: ordenadas.map((r, indice) => ({ indice, respuesta: respuestaPorCodigo(ctx, base, r, indice) })) });
  const ia = await generarConRespaldo(ctx, {
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaRespuestas,
    esfuerzo: 'low',
    maxTokens: 6000,
    etiqueta: 'construir:respuestas_resenas',
    reservaMs: 20_000,
    maxMs: 100_000,
    respaldo,
  });

  const porIndice = new Map((Array.isArray(ia.dato.respuestas) ? ia.dato.respuestas : []).map((x) => [Number(x.indice), limpiarTexto(x.respuesta)]));
  const usadas = new Set<string>();
  const itemsFinales = ordenadas.map((r, idx) => {
    let respuesta = porIndice.get(idx) ?? '';
    if (respuesta.length < 15 || respuesta.length > 900 || usadas.has(respuesta)) respuesta = respuestaPorCodigo(ctx, base, r, idx);
    usadas.add(respuesta);
    const cuando = fechaHumana(r.fecha);
    return {
      autor: r.autor,
      estrellas: r.estrellas,
      texto: r.texto.trim() || `(Solo dejó ${r.estrellas ?? ''} estrellas, sin comentario)`,
      fecha: `${cuando ? `${cuando} · ` : ''}${r.respondida ? 'ya tenía respuesta' : 'sin respuesta'}`,
      respuesta,
      fuenteUrl: g?.url,
      respondidaAntes: r.respondida,
    };
  });

  await ctx.avance('Guardando tus respuestas…', 0.85);
  const negativas = ordenadas.filter((r) => !r.respondida && esNegativa(r)).length;
  const lineasTxt = [
    `RESPUESTAS A TUS RESEÑAS DE GOOGLE — ${base.nombre.toUpperCase()}`,
    `Leídas: ${itemsFinales.length} · Sin respuesta: ${sinRespuestaCount}`,
    '='.repeat(58),
    '',
    ...itemsFinales.flatMap((item, i) => [`${i + 1}. ${item.autor} (${item.estrellas ?? '?'} estrellas · ${item.fecha})`, `   Comentario: "${item.texto}"`, '   Respuesta lista para copiar:', `   ${item.respuesta}`, '']),
  ].join('\n');

  const [archivo, miniatura] = await Promise.all([
    guardarArchivoTexto(ctx, 'respuestas-resenas.txt', lineasTxt),
    crearMiniaturaMarca(ctx, 'miniatura-resenas.png', 'Reseñas', sinRespuestaCount > 0 ? `${sinRespuestaCount} por responder` : `${itemsFinales.length} respuestas`),
  ]);

  const vista: BloqueVista[] = [];
  if (ia.fallo) vista.push({ tipo: 'aviso', tono: 'info', texto: AVISO_RESPALDO });
  // Punto 22: tus estrellas y reseñas de hoy, en bloques, con fecha y fuente.
  vista.push(...comoTeVeGoogleHoy(ctx, { para: 'resenas', busquedas: false }));
  vista.push({
    tipo: 'aviso',
    tono: sinRespuestaCount > 0 ? 'riesgo' : 'bien',
    texto:
      sinRespuestaCount > 0
        ? `Leí ${itemsFinales.length} ${itemsFinales.length === 1 ? 'reseña' : 'reseñas'} en tu ficha de Google. ${sinRespuestaCount === 1 ? 'Una sigue' : `${sinRespuestaCount} siguen`} sin respuesta: van primero${negativas > 0 ? `, empezando por ${negativas === 1 ? 'la que tiene una queja' : 'las que tienen una queja'}` : ''}.`
        : `Leí ${itemsFinales.length} ${itemsFinales.length === 1 ? 'reseña' : 'reseñas'} en tu ficha de Google y todas ya tenían respuesta. Te dejo otra versión por si quieres mejorar alguna.`,
  });
  vista.push(
    { tipo: 'resenas', titulo: 'Respuestas listas para copiar', resenas: itemsFinales.map(({ respondidaAntes: _omit, ...v }) => v) },
    {
      tipo: 'pasos',
      titulo: 'Cómo publicarlas en Google',
      pasos: [
        { titulo: 'Abre tus reseñas en Google Business', detalle: 'Entra con tu correo de Gmail y abre "Reseñas".', enlace: { texto: 'Abrir Google Business', url: 'https://business.google.com/' } },
        { titulo: 'Toca "Responder" y pega el texto', detalle: 'Si quieres cambiar un detalle antes de publicar, adelante: tú conoces a tus clientes.' },
      ],
    },
  );

  await ctx.avance('Tus respuestas están listas', 1);
  return {
    titulo: 'Respuestas a tus reseñas',
    contenido: { totalLeidas: itemsFinales.length, sinRespuesta: sinRespuestaCount, resenas: itemsFinales, deIA: ia.deIA },
    vista,
    archivos: [archivo],
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    inspeccion: {
      rubrica: `Una respuesta por cada reseña real (sin inventar reseñas), primero las sin respuesta; cálidas, concretas y distintas entre sí, en español de México de tú; en las negativas: agradecer, disculparse sin excusas y ofrecer seguir en privado, sin prometer reembolsos ni cambios. Reseñas leídas: ${unirListaEs(ordenadas.map((r) => r.autor))}.`,
    },
  };
};
