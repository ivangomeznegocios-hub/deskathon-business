/**
 * RESPUESTAS DEL DUEÑO A PREGUNTAS DE LAS REVISORAS · se leen de su perfil (si la plática ya la guardó) o del hilo de
 * la hormiguita (el botón que tocó o lo que escribió). Sirve igual a la revisión y a las constructoras. Carril CF.
 *
 * Dos teléfonos no es un error (punto 11 del dueño): se le pregunta si los dos son suyos; solo si dice que uno ya no lo
 * es, ese número va a la tabla de correcciones. Nunca se le pide "unificarlos".
 */
import type { BotonRapido, MensajeVisible } from '../../shared/contrato';
import type { PerfilNegocio } from '../tipos';
import { formatoTelefono, sinAcentos, telefonoMx, telefonosEnTexto } from '../herramientas/texto';

/** Valores de los botones de la pregunta de teléfonos (la plática puede guardarlos en `perfil.notas.telefonos`). */
export const TELEFONOS_AMBOS = 'telefonos_ambos';
export const TELEFONO_VIEJO = 'telefonos_viejo_';

export type RespuestaTelefonos = { tipo: 'ambos' } | { tipo: 'viejo'; numero: string } | { tipo: 'despues' };

/** Botones de "¿Los dos son tuyos?": sí · "El N ya no es mío" (por cada número dudoso, máx. 2) · Después. */
export function botonesTelefonos(dudosos: string[], total: number): BotonRapido[] {
  return [
    { valor: TELEFONOS_AMBOS, texto: total > 2 ? 'Sí, todos son míos' : 'Sí, los dos son míos' },
    ...dudosos.slice(0, 2).map((t) => ({ valor: `${TELEFONO_VIEJO}${t}`, texto: `El ${formatoTelefono(t)} ya no es mío` })),
    { valor: 'despues', texto: 'Después' },
  ];
}

const plano = (t: string) => sinAcentos(t).toLowerCase().replace(/[¿?¡!.,;:]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Lo que escribió (sin tocar botón) después de la pregunta de teléfonos. */
function leerTexto(texto: string, numeros: string[]): RespuestaTelefonos | null {
  const t = plano(texto);
  if (!t) return null;
  if (/^(despues|luego|al rato|mas tarde|ahorita no|ahora no)\b/.test(t)) return { tipo: 'despues' };
  const citados = telefonosEnTexto(`tel ${texto}`).filter((n) => !numeros.length || numeros.includes(n));
  if (citados.length && /\b(ya no|no es|no son|viejo|anterior|antiguo|cambie|equivocad|mal|no lo uso|no contesto|dimos de baja|de baja)\b/.test(t)) return { tipo: 'viejo', numero: citados[0] };
  if (/\bno\b/.test(t)) return null;
  if (/\b(los dos|las dos|ambos|todos|los 2|las 2)\b/.test(t) || /^(si|sip|claro|correcto|asi es|exacto|si son mios|son mios|si los dos)\b/.test(t)) return { tipo: 'ambos' };
  return null;
}

/**
 * Lo que contestó sobre sus teléfonos. Primero lo guardado (`perfil.notas.telefonos`: "ambos" | "viejo:XXXXXXXXXX" |
 * "despues"); si no, su respuesta en el hilo a una pregunta con botones `telefonos_…`. null si no ha contestado.
 */
export function respuestaTelefonos(hilo: MensajeVisible[] | null | undefined, perfil: PerfilNegocio | null | undefined): RespuestaTelefonos | null {
  const nota = perfil?.notas?.telefonos?.trim() ?? '';
  if (nota === 'ambos') return { tipo: 'ambos' };
  if (nota === 'despues') return { tipo: 'despues' };
  const viejo = /^viejo:(\d{10})$/.exec(nota);
  if (viejo) return { tipo: 'viejo', numero: viejo[1] };
  const h = hilo ?? [];
  for (let i = h.length - 1; i >= 0; i--) {
    const m = h[i];
    if (m.autor !== 'dueno' || !m.texto.trim()) continue;
    let k = i - 1;
    while (k >= 0 && h[k].autor !== 'hormiga') k--;
    if (k < 0) continue;
    const previo = h[k];
    if (!previo.botones.some((b) => b.valor.startsWith('telefonos_'))) continue;
    const boton = previo.botones.find((b) => b.texto.trim().toLowerCase() === m.texto.trim().toLowerCase());
    if (boton?.valor === TELEFONOS_AMBOS) return { tipo: 'ambos' };
    if (boton?.valor.startsWith(TELEFONO_VIEJO)) {
      const n = telefonoMx(boton.valor.slice(TELEFONO_VIEJO.length));
      if (n) return { tipo: 'viejo', numero: n };
    }
    if (boton?.valor === 'despues') return { tipo: 'despues' };
    const numeros = previo.botones.filter((b) => b.valor.startsWith(TELEFONO_VIEJO)).map((b) => b.valor.slice(TELEFONO_VIEJO.length));
    const escrito = leerTexto(m.texto, numeros);
    if (escrito) return escrito;
  }
  return null;
}

/* ═══════════════════════════ Prueba con un asistente de IA (punto 21) ═══════════════════════════ */

/** La prueba del día tal como queda en la evidencia de `visibilidad.asistentes` (la lee "Tu texto para asistentes"). */
export interface PruebaAsistenteLeida {
  /** "11 de diciembre". */
  fecha: string;
  pregunta: string;
  menciona: boolean;
  respuesta: string;
}

export const FUENTE_PRUEBA_ASISTENTE = 'Prueba con un asistente de IA';

export function citaPruebaAsistente(p: PruebaAsistenteLeida): string {
  return `Le preguntamos a un asistente de IA (Claude, con búsqueda en internet) el ${p.fecha}: "${p.pregunta}". ${p.menciona ? 'Te mencionó' : 'No te mencionó'}. Respondió: "${p.respuesta}"`;
}

export function leerPruebaAsistente(cita: string | null | undefined): PruebaAsistenteLeida | null {
  const m = /el (.+?): "(.+?)"\. (Te mencionó|No te mencionó)\. Respondió: "([\s\S]*)"\s*$/.exec(cita ?? '');
  return m ? { fecha: m[1], pregunta: m[2], menciona: m[3] === 'Te mencionó', respuesta: m[4] } : null;
}

/* ═══════════════════════════ Búsquedas en Google (punto 22) ═══════════════════════════ */

export const FUENTE_BUSQUEDA = 'Búsqueda en Google';

export interface BusquedaLeida {
  consulta: string;
  /** "11 de diciembre". */
  fecha: string;
  /** Lugar en que sale (1 = el primero); null si no sale. */
  lugar: number | null;
  /** Cuántos resultados se vieron. */
  vistos: number | null;
}

export function citaBusqueda(b: { consulta: string; fecha: string; lugar: number | null; url?: string | null; vistos: number }): string {
  return `Buscamos "${b.consulta}" en Google (México) el ${b.fecha}: ${b.lugar != null ? `apareces en el lugar ${b.lugar}${b.url ? ` (${b.url})` : ''}` : `no apareces en los primeros ${b.vistos} resultados`}.`;
}

export function leerBusqueda(cita: string | null | undefined): BusquedaLeida | null {
  const m = /^Buscamos "(.+?)" en Google \(México\) el (.+?): (?:apareces en el lugar (\d+)|no apareces en los primeros (\d+) resultados)/.exec(cita ?? '');
  if (!m) return null;
  return { consulta: m[1], fecha: m[2], lugar: m[3] ? Number(m[3]) : null, vistos: m[4] ? Number(m[4]) : null };
}

/** Lo que se guarda en `lecturas.busquedas` al buscarlo en Google (lo leen las soluciones de Google). */
export interface BusquedaGuardada {
  consulta: string;
  /** true si fue la búsqueda por su nombre; false, por lo que vende. */
  porNombre: boolean;
  lugar: number | null;
  vistos: number;
  /** La búsqueda en Google, para "ver la fuente". */
  url: string | null;
  buscadoEn: string;
  /** Cómo salió SU resultado en Google (título y texto tal cual), si salió. Para "Así te ve Google hoy". */
  titulo?: string | null;
  descripcion?: string | null;
  /** Lo que salió antes o en vez de él (sin lo suyo): para ver quién le gana esa búsqueda. Máximo 5. */
  otros?: { posicion: number; titulo: string; url: string }[];
}

export function busquedasGuardadas(lecturas: Record<string, unknown>): BusquedaGuardada[] {
  const v = lecturas.busquedas;
  if (!Array.isArray(v)) return [];
  return v.filter(
    (b): b is BusquedaGuardada =>
      !!b && typeof b === 'object' && typeof (b as BusquedaGuardada).consulta === 'string' && typeof (b as BusquedaGuardada).vistos === 'number' && typeof (b as BusquedaGuardada).buscadoEn === 'string',
  );
}
