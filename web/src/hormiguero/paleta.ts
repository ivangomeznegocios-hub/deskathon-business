/**
 * PALETA DEL HORMIGUERO · valores del documento visual §6 (los mismos de tokens.css) más los
 * tonos de apoyo para sombrear el pixel art. No cambies los del documento.
 */
import type { ClaveHormiga } from '../../../shared/contrato';

export const MUNDO = {
  cielo: '#CFEFFF',
  nube: '#FFFFFF',
  nubeSombra: '#E3F5FF',
  sol: '#FFE08A',
  solBrillo: '#FFF3C4',
  pasto: '#6BCB5B',
  pastoSombra: '#4DA344',
  pastoBrillo: '#8EDB7E',
  monticulo: '#C48B56',
  monticuloSombra: '#A8703F',
  monticuloBrillo: '#D9A46F',
  tierra: ['#B87D4B', '#9A6338', '#7B4B2A'],
  tunel: ['#7A4E2D', '#633C20', '#4E2D16'],
  /** Grumos y piedritas de cada estrato. */
  tierraClara: ['#C68D5A', '#A86F42', '#895632'],
  tierraOscura: ['#A46D3E', '#87552D', '#6A3F22'],
  camaraIluminada: '#FFF8EE',
  camaraApagada: '#5B3820',
  arena: '#EBCB97',
  arenaSombra: '#D9B27A',
  neutro: '#8C8079',
  neutroClaro: '#A69B94',
  madera: '#A0662F',
  maderaOscura: '#6E4220',
  maderaClara: '#C98A4B',
  roca: '#8F8378',
  rocaClara: '#B3A79B',
  raiz: '#8A5A33',
} as const;

export const SEMAFORO = {
  verde: '#16A34A',
  ambar: '#D97706',
  rojo: '#DC2626',
  gris: '#94A3B8',
  azulSuave: '#5BA4E6',
  dorado: '#F5B70A',
} as const;

export const TEXTO = '#231F20';

export interface TonosAcento {
  base: string;
  oscuro: string;
  claro: string;
}

/** Color de acento de cada hormiguita (documento visual §3) con su sombra y su brillo. */
export const ACENTO: Record<ClaveHormiga, TonosAcento> = {
  gerenta: { base: '#F59E0B', oscuro: '#B45309', claro: '#FCD34D' },
  marca: { base: '#EC4899', oscuro: '#9D174D', claro: '#F9A8D4' },
  redes: { base: '#8B5CF6', oscuro: '#5B21B6', claro: '#C4B5FD' },
  visibilidad: { base: '#0EA5E9', oscuro: '#0369A1', claro: '#7DD3FC' },
  publicidad: { base: '#F97316', oscuro: '#C2410C', claro: '#FDBA74' },
  infraestructura: { base: '#10B981', oscuro: '#047857', claro: '#6EE7B7' },
};

/** Cuerpo base de la hormiga (igual para todas). */
export const CUERPO = {
  contorno: '#2A160E',
  cuerpo: '#6E3A24',
  brillo: '#A5603D',
  patasLejos: '#4A2516',
  ojo: '#FFFFFF',
  pupila: '#1A0D08',
  chapeta: '#F28B82',
} as const;

/** Tonos neutros para herramientas y accesorios. */
export const APOYO = {
  blanco: '#FFFFFF',
  hueso: '#F4EFE6',
  gris: '#9CA3AF',
  grisOscuro: '#4B5563',
  grisClaro: '#E5E7EB',
  negro: '#1F2937',
  rojo: '#E0393B',
  amarillo: '#FACC15',
  madera: '#A0662F',
  maderaOscura: '#6E4220',
  ladrillo: '#B9502F',
  ladrilloOscuro: '#7F3320',
  vidrio: '#BFE6FF',
  cafe: '#6B3B1F',
  papel: '#FFFDF5',
  dorado: '#F5B70A',
} as const;
