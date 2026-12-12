/**
 * Constructora `seo_pagina` (habitación `visibilidad.seo`, "Que tu página salga en Google"). Punto 22 del dueño.
 * Primero lo visual: una imagen con cómo te ve Google hoy (lo que de verdad dice tu página, o como salió en la búsqueda
 * de hoy) y cómo te verías con tus textos nuevos. Después, listos para pegar: título (máx. 60 letras), descripción
 * (máx. 155), la frase grande de tu portada y preguntas frecuentes. Cómo cambiarlo según con qué está hecha tu página,
 * y el "Muy pronto vas a poder conectar tu página para que lo hagamos por ti" (`conectar: 'pronto'`).
 * Nada inventado: solo lo que vende, su ciudad (si atiende en una zona), su nombre y cómo pedirle.
 */
import { z } from 'zod';
import type { ArchivoRef, BloqueVista } from '../../../shared/contrato';
import { busquedasGuardadas, type BusquedaGuardada } from '../../hormigas/respuestas';
import type { LecturaPaginaAmplia } from '../../herramientas/pagina';
import { analizarSeo, ciudadParaSeo, diceElGiro, diceLaCiudad, esLigaDeEnlaces, giroParaSeo, MAX_DESCRIPCION, MAX_TITULO, palabrasDelGiro, type DiagnosticoSeo } from '../../herramientas/seo';
import type { Constructora, ContextoConstruccion, TareaNueva } from '../../tipos';
import { REGLAS_COMUNES_F, construirResumenDatos, paletaSegura, pedidoDelDueno } from '../redes/comun';
import { crearMiniaturaMarca, dibujarPng, nodo, type NodoSatori } from '../redes/imagenes';
import { datosBase, invitacionCorta, ofertaBreve, type DatosBase } from '../redes/negocio';
import { AVISO_RESPALDO, ajustarSinCorte, generarConRespaldo, limpiarTexto, primeraQueQuepa } from '../redes/seguro';
import { preguntasFrecuentesDe } from './asistentes';

export const AVISO_CONECTAR_PAGINA = 'Muy pronto vas a poder conectar tu página para que lo hagamos por ti.';

const EsquemaSeo = z.object({
  titulo: z.string().describe(`Título para Google: máximo ${MAX_TITULO} caracteres. Qué vende y, si se da, su ciudad; el nombre del negocio al final si cabe.`),
  descripcion: z.string().describe(`Descripción para Google: de 110 a ${MAX_DESCRIPCION} caracteres. Qué vende, dónde (si se da) y cómo pedir.`),
  frasePortada: z.string().describe('La frase grande de la portada de su página: máximo 70 caracteres, qué vende y dónde.'),
});
type TextosSeo = z.infer<typeof EsquemaSeo>;

/** Lo que su página le da hoy a Google (si tiene página propia confirmada y abrió). */
function suPagina(ctx: ContextoConstruccion): LecturaPaginaAmplia | null {
  const s = ctx.lecturas.sitio as LecturaPaginaAmplia | undefined;
  // Una liga de enlaces o una página en construcción todavía no es una página que Google muestre por lo que vende.
  if (!s?.abre || esLigaDeEnlaces(s.plataforma) || s.senales?.enConstruccion) return null;
  // Solo su página confirmada: si el dueño ya no la tiene como suya, no se usa lo leído.
  const suya = ctx.activos.some((a) => a.tipo === 'sitio' && sinWww(a.url) === sinWww(s.url));
  return suya ? s : null;
}

function sinWww(u: string): string {
  return u.replace(/^https?:\/\/(www\.)?/i, '').replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();
}

function dominio(u: string): string {
  return sinWww(u).split('/')[0];
}

/** Los textos armados con código: solo lo confirmado (lo que vende, su ciudad, su nombre y cómo pedir). */
function textosDeRespaldo(base: DatosBase, ciudad: string | null): TextosSeo {
  const enCiudad = ciudad ? ` en ${ciudad}` : '';
  const nombre = base.tieneNombre ? base.nombre : null;
  const oferta = base.ofertaTitulo;
  const corta = (max: number) => ofertaBreve(base, max);
  const titulo = primeraQueQuepa(
    MAX_TITULO,
    ...(nombre
      ? [`${oferta}${enCiudad} | ${nombre}`, `${corta(40)}${enCiudad} | ${nombre}`, `${corta(30)} | ${nombre}`, `${corta(60 - enCiudad.length)}${enCiudad}`]
      : [`${oferta}${enCiudad}`, `${corta(60 - enCiudad.length)}${enCiudad}`]),
  );
  const productos = base.productos
    .filter((p) => p.toLowerCase() !== base.oferta.toLowerCase())
    .slice(0, 3)
    .map((p, i) => (i === 0 ? p : p.charAt(0).toLowerCase() + p.slice(1)));
  const listaProductos = productos.length > 1 ? `${productos.slice(0, -1).join(', ')} y ${productos[productos.length - 1]}` : (productos[0] ?? '');
  const descripcion = primeraQueQuepa(
    MAX_DESCRIPCION,
    `${oferta}${enCiudad}. ${listaProductos ? `${listaProductos}. ` : ''}${invitacionCorta(base)}.`,
    `${oferta}${enCiudad}. ${invitacionCorta(base)}.`,
    `${corta(90)}${enCiudad}. ${invitacionCorta(base)}.`,
  );
  const frasePortada = primeraQueQuepa(70, `${oferta}${enCiudad}`, `${corta(60 - enCiudad.length)}${enCiudad}`);
  return { titulo, descripcion, frasePortada };
}

const PROMESA = /\bel mejor\b|\blos mejores\b|n[uú]mero 1|garantiz|gratis|descuento|promoci[oó]n|barat|sin compromiso|l[ií]der/i;

/** Un texto de la IA sirve si cabe, dice lo que vende (y su ciudad si se pide) y no trae datos ni promesas inventadas. */
function sirve(t: string, o: { min: number; max: number; palabras: string[]; ciudad?: string | null }): boolean {
  if (t.length < o.min || t.length > o.max) return false;
  if (/\d|\$|%|https?:|www\./i.test(t) || PROMESA.test(t)) return false;
  if (o.palabras.length && !diceElGiro(t, o.palabras)) return false;
  if (o.ciudad && !diceLaCiudad(t, o.ciudad)) return false;
  return true;
}

/** Como lo corta Google: hasta donde cabe y "…" (solo para dibujar cómo se ve hoy). */
function comoLoCortaGoogle(t: string, max: number): string {
  const s = t.replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const corte = s.slice(0, max - 2);
  const espacio = corte.lastIndexOf(' ');
  return `${(espacio > max * 0.6 ? corte.slice(0, espacio) : corte).replace(/[\s,;:.|·–-]+$/, '')} …`;
}

const AZUL = '#1A0DAB';
const GRIS = '#4D5156';
const NEGRO = '#202124';

interface Tarjeta {
  etiqueta: string;
  nueva: boolean;
  sitio: string;
  direccion: string;
  titulo: string;
  descripcion: string | null;
  /** Lo que se ve donde iría la descripción si no hay. */
  sinDescripcion?: string;
}

function dibujarTarjeta(t: Tarjeta, colorInicial: string): NodoSatori {
  const inicial = (Array.from(t.sitio.trim())[0] ?? 'G').toUpperCase();
  return nodo(
    'div',
    { display: 'flex', flexDirection: 'column', gap: '14px' },
    nodo(
      'div',
      { display: 'flex' },
      nodo(
        'div',
        {
          display: 'flex',
          padding: '12px 26px',
          borderRadius: '999px',
          backgroundColor: t.nueva ? '#E6F4EA' : '#E8EAED',
          color: t.nueva ? '#137333' : '#3C4043',
          fontSize: '32px',
          fontWeight: 700,
        },
        t.etiqueta,
      ),
    ),
    nodo(
      'div',
      {
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
        backgroundColor: '#FFFFFF',
        borderRadius: '28px',
        padding: '34px 36px',
        border: t.nueva ? '4px solid #34A853' : '2px solid #DADCE0',
      },
      nodo(
        'div',
        { display: 'flex', alignItems: 'center', gap: '18px' },
        nodo(
          'div',
          { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '64px', height: '64px', borderRadius: '999px', backgroundColor: colorInicial, color: '#FFFFFF', fontSize: '32px', fontWeight: 700 },
          inicial,
        ),
        nodo('div', { display: 'flex', flexDirection: 'column' }, nodo('div', { display: 'flex', fontSize: '30px', color: NEGRO }, t.sitio), nodo('div', { display: 'flex', fontSize: '26px', color: GRIS }, t.direccion)),
      ),
      nodo('div', { display: 'flex', fontSize: '44px', color: AZUL, lineHeight: 1.22 }, t.titulo),
      t.descripcion
        ? nodo('div', { display: 'flex', fontSize: '32px', color: GRIS, lineHeight: 1.4 }, t.descripcion)
        : nodo('div', { display: 'flex', fontSize: '32px', color: '#B3261E', lineHeight: 1.4 }, t.sinDescripcion ?? 'Sin descripción'),
    ),
  );
}

/** Alto aproximado de una tarjeta (para que la imagen no sobre ni falte): renglones de título y de descripción. */
function altoTarjeta(t: Tarjeta): number {
  const renglonesTitulo = Math.max(1, Math.ceil(t.titulo.length / 40));
  const renglonesTexto = Math.max(1, Math.ceil((t.descripcion ?? t.sinDescripcion ?? '').length / 54));
  return 62 + 16 + 68 + 64 + 14 + renglonesTitulo * 54 + 14 + renglonesTexto * 45 + 8;
}

/** "Así te ve Google hoy" y "Con tus textos nuevos", una debajo de la otra. null si no se pudo dibujar. */
async function dibujarComparacion(ctx: ContextoConstruccion, tarjetas: Tarjeta[]): Promise<ArchivoRef | null> {
  try {
    const ancho = 1080;
    const alto = 96 + tarjetas.reduce((s, t) => s + altoTarjeta(t), 0) + 36 * (tarjetas.length - 1) + 24;
    const color = paletaSegura(ctx.kit).primario;
    const arbol = nodo(
      'div',
      { width: `${ancho}px`, height: `${alto}px`, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: '36px', padding: '48px', backgroundColor: '#F1F3F4', fontFamily: 'Inter' },
      ...tarjetas.map((t) => dibujarTarjeta(t, color)),
    );
    const bytes = await dibujarPng(arbol, ancho, alto, ['Inter']);
    return await ctx.archivos.guardar({ nombre: 'asi-te-ve-google.png', mime: 'image/png', bytes, origen: 'generado' });
  } catch (e) {
    ctx.bitacora('seo_pagina: no se pudo dibujar la comparación', e instanceof Error ? e.message : String(e));
    return null;
  }
}

/** Pasos cortos según con qué está hecha su página (sin prometer lugares en Google). */
function pasosPara(plataforma: string | null): { titulo: string; detalle?: string }[] {
  const donde: Record<string, string> = {
    WordPress: 'En WordPress abre tu página de inicio. Si usas Yoast o Rank Math, abajo están «Título» y «Meta descripción».',
    Wix: 'En el editor de Wix, junto a tu página de inicio toca «⋯» → «Configuración» y busca el título y la descripción para Google.',
    Shopify: 'En Shopify: Tienda online → Preferencias → «Título de la página principal» y «Metadescripción».',
  };
  return [
    { titulo: 'Copia tu título y tu descripción nuevos', detalle: 'Están arriba, listos para pegar.' },
    { titulo: plataforma && donde[plataforma] ? `Pégalos en ${plataforma}` : 'Pégalos en las opciones de tu página de inicio', detalle: (plataforma && donde[plataforma]) || 'En el editor de tu página busca «Título» y «Descripción» de tu página de inicio.' },
    { titulo: 'Pon la frase grande arriba de tu portada', detalle: 'Que sea lo primero que se lee al abrir tu página.' },
    { titulo: 'Guarda y publica', detalle: 'Google lo nota en unos días.' },
  ];
}

export const construirSeoPagina: Constructora = async (ctx) => {
  await ctx.avance('Viendo cómo te lee Google…', 0.15);
  const base = datosBase(ctx);
  const ciudad = ciudadParaSeo(ctx.negocio);
  const palabras = palabrasDelGiro(...giroParaSeo(ctx.negocio), base.oferta);
  const pagina = suPagina(ctx);
  const diag: DiagnosticoSeo | null = pagina ? analizarSeo(pagina, { giro: giroParaSeo(ctx.negocio).concat(base.oferta), ciudad }) : null;
  const landing = ctx.otros.find((o) => o.tipo === 'landing' && o.estado !== 'descartado');
  const seoLanding = (landing?.contenido as { seo?: { titulo?: unknown; descripcion?: unknown } } | undefined)?.seo;
  const busqueda: BusquedaGuardada | undefined = busquedasGuardadas(ctx.lecturas as Record<string, unknown>).find((b) => b.lugar != null && b.titulo);

  const respaldo = textosDeRespaldo(base, ciudad);
  const sistema = `Eres la hormiguita de Visibilidad de DeskANT. Escribe el título y la descripción con los que su página sale en Google, y la frase grande de su portada, para que quien busca lo que vende lo encuentre y le den ganas de entrar.
Reglas:
- Título: máximo ${MAX_TITULO} caracteres; empieza con lo que vende${ciudad ? ` y di "${ciudad}"` : ''}; el nombre del negocio al final si cabe.
- Descripción: de 110 a ${MAX_DESCRIPCION} caracteres; qué vende${ciudad ? ', dónde' : ''} y cómo pedir.
- Frase de portada: máximo 70 caracteres.
- Sin números, precios, teléfonos, enlaces, promociones ni promesas ("el mejor", "garantizado", "gratis").
${REGLAS_COMUNES_F}`;
  const entrada = construirResumenDatos(
    ctx,
    [
      diag ? `Hoy su página dice. Título: "${diag.titulo ?? '(sin título)'}". Descripción: "${diag.descripcion ?? '(sin descripción)'}". Frase grande: "${diag.encabezado ?? '(no tiene)'}".` : 'Todavía no tiene página propia (estos textos son para cuando la tenga).',
      pedidoDelDueno(ctx.instruccion) ? `El dueño pidió: "${pedidoDelDueno(ctx.instruccion)}".` : '',
      'Escribe el título, la descripción y la frase de portada.',
    ]
      .filter(Boolean)
      .join('\n'),
  );
  const ia = await generarConRespaldo(ctx, {
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaSeo,
    esfuerzo: 'low',
    maxTokens: 1200,
    etiqueta: 'construir:seo_pagina',
    reservaMs: 25_000,
    maxMs: 60_000,
    respaldo: () => respaldo,
  });
  const t = { titulo: limpiarTexto(ia.dato.titulo), descripcion: limpiarTexto(ia.dato.descripcion), frasePortada: limpiarTexto(ia.dato.frasePortada) };
  const textos: TextosSeo = {
    titulo: sirve(t.titulo, { min: 15, max: MAX_TITULO, palabras, ciudad }) ? t.titulo : respaldo.titulo,
    descripcion: sirve(t.descripcion, { min: 70, max: 160, palabras }) ? ajustarSinCorte(t.descripcion, MAX_DESCRIPCION) : respaldo.descripcion,
    frasePortada: sirve(t.frasePortada, { min: 10, max: 80, palabras }) ? t.frasePortada : respaldo.frasePortada,
  };

  await ctx.avance('Dibujando cómo te verías…', 0.5);

  const sitio = pagina?.nombreSitio?.trim() || (base.tieneNombre ? base.nombre : 'Tu página');
  const direccion = pagina ? dominio(pagina.urlFinal ?? pagina.url) : landing?.publicadoUrl ? dominio(ctx.urlPublica(landing.publicadoUrl)) : 'tu página';
  const tarjetas: Tarjeta[] = [];
  if (pagina && diag) {
    tarjetas.push(
      busqueda
        ? {
            etiqueta: `Hoy, al buscar "${comoLoCortaGoogle(busqueda.consulta, 34)}" (lugar ${busqueda.lugar})`,
            nueva: false,
            sitio,
            direccion,
            titulo: comoLoCortaGoogle(busqueda.titulo ?? '', 70),
            descripcion: busqueda.descripcion ? comoLoCortaGoogle(busqueda.descripcion, 160) : null,
            sinDescripcion: 'Sin descripción: Google pone un pedazo cualquiera',
          }
        : {
            etiqueta: 'Hoy, con lo que dice tu página',
            nueva: false,
            sitio,
            direccion,
            titulo: diag.titulo ? comoLoCortaGoogle(diag.titulo, MAX_TITULO + 2) : 'Sin título',
            descripcion: diag.descripcion ? comoLoCortaGoogle(diag.descripcion, MAX_DESCRIPCION + 2) : null,
            sinDescripcion: 'Sin descripción: Google pone un pedazo cualquiera de tu página',
          },
    );
  }
  const deLanding = !pagina && typeof seoLanding?.titulo === 'string' && typeof seoLanding?.descripcion === 'string';
  tarjetas.push({
    etiqueta: deLanding ? 'Así sale tu página nueva' : 'Con tus textos nuevos',
    nueva: true,
    sitio,
    direccion,
    titulo: deLanding ? comoLoCortaGoogle(String(seoLanding?.titulo), MAX_TITULO + 2) : textos.titulo,
    descripcion: deLanding ? comoLoCortaGoogle(String(seoLanding?.descripcion), MAX_DESCRIPCION + 2) : textos.descripcion,
  });
  const [imagen, miniatura] = await Promise.all([dibujarComparacion(ctx, tarjetas), crearMiniaturaMarca(ctx, 'miniatura-seo.png', 'Google', 'Tu título y descripción')]);

  await ctx.avance('Dejando tus textos listos…', 0.85);

  const preguntas = preguntasFrecuentesDe(ctx).slice(0, 4);
  const yaHayPreguntas = ctx.otros.some((o) => o.tipo === 'texto_asistentes' && o.estado !== 'descartado');
  const vista: BloqueVista[] = [];
  if (ia.fallo) vista.push({ tipo: 'aviso', tono: 'info', texto: AVISO_RESPALDO });
  if (imagen) {
    vista.push({
      tipo: 'imagen',
      titulo: pagina ? 'Así te ve Google hoy y así te verías' : 'Así te verías en Google',
      url: imagen.url,
      alt: `Resultado de Google: "${tarjetas[tarjetas.length - 1].titulo}"`,
      fondo: 'claro',
    });
  }
  vista.push({
    tipo: 'aviso',
    tono: 'info',
    texto: pagina
      ? 'Tu título y tu descripción son lo primero que lee quien te encuentra en Google: si dicen qué vendes y dónde, te eligen más.'
      : deLanding
        ? 'Todavía no tienes página propia lista: la que te arma Infraestructura ya sale así en Google. Estos textos sirven también para cualquier página que hagas.'
        : 'Todavía no tienes página propia lista: estos textos son para cuando la tengas, así sales bien en Google desde el primer día.',
  });
  vista.push({
    tipo: 'campos',
    titulo: 'Tus textos nuevos, listos para pegar',
    campos: [
      { etiqueta: `Título (${textos.titulo.length} de ${MAX_TITULO} letras)`, valor: textos.titulo, copiable: true },
      { etiqueta: `Descripción (${textos.descripcion.length} de ${MAX_DESCRIPCION} letras)`, valor: textos.descripcion, copiable: true },
      { etiqueta: 'Frase grande de tu portada', valor: textos.frasePortada, copiable: true },
    ],
  });
  if (preguntas.length) {
    vista.push({
      tipo: 'campos',
      titulo: yaHayPreguntas ? 'Tus preguntas frecuentes (las mismas de «Asistentes de IA»)' : 'Preguntas frecuentes para tu página',
      campos: preguntas.map((p) => ({ etiqueta: p.pregunta, valor: p.respuesta, copiable: true })),
    });
  }
  if (pagina) vista.push({ tipo: 'pasos', titulo: 'Cómo cambiarlo', pasos: pasosPara(diag?.plataforma ?? null) });
  vista.push({ tipo: 'aviso', tono: 'info', texto: AVISO_CONECTAR_PAGINA });

  // Acuerdo D: lo que le toca hacer, como tareas (solo si tiene página donde hacerlo).
  const tareas: TareaNueva[] = [];
  if (pagina) {
    tareas.push({ clave: 'seo_titulo', titulo: 'Cambia el título y la descripción de tu página', detalle: 'Pega los dos textos nuevos en las opciones de tu página de inicio.', red: 'sitio', pide: null });
    if (!diag?.encabezado || (palabras.length && !diceElGiro(diag.encabezado, palabras))) {
      tareas.push({ clave: 'seo_portada', titulo: 'Pon la frase grande en tu portada', detalle: 'Arriba de todo, para que se lea primero qué vendes.', red: 'sitio', pide: null });
    }
    if (!yaHayPreguntas && preguntas.length) {
      tareas.push({ clave: 'seo_preguntas', titulo: 'Agrega tus preguntas frecuentes', detalle: 'Una sección al final de tu página con estas preguntas y respuestas.', red: 'sitio', pide: null });
    }
  }

  await ctx.avance('Tus textos para Google están listos', 1);

  return {
    titulo: 'Tus textos para salir en Google',
    contenido: {
      ...textos,
      preguntas,
      hoy: diag ? { titulo: diag.titulo, descripcion: diag.descripcion, encabezado: diag.encabezado, puntos: diag.puntos, url: diag.url } : null,
      busqueda: busqueda ? { consulta: busqueda.consulta, lugar: busqueda.lugar, titulo: busqueda.titulo, descripcion: busqueda.descripcion } : null,
      deIA: ia.deIA,
    },
    vista,
    archivos: [],
    miniatura,
    tareas,
    salidas: { descargar: false, conectar: 'pronto' },
    inspeccion: {
      rubrica: `Primero una imagen con cómo lo ve Google hoy (si tiene página) y cómo se vería; luego título (máx. ${MAX_TITULO} letras), descripción (máx. ${MAX_DESCRIPCION}) y frase de portada listos para pegar, con lo que de verdad vende${ciudad ? ` y su ciudad (${ciudad})` : ''}; preguntas frecuentes solo con datos confirmados; pasos cortos para cambiarlo; aviso de que muy pronto podrá conectar su página. Sin números, precios, teléfonos ni promesas inventadas. Español de México, sin palabras técnicas.`,
    },
  };
};
