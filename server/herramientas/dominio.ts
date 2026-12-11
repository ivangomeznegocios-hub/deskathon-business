/**
 * CARRIL C: este archivo es tuyo. Conserva la firma: la usan los carriles D (dominios) y F.
 * Consulta pública (RDAP/DNS). Nunca digas "libre" con certeza: "parece_libre".
 */
export interface EstadoDominio {
  dominio: string;
  estado: 'ocupado' | 'parece_libre' | 'no_pude_confirmar';
  /** Dónde se consultó, para la evidencia. */
  fuenteUrl: string | null;
  consultadoEn: string;
}

export async function revisarDominio(dominio: string): Promise<EstadoDominio> {
  return { dominio: dominio.trim().toLowerCase(), estado: 'no_pude_confirmar', fuenteUrl: null, consultadoEn: new Date().toISOString() };
}
