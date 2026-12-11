/**
 * ¿El dueño está usando el teclado? (hallazgo H-32)
 *
 * Al abrir una ficha o el resumen el foco pasa a su encabezado (para el teclado y los lectores de pantalla).
 * Cuando eso pasa sin que nadie haya tocado el teclado (al recargar, o en celular), el navegador igual
 * dibuja el marco azul. Con esta marca en <html> el marco del encabezado solo se ve si de verdad se está
 * usando el teclado. Carril A3.
 */
const TECLAS = new Set(['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', ' ', 'Escape', 'Home', 'End', 'PageUp', 'PageDown']);

export function vigilarTeclado(): () => void {
  const raiz = document.documentElement;
  const alTeclear = (e: KeyboardEvent) => {
    if (TECLAS.has(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) raiz.dataset.teclado = '';
  };
  const alTocar = () => {
    delete raiz.dataset.teclado;
  };
  window.addEventListener('keydown', alTeclear, true);
  window.addEventListener('pointerdown', alTocar, true);
  return () => {
    window.removeEventListener('keydown', alTeclear, true);
    window.removeEventListener('pointerdown', alTocar, true);
  };
}
