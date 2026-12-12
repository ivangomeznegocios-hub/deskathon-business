/**
 * NÚCLEO · datos, eventos y archivos de cada negocio.
 *
 * Idea central: la foto del negocio (EstadoNegocio) solo cambia aplicando EVENTOS con el reductor
 * compartido (shared/reductor.ts), dentro de una transacción con el renglón del negocio bloqueado.
 * Así nunca se pierde un cambio aunque varios trabajos escriban a la vez, y la interfaz ve
 * exactamente lo mismo que el servidor.
 *
 *   import { nucleo } from '../nucleo';
 *   await nucleo.decir(id, 'gerenta', { texto: '¡Hola!' });
 *
 * Dueño: coordinador.
 */
import { createHash, randomBytes } from 'node:crypto';
import {
  HORMIGAS,
  esRama,
  type Activo,
  type Alerta,
  type ArchivoRef,
  type AsesorItem,
  type Camara,
  type CambioTarea,
  type ClaveHormiga,
  type ClaveRama,
  type Competidor,
  type DatosEvento,
  type EstadoNegocio,
  type EstadoTarea,
  type Evento,
  type Hormiga,
  type MensajeVisible,
  type Negocio,
  type Tarea,
  type TipoActivo,
  type TipoEntregable,
  type TipoEvento,
} from '../../shared/contrato';
import { CATALOGO_AL_TERMINAR, PREGUNTA_PERSONALIZADO } from '../../shared/catalogo';
import { aplicarEvento, estadoVacio, normalizarEstado } from '../../shared/reductor';
import { calcularEstadoHormiga, calcularGuia, calcularOrdenAtaque, calcularPuntaje, camaraTerminada } from '../../shared/reglas';
import { db, j, type Conexion } from '../db';
import type { MensajeIA } from '../ia/tipos';
import type { Archivos, FilaNegocio, KitMarca, Lecturas, Nucleo, PerfilNegocio, SitioGuardado, TareaNueva } from '../tipos';
import { normalizarUrl } from './evidencia';
import { kitNeutro, mezclarKit } from './kit';

/* ═══════════════════════════ Utilidades ═══════════════════════════ */

const ALFABETO = 'abcdefghijkmnpqrstuvwxyz23456789'; // 32 símbolos: 5 bits cada uno

/** Identificador al azar, imposible de adivinar. 24 símbolos = 120 bits. */
export function nuevoId(largo = 10, prefijo = ''): string {
  const bytes = randomBytes(largo);
  let salida = '';
  for (let i = 0; i < largo; i++) salida += ALFABETO[bytes[i] & 31];
  return prefijo + salida;
}

export const ahora = () => new Date().toISOString();

export class ErrorNucleo extends Error {
  constructor(
    public codigo: string,
    mensaje: string,
    public estadoHttp = 400,
  ) {
    super(mensaje);
    this.name = 'ErrorNucleo';
  }
}

export const noExiste = () => new ErrorNucleo('no_existe', 'No encontramos ese negocio. Puede que la liga esté incompleta.', 404);

/** "Dulce Lupita Pastelería" → "dulce-lupita-pasteleria" */
export function hacerSlug(nombre: string): string {
  const base = nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' y ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return base || 'negocio';
}

const RESERVADOS = new Set(['borrador', 'api', 'demo', 'admin', 'f', 's', 'l', 'recursos', 'assets', 'www', 'deskant', 'hormigia']);

export function tipoDeEnlace(url: string): TipoActivo {
  let sitio = '';
  try {
    sitio = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return 'otro';
  }
  if (/(^|\.)instagram\.com$/.test(sitio)) return 'instagram';
  if (/(^|\.)(facebook|fb)\.com$/.test(sitio) || sitio === 'fb.me') return 'facebook';
  if (/(^|\.)tiktok\.com$/.test(sitio)) return 'tiktok';
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(sitio)) return 'youtube';
  if (/(^|\.)linkedin\.com$/.test(sitio)) return 'linkedin';
  if (/(^|\.)(twitter|x)\.com$/.test(sitio)) return 'x';
  if (/(^|\.)pinterest\.[a-z.]+$/.test(sitio)) return 'pinterest';
  if (sitio === 'wa.me' || /(^|\.)whatsapp\.com$/.test(sitio) || sitio === 'wa.link') return 'whatsapp';
  if (sitio === 'maps.app.goo.gl' || sitio === 'g.page' || sitio === 'g.co' || (/(^|\.)google\.[a-z.]+$/.test(sitio) && /\/maps|[?&]cid=/.test(url)) || sitio === 'goo.gl') return 'google_maps';
  if (/(^|\.)(mercadolibre|mercadoshops|amazon|etsy|ebay|shein|temu)\.[a-z.]+$/.test(sitio)) return 'marketplace';
  return 'sitio';
}

/** Acepta "instagram.com/dulce" o "www.dulce.mx" y lo deja con https. null si no parece dirección. */
export function limpiarEnlace(crudo: string): string | null {
  let t = crudo.trim();
  if (!t) return null;
  if (/^@[\w.]{2,30}$/.test(t)) return null; // un @usuario solo no dice de qué red es
  if (!/^https?:\/\//i.test(t)) t = `https://${t}`;
  try {
    const u = new URL(t);
    if (!u.hostname.includes('.') || /\s/.test(u.hostname)) return null;
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.toString();
  } catch {
    return null;
  }
}

/* ═══════════════════════════ La mutación ═══════════════════════════ */

/** Datos internos del negocio que la interfaz no ve. */
export interface Interno {
  /** Paso del guion provisional de la Gerenta (solo sin el carril B o con IA simulada). */
  pasoPlatica?: number;
  /** Ya se pidió el cierre del resumen. */
  resumenPedido?: boolean;
  [otro: string]: unknown;
}

export interface Mutacion {
  readonly id: string;
  /** Foto vigente. No la edites a mano: cambia solo con `emitir`. */
  readonly estado: EstadoNegocio;
  /** Solo si pediste `perfil: true`. Edítalo directo. */
  perfil: PerfilNegocio;
  /** Solo si pediste `lecturas: true`. Edítalo directo. */
  lecturas: Lecturas;
  interno: Interno;
  emitir<T extends TipoEvento>(tipo: T, datos: DatosEvento<T>): void;
  /** Por id o por clave del catálogo ("marca.logo"). */
  camara(idOClave: string): Camara | undefined;
  ponerCamara(idOClave: string, parche: Partial<Camara>): Camara | undefined;
  hormiga(clave: ClaveHormiga): Hormiga;
  ponerHormiga(clave: ClaveHormiga, parche: Partial<Hormiga>, tipo?: 'hormiga.estado' | 'hormiga.llamada' | 'hormiga.descartada'): void;
  /** Calificación, orden de ataque, dock, etapa y píldora guía. */
  recalcular(): void;
  /** Consulta dentro de la misma transacción. */
  sql<T = Record<string, any>>(sql: string, parametros?: unknown[]): Promise<T[]>;
  /** Se corre cuando la transacción ya quedó guardada (para encolar trabajos, por ejemplo). */
  despues(efecto: () => unknown): void;
}

/** Lo que la columna conecta al arrancar para no importar en círculo. */
export const ganchos: {
  alLlegarAlResumen?: (negocioId: string) => unknown;
  /** ¿Hay quién construya este tipo de solución? (lo conecta server/registro.ts). Sin gancho: no. */
  puedeConstruir?: (tipo: TipoEntregable) => boolean;
} = {};

/**
 * Trabajo personalizado: cuando todas las habitaciones de un túnel ya quedaron (terminadas u omitidas), se abre
 * su habitación "Trabajo personalizado" y su hormiguita pregunta en qué se pone a trabajar. Solo después de la
 * apertura y solo si hay quién construya lo que pidan (con IA real, si no hay constructora no aparece).
 */
function abrirPersonalizadas(m: Mutacion): void {
  const etapa = m.estado.negocio.etapa;
  if (etapa === 'platica' || etapa === 'llamado') return;
  for (const elemento of CATALOGO_AL_TERMINAR) {
    if (!elemento.solucion || !ganchos.puedeConstruir?.(elemento.solucion)) continue;
    const rama = elemento.hormiga;
    if (!m.hormiga(rama)?.activada) continue;
    const suyas = m.estado.camaras.filter((c) => c.hormiga === rama);
    if (suyas.length === 0 || suyas.some((c) => c.clave === elemento.clave)) continue;
    if (!suyas.every((c) => camaraTerminada(c, m.estado.tareas ?? []))) continue;
    const camara: Camara = {
      id: nuevoId(10, 'cam-'),
      hormiga: rama,
      clave: elemento.clave,
      titulo: elemento.titulo,
      estado: 'semaforo',
      semaforo: null,
      porque: 'Pídeme lo que quieras y me pongo a trabajar.',
      etiqueta: null,
      progreso: null,
      orden: Math.max(...suyas.map((c) => c.orden)) + 1,
      ordenAtaque: null,
      prioridad: elemento.prioridad,
      entregableId: null,
      necesita: null,
    };
    // Primero recuerda (una vez) lo que dejó para después; al último, la pregunta: así es lo que queda a la vista.
    recordarTareas(m, rama);
    m.emitir('tunel.creado', { hormiga: rama, camaras: [camara] });
    m.emitir('mensaje.guardado', { id: nuevoId(10, 'men-'), hilo: rama, autor: 'hormiga', texto: PREGUNTA_PERSONALIZADO[rama], botones: [], tarjetas: [], adjuntos: [], pide: null, camaraId: camara.id, creadoEn: ahora() });
  }
}

function preguntaPendiente(estado: EstadoNegocio, hilo: ClaveHormiga): boolean {
  for (let i = estado.mensajes.length - 1; i >= 0; i--) {
    const m = estado.mensajes[i];
    if (m.hilo !== hilo) continue;
    if (m.autor !== 'hormiga') return false;
    return m.botones.length > 0 || m.pide != null || m.tarjetas.some((t) => t.estado === 'pendiente');
  }
  return false;
}

/** Igualdad de contenido, sin importar el orden de las llaves (Postgres las reordena al guardar). */
function igual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((x, i) => igual(x, b[i]));
  }
  const oa = a as Record<string, unknown>;
  const ob = b as Record<string, unknown>;
  const ka = Object.keys(oa).filter((k) => oa[k] !== undefined);
  const kb = Object.keys(ob).filter((k) => ob[k] !== undefined);
  return ka.length === kb.length && ka.every((k) => igual(oa[k], ob[k]));
}

/**
 * Cuando una hormiguita termina lo básico (o al llegar al resumen), recuerda UNA vez, sin preguntar ni insistir, lo
 * que el dueño dejó para después en sus habitaciones, con el enlace a esa habitación. No lleva botones: no la pone en
 * "Te necesita". `rama`: solo las de esa hormiguita.
 */
function recordarTareas(m: Mutacion, rama?: ClaveRama): void {
  const ya = (m.interno.tareasRecordadas ?? {}) as Record<string, true>;
  const porRama = new Map<string, Tarea[]>();
  for (const t of m.estado.tareas ?? []) {
    if (t.estado !== 'despues' || ya[t.id] || (rama && t.hormiga !== rama)) continue;
    porRama.set(t.hormiga, [...(porRama.get(t.hormiga) ?? []), t]);
  }
  if (porRama.size === 0) return;
  const nuevas = { ...ya };
  for (const [rama, tareas] of porRama) {
    const [primera, ...resto] = tareas;
    const mas = resto.length === 1 ? ' y 1 más' : resto.length > 1 ? ` y ${resto.length} más` : '';
    const texto = `Te recuerdo, sin prisa: dejaste para después «${primera.titulo}»${mas}. Cuando quieras, en su habitación tocas "Ya lo hice" o "No lo quiero".`;
    m.emitir('mensaje.guardado', { id: nuevoId(10, 'men-'), hilo: rama as ClaveHormiga, autor: 'hormiga', texto, botones: [], tarjetas: [], adjuntos: [], pide: null, camaraId: primera.camaraId, creadoEn: ahora() });
    for (const t of tareas) nuevas[t.id] = true;
  }
  m.interno.tareasRecordadas = nuevas;
}

function recalcular(m: Mutacion): void {
  abrirPersonalizadas(m);

  for (const clave of HORMIGAS) {
    const h = m.hormiga(clave);
    if (!h.activada) continue;
    if (clave === 'gerenta') {
      const espera = preguntaPendiente(m.estado, 'gerenta');
      const nuevo = espera ? 'te_necesita' : m.estado.negocio.etapa === 'platica' ? 'trabajando' : 'termino';
      if (h.estado !== nuevo) m.ponerHormiga('gerenta', { estado: nuevo });
      continue;
    }
    const suyas = m.estado.camaras.filter((c) => c.hormiga === clave);
    if (suyas.length === 0) continue;
    const { estado, progreso } = calcularEstadoHormiga(suyas, preguntaPendiente(m.estado, clave), m.estado.tareas ?? []);
    if (h.estado !== estado || h.progreso !== progreso) m.ponerHormiga(clave, { estado, progreso, etiqueta: estado === 'trabajando' ? h.etiqueta : null });
  }

  // Durante la apertura las hormiguitas revisan temprano con datos que todavía cambian: el "Antes" se congela
  // cuando ya se trabaja (después del cierre y de la segunda vuelta de lo que cambió).
  const etapa = m.estado.negocio.etapa;
  const puntaje = calcularPuntaje(m.estado.camaras, m.estado.puntaje.antes != null ? m.estado.puntaje : null, { congelar: etapa === 'trabajando' || etapa === 'resumen' });
  if (!igual(puntaje, m.estado.puntaje)) m.emitir('puntaje.actualizado', puntaje);

  const conAlerta = new Set(m.estado.alertas.map((a) => a.camaraId).filter(Boolean) as string[]);
  const orden = calcularOrdenAtaque(m.estado.camaras, conAlerta);
  for (const c of m.estado.camaras) {
    const n = orden.get(c.id) ?? null;
    if (c.ordenAtaque !== n) m.emitir('camara.estado', { ...c, ordenAtaque: n });
  }

  const activas = m.estado.hormigas.filter((h) => h.activada && h.clave !== 'gerenta');
  if (m.estado.negocio.etapa === 'trabajando' && activas.length > 0 && activas.every((h) => h.estado === 'termino')) {
    m.emitir('negocio.actualizado', { ...m.estado.negocio, etapa: 'resumen' });
    recordarTareas(m);
    if (!m.estado.cierre && !m.interno.resumenPedido) {
      m.interno.resumenPedido = true;
      m.despues(() => ganchos.alLlegarAlResumen?.(m.id));
    }
  }

  const guia = calcularGuia(m.estado);
  if (guia && !igual(guia, m.estado.guia)) m.emitir('guia.actualizada', guia);
}

interface OpcionesMutar {
  perfil?: boolean;
  lecturas?: boolean;
}

/**
 * Cambia un negocio de forma segura. `hacer` debe ser rápido: NADA de IA ni de red aquí dentro
 * (el renglón del negocio está bloqueado mientras corre).
 */
export async function mutar<T>(negocioId: string, hacer: (m: Mutacion) => T | Promise<T>, o: OpcionesMutar = {}): Promise<T> {
  const base = await db();
  const efectos: (() => unknown)[] = [];
  const resultado = await base.tx(async (c: Conexion) => {
    const columnas = ['estado', 'interno', 'slug', ...(o.perfil ? ['perfil'] : []), ...(o.lecturas ? ['lecturas'] : [])];
    const filas = await c.consultar(`SELECT ${columnas.join(', ')} FROM negocio WHERE id = $1::text FOR UPDATE`, [negocioId]);
    const fila = filas[0];
    if (!fila) throw noExiste();

    let estado = normalizarEstado(fila.estado as EstadoNegocio);
    const interno = (fila.interno ?? {}) as Interno;
    const perfil = (o.perfil ? (fila.perfil ?? {}) : {}) as PerfilNegocio;
    const lecturas = (o.lecturas ? (fila.lecturas ?? {}) : {}) as Lecturas;
    const antes = { interno: JSON.stringify(interno), perfil: o.perfil ? JSON.stringify(perfil) : '', lecturas: o.lecturas ? JSON.stringify(lecturas) : '' };
    const eventos: Evento[] = [];

    const buscarCamara = (idOClave: string) => estado.camaras.find((x) => x.id === idOClave) ?? estado.camaras.find((x) => x.clave === idOClave);

    const m: Mutacion = {
      id: negocioId,
      get estado() {
        return estado;
      },
      perfil,
      lecturas,
      interno,
      emitir(tipo, datos) {
        const evento = { id: estado.ultimoEvento + 1, tipo, datos: structuredClone(datos), creadoEn: ahora() } as Evento;
        eventos.push(evento);
        estado = aplicarEvento(estado, evento);
      },
      camara: buscarCamara,
      ponerCamara(idOClave, parche) {
        const actual = buscarCamara(idOClave);
        if (!actual) return undefined;
        const nueva = { ...actual, ...parche };
        if (igual(nueva, actual)) return actual;
        m.emitir('camara.estado', nueva);
        return nueva;
      },
      hormiga(clave) {
        return estado.hormigas.find((h) => h.clave === clave) as Hormiga;
      },
      ponerHormiga(clave, parche, tipo = 'hormiga.estado') {
        const actual = m.hormiga(clave);
        const nueva = { ...actual, ...parche };
        if (tipo === 'hormiga.estado' && igual(nueva, actual)) return;
        m.emitir(tipo, nueva);
      },
      recalcular() {
        recalcular(m);
      },
      sql(sql, parametros) {
        return c.consultar(sql, parametros);
      },
      despues(efecto) {
        efectos.push(efecto);
      },
    };

    const r = await hacer(m);

    const cambios: string[] = [];
    const parametros: unknown[] = [negocioId];
    const poner = (columna: string, valor: unknown, json = true) => {
      parametros.push(json ? j(valor) : valor);
      cambios.push(`${columna} = $${parametros.length}${json ? '::text::jsonb' : '::text'}`);
    };
    if (eventos.length > 0) poner('estado', estado);
    if (JSON.stringify(interno) !== antes.interno) poner('interno', interno);
    if (o.perfil && JSON.stringify(perfil) !== antes.perfil) poner('perfil', perfil);
    if (o.lecturas && JSON.stringify(lecturas) !== antes.lecturas) poner('lecturas', lecturas);
    if ((estado.negocio.slug ?? null) !== (fila.slug ?? null)) poner('slug', estado.negocio.slug, false);

    if (eventos.length > 0) {
      parametros.push(j(eventos));
      await c.consultar(
        `WITH nuevos AS (
           INSERT INTO evento (negocio_id, id, tipo, datos, creado_en)
           SELECT $1::text, x.id, x.tipo, x.datos, x."creadoEn"
           FROM jsonb_to_recordset($${parametros.length}::text::jsonb) AS x(id int, tipo text, datos jsonb, "creadoEn" text)
         )
         UPDATE negocio SET ${cambios.join(', ')} WHERE id = $1::text`,
        parametros,
      );
    } else if (cambios.length > 0) {
      await c.consultar(`UPDATE negocio SET ${cambios.join(', ')} WHERE id = $1::text`, parametros);
    }
    return r;
  });
  for (const efecto of efectos) {
    try {
      await efecto();
    } catch (e) {
      console.error('[núcleo] falló un efecto posterior', e);
    }
  }
  return resultado;
}

/* ═══════════════════════════ Lecturas simples ═══════════════════════════ */

export interface FilaCompleta {
  estado: EstadoNegocio;
  perfil: PerfilNegocio;
  lecturas: Lecturas;
  interno: Interno;
}

export async function leerFila(negocioId: string): Promise<FilaCompleta | null> {
  const base = await db();
  const filas = await base.consultar('SELECT estado, perfil, lecturas, interno FROM negocio WHERE id = $1::text', [negocioId]);
  const f = filas[0];
  return f ? { estado: normalizarEstado(f.estado), perfil: f.perfil ?? {}, lecturas: f.lecturas ?? {}, interno: f.interno ?? {} } : null;
}

export function filaNegocio(estado: EstadoNegocio, perfil: PerfilNegocio): FilaNegocio {
  const n = estado.negocio;
  return { id: n.id, slug: n.slug, nombre: n.nombre, frase: n.frase, giro: n.giro, tipo: n.tipo, cliente: n.cliente, ciudad: n.ciudad, whatsapp: n.whatsapp, etapa: n.etapa, perfil, creadoEn: n.creadoEn, ...(n.proximaRevision ? { proximaRevision: n.proximaRevision } : {}) };
}

/** Marca vigente: la del perfil o, mientras no haya, la neutra con el nombre del negocio. */
export function kitDe(estado: EstadoNegocio, perfil: PerfilNegocio): KitMarca {
  const kit = perfil.marca ?? kitNeutro(estado.negocio.nombre);
  return estado.negocio.nombre && (!kit.nombre || kit.nombre === 'Tu negocio') ? { ...kit, nombre: estado.negocio.nombre } : kit;
}

async function slugLibre(base: string, negocioId: string): Promise<string> {
  const datos = await db();
  let candidato = RESERVADOS.has(base) ? `${base}-negocio` : base;
  for (let intento = 0; intento < 6; intento++) {
    const ocupado = await datos.consultar('SELECT id FROM negocio WHERE slug = $1::text AND id <> $2::text', [candidato, negocioId]);
    if (ocupado.length === 0) return candidato;
    candidato = `${base}-${nuevoId(intento < 3 ? 3 : 6)}`;
  }
  return `${base}-${nuevoId(8)}`;
}

/** Dirección corta del negocio para /s/<slug>. Si aún no tiene, se la pone. */
export async function asegurarSlug(negocioId: string): Promise<string> {
  const fila = await leerFila(negocioId);
  if (!fila) throw noExiste();
  if (fila.estado.negocio.slug) return fila.estado.negocio.slug;
  const slug = await slugLibre(hacerSlug(fila.estado.negocio.nombre ?? 'negocio'), negocioId);
  return mutar(negocioId, (m) => {
    if (m.estado.negocio.slug) return m.estado.negocio.slug;
    m.emitir('negocio.actualizado', { ...m.estado.negocio, slug });
    return slug;
  });
}

/* ═══════════════════════════ Archivos ═══════════════════════════ */

const PESO_MAXIMO = 6 * 1024 * 1024;

function nombreSeguro(nombre: string): string {
  const limpio = nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\w.\- ]+/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(-80);
  return limpio && limpio !== '.' && limpio !== '..' ? limpio : 'archivo';
}

function esDireccionPrivada(sitio: string): boolean {
  const s = sitio.toLowerCase();
  if (s === 'localhost' || s.endsWith('.localhost') || s.endsWith('.local') || s.endsWith('.internal')) return true;
  if (s.startsWith('[')) return true; // IPv6 literal: no hace falta para leer sitios públicos
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(s);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
}

function archivosDe(negocioId: string): Archivos {
  const archivos: Archivos = {
    async guardar(a) {
      if (a.bytes.byteLength > PESO_MAXIMO) throw new ErrorNucleo('muy_pesado', 'Ese archivo pesa demasiado. Prueba con uno de menos de 6 MB.', 413);
      const id = nuevoId(16);
      const nombre = nombreSeguro(a.nombre);
      const base = await db();
      await base.consultar(
        'INSERT INTO archivo (id, negocio_id, nombre, mime, peso, origen, fuente_url, bytes, creado) VALUES ($1::text, $2::text, $3::text, $4::text, $5::int, $6::text, $7::text, $8::bytea, $9::float8)',
        [id, negocioId, nombre, a.mime || 'application/octet-stream', a.bytes.byteLength, a.origen ?? 'generado', a.fuenteUrl ?? null, Buffer.from(a.bytes.buffer, a.bytes.byteOffset, a.bytes.byteLength), Date.now()],
      );
      return { id, nombre, mime: a.mime || 'application/octet-stream', peso: a.bytes.byteLength, url: `/f/${id}/${encodeURIComponent(nombre)}` };
    },
    async leer(id) {
      const base = await db();
      const filas = await base.consultar('SELECT nombre, mime, bytes FROM archivo WHERE id = $1::text AND negocio_id = $2::text', [id, negocioId]);
      const f = filas[0];
      return f ? { nombre: f.nombre, mime: f.mime, bytes: new Uint8Array(f.bytes) } : null;
    },
    async traer(url, nombre) {
      try {
        const u = new URL(url);
        if ((u.protocol !== 'https:' && u.protocol !== 'http:') || esDireccionPrivada(u.hostname)) return null;
        const r = await fetch(u, { signal: AbortSignal.timeout(15_000), redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (compatible; lector-de-imagenes)' } });
        if (!r.ok) return null;
        const declarado = Number(r.headers.get('content-length') ?? 0);
        if (declarado > PESO_MAXIMO) return null;
        const bytes = new Uint8Array(await r.arrayBuffer());
        if (bytes.byteLength === 0 || bytes.byteLength > PESO_MAXIMO) return null;
        const mime = r.headers.get('content-type')?.split(';')[0].trim() || 'application/octet-stream';
        if (!/^image\/(png|jpe?g|webp|gif|avif)$/.test(mime)) return null; // solo imágenes: nada de páginas ni dibujos con código
        const sugerido = nombre ?? (decodeURIComponent(u.pathname.split('/').pop() || '') || 'imagen');
        return await archivos.guardar({ nombre: sugerido, mime, bytes, origen: 'leido', fuenteUrl: url });
      } catch {
        return null;
      }
    },
  };
  return archivos;
}

/** Para la ruta pública /f/:id/:nombre (el id del archivo es el secreto). */
export async function leerArchivoPublico(id: string): Promise<{ nombre: string; mime: string; bytes: Uint8Array } | null> {
  const base = await db();
  const filas = await base.consultar('SELECT nombre, mime, bytes FROM archivo WHERE id = $1::text', [id]);
  const f = filas[0];
  return f ? { nombre: f.nombre, mime: f.mime, bytes: new Uint8Array(f.bytes) } : null;
}

export async function refDeArchivo(negocioId: string, id: string): Promise<ArchivoRef | null> {
  const base = await db();
  const filas = await base.consultar('SELECT id, nombre, mime, peso FROM archivo WHERE id = $1::text AND negocio_id = $2::text', [id, negocioId]);
  const f = filas[0];
  return f ? { id: f.id, nombre: f.nombre, mime: f.mime, peso: Number(f.peso), url: `/f/${f.id}/${encodeURIComponent(f.nombre)}` } : null;
}

/* ═══════════════════════════ Orden de los avisos de actividad ═══════════════════════════ */

/*
 * Los avisos de actividad ("Escribiendo tu resumen…") se lanzan sin esperar, así que uno viejo puede llegar a la
 * base después de uno más nuevo, o después de que la hormiguita ya contestó, y se quedaría "trabajando" para
 * siempre (pasó en producción: el aviso llegó 86 ms después del cierre del resumen). Cada aviso toma su número
 * al pedirse; al guardarse, si ya se guardó algo posterior en ese hilo, se descarta.
 */
const ordenActividad = new Map<string, { pedido: number; aplicado: number }>();

function turnoDeActividad(id: string, hilo: string): { pedido: number; aplicado: number } {
  const clave = `${id}:${hilo}`;
  let turno = ordenActividad.get(clave);
  if (!turno) {
    turno = { pedido: 0, aplicado: 0 };
    ordenActividad.set(clave, turno);
    if (ordenActividad.size > 2000) {
      const primera = ordenActividad.keys().next().value;
      if (primera !== undefined) ordenActividad.delete(primera);
    }
  }
  return turno;
}

/**
 * Para quien cambia el aviso de un hilo dentro de su propio cambio (lo apaga, lo fija o guarda el mensaje de la
 * hormiguita): los avisos que se pidieron antes ya no cuentan.
 */
/**
 * Riesgos que varias hormiguitas ven cada una por su lado ("ese Instagram habla de otra ciudad"): de esos se
 * guarda una sola alerta por sitio, para que el resumen no repita lo mismo con otras palabras.
 */
const VISTO_POR_VARIAS = new Set<string>(['cuenta_ajena', 'datos_distintos']);

/** Sitio de una fuente ("instagram.com"), sin www; null si no trae un enlace legible. */
function dominioDeFuente(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.toLowerCase().replace(/^(www|m|mobile)\./, '');
  } catch {
    return null;
  }
}

export function actividadFijada(id: string, hilo: string): void {
  const turno = turnoDeActividad(id, hilo);
  turno.aplicado = ++turno.pedido;
}

/* ═══════════════════════════ Altas y cambios que usan las rutas y la columna ═══════════════════════════ */

export async function crearNegocio(e: { frase: string; enlaces?: string[] }): Promise<{ id: string; estado: EstadoNegocio }> {
  const id = nuevoId(24);
  const negocio: Negocio = { id, slug: null, nombre: null, frase: e.frase, giro: null, tipo: null, cliente: null, ciudad: null, whatsapp: null, etapa: 'platica', creadoEn: ahora() };
  const base = await db();
  await base.consultar('INSERT INTO negocio (id, estado, creado) VALUES ($1::text, $2::text::jsonb, $3::float8)', [id, j(estadoVacio(negocio)), Date.now()]);

  const enlaces = [...new Set((e.enlaces ?? []).map(limpiarEnlace).filter(Boolean) as string[])].slice(0, 12);
  const estado = await mutar(id, (m) => {
    const vistos = new Set<string>();
    for (const url of enlaces) {
      const normal = normalizarUrl(url) ?? url;
      if (vistos.has(normal)) continue;
      vistos.add(normal);
      m.emitir('activo.guardado', { id: nuevoId(10, 'act-'), tipo: tipoDeEnlace(url), url, origen: 'dueno', confirmado: 'si', titulo: null, descripcion: null, imagenUrl: null });
    }
    // Al mensaje solo se le agregan los enlaces que el dueño no escribió ya dentro de su frase (si no, se ven dos veces).
    const fraseLlana = e.frase.toLowerCase();
    const yaEscrito = (url: string): boolean => {
      let llave = url.toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '');
      try {
        llave = decodeURIComponent(llave);
      } catch {
        /* se queda como venía */
      }
      return fraseLlana.includes(llave) || fraseLlana.includes(llave.replace(/^www\./, ''));
    };
    const aparte = enlaces.filter((url) => !yaEscrito(url));
    const texto = aparte.length > 0 ? `${e.frase}\n${aparte.join('\n')}` : e.frase;
    m.emitir('mensaje.guardado', { id: nuevoId(10, 'men-'), hilo: 'gerenta', autor: 'dueno', texto, botones: [], tarjetas: [], adjuntos: [], pide: null, camaraId: null, creadoEn: ahora() });
    return m.estado;
  });
  return { id, estado };
}

export async function contarNegociosDesde(desdeMs: number): Promise<number> {
  const base = await db();
  const filas = await base.consultar('SELECT count(*)::int AS n FROM negocio WHERE creado > $1::float8', [desdeMs]);
  return Number(filas[0]?.n ?? 0);
}

export async function guardarMensajeDueno(negocioId: string, e: { hilo: ClaveHormiga; texto: string; adjuntos?: string[]; camaraId?: string | null; boton?: string | null }): Promise<MensajeVisible> {
  const adjuntos: ArchivoRef[] = [];
  for (const archivoId of (e.adjuntos ?? []).slice(0, 8)) {
    const ref = await refDeArchivo(negocioId, archivoId);
    if (ref) adjuntos.push(ref);
  }
  return mutar(negocioId, (m) => {
    // Si la hormiguita le había pedido algo y el dueño contesta sin mandar archivo, ya respondió (o lo dejó
    // para después): la petición deja de estar viva. Con archivo, la hormiguita decide (vuelve a revisar).
    if (e.hilo !== 'gerenta' && adjuntos.length === 0) {
      const delHilo = m.estado.mensajes.filter((x) => x.hilo === e.hilo);
      const ultimo = delHilo[delHilo.length - 1];
      if (ultimo && ultimo.autor === 'hormiga' && ultimo.pide != null) {
        for (const c of m.estado.camaras) if (c.hormiga === e.hilo && c.necesita) m.ponerCamara(c.id, { necesita: null });
      }
    }
    const boton = typeof e.boton === 'string' && e.boton.trim() ? e.boton.trim().slice(0, 80) : null;
    const mensaje: MensajeVisible = {
      id: nuevoId(10, 'men-'),
      hilo: e.hilo,
      autor: 'dueno',
      texto: e.texto,
      botones: [],
      tarjetas: [],
      adjuntos,
      pide: null,
      camaraId: e.camaraId ?? null,
      creadoEn: ahora(),
      ...(boton ? { boton } : {}),
    };
    m.emitir('mensaje.guardado', mensaje);
    m.recalcular();
    return mensaje;
  });
}

/**
 * El dueño contesta un renglón de la lista "¿Es tuyo?". Si es un activo, cambia el activo (y el reductor
 * refleja la respuesta en las tarjetas). Si es una tarjeta de DATO ("dato-…", sin activo detrás), la respuesta
 * se guarda en la tarjeta misma, en su mensaje. Devuelve null si no existe ni lo uno ni lo otro.
 */
export async function confirmarActivo(negocioId: string, activoId: string, confirmado: 'si' | 'no'): Promise<{ id: string; confirmado: 'si' | 'no' } | null> {
  return mutar(negocioId, (m) => {
    const activo = m.estado.activos.find((a) => a.id === activoId);
    if (activo) {
      if (activo.confirmado !== confirmado) m.emitir('activo.guardado', { ...activo, confirmado });
      m.recalcular();
      return { ...activo, confirmado };
    }
    for (let i = m.estado.mensajes.length - 1; i >= 0; i--) {
      const mensaje = m.estado.mensajes[i];
      if (!mensaje.tarjetas.some((t) => t.activoId === activoId)) continue;
      const tarjetas = mensaje.tarjetas.map((t) => (t.activoId === activoId ? { ...t, estado: confirmado } : t));
      if (!igual(tarjetas, mensaje.tarjetas)) m.emitir('mensaje.guardado', { ...mensaje, tarjetas });
      m.recalcular();
      return { id: activoId, confirmado };
    }
    return null;
  });
}

/**
 * Varios renglones de la lista a la vez (el "Continuar" de la lista), en un solo cambio. Los que no existen se
 * ignoran. Devuelve cuántos se contestaron.
 */
export async function confirmarVarios(negocioId: string, respuestas: { activoId: string; confirmado: 'si' | 'no' }[]): Promise<number> {
  return mutar(negocioId, (m) => {
    let n = 0;
    for (const r of respuestas.slice(0, 40)) {
      const activo = m.estado.activos.find((a) => a.id === r.activoId);
      if (activo) {
        if (activo.confirmado !== r.confirmado) m.emitir('activo.guardado', { ...activo, confirmado: r.confirmado });
        n++;
        continue;
      }
      for (let i = m.estado.mensajes.length - 1; i >= 0; i--) {
        const mensaje = m.estado.mensajes[i];
        if (!mensaje.tarjetas.some((t) => t.activoId === r.activoId)) continue;
        const tarjetas = mensaje.tarjetas.map((t) => (t.activoId === r.activoId ? { ...t, estado: r.confirmado } : t));
        if (!igual(tarjetas, mensaje.tarjetas)) m.emitir('mensaje.guardado', { ...mensaje, tarjetas });
        n++;
        break;
      }
    }
    m.recalcular();
    return n;
  });
}

/**
 * ¿Quedan renglones sin contestar en la ÚLTIMA lista de la Gerenta? (activos y tarjetas de dato; las tarjetas de
 * activos reflejan su estado). Solo cuenta la última lista: con el "Continuar", lo que el dueño no marcó en una
 * lista anterior se queda pendiente para siempre y no debe detener a nadie. Sin ninguna lista todavía, cuenta lo
 * encontrado sin contestar (como antes).
 */
export function quedanRenglonesSinContestar(estado: EstadoNegocio): boolean {
  const conTarjetas = estado.mensajes.filter((x) => x.hilo === 'gerenta' && x.tarjetas.length > 0).slice(-1)[0];
  if (!conTarjetas) return estado.activos.some((a) => a.confirmado === 'pendiente');
  return conTarjetas.tarjetas.some((t) => t.estado === 'pendiente');
}

/* ───────────── Tareas del dueño (acuerdo D) ───────────── */

const ESTADOS_TAREA: EstadoTarea[] = ['pendiente', 'hecha', 'descartada', 'despues'];

function claveDeTarea(t: { clave?: string; titulo: string }): string {
  return (t.clave?.trim() || t.titulo)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/** Id estable por cámara y clave: al rehacer la solución, la misma tarea conserva lo que el dueño decidió. */
export function idDeTarea(camaraId: string, t: { clave?: string; titulo: string }): string {
  return `tar-${createHash('sha256').update(`${camaraId}:${claveDeTarea(t)}`).digest('hex').slice(0, 14)}`;
}

/**
 * Agrega o actualiza tareas en una cámara, dentro de una mutación. Lo que el dueño ya decidió (estado y
 * respuesta) se conserva; solo cambian título, detalle, red y lo que pide. Devuelve las tareas de esa cámara.
 */
export function ponerTareas(m: Mutacion, camara: Camara, nuevas: TareaNueva[]): Tarea[] {
  const vistas = new Set<string>();
  for (const n of (nuevas ?? []).slice(0, 6)) {
    const titulo = String(n?.titulo ?? '').trim().slice(0, 120);
    if (!titulo) continue;
    const id = idDeTarea(camara.id, { clave: n.clave, titulo });
    if (vistas.has(id)) continue;
    vistas.add(id);
    const previa = (m.estado.tareas ?? []).find((t) => t.id === id);
    const tarea: Tarea = {
      id,
      camaraId: camara.id,
      hormiga: camara.hormiga,
      titulo,
      detalle: n.detalle?.trim().slice(0, 400) || null,
      red: n.red ?? null,
      pide: n.pide === 'enlace' || n.pide === 'texto' ? n.pide : null,
      estado: previa?.estado ?? 'pendiente',
      respuesta: previa?.respuesta ?? null,
      actualizadaEn: previa?.actualizadaEn ?? ahora(),
      ...(n.rehacer && n.pide === 'texto' ? { rehacer: true } : {}),
    };
    if (!previa || !igual({ ...previa, actualizadaEn: '' }, { ...tarea, actualizadaEn: '' })) m.emitir('tarea.guardada', tarea);
  }
  return (m.estado.tareas ?? []).filter((t) => t.camaraId === camara.id);
}

/** Tareas desde fuera de una construcción (p. ej. el mini-chat). `camara` es id o clave del catálogo. */
export async function guardarTareas(negocioId: string, camara: string, nuevas: TareaNueva[]): Promise<Tarea[]> {
  return mutar(negocioId, (m) => {
    const c = m.camara(camara);
    if (!c) throw new ErrorNucleo('no_existe', 'No encontramos esa parte del hormiguero.', 404);
    const tareas = ponerTareas(m, c, nuevas);
    m.recalcular();
    return tareas;
  });
}

/** El dueño decide una tarea: "Ya lo hice" (con su usuario o enlace), "No lo quiero" o "Después". */
export async function cambiarTarea(negocioId: string, tareaId: string, cambio: CambioTarea): Promise<Tarea> {
  const estado = cambio?.estado;
  if (!ESTADOS_TAREA.includes(estado)) throw new ErrorNucleo('respuesta_invalida', 'Dime si ya lo hiciste, si no lo quieres o si lo dejas para después.', 400);
  const respuesta = typeof cambio.respuesta === 'string' ? cambio.respuesta.trim().slice(0, 500) || null : null;
  return mutar(negocioId, (m) => {
    const actual = (m.estado.tareas ?? []).find((t) => t.id === tareaId);
    if (!actual) throw new ErrorNucleo('no_existe', 'No encontramos esa tarea. Puede que ya no exista.', 404);
    const nueva: Tarea = { ...actual, estado, respuesta: estado === 'hecha' ? (respuesta ?? actual.respuesta) : actual.respuesta, actualizadaEn: ahora() };
    if (!igual({ ...nueva, actualizadaEn: '' }, { ...actual, actualizadaEn: '' })) m.emitir('tarea.guardada', nueva);
    m.recalcular();
    return nueva;
  });
}

/* ───────────── Seguimiento (acuerdo F) ───────────── */

/** "AAAA-MM-DD" válido, o null. */
export function fechaDeRevision(valor: unknown): string | null | undefined {
  if (valor === null || valor === '') return null;
  if (typeof valor !== 'string') return undefined;
  const t = valor.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return undefined;
  const fecha = new Date(`${t}T12:00:00Z`);
  if (Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== t) return undefined;
  return t;
}

/** Programa (o quita) la próxima revisión del negocio y avisa (`negocio.actualizado`). */
export async function programarRevision(negocioId: string, fecha: string | null): Promise<Negocio> {
  return mutar(negocioId, (m) => {
    const actual = m.estado.negocio;
    if ((actual.proximaRevision ?? null) !== fecha) m.emitir('negocio.actualizado', { ...actual, proximaRevision: fecha });
    return m.estado.negocio;
  });
}

export async function leerEventos(negocioId: string, desde: number): Promise<{ eventos: Evento[]; ultimo: number } | null> {
  const base = await db();
  const cabeza = await base.consultar("SELECT (estado->>'ultimoEvento')::int AS ultimo FROM negocio WHERE id = $1::text", [negocioId]);
  if (!cabeza[0]) return null;
  const ultimo = Number(cabeza[0].ultimo ?? 0);
  if (desde >= ultimo) return { eventos: [], ultimo };
  const filas = await base.consultar('SELECT id, tipo, datos, creado_en FROM evento WHERE negocio_id = $1::text AND id > $2::int ORDER BY id ASC LIMIT 400', [negocioId, Math.max(0, Math.floor(desde))]);
  const eventos = filas.map((f) => ({ id: Number(f.id), tipo: f.tipo, datos: f.datos, creadoEn: f.creado_en })) as Evento[];
  return { eventos, ultimo: eventos.length === 400 ? eventos[eventos.length - 1].id : ultimo };
}

/* ───────────── Versiones de entregables y publicación ───────────── */

export interface VersionGuardada {
  entregableId: string;
  numero: number;
  tipo: TipoEntregable;
  contenido: unknown;
  kit: KitMarca | null;
  nota: unknown;
  comentario: string | null;
  creadoEn: string;
}

export async function guardarVersion(negocioId: string, v: Omit<VersionGuardada, 'creadoEn'>): Promise<void> {
  const base = await db();
  await base.consultar(
    `INSERT INTO version (entregable_id, numero, negocio_id, tipo, contenido, kit, nota, comentario, creado_en)
     VALUES ($1::text, $2::int, $3::text, $4::text, $5::text::jsonb, $6::text::jsonb, $7::text::jsonb, $8::text, $9::text)
     ON CONFLICT (entregable_id, numero) DO UPDATE SET contenido = EXCLUDED.contenido, kit = EXCLUDED.kit, nota = EXCLUDED.nota, comentario = EXCLUDED.comentario`,
    [v.entregableId, v.numero, negocioId, v.tipo, j(v.contenido), j(v.kit), j(v.nota), v.comentario, ahora()],
  );
}

export async function leerVersion(entregableId: string, numero?: number): Promise<(VersionGuardada & { negocioId: string }) | null> {
  const base = await db();
  const filas =
    numero != null
      ? await base.consultar('SELECT * FROM version WHERE entregable_id = $1::text AND numero = $2::int', [entregableId, numero])
      : await base.consultar('SELECT * FROM version WHERE entregable_id = $1::text ORDER BY numero DESC LIMIT 1', [entregableId]);
  const f = filas[0];
  return f ? { entregableId: f.entregable_id, numero: Number(f.numero), tipo: f.tipo, contenido: f.contenido, kit: f.kit ?? null, nota: f.nota ?? null, comentario: f.comentario ?? null, creadoEn: f.creado_en, negocioId: f.negocio_id } : null;
}

export async function registrarAprobacion(negocioId: string, a: { entregableId?: string | null; numero?: number | null; accion: string; comentario?: string | null }): Promise<void> {
  const base = await db();
  await base.consultar('INSERT INTO aprobacion (negocio_id, entregable_id, numero, accion, comentario, creado_en) VALUES ($1::text, $2::text, $3::int, $4::text, $5::text, $6::text)', [
    negocioId,
    a.entregableId ?? null,
    a.numero ?? null,
    a.accion,
    a.comentario ?? null,
    ahora(),
  ]);
}

/** Deja pública una versión. SOLO se llama desde la acción "publicar" del dueño. */
export async function publicarVersion(negocioId: string, slug: string, tipo: TipoEntregable, entregableId: string, numero: number): Promise<void> {
  const base = await db();
  await base.consultar(
    `INSERT INTO publicado (slug, tipo, negocio_id, entregable_id, numero, publicado_en) VALUES ($1::text, $2::text, $3::text, $4::text, $5::int, $6::text)
     ON CONFLICT (slug, tipo) DO UPDATE SET negocio_id = EXCLUDED.negocio_id, entregable_id = EXCLUDED.entregable_id, numero = EXCLUDED.numero, publicado_en = EXCLUDED.publicado_en`,
    [slug, tipo, negocioId, entregableId, numero, ahora()],
  );
}

async function sitioDe(v: VersionGuardada & { negocioId: string }, publicado: boolean): Promise<SitioGuardado | null> {
  const fila = await leerFila(v.negocioId);
  if (!fila) return null;
  return { negocio: filaNegocio(fila.estado, fila.perfil), tipo: v.tipo, version: v.numero, contenido: v.contenido, kit: v.kit ?? kitDe(fila.estado, fila.perfil), publicado };
}

/* ═══════════════════════════ El núcleo público (firma `Nucleo`) ═══════════════════════════ */

export const nucleo: Nucleo = {
  async leerNegocio(id) {
    const fila = await leerFila(id);
    return fila ? filaNegocio(fila.estado, fila.perfil) : null;
  },

  async actualizarNegocio(id, parche) {
    const limpio: Record<string, unknown> = {};
    for (const [clave, valor] of Object.entries(parche)) {
      if (valor === undefined) continue;
      limpio[clave] = typeof valor === 'string' ? valor.trim() || null : valor;
    }
    let slugNuevo: string | null = null;
    if (typeof limpio.nombre === 'string') {
      const fila = await leerFila(id);
      if (!fila) throw noExiste();
      if (!fila.estado.negocio.slug) slugNuevo = await slugLibre(hacerSlug(limpio.nombre), id);
    }
    return mutar(
      id,
      (m) => {
        const actual = m.estado.negocio;
        const nuevo: Negocio = { ...actual, ...(limpio as Partial<Negocio>), slug: actual.slug ?? slugNuevo };
        if (!igual(nuevo, actual)) m.emitir('negocio.actualizado', nuevo);
        if (typeof limpio.nombre === 'string' && m.perfil.marca && m.perfil.marca.nombre !== limpio.nombre && m.perfil.marca.origen !== 'aprobada') m.perfil.marca = { ...m.perfil.marca, nombre: limpio.nombre };
        return filaNegocio(m.estado, m.perfil);
      },
      { perfil: true },
    );
  },

  async guardarPerfil(id, parche) {
    await mutar(
      id,
      (m) => {
        for (const [clave, valor] of Object.entries(parche)) {
          if (valor === undefined) continue;
          if (clave === 'notas' && valor && typeof valor === 'object') m.perfil.notas = { ...(m.perfil.notas ?? {}), ...(valor as Record<string, string>) };
          else if (clave === 'marca' && valor) m.perfil.marca = mezclarKit(m.perfil.marca ?? kitNeutro(m.estado.negocio.nombre), valor as Partial<KitMarca>);
          else (m.perfil as Record<string, unknown>)[clave] = valor;
        }
      },
      { perfil: true },
    );
  },

  async leerLecturas(id) {
    const fila = await leerFila(id);
    if (!fila) throw noExiste();
    return fila.lecturas;
  },

  async leerEstado(id) {
    const base = await db();
    const filas = await base.consultar('SELECT estado FROM negocio WHERE id = $1::text', [id]);
    if (!filas[0]) throw noExiste();
    return normalizarEstado(filas[0].estado as EstadoNegocio);
  },

  async leerHilo(id, hilo) {
    const estado = await nucleo.leerEstado(id);
    return estado.mensajes.filter((x) => x.hilo === hilo);
  },

  async decir(id, hilo, x) {
    return mutar(id, (m) => {
      const camara = x.camaraId ? m.camara(x.camaraId) : undefined;
      const mensaje: MensajeVisible = {
        id: nuevoId(10, 'men-'),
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
      actividadFijada(id, hilo); // su mensaje apaga el aviso: los avisos pedidos antes ya no cuentan
      m.emitir('mensaje.guardado', mensaje);
      m.recalcular();
      return mensaje;
    });
  },

  async actividad(id, hilo, texto) {
    const turno = turnoDeActividad(id, hilo);
    const mio = ++turno.pedido;
    await mutar(id, (m) => {
      if (mio < turno.aplicado) return; // llegó tarde: ya se guardó algo más nuevo en este hilo
      turno.aplicado = mio;
      if ((m.estado.actividad[hilo] ?? null) !== (texto ?? null)) m.emitir('hilo.actividad', { hilo, texto: texto ?? null });
    });
  },

  async leerHistorialIA(id, hilo) {
    const base = await db();
    const filas = await base.consultar('SELECT mensajes FROM hilo_ia WHERE negocio_id = $1::text AND hilo = $2::text', [id, hilo]);
    return (filas[0]?.mensajes ?? []) as MensajeIA[];
  },

  async guardarHistorialIA(id, hilo, mensajes) {
    const base = await db();
    await base.consultar(
      `INSERT INTO hilo_ia (negocio_id, hilo, mensajes) VALUES ($1::text, $2::text, $3::text::jsonb)
       ON CONFLICT (negocio_id, hilo) DO UPDATE SET mensajes = EXCLUDED.mensajes`,
      [id, hilo, j(mensajes)],
    );
  },

  async leerActivos(id) {
    return (await nucleo.leerEstado(id)).activos;
  },

  async proponerActivo(id, a) {
    const url = limpiarEnlace(a.url);
    if (!url) throw new ErrorNucleo('enlace_invalido', 'Esa dirección no parece un enlace válido.');
    return mutar(id, (m) => {
      const normal = normalizarUrl(url);
      const previo = m.estado.activos.find((x) => normalizarUrl(x.url) === normal);
      if (previo) {
        // Si el dueño lo pega, queda confirmado; lo encontrado nunca pisa una respuesta del dueño.
        const mejorado: Activo = {
          ...previo,
          titulo: previo.titulo ?? a.titulo ?? null,
          descripcion: previo.descripcion ?? a.descripcion ?? null,
          imagenUrl: previo.imagenUrl ?? a.imagenUrl ?? null,
          confirmado: a.origen === 'dueno' ? 'si' : previo.confirmado,
        };
        if (!igual(mejorado, previo)) m.emitir('activo.guardado', mejorado);
        return mejorado;
      }
      const activo: Activo = {
        id: nuevoId(10, 'act-'),
        tipo: a.tipo ?? tipoDeEnlace(url),
        url,
        origen: a.origen,
        confirmado: a.origen === 'dueno' ? 'si' : 'pendiente',
        titulo: a.titulo ?? null,
        descripcion: a.descripcion ?? null,
        imagenUrl: a.imagenUrl ?? null,
      };
      m.emitir('activo.guardado', activo);
      return activo;
    });
  },

  async crearAlerta(id, a) {
    return mutar(id, (m) => {
      const camara = a.camaraId ? m.camara(a.camaraId) : undefined;
      const sitio = VISTO_POR_VARIAS.has(a.tipo) ? dominioDeFuente(a.fuenteUrl) : null;
      const repetida = m.estado.alertas.find(
        (x) =>
          (x.tipo === a.tipo && x.camaraId === (camara?.id ?? null) && x.titulo === a.titulo) ||
          (sitio !== null && VISTO_POR_VARIAS.has(x.tipo) && dominioDeFuente(x.fuenteUrl) === sitio),
      );
      if (repetida) return repetida;
      const alerta: Alerta = { id: nuevoId(10, 'ale-'), tipo: a.tipo, titulo: a.titulo, texto: a.texto, fuenteUrl: a.fuenteUrl ?? null, camaraId: camara?.id ?? null };
      m.emitir('alerta.creada', alerta);
      m.recalcular();
      return alerta;
    });
  },

  async guardarCompetidor(id, c) {
    return mutar(id, (m) => {
      const previo = m.estado.competidores.find((x) => x.nombre.trim().toLowerCase() === c.nombre.trim().toLowerCase());
      const competidor: Competidor = { ...c, id: previo?.id ?? nuevoId(10, 'com-') };
      m.emitir('competidor.guardado', competidor);
      return competidor;
    });
  },

  async anotarParaAsesor(id, a) {
    return mutar(id, (m) => {
      const previo = m.estado.asesor.find((x) => x.tema.trim().toLowerCase() === a.tema.trim().toLowerCase());
      const item: AsesorItem = { id: previo?.id ?? nuevoId(10, 'ase-'), tema: a.tema, nota: a.nota };
      if (!previo || previo.nota !== a.nota) m.emitir('asesor.anotado', item);
      return item;
    });
  },

  async cerrarResumen(id, c) {
    await mutar(id, (m) => {
      m.emitir('resumen.listo', { texto: c.texto, contactoAsesor: c.contactoAsesor ?? null, generadoEn: ahora() });
      actividadFijada(id, 'gerenta');
      if ((m.estado.actividad.gerenta ?? null) !== null) m.emitir('hilo.actividad', { hilo: 'gerenta', texto: null });
    });
  },

  archivos: archivosDe,

  async leerPublicado(slug, tipo) {
    const base = await db();
    const filas = await base.consultar('SELECT entregable_id, numero FROM publicado WHERE slug = $1::text AND tipo = $2::text', [slug.toLowerCase(), tipo]);
    if (!filas[0]) return null;
    const v = await leerVersion(filas[0].entregable_id, Number(filas[0].numero));
    return v ? sitioDe(v, true) : null;
  },

  async leerBorrador(entregableId, version) {
    const v = await leerVersion(entregableId, version);
    return v ? sitioDe(v, false) : null;
  },

  guardarTareas,
};

export { esRama };
