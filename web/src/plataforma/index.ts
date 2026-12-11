/**
 * ADAPTADOR DE PLATAFORMA · el resto de la interfaz no sabe si corre en la web o en el panel de Deska.
 *
 * En el panel de Deska NO existen: localStorage, cookies, <a download>, window.open, iframes propios,
 * alert/confirm, ni navegación. Por eso TODO eso pasa por aquí. Nunca los uses directo.
 *
 *   web    → `web.ts`   (navegador normal)
 *   deska  → `deska.ts` (panel de Deska: `window.deska`, ver https://deska.dev/docs/panel-sdk)
 *
 * Dueño: carril G (panel de Deska). La interfaz `Plataforma` no cambia: solo se agregan cosas opcionales.
 */
import { crearPanel, sdk } from './deska';
import { crearWeb } from './web';

declare const __ES_PANEL__: boolean;

export interface Plataforma {
  nombre: 'web' | 'deska';
  /** Origen del servidor. '' en la web (mismo origen); dirección completa en el panel. */
  origenApi: string;
  /** Abre un enlace externo (fuente, WhatsApp, landing publicada). */
  abrirEnlace(url: string): void;
  /** Guarda un archivo en el equipo del dueño. */
  guardarArchivo(contenido: Blob, nombre: string): Promise<void>;
  /** Copia al portapapeles. Devuelve false si no se pudo (muestra entonces el texto seleccionable). */
  copiar(texto: string): Promise<boolean>;
  /** Memoria local chica (id del negocio, borradores, modo tranquilo). */
  leer(clave: string): Promise<string | null>;
  guardar(clave: string, valor: string | null): Promise<void>;
  /**
   * Incrusta una página (la vista previa de la landing) dentro de `contenedor`.
   * Devuelve la función para quitarla, o null si aquí no se puede: en ese caso muestra
   * una imagen o un botón "Abrir vista previa" con `abrirEnlace`.
   *
   * En Deska la página incrustada se dibuja ENCIMA del panel, en el lugar del contenedor: no pongas nada
   * encima del contenedor mientras está puesta y quítala (llama la función) al cerrar la ficha.
   */
  incrustar(contenedor: HTMLElement, url: string): (() => void) | null;
  visible(): boolean;
  alCambiarVisibilidad(aviso: (visible: boolean) => void): () => void;
  /**
   * Opcional. Línea corta que Deska muestra bajo el nombre del panel (p. ej. "Dulce Lupita · 64/100").
   * Hasta 60 caracteres; en la web no hace nada.
   */
  ponerTitulo?(texto: string): void;
}

const ES_PANEL = typeof __ES_PANEL__ !== 'undefined' && __ES_PANEL__;
const ORIGEN_API = String(import.meta.env.VITE_API ?? '').replace(/\/$/, '');

/** En la compilación del panel la rama web desaparece (y con ella localStorage, window.open, iframes). */
export const plataforma: Plataforma = ES_PANEL ? crearPanel(ORIGEN_API) : sdk() ? crearPanel(ORIGEN_API) : crearWeb(ORIGEN_API);
