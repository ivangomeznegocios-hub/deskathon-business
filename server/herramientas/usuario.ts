/**
 * CARRIL C: este archivo es tuyo. Conserva la firma: la usa el carril F (usuario sugerido).
 * Mejor esfuerzo con páginas públicas. Si la red bloquea la consulta: "no_pude_confirmar".
 */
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

export async function revisarUsuario(red: RedConUsuario, usuario: string): Promise<EstadoUsuario> {
  const limpio = usuario.trim().replace(/^@/, '');
  return { red, usuario: limpio, estado: 'no_pude_confirmar', url: `${BASE[red]}${limpio}`, consultadoEn: new Date().toISOString() };
}
