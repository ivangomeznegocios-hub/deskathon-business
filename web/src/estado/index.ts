/**
 * ESTADO DE LA INTERFAZ · una sola puerta para leer y actuar.
 *
 *   const estado = useEstado();            // foto viva del negocio (o null antes de empezar)
 *   const sesion = useSesion();            // 'inicio' | 'cargando' | 'activo' + error
 *   const vista  = useVista();             // qué está abierto, borradores
 *   acciones.empezar(frase, enlaces)       // crea el negocio y arranca todo
 *   acciones.enviarMensaje('marca', 'más rosa', { boton?, camaraId? })
 *   acciones.continuarLista([{ activoId, confirmado }])   // la lista de la Gerenta + "Continuar", en una llamada
 *   acciones.finalizarCamara(camaraId)     // "Dar por terminada"
 *   acciones.tarea(tareaId, 'hecha' | 'descartada' | 'despues', respuesta?)
 *   acciones.programarRevision('2026-12-26' | null)
 *   alEvento((ev) => …)                    // cada evento crudo (para animaciones)
 *   urlPropia('/f/abc/logo.png')           // dirección completa de una ruta propia
 *
 * Dueño: coordinador. Los carriles de interfaz solo lo usan.
 */
import { strToU8, zipSync } from 'fflate';
import { useSyncExternalStore } from 'react';
import type {
  AccionCamara,
  AccionEntregable,
  ArchivoRef,
  CambioTarea,
  ClaveHormiga,
  ClaveRama,
  ClienteApi,
  Entregable,
  EstadoNegocio,
  Evento,
} from '../../../shared/contrato';
import { aplicarEvento, normalizarEstado } from '../../../shared/reductor';
import { plataforma } from '../plataforma';
import { clienteHttp } from './http';
import { RAPIDO_MS, SIMULADO_MS, esperaSiguiente, hayAlgoVivo, tocaFoto } from './ritmo';
import { clienteSimulado } from './simulado';

/* ───────────── Modo ───────────── */

const parametros = new URLSearchParams(globalThis.location?.search ?? '');

export const ES_SIMULADO = parametros.has('simulado') || import.meta.env.VITE_SIMULADO === '1';
const cliente: ClienteApi = ES_SIMULADO ? clienteSimulado : clienteHttp;

/** Convierte una ruta propia ("/f/…", "/s/…") en dirección completa. Lo demás lo deja igual. */
export function urlPropia(ruta: string | null | undefined): string {
  if (!ruta) return '';
  if (!ruta.startsWith('/')) return ruta;
  if (ES_SIMULADO && /^\/(s|l)\//.test(ruta)) return `${import.meta.env.BASE_URL}demo/landing.html`;
  return plataforma.origenApi + ruta;
}

/* ───────────── Almacén mínimo ───────────── */

function crearAlmacen<T>(inicial: T) {
  let valor = inicial;
  const oyentes = new Set<() => void>();
  return {
    leer: () => valor,
    poner(nuevo: T | ((anterior: T) => T)) {
      const siguiente = typeof nuevo === 'function' ? (nuevo as (a: T) => T)(valor) : nuevo;
      if (Object.is(siguiente, valor)) return;
      valor = siguiente;
      oyentes.forEach((o) => o());
    },
    suscribir(o: () => void) {
      oyentes.add(o);
      return () => {
        oyentes.delete(o);
      };
    },
  };
}

export interface Sesion {
  fase: 'inicio' | 'cargando' | 'activo';
  /** Mensaje llano para mostrarle al dueño, o null. */
  error: string | null;
  /** true mientras no hay conexión con el servidor. */
  sinConexion: boolean;
}

export interface Vista {
  /** Hormiguita cuyo espacio de trabajo está abierto. */
  hormiga: ClaveHormiga | null;
  /** Cámara abierta (su ficha). */
  camaraId: string | null;
  resumenAbierto: boolean;
  /** El dueño ya bajó al hormiguero (escena 3 en adelante). */
  bajo: boolean;
  /** Ya no se usa: "Modo tranquilo" se quitó (las animaciones van siempre). Siempre false. */
  tranquilo: boolean;
  /** Texto a medio escribir por hilo: no se pierde al cambiar de hormiguita. */
  borradores: Partial<Record<ClaveHormiga, string>>;
}

const almacenEstado = crearAlmacen<EstadoNegocio | null>(null);
const almacenSesion = crearAlmacen<Sesion>({ fase: 'inicio', error: null, sinConexion: false });
const almacenVista = crearAlmacen<Vista>({ hormiga: null, camaraId: null, resumenAbierto: false, bajo: false, tranquilo: false, borradores: {} });

export const useEstado = () => useSyncExternalStore(almacenEstado.suscribir, almacenEstado.leer);
export const useSesion = () => useSyncExternalStore(almacenSesion.suscribir, almacenSesion.leer);
export const useVista = () => useSyncExternalStore(almacenVista.suscribir, almacenVista.leer);

/** Lectura directa, fuera de React. */
export const leerEstado = almacenEstado.leer;
export const leerVista = almacenVista.leer;

/* ───────────── Eventos crudos (animaciones) ───────────── */

const oyentesEvento = new Set<(ev: Evento) => void>();

/** Avísame de cada evento que llega (¡fum!, ¡pum!, globitos…). Devuelve cómo darse de baja. */
export function alEvento(oyente: (ev: Evento) => void): () => void {
  oyentesEvento.add(oyente);
  return () => {
    oyentesEvento.delete(oyente);
  };
}

/** Aplica los eventos nuevos. Devuelve si hubo alguno (una novedad: el ritmo vuelve a rápido). */
function recibir(eventos: Evento[]): boolean {
  if (eventos.length === 0) return false;
  const actual = almacenEstado.leer();
  if (!actual) return false;
  const nuevos = eventos.filter((e) => e.id > actual.ultimoEvento);
  if (nuevos.length === 0) return false;
  almacenEstado.poner(nuevos.reduce(aplicarEvento, actual));
  for (const ev of nuevos) oyentesEvento.forEach((o) => o(ev));
  return true;
}

/* ───────────── Sincronía con el servidor (sondeo) ───────────── */
// Lo publicado paga cada pregunta. El ritmo vive en ./ritmo (funciones puras con pruebas): rápido mientras hay
// algo vivo o justo después de una acción del dueño; quieto, cada vez más espaciado; oculto, más despacio (8 s
// con algo vivo, 30 s o más quieto) y en pausa solo tras 30 min quieto. Oculto nunca congela de golpe: hay
// navegadores (el de Deska, el panel) que dicen «oculto» mientras el dueño sí está viendo.

let idNegocio: string | null = null;
let reloj: ReturnType<typeof setTimeout> | null = null;
/** Cuándo toca la siguiente pregunta (Infinity = en pausa). */
let proximo = Infinity;
/** Hay una pregunta en camino; `otraVez`: alguien pidió preguntar mientras tanto. */
let enCamino = false;
let otraVez = false;
/** La siguiente pregunta trae la foto completa (al volver a la pantalla o tras un fallo). */
let fotoPedida = false;
let ultimaFoto = 0;
let ultimoSondeo = 0;
/** Última acción del dueño o última novedad del servidor: de aquí se mide qué tan quieto está todo. */
let ultimaNovedad = 0;
/** Último toque del dueño en la pantalla (dedo, ratón o teclado). */
let ultimoToque = 0;
let fallos = 0;
/** Si el dueño tocó la pantalla hace menos de esto, se está viendo aunque el navegador diga que no. */
const TOQUE_VISTA_MS = 60_000;

function programar(ms: number | null): void {
  if (reloj) clearTimeout(reloj);
  reloj = null;
  proximo = ms == null ? Infinity : Date.now() + ms;
  if (ms != null && idNegocio) reloj = setTimeout(latido, ms);
}

/** Pregunta ya (si hay una pregunta en camino, en cuanto vuelva). `foto`: trae el estado completo. */
function preguntarYa(foto = false): void {
  if (foto) fotoPedida = true;
  if (!idNegocio) return;
  if (enCamino) otraVez = true;
  else programar(0);
}

/** El dueño hizo algo que cambia cosas: ritmo rápido mientras se hace y, al terminar, se pregunta de inmediato. */
function trasAccion<T>(promesa: Promise<T>): Promise<T> {
  ultimaNovedad = Date.now();
  return promesa.finally(() => {
    ultimaNovedad = Date.now();
    preguntarYa();
  });
}

function aLaVista(): boolean {
  return plataforma.visible() || Date.now() - ultimoToque < TOQUE_VISTA_MS;
}

async function latido(): Promise<void> {
  reloj = null;
  const id = idNegocio;
  if (!id) return;
  if (enCamino) {
    otraVez = true;
    return;
  }
  const visible = aLaVista();
  // Si el reloj sonó, se pregunta: la cadencia (también oculto) la decide `esperaSiguiente`.
  // Solo el simulado conserva lo de antes: oculto no pregunta (no cuesta nada y no hay navegador que engañe).
  if (visible || !ES_SIMULADO) {
    enCamino = true;
    ultimoSondeo = Date.now();
    try {
      const actual = almacenEstado.leer();
      if (!actual || tocaFoto({ simulado: ES_SIMULADO, hayEstado: true, msDesdeFoto: Date.now() - ultimaFoto, pedida: fotoPedida })) {
        // Foto completa solo cuando hace falta: si se escapó un evento, aquí se corrige solo.
        fotoPedida = false;
        const foto = normalizarEstado(await cliente.leerEstado(id));
        ultimaFoto = Date.now();
        const previo = almacenEstado.leer();
        if (idNegocio === id && (!previo || foto.ultimoEvento >= previo.ultimoEvento)) {
          if (previo && foto.ultimoEvento > previo.ultimoEvento) ultimaNovedad = Date.now();
          almacenEstado.poner(foto);
        }
      } else {
        const { eventos } = await cliente.leerEventos(id, actual.ultimoEvento);
        if (idNegocio === id && recibir(eventos)) ultimaNovedad = Date.now();
      }
      fallos = 0;
      if (almacenSesion.leer().sinConexion) almacenSesion.poner((s) => ({ ...s, sinConexion: false }));
    } catch {
      fallos++;
      fotoPedida = true;
      if (fallos >= 3) almacenSesion.poner((s) => ({ ...s, sinConexion: true }));
    } finally {
      enCamino = false;
    }
  }
  if (otraVez) {
    otraVez = false;
    programar(0);
    return;
  }
  if (idNegocio !== id) return;
  const estado = almacenEstado.leer();
  programar(esperaSiguiente({ simulado: ES_SIMULADO, visible, vivo: !!estado && hayAlgoVivo(estado, Date.now()), msDesdeNovedad: Date.now() - ultimaNovedad, fallos }));
}

function arrancar(id: string, crudo: EstadoNegocio): void {
  const estado = normalizarEstado(crudo);
  idNegocio = id;
  ultimaFoto = Date.now();
  ultimaNovedad = Date.now();
  fallos = 0;
  almacenEstado.poner(estado);
  almacenSesion.poner({ fase: 'activo', error: null, sinConexion: false });
  if (estado.negocio.etapa !== 'platica' && estado.camaras.length > 0) almacenVista.poner((v) => ({ ...v, bajo: true }));
  programar(ES_SIMULADO ? SIMULADO_MS : RAPIDO_MS);
  void plataforma.guardar('negocio', id);
  if (plataforma.nombre === 'web' && !ES_SIMULADO) {
    const url = new URL(window.location.href);
    url.searchParams.set('n', id);
    window.history.replaceState(null, '', url);
  }
}

// Al volver a la pantalla se pone al día de inmediato (con la foto completa: pudo pasar mucho mientras no se veía).
plataforma.alCambiarVisibilidad((visible) => {
  if (visible) preguntarYa(!ES_SIMULADO);
});

// El dueño toca la pantalla después de un rato quieta (o el navegador decía que no se veía): se pone al día ya.
function alTocar(): void {
  const ahora = Date.now();
  ultimoToque = ahora;
  // Si estaba en pausa (oculto y quieto mucho rato), trae la foto completa: pudo pasar mucho.
  if (idNegocio && !enCamino && proximo - ahora > 5000 && ahora - ultimoSondeo > 10_000) preguntarYa(proximo === Infinity && !ES_SIMULADO);
}
for (const tipo of ['pointerdown', 'keydown', 'wheel', 'touchstart']) globalThis.addEventListener?.(tipo, alTocar, { passive: true, capture: true });

function mensajeDe(e: unknown): string {
  return e instanceof Error && e.message ? e.message : 'Algo no salió bien. Vuelve a intentar en un momento.';
}

function id(): string {
  if (!idNegocio) throw new Error('Todavía no hay un negocio abierto.');
  return idNegocio;
}

function ponerVista(parche: Partial<Vista>): void {
  almacenVista.poner((v) => ({ ...v, ...parche }));
}

/* ───────────── Acciones ───────────── */

export const acciones = {
  /** Escena 0 → 1: crea el negocio con la frase y los enlaces. */
  async empezar(frase: string, enlaces: string[] = []): Promise<boolean> {
    almacenSesion.poner({ fase: 'cargando', error: null, sinConexion: false });
    try {
      const r = await cliente.crearNegocio({ frase, enlaces });
      arrancar(r.id, r.estado);
      ponerVista({ hormiga: 'gerenta', camaraId: null, resumenAbierto: false, bajo: false });
      return true;
    } catch (e) {
      almacenSesion.poner({ fase: 'inicio', error: mensajeDe(e), sinConexion: false });
      return false;
    }
  },

  /** Al abrir la página: si ya había un negocio (en la liga o en la memoria), lo retoma. */
  async retomar(): Promise<boolean> {
    const guardado = ES_SIMULADO ? null : (parametros.get('n') ?? (await plataforma.leer('negocio')));
    if (!guardado) return false;
    almacenSesion.poner({ fase: 'cargando', error: null, sinConexion: false });
    try {
      arrancar(guardado, await cliente.leerEstado(guardado));
      return true;
    } catch {
      almacenSesion.poner({ fase: 'inicio', error: null, sinConexion: false });
      return false;
    }
  },

  /** Olvida el negocio abierto y vuelve a la escena 0. */
  async empezarDeNuevo(): Promise<void> {
    idNegocio = null;
    programar(null);
    await plataforma.guardar('negocio', null);
    almacenEstado.poner(null);
    almacenSesion.poner({ fase: 'inicio', error: null, sinConexion: false });
    ponerVista({ hormiga: null, camaraId: null, resumenAbierto: false, bajo: false, borradores: {} });
  },

  async enviarMensaje(hilo: ClaveHormiga, texto: string, extra: { boton?: string; adjuntos?: ArchivoRef[]; camaraId?: string | null } = {}): Promise<boolean> {
    try {
      const { mensaje } = await trasAccion(cliente.enviarMensaje(id(), { hilo, texto, boton: extra.boton, adjuntos: extra.adjuntos?.map((a) => a.id), camaraId: extra.camaraId ?? null }));
      const actual = almacenEstado.leer();
      if (actual && !actual.mensajes.some((m) => m.id === mensaje.id)) almacenEstado.poner({ ...actual, mensajes: [...actual.mensajes, mensaje] });
      // Una respuesta rápida o una tarjeta no deben borrar lo que el dueño estaba escribiendo.
      almacenVista.poner((v) => ((v.borradores[hilo] ?? '').trim() === texto.trim() ? { ...v, borradores: { ...v.borradores, [hilo]: '' } } : v));
      return true;
    } catch (e) {
      almacenSesion.poner((s) => ({ ...s, error: mensajeDe(e) }));
      return false;
    }
  },

  async confirmarActivo(activoId: string, confirmado: 'si' | 'no'): Promise<void> {
    await intentar(() => cliente.confirmarActivo(id(), activoId, confirmado));
  },

  /**
   * "Continuar" de la lista de confirmación (acuerdo A). `respuestas`: SOLO los renglones que el dueño marcó
   * ('si') o rechazó a propósito ('no'); los que no tocó no se mandan (se quedan sin usar). Después avisa a la
   * Gerenta con un solo "Continuar" para que siga sin esperar a nadie. Devuelve false si algo falló.
   */
  async continuarLista(respuestas: { activoId: string; confirmado: 'si' | 'no' }[]): Promise<boolean> {
    try {
      // Una sola llamada: los renglones tocados y el "Continuar" (antes eran una por renglón).
      const { mensaje } = await trasAccion(cliente.continuarLista(id(), respuestas));
      const actual = almacenEstado.leer();
      if (mensaje && actual && !actual.mensajes.some((m) => m.id === mensaje.id)) almacenEstado.poner({ ...actual, mensajes: [...actual.mensajes, mensaje] });
      return true;
    } catch (e) {
      almacenSesion.poner((s) => ({ ...s, error: mensajeDe(e) }));
      return false;
    }
  },

  /** Sube una foto, captura o archivo. Devuelve su referencia o null si falló. */
  async subirArchivo(archivo: Blob, nombre: string): Promise<ArchivoRef | null> {
    try {
      return await trasAccion(cliente.subirArchivo(id(), archivo, nombre));
    } catch (e) {
      almacenSesion.poner((s) => ({ ...s, error: mensajeDe(e) }));
      return null;
    }
  },

  async activarHormiga(hormiga: ClaveRama): Promise<void> {
    await intentar(() => cliente.activarHormiga(id(), hormiga));
  },

  async accionEntregable(entregableId: string, a: AccionEntregable): Promise<void> {
    await intentar(() => cliente.accionEntregable(id(), entregableId, a));
  },

  async accionCamara(camaraId: string, a: AccionCamara): Promise<void> {
    await intentar(() => cliente.accionCamara(id(), camaraId, a));
  },

  /** "Dar por terminada" (acuerdo C). Igual que `accionCamara(camaraId, { accion: 'finalizar' })`. */
  async finalizarCamara(camaraId: string): Promise<void> {
    await intentar(() => cliente.accionCamara(id(), camaraId, { accion: 'finalizar' }));
  },

  /** Tarea del dueño (acuerdo D): "Ya lo hice" (`hecha`, con su usuario o enlace si lo `pide`) · "No lo quiero" (`descartada`) · "Después" (`despues`). */
  async cambiarTarea(tareaId: string, c: CambioTarea): Promise<boolean> {
    try {
      await trasAccion(cliente.cambiarTarea(id(), tareaId, c));
      return true;
    } catch (e) {
      almacenSesion.poner((s) => ({ ...s, error: mensajeDe(e) }));
      return false;
    }
  },

  /** Lo mismo que `cambiarTarea`, con la forma que propuso A5: `acciones.tarea(id, 'hecha', '@usuario')`. */
  tarea(tareaId: string, estado: CambioTarea['estado'], respuesta?: string | null): Promise<boolean> {
    return acciones.cambiarTarea(tareaId, { estado, respuesta: respuesta ?? null });
  },

  /** Próxima revisión (acuerdo F): "AAAA-MM-DD", o null para quitarla. */
  async programarRevision(fecha: string | null): Promise<boolean> {
    try {
      await trasAccion(cliente.programarRevision(id(), fecha));
      return true;
    } catch (e) {
      almacenSesion.poner((s) => ({ ...s, error: mensajeDe(e) }));
      return false;
    }
  },

  async pedirResumen(): Promise<void> {
    await intentar(() => cliente.pedirResumen(id()));
  },

  /** "Descárgalo": un archivo se guarda tal cual; varios se van en un ZIP. Marca el entregable como descargado. */
  async descargarEntregable(e: Entregable): Promise<boolean> {
    try {
      if (e.archivos.length === 1) {
        const unico = e.archivos[0];
        await plataforma.guardarArchivo(await bajar(unico.url), unico.nombre);
      } else if (e.archivos.length > 1) {
        await guardarZip(e.archivos.map((a) => ({ ruta: a.nombre, url: a.url })), nombreDeArchivo(e.titulo));
      } else {
        return false;
      }
      void trasAccion(cliente.accionEntregable(id(), e.id, { accion: 'descargado' })).catch(() => undefined);
      return true;
    } catch (err) {
      almacenSesion.poner((s) => ({ ...s, error: mensajeDe(err) }));
      return false;
    }
  },

  /** "Descargar todo mi paquete": arma el ZIP en el navegador. */
  async descargarPaquete(): Promise<boolean> {
    try {
      const paquete = await cliente.leerPaquete(id());
      if (paquete.archivos.length === 0) return false;
      await guardarZip(paquete.archivos, paquete.nombre);
      return true;
    } catch (err) {
      almacenSesion.poner((s) => ({ ...s, error: mensajeDe(err) }));
      return false;
    }
  },

  quitarError(): void {
    almacenSesion.poner((s) => ({ ...s, error: null }));
  },
};

/** Acciones del dueño que cambian algo en el servidor: al terminar se pregunta de inmediato (`trasAccion`). */
async function intentar(hacer: () => Promise<unknown>): Promise<void> {
  try {
    await trasAccion(hacer());
  } catch (e) {
    almacenSesion.poner((s) => ({ ...s, error: mensajeDe(e) }));
  }
}

async function bajar(ruta: string): Promise<Blob> {
  // Un archivo que ya viene dentro de la página (`data:`, como en la demostración) se convierte aquí mismo:
  // dentro del panel de Deska no se puede pedir por red.
  if (ruta.startsWith('data:')) return datosABlob(ruta);
  const respuesta = await fetch(urlPropia(ruta));
  if (!respuesta.ok) throw new Error('No pudimos bajar uno de tus archivos. Vuelve a intentar.');
  return respuesta.blob();
}

function datosABlob(url: string): Blob {
  const coma = url.indexOf(',');
  const cabeza = url.slice(5, coma);
  const datos = url.slice(coma + 1);
  const tipo = cabeza.split(';')[0] || 'text/plain';
  if (/;base64/i.test(cabeza)) {
    const binario = atob(datos);
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
    return new Blob([bytes], { type: tipo });
  }
  return new Blob([decodeURIComponent(datos)], { type: tipo });
}

function nombreDeArchivo(texto: string): string {
  return (
    texto
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'deskant'
  );
}

async function guardarZip(archivos: { ruta: string; url: string }[], nombre: string): Promise<void> {
  const contenido: Record<string, Uint8Array> = {};
  for (const a of archivos) {
    try {
      contenido[a.ruta] = new Uint8Array(await (await bajar(a.url)).arrayBuffer());
    } catch {
      contenido[`${a.ruta}.no-se-pudo-bajar.txt`] = strToU8('Este archivo no se pudo bajar. Vuelve a intentar desde tu hormiguero.');
    }
  }
  const zip = zipSync(contenido, { level: 0 });
  await plataforma.guardarArchivo(new Blob([zip as BlobPart], { type: 'application/zip' }), `${nombre}.zip`);
}

/* ───────────── Vista (qué está abierto) ───────────── */

export const vista = {
  /** Abre el espacio de trabajo de una hormiguita (dock, túnel o píldora guía). Nunca se llama sola a la fuerza. */
  abrirHormiga(hormiga: ClaveHormiga, camaraId: string | null = null): void {
    ponerVista({ hormiga, camaraId, resumenAbierto: false });
  },
  /** Abre la ficha de una cámara. */
  abrirCamara(camaraId: string): void {
    const camara = almacenEstado.leer()?.camaras.find((c) => c.id === camaraId);
    if (camara) ponerVista({ hormiga: camara.hormiga, camaraId, resumenAbierto: false });
  },
  cerrar(): void {
    ponerVista({ hormiga: null, camaraId: null });
  },
  abrirResumen(): void {
    ponerVista({ resumenAbierto: true });
  },
  cerrarResumen(): void {
    ponerVista({ resumenAbierto: false });
  },
  /** "Bajar al hormiguero ↓". */
  bajar(): void {
    ponerVista({ bajo: true });
  },
  /**
   * Ya no existe "Modo tranquilo" (vuelta del dueño: las animaciones van SIEMPRE). Se queda vacía para no
   * romper a quien todavía la llame; no pausa nada.
   */
  alternarTranquilo(): void {
    ponerVista({ tranquilo: false });
    globalThis.document?.documentElement.classList.remove('modo-tranquilo');
  },
  escribirBorrador(hilo: ClaveHormiga, texto: string): void {
    almacenVista.poner((v) => ({ ...v, borradores: { ...v.borradores, [hilo]: texto } }));
  },
};

// Quien alguna vez tocó "Modo tranquilo" lo tenía guardado: se olvida para que nadie se quede sin animaciones.
void plataforma.leer('tranquilo').then((valor) => {
  if (valor != null) void plataforma.guardar('tranquilo', null);
  globalThis.document?.documentElement.classList.remove('modo-tranquilo');
});
