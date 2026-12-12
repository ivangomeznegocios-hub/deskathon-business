/**
 * Núcleo y columna EN MEMORIA, con las mismas firmas de server/tipos.ts. Carril B.
 * Sirven para probar la plática sin base de datos ni servidor (pruebas y server/platica/demo.ts).
 * Usan el reductor compartido, así que el estado se arma igual que en el servidor.
 */
import { CATALOGO } from '../../shared/catalogo';
import type { Activo, Camara, ClaveHormiga, Evento, MensajeVisible, Negocio } from '../../shared/contrato';
import { aplicarEvento, estadoVacio } from '../../shared/reductor';
import type { MensajeIA } from '../ia/tipos';
import { normalizarUrl } from '../nucleo/evidencia';
import type { Archivos, DecisionHormiga, FilaNegocio, Lecturas, Nucleo, Orquesta, PerfilNegocio } from '../tipos';
import type { Deps } from './comun';
import { tipoDeUrl } from './reglas';

let contador = 0;
const nuevoId = (prefijo: string) => `${prefijo}${(++contador).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const ahora = () => new Date().toISOString();

export interface Memoria extends Deps {
  /** Lo que se le pidió a la columna, en orden. */
  llamadas: { metodo: string; args: unknown[] }[];
  decisiones: DecisionHormiga[] | null;
  /** Agrega un mensaje del dueño (como la ruta de mensajes). */
  dueno(negocioId: string, hilo: ClaveHormiga, texto: string, adjuntos?: { id: string; nombre: string; mime: string; bytes: Uint8Array }[]): MensajeVisible;
  /** El dueño contesta una tarjeta. */
  confirmar(negocioId: string, activoId: string, confirmado: 'si' | 'no'): void;
  /** Crea un negocio como lo hace POST /api/negocios. */
  crear(frase: string, enlaces?: string[], id?: string): string;
  /** Mensajes visibles del hilo. */
  hilo(negocioId: string, hilo: ClaveHormiga): MensajeVisible[];
  perfil(negocioId: string): PerfilNegocio;
  /** Abre cámaras de una rama (como el túnel) para probar el mini-chat. */
  abrirTunel(negocioId: string, hormiga: Exclude<ClaveHormiga, 'gerenta'>): Camara[];
  /** Emite un evento cualquiera (para preparar pruebas). */
  emitir(negocioId: string, ev: Omit<Evento, 'id' | 'creadoEn'>): void;
  /** Guarda lecturas de la revisión (para el resumen). */
  lecturas: Map<string, Lecturas>;
}

export function crearMemoria(): Memoria {
  const estados = new Map<string, ReturnType<typeof estadoVacio>>();
  const perfiles = new Map<string, PerfilNegocio>();
  const historiales = new Map<string, MensajeIA[]>();
  const archivosGuardados = new Map<string, { nombre: string; mime: string; bytes: Uint8Array }>();
  const llamadas: Memoria['llamadas'] = [];
  const lecturas = new Map<string, Lecturas>();
  let evento = 0;

  const estado = (id: string) => {
    const e = estados.get(id);
    if (!e) throw new Error(`No existe el negocio ${id}`);
    return e;
  };
  const emitir = (id: string, ev: Omit<Evento, 'id' | 'creadoEn'>) => {
    estados.set(id, aplicarEvento(estado(id), { ...ev, id: ++evento, creadoEn: ahora() } as Evento));
  };
  const fila = (id: string): FilaNegocio => ({ ...estado(id).negocio, perfil: perfiles.get(id) ?? {} });

  const archivos = (id: string): Archivos => ({
    async guardar(a) {
      const archivoId = nuevoId('arc-');
      archivosGuardados.set(archivoId, { nombre: a.nombre, mime: a.mime, bytes: a.bytes });
      return { id: archivoId, nombre: a.nombre, mime: a.mime, peso: a.bytes.byteLength, url: `/f/${archivoId}/${a.nombre}` };
    },
    async leer(archivoId) {
      return archivosGuardados.get(archivoId) ?? null;
    },
    async traer() {
      return null;
    },
  });

  const nucleo: Nucleo = {
    async leerNegocio(id) {
      return estados.has(id) ? fila(id) : null;
    },
    async actualizarNegocio(id, parche) {
      const actual = estado(id).negocio;
      const limpio = Object.fromEntries(Object.entries(parche).filter(([, v]) => v !== undefined));
      const slug = actual.slug ?? (typeof limpio.nombre === 'string' ? limpio.nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : null);
      emitir(id, { tipo: 'negocio.actualizado', datos: { ...actual, ...limpio, slug } as Negocio });
      return fila(id);
    },
    async guardarPerfil(id, parche) {
      const actual = perfiles.get(id) ?? {};
      const nuevo: PerfilNegocio = { ...actual };
      for (const [clave, valor] of Object.entries(parche)) {
        if (valor === undefined) continue;
        if (clave === 'notas') nuevo.notas = { ...(actual.notas ?? {}), ...(valor as Record<string, string>) };
        else (nuevo as Record<string, unknown>)[clave] = valor;
      }
      perfiles.set(id, nuevo);
    },
    async leerLecturas(id) {
      return lecturas.get(id) ?? {};
    },
    async leerEstado(id) {
      return structuredClone(estado(id));
    },
    async leerHilo(id, hilo) {
      return estado(id).mensajes.filter((m) => m.hilo === hilo);
    },
    async decir(id, hilo, x) {
      const camara = x.camaraId ? estado(id).camaras.find((c) => c.id === x.camaraId || c.clave === x.camaraId) : undefined;
      const mensaje: MensajeVisible = {
        id: nuevoId('men-'),
        hilo,
        autor: 'hormiga',
        texto: x.texto,
        botones: (x.botones ?? []).slice(0, 6),
        tarjetas: x.tarjetas ?? [],
        adjuntos: [],
        pide: x.pide ?? null,
        camaraId: camara?.id ?? null,
        creadoEn: ahora(),
        ...(x.presentacion ? { presentacion: true } : {}),
      };
      emitir(id, { tipo: 'mensaje.guardado', datos: mensaje });
      return mensaje;
    },
    async actividad(id, hilo, texto) {
      emitir(id, { tipo: 'hilo.actividad', datos: { hilo, texto } });
    },
    async leerHistorialIA(id, hilo) {
      return structuredClone(historiales.get(`${id}/${hilo}`) ?? []);
    },
    async guardarHistorialIA(id, hilo, mensajes) {
      historiales.set(`${id}/${hilo}`, structuredClone(mensajes));
    },
    async leerActivos(id) {
      return estado(id).activos;
    },
    async proponerActivo(id, a) {
      const normal = normalizarUrl(a.url);
      const previo = estado(id).activos.find((x) => normalizarUrl(x.url) === normal);
      if (previo) {
        const mejorado: Activo = { ...previo, titulo: previo.titulo ?? a.titulo ?? null, descripcion: previo.descripcion ?? a.descripcion ?? null, confirmado: a.origen === 'dueno' ? 'si' : previo.confirmado };
        emitir(id, { tipo: 'activo.guardado', datos: mejorado });
        return mejorado;
      }
      const activo: Activo = {
        id: nuevoId('act-'),
        tipo: a.tipo ?? tipoDeUrl(a.url),
        url: a.url,
        origen: a.origen,
        confirmado: a.origen === 'dueno' ? 'si' : 'pendiente',
        titulo: a.titulo ?? null,
        descripcion: a.descripcion ?? null,
        imagenUrl: a.imagenUrl ?? null,
      };
      emitir(id, { tipo: 'activo.guardado', datos: activo });
      return activo;
    },
    async crearAlerta(id, a) {
      const alerta = { id: nuevoId('ale-'), tipo: a.tipo, titulo: a.titulo, texto: a.texto, fuenteUrl: a.fuenteUrl ?? null, camaraId: a.camaraId ?? null };
      emitir(id, { tipo: 'alerta.creada', datos: alerta });
      return alerta;
    },
    async guardarCompetidor(id, c) {
      const previo = estado(id).competidores.find((x) => x.nombre.toLowerCase() === c.nombre.toLowerCase());
      const competidor = { ...c, id: previo?.id ?? nuevoId('com-') };
      emitir(id, { tipo: 'competidor.guardado', datos: competidor });
      return competidor;
    },
    async anotarParaAsesor(id, a) {
      const item = { id: nuevoId('ase-'), tema: a.tema, nota: a.nota };
      emitir(id, { tipo: 'asesor.anotado', datos: item });
      return item;
    },
    async cerrarResumen(id, c) {
      emitir(id, { tipo: 'resumen.listo', datos: { texto: c.texto, contactoAsesor: c.contactoAsesor ?? null, generadoEn: ahora() } });
    },
    archivos,
    async leerPublicado() {
      return null;
    },
    async leerBorrador() {
      return null;
    },
  };

  const registrar = (metodo: string, ...args: unknown[]) => {
    llamadas.push({ metodo, args });
  };

  const memoria: Memoria = {
    nucleo,
    llamadas,
    decisiones: null,
    // Sin red en las pruebas: su página "no abre" salvo que la prueba ponga otra lectura.
    leerContacto: async (url: string) => ({ url, abre: false, motivo: 'sin red en pruebas', paginas: [], whatsapp: [], telefonos: [], correos: [], redes: [], direccion: null, horario: [], mapas: [], leidoEn: ahora() }),
    orquesta: {} as Orquesta,
    lecturas,
    emitir,
    dueno(negocioId, hilo, texto, adjuntos = []) {
      const refs = adjuntos.map((a) => {
        const id = nuevoId('arc-');
        archivosGuardados.set(id, a);
        return { id, nombre: a.nombre, mime: a.mime, peso: a.bytes.byteLength, url: `/f/${id}/${a.nombre}` };
      });
      const mensaje: MensajeVisible = { id: nuevoId('men-'), hilo, autor: 'dueno', texto, botones: [], tarjetas: [], adjuntos: refs, pide: null, camaraId: null, creadoEn: ahora() };
      emitir(negocioId, { tipo: 'mensaje.guardado', datos: mensaje });
      return mensaje;
    },
    confirmar(negocioId, activoId, confirmado) {
      const activo = estado(negocioId).activos.find((a) => a.id === activoId);
      if (activo) {
        emitir(negocioId, { tipo: 'activo.guardado', datos: { ...activo, confirmado } });
        return;
      }
      // Tarjeta de DATO ("dato-…", sin activo detrás): la respuesta queda en la tarjeta, en su mensaje (como el núcleo).
      const mensaje = [...estado(negocioId).mensajes].reverse().find((x) => x.tarjetas.some((t) => t.activoId === activoId));
      if (mensaje) emitir(negocioId, { tipo: 'mensaje.guardado', datos: { ...mensaje, tarjetas: mensaje.tarjetas.map((t) => (t.activoId === activoId ? { ...t, estado: confirmado } : t)) } });
    },
    crear(frase, enlaces = [], id = nuevoId('neg-')) {
      const negocio: Negocio = { id, slug: null, nombre: null, frase, giro: null, tipo: null, cliente: null, ciudad: null, whatsapp: null, etapa: 'platica', creadoEn: ahora() };
      estados.set(id, estadoVacio(negocio));
      perfiles.set(id, {});
      for (const url of enlaces) {
        emitir(id, { tipo: 'activo.guardado', datos: { id: nuevoId('act-'), tipo: tipoDeUrl(url), url, origen: 'dueno', confirmado: 'si', titulo: null, descripcion: null, imagenUrl: null } });
      }
      memoria.dueno(id, 'gerenta', enlaces.length ? `${frase}\n${enlaces.join('\n')}` : frase);
      return id;
    },
    hilo(negocioId, hilo) {
      return estado(negocioId).mensajes.filter((m) => m.hilo === hilo);
    },
    perfil(negocioId) {
      return perfiles.get(negocioId) ?? {};
    },
    abrirTunel(negocioId, hormiga) {
      const camaras: Camara[] = CATALOGO.filter((c) => c.hormiga === hormiga).map((c, i) => ({
        id: `cam-${c.clave}`,
        hormiga,
        clave: c.clave,
        titulo: c.titulo,
        estado: 'por_revisar',
        semaforo: null,
        porque: null,
        etiqueta: null,
        progreso: null,
        orden: i,
        ordenAtaque: null,
        prioridad: c.prioridad,
        entregableId: null,
        necesita: null,
      }));
      emitir(negocioId, { tipo: 'tunel.creado', datos: { hormiga, camaras } });
      return camaras;
    },
  };

  memoria.orquesta = {
    async activarHormigas(negocioId, decisiones, o) {
      registrar('activarHormigas', negocioId, decisiones, o);
      const temprano = !!o?.temprano || o?.cerrarApertura === false;
      if (!temprano) memoria.decisiones = decisiones;
      // Como la orquesta: cada una que entra queda activada y se presenta (acuerdo B). En un llamado temprano solo se
      // presenta si la Gerenta mandó su presentación; si no, al cierre (con la que llegue o una de respaldo).
      for (const d of decisiones) {
        if (!d.activar) continue;
        const h = estado(negocioId).hormigas.find((x) => x.clave === d.hormiga);
        if (h && !h.activada) emitir(negocioId, { tipo: 'hormiga.llamada', datos: { ...h, activada: true, estado: 'trabajando', motivo: d.motivo } });
        if (temprano && !d.presentacion?.texto?.trim()) continue;
        if (estado(negocioId).mensajes.some((m) => m.hilo === d.hormiga && m.presentacion)) continue;
        const mensaje: MensajeVisible = {
          id: nuevoId('men-'),
          hilo: d.hormiga,
          autor: 'hormiga',
          texto: d.presentacion?.texto ?? `Soy ${d.hormiga}.`,
          botones: (d.presentacion?.botones ?? []).slice(0, 4),
          tarjetas: [],
          adjuntos: [],
          pide: d.presentacion?.pide ?? null,
          camaraId: null,
          creadoEn: ahora(),
          presentacion: true,
        };
        emitir(negocioId, { tipo: 'mensaje.guardado', datos: mensaje });
      }
      if (!temprano) emitir(negocioId, { tipo: 'negocio.actualizado', datos: { ...estado(negocioId).negocio, etapa: 'llamado' } });
    },
    async activarAMano(negocioId, hormiga) {
      registrar('activarAMano', negocioId, hormiga);
    },
    async solicitarRevision(negocioId, hormiga, o) {
      registrar('solicitarRevision', negocioId, hormiga, o);
    },
    async solicitarConstruccion(negocioId, camara, o) {
      registrar('solicitarConstruccion', negocioId, camara, o);
    },
    async turno(negocioId, hilo) {
      registrar('turno', negocioId, hilo);
    },
    async solicitarResumen(negocioId) {
      registrar('solicitarResumen', negocioId);
    },
    async recalcular(negocioId) {
      registrar('recalcular', negocioId);
    },
  };

  return memoria;
}
