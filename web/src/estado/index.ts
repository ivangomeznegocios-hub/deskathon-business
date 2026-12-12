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

function recibir(eventos: Evento[]): void {
  if (eventos.length === 0) return;
  const actual = almacenEstado.leer();
  if (!actual) return;
  const nuevos = eventos.filter((e) => e.id > actual.ultimoEvento);
  if (nuevos.length === 0) return;
  almacenEstado.poner(nuevos.reduce(aplicarEvento, actual));
  for (const ev of nuevos) oyentesEvento.forEach((o) => o(ev));
}

/* ───────────── Sincronía con el servidor (sondeo) ───────────── */

const CADA_MS = ES_SIMULADO ? 300 : 1500;
const FOTO_CADA_MS = 20_000;
let idNegocio: string | null = null;
let reloj: ReturnType<typeof setTimeout> | null = null;
let ultimaFoto = 0;
let fallos = 0;
/** Con la ventana oculta se sigue preguntando, pero despacio: nada se queda congelado si el navegador
 *  avisa mal que está oculto, y al volver ya está al día. */
const OCULTO_CADA_MS = 8000;
let ultimoSondeo = 0;

async function latido(): Promise<void> {
  reloj = null;
  const id = idNegocio;
  if (!id) return;
  if (plataforma.visible() || (!ES_SIMULADO && Date.now() - ultimoSondeo >= OCULTO_CADA_MS)) {
    ultimoSondeo = Date.now();
    try {
      const actual = almacenEstado.leer();
      if (!actual || Date.now() - ultimaFoto > FOTO_CADA_MS) {
        // Foto completa cada tanto: si se escapó un evento, aquí se corrige solo.
        const foto = normalizarEstado(await cliente.leerEstado(id));
        ultimaFoto = Date.now();
        const previo = almacenEstado.leer();
        if (idNegocio === id && (!previo || foto.ultimoEvento >= previo.ultimoEvento)) almacenEstado.poner(foto);
      } else {
        const { eventos } = await cliente.leerEventos(id, actual.ultimoEvento);
        if (idNegocio === id) recibir(eventos);
      }
      fallos = 0;
      if (almacenSesion.leer().sinConexion) almacenSesion.poner((s) => ({ ...s, sinConexion: false }));
    } catch {
      fallos++;
      if (fallos >= 3) almacenSesion.poner((s) => ({ ...s, sinConexion: true }));
    }
  }
  if (idNegocio === id) reloj = setTimeout(latido, Math.min(CADA_MS * (1 + fallos), 10_000));
}

function arrancar(id: string, crudo: EstadoNegocio): void {
  const estado = normalizarEstado(crudo);
  idNegocio = id;
  ultimaFoto = Date.now();
  fallos = 0;
  almacenEstado.poner(estado);
  almacenSesion.poner({ fase: 'activo', error: null, sinConexion: false });
  if (estado.negocio.etapa !== 'platica' && estado.camaras.length > 0) almacenVista.poner((v) => ({ ...v, bajo: true }));
  if (reloj) clearTimeout(reloj);
  reloj = setTimeout(latido, CADA_MS);
  void plataforma.guardar('negocio', id);
  if (plataforma.nombre === 'web' && !ES_SIMULADO) {
    const url = new URL(window.location.href);
    url.searchParams.set('n', id);
    window.history.replaceState(null, '', url);
  }
}

plataforma.alCambiarVisibilidad((visible) => {
  if (visible && idNegocio && !reloj) reloj = setTimeout(latido, 50);
});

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
    if (reloj) clearTimeout(reloj);
    reloj = null;
    await plataforma.guardar('negocio', null);
    almacenEstado.poner(null);
    almacenSesion.poner({ fase: 'inicio', error: null, sinConexion: false });
    ponerVista({ hormiga: null, camaraId: null, resumenAbierto: false, bajo: false, borradores: {} });
  },

  async enviarMensaje(hilo: ClaveHormiga, texto: string, extra: { boton?: string; adjuntos?: ArchivoRef[]; camaraId?: string | null } = {}): Promise<boolean> {
    try {
      const { mensaje } = await cliente.enviarMensaje(id(), { hilo, texto, boton: extra.boton, adjuntos: extra.adjuntos?.map((a) => a.id), camaraId: extra.camaraId ?? null });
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
      const { mensaje } = await cliente.continuarLista(id(), respuestas);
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
      return await cliente.subirArchivo(id(), archivo, nombre);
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
      await cliente.cambiarTarea(id(), tareaId, c);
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
      await cliente.programarRevision(id(), fecha);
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
      void cliente.accionEntregable(id(), e.id, { accion: 'descargado' }).catch(() => undefined);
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

async function intentar(hacer: () => Promise<unknown>): Promise<void> {
  try {
    await hacer();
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
