/**
 * Lo que va en camino en cada plática: mensajes enviándose (se ven al instante, aunque el servidor
 * tarde), fotos subiéndose y adjuntos listos para mandar. Vive fuera de los componentes para que
 * nada se pierda al cambiar de hormiguita.
 */
import { useSyncExternalStore } from 'react';
import type { ArchivoRef, ClaveHormiga } from '../../../shared/contrato';
import { acciones, leerVista, vista } from '../estado';
import { prepararArchivo } from './imagen';

export interface Envio {
  id: number;
  hilo: ClaveHormiga;
  texto: string;
  adjuntos: ArchivoRef[];
  camaraId: string | null;
}

interface Pendientes {
  envios: Envio[];
  /** Adjuntos ya subidos que esperan a que el dueño mande su mensaje. */
  adjuntos: Partial<Record<ClaveHormiga, ArchivoRef[]>>;
  /** Frase mientras se sube algo ("Subiendo tu foto…"). */
  subiendo: Partial<Record<ClaveHormiga, string | null>>;
  /** Problema llano con el último archivo (muy pesado, no se pudo abrir…). */
  problema: Partial<Record<ClaveHormiga, string | null>>;
}

let valor: Pendientes = { envios: [], adjuntos: {}, subiendo: {}, problema: {} };
const oyentes = new Set<() => void>();
let siguiente = 1;

function poner(cambio: (p: Pendientes) => Pendientes) {
  valor = cambio(valor);
  oyentes.forEach((o) => o());
}

function suscribir(o: () => void) {
  oyentes.add(o);
  return () => {
    oyentes.delete(o);
  };
}

export const usePendientes = () => useSyncExternalStore(suscribir, () => valor);

export function quitarAdjunto(hilo: ClaveHormiga, id: string) {
  poner((p) => ({ ...p, adjuntos: { ...p.adjuntos, [hilo]: (p.adjuntos[hilo] ?? []).filter((a) => a.id !== id) } }));
}

export function quitarProblema(hilo: ClaveHormiga) {
  poner((p) => ({ ...p, problema: { ...p.problema, [hilo]: null } }));
}

/** Lo que el dueño escribe mientras un mensaje va en camino (para no perderlo). */
const escritoDurante = new Map<ClaveHormiga, string>();

/** El redactor avisa cada vez que cambia el texto. */
export function anotarEscritura(hilo: ClaveHormiga, texto: string) {
  escritoDurante.set(hilo, texto);
}

/**
 * Manda un mensaje y lo muestra de inmediato como "enviándose".
 * `acciones.enviarMensaje` limpia el borrador del hilo al terminar; aquí se respeta lo que el dueño
 * tenía escrito (si tocó un botón rápido) o lo que alcanzó a escribir mientras se mandaba.
 */
export async function mandar(
  hilo: ClaveHormiga,
  texto: string,
  extra: { boton?: string; adjuntos?: ArchivoRef[]; camaraId?: string | null } = {},
  esBorrador = false,
): Promise<boolean> {
  const envio: Envio = { id: siguiente++, hilo, texto, adjuntos: extra.adjuntos ?? [], camaraId: extra.camaraId ?? null };
  const previo = esBorrador ? '' : (leerVista().borradores[hilo] ?? '');
  escritoDurante.delete(hilo);
  poner((p) => ({ ...p, envios: [...p.envios, envio] }));
  try {
    const ok = await acciones.enviarMensaje(hilo, texto, extra);
    if (ok) {
      const conservar = escritoDurante.has(hilo) ? (escritoDurante.get(hilo) ?? '') : previo;
      if (conservar) vista.escribirBorrador(hilo, conservar);
    }
    return ok;
  } finally {
    poner((p) => ({ ...p, envios: p.envios.filter((e) => e.id !== envio.id) }));
  }
}

/** Prepara (reduce) y sube archivos. Quedan como adjuntos pendientes del hilo. */
export async function subirArchivos(hilo: ClaveHormiga, archivos: File[]): Promise<ArchivoRef[]> {
  const subidos: ArchivoRef[] = [];
  for (const archivo of archivos) {
    const esFoto = archivo.type.startsWith('image/');
    poner((p) => ({ ...p, subiendo: { ...p.subiendo, [hilo]: esFoto ? 'Acomodando tu foto…' : 'Subiendo tu archivo…' }, problema: { ...p.problema, [hilo]: null } }));
    try {
      const listo = await prepararArchivo(archivo);
      const ref = await acciones.subirArchivo(listo.blob, listo.nombre);
      if (ref) {
        subidos.push(ref);
        poner((p) => ({ ...p, adjuntos: { ...p.adjuntos, [hilo]: [...(p.adjuntos[hilo] ?? []), ref] } }));
      }
    } catch (e) {
      const mensaje = e instanceof Error && e.message ? e.message : 'No pude subir ese archivo. ¿Lo intentas otra vez?';
      poner((p) => ({ ...p, problema: { ...p.problema, [hilo]: mensaje } }));
    }
  }
  poner((p) => ({ ...p, subiendo: { ...p.subiendo, [hilo]: null } }));
  return subidos;
}

/** Sube y manda de una vez (para "Mándame una captura…" y cámaras en gris). */
export async function subirYMandar(hilo: ClaveHormiga, archivos: File[], camaraId: string | null): Promise<boolean> {
  const subidos = await subirArchivos(hilo, archivos);
  if (subidos.length === 0) return false;
  // Ya van en este mensaje: ya no quedan pendientes en el redactor.
  poner((p) => ({ ...p, adjuntos: { ...p.adjuntos, [hilo]: (p.adjuntos[hilo] ?? []).filter((a) => !subidos.some((s) => s.id === a.id)) } }));
  const fotos = subidos.every((a) => a.mime.startsWith('image/'));
  const texto = subidos.length > 1 ? (fotos ? 'Aquí van mis fotos.' : 'Aquí van mis archivos.') : fotos ? 'Aquí va mi captura.' : 'Aquí va mi archivo.';
  return mandar(hilo, texto, { adjuntos: subidos, camaraId });
}

/** Manda lo escrito en el redactor de un hilo (texto del borrador + adjuntos pendientes). */
export async function mandarBorrador(hilo: ClaveHormiga, texto: string, camaraId: string | null): Promise<boolean> {
  const adjuntos = valor.adjuntos[hilo] ?? [];
  const limpio = texto.trim();
  if (!limpio && adjuntos.length === 0) return false;
  const fotos = adjuntos.length > 0 && adjuntos.every((a) => a.mime.startsWith('image/'));
  const final = limpio || (adjuntos.length > 1 ? (fotos ? 'Aquí van mis fotos.' : 'Aquí van mis archivos.') : fotos ? 'Aquí va mi foto.' : 'Aquí va mi archivo.');
  vista.escribirBorrador(hilo, '');
  poner((p) => ({ ...p, adjuntos: { ...p.adjuntos, [hilo]: [] } }));
  const ok = await mandar(hilo, final, { adjuntos, camaraId }, true);
  if (!ok) {
    // Que no se pierda nada si no se pudo mandar.
    vista.escribirBorrador(hilo, texto);
    poner((p) => ({ ...p, adjuntos: { ...p.adjuntos, [hilo]: [...adjuntos, ...(p.adjuntos[hilo] ?? [])] } }));
  }
  return ok;
}
