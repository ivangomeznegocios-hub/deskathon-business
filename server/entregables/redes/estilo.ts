/**
 * Opciones de estilo (§5 de la vuelta del dueño): donde una solución hace imágenes (semana 1, anuncios de Facebook e
 * Instagram), el dueño elige cómo las prefiere —con fotos reales, con ilustraciones o solo con sus colores— con el
 * bloque `opciones` y la acción `elegir`, y la solución se rehace en ese estilo. La elección se recuerda al rehacer.
 * Nunca se le obliga: la primera versión sale con un estilo ya marcado (así "Me gusta" no se apaga).
 */
import type { BloqueVista } from '../../../shared/contrato';
import type { ContextoConstruccion } from '../../tipos';
import { pedidoDelDueno } from './comun';
import { obtenerArteSeguro } from './imagenes';
import { datosBase } from './negocio';

export type EstiloImagen = 'fotos' | 'ilustraciones' | 'colores';

export const OPCION_ESTILO: Record<EstiloImagen, string> = { fotos: 'estilo_fotos', ilustraciones: 'estilo_ilustraciones', colores: 'estilo_colores' };

export function estiloDeOpcion(id: string | null | undefined): EstiloImagen | null {
  const v = id?.trim();
  return (Object.keys(OPCION_ESTILO) as EstiloImagen[]).find((k) => OPCION_ESTILO[k] === v || k === v) ?? null;
}

/**
 * El estilo de esta versión: el que acaba de elegir, el de la versión anterior (se recuerda al rehacer) o, la primera
 * vez, con sus fotos si las hay y si no con ilustraciones de su giro (menos genérico que solo color).
 * `elegido` = el dueño ya lo escogió alguna vez.
 */
/** Lo que pidió con palabras al rehacer ("con fotos reales", "con dibujitos", "solo mis colores"). */
export function estiloDeTexto(t: string | null | undefined): EstiloImagen | null {
  const s = (t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const sinDibujos = /sin (dibujos|dibujitos|ilustraciones|caricaturas)|nada de (dibujos|ilustraciones)/.test(s);
  const sinFotos = /sin fotos?\b|nada de fotos/.test(s);
  if (/solo (con )?(mis |sus )?colores|nada mas (con )?(mis )?colores/.test(s)) return 'colores';
  // "Sin fotos, solo ilustraci\u00f3n" es ilustraci\u00f3n (antes el "sin fotos" ganaba y sal\u00eda solo color).
  if (!sinDibujos && /dibuj|ilustraci|caricatur/.test(s)) return 'ilustraciones';
  if (!sinFotos && /fotos? (reales|mias|nuestras|de verdad)|con (mis |nuestras |las )?fotos/.test(s)) return 'fotos';
  if (sinFotos || sinDibujos) return 'colores';
  return null;
}

export function estiloDeImagenes(ctx: ContextoConstruccion, hayFotos: boolean): { estilo: EstiloImagen; elegido: boolean } {
  // Solo lo que pidió el dueño: lo que escribe la Inspectora en su ronda de correcciones no cambia el estilo.
  const ahora = estiloDeOpcion(ctx.opcionElegida) ?? estiloDeTexto(pedidoDelDueno(ctx.instruccion));
  if (ahora) return { estilo: ahora, elegido: true };
  const antes = estiloDeOpcion((ctx.anterior?.contenido as { estilo?: string } | null | undefined)?.estilo);
  if (antes) return { estilo: antes, elegido: true };
  // Lo que ya eligió en otra solución (la orquesta lo guarda en `notas.estilo_imagenes`): no se le pregunta dos veces.
  const preferido = estiloDeOpcion(ctx.negocio.perfil.notas?.estilo_imagenes);
  if (preferido) return { estilo: preferido, elegido: true };
  return { estilo: hayFotos ? 'fotos' : 'ilustraciones', elegido: false };
}

/** Ilustración de su giro para una imagen (el motor la vuelve a pintar con sus colores). null si no hay. */
export async function ilustracionDelGiro(ctx: ContextoConstruccion, variante: number): Promise<{ bytes: Uint8Array; mime: string } | null> {
  const base = datosBase(ctx);
  return obtenerArteSeguro(ctx.negocio.giro?.trim() || base.oferta, variante);
}

/** "¿Cómo prefieres tus imágenes?" con su vista previa (la de esta versión y, si se pudieron hacer, las otras dos). */
export function bloqueEstilo(estilo: EstiloImagen, o: { hayFotos: boolean; previas?: Partial<Record<EstiloImagen, string>>; que?: string }): BloqueVista {
  const previa = (e: EstiloImagen) => (o.previas?.[e] ? { imagenUrl: o.previas[e] } : {});
  return {
    tipo: 'opciones',
    pregunta: `¿Cómo prefieres ${o.que ?? 'tus imágenes'}?`,
    opciones: [
      { id: OPCION_ESTILO.fotos, titulo: 'Con fotos reales', descripcion: o.hayFotos ? 'Las de tu negocio.' : 'Súbeme 3 o 4 fotos tuyas y las uso.', ...previa('fotos') },
      { id: OPCION_ESTILO.ilustraciones, titulo: 'Con ilustraciones', descripcion: 'Dibujos de tu giro con tus colores.', ...previa('ilustraciones') },
      { id: OPCION_ESTILO.colores, titulo: 'Solo mis colores', descripcion: 'Letra grande y tus colores.', ...previa('colores') },
    ],
    elegida: OPCION_ESTILO[estilo],
  };
}
