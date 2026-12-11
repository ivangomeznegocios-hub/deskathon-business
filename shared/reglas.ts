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
  type EstadoHormiga,
  type EstadoNegocio,
  type Guia,
  type Puntaje,
} from './contrato';

const VALOR: Record<string, number> = { verde: 1, amarillo: 0.5, rojo: 0 };

/** ¿La cámara ya no tiene nada pendiente por parte de las hormiguitas ni del dueño? */
export function camaraTerminada(c: Camara): boolean {
  if (c.estado === 'listo' || c.estado === 'omitido') return true;
  if (c.estado !== 'semaforo') return false;
  if (c.necesita) return false;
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
    const resuelta = ahora && c.estado === 'listo';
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
 * El "Antes" se congela la primera vez que la revisión está completa.
 */
export function calcularPuntaje(camaras: Camara[], antesGuardado: Puntaje | null): Puntaje {
  const completa = revisionCompleta(camaras);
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

/** Estado del dock para una rama. `preguntaPendiente`: su último mensaje espera respuesta del dueño. */
export function calcularEstadoHormiga(suyas: Camara[], preguntaPendiente = false): { estado: EstadoHormiga; progreso: number } {
  const total = suyas.length || 1;
  const hechas = suyas.filter((c) => camaraTerminada(c) || c.estado === 'esperando_visto_bueno').length;
  const progreso = Math.round((hechas / total) * 100) / 100;
  if (suyas.some((c) => c.necesita && c.estado !== 'omitido' && c.estado !== 'listo') || preguntaPendiente) return { estado: 'te_necesita', progreso };
  if (suyas.some((c) => c.estado === 'esperando_visto_bueno')) return { estado: 'listo_para_ver', progreso };
  if (suyas.some((c) => !camaraTerminada(c))) return { estado: 'trabajando', progreso };
  return { estado: 'termino', progreso: 1 };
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

  const necesita = activas.find((h) => h.estado === 'te_necesita');
  if (necesita) {
    const camara = camaras.find((c) => c.hormiga === necesita.clave && c.necesita && c.estado !== 'omitido' && c.estado !== 'listo');
    return {
      texto: camara ? `${nombre(necesita.clave)} necesita algo tuyo para "${camara.titulo}".` : `${nombre(necesita.clave)} te hizo una pregunta.`,
      boton: `Ir con ${nombre(necesita.clave)}`,
      destino: { tipo: 'hormiga', hormiga: necesita.clave, camaraId: camara?.id ?? null },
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

  return { texto: '¡Ya quedó lo principal! Vamos a ver cómo va tu negocio.', boton: 'Ver mi resumen', destino: { tipo: 'resumen' } };
}
