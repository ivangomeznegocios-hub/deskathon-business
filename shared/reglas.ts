/**
 * REGLAS DETERMINISTAS · calificación, orden de ataque, estado del dock y píldora guía.
 * Sin IA: mismas entradas, mismas salidas. Las usan el servidor y el simulador de la interfaz.
 */
import { elementoDe } from './catalogo';
import {
  ELENCO,
  RAMAS,
  type Camara,
  type ClaveRama,
  type DesgloseRama,
  type Entregable,
  type EstadoCamara,
  type EstadoHormiga,
  type EstadoNegocio,
  type Guia,
  type Puntaje,
  type Tarea,
} from './contrato';

const VALOR: Record<string, number> = { verde: 1, amarillo: 0.5, rojo: 0 };

/**
 * ¿Tiene tareas del dueño sin decidir que la detienen? Una habitación omitida o que el dueño dio por terminada
 * no se detiene por sus tareas; mientras su solución espera el visto bueno, tampoco (primero se ve la solución).
 */
export function tareasPendientes(c: Camara, tareas: readonly Tarea[] = []): Tarea[] {
  if (c.estado === 'omitido' || c.finalizada) return [];
  return tareas.filter((t) => t.camaraId === c.id && t.estado === 'pendiente');
}

/**
 * ¿La cámara ya no tiene nada pendiente por parte de las hormiguitas ni del dueño?
 * Con `tareas`: una habitación con tareas `pendiente` no se da por terminada sola (acuerdo D); las que el dueño
 * dejó para `despues` no la detienen (quedan en espera, sin insistir).
 */
export function camaraTerminada(c: Camara, tareas: readonly Tarea[] = []): boolean {
  if (tareasPendientes(c, tareas).length > 0) return false;
  if (c.estado === 'listo' || c.estado === 'omitido') return true;
  if (c.estado !== 'semaforo') return false;
  if (c.necesita) return false;
  // Trabajo personalizado esperando que el dueño le pida algo: no hay nada pendiente.
  if (elementoDe(c.clave)?.alTerminar) return true;
  if (c.semaforo === 'verde') return true;
  // Amarillo, rojo o gris: termina solo si no hay nada que construirle.
  return !elementoDe(c.clave)?.solucion;
}

/**
 * ¿Falta construirle su solución? Ya tiene semáforo (amarillo, rojo o gris) y existe solución en el catálogo.
 * El gris también se resuelve: aunque no se pudo leer, la solución se arma con lo que el dueño sí confirmó.
 * Lo que la hormiguita le pidió al dueño (`necesita`) no detiene la primera versión.
 */
export function camaraEsperaConstruccion(c: Camara): boolean {
  return c.estado === 'semaforo' && (c.semaforo === 'amarillo' || c.semaforo === 'rojo' || c.semaforo === 'gris') && !!elementoDe(c.clave)?.solucion;
}

export function revisionCompleta(camaras: Camara[]): boolean {
  return camaras.length > 0 && camaras.every((c) => c.estado !== 'por_revisar' && c.estado !== 'revisando');
}

function calificar(camaras: Camara[], ahora: boolean): number | null {
  let suma = 0;
  let total = 0;
  for (const c of camaras) {
    if (!c.semaforo) continue;
    // "Ahora": una cámara resuelta (aprobada, descargada o publicada) vale completa, aunque no se haya podido leer.
    // La que el dueño solo dio por terminada (`finalizada`) se queda con el valor de su color: no infla la calificación.
    const resuelta = ahora && c.estado === 'listo' && !c.finalizada;
    // Lo que quedó en gris y sigue sin resolverse no cuenta: no sabemos cómo está.
    if (c.semaforo === 'gris' && !resuelta) continue;
    const peso = elementoDe(c.clave)?.peso ?? 1;
    const valor = resuelta ? 1 : (VALOR[c.semaforo] ?? 0);
    suma += peso * valor;
    total += peso;
  }
  return total === 0 ? null : Math.round((100 * suma) / total);
}

/**
 * Calificación 0–100. `antesGuardado` es el "Antes" ya congelado (o null si aún no termina la revisión).
 * El "Antes" se congela la primera vez que la revisión está completa. Con `congelar: false` (durante la apertura,
 * cuando las hormiguitas revisan temprano con datos que todavía pueden cambiar) no se congela todavía.
 */
export function calcularPuntaje(camaras: Camara[], antesGuardado: Puntaje | null, o: { congelar?: boolean } = {}): Puntaje {
  const completa = o.congelar !== false && revisionCompleta(camaras);
  const ramas = RAMAS.filter((r) => camaras.some((c) => c.hormiga === r));
  const desglose: DesgloseRama[] = ramas.map((hormiga) => {
    const suyas = camaras.filter((c) => c.hormiga === hormiga);
    const previo = antesGuardado?.desglose.find((d) => d.hormiga === hormiga)?.antes ?? null;
    return {
      hormiga,
      antes: previo ?? (completa ? calificar(suyas, false) : null),
      ahora: calificar(suyas, true),
    };
  });
  return {
    antes: antesGuardado?.antes ?? (completa ? calificar(camaras, false) : null),
    ahora: calificar(camaras, true),
    desglose,
    faltaRevisar: camaras.filter((c) => c.semaforo === 'gris' && c.estado !== 'listo').length,
  };
}

/**
 * Orden de ataque: primero lo que tiene alerta de riesgo, luego impacto entre esfuerzo.
 * Devuelve camaraId → 1, 2, 3… Solo entran cámaras amarillas o rojas, sin contar las que
 * comparten la solución de otra (esas van con su principal).
 */
export function calcularOrdenAtaque(camaras: Camara[], camarasConAlerta: Set<string> = new Set()): Map<string, number> {
  const candidatas = camaras.filter((c) => (c.semaforo === 'amarillo' || c.semaforo === 'rojo') && !elementoDe(c.clave)?.principal);
  const puntos = (c: Camara) => {
    const e = elementoDe(c.clave);
    const razon = (e?.impacto ?? 1) / (e?.esfuerzo ?? 1);
    return (camarasConAlerta.has(c.id) ? 100 : 0) + razon * 10 + (c.semaforo === 'rojo' ? 2 : 0) + (e?.peso ?? 0) / 10;
  };
  const orden = candidatas.slice().sort((a, b) => puntos(b) - puntos(a));
  return new Map(orden.map((c, i) => [c.id, i + 1]));
}

/**
 * Estado del dock para una rama. `preguntaPendiente`: su último mensaje espera respuesta del dueño.
 * `tareas`: las tareas del dueño (de todo el negocio o solo de esta rama). Una tarea `pendiente` de una habitación
 * cuya solución ya se aprobó (o que no tiene solución por ver) hace que la hormiguita "te necesite".
 */
export function calcularEstadoHormiga(suyas: Camara[], preguntaPendiente = false, tareas: readonly Tarea[] = []): { estado: EstadoHormiga; progreso: number } {
  const total = suyas.length || 1;
  const hechas = suyas.filter((c) => camaraTerminada(c, tareas) || c.estado === 'esperando_visto_bueno' || c.estado === 'listo').length;
  const progreso = Math.round((hechas / total) * 100) / 100;
  const conTarea = suyas.some((c) => c.estado !== 'esperando_visto_bueno' && c.estado !== 'construyendo' && tareasPendientes(c, tareas).length > 0);
  if (suyas.some((c) => c.necesita && c.estado !== 'omitido' && c.estado !== 'listo') || preguntaPendiente || conTarea) return { estado: 'te_necesita', progreso };
  if (suyas.some((c) => c.estado === 'esperando_visto_bueno')) return { estado: 'listo_para_ver', progreso };
  if (suyas.some((c) => !camaraTerminada(c, tareas))) return { estado: 'trabajando', progreso };
  return { estado: 'termino', progreso: 1 };
}

/* ───────────── Avance del equipo (acuerdo E) ───────────── */

/** Lo que vale cada estado de una habitación en el avance del equipo, de 0 a 100. */
export const AVANCE_POR_ESTADO: Record<EstadoCamara, number> = {
  por_revisar: 0,
  revisando: 15,
  semaforo: 40,
  construyendo: 60,
  esperando_visto_bueno: 80,
  listo: 100,
  omitido: 100,
};

export interface AvanceEquipo {
  /** 0–100: promedio de las hormiguitas llamadas (0 si todavía no hay ninguna). */
  total: number;
  /** 0–100 por hormiguita. Solo las llamadas (`activada === true`). */
  porHormiga: Partial<Record<ClaveRama, number>>;
}

/**
 * Avance de una habitación (0–100). "Terminada" es la misma regla de la estrella del dock (`camaraTerminada`):
 * una habitación en verde que no necesita nada ya cuenta completa, así el porcentaje y la estrella no se
 * contradicen. Si ya se aprobó pero le quedan tareas por decidir, vale como "esperando tu visto bueno" (80).
 */
export function avanceDeCamara(c: Camara, tareas: readonly Tarea[] = []): number {
  if (camaraTerminada(c, tareas)) return 100;
  if (c.estado === 'listo') return AVANCE_POR_ESTADO.esperando_visto_bueno;
  return AVANCE_POR_ESTADO[c.estado] ?? 0;
}

/**
 * Avance del equipo (acuerdo E): cada hormiguita llamada pesa lo mismo; su parte es el promedio de sus
 * habitaciones: por revisar 0 · revisando 15 · con semáforo 40 · construyendo 60 · esperando visto bueno 80 ·
 * terminada u omitida 100.
 */
export function avanceEquipo(estado: Pick<EstadoNegocio, 'hormigas' | 'camaras'> & { tareas?: readonly Tarea[] }): AvanceEquipo {
  const tareas = estado.tareas ?? [];
  const porHormiga: Partial<Record<ClaveRama, number>> = {};
  for (const h of estado.hormigas) {
    if (h.clave === 'gerenta' || h.activada !== true) continue;
    const clave = h.clave as ClaveRama;
    const suyas = estado.camaras.filter((c) => c.hormiga === clave);
    porHormiga[clave] = suyas.length ? Math.round(suyas.reduce((s, c) => s + avanceDeCamara(c, tareas), 0) / suyas.length) : 0;
  }
  const partes = Object.values(porHormiga) as number[];
  const total = partes.length ? Math.round(partes.reduce((s, n) => s + n, 0) / partes.length) : 0;
  return { total, porHormiga };
}

function entregableDeCamara(c: Camara, entregables: Entregable[]): Entregable | undefined {
  return c.entregableId ? entregables.find((e) => e.id === c.entregableId) : undefined;
}

/** Píldora guía de la Gerenta: siempre sugiere el siguiente paso más fácil. */
export function calcularGuia(estado: EstadoNegocio): Guia | null {
  const { negocio, hormigas, camaras, entregables } = estado;
  if (negocio.etapa === 'platica') return null;

  const activas = hormigas.filter((h) => h.activada && h.clave !== 'gerenta');
  if (activas.length === 0) return null;
  if (camaras.length === 0) return { texto: 'Tu equipo ya está listo. Baja al hormiguero para verlos trabajar.', boton: null, destino: null };

  const nombre = (clave: string) => ELENCO[clave as ClaveRama].nombre;

  const tareas = estado.tareas ?? [];
  const necesita = activas.find((h) => h.estado === 'te_necesita');
  if (necesita) {
    const camara = camaras.find((c) => c.hormiga === necesita.clave && c.necesita && c.estado !== 'omitido' && c.estado !== 'listo');
    // Sin petición de una habitación, ¿es una tarea suya por decidir? (de una habitación ya aprobada o sin solución por ver)
    const tarea = camara
      ? undefined
      : camaras
          .filter((c) => c.hormiga === necesita.clave && c.estado !== 'esperando_visto_bueno' && c.estado !== 'construyendo')
          .flatMap((c) => tareasPendientes(c, tareas))[0];
    return {
      texto: camara
        ? `${nombre(necesita.clave)} necesita algo tuyo para "${camara.titulo}".`
        : tarea
          ? `${nombre(necesita.clave)} te dejó una tarea: "${tarea.titulo}".`
          : `${nombre(necesita.clave)} te hizo una pregunta.`,
      boton: `Ir con ${nombre(necesita.clave)}`,
      destino: { tipo: 'hormiga', hormiga: necesita.clave, camaraId: camara?.id ?? tarea?.camaraId ?? null },
    };
  }

  const lista = activas.find((h) => h.estado === 'listo_para_ver');
  if (lista) {
    const camara = camaras.find((c) => c.hormiga === lista.clave && c.estado === 'esperando_visto_bueno');
    const que = (camara && entregableDeCamara(camara, entregables)?.titulo.toLowerCase()) || 'algo listo';
    const otra = activas.find((h) => h.estado === 'trabajando' && h.clave !== lista.clave);
    return {
      texto: otra ? `Mientras ${nombre(otra.clave)} sigue trabajando, ${nombre(lista.clave)} ya tiene ${que}.` : `${nombre(lista.clave)} ya tiene ${que}.`,
      boton: `Ver con ${nombre(lista.clave)}`,
      destino: { tipo: 'hormiga', hormiga: lista.clave, camaraId: camara?.id ?? null },
    };
  }

  if (activas.some((h) => h.estado === 'trabajando')) {
    return { texto: 'Tus hormiguitas están trabajando. Yo te aviso en cuanto haya algo que ver.', boton: null, destino: null };
  }

  // Lo que dejó para después se recuerda aquí, una sola vez y sin insistir (no detiene nada).
  const paraDespues = tareas.filter((t) => t.estado === 'despues').length;
  const recordatorio = paraDespues === 1 ? ' Te quedó 1 tarea para después.' : paraDespues > 1 ? ` Te quedaron ${paraDespues} tareas para después.` : '';
  // El resumen no es el final: las hormiguitas siguen listas para lo que les pida.
  return { texto: `¡Ya quedó lo principal! Mira cómo va tu negocio; si quieres más, pídeselo a cualquier hormiguita.${recordatorio}`, boton: 'Ver mi resumen', destino: { tipo: 'resumen' } };
}
