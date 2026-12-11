/**
 * CARRIL C: este archivo es tuyo. Conserva la firma: la usa el carril F (usuario sugerido).
 * Mejor esfuerzo con páginas públicas. Si la red bloquea la consulta: "no_pude_confirmar".
 *
 * Qué se puede saber sin iniciar sesión (probado el 11 dic 2026):
 *  - YouTube, X, LinkedIn (empresa) y Pinterest contestan distinto si el usuario existe o no.
 *  - Instagram, TikTok y Facebook muestran lo mismo a quien no inició sesión: sin Apify → 'no_pude_confirmar'.
 *    Con APIFY_TOKEN se consulta el perfil público con su lector (tarda ~10–30 s; llama en paralelo).
 * Nunca lanza.
 */
import { decodificar, traer } from './red';

export type RedConUsuario = 'instagram' | 'facebook' | 'tiktok' | 'youtube' | 'x' | 'pinterest' | 'linkedin';

export interface EstadoUsuario {
  red: RedConUsuario;
  usuario: string;
  estado: 'ocupado' | 'parece_libre' | 'no_pude_confirmar';
  url: string;
  consultadoEn: string;
}

const BASE: Record<RedConUsuario, string> = {
  instagram: 'https://www.instagram.com/',
  facebook: 'https://www.facebook.com/',
  tiktok: 'https://www.tiktok.com/@',
  youtube: 'https://www.youtube.com/@',
  x: 'https://x.com/',
  pinterest: 'https://www.pinterest.com/',
  linkedin: 'https://www.linkedin.com/company/',
};

/** Reglas de cada red para el nombre de usuario (largo y caracteres). */
const VALIDO: Record<RedConUsuario, RegExp> = {
  instagram: /^[a-z0-9._]{1,30}$/i,
  tiktok: /^[a-z0-9._]{2,24}$/i,
  facebook: /^[a-z0-9.]{5,50}$/i,
  youtube: /^[a-z0-9._-]{3,30}$/i,
  x: /^[a-z0-9_]{1,15}$/i,
  pinterest: /^[a-z0-9_]{3,30}$/i,
  linkedin: /^[a-z0-9-]{2,100}$/i,
};

export function usuarioValido(red: RedConUsuario, usuario: string): boolean {
  return VALIDO[red].test(usuario) && !/^[._]|[._]$|\.\./.test(usuario);
}

/** Interpreta la página pública de un perfil (puro; se prueba sin red). */
export function interpretarPerfilPublico(red: RedConUsuario, usuario: string, estadoHttp: number, html: string): EstadoUsuario['estado'] {
  const u = usuario.toLowerCase();
  const titulo = (/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '').toLowerCase();
  const ogTitulo = (/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["']/i.exec(html)?.[1] ?? /<meta[^>]+content=["']([^"']*)["'][^>]+property=["']og:title["']/i.exec(html)?.[1] ?? '').toLowerCase();
  switch (red) {
    case 'youtube':
      if (estadoHttp === 404) return 'parece_libre';
      if (estadoHttp === 200 && /<meta[^>]+property=["']og:(title|url)["']/i.test(html)) return 'ocupado';
      return 'no_pude_confirmar';
    case 'x':
      if (estadoHttp === 404) return 'parece_libre';
      if (estadoHttp === 200 && ogTitulo.includes(`(@${u})`)) return 'ocupado';
      return 'no_pude_confirmar';
    case 'linkedin':
      if (estadoHttp === 404) return 'parece_libre';
      if (estadoHttp === 200 && /\|\s*linkedin/i.test(titulo) && titulo.trim() !== 'linkedin') return 'ocupado';
      return 'no_pude_confirmar';
    case 'pinterest':
      if (estadoHttp === 404) return 'parece_libre';
      if (estadoHttp === 200 && (titulo.includes(`(${u})`) || ogTitulo.includes(`(${u})`))) return 'ocupado';
      if (estadoHttp === 200 && titulo.trim() === '' && !/og:title/i.test(html)) return 'parece_libre';
      return 'no_pude_confirmar';
    default:
      return 'no_pude_confirmar';
  }
}

async function conApify(red: 'instagram' | 'tiktok' | 'facebook', usuario: string): Promise<EstadoUsuario['estado']> {
  try {
    const { existePerfil } = await import('./apify');
    const r = await existePerfil(red, usuario);
    return r === true ? 'ocupado' : r === false ? 'parece_libre' : 'no_pude_confirmar';
  } catch {
    return 'no_pude_confirmar';
  }
}

export async function revisarUsuario(red: RedConUsuario, usuario: string): Promise<EstadoUsuario> {
  const limpio = usuario.trim().replace(/^@/, '');
  const url = `${BASE[red]}${limpio}`;
  const consultadoEn = new Date().toISOString();
  const res = (estado: EstadoUsuario['estado']): EstadoUsuario => ({ red, usuario: limpio, estado, url, consultadoEn: new Date().toISOString() });
  if (!limpio || !usuarioValido(red, limpio)) return { red, usuario: limpio, estado: 'no_pude_confirmar', url, consultadoEn };
  try {
    if (red === 'instagram' || red === 'tiktok' || red === 'facebook') {
      if (!process.env.APIFY_TOKEN?.trim()) return res('no_pude_confirmar');
      return res(await conApify(red, limpio));
    }
    const r = await traer(red === 'pinterest' ? `${url}/` : url, { tiempoMs: 10_000, maxBytes: 1_500_000 });
    if (!r.ok) return res('no_pude_confirmar');
    return res(interpretarPerfilPublico(red, limpio, r.estado, decodificar(r)));
  } catch {
    return res('no_pude_confirmar');
  }
}
