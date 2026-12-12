/**
 * Lectura pública de direcciones web, con candados: tiempo máximo, tope de bytes, solo http(s),
 * nada de direcciones internas (ni directas ni por redirección) y sin lanzar excepciones hacia afuera.
 * Carril C.
 */
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { partesMx } from './texto';

/** Navegador común + nuestra firma (no nos hacemos pasar por buscadores ni saltamos bloqueos). */
export const AGENTE = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 DeskANT/1.0';

export interface Respuesta {
  ok: true;
  estado: number;
  /** Dirección final, después de redirecciones. */
  url: string;
  tipo: string | null;
  bytes: Uint8Array;
  /** Se cortó al llegar al tope de bytes. */
  truncado: boolean;
  /** Tamaño real si el servidor lo dijo; si no, los bytes leídos. */
  pesoBytes: number;
  ms: number;
  cabeceras: Headers;
  redirecciones: string[];
}

export interface Fallo {
  ok: false;
  motivo: 'direccion_invalida' | 'direccion_privada' | 'sin_respuesta' | 'tiempo' | 'demasiadas_redirecciones';
  detalle: string;
  ms: number;
}

export interface OpcionesTraer {
  tiempoMs?: number;
  /** Tope de bytes del cuerpo. Por defecto 3 MB. */
  maxBytes?: number;
  metodo?: 'GET' | 'HEAD' | 'POST';
  cabeceras?: Record<string, string>;
  cuerpo?: string;
  maxRedirecciones?: number;
  /** Solo pruebas: permite direcciones internas (servidores locales de prueba). */
  permitirInternas?: boolean;
}

/** "dulcelupita.mx" → "https://dulcelupita.mx/". null si no es una dirección web. */
export function normalizarDireccion(entrada: string | null | undefined): string | null {
  if (!entrada) return null;
  let t = entrada.trim().replace(/^<|>$/g, '');
  if (!t) return null;
  if (/^\/\//.test(t)) t = `https:${t}`;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(t)) t = `https://${t}`;
  try {
    const u = new URL(t);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (!u.hostname || !u.hostname.includes('.') && u.hostname !== 'localhost') return null;
    return u.toString();
  } catch {
    return null;
  }
}

function ipPrivada(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
    );
  }
  if (v === 6) {
    const s = ip.toLowerCase();
    if (s === '::1' || s === '::') return true;
    if (s.startsWith('fc') || s.startsWith('fd') || s.startsWith('fe80')) return true;
    const m = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(s);
    return m ? ipPrivada(m[1]) : false;
  }
  return true;
}

/**
 * ¿A dónde apunta la dirección? `publica` (internet), `privada` (la máquina o una red interna) o `lenta`
 * (el nombre no se resolvió a tiempo: no se abre, para no arriesgarse ni quedarse esperando).
 */
async function revisarDireccion(u: URL): Promise<'publica' | 'privada' | 'lenta'> {
  const host = u.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return 'privada';
  if (isIP(host)) return ipPrivada(host) ? 'privada' : 'publica';
  try {
    const ips = await conTope(lookup(host, { all: true }), 8_000, null);
    if (!ips) return 'lenta';
    return ips.length > 0 && ips.every((i) => !ipPrivada(i.address)) ? 'publica' : 'privada';
  } catch {
    // Si no resuelve, fetch fallará solo; no es una dirección interna.
    return 'publica';
  }
}

/** ¿La dirección apunta a internet público? (no a la máquina ni a redes internas). */
export async function esDireccionPublica(u: URL): Promise<boolean> {
  return (await revisarDireccion(u)) === 'publica';
}

async function leerCuerpo(r: Response, maxBytes: number): Promise<{ bytes: Uint8Array; truncado: boolean }> {
  if (!r.body) return { bytes: new Uint8Array(0), truncado: false };
  const lector = r.body.getReader();
  const trozos: Uint8Array[] = [];
  let total = 0;
  let truncado = false;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    if (!value) continue;
    if (total + value.byteLength > maxBytes) {
      trozos.push(value.subarray(0, maxBytes - total));
      total = maxBytes;
      truncado = true;
      await lector.cancel().catch(() => undefined);
      break;
    }
    trozos.push(value);
    total += value.byteLength;
  }
  const bytes = new Uint8Array(total);
  let i = 0;
  for (const t of trozos) {
    bytes.set(t, i);
    i += t.byteLength;
  }
  return { bytes, truncado };
}

/**
 * Baja una dirección pública. Nunca lanza y nunca se queda esperando: devuelve `Respuesta` o `Fallo`.
 * El tope es doble: la señal que corta la conexión y, por si la red se queda colgada sin avisar (pasó con
 * el servidor ocupado), un reloj aparte que contesta "no respondió a tiempo" pase lo que pase.
 */
export async function traer(url: string, o: OpcionesTraer = {}): Promise<Respuesta | Fallo> {
  const inicio = Date.now();
  const tiempoMs = o.tiempoMs ?? 15_000;
  const control = new AbortController();
  // Al vencer deja pasar una vuelta: si el servidor estuvo ocupado, la respuesta que ya llegó se aprovecha.
  const reloj = setTimeout(() => setImmediate(() => control.abort(new DOMException('Se acabó el tiempo.', 'TimeoutError'))), tiempoMs);
  try {
    const r = await conTope<Respuesta | Fallo | null>(traerConSenal(url, o, control.signal, inicio), tiempoMs + 2_000, null);
    if (r) return r;
    rastro('traer', url, 'tope duro', `${Date.now() - inicio} ms`);
    return { ok: false, motivo: 'tiempo', detalle: `No respondió en ${Math.round(tiempoMs / 1000)} s.`, ms: Date.now() - inicio };
  } finally {
    clearTimeout(reloj);
    // Si algo quedó pendiente (cabeceras o cuerpo), se suelta la conexión.
    control.abort();
  }
}

async function traerConSenal(url: string, o: OpcionesTraer, senal: AbortSignal, inicio: number): Promise<Respuesta | Fallo> {
  const tiempoMs = o.tiempoMs ?? 15_000;
  const maxBytes = o.maxBytes ?? 3_000_000;
  const redirecciones: string[] = [];
  let actual = normalizarDireccion(url);
  if (!actual) return { ok: false, motivo: 'direccion_invalida', detalle: `No es una dirección web: ${url}`, ms: 0 };
  try {
    for (let salto = 0; salto <= (o.maxRedirecciones ?? 6); salto++) {
      const u = new URL(actual);
      if (!o.permitirInternas) {
        const donde = await revisarDireccion(u);
        if (donde === 'privada') return { ok: false, motivo: 'direccion_privada', detalle: `${u.hostname} no es una dirección pública.`, ms: Date.now() - inicio };
        if (donde === 'lenta') return { ok: false, motivo: 'tiempo', detalle: `No encontramos el servidor de ${u.hostname} a tiempo.`, ms: Date.now() - inicio };
      }
      const r: Response = await fetch(actual, {
        method: o.metodo ?? 'GET',
        redirect: 'manual',
        signal: senal,
        body: o.cuerpo,
        headers: {
          'user-agent': AGENTE,
          'accept-language': 'es-MX,es;q=0.9,en;q=0.6',
          accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          ...(o.cabeceras ?? {}),
        },
      });
      const destino: string | null = r.headers.get('location');
      if (r.status >= 300 && r.status < 400 && destino) {
        await r.body?.cancel().catch(() => undefined);
        redirecciones.push(actual);
        actual = new URL(destino, actual).toString();
        continue;
      }
      const { bytes, truncado } = o.metodo === 'HEAD' ? { bytes: new Uint8Array(0), truncado: false } : await leerCuerpo(r, maxBytes);
      const declarado = Number(r.headers.get('content-length'));
      return {
        ok: true,
        estado: r.status,
        url: actual,
        tipo: r.headers.get('content-type'),
        bytes,
        truncado,
        pesoBytes: Number.isFinite(declarado) && declarado > 0 ? declarado : bytes.byteLength,
        ms: Date.now() - inicio,
        cabeceras: r.headers,
        redirecciones,
      };
    }
    return { ok: false, motivo: 'demasiadas_redirecciones', detalle: 'La dirección da demasiadas vueltas.', ms: Date.now() - inicio };
  } catch (e) {
    const err = e as Error & { cause?: { code?: string } };
    const tiempo = err.name === 'TimeoutError' || err.name === 'AbortError';
    return {
      ok: false,
      motivo: tiempo ? 'tiempo' : 'sin_respuesta',
      detalle: tiempo ? `No respondió en ${Math.round(tiempoMs / 1000)} s.` : `${err.cause?.code ?? err.message}`,
      ms: Date.now() - inicio,
    };
  }
}

/** Texto de la respuesta con su codificación (cabecera o <meta charset>), por defecto UTF-8. */
export function decodificar(r: Pick<Respuesta, 'bytes' | 'tipo'>): string {
  let etiqueta = /charset=["']?([\w-]+)/i.exec(r.tipo ?? '')?.[1];
  if (!etiqueta) {
    const cabeza = new TextDecoder('latin1').decode(r.bytes.subarray(0, 4096));
    etiqueta = /<meta[^>]+charset=["']?([\w-]+)/i.exec(cabeza)?.[1];
  }
  try {
    return new TextDecoder(etiqueta?.toLowerCase() || 'utf-8').decode(r.bytes);
  } catch {
    return new TextDecoder('utf-8').decode(r.bytes);
  }
}

/** Atajo: GET y JSON. null si falla o no es JSON. */
export async function traerJson<T = unknown>(url: string, o: OpcionesTraer = {}): Promise<{ estado: number; dato: T | null; url: string } | null> {
  const r = await traer(url, { ...o, cabeceras: { accept: 'application/json, application/rdap+json;q=0.9, */*;q=0.5', ...(o.cabeceras ?? {}) } });
  if (!r.ok) return null;
  try {
    return { estado: r.estado, dato: JSON.parse(decodificar(r)) as T, url: r.url };
  } catch {
    return { estado: r.estado, dato: null, url: r.url };
  }
}

/** Fecha corta en español para citas: "11 dic 2026". */
export function fechaCorta(d: Date | string = new Date()): string {
  const f = typeof d === 'string' ? new Date(d) : d;
  if (Number.isNaN(f.getTime())) return String(d);
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  // En la hora de México (el servidor corre en UTC).
  const { dia, mes, anio } = partesMx(f);
  return `${dia} ${meses[mes]} ${anio}`;
}

/**
 * Promesa con tope de tiempo: si no llega, devuelve `porDefecto` (no cancela la original).
 * Al vencer, deja pasar una vuelta más: si el servidor estuvo ocupado (dibujando imágenes, por ejemplo), la
 * respuesta pudo llegar justo antes y no se debe dar por perdida.
 */
export function conTope<T>(p: Promise<T>, ms: number, porDefecto: T): Promise<T> {
  return new Promise<T>((resolver) => {
    const t = setTimeout(() => setImmediate(() => resolver(porDefecto)), Math.max(0, ms));
    p.then(
      (v) => {
        clearTimeout(t);
        resolver(v);
      },
      () => {
        clearTimeout(t);
        resolver(porDefecto);
      },
    );
  });
}

/** Rastro de tiempos para diagnosticar lecturas lentas. Solo con DESKANT_RASTRO=1; nunca llega a la pantalla. */
export function rastro(...partes: unknown[]): void {
  if (process.env.DESKANT_RASTRO === '1') console.error(`[rastro ${new Date().toISOString().slice(11, 19)}]`, ...partes);
}
