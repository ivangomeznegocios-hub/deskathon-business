/**
 * Velocidad en celular con PageSpeed Insights (Google). Sin llave funciona solo si Google no limita;
 * con `PAGESPEED_API_KEY` (gratis, sin facturación) es estable. Si limita o falla → null.
 * Nunca lanza. Carril C.
 */
import { traerJson } from './red';

export interface MedicionVelocidad {
  /** Dirección que se midió (la final). */
  url: string;
  /** 0–100 en celular. */
  puntaje: number;
  /** Segundos hasta que se ve lo principal (LCP). */
  segundosCarga: number | null;
  /** Segundos hasta que aparece lo primero (FCP). */
  primerContenido: number | null;
  /** Peso total de la página con todo lo que baja, en KB. */
  pesoTotalKb: number | null;
  /** Captura de cómo se ve en celular (JPEG), si Google la mandó. */
  captura: Uint8Array | null;
  /** Para que el dueño abra la medición. */
  fuenteUrl: string;
  medidoEn: string;
}

export type ResultadoVelocidad = { ok: true; medicion: MedicionVelocidad } | { ok: false; motivo: 'limite' | 'fallo' | 'tiempo' | 'no_abre'; detalle: string };

const API = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed';

function llave(): string | null {
  return process.env.PAGESPEED_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim() || null;
}

/** Igual que `medir`, pero solo la medición o null. */
export async function medirVelocidad(url: string, o: { tiempoMs?: number } = {}): Promise<MedicionVelocidad | null> {
  const r = await medir(url, o);
  return r.ok ? r.medicion : null;
}

export async function medir(url: string, o: { tiempoMs?: number } = {}): Promise<ResultadoVelocidad> {
  const params = new URLSearchParams({ url, strategy: 'mobile', category: 'performance', locale: 'es' });
  const k = llave();
  if (k) params.set('key', k);
  const inicio = Date.now();
  const r = await traerJson<any>(`${API}?${params}`, { tiempoMs: o.tiempoMs ?? 70_000, maxBytes: 12_000_000 });
  if (!r) return { ok: false, motivo: Date.now() - inicio >= (o.tiempoMs ?? 70_000) - 500 ? 'tiempo' : 'fallo', detalle: 'PageSpeed no respondió.' };
  const j = r.dato;
  if (r.estado === 429 || j?.error?.code === 429) return { ok: false, motivo: 'limite', detalle: 'Google limitó las mediciones por hoy.' };
  if (r.estado >= 400 || !j?.lighthouseResult) {
    const msg: string = j?.error?.message ?? `estado ${r.estado}`;
    return { ok: false, motivo: /unable to resolve|failed_document_request|ERRORED_DOCUMENT_REQUEST|NO_FCP|DNS/i.test(msg) ? 'no_abre' : 'fallo', detalle: msg.slice(0, 200) };
  }
  const lr = j.lighthouseResult;
  const puntaje = lr.categories?.performance?.score;
  if (typeof puntaje !== 'number') return { ok: false, motivo: 'fallo', detalle: 'La medición no trajo calificación.' };
  const seg = (a: string) => {
    const v = lr.audits?.[a]?.numericValue;
    return typeof v === 'number' ? Math.round(v / 100) / 10 : null;
  };
  const peso = lr.audits?.['total-byte-weight']?.numericValue;
  let captura: Uint8Array | null = null;
  const datos: string | undefined = lr.audits?.['final-screenshot']?.details?.data;
  const m = datos ? /^data:image\/jpeg;base64,(.+)$/.exec(datos) : null;
  if (m) captura = new Uint8Array(Buffer.from(m[1], 'base64'));
  const final: string = lr.finalDisplayedUrl ?? lr.finalUrl ?? url;
  return {
    ok: true,
    medicion: {
      url: final,
      puntaje: Math.round(puntaje * 100),
      segundosCarga: seg('largest-contentful-paint'),
      primerContenido: seg('first-contentful-paint'),
      pesoTotalKb: typeof peso === 'number' ? Math.round(peso / 1024) : null,
      captura,
      fuenteUrl: `https://pagespeed.web.dev/analysis?url=${encodeURIComponent(url)}&form_factor=mobile`,
      medidoEn: new Date().toISOString(),
    },
  };
}
