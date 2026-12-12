/**
 * Esquemas Zod y tipos de los entregables del Carril D:
 *  - landing (P0)
 *  - liga_unica (P1)
 *  - dominios (P1)
 *
 * El modelo NUNCA escribe HTML: solo llena estos esquemas estrictos y el servidor
 * verifica datos duros (precios, WhatsApp, dirección, horarios, reseñas) antes de dibujar.
 */
import { z } from 'zod';
import type { FilaNegocio } from '../../tipos';

/* ═══════════════════════════ Variantes y cotizador ═══════════════════════════ */

export const VARIANTES_LANDING = [
  'local_alimentos',
  'tienda_online',
  'servicios_b2b',
  'manufactura',
  'a_pedido',
  'general',
] as const;
export type VarianteLanding = (typeof VARIANTES_LANDING)[number];

export const TIPOS_COTIZADOR = [
  'pasteleria',
  'producto_online',
  'servicio_empresas',
  'manufactura',
  'hecho_a_pedido',
  'general',
] as const;
export type TipoCotizador = (typeof TIPOS_COTIZADOR)[number];

export const ICONOS_BLOQUE = [
  'estrella',
  'corazon',
  'reloj',
  'escudo',
  'paleta',
  'caja',
  'herramienta',
  'ubicacion',
  'mensaje',
  'chispa',
] as const;
export type IconoBloque = (typeof ICONOS_BLOQUE)[number];

/* ═══════════════════════════ Esquema que llena la IA (landing) ═══════════════════════════ */

export const EsquemaOpcionCotizador = z.object({
  etiqueta: z.string().min(1).max(60).describe('Lo que ve el cliente en el botón: corto, 1 a 4 palabras.'),
  valor: z.string().min(1).max(60).describe('Lo que se escribe en el mensaje de WhatsApp (normalmente igual a la etiqueta).'),
  /** Solo se rellena si el precio fue confirmado por el dueño o en su lista; si no, null. */
  precioConfirmadoNumero: z
    .number()
    .positive()
    .nullable()
    .describe('Precio en pesos SOLO si viene tal cual en los precios confirmados del dueño. En cualquier otro caso: null.'),
});

export const EsquemaCampoCotizador = z.object({
  id: z.string().min(1).max(32).describe('Clave corta sin espacios: "pisos", "cantidad", "fecha".'),
  etiqueta: z.string().min(1).max(80).describe('La pregunta que ve el cliente: "¿Para cuántas personas?".'),
  etiquetaCorta: z
    .string()
    .min(2)
    .max(28)
    .describe('Cómo aparece ese dato en el mensaje de WhatsApp, sin signos de pregunta: "Personas", "Fecha del evento".'),
  tipoCampo: z.enum(['opciones', 'texto', 'numero', 'fecha']),
  opciones: z.array(EsquemaOpcionCotizador).max(8).describe('Solo para tipoCampo "opciones": de 3 a 6 opciones cortas.'),
  placeholder: z.string().max(80).nullable().describe('Ejemplo dentro del campo de texto: "Ej. vainilla con frutos rojos".'),
  requerido: z.boolean(),
});

export const EsquemaLandingIA = z.object({
  variante: z.enum(VARIANTES_LANDING),
  seo: z.object({
    titulo: z.string().min(3).max(75).describe('Título para Google: "Nombre · qué vende en Ciudad".'),
    descripcion: z.string().min(10).max(170).describe('Descripción para Google: qué vende, dónde y cómo pedirlo.'),
  }),
  heroe: z.object({
    etiqueta: z.string().max(50).nullable().describe('Rótulo corto arriba del título: giro y ciudad, p. ej. "Pastelería en Puebla".'),
    titular: z
      .string()
      .min(4)
      .max(95)
      .describe('Título grande: qué vende, concreto y con gancho, de 3 a 9 palabras. Nada de frases vacías.'),
    subtitulo: z
      .string()
      .min(10)
      .max(220)
      .describe('Una o dos frases: para quién es y qué hacer (p. ej. cotizar por WhatsApp). Sin repetir el título.'),
    ctaPrincipal: z.string().min(2).max(40).describe('Botón principal, 2 a 4 palabras: "Cotiza tu pastel".'),
    ctaSecundario: z.string().max(40).nullable().describe('Botón secundario que SIEMPRE abre WhatsApp: «Escríbenos por WhatsApp». null si no hay WhatsApp confirmado.'),
  }),
  queHacemos: z.object({
    titulo: z.string().min(2).max(60),
    introduccion: z.string().min(10).max(260).describe('2 o 3 frases naturales sobre qué hace el negocio y para quién, solo con datos confirmados.'),
    puntos: z
      .array(
        z.object({
          titulo: z.string().min(2).max(60).describe('Una razón concreta para elegirlo, de 2 a 5 palabras.'),
          descripcion: z.string().min(6).max(170).describe('Una frase que lo explique sin prometer nada que no esté confirmado.'),
          icono: z.enum(ICONOS_BLOQUE),
        }),
      )
      .min(2)
      .max(4),
  }),
  oferta: z.object({
    titulo: z.string().min(2).max(60),
    subtitulo: z.string().max(160).nullable(),
    items: z
      .array(
        z.object({
          nombre: z.string().min(2).max(70).describe('Producto o servicio confirmado (de la lista del dueño o de lo que dijo que vende).'),
          descripcion: z.string().min(4).max(190),
          precioConfirmado: z.string().max(40).nullable().describe('Solo un precio confirmado, escrito igual. Si no hay: null.'),
          etiqueta: z.string().max(30).nullable().describe('Etiqueta opcional muy corta ("El más pedido") solo si los datos lo respaldan; si no, null.'),
        }),
      )
      .max(8)
      .describe('SOLO productos o servicios de la lista confirmada del dueño. Si no hay ninguno confirmado, lista vacía.'),
  }),
  cotizador: z.object({
    activo: z.boolean(),
    tipo: z.enum(TIPOS_COTIZADOR),
    titulo: z.string().min(2).max(75).describe('Título del cotizador: "Cotiza tu pastel en un minuto".'),
    subtitulo: z.string().min(6).max(200),
    campos: z.array(EsquemaCampoCotizador).min(2).max(5),
    textoBoton: z.string().min(3).max(50).describe('Texto del botón para enviar, corto: "Enviar por WhatsApp".'),
    prefijoMensaje: z
      .string()
      .min(5)
      .max(140)
      .describe('Inicio del mensaje que manda el cliente, en su voz: "Hola, Dulce Lupita. Me gustaría cotizar:".'),
  }),
  preguntasFrecuentes: z.object({
    mostrar: z.boolean(),
    titulo: z.string().min(2).max(60),
    items: z
      .array(
        z.object({
          pregunta: z.string().min(5).max(120),
          respuesta: z
            .string()
            .min(8)
            .max(320)
            .describe('Respuesta honesta: si el dato no está confirmado (tiempos, envíos, anticipos, garantías), invita a preguntarlo por mensaje.'),
        }),
      )
      .max(6),
  }),
  contacto: z.object({
    titulo: z.string().min(2).max(60).describe('Invitación final: "¿Tienes una fecha en mente?".'),
    textoInvitacion: z.string().min(6).max(200),
    mensajeWhatsappGeneral: z.string().min(5).max(160).describe('Mensaje del botón general de WhatsApp, en voz del cliente.'),
  }),
  seccionesOcultas: z.array(z.enum(['cotizador', 'preguntas', 'resenas', 'mapa', 'galeria', 'redes'])),
});

export type LandingIA = z.infer<typeof EsquemaLandingIA>;

/* ═══════════════════════════ Contenido completo (guardado en DB y usado al dibujar) ═══════════════════════════ */

export interface FotoLanding {
  archivoId: string;
  url: string;
  alt: string;
  /** Medidas reales si se pudieron leer (para declararlas en la página y que no brinque al cargar). */
  ancho?: number;
  alto?: number;
  /** Si es una copia ligera (1280 px) de una foto pesada del dueño: el id de la original (para no repetirla al rehacer). */
  deArchivo?: string;
  /**
   * La revisión con vista vio texto encima (una promoción, un letrero) o una foto que no luce a todo lo ancho: va en la
   * galería, no de portada ni de fondo.
   */
  soloGaleria?: boolean;
  /** Dónde está lo principal de la foto, de 0 (izquierda) a 100 (derecha): para no cortarlo al recortar en celular. */
  foco?: number;
}

/**
 * Cómo prefiere el dueño su página (bloque `opciones` "¿Cómo la prefieres?" + acción `elegir`):
 *   fotos          → sus fotos y, donde falten, fotos de uso libre de ambiente (con su crédito al pie).
 *   ilustraciones  → dibujos propios con los colores de su marca.
 *   colores        → solo sus colores y letras.
 */
export const ESTILOS_IMAGENES = ['fotos', 'ilustraciones', 'colores'] as const;
export type EstiloImagenes = (typeof ESTILOS_IMAGENES)[number];

/** De dónde salió una foto de uso libre: se guarda para el crédito al pie de la página. */
export interface CreditoImagen {
  /** Título del archivo en el catálogo ("Wedding cake with roses"). */
  titulo: string;
  autor: string;
  licencia: string;
  licenciaUrl: string | null;
  /** Página del archivo en el catálogo (para "ver la fuente"). */
  fuenteUrl: string;
  catalogo: string;
}

/**
 * Imagen de ambiente (portada y fondos de sección). Nunca se presenta como producto o trabajo del negocio:
 * una foto ajena va solo de ambiente y la página dice al pie "Imágenes ilustrativas" con sus créditos.
 */
export interface ImagenAmbiente {
  /** Ruta propia "/f/<id>/<nombre>": la foto se copió a nuestros archivos (nada enlazado de otro sitio). */
  url: string;
  ancho: number;
  alto: number;
  alt: string;
  origen: 'libre';
  credito: CreditoImagen;
  /** Dónde está lo principal de la foto, de 0 (izquierda) a 100 (derecha). */
  foco?: number;
}

export interface ResenaLanding {
  autor: string;
  estrellas: number | null;
  texto: string;
  fecha: string | null;
  fuenteUrl: string | null;
}

export interface RedLanding {
  tipo: string;
  nombre: string;
  url: string;
  usuario: string | null;
}

export interface ContenidoLanding {
  versionEsquema: 1;
  /** Nombre que muestra la página. Opcional (las versiones viejas no lo traen). */
  nombre?: string;
  /** true si el dueño aún no le pone nombre y `nombre` es provisional (lo que vende). */
  nombreProvisional?: boolean;
  variante: VarianteLanding;
  /** Lo que el dueño pidió para el estilo al rehacer ("más oscura"): se guarda para conservarlo. Sin él, clara. */
  tema?: 'claro' | 'oscuro';
  /**
   * Familia de composición: la que pidió ("más elegante" → empresa), otra al rehacer sin comentario, o la que sugiere
   * su marca en giros sin familia propia. Sin ella, la que toca por su giro.
   */
  estilo?: 'calido' | 'creativo' | 'oficio' | 'empresa' | 'industrial' | 'tienda';
  seo: { titulo: string; descripcion: string };
  heroe: {
    etiqueta: string | null;
    titular: string;
    subtitulo: string;
    ctaPrincipal: string;
    ctaSecundario: string | null;
  };
  queHacemos: {
    titulo: string;
    introduccion: string;
    puntos: { titulo: string; descripcion: string; icono: IconoBloque }[];
  };
  oferta: {
    titulo: string;
    subtitulo: string | null;
    items: {
      nombre: string;
      descripcion: string;
      precioConfirmado: string | null;
      etiqueta: string | null;
    }[];
  };
  cotizador: {
    activo: boolean;
    tipo: TipoCotizador;
    titulo: string;
    subtitulo: string;
    /** true ÚNICAMENTE si existen precios confirmados por el dueño o publicados. */
    mostrarEstimado: boolean;
    campos: {
      id: string;
      etiqueta: string;
      /** Cómo aparece el dato en el mensaje ("Personas"). Opcional: las versiones viejas no lo traen. */
      etiquetaCorta?: string | null;
      tipoCampo: 'opciones' | 'texto' | 'numero' | 'fecha';
      opciones: { etiqueta: string; valor: string; precioConfirmadoNumero: number | null }[];
      placeholder: string | null;
      requerido: boolean;
    }[];
    textoBoton: string;
    prefijoMensaje: string;
  };
  fotos: FotoLanding[];
  resenas: {
    calificacion: number | null;
    total: number | null;
    fuenteUrl: string | null;
    items: ResenaLanding[];
  };
  preguntasFrecuentes: {
    mostrar: boolean;
    titulo: string;
    items: { pregunta: string; respuesta: string }[];
  };
  contacto: {
    titulo: string;
    textoInvitacion: string;
    mostrarMapa: boolean;
    direccion: string | null;
    urlMapa: string | null;
    horario: string[];
    telefono: string | null;
    correo: string | null;
    whatsapp: string | null;
    mensajeWhatsappGeneral: string;
    redes: RedLanding[];
  };
  avisoPrivacidad: {
    titulo: string;
    notaBorrador: string;
    parrafos: string[];
  };
  seccionesOcultas: string[];
  /** Imagen para compartir la página en redes y WhatsApp (ruta propia "/f/…"). Opcional. */
  imagenCompartir?: string | null;
  /** Se armó sin IA (la IA falló o se acabó el tiempo): solo con datos confirmados. Opcional. */
  armadoSinIA?: boolean;
  /**
   * Estilo con que se dibujó (D5). Ausente en las páginas de antes: se dibujan como "colores" (o con su foto si
   * traen fotos del negocio).
   */
  estiloImagenes?: EstiloImagenes;
  /** true si el estilo lo eligió el dueño (se respeta al rehacer); si no, al rehacer se vuelve a usar lo mejor que haya. */
  estiloElegido?: boolean;
  /** Fotos de uso libre de ambiente (portada y fondos de sección), con su crédito. Ausente = ninguna. */
  ambiente?: ImagenAmbiente[];
  generadoEn: string;
}

/** ¿Parece un contenido de landing guardado (de cualquier versión)? */
export function esContenidoLanding(x: unknown): x is ContenidoLanding {
  if (!x || typeof x !== 'object') return false;
  const o = x as Record<string, unknown>;
  return Boolean(o.seo && o.heroe && o.queHacemos && o.cotizador && o.contacto && o.avisoPrivacidad);
}

/* ═══════════════════════════ Liga única (P1) ═══════════════════════════ */

export const EsquemaLigaUnicaIA = z.object({
  subtitulo: z.string().min(4).max(140),
  etiquetaPrincipal: z.string().min(2).max(50),
  notaPie: z.string().max(120).nullable(),
});

export type LigaUnicaIA = z.infer<typeof EsquemaLigaUnicaIA>;

export interface EnlaceLigaUnica {
  etiqueta: string;
  descripcion: string | null;
  url: string;
  tipo: 'pagina' | 'whatsapp' | 'instagram' | 'facebook' | 'tiktok' | 'youtube' | 'linkedin' | 'x' | 'pinterest' | 'google_maps' | 'marketplace' | 'telefono' | 'correo' | 'otro';
  destacado?: boolean;
}

export interface ContenidoLigaUnica {
  versionEsquema: 1;
  nombre: string;
  subtitulo: string;
  ciudad: string | null;
  enlaces: EnlaceLigaUnica[];
  notaPie: string | null;
  /**
   * Estilo de las imágenes (D5), el mismo que eligió para su página. Ausente (ligas de antes): portada ilustrada con
   * sus colores.
   */
  estiloImagenes?: EstiloImagenes;
  /** Foto de portada (la misma de su página). `credito` solo si es una foto de uso libre (va al pie). */
  portada?: { url: string; alt: string; ancho: number | null; alto: number | null; credito: CreditoImagen | null; foco?: number } | null;
  generadoEn: string;
}

/* ═══════════════════════════ Dominios (P1) ═══════════════════════════ */

export const EsquemaDominiosIA = z.object({
  candidatos: z
    .array(
      z.object({
        dominio: z.string().min(4).max(80),
        razon: z.string().min(6).max(140),
      }),
    )
    .min(5)
    .max(10),
  consejoRegistro: z.string().min(10).max(240),
});

export interface SugerenciaDominio {
  dominio: string;
  estado: 'ocupado' | 'parece_libre' | 'no_pude_confirmar';
  razon: string;
  fuenteUrl: string | null;
  consultadoEn: string;
}

export interface ContenidoDominios {
  versionEsquema: 1;
  /** El dominio que el dueño dijo que ya es suyo (`perfil.notas.dominio_propio`): no se sugiere otro. */
  propio?: string | null;
  sugerencias: SugerenciaDominio[];
  todosEvaluados: SugerenciaDominio[];
  consejoRegistro: string;
  generadoEn: string;
}

/* ═══════════════════════════ Clasificador de giro / variante ═══════════════════════════ */

/**
 * Frases con que cualquier servicio describe su trato ("atención personalizada", "entrenamiento personalizado",
 * "soluciones a la medida"): no vuelven al negocio uno de hecho a pedido ni le dan derecho a prometer "lo hacemos
 * según lo que pidas". Sirve con y sin acentos.
 */
const TRATO_A_LA_MEDIDA =
  /\b(?:(?:atenci[oó]n|servicios?|trato|soluciones|cotizaci[oó]n(?:es)?|software|sistemas?|aplicaciones|desarrollos?|seguimiento|acompa[nñ]amiento|estrategias?|experiencias?)|(?:planes?|clases?|cursos?|rutinas?|entrenamientos?|tratamientos?|terapias?|programas?|asesor[ií]as?|consultas?|sesiones|capacitaci[oó]n(?:es)?|dietas?)(?:\s+(?!personaliz)[^\s,.;:]+){0,3}?)\s+(?:(?:muy|totalmente|completamente|100\s*%)\s+)?(?:personalizad[oa]s?|a\s+(?:la\s+|tu\s+|su\s+)?medida)/g;

/** El texto sin esas frases de trato, para decidir si de verdad hace cosas a pedido. */
export function sinTratoALaMedida(texto: string): string {
  return texto.replace(TRATO_A_LA_MEDIDA, ' ');
}

/** Hace cosas a pedido: "a pedido", "bajo pedido", "a la medida", "personalizadas" (no "para pedidos" ni "a medida que"). */
export const HECHO_A_PEDIDO = /personaliz|\b(?:a|sobre|bajo)\s+pedido|\ba\s+(?:la\s+|tu\s+)?medida\b(?!\s+que)/;

/** Comida que se prepara y se vende (también tamales, tacos, antojitos, pizza…): página cálida y pedidos. */
const ALIMENTOS =
  /pastel|reposter|panader|postre|cupcake|gallet|comida(?!\s+para\s+(?:perros?|gatos?|mascotas))|restauran|taquer|cafeter|banquete|catering|tamal|\btacos?\b|antojit|\btortas?\b|tortiller|guisad|pozole|birria|barbacoa|carnitas|\bpan\b|gordita|quesadill|tlayud|\bmole\b|empanad|pizza|hamburgues|sushi|marisc|marisq|\bfonda\b|cocina\s+econ[oó]mica|loncher|cenadur|helader|paleter[ií]a|\bnieves?\b|aguas?\s+frescas?|(?<!color\s)\bcaf[eé](?![a-zñ])/;

/** "Cursos de repostería", "Clases de guitarra", "Escuela de manejo": se enseña eso, no se vende ni se fabrica. */
const CLASES_DE = /\b(?:cursos?|clases?|diplomados?|escuela|academia)\s+(?:de|en)\s+(?:[^\s,.;:]+\s+){0,2}?[^\s,.;:]+/g;
const ENSENA = /\b(?:cursos?|clases?|diplomados?|escuela|academia)\s+(?:de|en)\s/;

/** Servicios profesionales que no siempre son para empresas: "agencia de viajes" o "de autos" no lo son. */
const PROFESIONALES =
  /consultor(?!io)|asesor|despacho|agencia(?!\s+de\s+(?:viajes?|autos?|modelos|edecanes|seguros|colocaci))|contab|abogad|arquitect|ingenier|capacitaci|software|b2b/;

export function detectarVarianteYCotizador(negocio: FilaNegocio): {
  variante: VarianteLanding;
  tipoCotizador: TipoCotizador;
} {
  const completo = `${negocio.giro ?? ''} ${negocio.frase ?? ''} ${negocio.perfil.queVende ?? ''}`.toLowerCase();
  const ensena = ENSENA.test(completo);
  // Lo que enseña no cuenta como lo que vende ("Pastelería y cursos de repostería" sigue siendo pastelería).
  const texto = completo.replace(CLASES_DE, ' ');

  if (ALIMENTOS.test(texto)) {
    return {
      variante: 'local_alimentos',
      tipoCotizador: /pastel|reposter|postre|cupcake|tarta/.test(texto) ? 'pasteleria' : 'general',
    };
  }

  // Límites de palabra: "entorno" o "retorno de inversión" no son un torno, ni "para pedidos" es "a pedido".
  if (/impresi[oó]n\s*3d|\b3d\b|carpinter|herrer[ií]a|\bherreros?\b|bordad|serigraf|sublimaci/.test(texto) || HECHO_A_PEDIDO.test(sinTratoALaMedida(texto))) {
    return { variante: 'a_pedido', tipoCotizador: 'hecho_a_pedido' };
  }

  // "Maquillaje" no es maquila ni "Herrera" (apellido) es una herrería.
  if (/maquil(?!l)|manufactur|f[aá]brica|taller\s+industrial|inyecci[oó]n\s+de\s+(?:pl[aá]stico|aluminio|metal|zamak)|por\s+inyecci[oó]n|\bmoldeo\b|\bcnc\b|\btornos?\b|torner[ií]a|empaque|envase|mayoreo/.test(texto)) {
    return { variante: 'manufactura', tipoCotizador: 'manufactura' };
  }

  // Si el dueño dijo que atiende a personas, una abogada familiar o un contador de personas físicas no hablan de "tu empresa".
  if (negocio.cliente === 'empresas' || (negocio.cliente !== 'personas' && PROFESIONALES.test(texto))) {
    return { variante: 'servicios_b2b', tipoCotizador: 'servicio_empresas' };
  }

  // Quien arregla ropa o calzado da un servicio: no es una tienda ("Arreglos de ropa", "Reparación de calzado").
  const arregla = /arregl|compostur|reparaci|\brepar(?:o|amos)\b|costurer/.test(texto);
  if (
    (negocio.tipo === 'en_linea' && !ensena) ||
    (!arregla && /guitarr|tienda|e-?commerce|env[ií]o|ropa|calzado|joyer|accesorios|instrumento|cat[aá]logo/.test(texto))
  ) {
    return { variante: 'tienda_online', tipoCotizador: 'producto_online' };
  }

  return { variante: 'general', tipoCotizador: 'general' };
}
