/**
 * "Cómo te ve Google hoy" (punto 22 de la vuelta del dueño): en bloques, no en prosa. Estrellas, número de
 * reseñas, reseñas sin responder y el lugar en que sale en cada búsqueda de prueba, con la fecha y la fuente.
 * Solo con lo leído de SU ficha (las constructoras ya vienen envueltas con `conFichaPropia`: una ficha ajena no
 * llega aquí) y con las búsquedas que hizo la revisión (`lecturas.busquedas`). Sin lectura, no se dibuja nada.
 * Debajo, a lo más dos recomendaciones concretas con esos mismos números.
 */
import type { BloqueVista } from '../../../shared/contrato';
import { busquedasGuardadas, type BusquedaGuardada } from '../../hormigas/respuestas';
import type { ContextoConstruccion } from '../../tipos';

export interface OpcionesGoogleHoy {
  /** Mostrar las búsquedas de prueba (default true). */
  busquedas?: boolean;
  /** Mostrar las reseñas sin responder (default true). */
  sinResponder?: boolean;
  /** Para qué habitación es: cambia la recomendación ("abajo te dejo…"). */
  para?: 'ficha' | 'busquedas' | 'resenas';
}

function miles(n: number): string {
  return Math.round(n).toLocaleString('es-MX');
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "2026-12-11T…" → "11 dic". */
function fechaCorta(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getDate()} ${MESES[d.getMonth()]}`;
}

/** "Sales en el lugar 4" · "No sales en los primeros 10" (lo usa también la tabla de búsquedas objetivo). */
export function lugarTexto(b: BusquedaGuardada): string {
  return b.lugar != null ? `Sales en el lugar ${b.lugar}` : `No sales en los primeros ${b.vistos}`;
}

/** Los bloques de "Cómo te ve Google hoy" (vacío si no se leyó nada suyo). */
export function comoTeVeGoogleHoy(ctx: ContextoConstruccion, o: OpcionesGoogleHoy = {}): BloqueVista[] {
  const g = ctx.lecturas.google;
  const busquedas = o.busquedas === false ? [] : busquedasGuardadas(ctx.lecturas as Record<string, unknown>);
  const campos: { etiqueta: string; valor: string }[] = [];
  const fechas: string[] = [];

  if (g && g.comoSeLeyo !== 'captura') {
    if (g.calificacion != null) campos.push({ etiqueta: 'Estrellas', valor: `${g.calificacion.toFixed(1)} de 5` });
    if (g.totalResenas != null) campos.push({ etiqueta: 'Reseñas', valor: g.totalResenas === 0 ? 'Todavía ninguna' : `${miles(g.totalResenas)} ${g.totalResenas === 1 ? 'reseña' : 'reseñas'}` });
    const leidas = g.resenas ?? [];
    const pendientes = leidas.filter((r) => !r.respondida).length;
    if (o.sinResponder !== false && leidas.length > 0) {
      campos.push({ etiqueta: 'Sin responder', valor: pendientes === 0 ? `Ninguna de las ${leidas.length} que leí` : `${pendientes} de las ${leidas.length} que leí` });
    }
    if (g.fotos != null) campos.push({ etiqueta: 'Fotos', valor: `${miles(g.fotos)}` });
    if (campos.length > 0 && g.leidoEn) fechas.push(`tu ficha de Google Maps (${fechaCorta(g.leidoEn)})`);
  }
  for (const b of busquedas.slice(0, 3)) campos.push({ etiqueta: `Al buscar "${b.consulta}"`, valor: lugarTexto(b) });
  if (busquedas.length > 0) fechas.push(`búsquedas en Google (${fechaCorta(busquedas[0].buscadoEn)})`);
  if (campos.length === 0) return [];
  campos.push({ etiqueta: 'Fuente', valor: fechas.join(' y ').replace(/^./, (l) => l.toUpperCase()) });

  const bloques: BloqueVista[] = [{ tipo: 'campos', titulo: 'Cómo te ve Google hoy', campos }];
  const recomendaciones = recomendacionesGoogle(ctx, busquedas, o.para ?? 'ficha');
  if (recomendaciones.length > 0) bloques.push({ tipo: 'aviso', tono: 'info', texto: recomendaciones.slice(0, 2).join(' ') });
  return bloques;
}

/** A lo más dos recomendaciones concretas, con los números de hoy. */
export function recomendacionesGoogle(ctx: ContextoConstruccion, busquedas: BusquedaGuardada[], para: 'ficha' | 'busquedas' | 'resenas'): string[] {
  const g = ctx.lecturas.google && ctx.lecturas.google.comoSeLeyo !== 'captura' ? ctx.lecturas.google : null;
  const recs: string[] = [];
  const porGiro = busquedas.find((b) => !b.porNombre);
  const porNombre = busquedas.find((b) => b.porNombre);
  if (porNombre && porNombre.lugar == null) {
    recs.push('Quien ya te conoce no te encuentra por tu nombre: pon el enlace de tu ficha en tus redes y en tu WhatsApp.');
  } else if (porNombre && porNombre.lugar != null && porNombre.lugar > 1) {
    // Salir abajo del primero al buscar tu propio nombre se puede mejorar (punto 22: "siempre darle recomendaciones").
    recs.push(`Al buscar tu nombre sales en el lugar ${porNombre.lugar}: con tu ficha completa y tu nombre en el título de tu página puedes salir primero.`);
  }
  if (porGiro && porGiro.lugar != null && porGiro.lugar > 3) {
    recs.push(`Al buscar "${porGiro.consulta}" sales en el lugar ${porGiro.lugar}: usa esas mismas palabras en tu ficha y en tu página para subir.`);
  }
  if (porGiro && porGiro.lugar == null) {
    recs.push(
      para === 'ficha'
        ? `Para salir al buscar "${porGiro.consulta}", tu categoría y tu descripción de abajo ya llevan esas palabras.`
        : `Para salir al buscar "${porGiro.consulta}", usa esas mismas palabras en tu ficha y en tu página.`,
    );
  }
  const pendientes = (g?.resenas ?? []).filter((r) => !r.respondida).length;
  // En la habitación de reseñas ya hay su propio aviso de las que faltan por responder.
  if (g && pendientes > 0 && para !== 'resenas') recs.push(`Responde tus ${pendientes} reseñas sin respuesta: se nota que atiendes.`);
  if (g?.totalResenas != null && g.totalResenas < 20) {
    recs.push(`Con ${g.totalResenas === 0 ? 'tus primeras reseñas' : `más reseñas (hoy tienes ${g.totalResenas})`} te eligen más: pide una a cada cliente contento.`);
  } else if (g?.calificacion != null && g.calificacion < 4.3) {
    recs.push(`Tus ${g.calificacion.toFixed(1)} estrellas suben pidiendo reseña a tus clientes contentos.`);
  }
  return recs;
}
