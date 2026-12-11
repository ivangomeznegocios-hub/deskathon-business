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
  etiqueta: z.string().min(1).max(60),
  valor: z.string().min(1).max(60),
  /** Solo se rellena si el precio fue confirmado por el dueño o en su lista; si no, null. */
  precioConfirmadoNumero: z.number().positive().nullable(),
});

export const EsquemaCampoCotizador = z.object({
  id: z.string().min(1).max(32),
  etiqueta: z.string().min(1).max(80),
  tipoCampo: z.enum(['opciones', 'texto', 'numero', 'fecha']),
  opciones: z.array(EsquemaOpcionCotizador).max(8),
  placeholder: z.string().max(80).nullable(),
  requerido: z.boolean(),
});

export const EsquemaLandingIA = z.object({
  variante: z.enum(VARIANTES_LANDING),
  seo: z.object({
    titulo: z.string().min(3).max(75),
    descripcion: z.string().min(10).max(170),
  }),
  heroe: z.object({
    etiqueta: z.string().max(50).nullable(),
    titular: z.string().min(4).max(95),
    subtitulo: z.string().min(10).max(220),
    ctaPrincipal: z.string().min(2).max(40),
    ctaSecundario: z.string().max(40).nullable(),
  }),
  queHacemos: z.object({
    titulo: z.string().min(2).max(60),
    introduccion: z.string().min(10).max(260),
    puntos: z
      .array(
        z.object({
          titulo: z.string().min(2).max(60),
          descripcion: z.string().min(6).max(170),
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
          nombre: z.string().min(2).max(70),
          descripcion: z.string().min(4).max(190),
          precioConfirmado: z.string().max(40).nullable(),
          etiqueta: z.string().max(30).nullable(),
        }),
      )
      .min(1)
      .max(8),
  }),
  cotizador: z.object({
    activo: z.boolean(),
    tipo: z.enum(TIPOS_COTIZADOR),
    titulo: z.string().min(2).max(75),
    subtitulo: z.string().min(6).max(200),
    campos: z.array(EsquemaCampoCotizador).min(2).max(5),
    textoBoton: z.string().min(3).max(50),
    prefijoMensaje: z.string().min(5).max(140),
  }),
  preguntasFrecuentes: z.object({
    mostrar: z.boolean(),
    titulo: z.string().min(2).max(60),
    items: z
      .array(
        z.object({
          pregunta: z.string().min(5).max(120),
          respuesta: z.string().min(8).max(320),
        }),
      )
      .max(6),
  }),
  contacto: z.object({
    titulo: z.string().min(2).max(60),
    textoInvitacion: z.string().min(6).max(200),
    mensajeWhatsappGeneral: z.string().min(5).max(160),
  }),
  seccionesOcultas: z.array(z.enum(['cotizador', 'preguntas', 'resenas', 'mapa', 'galeria', 'redes'])),
});

export type LandingIA = z.infer<typeof EsquemaLandingIA>;

/* ═══════════════════════════ Contenido completo (guardado en DB y usado al dibujar) ═══════════════════════════ */

export interface FotoLanding {
  archivoId: string;
  url: string;
  alt: string;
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
  variante: VarianteLanding;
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
  generadoEn: string;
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
  sugerencias: SugerenciaDominio[];
  todosEvaluados: SugerenciaDominio[];
  consejoRegistro: string;
  generadoEn: string;
}

/* ═══════════════════════════ Clasificador de giro / variante ═══════════════════════════ */

export function detectarVarianteYCotizador(negocio: FilaNegocio): {
  variante: VarianteLanding;
  tipoCotizador: TipoCotizador;
} {
  const texto = `${negocio.giro ?? ''} ${negocio.frase ?? ''} ${negocio.perfil.queVende ?? ''}`.toLowerCase();

  if (/pastel|reposter|panader|postre|cupcake|gallet|comida|restauran|taquer|cafeter|banquete|catering/.test(texto)) {
    return {
      variante: 'local_alimentos',
      tipoCotizador: /pastel|reposter|postre|cupcake|tarta/.test(texto) ? 'pasteleria' : 'general',
    };
  }

  if (/impresi[oó]n\s*3d|3d|personalizad|a\s*pedido|a\s*medida|carpinter|herrer|bordad|serigraf|sublimaci/.test(texto)) {
    return { variante: 'a_pedido', tipoCotizador: 'hecho_a_pedido' };
  }

  if (/maquil|manufactur|f[aá]brica|taller\s+industrial|inyecci[oó]n|cnc|torno|empaque|envase|mayoreo/.test(texto)) {
    return { variante: 'manufactura', tipoCotizador: 'manufactura' };
  }

  if (
    negocio.cliente === 'empresas' ||
    /consultor|asesor|despacho|agencia|contab|abogad|arquitect|ingenier|capacitaci|software|b2b/.test(texto)
  ) {
    return { variante: 'servicios_b2b', tipoCotizador: 'servicio_empresas' };
  }

  if (
    negocio.tipo === 'en_linea' ||
    /guitarr|tienda|e-?commerce|env[ií]o|ropa|calzado|joyer|accesorios|instrumento|cat[aá]logo/.test(texto)
  ) {
    return { variante: 'tienda_online', tipoCotizador: 'producto_online' };
  }

  return { variante: 'general', tipoCotizador: 'general' };
}
