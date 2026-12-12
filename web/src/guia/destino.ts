/**
 * A dónde lleva la guía de la Gerenta (sin componentes, para que el hormiguero lo use sin ciclos):
 * la píldora, la Gerenta del hormiguero y su bandera hacen lo mismo.
 */
import type { DestinoGuia, EstadoNegocio } from '../../../shared/contrato';
import { leerVista, vista } from '../estado';

/** Lleva al destino de la guía: baja si hace falta, va al túnel y abre la habitación (o el resumen). */
export function irADestino(estado: EstadoNegocio, destino: DestinoGuia): void {
  if (destino.tipo === 'resumen') {
    vista.abrirResumen();
    return;
  }
  if (!leerVista().bajo && estado.negocio.etapa !== 'platica') vista.bajar();
  vista.abrirHormiga(destino.hormiga, destino.camaraId ?? null);
}

/**
 * ¿La Gerenta está llamando al dueño? (alguien lo necesita o tiene algo listo para ver). Es lo que hace que
 * ondee su bandera en el hormiguero y que la píldora se vea más.
 */
export function gerentaLlama(estado: EstadoNegocio | null): boolean {
  if (!estado || estado.negocio.etapa === 'platica') return false;
  return estado.hormigas.some((h) => h.clave !== 'gerenta' && h.activada === true && (h.estado === 'te_necesita' || h.estado === 'listo_para_ver'));
}

/** Lo mismo que el botón de la píldora, para cuando se toca a la Gerenta. null si no hay a dónde llevar. */
export function accionDeLaGuia(estado: EstadoNegocio | null): (() => void) | null {
  const destino = estado?.guia?.destino;
  if (!estado || !destino || !estado.guia?.boton) return null;
  return () => irADestino(estado, destino);
}
