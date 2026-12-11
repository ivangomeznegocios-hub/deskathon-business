/**
 * IA real (Claude por la API de Anthropic).
 * ─────────────────────────────────────────────────────────────────────────────
 * CARRIL B: este archivo es tuyo. Reemplaza el cuerpo completo.
 * Es el ÚNICO lugar del proyecto (junto con lo que cuelgue de server/ia/) que importa @anthropic-ai/sdk.
 * Debe cumplir las firmas de ./tipos sin cambiarlas.
 */
import type { IA } from './tipos';

export function crearIAReal(): IA {
  throw new Error('La IA real todavía no está conectada (carril B). Usa IA_SIMULADA=1 mientras tanto.');
}
