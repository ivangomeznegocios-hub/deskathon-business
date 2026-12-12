/**
 * Constructora P1 · Plantillas de publicación e historia (`plantillas`, carril E; segunda vuelta E2).
 * 3 publicaciones y 2 historias YA LLENAS con datos del negocio (nada de "pon aquí tu texto" dentro de la imagen):
 * presentación, cómo pedir, una opinión real de Google (si hay) o el eslogan, el estreno de imagen y el horario
 * confirmado (o los pasos para pedir si no hay horario). Los canales que se mencionan son solo los que existen.
 */
import { imagen } from '../../ia/tipos';
import { motorPlantillas } from '../../render';
import { resolverFuenteCuerpo } from '../../render/fuentes';
import { medirTexto } from '../../render/texto';
import type { Constructora, ContextoConstruccion, KitMarca, ResultadoConstruccion } from '../../tipos';
import { avisoSinNombre, datoPropio, fichaGoogleConfirmada, giroDelNegocio, guardarMiniaturaMarca, kitParaMostrar, nombreNegocio, nombreReal, queHaceNegocio, slugificar, vozNegocio } from './apoyo';

interface Pieza {
  archivo: string;
  pie: string;
  formato: 'cuadrado' | 'vertical' | 'historia';
  plantilla: string;
  etiqueta: string;
  titulo: string;
  texto: string;
  llamada: string;
  foto: Uint8Array | null;
  variante: number;
}

/** La mejor opinión real y pública (Google), corta y de 4 o 5 estrellas. */
function opinionReal(ctx: ContextoConstruccion): { texto: string; autor: string } | null {
  // Solo reseñas de SU ficha (confirmada): nunca la opinión de otro negocio con nombre parecido.
  const resenas = fichaGoogleConfirmada(ctx) ? ctx.lecturas.google?.resenas ?? [] : [];
  const buenas = resenas
    .filter((r) => (r.estrellas ?? 0) >= 4 && typeof r.texto === 'string' && r.texto.trim().length >= 20 && r.texto.trim().length <= 160)
    .sort((a, b) => (b.estrellas ?? 0) - (a.estrellas ?? 0));
  const r = buenas[0];
  if (!r?.texto) return null;
  return { texto: r.texto.trim(), autor: r.autor?.trim() || 'Cliente en Google' };
}

/**
 * ¿Cabe completo en el renglón de arriba de "Preséntate"? Ese renglón va en mayúsculas, con letras espaciadas y en un
 * solo renglón (en el cuadrado le quedan ~320 px junto a la foto); si no cabe, el motor lo corta con "…" (H-44).
 * Se mide con la letra real de textos, a la medida más chica que usa el motor y con margen.
 */
export function cabeEnRenglonDeArriba(texto: string, kit: KitMarca): boolean {
  const familia = resolverFuenteCuerpo(kit.tipografias.cuerpo).familia;
  return medirTexto(texto.toUpperCase(), familia, 700, 19, 0.14) <= 290;
}

interface AsiDeFacil {
  titulo: string;
  /** Los pasos 2 y 3 (el 1 siempre es el canal que sí existe). Cortos: hasta ~34 letras se ven más grandes. */
  pasos: [string, string];
}

/**
 * "Así de fácil" por giro, con las palabras de la semana 1 de redes ("Cómo agendar tu cita", "Cómo inscribirte",
 * "Cómo comprar"…). Antes todos decían "Cómo pedir" y el segundo paso era la invitación de la voz: un dentista
 * "pedía", y una taquería quedaba "1. Escríbenos · 2. Ven con hambre · 3. Te confirmamos los detalles".
 */
const ASI_DE_FACIL: Record<string, AsiDeFacil> = {
  panaderia: { titulo: 'Cómo pedir', pasos: ['Dinos qué se te antoja y para cuántos', 'Te confirmamos los detalles'] },
  cafeteria: { titulo: 'Cómo pedir', pasos: ['Dinos qué se te antoja', 'Te confirmamos los detalles'] },
  taqueria: { titulo: 'Cómo pedir', pasos: ['Dinos qué se te antoja', 'Te confirmamos los detalles'] },
  antojitos: { titulo: 'Cómo pedir', pasos: ['Dinos qué se te antoja', 'Te confirmamos los detalles'] },
  restaurante: { titulo: 'Cómo pedir', pasos: ['Dinos qué se te antoja', 'Te confirmamos los detalles'] },
  floreria: { titulo: 'Cómo pedir', pasos: ['Cuéntanos para quién es', 'Te confirmamos los detalles'] },
  barberia: { titulo: 'Cómo apartar tu lugar', pasos: ['Dinos qué día te queda', 'Te confirmamos tu hora'] },
  estetica: { titulo: 'Cómo agendar tu cita', pasos: ['Dinos qué servicio te interesa', 'Te confirmamos día y hora'] },
  dental: { titulo: 'Cómo agendar tu cita', pasos: ['Cuéntanos qué necesitas', 'Te confirmamos día y hora'] },
  salud: { titulo: 'Cómo agendar tu cita', pasos: ['Cuéntanos qué necesitas', 'Te confirmamos día y hora'] },
  mascotas: { titulo: 'Cómo empezar', pasos: ['Cuéntanos de tu mascota', 'Te confirmamos los detalles'] },
  mecanica: { titulo: 'Cómo agendar', pasos: ['Cuéntanos qué le pasa a tu auto', 'Te explicamos qué necesita'] },
  bicicletas: { titulo: 'Cómo agendar', pasos: ['Cuéntanos qué le pasa a tu bici', 'Te explicamos qué necesita'] },
  tecnologia: { titulo: 'Cómo empezar', pasos: ['Cuéntanos qué necesitas', 'Te explicamos qué hay que hacer'] },
  taller: { titulo: 'Cómo cotizar', pasos: ['Cuéntanos qué necesitas', 'Te mandamos tu cotización'] },
  textil: { titulo: 'Cómo cotizar', pasos: ['Cuéntanos de tu proyecto', 'Te mandamos tu cotización'] },
  fotografia: { titulo: 'Cómo agendar tu sesión', pasos: ['Cuéntanos qué tienes en mente', 'Te confirmamos fecha y detalles'] },
  eventos: { titulo: 'Cómo apartar tu fecha', pasos: ['Cuéntanos de tu evento', 'Te confirmamos los detalles'] },
  educacion: { titulo: 'Cómo inscribirte', pasos: ['Te contamos horarios y clases', 'Apartas tu lugar y empiezas'] },
  gimnasio: { titulo: 'Cómo inscribirte', pasos: ['Te contamos cómo empezar', 'Ven a conocernos'] },
  tienda: { titulo: 'Cómo comprar', pasos: ['Pregunta por lo que buscas', 'Te confirmamos disponibilidad'] },
  ropa: { titulo: 'Cómo comprar', pasos: ['Pregunta por tallas y modelos', 'Te confirmamos disponibilidad'] },
  joyeria: { titulo: 'Cómo comprar', pasos: ['Pregunta por la pieza que buscas', 'Te confirmamos disponibilidad'] },
  musica: { titulo: 'Cómo empezar', pasos: ['Cuéntanos qué buscas', 'Te confirmamos los detalles'] },
  consultoria: { titulo: 'Cómo empezar', pasos: ['Agenda una plática', 'Te decimos cómo podemos ayudarte'] },
  inmobiliaria: { titulo: 'Cómo empezar', pasos: ['Cuéntanos qué buscas', 'Te acompañamos en cada paso'] },
  // A un club o comunidad de negocios no se le "pide" ni se le "cotiza": uno se suma.
  comunidad: { titulo: 'Cómo sumarte', pasos: ['Cuéntanos de tu negocio', 'Te contamos cómo participar'] },
};

/** Si vende a empresas, se cotiza (menos lo que nunca se cotiza: una plática, una casa o sumarse a una comunidad). */
const COTIZAR: AsiDeFacil = { titulo: 'Cómo cotizar', pasos: ['Cuéntanos de tu proyecto', 'Te mandamos tu cotización'] };

export function asiDeFacil(ctx: ContextoConstruccion): AsiDeFacil {
  const giro = giroDelNegocio(ctx);
  if (ctx.negocio.cliente === 'empresas' && !['consultoria', 'inmobiliaria', 'comunidad'].includes(giro.clave)) return COTIZAR;
  const voz = vozNegocio(ctx);
  return ASI_DE_FACIL[giro.clave] ?? { titulo: 'Cómo pedir', pasos: [voz.invitacion.replace(/ y te (cotizamos|ayudamos)$/, ''), 'Te confirmamos los detalles'] };
}

function canal(ctx: ContextoConstruccion): { llamada: string; paso: string } {
  if (ctx.negocio.whatsapp) return { llamada: 'Escríbenos por WhatsApp', paso: 'Escríbenos por WhatsApp' };
  if (datoPropio(ctx, 'direccion') && ctx.negocio.tipo !== 'en_linea') return { llamada: 'Visítanos o escríbenos', paso: 'Visítanos o mándanos mensaje' };
  return { llamada: 'Mándanos mensaje', paso: 'Mándanos mensaje' };
}

export const construirPlantillasMarca: Constructora = async (ctx): Promise<ResultadoConstruccion> => {
  await ctx.avance('Armando tus plantillas de marca…', 0.2);

  const nombre = nombreNegocio(ctx);
  const real = nombreReal(ctx);
  const slug = slugificar(nombre);
  const giro = giroDelNegocio(ctx);
  const voz = vozNegocio(ctx);
  const queHace = queHaceNegocio(ctx);
  const ciudad = ctx.negocio.ciudad?.trim();
  const enCiudad = ciudad ? ` en ${ciudad}` : '';
  const eslogan = ctx.kit.eslogan?.trim() || voz.esloganes[0];
  const c = canal(ctx);
  const opinion = opinionReal(ctx);
  const horario = datoPropio(ctx, 'horario');

  const [arte0, arte1, arte2] = await Promise.all([
    motorPlantillas.arteDe(giro.clave, 0),
    motorPlantillas.arteDe(giro.clave, 1),
    motorPlantillas.arteDe(giro.clave, 2),
  ]);

  const asi = asiDeFacil(ctx);
  const pasos = [c.paso, ...asi.pasos];
  const tituloPasos = asi.titulo;

  // "Preséntate": con nombre corto, "Somos <nombre>" arriba y el eslogan de título; con nombre largo, "Mucho gusto"
  // arriba y el nombre completo de título (nunca "SOMOS PASTELERÍA DOÑA…" cortado, H-44).
  // Un "qué vende" de dos o tres palabras sin ciudad ("Tamales ricos.") no dice nada bajo el eslogan: va la frase de oficio.
  const loQueHace = queHace && (enCiudad || queHace.trim().split(/\s+/).length > 3) ? `${queHace}${enCiudad}.` : voz.oficio;
  const presentacion: Pick<Pieza, 'etiqueta' | 'titulo' | 'texto'> = !real
    ? { etiqueta: giro.clave !== 'general' && giro.etiqueta.length <= 18 ? giro.etiqueta : 'Mucho gusto', titulo: eslogan, texto: loQueHace }
    : cabeEnRenglonDeArriba(`Somos ${real}`, ctx.kit)
      ? { etiqueta: `Somos ${real}`, titulo: eslogan, texto: loQueHace }
      : { etiqueta: 'Mucho gusto', titulo: `Somos ${real}`, texto: loQueHace };

  const piezas: Pieza[] = [
    {
      archivo: `plantilla-publicacion-1-presentacion-${slug}.png`,
      pie: 'Publicación 1 · Preséntate (1080×1080)',
      formato: 'cuadrado',
      plantilla: 'foto_marco',
      ...presentacion,
      llamada: c.llamada,
      foto: arte0?.bytes ?? null,
      variante: 0,
    },
    {
      archivo: `plantilla-publicacion-2-como-pedir-${slug}.png`,
      pie: `Publicación 2 · ${tituloPasos} (1080×1080)`,
      formato: 'cuadrado',
      plantilla: 'tip',
      etiqueta: 'Así de fácil',
      titulo: asi.titulo === 'Cómo cotizar' ? 'Cómo cotizar con nosotros' : tituloPasos,
      texto: pasos.map((p, i) => `${i + 1}. ${p}`).join('\n'),
      llamada: '',
      foto: null,
      variante: 1,
    },
    opinion
      ? {
          archivo: `plantilla-publicacion-3-opinion-${slug}.png`,
          pie: 'Publicación 3 · Lo que dicen tus clientes (1080×1350)',
          formato: 'vertical',
          plantilla: 'cita',
          etiqueta: 'Lo que dicen en Google',
          titulo: opinion.texto,
          texto: opinion.autor,
          llamada: '',
          foto: null,
          variante: 0,
        }
      : {
          // Sin opinión real, la frase es del propio negocio: firmada con su nombre (antes la firmaba el "oficio",
          // "— Hacemos cada pastel…", y se leía como si lo hubiera dicho un cliente).
          archivo: `plantilla-publicacion-3-frase-${slug}.png`,
          pie: 'Publicación 3 · Tu frase (1080×1350)',
          formato: 'vertical',
          plantilla: 'cita',
          etiqueta: 'Así somos',
          titulo: eslogan,
          texto: nombre,
          llamada: '',
          foto: null,
          variante: 0,
        },
    {
      archivo: `plantilla-historia-1-estreno-${slug}.png`,
      pie: 'Historia 1 · Estrena tu imagen (1080×1920)',
      formato: 'historia',
      plantilla: 'promocion',
      etiqueta: 'Nueva imagen',
      titulo: '¡Estrenamos imagen!',
      // "Los de siempre" vale para cualquier nombre y giro (antes: "Pastelería Doña Lupita de Puebla de siempre").
      texto: `Somos los de siempre, con nueva cara. ${voz.invitacion}.`,
      llamada: c.llamada,
      foto: arte1?.bytes ?? null,
      variante: 1,
    },
    horario
      ? {
          archivo: `plantilla-historia-2-horario-${slug}.png`,
          pie: 'Historia 2 · Tu horario (1080×1920)',
          formato: 'historia',
          plantilla: 'fecha_horario',
          etiqueta: 'Horario',
          titulo: `Te esperamos${enCiudad}`,
          texto: horario,
          llamada: c.llamada,
          foto: arte2?.bytes ?? null,
          variante: 0,
        }
      : {
          archivo: `plantilla-historia-2-como-pedir-${slug}.png`,
          pie: `Historia 2 · ${tituloPasos} (1080×1920)`,
          formato: 'historia',
          plantilla: 'tip',
          etiqueta: 'Así de fácil',
          titulo: tituloPasos,
          texto: pasos.map((p, i) => `${i + 1}. ${p}`).join('\n'),
          llamada: '',
          foto: null,
          variante: 2,
        },
  ];

  await ctx.avance('Dibujando publicaciones e historias…', 0.6);

  const compuestas = await Promise.all(
    piezas.map((pieza) =>
      motorPlantillas.componer({
        formato: pieza.formato,
        plantilla: pieza.plantilla,
        kit: kitParaMostrar(ctx),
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
    etiqueta: '5 diseños',
    titulo: 'Publicaciones e historias',
    barrasColores: [ctx.kit.colores.primario, ctx.kit.colores.secundario, ctx.kit.colores.acento],
  });

  return {
    titulo: 'Tus publicaciones e historias de marca',
    contenido: piezas.map((p, i) => ({
      archivo: p.archivo,
      formato: p.formato,
      plantilla: compuestas[i].plantilla,
      pie: p.pie,
    })),
    vista: [
      ...avisoSinNombre(ctx),
      {
        tipo: 'aviso',
        tono: 'info',
        texto: opinion
          ? 'Te dejamos 3 publicaciones y 2 historias ya llenas con tu marca. La opinión es real: la dejó un cliente en Google.'
          : 'Te dejamos 3 publicaciones y 2 historias ya llenas con tu marca, listas para subir cuando quieras.',
      },
      {
        tipo: 'galeria',
        titulo: '3 publicaciones y 2 historias',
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
        '3 publicaciones y 2 historias con la paleta, las letras y el nombre del negocio.',
        'Márgenes seguros respetados (sobre todo arriba y abajo en las historias 1080×1920).',
        'Sin textos encimados ni cortados, y sin datos inventados (ni precios, ni horarios, ni canales que no existan).',
        opinion ? `La opinión citada es real y textual: "${opinion.texto}" (${opinion.autor}).` : 'No se cita ninguna opinión de cliente (no hay reseñas reales).',
      ].join('\n'),
      material: [imagen(compuestas[0].bytes, compuestas[0].mime), imagen(compuestas[3].bytes, compuestas[3].mime)],
    },
  };
};
