/**
 * Nombre cortito de cada cámara para la franja de texto del hormiguero (el título completo va en la
 * etiqueta accesible y en la ficha). Si el catálogo crece, cae al título.
 */
import type { Camara } from '../../../shared/contrato';

const CORTOS: Record<string, string> = {
  'marca.nombre': 'Tu nombre',
  'marca.colores': 'Colores',
  'marca.logo': 'Logo',
  'marca.textos': 'Eslogan y textos',
  'marca.manual': 'Manual de marca',
  'marca.registro': 'Registro',
  'marca.plantillas': 'Plantillas',
  'redes.cuales': 'Tus redes',
  'redes.contenido': 'Contenido',
  'redes.frecuencia': 'Frecuencia',
  'redes.perfiles': 'Perfiles',
  'redes.usuario': 'Tu usuario',
  'redes.historias': 'Historias y video',
  'visibilidad.ficha': 'Ficha de Google',
  'visibilidad.resenas': 'Reseñas',
  'visibilidad.pedir_resenas': 'Pedir reseñas',
  'visibilidad.datos': 'Tus datos',
  'visibilidad.google': 'En Google',
  'visibilidad.asistentes': 'Asistentes de IA',
  'infra.pagina': 'Tu página',
  'infra.cotizador': 'Cotizador',
  'infra.whatsapp': 'WhatsApp',
  'infra.liga': 'Liga única',
  'infra.dominio': 'Dominio',
  'publicidad.anuncios': 'Anuncios',
};

export function nombreCorto(c: Pick<Camara, 'clave' | 'titulo'>): string {
  return CORTOS[c.clave] ?? c.titulo;
}
