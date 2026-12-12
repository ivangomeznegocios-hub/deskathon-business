/**
 * REDUCTOR · aplica un evento a la foto del negocio.
 * Función pura: la usan la interfaz (web y panel), el simulador y las pruebas.
 * Como cada evento trae la entidad completa, aplicar dos veces el mismo evento no rompe nada.
 */
import { HORMIGAS, type Camara, type EstadoNegocio, type Evento, type Hormiga, type Negocio } from './contrato';

function guardar<T extends { id: string }>(lista: T[], nuevo: T): T[] {
  const i = lista.findIndex((x) => x.id === nuevo.id);
  if (i === -1) return [...lista, nuevo];
  const copia = lista.slice();
  copia[i] = nuevo;
  return copia;
}

function guardarHormiga(lista: Hormiga[], nueva: Hormiga): Hormiga[] {
  return lista.map((h) => (h.clave === nueva.clave ? nueva : h));
}

function ordenarCamaras(camaras: Camara[]): Camara[] {
  return camaras.slice().sort((a, b) => (a.hormiga === b.hormiga ? a.orden - b.orden : 0));
}

export function estadoVacio(negocio: Negocio): EstadoNegocio {
  return {
    negocio,
    puntaje: { antes: null, ahora: null, desglose: [], faltaRevisar: 0 },
    guia: null,
    hormigas: HORMIGAS.map((clave) => ({
      clave,
      activada: clave === 'gerenta' ? true : null,
      motivo: null,
      estado: clave === 'gerenta' ? 'trabajando' : null,
      progreso: null,
      etiqueta: null,
      orden: null,
    })),
    camaras: [],
    hallazgos: [],
    entregables: [],
    mensajes: [],
    actividad: {},
    activos: [],
    alertas: [],
    competidores: [],
    asesor: [],
    cierre: null,
    tareas: [],
    ultimoEvento: 0,
  };
}

/**
 * Una foto guardada antes de la vuelta del dueño no trae `tareas` (ni otros campos nuevos): se completa aquí.
 * La usan el núcleo al leer de la base y el reductor en cada evento, así que nadie tiene que preguntar.
 */
export function normalizarEstado(estado: EstadoNegocio): EstadoNegocio {
  if (Array.isArray(estado.tareas)) return estado;
  return { ...estado, tareas: [] };
}

export function aplicarEvento(estado: EstadoNegocio, ev: Evento): EstadoNegocio {
  const base: EstadoNegocio = { ...estado, tareas: estado.tareas ?? [], ultimoEvento: Math.max(estado.ultimoEvento, ev.id) };
  switch (ev.tipo) {
    case 'negocio.actualizado':
      return { ...base, negocio: ev.datos };
    case 'puntaje.actualizado':
      return { ...base, puntaje: ev.datos };
    case 'guia.actualizada':
      return { ...base, guia: ev.datos };
    case 'mensaje.guardado':
      return {
        ...base,
        mensajes: guardar(base.mensajes, ev.datos),
        // Al llegar un mensaje de la hormiguita, deja de "estar pensando".
        actividad: ev.datos.autor === 'hormiga' ? { ...base.actividad, [ev.datos.hilo]: null } : base.actividad,
      };
    case 'hilo.actividad':
      return { ...base, actividad: { ...base.actividad, [ev.datos.hilo]: ev.datos.texto } };
    case 'activo.guardado': {
      const activos = guardar(base.activos, ev.datos);
      // Las tarjetas de verificación reflejan el estado del activo.
      const mensajes = base.mensajes.map((m) =>
        m.tarjetas.some((t) => t.activoId === ev.datos.id)
          ? { ...m, tarjetas: m.tarjetas.map((t) => (t.activoId === ev.datos.id ? { ...t, estado: ev.datos.confirmado } : t)) }
          : m,
      );
      return { ...base, activos, mensajes };
    }
    case 'hormiga.llamada':
    case 'hormiga.descartada':
    case 'hormiga.estado':
      return { ...base, hormigas: guardarHormiga(base.hormigas, ev.datos) };
    case 'tunel.creado': {
      let camaras = base.camaras;
      for (const c of ev.datos.camaras) camaras = guardar(camaras, c);
      return { ...base, camaras: ordenarCamaras(camaras) };
    }
    case 'camara.estado':
      return { ...base, camaras: ordenarCamaras(guardar(base.camaras, ev.datos)) };
    case 'hallazgo.guardado':
      return { ...base, hallazgos: guardar(base.hallazgos, ev.datos) };
    case 'entregable.guardado':
    case 'entregable.listo':
    case 'entregable.miniatura':
      return { ...base, entregables: guardar(base.entregables, ev.datos) };
    case 'alerta.creada':
      return { ...base, alertas: guardar(base.alertas, ev.datos) };
    case 'competidor.guardado':
      return { ...base, competidores: guardar(base.competidores, ev.datos) };
    case 'asesor.anotado':
      return { ...base, asesor: guardar(base.asesor, ev.datos) };
    case 'resumen.listo':
      return { ...base, cierre: ev.datos };
    case 'tarea.guardada':
      return { ...base, tareas: guardar(base.tareas ?? [], ev.datos) };
    case 'aviso':
      return base;
    default: {
      // Evento desconocido (interfaz más vieja que el servidor): se ignora sin romper.
      return base;
    }
  }
}

export function aplicarEventos(estado: EstadoNegocio, eventos: Evento[]): EstadoNegocio {
  return eventos.reduce(aplicarEvento, estado);
}

/* ───────────── Lecturas derivadas que usan varias piezas de la interfaz ───────────── */

export function camarasDe(estado: EstadoNegocio, hormiga: string): Camara[] {
  return estado.camaras.filter((c) => c.hormiga === hormiga);
}

export function entregableDe(estado: EstadoNegocio, camara: Camara) {
  return camara.entregableId ? estado.entregables.find((e) => e.id === camara.entregableId) ?? null : null;
}

export function hallazgosDe(estado: EstadoNegocio, camaraId: string) {
  return estado.hallazgos.filter((h) => h.camaraId === camaraId);
}

export function mensajesDe(estado: EstadoNegocio, hilo: string) {
  return estado.mensajes.filter((m) => m.hilo === hilo);
}

/** Tareas del dueño de una habitación (en el orden en que llegaron). */
export function tareasDe(estado: EstadoNegocio, camaraId: string) {
  return (estado.tareas ?? []).filter((t) => t.camaraId === camaraId);
}

/**
 * La presentación de una hormiguita (acuerdo B): su mensaje marcado con `presentacion: true`, o null si todavía no
 * se presenta (p. ej. llamada temprano: se presenta al cerrar la apertura). Negocios de antes de la vuelta del dueño
 * no tienen ninguna.
 */
export function presentacionDe(estado: EstadoNegocio, hilo: string) {
  return estado.mensajes.find((m) => m.hilo === hilo && m.autor === 'hormiga' && m.presentacion) ?? null;
}

/** Orden de ataque: 1, 2, 3… con lo que conviene resolver primero. */
export function ordenDeAtaque(estado: EstadoNegocio): Camara[] {
  return estado.camaras
    .filter((c) => c.ordenAtaque != null)
    .sort((a, b) => (a.ordenAtaque as number) - (b.ordenAtaque as number));
}
