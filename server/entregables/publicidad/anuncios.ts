/**
 * Constructora P1 (versión reducida): `anuncios`
 * 2–3 anuncios listos con imagen de marca, titular, texto, botón, público y presupuesto
 * sugeridos. NUNCA paga ni lanza nada por su cuenta.
 * Punto 24 de la vuelta del dueño: Publicidad en tres habitaciones. La misma constructora sirve para las tres:
 * `anuncios` (los dos tipos), `anuncios_meta` (Instagram y Facebook) y `anuncios_google` (búsquedas de Google),
 * con el aviso "Muy pronto: conecta tu cuenta de anuncios y los dejamos montados". Nada se descarga como nota.
 */
import { z } from 'zod';
import type { ArchivoRef, BloqueVista } from '../../../shared/contrato';
import type { Constructora, ContextoConstruccion, TareaNueva } from '../../tipos';
import { REGLAS_COMUNES_F, cargarFotosReales, construirResumenDatos, enlaceWhatsapp, urlPrincipalNegocio } from '../redes/comun';
import { avisoDeCambios, direccionParaGuardar, direccionVisual, disenoPara } from '../redes/direccion';
import { bloqueEstilo, estiloDeImagenes, ilustracionDelGiro, type EstiloImagen } from '../redes/estilo';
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

/** Para qué habitación son los anuncios. */
export type DestinoAnuncios = 'todos' | 'meta' | 'google';

export const AVISO_CONECTAR_ANUNCIOS = 'Muy pronto: conecta tu cuenta de anuncios y los dejamos montados. Mientras, si quieres ayuda para lanzarlos, pídemela aquí.';

const esDeGoogle = (a: { plataforma?: string }) => /google/i.test(a.plataforma ?? '');

const RE_PROMESA = /descuento|% ?off|\d+ ?%|gratis|promoci|oferta|2x1|regalo|garantiz|el mejor|n[uú]mero 1|env[ií]o|meses sin|sin compromiso|en minutos|24 ?h|mismo d[ií]a/i;

function construirSimulado(ctx: ContextoConstruccion, para: DestinoAnuncios = 'todos'): DatoAnuncios {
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
  // En la habitación de Google siempre van sus anuncios (si aún no tiene página, la ficha se lo dice).
  if ((destino && destino.origen !== 'whatsapp') || para === 'google') {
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
  // En la habitación de Google, un segundo anuncio: el de su producto estrella (o, si no hay, el de su nombre).
  const estrellaG = estrella && estrella.toLowerCase() !== oferta.toLowerCase() ? estrella : null;
  if (para === 'google' && (estrellaG || base.tieneNombre)) {
    anuncios.push({
      plataforma: 'Búsqueda en Google',
      necesitaImagen: false,
      etiquetaImagen: 'Google',
      tituloImagen: base.nombre,
      subtituloImagen: estrellaG ?? oferta,
      titular: estrellaG
        ? primeraQueQuepa(30, `${estrellaG}${base.enCiudad}`, estrellaG, ofertaBreve(base, 30))
        : primeraQueQuepa(30, `${base.nombre}${base.enCiudad}`, base.nombre, ofertaBreve(base, 30)),
      texto: primeraQueQuepa(
        90,
        `${estrellaG ?? base.ofertaTitulo}${base.enCiudad}. ${contacto}.`,
        `${estrellaG ?? oferta}. ${contacto}.`,
        `${oferta}. ${contacto}.`,
      ),
      boton: 'Visitar página',
      publico: estrellaG ? `Quien busque "${estrellaG.toLowerCase()}${base.enCiudad}" en Google` : `Quien ya te conoce y busca "${base.nombre}" en Google`,
      presupuesto: '$40 a $60 MXN al día durante 7 días (entre $280 y $420 en total)',
    });
  }
  const elegidos = para === 'meta' ? anuncios.filter((a) => !esDeGoogle(a)) : para === 'google' ? anuncios.filter(esDeGoogle) : anuncios;
  return {
    resumen: `Te dejé ${elegidos.length} anuncios sencillos para probar con poco dinero y ver cuál te trae más mensajes de ${v.publico}.`,
    anuncios: elegidos,
  };
}

const PARA_QUIEN: Record<DestinoAnuncios, string> = {
  todos: '',
  meta: '\nEsta vez SOLO anuncios para Instagram y Facebook (plataforma "Instagram y Facebook", necesitaImagen: true): 2 anuncios distintos.',
  google: '\nEsta vez SOLO anuncios de Búsqueda en Google (plataforma "Búsqueda en Google", necesitaImagen: false): 2 anuncios distintos, titular de máximo 30 caracteres y texto de máximo 90.',
};

/** Los anuncios de una habitación: los dos tipos, solo Instagram y Facebook, o solo Google. */
export function construirAnunciosPara(para: DestinoAnuncios): Constructora {
  return async (ctx) => {
  await ctx.avance('Preparando tus anuncios sugeridos…', 0.2);

  const nombre = datosBase(ctx).nombre;
  const destino = urlPrincipalNegocio(ctx);

  const sistema = `Eres la hormiguita de Publicidad de DeskANT.
Tu tarea: crear de 2 a 3 anuncios sencillos y listos para usar (versión práctica para un dueño que nunca ha pagado anuncios), eligiendo 1 o 2 plataformas que de verdad le convengan a este negocio (por ejemplo Instagram y Facebook, y Búsqueda en Google si la gente busca su servicio ahí).

Reglas estrictas:
- Cada anuncio lleva: plataforma, titular claro y atractivo, texto breve en español de México de tú, botón sugerido, público descrito en palabras sencillas (ubicación, edades, intereses reales) y presupuesto modesto sugerido en pesos mexicanos (ej. "$60 a $100 MXN al día durante 7 días").
- NUNCA inventes promociones, descuentos ("20% off", "envío gratis"), precios ni garantías de resultados.
- CERO tecnicismos ("ROAS", "CPC", "pixel", "retargeting", "funnel", "conversiones", "CTR", "segmentación lookalike").
- Si es anuncio de Instagram/Facebook, pon necesitaImagen: true y textos muy cortos para la imagen. Si es solo texto en Búsqueda de Google, pon necesitaImagen: false.${PARA_QUIEN[para]}

${REGLAS_COMUNES_F}`;

  const entrada = construirResumenDatos(
    ctx,
    `Destino disponible para recibir gente de los anuncios: ${destino ? `${destino.etiqueta} (${destino.url})` : 'Mensajes directos en redes (aún sin página publicada)'}.`,
  );

  const respaldo = construirSimulado(ctx, para);
  const ia = await generarConRespaldo(ctx, {
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaAnuncios,
    esfuerzo: 'low',
    maxTokens: 5000,
    etiqueta: para === 'todos' ? 'construir:anuncios' : `construir:anuncios_${para}`,
    reservaMs: 30_000,
    maxMs: 90_000,
    respaldo: () => respaldo,
  });
  // Cada anuncio se revisa: largos, sin promesas ni promociones inventadas. Si algo no pasa, va el armado por código.
  const crudos = (Array.isArray(ia.dato.anuncios) ? ia.dato.anuncios : [])
    .filter((an) => (para === 'meta' ? !esDeGoogle(an) : para === 'google' ? esDeGoogle(an) : true))
    .slice(0, 3);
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
    anuncios: anunciosOk.length >= Math.min(2, respaldo.anuncios.length) && anunciosOk.length > 0 ? anunciosOk : respaldo.anuncios,
  };

  await ctx.avance(para === 'google' ? 'Afinando tus anuncios de Google…' : 'Diseñando las imágenes de tus anuncios…', 0.55);

  // Estilo de las imágenes (§5): con sus fotos reales, con ilustraciones de su giro o solo con sus colores; lo elige
  // el dueño con el bloque de opciones. Primer anuncio con foto o ilustración (según el estilo); los demás: lista o
  // invitación, sin marcos vacíos. Un texto con pasos "1. … 2. …" va en la plantilla de lista.
  const fotosReales = await cargarFotosReales(ctx, 3);
  const { estilo } = estiloDeImagenes(ctx, fotosReales.length > 0);
  const fotoPara = async (e: EstiloImagen, k: number) => (e === 'fotos' ? (fotosReales[k] ?? null) : e === 'ilustraciones' ? await ilustracionDelGiro(ctx, k) : null);
  // Dirección visual (F6): colores y letras de su marca con lo que pidió al rehacer, y la variante de cada anuncio
  // según el negocio y la versión (antes era la misma maqueta para todos).
  const direccion = direccionVisual(ctx, `anuncios-${para}`);
  const componerAnuncio = (an: Anuncio, k: number, foto: { bytes: Uint8Array; mime: string } | null, esLista: boolean) => {
    const opciones = esLista ? ['tip'] : foto ? (k === 0 ? ['foto_franja'] : ['promocion', 'foto_franja']) : k === 0 ? ['tipografia'] : ['promocion', 'tipografia'];
    const diseno = disenoPara(opciones, direccion, k);
    return componerImagenMarca({
      formato: 'cuadrado',
      plantilla: diseno.plantilla,
      kit: direccion.kit,
      titulo: an.tituloImagen,
      texto: an.subtituloImagen,
      etiqueta: an.etiquetaImagen,
      llamada: an.boton,
      foto: foto?.bytes ?? null,
      fotoMime: foto?.mime,
      variante: diseno.variante,
      salida: foto ? 'jpeg' : 'png',
    });
  };
  const imagenesAnuncios: (ArchivoRef | null)[] = [];
  let k = 0;
  let primero: { an: Anuncio; url: string } | null = null;
  for (let i = 0; i < dato.anuncios.length; i++) {
    const an = dato.anuncios[i];
    if (!an.necesitaImagen) {
      imagenesAnuncios.push(null);
      continue;
    }
    const esLista = /(^|\s)1[.)]\s.+\s2[.)]\s/.test(an.subtituloImagen);
    const foto = !esLista ? await fotoPara(estilo, k) : null;
    const comp = await componerAnuncio(an, k, foto, esLista);
    if (!esLista) k++;
    const ext = comp.mime === 'image/jpeg' ? 'jpg' : 'png';
    const archivo = await ctx.archivos.guardar({ nombre: `anuncio-0${i + 1}.${ext}`, mime: comp.mime, bytes: comp.bytes, origen: 'generado' });
    imagenesAnuncios.push(archivo);
    if (!primero && !esLista) primero = { an, url: archivo.url };
  }
  // Vista previa de los otros estilos con el primer anuncio (si hay anuncios con imagen).
  const previas: Partial<Record<EstiloImagen, string>> = primero ? { [estilo]: primero.url } : {};
  if (primero) {
    const muestra = primero.an;
    await Promise.all(
      (['fotos', 'ilustraciones', 'colores'] as EstiloImagen[])
        .filter((e) => e !== estilo && !(e === 'fotos' && fotosReales.length === 0))
        .map(async (e) => {
          try {
            const foto = await fotoPara(e, 0);
            if (e === 'ilustraciones' && !foto) return;
            const img = await componerAnuncio(muestra, 0, foto, false);
            previas[e] = (await ctx.archivos.guardar({ nombre: `estilo-${e}.${img.mime === 'image/jpeg' ? 'jpg' : 'png'}`, mime: img.mime, bytes: img.bytes, origen: 'generado' })).url;
          } catch (err) {
            ctx.bitacora(`anuncios: no salió la muestra del estilo ${e}`, err instanceof Error ? err.message : String(err));
          }
        }),
    );
  }
  const usoAmbientacion = false;

  await ctx.avance('Armando tu guía de anuncios…', 0.85);

  const miniatura = await crearMiniaturaMarca(ctx, 'miniatura-anuncios.png', 'Publicidad', `${dato.anuncios.length} anuncios listos`);
  const archivos: ArchivoRef[] = imagenesAnuncios.filter((x): x is ArchivoRef => Boolean(x));
  const hayGoogle = dato.anuncios.some(esDeGoogle);
  const hayMeta = dato.anuncios.some((a) => !esDeGoogle(a));
  const pagina = urlPrincipalNegocio(ctx);
  const sinPagina = !pagina || pagina.origen === 'whatsapp';

  // Lo visual primero (vuelta del dueño): sus anuncios arriba; lo de "nada se paga sin ti" justo abajo.
  const vista: BloqueVista[] = [];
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
  if (ia.fallo) vista.push({ tipo: 'aviso', tono: 'info', texto: AVISO_RESPALDO });
  const cambiosImagen = avisoDeCambios(direccion);
  if (cambiosImagen) vista.push({ tipo: 'aviso', tono: 'info', texto: cambiosImagen });
  vista.push({
    tipo: 'aviso',
    tono: 'info',
    texto: 'Nada se paga ni se publica sin ti: tú decides si lo lanzas y con cuánto.',
  });
  if (hayGoogle && sinPagina) {
    vista.push({ tipo: 'aviso', tono: 'riesgo', texto: 'Un anuncio de Google necesita una página a dónde llevar a la gente: publica primero la tuya y luego lo lanzas.' });
  }
  if (fotosReales.length === 0 && hayMeta && estilo === 'fotos') {
    vista.push({
      tipo: 'aviso',
      tono: 'info',
      texto: 'Aún no tengo fotos tuyas: por ahora van con tus colores. Con una foto real de tu trabajo funciona mejor: mándamela y lo rehago.',
    });
  }
  if (primero) vista.push(bloqueEstilo(estilo, { hayFotos: fotosReales.length > 0, previas, que: 'las imágenes de tus anuncios' }));

  // Nadie lanza nada sin el dueño: el último paso es suyo, cuando él decida.
  const lanzar: { titulo: string; detalle?: string; enlace?: { texto: string; url: string } }[] = [];
  if (hayMeta) {
    lanzar.push({
      titulo: 'Cuando tú decidas, lánzalo desde tu página de Facebook (también sale en Instagram)',
      detalle: 'Copia el titular, el texto, el público y la imagen de arriba.',
      enlace: { texto: 'Abrir mis anuncios de Facebook', url: 'https://business.facebook.com/' },
    });
  }
  if (hayGoogle) {
    lanzar.push({
      titulo: 'Cuando tú decidas, créalo en Google Ads',
      detalle: 'Copia el titular y el texto tal cual: ya caben.',
      enlace: { texto: 'Abrir Google Ads', url: 'https://ads.google.com/' },
    });
  }
  vista.push({
    tipo: 'pasos',
    titulo: 'Cómo probarlo sin gastar de más',
    pasos: [
      { titulo: 'Empieza con un solo anuncio durante 7 días', detalle: 'Empieza con el tope que te sugerimos, o menos si te acomoda más, y cuenta los mensajes reales que llegan.' },
      { titulo: 'Contesta rápido a quien te escriba', detalle: 'Un anuncio rinde mucho más cuando respondes en menos de 15 minutos.' },
      ...lanzar,
    ],
  });
  vista.push({ tipo: 'aviso', tono: 'info', texto: AVISO_CONECTAR_ANUNCIOS });

  // Acuerdo D: probar el anuncio es una tarea del dueño (Ya lo hice · No lo quiero · Después).
  const tareas: TareaNueva[] = [];
  if (hayMeta) tareas.push({ clave: 'probar_anuncio_meta', titulo: 'Prueba tu anuncio en Instagram y Facebook', detalle: 'Uno solo, 7 días, con el tope que te sugerimos o menos.', red: 'instagram', pide: null });
  if (hayGoogle && !sinPagina) tareas.push({ clave: 'probar_anuncio_google', titulo: 'Prueba tu anuncio en Google', detalle: 'Uno solo, 7 días, con el tope que te sugerimos o menos.', red: null, pide: null });

  await ctx.avance('Tus anuncios sugeridos están listos', 1);

  return {
    titulo: 'Tus anuncios listos',
    contenido: { ...dato, usoAmbientacion, estilo, deIA: ia.deIA, direccion: direccionParaGuardar(direccion) },
    vista,
    archivos,
    miniatura,
    tareas,
    salidas: { descargar: archivos.length > 0, conectar: 'pronto' },
    inspeccion: {
      rubrica: `Incluye ${para === 'meta' ? '2 anuncios de Instagram y Facebook' : para === 'google' ? '2 anuncios de búsqueda en Google (titular de 30 y texto de 90, sin cortes)' : '2–3 anuncios concretos'} con titular, texto, público sencillo y presupuesto sugerido en MXN, aviso claro de que nada se paga ni lanza solo (el dueño lo lanza cuando decida), cero descuentos/precios inventados y cero tecnicismos.`,
    },
  };
  };
}

export const construirAnuncios: Constructora = construirAnunciosPara('todos');
export const construirAnunciosMeta: Constructora = construirAnunciosPara('meta');
export const construirAnunciosGoogle: Constructora = construirAnunciosPara('google');
