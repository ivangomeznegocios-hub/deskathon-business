/**
 * Constructora P0: `busquedas_objetivo`
 * Las 5–8 búsquedas reales de Google donde le conviene aparecer al negocio,
 * cómo está hoy según los hallazgos (sin inventar posiciones) y qué texto usar y dónde.
 */
import { z } from 'zod';
import type { BloqueVista } from '../../../shared/contrato';
import type { Constructora, ContextoConstruccion } from '../../tipos';
import { REGLAS_COMUNES_F, construirResumenDatos, guardarArchivoTexto, nombreNegocio } from '../redes/comun';
import { crearMiniaturaMarca } from '../redes/imagenes';
import { categoriaGoogleSugerida, datosBase, normalizar, ofertaBreve } from '../redes/negocio';
import { AVISO_RESPALDO, ajustarSinCorte, generarConRespaldo, limpiarTexto } from '../redes/seguro';
import { busquedasGuardadas } from '../../hormigas/respuestas';
import { dibujarBusquedas } from './dibujos';
import { comoTeVeGoogleHoy, lugarTexto } from './hoy';

const EsquemaBusquedas = z.object({
  explicacion: z.string().describe('2 frases sencillas: por qué importan estas búsquedas.'),
  busquedas: z
    .array(
      z.object({
        busqueda: z.string().describe('Tal cual la escribiría un cliente en Google, en minúsculas salvo nombres propios.'),
        comoEstasHoy: z.string().describe('Solo lo que dicen los hallazgos o "Por comprobar". Máximo 120 caracteres.'),
        queTextoUsar: z.string().describe('Qué texto poner y dónde (página, ficha, perfiles). Máximo 180 caracteres.'),
      }),
    )
    .describe('Entre 5 y 8, sin repetir.'),
  frasesParaCopiar: z.array(z.object({ donde: z.string(), texto: z.string() })).describe('2 a 4 frases listas para pegar.'),
});

type DatoBusquedas = z.infer<typeof EsquemaBusquedas>;

function minus(t: string): string {
  return /^[A-ZÁÉÍÓÚÑ]{2,}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1);
}

/** Tiene ficha de Google confirmada como suya (`ctx.lecturas.google` ya llega solo si es suya). */
function tieneFichaPropia(ctx: ContextoConstruccion): boolean {
  return Boolean(ctx.lecturas.google) || ctx.activos.some((a) => a.tipo === 'google_maps' && a.confirmado === 'si');
}

function construirSimulado(ctx: ContextoConstruccion): DatoBusquedas {
  const base = datosBase(ctx);
  const tieneFicha = tieneFichaPropia(ctx);
  const { categoria } = categoriaGoogleSugerida(ctx, base);
  const cat = minus(categoria);
  const en = base.enCiudad;
  const hallazgoGoogle = ctx.hallazgos.find((h) => /google|aparec|busc/i.test(h.resumen));
  const estadoGiro = hallazgoGoogle ? ajustarSinCorte(hallazgoGoogle.resumen, 110) : tieneFicha ? 'Por comprobar: con tu ficha completa es más fácil salir.' : 'Hoy es difícil que salgas sin tu ficha de Google.';

  const lista: DatoBusquedas['busquedas'] = [];
  // Sin nombre todavía no hay búsqueda por nombre (H-26): se agrega cuando el dueño lo elija.
  if (base.tieneNombre) {
    lista.push({
      busqueda: base.nombre,
      comoEstasHoy: tieneFicha ? 'Tu ficha de Google debería salir primero.' : 'Por comprobar: sin ficha, puede que no salgas ni con tu nombre.',
      queTextoUsar: `Escribe tu nombre siempre igual ("${base.nombre}") en tu ficha, tu página y tus redes.`,
    });
  }
  lista.push(
    {
      busqueda: `${cat}${en}`,
      comoEstasHoy: estadoGiro,
      queTextoUsar: `Usa "${cat}${en}" como categoría y en el primer renglón de tu descripción de Google.`,
    },
    {
      busqueda: `${minus(ofertaBreve(base, 24))}${en}`,
      comoEstasHoy: 'Por comprobar.',
      queTextoUsar: `Pon "${minus(ofertaBreve(base, 24))}" en el título de tu página y en tu bio de redes.`,
    },
    {
      busqueda: `${cat} cerca de mí`,
      comoEstasHoy: tieneFicha ? 'Por comprobar: depende de tu ficha completa y tus reseñas.' : 'Para salir aquí necesitas tu ficha de Google.',
      queTextoUsar: 'Completa dirección o zona, horario y fotos en tu ficha, y pide reseñas a tus clientes.',
    },
  );
  for (const p of base.productos.slice(0, 3)) {
    lista.push({
      busqueda: `${minus(p)}${en}`,
      comoEstasHoy: 'Por comprobar.',
      queTextoUsar: `Agrégalo como servicio en tu ficha y dedícale una publicación al mes con la frase "${minus(p)}${en}".`,
    });
  }
  if (base.esEmpresas) {
    lista.push({
      busqueda: `proveedor de ${sustantivoDe(base.oferta)}${en}`,
      comoEstasHoy: 'Por comprobar.',
      queTextoUsar: 'Di claro en tu página a qué tipo de empresas atiendes y cómo se pide una cotización.',
    });
  }

  const vistas = new Set<string>();
  const busquedas = lista.filter((b) => {
    const k = normalizar(b.busqueda);
    if (vistas.has(k)) return false;
    vistas.add(k);
    return true;
  });

  return {
    explicacion:
      'Cuando alguien necesita lo que haces, escribe frases sencillas en Google. Si esas mismas palabras aparecen en tu ficha, tu página y tus perfiles, es más fácil que te encuentren a ti.',
    busquedas: busquedas.slice(0, 8),
    frasesParaCopiar: [
      { donde: 'Título de tu página', texto: base.tieneNombre ? `${base.nombre} · ${base.ofertaTitulo}${en}` : `${base.ofertaTitulo}${en}` },
      {
        donde: 'Primer renglón de tu ficha de Google',
        texto: base.tieneNombre ? `${base.nombre} ofrece ${base.oferta}${en}.` : `${base.ofertaTitulo}${en}: a eso nos dedicamos.`,
      },
      { donde: 'Bio de tus redes', texto: `${base.ofertaTitulo}${en}. ${base.contacto.llamada}.` },
    ],
  };
}

/** "maquila de playeras para marcas" → "playeras". */
function sustantivoDe(oferta: string): string {
  const m = /\bde\s+([a-záéíóúñ]+)/i.exec(oferta);
  return m ? m[1] : oferta.split(/\s+/)[0];
}

export const construirBusquedasObjetivo: Constructora = async (ctx) => {
  await ctx.avance('Eligiendo tus búsquedas en Google…', 0.25);

  const nombre = nombreNegocio(ctx);
  const base = datosBase(ctx);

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
    `Genera de 5 a 8 búsquedas objetivo y 2 a 4 frases listas para copiar en su página y ficha de Google.
Ficha de Google: ${tieneFichaPropia(ctx) ? 'tiene una confirmada como suya.' : 'no hay una confirmada como suya (no digas que ya tiene ficha ni que ya sale en Google Maps).'}`,
  );

  const respaldo = construirSimulado(ctx);
  const ia = await generarConRespaldo(ctx, {
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaBusquedas,
    esfuerzo: 'low',
    maxTokens: 4000,
    etiqueta: 'construir:busquedas_objetivo',
    reservaMs: 20_000,
    maxMs: 80_000,
    respaldo: () => respaldo,
  });
  // Limpieza: sin repetidas, sin tecnicismos, entre 5 y 8 (se completa con las armadas por código).
  const vistas = new Set<string>();
  const busquedas: DatoBusquedas['busquedas'] = [];
  // Punto 22: si hoy se hizo esa misma búsqueda, "Cómo estás hoy" dice el lugar real (no una suposición).
  const deHoy = new Map(busquedasGuardadas(ctx.lecturas as Record<string, unknown>).map((b) => [normalizar(b.consulta), b]));
  for (const b of [...(Array.isArray(ia.dato.busquedas) ? ia.dato.busquedas : []), ...respaldo.busquedas]) {
    const busqueda = limpiarTexto(b.busqueda).replace(/^["“]|["”]$/g, '');
    const clave = normalizar(busqueda);
    if (busqueda.length < 3 || busqueda.length > 90 || vistas.has(clave)) continue;
    if (/\b(tu|mi) negocio\b/.test(clave)) continue;
    if (busquedas.length >= 5 && !ia.dato.busquedas?.includes(b)) break;
    vistas.add(clave);
    // Lo que el dueño copia va en frases completas, nunca cortado con "…".
    const real = deHoy.get(clave);
    busquedas.push({ busqueda, comoEstasHoy: real ? lugarTexto(real) : ajustarSinCorte(limpiarTexto(b.comoEstasHoy) || 'Por comprobar.', 140), queTextoUsar: ajustarSinCorte(limpiarTexto(b.queTextoUsar), 220) });
    if (busquedas.length >= 8) break;
  }
  const frases = (Array.isArray(ia.dato.frasesParaCopiar) ? ia.dato.frasesParaCopiar : [])
    .map((f) => ({ donde: limpiarTexto(f.donde), texto: limpiarTexto(f.texto) }))
    .filter((f) => f.donde.length >= 3 && f.texto.length >= 10 && f.texto.length <= 300)
    .slice(0, 4);
  const dato: DatoBusquedas = {
    explicacion: limpiarTexto(ia.dato.explicacion).length >= 20 ? ajustarSinCorte(limpiarTexto(ia.dato.explicacion), 420) : respaldo.explicacion,
    busquedas,
    frasesParaCopiar: frases.length >= 2 ? frases : respaldo.frasesParaCopiar,
  };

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

  const guardadas = busquedasGuardadas(ctx.lecturas as Record<string, unknown>);
  const [archivo, miniatura, imagen] = await Promise.all([
    guardarArchivoTexto(ctx, 'busquedas-objetivo.txt', txt),
    crearMiniaturaMarca(ctx, 'miniatura-busquedas.png', 'Google', `${dato.busquedas.length} búsquedas clave`),
    dibujarBusquedas(ctx, guardadas),
  ]);

  const vista: BloqueVista[] = [];
  if (ia.fallo) vista.push({ tipo: 'aviso', tono: 'info', texto: AVISO_RESPALDO });
  // Lo visual primero: cómo te encuentran hoy, búsqueda por búsqueda (solo si hoy se buscó de verdad).
  if (imagen) vista.push({ tipo: 'imagen', titulo: 'Así te encuentran hoy en Google', url: imagen.url, alt: guardadas.slice(0, 3).map((b) => `Al buscar "${b.consulta}": ${lugarTexto(b)}`).join('. '), fondo: 'claro' });
  // Punto 22: primero dónde sale hoy en cada búsqueda de prueba, con fecha y fuente.
  vista.push(...comoTeVeGoogleHoy(ctx, { para: 'busquedas', sinResponder: false }));
  if (!base.tieneNombre) {
    vista.push({
      tipo: 'aviso',
      tono: 'info',
      texto: 'Tu negocio todavía no tiene nombre, así que me fui por lo que la gente escribe cuando busca lo que vendes. Cuando le pongas nombre, úsalo siempre igual en todos lados: esa también será una búsqueda tuya.',
    });
  }
  vista.push(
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
  );

  await ctx.avance('Tus búsquedas clave están listas', 1);

  return {
    titulo: 'Dónde te conviene aparecer',
    contenido: { ...dato, deIA: ia.deIA },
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
