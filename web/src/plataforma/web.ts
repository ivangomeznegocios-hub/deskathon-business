/**
 * Implementación para el navegador normal (sitio público). En el panel de Deska este archivo ni siquiera
 * entra en `app.js`: la compilación del panel lo descarta porque usa cosas que ahí no existen.
 */
import type { Plataforma } from './index';

const memoria = new Map<string, string>();

export function crearWeb(origenApi: string): Plataforma {
  return {
    nombre: 'web',
    origenApi,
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
    ponerTitulo() {
      /* en la web el título de la pestaña lo maneja la página */
    },
  };
}
