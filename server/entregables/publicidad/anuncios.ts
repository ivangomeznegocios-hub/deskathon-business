/**
 * Constructora P1 (versión reducida): `anuncios`
 * 2–3 anuncios listos con imagen de marca, titular, texto, botón, público y presupuesto
 * sugeridos. NUNCA paga ni lanza nada por su cuenta.
 */
import { z } from 'zod';
import type { ArchivoRef, BloqueVista } from '../../../shared/contrato';
import type { Constructora, ContextoConstruccion } from '../../tipos';
import { REGLAS_COMUNES_F, cargarFotosReales, construirResumenDatos, enlaceWhatsapp, guardarArchivoTexto, urlPrincipalNegocio } from '../redes/comun';
import { componerImagenMarca, crearMiniaturaMarca } from '../redes/imagenes';
import { datosBase, ofertaBreve } from '../redes/negocio';
import { AVISO_RESPALDO, ajustarSinCorte, generarConRespaldo, limpiarTexto, primeraQueQuepa } from '../redes/seguro';

const EsquemaAnuncios = z.object({
  resumen: z.string().describe('1 o 2 frases para el dueño: qué le preparaste y por qué.'),
  anuncios: z
    .array(
      z.object({
        plataforma: z.string().describe('"Instagram y Facebook" o "Búsqueda en Google".'),
        necesitaImagen: z.boolean(),
        etiquetaImagen: z.string().describe('1 a 3 palabras.'),
        tituloImagen: z.string().describe('Frase grande de la imagen, máximo 40 caracteres.'),
        subtituloImagen: z.string().describe('Máximo 80 caracteres.'),
        titular: z.string().describe('Máximo 40 caracteres en Instagram/Facebook; máximo 30 en Google.'),
        texto: z.string().describe('Instagram/Facebook: 2 o 3 frases, máximo 220 caracteres. Google: máximo 90 caracteres.'),
        boton: z.string().describe('2 a 4 palabras.'),
        publico: z.string().describe('Dónde y a quién, en palabras sencillas.'),
        presupuesto: z.string().describe('En pesos, modesto, por día y por cuántos días.'),
      }),
    )
    .describe('2 o 3 anuncios.'),
});

type DatoAnuncios = z.infer<typeof EsquemaAnuncios>;
type Anuncio = DatoAnuncios['anuncios'][number];

const RE_PROMESA = /descuento|% ?off|\d+ ?%|gratis|promoci|oferta|2x1|regalo|garantiz|el mejor|n[uú]mero 1|env[ií]o|meses sin|sin compromiso|en minutos|24 ?h|mismo d[ií]a/i;

function construirSimulado(ctx: ContextoConstruccion): DatoAnuncios {
  const base = datosBase(ctx);
  const tieneWa = Boolean(enlaceWhatsapp(ctx));
  const boton = tieneWa ? 'Enviar WhatsApp' : 'Enviar mensaje';
  const donde = base.ciudad ? `en ${base.ciudad} y alrededores` : 'cerca de tu negocio (elige tu ciudad al crear el anuncio)';
  const publicoPersonas = ctx.negocio.perfil.publico?.trim().replace(/\.+$/, '');
  const yaDiceCiudad = Boolean(publicoPersonas && base.ciudad && publicoPersonas.toLowerCase().includes(base.ciudad.toLowerCase()));
  const publico = base.esEmpresas
    ? `Dueños de negocio y encargados de compras ${donde}, de 25 a 55 años`
    : publicoPersonas
      ? yaDiceCiudad
        ? `${publicoPersonas} (y alrededores)`
        : `${publicoPersonas} ${donde}`
      : `Personas de 22 a 55 años ${donde}`;
  const oferta = ofertaBreve(base, 36);
  const estrella = base.productos[0] ?? null;
  const v = base.vocab;
  const contacto = tieneWa ? 'Escríbenos por WhatsApp' : 'Mándanos mensaje';

  const anuncios: Anuncio[] = [
    {
      plataforma: 'Instagram y Facebook',
      necesitaImagen: true,
      etiquetaImagen: base.ciudad && base.ciudad.length <= 16 ? base.ciudad : base.tieneNombre && base.nombre.length <= 22 ? base.nombre : 'Te atendemos',
      tituloImagen: ajustarSinCorte(estrella ?? oferta, 40),
      subtituloImagen: estrella ? primeraQueQuepa(80, `${base.ofertaTitulo}${base.enCiudad}.`, `${oferta}${base.enCiudad}.`) : `${contacto} y cuéntanos qué necesitas.`,
      titular: primeraQueQuepa(40, estrella ? `${estrella}${base.enCiudad}` : `${oferta}${base.enCiudad}`, estrella ?? oferta),
      texto: ajustarSinCorte(`¿Buscas ${(estrella ?? base.oferta).toLowerCase()}${base.enCiudad}? ${base.tieneNombre ? `En ${base.nombre} te atendemos directo.` : 'Te atendemos directo.'} ${contacto} y cuéntanos qué necesitas.`, 220),
      boton,
      publico,
      presupuesto: '$70 a $100 MXN al día durante 7 días (entre $490 y $700 en total)',
    },
    {
      plataforma: 'Instagram y Facebook',
      necesitaImagen: true,
      etiquetaImagen: 'Así de fácil',
      tituloImagen: ajustarSinCorte(v.comoPedir, 40),
      subtituloImagen: v.pasos.map((p, i) => `${i + 1}. ${p}.`).join(' '),
      titular: primeraQueQuepa(40, base.tieneNombre ? `${v.comoPedir} en ${base.nombre}` : v.comoPedir, v.comoPedir),
      // Primero cómo empezar y luego lo que sigue, en el orden en que pasa (antes empezaba por el paso 2).
      texto: ajustarSinCorte(
        / y /.test(`${v.pasos[1]} ${v.pasos[2]}`)
          ? `${contacto} hoy. ${v.pasos[1]}. ${v.pasos[2]}.`
          : `${contacto} hoy. ${v.pasos[1]} y ${v.pasos[2].charAt(0).toLowerCase()}${v.pasos[2].slice(1)}.`,
        220,
      ),
      boton,
      publico,
      presupuesto: '$70 a $100 MXN al día durante 7 días (entre $490 y $700 en total)',
    },
  ];
  const destino = urlPrincipalNegocio(ctx);
  if (destino && destino.origen !== 'whatsapp') {
    anuncios.push({
      plataforma: 'Búsqueda en Google',
      necesitaImagen: false,
      etiquetaImagen: 'Google',
      tituloImagen: base.nombre,
      subtituloImagen: oferta,
      // H-45: en Google el titular (30) y el texto (90) se copian tal cual: frases que ya caben, nunca "…".
      titular: primeraQueQuepa(30, `${oferta}${base.enCiudad}`, oferta, ofertaBreve(base, 30)),
      texto: primeraQueQuepa(
        90,
        `${base.ofertaTitulo}${base.enCiudad}. ${contacto} y te respondemos.`,
        `${oferta}${base.enCiudad}. ${contacto} y te respondemos.`,
        `${oferta}${base.enCiudad}. ${contacto}.`,
        `${oferta}. ${contacto}.`,
      ),
      boton: 'Visitar página',
      publico: base.tieneNombre
        ? `Quien busque "${oferta.toLowerCase()}${base.enCiudad}" o "${base.nombre}" en Google`
        : `Quien busque "${oferta.toLowerCase()}${base.enCiudad}" en Google`,
      presupuesto: '$80 a $120 MXN al día durante 7 días (entre $560 y $840 en total)',
    });
  }
  return {
    resumen: `Te dejé ${anuncios.length} anuncios sencillos para probar con poco dinero y ver cuál te trae más mensajes de ${v.publico}.`,
    anuncios,
  };
}

export const construirAnuncios: Constructora = async (ctx) => {
  await ctx.avance('Preparando tus anuncios sugeridos…', 0.2);

  const nombre = datosBase(ctx).nombre;
  const destino = urlPrincipalNegocio(ctx);

  const sistema = `Eres la hormiguita de Publicidad de DeskANT.
Tu tarea: crear de 2 a 3 anuncios sencillos y listos para usar (versión práctica para un dueño que nunca ha pagado anuncios), eligiendo 1 o 2 plataformas que de verdad le convengan a este negocio (por ejemplo Instagram y Facebook, y Búsqueda en Google si la gente busca su servicio ahí).

Reglas estrictas:
- Cada anuncio lleva: plataforma, titular claro y atractivo, texto breve en español de México de tú, botón sugerido, público descrito en palabras sencillas (ubicación, edades, intereses reales) y presupuesto modesto sugerido en pesos mexicanos (ej. "$60 a $100 MXN al día durante 7 días").
- NUNCA inventes promociones, descuentos ("20% off", "envío gratis"), precios ni garantías de resultados.
- CERO tecnicismos ("ROAS", "CPC", "pixel", "retargeting", "funnel", "conversiones", "CTR", "segmentación lookalike").
- Si es anuncio de Instagram/Facebook, pon necesitaImagen: true y textos muy cortos para la imagen. Si es solo texto en Búsqueda de Google, pon necesitaImagen: false.

${REGLAS_COMUNES_F}`;

  const entrada = construirResumenDatos(
    ctx,
    `Destino disponible para recibir gente de los anuncios: ${destino ? `${destino.etiqueta} (${destino.url})` : 'Mensajes directos en redes (aún sin página publicada)'}.`,
  );

  const respaldo = construirSimulado(ctx);
  const ia = await generarConRespaldo(ctx, {
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaAnuncios,
    esfuerzo: 'low',
    maxTokens: 5000,
    etiqueta: 'construir:anuncios',
    reservaMs: 30_000,
    maxMs: 90_000,
    respaldo: () => respaldo,
  });
  // Cada anuncio se revisa: largos, sin promesas ni promociones inventadas. Si algo no pasa, va el armado por código.
  const crudos = (Array.isArray(ia.dato.anuncios) ? ia.dato.anuncios : []).slice(0, 3);
  const anunciosOk = crudos
    .map((an, i): Anuncio | null => {
      const r = respaldo.anuncios[Math.min(i, respaldo.anuncios.length - 1)];
      const t = (x: string | undefined, max: number, alt: string) => {
        const v = limpiarTexto(x ?? '');
        return v.length >= 2 ? ajustarSinCorte(v, max) : alt;
      };
      // En Google el titular (30) y el texto (90) se copian tal cual: si no caben, va el armado por código (sin "…").
      const esGoogle = /google/i.test(an.plataforma ?? '');
      const rGoogle = respaldo.anuncios.find((x) => /google/i.test(x.plataforma));
      const g = (x: string | undefined, max: number, alt: string | undefined) => {
        const v = limpiarTexto(x ?? '');
        if (v.length >= 2 && v.length <= max) return v;
        return alt && alt.length <= max ? alt : ajustarSinCorte(v || alt || '', max);
      };
      const out: Anuncio = {
        plataforma: t(an.plataforma, 40, r.plataforma),
        necesitaImagen: Boolean(an.necesitaImagen) && !/google/i.test(an.plataforma ?? ''),
        etiquetaImagen: t(an.etiquetaImagen, 22, r.etiquetaImagen),
        tituloImagen: t(an.tituloImagen, 44, r.tituloImagen),
        subtituloImagen: t(an.subtituloImagen, 170, r.subtituloImagen),
        titular: esGoogle ? g(an.titular, 30, rGoogle?.titular) : t(an.titular, 45, r.titular),
        texto: esGoogle ? g(an.texto, 90, rGoogle?.texto) : t(an.texto, 260, r.texto),
        boton: t(an.boton, 26, r.boton),
        publico: t(an.publico, 200, r.publico),
        presupuesto: t(an.presupuesto, 120, r.presupuesto),
      };
      const todo = [out.tituloImagen, out.subtituloImagen, out.titular, out.texto].join(' ');
      return RE_PROMESA.test(todo) ? null : out;
    })
    .filter((x): x is Anuncio => Boolean(x));
  const dato: DatoAnuncios = {
    resumen: limpiarTexto(ia.dato.resumen).length >= 15 ? ajustarSinCorte(limpiarTexto(ia.dato.resumen), 320) : respaldo.resumen,
    anuncios: anunciosOk.length >= 2 ? anunciosOk : respaldo.anuncios,
  };

  await ctx.avance('Diseñando las imágenes de tus anuncios…', 0.55);

  // Primer anuncio: con foto real si hay (si no, tipográfico con la marca). Los demás: lista o invitación,
  // sin marcos vacíos. Un texto con pasos "1. … 2. …" va en la plantilla de lista.
  const fotosReales = await cargarFotosReales(ctx, 3);
  const imagenesAnuncios: (ArchivoRef | null)[] = [];
  let k = 0;
  for (let i = 0; i < dato.anuncios.length; i++) {
    const an = dato.anuncios[i];
    if (!an.necesitaImagen) {
      imagenesAnuncios.push(null);
      continue;
    }
    const esLista = /(^|\s)1[.)]\s.+\s2[.)]\s/.test(an.subtituloImagen);
    const foto = !esLista ? (fotosReales[k] ?? null) : null;
    const diseno = esLista
      ? { plantilla: 'tip', variante: 1 }
      : foto
        ? { plantilla: k === 0 ? 'foto_franja' : 'promocion', variante: k }
        : { plantilla: k === 0 ? 'tipografia' : 'promocion', variante: k === 0 ? 0 : 1 };
    if (foto) k++;
    else if (!esLista) k++;
    const comp = await componerImagenMarca({
      formato: 'cuadrado',
      plantilla: diseno.plantilla,
      kit: ctx.kit,
      titulo: an.tituloImagen,
      texto: an.subtituloImagen,
      etiqueta: an.etiquetaImagen,
      llamada: an.boton,
      foto: foto?.bytes ?? null,
      fotoMime: foto?.mime,
      variante: diseno.variante,
      salida: foto ? 'jpeg' : 'png',
    });
    const ext = comp.mime === 'image/jpeg' ? 'jpg' : 'png';
    imagenesAnuncios.push(await ctx.archivos.guardar({ nombre: `anuncio-0${i + 1}.${ext}`, mime: comp.mime, bytes: comp.bytes, origen: 'generado' }));
  }
  const usoAmbientacion = false;

  await ctx.avance('Armando tu guía de anuncios…', 0.85);

  const txt = [
    `ANUNCIOS LISTOS PARA PROBAR — ${nombre.toUpperCase()}`,
    '='.repeat(56),
    '',
    'IMPORTANTE: Ningún anuncio se paga ni se publica solo. Tú decides si lo lanzas, cuándo y cuánto invertir.',
    '',
    dato.resumen,
    '',
    ...dato.anuncios.flatMap((an, i) => {
      const img = imagenesAnuncios[i];
      return [
        `--- ANUNCIO ${i + 1} (${an.plataforma}) ---`,
        ...(img ? [`Imagen: ${img.nombre}`] : ['Formato: Anuncio de solo texto']),
        `Titular: ${an.titular}`,
        `Texto: ${an.texto}`,
        `Botón sugerido: ${an.boton}`,
        `Público sugerido: ${an.publico}`,
        `Presupuesto sugerido: ${an.presupuesto}`,
        '',
      ];
    }),
  ].join('\n');

  const [archivoTxt, miniatura] = await Promise.all([
    guardarArchivoTexto(ctx, 'anuncios-listos.txt', txt),
    crearMiniaturaMarca(ctx, 'miniatura-anuncios.png', 'Publicidad', `${dato.anuncios.length} anuncios listos`),
  ]);

  const archivos: ArchivoRef[] = [
    ...imagenesAnuncios.filter((x): x is ArchivoRef => Boolean(x)),
    archivoTxt,
  ];

  const vista: BloqueVista[] = [];
  if (ia.fallo) vista.push({ tipo: 'aviso', tono: 'info', texto: AVISO_RESPALDO });
  vista.push({
    tipo: 'aviso',
    tono: 'info',
    texto:
      'Ningún anuncio se paga ni se publica solo. Aquí tienes el texto, la imagen, el público y un presupuesto sugerido para que tú decidas si los lanzas y con cuánto.',
  });
  if (fotosReales.length === 0) {
    vista.push({
      tipo: 'aviso',
      tono: 'info',
      texto: 'Diseñé las imágenes con tus colores porque todavía no tengo fotos tuyas. Con una foto real de tu trabajo, un anuncio suele funcionar mejor: mándamela en el chat y lo rehago.',
    });
  }

  for (let i = 0; i < dato.anuncios.length; i++) {
    const an = dato.anuncios[i];
    const img = imagenesAnuncios[i];
    vista.push({
      tipo: 'anuncio',
      plataforma: an.plataforma,
      imagenUrl: img?.url,
      titular: an.titular,
      texto: an.texto,
      boton: an.boton,
      publico: an.publico,
      presupuesto: an.presupuesto,
    });
  }

  vista.push({
    tipo: 'pasos',
    titulo: 'Cómo probar tu primer anuncio sin gastar de más',
    pasos: [
      {
        titulo: 'Empieza con un solo anuncio durante 7 días',
        detalle: 'Pon un tope diario bajo (el que te haga sentir cómodo) y revisa cuántos mensajes reales recibes.',
      },
      {
        titulo: 'Asegúrate de responder rápido los mensajes',
        detalle: 'Un anuncio funciona mucho mejor cuando contestas en menos de 15 minutos a quien te escribe.',
      },
      {
        titulo: 'Lánzalo directo desde tu cuenta de Meta o Google',
        detalle: 'Copia el titular, texto, público e imagen que te dejamos aquí arriba.',
        enlace: { texto: 'Ir a anuncios de Meta', url: 'https://business.facebook.com/' },
      },
    ],
  });

  await ctx.avance('Tus anuncios sugeridos están listos', 1);

  return {
    titulo: 'Tus anuncios listos',
    contenido: { ...dato, usoAmbientacion, deIA: ia.deIA },
    vista,
    archivos,
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    inspeccion: {
      rubrica:
        'Incluye 2–3 anuncios concretos con titular, texto, público sencillo y presupuesto sugerido en MXN, aviso claro de que nada se paga ni lanza solo, cero descuentos/precios inventados y cero tecnicismos.',
    },
  };
};
