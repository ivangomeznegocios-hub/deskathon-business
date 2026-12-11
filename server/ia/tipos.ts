/**
 * IA · firmas. Todo el proyecto habla con Claude SOLO a través de `server/ia`.
 * El carril B implementa la versión real (server/ia/real.ts). Nadie más importa el SDK de Anthropic.
 *
 * Sin llave (o con IA_SIMULADA=1) corre el simulador: usa `simulado` si lo pasas,
 * o inventa un valor con la forma del esquema. Así puedes probar tu flujo sin gastar.
 */
import type { z } from 'zod';

export type RolIA =
  /** Opus 5.5, ágil. Plática y decisiones de la Gerenta. */
  | 'gerenta'
  /** Sonnet 5.5. Leer la web y revisar. */
  | 'revisora'
  /** Opus 5.5, esfuerzo alto. Construir entregables. */
  | 'constructora'
  /** Opus 5.5, esfuerzo bajo. Mini-chat de cada hormiguita. */
  | 'platica'
  /** Opus 5.5, esfuerzo alto. Decide si un entregable quedó bien. */
  | 'inspectora'
  /** Haiku 5.5. Frases de avance y clasificaciones chicas. */
  | 'rapida';

export type Esfuerzo = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

/** Lo que se le manda al modelo. */
export type ParteIA =
  | { tipo: 'texto'; texto: string }
  | { tipo: 'imagen'; bytes: Uint8Array; mime: string }
  | { tipo: 'documento'; bytes: Uint8Array; mime: 'application/pdf'; nombre?: string };

/** Mensaje de la API tal cual. Se guarda SIN editar para conservar el hilo. */
export interface MensajeIA {
  role: 'user' | 'assistant';
  content: unknown;
}

export type ResultadoHerramienta =
  | string
  | ParteIA[]
  /** `detener: true` termina el turno del agente después de este paso. */
  | { contenido: string | ParteIA[]; detener?: boolean };

export interface HerramientaIA<E = any> {
  /** snake_case, en español: "guardar_hallazgo". */
  nombre: string;
  /** Qué hace y CUÁNDO usarla. */
  descripcion: string;
  entrada: z.ZodType<E>;
  /** Si lanza un Error, su mensaje se le devuelve al modelo como error de la herramienta (puede corregir y reintentar). */
  ejecutar(entrada: E): Promise<ResultadoHerramienta>;
}

export interface FuenteWeb {
  url: string;
  titulo: string | null;
}

export interface UsoIA {
  modelo: string;
  entrada: number;
  salida: number;
  cacheLectura: number;
  cacheEscritura: number;
  busquedas: number;
  dolares: number;
  ms: number;
}

export interface OpcionesAgente {
  rol: RolIA;
  sistema: string;
  /** Historial previo tal cual lo devolvió una corrida anterior (`mensajes`). */
  historial?: MensajeIA[];
  /** Lo nuevo de este turno. */
  entrada: string | ParteIA[];
  herramientas?: HerramientaIA[];
  /** Búsqueda y lectura web de Anthropic. Número = tope de usos. Sin la clave, apagado. */
  web?: { buscar?: number; leer?: number; dominios?: string[] };
  /** Tope de vueltas modelo→herramientas. Por defecto 12. */
  maxPasos?: number;
  maxTokens?: number;
  esfuerzo?: Esfuerzo;
  /** Hora límite (epoch ms). El agente se detiene antes con lo que lleve. */
  limite?: number;
  /** Para la bitácora de costo: "revisar:marca". */
  etiqueta?: string;
  /**
   * Se llama por cada fuente web que el modelo SÍ leyó (resultados de búsqueda y páginas leídas),
   * ANTES de ejecutar las herramientas de ese mismo paso. Sirve para validar evidencias.
   */
  alFuente?(f: FuenteWeb): void;
  /** Avance en vivo: qué está buscando o leyendo, para frases humanas. */
  alAvance?(a: { tipo: 'busqueda' | 'lectura' | 'herramienta' | 'texto'; detalle: string }): void;
  /**
   * Solo en modo simulado: guion que puede llamar tus herramientas y devuelve el texto final.
   * `usar('guardar_hallazgo', {...})` ejecuta la herramienta real con esa entrada.
   */
  simulado?(usar: (nombre: string, entrada: unknown) => Promise<unknown>): Promise<string>;
}

export interface ResultadoAgente {
  /** Texto final del modelo en este turno. */
  texto: string;
  /** Historial completo (previo + este turno). Guárdalo tal cual para el siguiente turno. */
  mensajes: MensajeIA[];
  paro: 'fin' | 'detenido' | 'max_pasos' | 'limite' | 'rechazo' | 'max_tokens';
  fuentes: FuenteWeb[];
  uso: UsoIA;
}

export interface OpcionesEstructurado<T> {
  rol: RolIA;
  sistema: string;
  entrada: string | ParteIA[];
  /** Esquema zod de la respuesta. Evita uniones raras y recursión. */
  esquema: z.ZodType<T>;
  esfuerzo?: Esfuerzo;
  maxTokens?: number;
  limite?: number;
  etiqueta?: string;
  /** Solo en modo simulado: lo que debe devolver. */
  simulado?: T | (() => T | Promise<T>);
}

export interface OpcionesJuicio {
  /** Qué debe cumplir el entregable, punto por punto. */
  rubrica: string;
  /** El entregable: texto e imágenes (vista previa). */
  material: string | ParteIA[];
  limite?: number;
  etiqueta?: string;
  simulado?: Pick<Veredicto, 'aprobado' | 'calificacion' | 'correcciones'>;
}

export interface Veredicto {
  aprobado: boolean;
  /** 0–10. */
  calificacion: number;
  /** Qué corregir, concreto y accionable. Vacío si aprobó. */
  correcciones: string[];
  uso: UsoIA;
}

export interface IA {
  modo: 'real' | 'simulada';
  /** Agente con herramientas: piensa, usa herramientas, repite, hasta terminar. */
  correrAgente(o: OpcionesAgente): Promise<ResultadoAgente>;
  /** Una respuesta con forma fija (JSON validado contra el esquema). */
  generarEstructurado<T>(o: OpcionesEstructurado<T>): Promise<{ dato: T; uso: UsoIA }>;
  /** La Inspectora: aprueba o lista correcciones según la rúbrica. */
  juzgar(o: OpcionesJuicio): Promise<Veredicto>;
}

export const USO_CERO: UsoIA = { modelo: 'simulado', entrada: 0, salida: 0, cacheLectura: 0, cacheEscritura: 0, busquedas: 0, dolares: 0, ms: 0 };

export function texto(t: string): ParteIA {
  return { tipo: 'texto', texto: t };
}

export function imagen(bytes: Uint8Array, mime: string): ParteIA {
  return { tipo: 'imagen', bytes, mime };
}
