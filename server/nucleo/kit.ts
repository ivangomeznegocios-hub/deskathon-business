/** Marca neutra: lo que se usa mientras no se sabe nada de la marca del negocio. Dueño: coordinador. */
import type { KitMarca } from '../tipos';

export function kitNeutro(nombre: string | null): KitMarca {
  return {
    nombre: nombre ?? 'Tu negocio',
    eslogan: null,
    colores: { primario: '#1F3A5F', secundario: '#F3EDE4', acento: '#D97706', fondo: '#FFFDF9', texto: '#231F20' },
    tipografias: { titulos: 'Plus Jakarta Sans', cuerpo: 'Plus Jakarta Sans' },
    logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
    voz: null,
    estiloVisual: null,
    origen: 'neutra',
  };
}

const NIVEL: Record<KitMarca['origen'], number> = { neutra: 0, detectada: 1, propuesta: 2, aprobada: 3 };

/** Mezcla un parche sobre el kit vigente sin perder lo que ya había. */
export function mezclarKit(base: KitMarca, parche: Partial<KitMarca> | undefined, origen?: KitMarca['origen']): KitMarca {
  if (!parche) return base;
  const nuevoOrigen = origen ?? parche.origen ?? base.origen;
  return {
    ...base,
    ...parche,
    colores: { ...base.colores, ...(parche.colores ?? {}) },
    tipografias: { ...base.tipografias, ...(parche.tipografias ?? {}) },
    logo: { ...base.logo, ...(parche.logo ?? {}) },
    voz: parche.voz === undefined ? base.voz : parche.voz,
    origen: NIVEL[nuevoOrigen] >= NIVEL[base.origen] ? nuevoOrigen : base.origen,
  };
}
