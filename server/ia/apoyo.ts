/**
 * Apoyos puros de la IA real (sin red): convertir entradas, herramientas, fuentes, texto y costo.
 * Carril B. Se prueban en server/ia/apoyo.test.ts.
 */
import jpeg from 'jpeg-js';
import { z } from 'zod';
import { FACTOR_CACHE_1H, FACTOR_CACHE_5M, PRECIO_BUSQUEDA, precioDe } from './modelos';
import type { FuenteWeb, HerramientaIA, ParteIA, ResultadoHerramienta, UsoIA } from './tipos';

/** Bloque de la API tal cual (se maneja como JSON: así se guarda y se reenvía sin editar). */
export type Bloque = Record<string, any>;

const MIMES_IMAGEN = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);
/** La API acepta hasta 5 MB por imagen (en base64). 3.6 MB en bytes deja margen. */
const MAX_BYTES_IMAGEN = 3_600_000;
const LADO_MAX = 1568;

export function aBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
}

function normalizarMime(mime: string): string {
  const m = mime.toLowerCase().split(';')[0].trim();
  return m === 'image/jpg' ? 'image/jpeg' : m;
}

/** Achica una foto JPEG pesada (las de celular suelen pasar de 5 MB). null si no se pudo. */
export function reducirJpeg(bytes: Uint8Array): Uint8Array | null {
  try {
    const img = jpeg.decode(bytes, { useTArray: true, maxResolutionInMP: 120, maxMemoryUsageInMB: 1024 });
    const escala = Math.min(1, LADO_MAX / Math.max(img.width, img.height));
    const ancho = Math.max(1, Math.round(img.width * escala));
    const alto = Math.max(1, Math.round(img.height * escala));
    const salida = new Uint8Array(ancho * alto * 4);
    // Promedio por caja: rápido y sin bordes dentados.
    for (let y = 0; y < alto; y++) {
      const y0 = Math.floor(y / escala);
      const y1 = Math.min(img.height, Math.max(y0 + 1, Math.floor((y + 1) / escala)));
      for (let x = 0; x < ancho; x++) {
        const x0 = Math.floor(x / escala);
        const x1 = Math.min(img.width, Math.max(x0 + 1, Math.floor((x + 1) / escala)));
        let r = 0, g = 0, b = 0, n = 0;
        for (let yy = y0; yy < y1; yy += 2) {
          for (let xx = x0; xx < x1; xx += 2) {
            const i = (yy * img.width + xx) * 4;
            r += img.data[i];
            g += img.data[i + 1];
            b += img.data[i + 2];
            n++;
          }
        }
        const o = (y * ancho + x) * 4;
        salida[o] = r / n;
        salida[o + 1] = g / n;
        salida[o + 2] = b / n;
        salida[o + 3] = 255;
      }
    }
    return new Uint8Array(jpeg.encode({ width: ancho, height: alto, data: salida }, 82).data);
  } catch {
    return null;
  }
}

function bloqueImagen(bytes: Uint8Array, mimeOriginal: string): Bloque {
  const mime = normalizarMime(mimeOriginal);
  if (!MIMES_IMAGEN.has(mime)) {
    return { type: 'text', text: `[Llegó una imagen en formato ${mime} que no se puede ver. Si hace falta, pide una captura en JPG o PNG.]` };
  }
  let datos = bytes;
  if (datos.byteLength > MAX_BYTES_IMAGEN) {
    const reducida = mime === 'image/jpeg' ? reducirJpeg(datos) : null;
    if (!reducida || reducida.byteLength > MAX_BYTES_IMAGEN) {
      return { type: 'text', text: '[Llegó una imagen demasiado pesada para verla. Si hace falta, pide una captura más ligera.]' };
    }
    datos = reducida;
  }
  return { type: 'image', source: { type: 'base64', media_type: mime, data: aBase64(datos) } };
}

/** ParteIA[] → bloques de contenido de la API. Nunca deja el contenido vacío. */
export function aBloques(entrada: string | ParteIA[]): Bloque[] {
  const partes: ParteIA[] = typeof entrada === 'string' ? [{ tipo: 'texto', texto: entrada }] : entrada;
  const bloques: Bloque[] = [];
  for (const p of partes) {
    if (p.tipo === 'texto') {
      if (p.texto?.trim()) bloques.push({ type: 'text', text: p.texto });
    } else if (p.tipo === 'imagen') {
      bloques.push(bloqueImagen(p.bytes, p.mime));
    } else if (p.tipo === 'documento') {
      bloques.push({
        type: 'document',
        source: { type: 'base64', media_type: 'application/pdf', data: aBase64(p.bytes) },
        ...(p.nombre ? { title: p.nombre } : {}),
      });
    }
  }
  if (bloques.length === 0) bloques.push({ type: 'text', text: '(sin contenido)' });
  return bloques;
}

/* ───────────── Herramientas propias ───────────── */

/** HerramientaIA (zod) → definición de herramienta de la API. */
export function aHerramientaApi(h: HerramientaIA): Bloque {
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(h.nombre)) {
    throw new Error(`La herramienta "${h.nombre}" necesita un nombre en snake_case (letras, números y guion bajo).`);
  }
  let esquema: Bloque;
  try {
    esquema = z.toJSONSchema(h.entrada, { io: 'input', unrepresentable: 'any' }) as Bloque;
  } catch (e) {
    throw new Error(`No pude convertir la entrada de la herramienta "${h.nombre}" a esquema: ${(e as Error).message}`);
  }
  delete esquema.$schema;
  if (esquema.type !== 'object') {
    throw new Error(`La entrada de la herramienta "${h.nombre}" debe ser un z.object({...}).`);
  }
  return { name: h.nombre, description: h.descripcion, input_schema: esquema };
}

/** Errores de zod en una línea clara para que el modelo corrija. */
export function explicarErrores(error: z.ZodError): string {
  return error.issues
    .slice(0, 8)
    .map((i) => `${i.path.length ? i.path.join('.') : '(entrada)'}: ${i.message}`)
    .join('; ');
}

/** Resultado de una herramienta → contenido de `tool_result` + si pidió detener. */
export function aResultado(r: ResultadoHerramienta): { contenido: string | Bloque[]; detener: boolean } {
  if (typeof r === 'string') return { contenido: r.trim() ? r : '(listo)', detener: false };
  if (Array.isArray(r)) return { contenido: aBloques(r), detener: false };
  if (r && typeof r === 'object' && 'contenido' in r) {
    const c = r.contenido;
    return { contenido: typeof c === 'string' ? (c.trim() ? c : '(listo)') : aBloques(c), detener: !!r.detener };
  }
  return { contenido: JSON.stringify(r ?? null), detener: false };
}

/* ───────────── Lectura de respuestas ───────────── */

/** Índice del último bloque `fallback` (si el servidor cambió de modelo a media respuesta). -1 si no hay. */
export function ultimoRespaldo(contenido: Bloque[]): number {
  let ultimo = -1;
  contenido.forEach((b, i) => {
    if (b?.type === 'fallback') ultimo = i;
  });
  return ultimo;
}

/** Lo que vale de la respuesta: lo que va después del último cambio de modelo. */
export function vigente(contenido: Bloque[]): Bloque[] {
  return contenido.slice(ultimoRespaldo(contenido) + 1);
}

/**
 * Texto final. Los bloques de texto seguidos se pegan sin separador (las citas parten una misma
 * frase en varios bloques); los grupos separados por otros bloques, con un salto de párrafo.
 */
export function textoDe(contenido: Bloque[]): string {
  const grupos: string[] = [];
  let enTexto = false;
  for (const b of vigente(contenido)) {
    if (b?.type === 'text' && typeof b.text === 'string') {
      if (enTexto) grupos[grupos.length - 1] += b.text;
      else grupos.push(b.text);
      enTexto = true;
    } else if (b?.type !== 'thinking' && b?.type !== 'redacted_thinking') {
      enTexto = false;
    }
  }
  return grupos.map((g) => g.trim()).filter(Boolean).join('\n\n');
}

export function usosDeHerramienta(contenido: Bloque[]): Bloque[] {
  return vigente(contenido).filter((b) => b?.type === 'tool_use');
}

/** Fuentes que el modelo SÍ leyó en esta respuesta: resultados de búsqueda y páginas leídas. */
export function fuentesDe(contenido: Bloque[]): FuenteWeb[] {
  const fuentes: FuenteWeb[] = [];
  for (const b of contenido) {
    if (b?.type === 'web_search_tool_result' && Array.isArray(b.content)) {
      for (const r of b.content) {
        if (r?.type === 'web_search_result' && typeof r.url === 'string') fuentes.push({ url: r.url, titulo: r.title ?? null });
      }
    } else if (b?.type === 'web_fetch_tool_result' && b.content?.type === 'web_fetch_result' && typeof b.content.url === 'string') {
      fuentes.push({ url: b.content.url, titulo: b.content.content?.title ?? null });
    }
  }
  return fuentes;
}

/** Qué está haciendo el modelo, para frases humanas en pantalla. null si no hay nada que contar. */
export function avanceDe(bloque: Bloque): { tipo: 'busqueda' | 'lectura' | 'texto'; detalle: string } | null {
  if (bloque?.type === 'server_tool_use') {
    if (bloque.name === 'web_search' && bloque.input?.query) return { tipo: 'busqueda', detalle: String(bloque.input.query) };
    if (bloque.name === 'web_fetch' && bloque.input?.url) return { tipo: 'lectura', detalle: String(bloque.input.url) };
    return null;
  }
  if (bloque?.type === 'text' && typeof bloque.text === 'string' && bloque.text.trim()) {
    return { tipo: 'texto', detalle: bloque.text.trim().slice(0, 280) };
  }
  return null;
}

/**
 * Prepara una respuesta para guardarla en el historial:
 *  - Quita bloques de pensamiento sin firma (quedan así si la respuesta se cortó por largo).
 *  - Si el servidor cambió de modelo a media respuesta, omite lo que la API pide omitir antes del
 *    último bloque `fallback` (pensamiento, llamadas a herramientas y búsquedas sin su resultado).
 * En cualquier otro caso el contenido se guarda exactamente como llegó.
 */
export function paraHistorial(contenido: Bloque[]): Bloque[] {
  const corte = ultimoRespaldo(contenido);
  const conResultado = new Set(
    contenido.filter((b) => typeof b?.tool_use_id === 'string' && b.type !== 'tool_result').map((b) => b.tool_use_id as string),
  );
  return contenido.filter((b, i) => {
    if ((b?.type === 'thinking' && !b.signature) || (b?.type === 'redacted_thinking' && !b.data)) return false;
    if (i >= corte) return true;
    if (b?.type === 'thinking' || b?.type === 'redacted_thinking' || b?.type === 'tool_use') return false;
    if (b?.type === 'server_tool_use' && !conResultado.has(b.id)) return false;
    return true;
  });
}

/* ───────────── Costo ───────────── */

export class Contador {
  private entrada = 0;
  private salida = 0;
  private cacheLectura = 0;
  private cacheEscritura = 0;
  private busquedas = 0;
  private dolares = 0;
  private readonly inicio = Date.now();
  constructor(public modelo: string) {}

  /** Suma el uso de una respuesta de la API (con sus intentos de respaldo, si los hubo). */
  sumar(respuesta: { model?: string; usage?: Bloque | null }): void {
    const u = respuesta.usage;
    if (!u) return;
    if (respuesta.model) this.modelo = respuesta.model;
    const rapido = u.speed === 'fast' ? 2 : 1;
    const partes: Bloque[] = Array.isArray(u.iterations) && u.iterations.length > 0 ? u.iterations : [u];
    for (const p of partes) {
      const precio = precioDe(String(p.model ?? respuesta.model ?? this.modelo));
      const entrada = Number(p.input_tokens ?? 0);
      const salida = Number(p.output_tokens ?? 0);
      const lectura = Number(p.cache_read_input_tokens ?? 0);
      const escritura = Number(p.cache_creation_input_tokens ?? 0);
      const unaHora = Number(p.cache_creation?.ephemeral_1h_input_tokens ?? 0);
      const cincoMin = Math.max(0, escritura - unaHora);
      this.entrada += entrada;
      this.salida += salida;
      this.cacheLectura += lectura;
      this.cacheEscritura += escritura;
      this.dolares +=
        (rapido *
          (entrada * precio.entrada +
            salida * precio.salida +
            lectura * precio.cacheLectura +
            cincoMin * precio.entrada * FACTOR_CACHE_5M +
            unaHora * precio.entrada * FACTOR_CACHE_1H)) /
        1_000_000;
    }
    const busquedas = Number(u.server_tool_use?.web_search_requests ?? 0);
    this.busquedas += busquedas;
    this.dolares += busquedas * PRECIO_BUSQUEDA;
  }

  get totalBusquedas(): number {
    return this.busquedas;
  }

  uso(): UsoIA {
    return {
      modelo: this.modelo,
      entrada: this.entrada,
      salida: this.salida,
      cacheLectura: this.cacheLectura,
      cacheEscritura: this.cacheEscritura,
      busquedas: this.busquedas,
      dolares: Math.round(this.dolares * 10_000) / 10_000,
      ms: Date.now() - this.inicio,
    };
  }
}

/** Saca el JSON de un texto (por si viene envuelto en ```json … ``` o con texto alrededor). */
export function extraerJson(texto: string): string {
  const t = texto.trim();
  const cerco = /```(?:json)?\s*([\s\S]*?)```/i.exec(t);
  if (cerco) return cerco[1].trim();
  const inicio = t.search(/[[{]/);
  if (inicio <= 0) return t;
  return t.slice(inicio);
}
