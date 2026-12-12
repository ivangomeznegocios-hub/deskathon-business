/**
 * Entregable P1: Sugerencia de 3 dominios que parecen libres (`dominios`).
 * Usa `revisarDominio` de `server/herramientas/dominio.ts` (carril C).
 * Regla dura: NUNCA decir "libre" con certeza; siempre "Parece libre" o "No se pudo confirmar ahora".
 */
import type { ArchivoRef, BloqueVista } from '../../../shared/contrato';
import { revisarDominio, type EstadoDominio } from '../../herramientas/dominio';
import type { Constructora, ContextoConstruccion, ResultadoConstruccion } from '../../tipos';
import { EsquemaDominiosIA, type ContenidoDominios, type SugerenciaDominio } from './esquema';
import { kitParaPagina } from './estilo';
import { sinPreguntasRepetidas } from './preguntas';
import { generarMiniaturaDominios } from './recursos-visuales';
import { slugSeguro } from './seguridad';
import { limpiarCiudad, limpiarFrase, queVendeComoNombre, tituloCorto } from './textos';

function limpiarBaseDominio(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 26);
}

function palabraCortaGiro(giro: string | null): string {
  const g = (giro ?? '').toLowerCase();
  if (/pastel|reposter|postre/.test(g)) return 'pasteles';
  if (/panader/.test(g)) return 'pan';
  if (/guitarr|m[uú]sic/.test(g)) return 'guitarras';
  if (/consultor(?!io)|asesor/.test(g)) return 'consultoria';
  if (/impresi[oó]n\s*3d|3d/.test(g)) return '3d';
  if (/est[eé]tic|barber|\bsal[oó]n(?:es)?(?!\s+(?:de|para)\s+(?:fiestas|eventos|juegos|baile|usos|xv|quince|bodas|graduaciones|bautizos|reuniones|banquetes))(?![a-zñ])/.test(g)) return 'studio';
  if (/restauran|comida|taquer/.test(g)) return 'cocina';
  if (/cafeter|caf[eé]/.test(g)) return 'cafe';
  if (/maquil(?!l)|manufactur|taller/.test(g)) return 'taller';
  return 'mx';
}

function candidatosBase(ctx: ContextoConstruccion, nombre: string): { dominio: string; razon: string }[] {
  const base = limpiarBaseDominio(nombre) || 'minegocio';
  const conGuion = slugSeguro(nombre, 'mi-negocio');
  const giroCorto = palabraCortaGiro(ctx.negocio.giro || ctx.negocio.frase);
  const ciudadLimpia = limpiarCiudad(ctx.negocio.ciudad);
  const ciudadCorta = ciudadLimpia ? limpiarBaseDominio(ciudadLimpia).slice(0, 12) : '';

  const lista: { dominio: string; razon: string }[] = [
    { dominio: `${base}.mx`, razon: 'Corto, fácil de recordar y muy reconocido en México.' },
    { dominio: `${base}.com.mx`, razon: 'Clásico y confiable para negocios que atienden en México.' },
    { dominio: `${base}.com`, razon: 'La terminación más conocida por cualquier cliente.' },
  ];

  if (giroCorto && giroCorto !== 'mx' && !base.includes(giroCorto)) {
    lista.push({
      dominio: `${base}${giroCorto}.mx`,
      razon: `Incluye a qué te dedicas (${giroCorto}) y te ayuda a aparecer en Google.`,
    });
    lista.push({
      dominio: `${base}${giroCorto}.com`,
      razon: 'Combina tu nombre con tu giro en una dirección internacional.',
    });
  }

  if (ciudadCorta && !base.includes(ciudadCorta)) {
    lista.push({
      dominio: `${base}${ciudadCorta}.mx`,
      razon: `Deja claro desde el enlace que atiendes en ${ciudadLimpia}.`,
    });
  }

  if (conGuion !== base && conGuion.includes('-')) {
    lista.push({
      dominio: `${conGuion}.mx`,
      razon: 'Fácil de leer cuando el nombre tiene dos palabras.',
    });
  }

  lista.push({
    dominio: `hola${base}.mx`,
    razon: 'Alternativa corta y amigable si el nombre exacto ya está ocupado.',
  });

  // Quitar duplicados preservando orden
  const vistos = new Set<string>();
  return lista.filter((c) => {
    const d = c.dominio.toLowerCase();
    if (vistos.has(d)) return false;
    vistos.add(d);
    return true;
  });
}

function normalizarCandidatoDominio(raw: string): string | null {
  const limpio = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '');
  if (!/^[a-z0-9][a-z0-9-]{1,45}\.(mx|com\.mx|com|shop|store|co|org\.mx|net)$/.test(limpio)) {
    return null;
  }
  return limpio;
}

/** Consejo general de registro: sin dominios, terminaciones ni registradores concretos (aún no se sabe cuáles están libres). */
export function consejoSeguro(consejo: string | null | undefined, general: string): string {
  const t = (consejo ?? '').trim();
  if (t.length < 20) return general;
  if (/[a-z0-9-]+\.(?:com|mx|net|org)\b|\.(?:com|mx)\b|\bbot[oó]n\b|\bakky\b|\bgodaddy\b|\bhostinger\b|\bnic\b/i.test(t)) return general;
  return t;
}

function etiquetaEstadoDominio(estado: EstadoDominio['estado']): string {
  if (estado === 'parece_libre') return 'Parece libre';
  if (estado === 'ocupado') return 'Ocupado';
  return 'No se pudo confirmar ahora';
}

/** El dominio que el dueño dijo que ya es suyo ("Ya es mío"), limpio. null si no hay o no parece un dominio. */
export function dominioPropioDe(nota: unknown): string | null {
  if (typeof nota !== 'string') return null;
  const limpio = nota
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/[/?#].*$/, '');
  return limpio.length <= 100 && /^[a-z0-9](?:[a-z0-9-]{0,62})(?:\.[a-z0-9-]{1,63})+$/.test(limpio) && !/\.\./.test(limpio) ? limpio : null;
}

/** Ya tiene dominio: no se le sugiere otro; se le dice cómo cuidarlo. */
async function conDominioPropio(ctx: ContextoConstruccion, dominio: string, slug: string): Promise<ResultadoConstruccion> {
  await ctx.avance('Anotando tu dominio…', 0.5);
  const contenido: ContenidoDominios = {
    versionEsquema: 1,
    propio: dominio,
    sugerencias: [],
    todosEvaluados: [],
    consejoRegistro: 'Ya tienes tu dominio: que esté a tu nombre y renuévalo a tiempo.',
    generadoEn: new Date().toISOString(),
  };
  const vista: BloqueVista[] = [
    { tipo: 'campos', titulo: 'Tu dominio', campos: [{ etiqueta: 'Dominio', valor: dominio, copiable: true }] },
    { tipo: 'aviso', tono: 'bien', texto: `${dominio} ya es tuyo: no necesitas otro. Muy pronto vas a poder conectarlo a tu página desde aquí.` },
    {
      tipo: 'pasos',
      titulo: 'Cuídalo',
      pasos: [
        { titulo: 'Que esté a tu nombre y con tu correo', detalle: 'Entra a donde lo compraste y revisa que el titular seas tú, no un tercero.' },
        { titulo: 'Renuévalo antes de que venza', detalle: 'Si vence, alguien más lo puede comprar. Activa la renovación automática o ponte un recordatorio.' },
        { titulo: 'Guarda tu usuario y contraseña', detalle: 'En un lugar seguro, para que nunca dependas de alguien más para moverlo.' },
      ],
    },
  ];
  let miniatura: ArchivoRef | null = null;
  const imagen = await generarMiniaturaDominios([dominio], kitParaPagina(ctx.kit, `${ctx.negocio.giro ?? ''} ${ctx.negocio.frase ?? ''}`), true, true).catch(() => null);
  if (imagen) {
    miniatura = await ctx.archivos.guardar({ nombre: `miniatura-dominio-${slug}.${imagen.mime === 'image/jpeg' ? 'jpg' : 'png'}`, mime: imagen.mime, bytes: imagen.bytes, origen: 'generado' });
  }
  await ctx.avance('Tu dominio quedó anotado', 1);
  return { titulo: 'Tu dominio', contenido, vista, archivos: [], miniatura, salidas: { descargar: false, conectar: 'pronto' } };
}

export const construirDominios: Constructora = async (ctx: ContextoConstruccion): Promise<ResultadoConstruccion> => {
  // Si ya dijo que un dominio es suyo ("Ya es mío"), ese es "Tu dominio": no se le sugieren otros.
  const propio = dominioPropioDe(ctx.negocio.perfil?.notas?.dominio_propio);
  if (propio) return conDominioPropio(ctx, propio, slugSeguro(ctx.negocio.slug || ctx.negocio.nombre || propio, 'mi-negocio'));

  await ctx.avance('Pensando nombres de dominio…', 0.2);

  // Sin nombre confirmado (H-26) no se propone "tunegocio.mx": las ideas salen de lo que vende.
  const kitNombre = ctx.kit.nombre && ctx.kit.nombre.trim() !== 'Tu negocio' ? ctx.kit.nombre : null;
  const nombreConfirmado = (ctx.negocio.nombre || kitNombre || '').trim();
  const sinNombre = !nombreConfirmado;
  const queVende = queVendeComoNombre(limpiarFrase(ctx.negocio.perfil?.queVende || ctx.negocio.frase || '') || ctx.negocio.giro || '');
  const nombre = nombreConfirmado || tituloCorto(queVende, 28) || 'mi negocio';
  const slug = slugSeguro(ctx.negocio.slug || nombre, 'mi-negocio');
  const simuladoCandidatos = candidatosBase(ctx, nombre).slice(0, 8);
  const simuladoIA = {
    candidatos: simuladoCandidatos,
    consejoRegistro:
      'Regístralo a tu nombre y con tu correo personal para que sea tuyo de verdad. Antes de pagar, revisa que aparezca disponible en el registrador.',
  };

  let ia = simuladoIA;
  try {
    const r = await ctx.ia.generarEstructurado({
    rol: 'constructora',
    sistema: [
      'Eres la hormiguita de Infraestructura de DeskANT.',
      'Propones de 6 a 8 candidatos de dominio web (.mx, .com.mx, .com) cortos, claros y fáciles de dictar por teléfono para un negocio en México.',
      'Los dominios van sin acentos, sin ñ y sin caracteres raros. Las razones y el consejo sí van con acentos y ñ, en español de México, de tú, sin tecnicismos.',
      'El consejo de registro es general (registrarlo a su nombre, con su correo, revisar antes de pagar): no nombres dominios, terminaciones ni registradores, porque todavía no se sabe cuáles están libres.',
    ].join('\n'),
    entrada: JSON.stringify({
      nombre,
      ...(sinNombre ? { aviso: 'El negocio todavía no tiene nombre: propone dominios con lo que vende y la ciudad.' } : {}),
      giro: ctx.negocio.giro,
      ciudad: limpiarCiudad(ctx.negocio.ciudad),
      tipo: ctx.negocio.tipo,
      instruccion: ctx.instruccion,
    }),
    esquema: EsquemaDominiosIA,
    esfuerzo: 'low',
    maxTokens: 700,
    limite: Math.min(ctx.limite - 25_000, Date.now() + 45_000),
    etiqueta: 'construir:dominios',
    simulado: simuladoIA,
    });
    ia = r.dato;
  } catch (err) {
    ctx.bitacora('La IA no propuso dominios; se usan los armados con tus datos', { error: String(err).slice(0, 300) });
  }

  // Mezcla candidatos de la IA con respaldo determinista y valida formato estricto
  const mapaRazones = new Map<string, string>();
  for (const c of [...ia.candidatos, ...simuladoCandidatos]) {
    const norm = normalizarCandidatoDominio(c.dominio);
    if (norm && !mapaRazones.has(norm)) {
      mapaRazones.set(norm, c.razon.trim());
    }
  }
  const porRevisar = Array.from(mapaRazones.entries()).slice(0, 8);

  await ctx.avance('Revisando disponibilidad de dominios…', 0.52);

  // Consulta con `revisarDominio` en paralelo (con tope seguro de tiempo para respetar ctx.quedaMs)
  const resultados: SugerenciaDominio[] = await Promise.all(
    porRevisar.map(async ([dominio, razon]) => {
      if (ctx.quedaMs() < 8_000) {
        return {
          dominio,
          estado: 'no_pude_confirmar',
          razon,
          fuenteUrl: null,
          consultadoEn: new Date().toISOString(),
        };
      }
      try {
        const res = await Promise.race<EstadoDominio>([
          revisarDominio(dominio),
          new Promise<EstadoDominio>((resolve) =>
            setTimeout(
              () =>
                resolve({
                  dominio,
                  estado: 'no_pude_confirmar',
                  fuenteUrl: null,
                  consultadoEn: new Date().toISOString(),
                }),
              10_000,
            ),
          ),
        ]);
        return {
          dominio: res.dominio || dominio,
          estado: res.estado,
          razon,
          fuenteUrl: res.fuenteUrl,
          consultadoEn: res.consultadoEn,
        };
      } catch {
        return {
          dominio,
          estado: 'no_pude_confirmar',
          razon,
          fuenteUrl: null,
          consultadoEn: new Date().toISOString(),
        };
      }
    }),
  );

  // Toma los 3 mejores que "parecen libres"; si faltan, completa con "no_pude_confirmar" (nunca inventando disponibilidad)
  const parecenLibres = resultados.filter((r) => r.estado === 'parece_libre');
  const sinConfirmar = resultados.filter((r) => r.estado === 'no_pude_confirmar');
  const ocupados = resultados.filter((r) => r.estado === 'ocupado');

  const sugerencias = [...parecenLibres, ...sinConfirmar].slice(0, 3);
  const todosParecenLibres = sugerencias.length > 0 && sugerencias.every((s) => s.estado === 'parece_libre');

  const contenido: ContenidoDominios = {
    versionEsquema: 1,
    sugerencias,
    todosEvaluados: resultados,
    // El consejo se escribe antes de consultar: si nombra un dominio o una terminación (que puede estar ocupada) o
    // habla de "botones", se usa el consejo general.
    consejoRegistro: consejoSeguro(ia.consejoRegistro, simuladoIA.consejoRegistro),
    generadoEn: new Date().toISOString(),
  };

  // Nada se descarga como nota (lo pidió el dueño): todo va en la ficha, con el dominio para copiar.
  const nSug = sugerencias.length;
  const vista: BloqueVista[] = [];
  if (sinNombre) {
    vista.push({
      tipo: 'aviso',
      tono: 'info',
      texto: 'Tu negocio todavía no tiene nombre: estas ideas usan lo que vendes. Lo mejor es elegir primero el nombre y luego el dominio; en cuanto me lo digas, te propongo otros.',
    });
  }
  vista.push(
    {
      tipo: 'tabla',
      titulo:
        nSug === 0
          ? 'Los que revisé hoy ya están ocupados'
          : nSug === 1
            ? 'Un dominio sugerido para tu negocio'
            : `${nSug} dominios sugeridos para tu negocio`,
      columnas: ['Dominio', 'Estado hoy', 'Por qué conviene'],
      filas:
        sugerencias.length > 0
          ? sugerencias.map((s) => [s.dominio, etiquetaEstadoDominio(s.estado), s.razon])
          : resultados.slice(0, 3).map((s) => [s.dominio, etiquetaEstadoDominio(s.estado), s.razon]),
    },
    {
      tipo: 'aviso',
      tono: todosParecenLibres ? 'info' : 'riesgo',
      texto: todosParecenLibres
        ? `Ningún dominio está garantizado como libre hasta que lo registras. ${nSug === 1 ? 'Este parece libre' : 'Estos parecen libres'} en la consulta de hoy.`
        : nSug === 0
          ? 'Todos los que revisé hoy aparecen ocupados. Toca «Hazlo de nuevo» y te propongo otras ideas.'
          : 'Algunos no se pudieron confirmar en este momento. Revisa que estén libres antes de comprar.',
    },
    {
      tipo: 'pasos',
      titulo: 'Cómo registrarlo a tu nombre',
      pasos: [
        {
          titulo: 'Elige el que sea más fácil de dictar por teléfono',
          detalle: contenido.consejoRegistro,
        },
        {
          titulo: 'Confirma disponibilidad y regístralo con tu correo personal',
          detalle: 'Para dominios .mx puedes consultar en NIC México o en tu registrador de confianza.',
          enlace: { texto: 'Consultar en NIC México', url: 'https://www.registry.mx/' },
        },
        {
          titulo: 'Guarda tu comprobante y contraseña',
          detalle: 'Asegúrate de que el dominio quede a tu nombre, no al de un tercero.',
        },
      ],
    },
  );

  // Miniatura para su cámara (las demás soluciones traen la suya): el primer dominio sugerido en grande.
  let miniatura: ArchivoRef | null = null;
  const imagen = await generarMiniaturaDominios(
    sugerencias.map((x) => x.dominio),
    kitParaPagina(ctx.kit, `${ctx.negocio.giro ?? ''} ${ctx.negocio.frase ?? ''}`),
    todosParecenLibres,
  ).catch(() => null);
  if (imagen) {
    miniatura = await ctx.archivos.guardar({ nombre: `miniatura-dominios-${slug}.${imagen.mime === 'image/jpeg' ? 'jpg' : 'png'}`, mime: imagen.mime, bytes: imagen.bytes, origen: 'generado' });
  }

  await ctx.avance('Listas tus sugerencias de dominio', 1);

  return {
    titulo: 'Dominios para tu negocio',
    contenido,
    vista,
    archivos: [],
    miniatura,
    salidas: { descargar: false, conectar: 'no' },
    // Sin insistir: si ya se le preguntó en esta plática, no se repite al rehacerlos.
    preguntas: sinPreguntasRepetidas(
      ocupados.length > 0
        ? [
            {
              texto: `Notamos que ${ocupados[0].dominio} ya aparece ocupado. Si ya es tuyo, avísanos para tomarlo en cuenta; si no, revisa las otras opciones de arriba.`,
              botones: [
                { valor: 'es_mio', texto: 'Ya es mío' },
                { valor: 'no_es_mio', texto: 'No es mío' },
              ],
            },
          ]
        : [],
      ctx.hilo,
    ),
  };
};
