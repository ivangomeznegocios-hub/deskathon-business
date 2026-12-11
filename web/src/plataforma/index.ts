/**
 * ADAPTADOR DE PLATAFORMA · el resto de la interfaz no sabe si corre en la web o en el panel de Deska.
 *
 * En el panel de Deska NO existen: localStorage, cookies, <a download>, window.open, iframes propios,
 * alert/confirm, ni navegación. Por eso TODO eso pasa por aquí. Nunca los uses directo.
 *
 * Dueño: coordinador (carril G).
 */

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
   */
  incrustar(contenedor: HTMLElement, url: string): (() => void) | null;
  visible(): boolean;
  alCambiarVisibilidad(aviso: (visible: boolean) => void): () => void;
}

type Deska = Record<string, any>;

function deska(): Deska | null {
  return (globalThis as any).deska ?? null;
}

const ES_PANEL = typeof __ES_PANEL__ !== 'undefined' && __ES_PANEL__;
const ORIGEN_API = String(import.meta.env.VITE_API ?? '').replace(/\/$/, '');

const memoria = new Map<string, string>();

const web: Plataforma = {
  nombre: 'web',
  origenApi: ORIGEN_API,
  abrirEnlace(url) {
    window.open(url, '_blank', 'noopener,noreferrer');
  },
  async guardarArchivo(contenido, nombre) {
    const liga = URL.createObjectURL(contenido);
    const a = document.createElement('a');
    a.href = liga;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(liga), 30_000);
  },
  async copiar(texto) {
    try {
      await navigator.clipboard.writeText(texto);
      return true;
    } catch {
      return false;
    }
  },
  async leer(clave) {
    try {
      return window.localStorage.getItem(`deskant:${clave}`);
    } catch {
      return memoria.get(clave) ?? null;
    }
  },
  async guardar(clave, valor) {
    try {
      if (valor === null) window.localStorage.removeItem(`deskant:${clave}`);
      else window.localStorage.setItem(`deskant:${clave}`, valor);
    } catch {
      if (valor === null) memoria.delete(clave);
      else memoria.set(clave, valor);
    }
  },
  incrustar(contenedor, url) {
    const marco = document.createElement('iframe');
    marco.src = url;
    marco.title = 'Vista previa';
    marco.loading = 'lazy';
    marco.setAttribute('sandbox', 'allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox');
    marco.style.cssText = 'width:100%;height:100%;border:0;display:block;background:#fff';
    contenedor.appendChild(marco);
    return () => marco.remove();
  },
  visible: () => document.visibilityState !== 'hidden',
  alCambiarVisibilidad(aviso) {
    const oyente = () => aviso(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', oyente);
    return () => document.removeEventListener('visibilitychange', oyente);
  },
};

/** Panel de Deska: cada función prueba la capacidad y, si falta, cae a un respaldo que no truena. */
const panel: Plataforma = {
  nombre: 'deska',
  origenApi: ORIGEN_API,
  abrirEnlace(url) {
    try {
      const d = deska();
      if (d?.openUrl) void d.openUrl(url);
    } catch {
      /* sin permiso: no pasa nada */
    }
  },
  async guardarArchivo(contenido, nombre) {
    const d = deska();
    if (d?.files?.save) await d.files.save(contenido, nombre);
    else throw new Error('Aquí no se pueden guardar archivos.');
  },
  async copiar(texto) {
    try {
      const d = deska();
      if (d?.clipboard?.writeText) {
        await d.clipboard.writeText(texto);
        return true;
      }
      if (d?.clipboard?.write) {
        await d.clipboard.write(texto);
        return true;
      }
    } catch {
      /* cae al respaldo */
    }
    return false;
  },
  async leer(clave) {
    try {
      const d = deska();
      const valor = d?.storage?.get ? await d.storage.get(clave) : memoria.get(clave);
      return valor == null ? null : String(valor);
    } catch {
      return memoria.get(clave) ?? null;
    }
  },
  async guardar(clave, valor) {
    memoria.set(clave, valor ?? '');
    try {
      const d = deska();
      if (valor === null) await (d?.storage?.remove ?? d?.storage?.delete)?.call(d.storage, clave);
      else await d?.storage?.set?.(clave, valor);
    } catch {
      /* se queda en memoria */
    }
  },
  incrustar(contenedor, url) {
    try {
      const d = deska();
      if (!d?.embed?.attach) return null;
      const manija = d.embed.attach(contenedor, url);
      return () => {
        try {
          if (typeof manija === 'function') manija();
          else (manija?.detach ?? manija?.remove ?? manija?.destroy)?.call(manija);
        } catch {
          /* ya no estaba */
        }
      };
    } catch {
      return null;
    }
  },
  visible: () => document.visibilityState !== 'hidden',
  alCambiarVisibilidad(aviso) {
    const oyente = () => aviso(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', oyente);
    return () => document.removeEventListener('visibilitychange', oyente);
  },
};

export const plataforma: Plataforma = ES_PANEL || deska() ? panel : web;
