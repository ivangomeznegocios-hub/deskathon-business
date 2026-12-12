/**
 * Presentación de una en una (vuelta del dueño §1.7, acuerdo B). Solo interfaz: qué hormiguitas faltan por
 * presentarse y qué ya se presentó, guardado por negocio (con `plataforma.guardar`) para no repetirlo.
 *
 *  - Se presenta en el `orden` en que fueron llamadas, cuando la Gerenta ya terminó su apertura
 *    (etapa distinta de `platica`).
 *  - Su texto es el primer mensaje de su hilo marcado `presentacion` (o, mientras no llegue, el primero suyo,
 *    o una frase de qué hace).
 *  - "Siguiente" la da por presentada; "Saltar presentación" presenta a todas de un jalón.
 *  - Si el negocio ya venía avanzado (resumen, algo aprobado o dejado para después) y no hay nada guardado,
 *    no se presenta: el dueño ya conoce a su equipo.
 */
import { useSyncExternalStore } from 'react';
import { ELENCO, type ClaveRama, type EstadoNegocio, type MensajeVisible } from '../../../shared/contrato';
import { presentacionDe } from '../../../shared/reductor';
import { plataforma } from '../plataforma';

export interface EstadoPresentacion {
  negocioId: string | null;
  /** Ya se leyó lo guardado de este negocio. */
  cargada: boolean;
  presentadas: ClaveRama[];
  /** El dueño saltó la presentación (o el negocio ya venía avanzado). */
  saltada: boolean;
  /** Túneles recién desbloqueados → momento (para el ¡fum!). */
  fum: Partial<Record<ClaveRama, number>>;
  /** "¡Ya las conoces!" a la vista. */
  final: boolean;
}

let valor: EstadoPresentacion = { negocioId: null, cargada: false, presentadas: [], saltada: false, fum: {}, final: false };
const oyentes = new Set<() => void>();

function poner(parche: Partial<EstadoPresentacion>): void {
  valor = { ...valor, ...parche };
  for (const f of oyentes) f();
}

function suscribir(f: () => void): () => void {
  oyentes.add(f);
  return () => oyentes.delete(f);
}

export function usePresentacion(): EstadoPresentacion {
  return useSyncExternalStore(suscribir, () => valor, () => valor);
}

export function leerPresentacion(): EstadoPresentacion {
  return valor;
}

const llave = (id: string) => `presentacion:${id}`;

function guardar(): void {
  const id = valor.negocioId;
  if (!id) return;
  void plataforma.guardar(llave(id), JSON.stringify({ presentadas: valor.presentadas, saltada: valor.saltada })).catch(() => undefined);
}

/** ¿El dueño ya trabajó con su equipo? Entonces no se le vuelve a presentar. */
export function negocioAvanzado(estado: EstadoNegocio): boolean {
  if (estado.negocio.etapa === 'resumen') return true;
  if (estado.camaras.some((c) => c.estado === 'listo' || c.estado === 'omitido')) return true;
  return estado.mensajes.some((m) => m.hilo !== 'gerenta' && m.autor === 'dueno');
}

/** En cada cambio de estado: si cambió el negocio, lee lo guardado y decide si toca presentar. */
export function sincronizarPresentacion(estado: EstadoNegocio | null): void {
  const id = estado?.negocio.id ?? null;
  if (id === valor.negocioId) return;
  poner({ negocioId: id, cargada: false, presentadas: [], saltada: false, fum: {}, final: false });
  if (!estado || !id) return;
  const avanzado = negocioAvanzado(estado);
  const terminar = (texto: string | null) => {
    if (valor.negocioId !== id) return;
    let guardado: { presentadas?: unknown; saltada?: unknown } | null = null;
    try {
      guardado = texto ? (JSON.parse(texto) as { presentadas?: unknown; saltada?: unknown }) : null;
    } catch {
      guardado = null;
    }
    if (guardado && Array.isArray(guardado.presentadas)) {
      const presentadas = guardado.presentadas.filter((x): x is ClaveRama => typeof x === 'string' && x in ELENCO && x !== 'gerenta');
      poner({ cargada: true, presentadas, saltada: guardado.saltada === true });
    } else poner({ cargada: true, saltada: avanzado });
  };
  plataforma.leer(llave(id)).then(terminar, () => terminar(null));
}

/** Llamadas que faltan por presentarse, en el orden en que llegaron. */
export function colaDe(estado: EstadoNegocio, p: EstadoPresentacion = valor): ClaveRama[] {
  if (!p.cargada || p.saltada || p.negocioId !== estado.negocio.id) return [];
  return estado.hormigas
    .filter((h) => h.clave !== 'gerenta' && h.activada === true && !p.presentadas.includes(h.clave as ClaveRama))
    .sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99))
    .map((h) => h.clave as ClaveRama);
}

/** ¿Está presentándose el equipo ahora? (la Gerenta ya terminó su apertura y falta alguien). */
export function presentandoAhora(estado: EstadoNegocio | null, p: EstadoPresentacion = valor): ClaveRama | null {
  if (!estado || estado.negocio.etapa === 'platica') return null;
  return colaDe(estado, p)[0] ?? null;
}

/** Cuántas van y cuántas son (para "2 de 4"). */
export function cuentaDe(estado: EstadoNegocio, p: EstadoPresentacion = valor): { van: number; total: number } {
  const llamadas = estado.hormigas.filter((h) => h.clave !== 'gerenta' && h.activada === true).map((h) => h.clave as ClaveRama);
  const van = llamadas.filter((c) => p.presentadas.includes(c)).length;
  return { van, total: llamadas.length };
}

/**
 * "Siguiente": la da por presentada y, si era la última, "¡Ya las conoces!" y se desbloquea todo (¡fum! en cada
 * túnel, uno tras otro). El ¡fum! de cada una sale al llegar la vista a su túnel (lo hace el hormiguero).
 */
export function presentada(estado: EstadoNegocio, clave: ClaveRama, ahora = Date.now()): void {
  if (valor.presentadas.includes(clave)) return;
  const presentadas = [...valor.presentadas, clave];
  const final = colaDe(estado, { ...valor, presentadas }).length === 0;
  const fum = final ? { ...valor.fum, ...Object.fromEntries(presentadas.map((c, i) => [c, ahora + 250 + i * 220])) } : valor.fum;
  poner({ presentadas, fum, final });
  guardar();
}

/** "Saltar presentación": todas presentadas de un jalón (¡fum! en cada túnel, una tras otra). */
export function saltarPresentacion(estado: EstadoNegocio, ahora = Date.now()): void {
  const faltan = colaDe(estado);
  const fum = { ...valor.fum };
  faltan.forEach((c, i) => (fum[c] = ahora + i * 180));
  poner({ saltada: true, presentadas: [...valor.presentadas, ...faltan], fum, final: false });
  guardar();
}

export function cerrarFinal(): void {
  poner({ final: false });
}

/** Qué hace cada una, por si su presentación todavía no llega del servidor (no dice nada del negocio). */
const QUE_HACE: Record<ClaveRama, string> = {
  marca: 'Cuido cómo se ve tu negocio: tu logo, tus colores y tu estilo. Pídeme todo lo de tu marca.',
  redes: 'Reviso tus redes sociales y te preparo publicaciones listas para subir. Pídeme tu semana de publicaciones.',
  visibilidad: 'Reviso cómo te encuentran en Google y en los mapas. Pídeme lo de tu ficha y tus reseñas.',
  publicidad: 'Veo si te conviene anunciarte y dónde. Pídeme tus anuncios cuando quieras.',
  infraestructura: 'Reviso tu página, tu dominio y tu WhatsApp. Pídeme tu página lista para compartir.',
};

/** El mensaje con el que se presenta (acuerdo B), o null si todavía no llega. */
export function mensajeDePresentacion(estado: EstadoNegocio, clave: ClaveRama): MensajeVisible | null {
  // La misma regla que usa el servidor y el panel de A5 (acuerdo B, shared/reductor.ts).
  return presentacionDe(estado, clave);
}

/**
 * Lo que el dueño le contestó a su presentación: su mensaje justo después de ella (la misma regla del servidor para
 * reconocer la respuesta), o null si no le ha contestado.
 */
export function respuestaDePresentacion(estado: EstadoNegocio, clave: ClaveRama): string | null {
  const m = mensajeDePresentacion(estado, clave);
  if (!m) return null;
  const delHilo = estado.mensajes.filter((x) => x.hilo === clave);
  const siguiente = delHilo[delHilo.findIndex((x) => x.id === m.id) + 1];
  if (!siguiente || siguiente.autor !== 'dueno') return null;
  return siguiente.texto.trim() || 'Te mandé lo que pediste';
}

/**
 * Su texto. Si su pregunta ya no se puede contestar aquí (no le contestaste y después dijo otra cosa), la pregunta
 * del final se quita: la tarjeta no pregunta algo sin botones para responder (lo que te pida ahora sale en su
 * espacio y en la píldora).
 */
export function textoDePresentacion(estado: EstadoNegocio, clave: ClaveRama): string {
  const m = mensajeDePresentacion(estado, clave);
  const texto = m?.texto?.trim();
  if (!m || !texto) return QUE_HACE[clave];
  const sePuedeContestar = botonesDePresentacion(estado, clave).length > 0 || peticionDePresentacion(estado, clave) != null;
  if (sePuedeContestar || respuestaDePresentacion(estado, clave) != null) return texto;
  const sinPregunta = texto.replace(/\s*¿[^¿]*\?\s*$/, '').trim();
  return sinPregunta || texto;
}

/**
 * Los botones de su pregunta, si todavía se pueden contestar: solo valen mientras sea el último mensaje del hilo
 * (el dueño no le ha contestado).
 */
export function botonesDePresentacion(estado: EstadoNegocio, clave: ClaveRama): MensajeVisible['botones'] {
  const m = mensajeDePresentacion(estado, clave);
  if (!m || !m.botones.length) return [];
  const delHilo = estado.mensajes.filter((x) => x.hilo === clave);
  return delHilo[delHilo.length - 1]?.id === m.id ? m.botones : [];
}

/**
 * Si su presentación pide algo que no cabe en un botón (una foto, una captura, un archivo o un dato), y todavía
 * no le contesta: la tarjeta ofrece ir a su espacio a mandárselo.
 */
export function peticionDePresentacion(estado: EstadoNegocio, clave: ClaveRama): MensajeVisible['pide'] {
  const m = mensajeDePresentacion(estado, clave);
  if (!m?.pide) return null;
  const delHilo = estado.mensajes.filter((x) => x.hilo === clave);
  return delHilo[delHilo.length - 1]?.id === m.id ? m.pide : null;
}

/** Solo para pruebas. */
export function olvidarPresentacion(): void {
  valor = { negocioId: null, cargada: false, presentadas: [], saltada: false, fum: {}, final: false };
}
