/**
 * Puerta única a la IA. Uso:
 *
 *   import { obtenerIA } from '../ia';
 *   const ia = obtenerIA();
 *   const { dato } = await ia.generarEstructurado({ rol: 'constructora', sistema, entrada, esquema });
 *
 * Dentro de una revisora o constructora usa `ctx.ia` (es lo mismo).
 */
import { crearIAReal } from './real';
import { iaSimulada } from './simulador';
import type { IA } from './tipos';

export * from './tipos';

let instancia: IA | null = null;

export function iaEsSimulada(): boolean {
  return process.env.IA_SIMULADA === '1' || !process.env.ANTHROPIC_API_KEY;
}

export function obtenerIA(): IA {
  if (!instancia) instancia = iaEsSimulada() ? iaSimulada : crearIAReal();
  return instancia;
}

/** Solo para pruebas. */
export function usarIA(ia: IA | null): void {
  instancia = ia;
}
