/**
 * SERVIDOR SIMULADO · vive en el navegador, sin red y sin costo.
 * Reproduce el recorrido completo del negocio de ejemplo con los MISMOS eventos del contrato.
 *
 *   http://127.0.0.1:5173/?simulado            recorrido normal
 *   …/?simulado&velocidad=5                    cinco veces más rápido
 *   …/?simulado&auto                           contesta sola la plática de la Gerenta
 *
 * Dueño: coordinador. Carriles A1 y A2: si necesitan otro caso en el guion, pídanlo en docs/pedidos.md.
 */
import { CATALOGO, elementoDe } from '../../../shared/catalogo';
import type {
  AccionCamara,
  AccionEntregable,
  ArchivoRef,
  Camara,
  ClaveHormiga,
  ClaveRama,
  ClienteApi,
  DatosEvento,
  Entregable,
  EstadoNegocio,
  Evento,
  Hormiga,
  MensajeVisible,
  TipoEntregable,
  TipoEvento,
} from '../../../shared/contrato';
import { ELENCO } from '../../../shared/contrato';
import * as D from '../../../shared/ejemplo';
import { aplicarEvento, estadoVacio } from '../../../shared/reductor';
import { calcularEstadoHormiga, calcularGuia, calcularOrdenAtaque, calcularPuntaje, camaraEsperaConstruccion, camaraTerminada } from '../../../shared/reglas';

const parametros = new URLSearchParams(globalThis.location?.search ?? '');
const VELOCIDAD = Math.max(0.25, Number(parametros.get('velocidad') ?? 1) || 1);
const AUTO = parametros.has('auto');

let estado: EstadoNegocio | null = null;
const bitacora: Evento[] = [];
let siguiente = 1;
let nMensaje = 0;
let pasoPlatica = 0;
let construyendo = 0;
const colaConstruccion: string[] = [];
const ramasRevisadas = new Set<ClaveRama>();

const luego = (ms: number, hacer: () => void) => setTimeout(hacer, ms / VELOCIDAD);
const copia = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const ahora = () => new Date().toISOString();

function emitir<T extends TipoEvento>(tipo: T, datos: DatosEvento<T>): void {
  if (!estado) return;
  const evento = { id: siguiente++, tipo, datos: copia(datos), creadoEn: ahora() } as Evento;
  bitacora.push(evento);
  estado = aplicarEvento(estado, evento);
}

/** Lo que el dueño subió en esta demostración (para que su foto salga en su mensaje). */
const subidos = new Map<string, ArchivoRef>();

function decir(hilo: ClaveHormiga, autor: MensajeVisible['autor'], texto: string, extra: Partial<MensajeVisible> = {}): MensajeVisible {
  const mensaje: MensajeVisible = { id: `men-${++nMensaje}`, hilo, autor, texto, botones: [], tarjetas: [], adjuntos: [], pide: null, camaraId: null, creadoEn: ahora(), ...extra };
  emitir('mensaje.guardado', mensaje);
  return mensaje;
}

const camara = (id: string) => estado!.camaras.find((c) => c.id === id);
const hormiga = (clave: ClaveHormiga) => estado!.hormigas.find((h) => h.clave === clave) as Hormiga;
const ponerCamara = (id: string, parche: Partial<Camara>) => {
  const actual = camara(id);
  if (actual) emitir('camara.estado', { ...actual, ...parche });
};

/** Cámaras que muestran un mismo entregable: la principal y las que la tienen como `principal`. */
function camarasDelEntregable(clavePrincipal: string): Camara[] {
  return estado!.camaras.filter((c) => c.clave === clavePrincipal || elementoDe(c.clave)?.principal === clavePrincipal);
}

/* ───────────── Reglas compartidas con el servidor ───────────── */

function recalcular(): void {
  if (!estado) return;
  for (const h of estado.hormigas) {
    if (h.clave === 'gerenta' || !h.activada) continue;
    const suyas = estado.camaras.filter((c) => c.hormiga === h.clave);
    if (suyas.length === 0) continue;
    const { estado: nuevo, progreso } = calcularEstadoHormiga(suyas);
    if (h.estado !== nuevo || h.progreso !== progreso) emitir('hormiga.estado', { ...h, estado: nuevo, progreso, etiqueta: nuevo === 'trabajando' ? h.etiqueta : null });
  }
  const puntaje = calcularPuntaje(estado.camaras, estado.puntaje.antes != null ? estado.puntaje : null);
  if (JSON.stringify(puntaje) !== JSON.stringify(estado.puntaje)) emitir('puntaje.actualizado', puntaje);

  const orden = calcularOrdenAtaque(estado.camaras, new Set(estado.alertas.map((a) => a.camaraId).filter(Boolean) as string[]));
  for (const c of estado.camaras) {
    const n = orden.get(c.id) ?? null;
    if (c.ordenAtaque !== n) emitir('camara.estado', { ...c, ordenAtaque: n });
  }

  const activas = estado.hormigas.filter((h) => h.activada && h.clave !== 'gerenta');
  if (estado.negocio.etapa === 'trabajando' && activas.length > 0 && activas.every((h) => h.estado === 'termino')) {
    emitir('negocio.actualizado', { ...estado.negocio, etapa: 'resumen' });
    if (!estado.cierre) emitir('resumen.listo', { texto: D.CIERRE_RESUMEN_DEMO, contactoAsesor: { texto: 'Hablar con un asesor de Punto Empresarios', url: 'https://puntoempresarios.club' }, generadoEn: ahora() });
  }
  const guia = calcularGuia(estado);
  if (guia && JSON.stringify(guia) !== JSON.stringify(estado.guia)) emitir('guia.actualizada', guia);
}

/* ───────────── Escena 1 · plática con la Gerenta ───────────── */

function turnoGerenta(): void {
  if (!estado) return;
  const paso = D.PLATICA_DEMO[pasoPlatica];
  if (!paso) {
    decir('gerenta', 'hormiga', D.CIERRE_PLATICA_DEMO);
    luego(1400, llamar);
    return;
  }
  emitir('hilo.actividad', { hilo: 'gerenta', texto: paso.actividad ?? 'Anotando tu respuesta…' });
  luego(paso.actividad ? 2600 : 1000, () => {
    const tarjetas = (paso.tarjetas ?? []).map((id) => {
      const activo = D.ACTIVOS_DEMO.find((a) => a.id === id)!;
      emitir('activo.guardado', activo);
      return { activoId: activo.id, tipo: activo.tipo, titulo: activo.titulo ?? '', url: activo.url, descripcion: activo.descripcion, imagenUrl: activo.imagenUrl, estado: 'pendiente' as const };
    });
    decir('gerenta', 'hormiga', paso.texto, { botones: (paso.botones ?? []).map((t) => ({ valor: t, texto: t })), tarjetas });
    if (AUTO) {
      luego(900, () => {
        if (tarjetas.length > 0) tarjetas.forEach((t) => void clienteSimulado.confirmarActivo('demo', t.activoId, 'si'));
        else void clienteSimulado.enviarMensaje('demo', { hilo: 'gerenta', texto: paso.botones?.[0] ?? 'Sí' });
      });
    }
  });
}

/* ───────────── Escenas 2 y 3 · el llamado y los túneles ───────────── */

function llamar(): void {
  if (!estado) return;
  emitir('negocio.actualizado', { ...estado.negocio, etapa: 'llamado' });
  let orden = 0;
  D.LLAMADO_DEMO.forEach((d, i) => {
    luego(700 * (i + 1), () => {
      const base = hormiga(d.hormiga);
      if (d.activar) emitir('hormiga.llamada', { ...base, activada: true, motivo: d.motivo, estado: 'trabajando', progreso: 0, orden: orden++ });
      else emitir('hormiga.descartada', { ...base, activada: false, motivo: d.motivo, estado: null, progreso: null });
    });
  });
  luego(700 * (D.LLAMADO_DEMO.length + 2), () => {
    const activas = D.LLAMADO_DEMO.filter((d) => d.activar).map((d) => d.hormiga);
    activas.forEach((h, i) => luego(650 * i, () => abrirTunel(h, 900)));
    luego(650 * activas.length, () => {
      emitir('negocio.actualizado', { ...estado!.negocio, etapa: 'trabajando' });
      recalcular();
    });
  });
}

function abrirTunel(h: ClaveRama, esperaRevision: number): void {
  emitir('tunel.creado', { hormiga: h, camaras: D.camarasDemo(h) });
  luego(esperaRevision, () => revisar(h, 0));
}

/* ───────────── Escena 4 · revisión y construcción en paralelo ───────────── */

function revisar(h: ClaveRama, indice: number): void {
  if (!estado) return;
  const suyas = estado.camaras.filter((c) => c.hormiga === h);
  const actual = suyas[indice];
  if (!actual) {
    ramasRevisadas.add(h);
    alTerminarRevision();
    return;
  }
  const r = D.REVISION_DEMO[actual.clave];
  ponerCamara(actual.id, { estado: 'revisando', etiqueta: r.revisando, progreso: 0.4 });
  emitir('hormiga.estado', { ...hormiga(h), etiqueta: r.revisando });
  luego(1700 + Math.random() * 900, () => {
    emitir('hallazgo.guardado', D.hallazgoDemo(actual.clave));
    ponerCamara(actual.id, { estado: 'semaforo', semaforo: r.semaforo, porque: r.porque, etiqueta: null, progreso: null });
    recalcular();
    revisar(h, indice + 1);
  });
}

function alTerminarRevision(): void {
  if (!estado) return;
  const activas = estado.hormigas.filter((h) => h.activada && h.clave !== 'gerenta').map((h) => h.clave as ClaveRama);
  if (estado.alertas.length === 0 && activas.every((h) => ramasRevisadas.has(h))) {
    D.ALERTAS_DEMO.forEach((a) => emitir('alerta.creada', a));
    D.COMPETIDORES_DEMO.forEach((c) => emitir('competidor.guardado', c));
    D.ASESOR_DEMO.forEach((a) => emitir('asesor.anotado', a));
  }
  recalcular();
  for (const c of estado.camaras) {
    const principal = !elementoDe(c.clave)?.principal;
    if (principal && camaraEsperaConstruccion(c) && !c.entregableId && !colaConstruccion.includes(c.id)) colaConstruccion.push(c.id);
  }
  colaConstruccion.sort((a, b) => (camara(a)?.ordenAtaque ?? 99) - (camara(b)?.ordenAtaque ?? 99));
  despachar();
}

function despachar(): void {
  while (construyendo < 3 && colaConstruccion.length > 0) {
    const id = colaConstruccion.shift() as string;
    const c = camara(id);
    if (c) construir(c.clave, 1, null);
  }
}

function construir(clave: string, version: number, comentario: string | null, opcion: string | null = null): void {
  if (!estado) return;
  const tipo = elementoDe(clave)?.solucion as TipoEntregable;
  const grupo = camarasDelEntregable(clave);
  const etiqueta = D.etiquetaConstruyendo(clave);
  construyendo++;
  grupo.forEach((c) => ponerCamara(c.id, { estado: 'construyendo', etiqueta: c.clave === clave ? etiqueta : D.etiquetaConstruyendo(c.clave), progreso: 0.15 }));
  const h = grupo[0]?.hormiga;
  if (h) emitir('hormiga.estado', { ...hormiga(h), estado: 'trabajando', etiqueta });
  luego(1600, () => grupo.forEach((c) => ponerCamara(c.id, { progreso: 0.6 })));
  luego(3600 + Math.random() * 1800, () => {
    const entregable: Entregable = D.entregableDemo(tipo, version);
    entregable.actualizadoEn = ahora();
    if (comentario) entregable.versiones[version - 1].comentarioDueno = comentario;
    if (opcion) {
      entregable.vista = entregable.vista.map((b) => (b.tipo === 'opciones' ? { ...b, elegida: opcion } : b));
    }
    emitir('entregable.listo', entregable);
    grupo.forEach((c) => ponerCamara(c.id, { estado: 'esperando_visto_bueno', etiqueta: null, progreso: null, entregableId: entregable.id }));
    construyendo--;
    recalcular();
    despachar();
  });
}

/* ───────────── Cliente ───────────── */

function iniciar(frase: string): EstadoNegocio {
  bitacora.length = 0;
  siguiente = 1;
  nMensaje = 0;
  pasoPlatica = 0;
  construyendo = 0;
  colaConstruccion.length = 0;
  ramasRevisadas.clear();
  estado = estadoVacio({ ...D.NEGOCIO_DEMO, frase, creadoEn: ahora() });
  decir('gerenta', 'dueno', frase);
  decir('gerenta', 'hormiga', '¡Perfecto, buenísimo! Dame un momento, voy a buscarte en internet.');
  luego(500, turnoGerenta);
  return copia(estado);
}

function entregable(id: string): Entregable {
  const e = estado?.entregables.find((x) => x.id === id);
  if (!e) throw new Error('Ese entregable no existe en el simulador.');
  return e;
}

function clavePrincipalDe(e: Entregable): string {
  return camara(e.camaraId)?.clave ?? CATALOGO.find((x) => x.solucion === e.tipo && !x.principal)!.clave;
}

export const clienteSimulado: ClienteApi = {
  async crearNegocio({ frase }) {
    return { id: D.NEGOCIO_DEMO.id, estado: iniciar(frase || D.NEGOCIO_DEMO.frase) };
  },

  async leerEstado() {
    if (!estado) iniciar(D.NEGOCIO_DEMO.frase);
    return copia(estado as EstadoNegocio);
  },

  async leerEventos(_id, desde) {
    return { eventos: copia(bitacora.filter((e) => e.id > desde)), ultimo: siguiente - 1 };
  },

  async enviarMensaje(_id, m) {
    const adjuntos = (m.adjuntos ?? []).map((id) => subidos.get(id)).filter((a): a is ArchivoRef => !!a);
    const mensaje = decir(m.hilo, 'dueno', m.texto, { camaraId: m.camaraId ?? null, adjuntos });
    if (m.hilo === 'gerenta') {
      if (estado?.negocio.etapa === 'platica') {
        pasoPlatica++;
        turnoGerenta();
      } else {
        emitir('hilo.actividad', { hilo: 'gerenta', texto: 'Pensando…' });
        luego(1400, () => decir('gerenta', 'hormiga', 'Anotado. Si es un tema de ventas, cobros o legal, lo dejo en la lista para tu asesor.'));
      }
    } else {
      emitir('hilo.actividad', { hilo: m.hilo, texto: 'Leyendo tu mensaje…' });
      luego(1600, () => decir(m.hilo, 'hormiga', `¡Va! Lo tomo en cuenta. Si quieres que lo rehaga con eso, toca "Hazlo de nuevo" y te lo dejo listo.`, { camaraId: m.camaraId ?? null }));
    }
    return { mensaje: copia(mensaje) };
  },

  async confirmarActivo(_id, activoId, confirmado) {
    const activo = estado?.activos.find((a) => a.id === activoId);
    if (!activo) return;
    emitir('activo.guardado', { ...activo, confirmado });
    const pendientes = estado!.activos.some((a) => a.confirmado === 'pendiente');
    if (!pendientes && estado!.negocio.etapa === 'platica' && pasoPlatica === 0) {
      pasoPlatica++;
      turnoGerenta();
    }
  },

  async subirArchivo(_id, archivo, nombre): Promise<ArchivoRef> {
    const ref: ArchivoRef = { id: `arc-${Date.now()}-${subidos.size}`, nombre, mime: archivo.type || 'application/octet-stream', peso: archivo.size, url: URL.createObjectURL(archivo) };
    subidos.set(ref.id, ref);
    return ref;
  },

  async activarHormiga(_id, clave) {
    const h = hormiga(clave);
    if (h.activada) return;
    const orden = estado!.hormigas.filter((x) => x.activada && x.clave !== 'gerenta').length;
    emitir('hormiga.llamada', { ...h, activada: true, motivo: 'La activaste tú.', estado: 'trabajando', progreso: 0, orden });
    luego(900, () => abrirTunel(clave, 900));
  },

  async accionEntregable(_id, entregableId, a: AccionEntregable) {
    const e = entregable(entregableId);
    const clave = clavePrincipalDe(e);
    const grupo = camarasDelEntregable(clave);
    switch (a.accion) {
      case 'me_gusta':
        emitir('entregable.guardado', { ...e, estado: 'aprobado', actualizadoEn: ahora() });
        grupo.forEach((c) => ponerCamara(c.id, { estado: 'listo' }));
        break;
      case 'descargado':
        emitir('entregable.guardado', { ...e, descargado: true, estado: e.estado === 'listo' ? 'aprobado' : e.estado, actualizadoEn: ahora() });
        grupo.forEach((c) => ponerCamara(c.id, { estado: 'listo' }));
        break;
      case 'publicar':
        emitir('entregable.guardado', { ...e, estado: 'publicado', publicadoUrl: `/s/${estado!.negocio.slug}`, actualizadoEn: ahora() });
        grupo.forEach((c) => ponerCamara(c.id, { estado: 'listo' }));
        break;
      case 'hazlo_de_nuevo':
        emitir('entregable.guardado', { ...e, estado: 'construyendo', actualizadoEn: ahora() });
        construir(clave, e.version + 1, a.comentario ?? null);
        break;
      case 'elegir':
        emitir('entregable.guardado', { ...e, estado: 'construyendo', actualizadoEn: ahora() });
        construir(clave, e.version + 1, null, a.opcion);
        break;
      case 'despues':
        grupo.forEach((c) => ponerCamara(c.id, { estado: 'omitido' }));
        break;
      case 'retomar':
        grupo.forEach((c) => ponerCamara(c.id, { estado: 'esperando_visto_bueno' }));
        break;
    }
    recalcular();
  },

  async accionCamara(_id, camaraId, a: AccionCamara) {
    const c = camara(camaraId);
    if (!c) return;
    if (a.accion === 'omitir') ponerCamara(c.id, { estado: 'omitido', etiqueta: null, progreso: null });
    else ponerCamara(c.id, { estado: c.entregableId ? 'esperando_visto_bueno' : 'semaforo' });
    recalcular();
  },

  async pedirResumen() {
    if (!estado) return;
    emitir('hilo.actividad', { hilo: 'gerenta', texto: 'Preparando tu resumen…' });
    luego(1500, () => {
      emitir('hilo.actividad', { hilo: 'gerenta', texto: null });
      emitir('resumen.listo', { texto: D.CIERRE_RESUMEN_DEMO, contactoAsesor: { texto: 'Hablar con un asesor de Punto Empresarios', url: 'https://puntoempresarios.club' }, generadoEn: ahora() });
    });
  },

  async leerPaquete() {
    const leeme = `Paquete de demostración de ${ELENCO.gerenta.nombre} · Dulce Lupita\n\nEn el recorrido real aquí vienen tu logo, tu manual, tus publicaciones, tu QR y tu página.`;
    return { nombre: 'dulce-lupita-deskant', archivos: [{ ruta: 'LEEME.txt', url: `data:text/plain;charset=utf-8,${encodeURIComponent(leeme)}`, peso: leeme.length }] };
  },
};

/** ¿Ya terminó todo lo de esta cámara? (útil para depurar el guion) */
export function depurarSimulador() {
  return { estado, bitacora, pendientes: estado?.camaras.filter((c) => !camaraTerminada(c)).map((c) => c.clave) };
}
