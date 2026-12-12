/**
 * ORQUESTA · la columna del servidor.
 *
 *   Gerenta decide → se llama a las hormiguitas → se abre un túnel con una cámara por elemento →
 *   cada rama revisa (carril C) → lo amarillo o rojo se construye (carriles D/E/F) → la Inspectora lo
 *   mira (carril B) → queda "esperando tu visto bueno" → el dueño decide.
 *
 * Aquí no hay IA: solo reglas, orden y candados. Quién revisa, quién construye y quién inspecciona se
 * conecta desde server/registro.ts (así este archivo no depende de ningún carril).
 *
 * Dueño: coordinador.
 */
import { CATALOGO, ENTREGABLES_PUBLICABLES, TITULO_ENTREGABLE, elementoDe, elementosPara, esAlTerminar, noEsEncargo, type ElementoCatalogo, type PerfilParaCatalogo } from '../../shared/catalogo';
import { createHash } from 'node:crypto';
import {
  ELENCO,
  esRama,
  type AccionCamara,
  type AccionEntregable,
  type Activo,
  type ArchivoRef,
  type BotonRapido,
  type PeticionDueno,
  type Camara,
  type ClaveRama,
  type Entregable,
  type Evidencia,
  type Hallazgo,
  type MensajeVisible,
  type Tarea,
  type TipoActivo,
  type TipoEntregable,
} from '../../shared/contrato';
import { camaraEsperaConstruccion } from '../../shared/reglas';
import type { IA, ParteIA, Veredicto } from '../ia/tipos';
import {
  ErrorNucleo,
  ahora,
  actividadFijada,
  asegurarSlug,
  filaNegocio,
  ganchos,
  guardarMensajeDueno,
  guardarVersion,
  kitDe,
  leerFila,
  leerVersion,
  limpiarEnlace,
  mutar,
  noExiste,
  nucleo,
  nuevoId,
  ponerTareas,
  publicarVersion,
  refDeArchivo,
  registrarAprobacion,
  tipoDeEnlace,
  type FilaCompleta,
  type Mutacion,
} from '../nucleo';
import { validarHallazgo } from '../nucleo/evidencia';
import { mezclarKit } from '../nucleo/kit';
import { MAX_INTENTOS, despachar, encolar, origenPropio, revisionesEnEspera } from '../trabajos';
import {
  ErrorSinEvidencia,
  type Constructora,
  type ContextoBase,
  type ContextoConstruccion,
  type ContextoRevision,
  type DecisionHormiga,
  type EntornoTrabajo,
  type FilaNegocio,
  type KitMarca,
  type ManejadorTrabajo,
  type OpcionesLlamado,
  type Orquesta,
  type ResultadoConstruccion,
  type Revisora,
  type Trabajo,
} from '../tipos';

/* ═══════════════════════════ Conexiones (las pone server/registro.ts) ═══════════════════════════ */

interface Conexiones {
  revisoraDe(hormiga: ClaveRama): Revisora | null;
  constructoraDe(tipo: TipoEntregable): Constructora | null;
  inspeccionar(e: { ctx: ContextoConstruccion; resultado: ResultadoConstruccion }): Promise<Veredicto | null>;
  /** Presentación de cada hormiguita al llamarla (carril B: server/platica/presentacion.ts). null = la de respaldo. */
  presentacionDe(hormiga: ClaveRama, negocio: FilaNegocio, activos: Activo[]): { texto: string; botones?: BotonRapido[]; pide?: PeticionDueno | null } | null;
}

let conexiones: Conexiones = {
  revisoraDe: () => null,
  constructoraDe: () => null,
  inspeccionar: async () => null,
  presentacionDe: () => null,
};

/** La presentación que manda la Gerenta, o la de la plática, o (si nada) la de respaldo. Nunca lanza. */
function presentacionPara(hormiga: ClaveRama, fila: FilaCompleta, dada?: DecisionHormiga['presentacion']): DecisionHormiga['presentacion'] {
  if (dada?.texto?.trim()) return dada;
  try {
    const p = conexiones.presentacionDe(hormiga, filaNegocio(fila.estado, fila.perfil), fila.estado.activos);
    if (p?.texto?.trim()) return { texto: p.texto, botones: p.botones ?? [], pide: p.pide ?? null };
  } catch (e) {
    console.error('[orquesta] no salió la presentación de la plática; va la de respaldo', e);
  }
  return undefined;
}

export function conectar(c: Partial<Conexiones>): void {
  conexiones = { ...conexiones, ...c };
}

/* ═══════════════════════════ Utilidades ═══════════════════════════ */

const esperar = (ms: number) => new Promise<void>((listo) => setTimeout(listo, ms));
const PAUSA_LLAMADO = () => Math.max(0, Number(process.env.PAUSA_LLAMADO_MS ?? 550));
const CON_P1 = () => process.env.ALCANCE !== 'P0';

/** Corta una promesa que se pasa de tiempo (la tarea de fondo puede seguir, pero ya no la esperamos). */
function conTope<T>(promesa: Promise<T>, ms: number, que: string): Promise<T> {
  let reloj: ReturnType<typeof setTimeout>;
  const tope = new Promise<never>((_, rechazar) => {
    reloj = setTimeout(() => rechazar(new Error(`Se acabó el tiempo: ${que}.`)), Math.max(1000, ms));
  });
  return Promise.race([promesa, tope]).finally(() => clearTimeout(reloj)) as Promise<T>;
}

/** Deja pasar como mucho un aviso de avance por segundo (el último siempre llega). */
function conFreno(hacer: (texto: string, progreso?: number) => Promise<unknown>, cadaMs = 1000) {
  let ultimo = 0;
  let pendiente: { texto: string; progreso?: number } | null = null;
  let reloj: ReturnType<typeof setTimeout> | null = null;
  let cerrado = false;
  const soltar = async () => {
    reloj = null;
    if (!pendiente || cerrado) return;
    const p = pendiente;
    pendiente = null;
    ultimo = Date.now();
    await hacer(p.texto, p.progreso).catch(() => {});
  };
  return {
    async avisar(texto: string, progreso?: number): Promise<void> {
      if (cerrado || !texto?.trim()) return;
      pendiente = { texto: texto.trim().slice(0, 60), progreso };
      const falta = cadaMs - (Date.now() - ultimo);
      if (falta <= 0) await soltar();
      else if (!reloj) reloj = setTimeout(() => void soltar(), falta);
    },
    cerrar() {
      cerrado = true;
      if (reloj) clearTimeout(reloj);
    },
  };
}

const entre0y1 = (n: number) => Math.min(0.98, Math.max(0.02, n));

function perfilParaCatalogo(fila: FilaCompleta): PerfilParaCatalogo {
  const n = fila.estado.negocio;
  return { tipo: n.tipo, cliente: n.cliente, atiendeEnZona: !!fila.perfil.atiendeEnZona || fila.estado.activos.some((a) => a.tipo === 'google_maps' && a.confirmado === 'si') };
}

/* ───────────── Datos con los que revisó cada hormiguita ───────────── */

const REDES_SOCIALES: TipoActivo[] = ['instagram', 'facebook', 'tiktok', 'youtube', 'linkedin', 'x', 'pinterest'];

/** Qué activos le importan a cada rama para su revisión (si cambian, su revisión quedó vieja). */
const ACTIVOS_QUE_LEE: Record<ClaveRama, TipoActivo[]> = {
  marca: ['sitio', ...REDES_SOCIALES],
  redes: ['sitio', 'whatsapp', ...REDES_SOCIALES],
  visibilidad: ['sitio', 'google_maps', 'whatsapp', ...REDES_SOCIALES],
  infraestructura: ['sitio', 'whatsapp', 'marketplace', ...REDES_SOCIALES],
  publicidad: ['sitio', 'instagram', 'facebook', 'tiktok', 'youtube'],
};

const limpio = (t: string | null | undefined) => (t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Huella de lo que sabía una rama al revisar: sus activos confirmados y los datos básicos del negocio que usa
 * (los que da el dueño). Si al cerrar la apertura la huella cambió (llegó un dato tarde), esa rama vuelve a revisar
 * lo que todavía no se construye. No entra lo que las propias revisoras escriben en el perfil (teléfono, dirección
 * u horario leídos de su ficha): si no, cada revisión se pediría a sí misma otra vuelta.
 */
export function huellaDeRevision(hormiga: ClaveRama, fila: FilaCompleta): string {
  const n = fila.estado.negocio;
  const tipos = ACTIVOS_QUE_LEE[hormiga];
  const activos = fila.estado.activos
    .filter((a) => a.confirmado === 'si' && tipos.includes(a.tipo))
    .map((a) => a.url.toLowerCase().replace(/^https?:\/\/(www\.|m\.)?/, '').replace(/\/+$/, ''))
    .sort();
  const whatsapp = (n.whatsapp ?? '').replace(/\D/g, '').slice(-10);
  const datos: Record<ClaveRama, string[]> = {
    marca: [limpio(n.nombre), limpio(n.giro)],
    redes: [limpio(n.nombre), limpio(n.giro), limpio(n.ciudad)],
    visibilidad: [limpio(n.nombre), limpio(n.giro), limpio(n.ciudad), n.tipo ?? '', whatsapp],
    infraestructura: [limpio(n.nombre), limpio(n.giro), limpio(n.ciudad), whatsapp],
    publicidad: [limpio(n.nombre), limpio(n.giro), limpio(n.ciudad), n.tipo ?? '', n.cliente ?? ''],
  };
  return createHash('sha256').update(JSON.stringify([activos, datos[hormiga]])).digest('hex').slice(0, 16);
}

/** La cámara principal y las que comparten su solución. */
function grupoDe(clavePrincipal: string, camaras: Camara[]): Camara[] {
  return camaras.filter((c) => c.clave === clavePrincipal || elementoDe(c.clave)?.principal === clavePrincipal);
}

function clavePrincipalDe(clave: string): string {
  return elementoDe(clave)?.principal ?? clave;
}

/**
 * Soluciones que pueden existir varias veces en un negocio, una por habitación (el trabajo personalizado de cada
 * hormiguita). Las demás son una por negocio y se reconocen por su tipo.
 */
const TIPOS_POR_CAMARA = new Set<string>(['encargo']);

/** El entregable que ya tiene (o tuvo) la habitación principal: por su `entregableId`, o por tipo. */
function entregableDeLaPrincipal(entregables: Entregable[], principal: Camara, tipo: TipoEntregable): Entregable | null {
  if (principal.entregableId) {
    const propio = entregables.find((e) => e.id === principal.entregableId);
    if (propio) return propio;
  }
  return entregables.find((e) => e.tipo === tipo && e.camaraId === principal.id) ?? (TIPOS_POR_CAMARA.has(tipo) ? null : (entregables.find((e) => e.tipo === tipo) ?? null));
}

function salidasPorDefecto(tipo: TipoEntregable): Entregable['salidas'] {
  if (ENTREGABLES_PUBLICABLES.includes(tipo)) return { descargar: true, conectar: 'publicar' };
  const pronto: TipoEntregable[] = ['semana1', 'ficha_google', 'perfiles_redes', 'historias_guiones', 'respuestas_resenas', 'anuncios', 'anuncios_meta', 'anuncios_google', 'seo_pagina'];
  // La comparativa y el encargo se ven aquí mismo; nada que descargar por defecto (la constructora lo puede pedir).
  const sinDescarga: TipoEntregable[] = ['comparativa_competencia', 'encargo'];
  return { descargar: !sinDescarga.includes(tipo), conectar: pronto.includes(tipo) ? 'pronto' : 'no' };
}

const FRASES_CONSTRUIR: Partial<Record<TipoEntregable, string>> = {
  logo: 'Pintando tus propuestas…',
  paleta: 'Mezclando tu paleta…',
  manual_marca: 'Enrollando tu manual…',
  textos_marca: 'Escribiendo tu eslogan…',
  pasos_registro: 'Juntando los pasos…',
  plantillas: 'Armando tus plantillas…',
  recomendacion_redes: 'Eligiendo tus redes…',
  semana1: 'Preparando tu semana 1…',
  perfiles_redes: 'Completando tus perfiles…',
  usuario_sugerido: 'Buscando un usuario libre…',
  historias_guiones: 'Escribiendo tus guiones…',
  ficha_google: 'Completando tu ficha…',
  tabla_correcciones: 'Armando tus correcciones…',
  respuestas_resenas: 'Redactando respuestas…',
  qr_resenas: 'Dibujando tu QR…',
  busquedas_objetivo: 'Eligiendo tus búsquedas…',
  texto_asistentes: 'Escribiendo tus respuestas…',
  landing: 'Armando tu página web…',
  liga_unica: 'Juntando tus enlaces…',
  dominios: 'Buscando dominios libres…',
  anuncios: 'Dibujando tus anuncios…',
  anuncios_meta: 'Dibujando tus anuncios…',
  anuncios_google: 'Escribiendo tus anuncios…',
  seo_pagina: 'Escribiendo tus textos…',
  comparativa_competencia: 'Mirando a tu competencia…',
  encargo: 'Trabajando en tu encargo…',
};

const TIPOS_DE_MARCA: TipoEntregable[] = ['paleta', 'logo', 'textos_marca'];

/**
 * Al rehacer, lo que pidió el dueño va en TODA llamada a la IA de esa construcción. Había constructoras que no
 * leían `ctx.instruccion` y entregaban lo mismo ("me da las mismas opciones una y otra vez", dueño, sábado 08:25).
 * Aquí se garantiza para todas, sin depender de que cada una se acuerde.
 */
function iaConPedido(ia: IA, pedido: string, hayAnterior: boolean): IA {
  const nota = [
    '',
    '═══ LO QUE PIDIÓ EL DUEÑO AL REHACER (manda sobre la costumbre del giro y sobre tu propuesta de antes) ═══',
    `«${pedido}»`,
    hayAnterior
      ? 'Ya vio la versión anterior y no le convenció: NO la repitas. Esta versión debe verse claramente distinta y cumplir lo que pide.'
      : 'Cumple lo que pide.',
    'Sigue sin inventar datos (precios, teléfonos, horarios, reseñas) y sin salirte de las reglas de arriba.',
  ].join('\n');
  const conNota = (entrada: string | ParteIA[]): string | ParteIA[] =>
    typeof entrada === 'string' ? `${entrada}\n${nota}` : [...entrada, { tipo: 'texto', texto: nota }];
  return {
    ...ia,
    correrAgente: (o) => ia.correrAgente({ ...o, entrada: conNota(o.entrada) }),
    generarEstructurado: (o) => ia.generarEstructurado({ ...o, entrada: conNota(o.entrada) }),
  };
}

function contextoBase(fila: FilaCompleta, entorno: EntornoTrabajo, avance: ContextoBase['avance']): ContextoBase {
  const negocio = filaNegocio(fila.estado, fila.perfil);
  return {
    negocio,
    activos: fila.estado.activos.filter((a) => a.confirmado === 'si'),
    ia: entorno.ia,
    archivos: nucleo.archivos(negocio.id),
    limite: entorno.limite,
    quedaMs: entorno.quedaMs,
    avance,
    async guardarPerfil(parche) {
      await nucleo.guardarPerfil(negocio.id, parche);
      Object.assign(negocio.perfil, parche);
    },
    lecturas: fila.lecturas,
    urlPublica: (ruta) => `${origenPropio()}${ruta.startsWith('/') ? ruta : `/${ruta}`}`,
    bitacora: entorno.bitacora,
  };
}

/* ═══════════════════════════ Túneles ═══════════════════════════ */

function elementosDelTunel(hormiga: ClaveRama, perfil: PerfilParaCatalogo, pedidos?: string[]): ElementoCatalogo[] {
  const todos = elementosPara(hormiga, perfil, CON_P1());
  if (!pedidos || pedidos.length === 0) return todos;
  const quiere = new Set(pedidos);
  // Si pidió una cámara que comparte solución, su principal entra también.
  for (const e of todos) if (quiere.has(e.clave) && e.principal) quiere.add(e.principal);
  const elegidos = todos.filter((e) => quiere.has(e.clave));
  return elegidos.length > 0 ? elegidos : todos;
}

async function abrirTunel(negocioId: string, hormiga: ClaveRama, elementos: ElementoCatalogo[]): Promise<void> {
  await mutar(negocioId, (m) => {
    const yaHay = new Set(m.estado.camaras.filter((c) => c.hormiga === hormiga).map((c) => c.clave));
    const base = yaHay.size;
    const nuevas: Camara[] = elementos
      .filter((e) => !yaHay.has(e.clave))
      .map((e, i) => ({
        id: nuevoId(10, 'cam-'),
        hormiga,
        clave: e.clave,
        titulo: e.titulo,
        estado: 'por_revisar',
        semaforo: null,
        porque: null,
        etiqueta: null,
        progreso: null,
        orden: base + i,
        ordenAtaque: null,
        prioridad: e.prioridad,
        entregableId: null,
        necesita: null,
      }));
    if (nuevas.length > 0) m.emitir('tunel.creado', { hormiga, camaras: nuevas });
  });
}

/* ═══════════════════════════ Revisión ═══════════════════════════ */

const ORDEN_REVISION: ClaveRama[] = ['redes', 'visibilidad', 'marca', 'infraestructura', 'publicidad'];

const GRIS_SIN_REVISAR = 'Todavía no pude revisar esto. Si me mandas una captura, lo reviso enseguida.';

export const manejarRevisar: ManejadorTrabajo = async (trabajo, entorno) => {
  const id = trabajo.negocioId;
  const hormiga = trabajo.hormiga as ClaveRama;
  const fila = await leerFila(id);
  if (!fila || !esRama(hormiga)) return;

  const pedidas = Array.isArray(trabajo.datos.camaras) ? (trabajo.datos.camaras as string[]) : null;
  const suyas = fila.estado.camaras.filter((c) => c.hormiga === hormiga);
  const objetivo = suyas.filter((c) => (pedidas ? pedidas.includes(c.clave) || pedidas.includes(c.id) : c.estado === 'por_revisar' || c.estado === 'revisando'));
  if (objetivo.length === 0) {
    await orquesta.recalcular(id);
    return;
  }

  // Con qué datos revisa: si al cerrar la apertura cambiaron, se vuelve a revisar (ver `refrescarRevisiones`).
  if (!pedidas || trabajo.datos.refresco) {
    const huella = huellaDeRevision(hormiga, fila);
    await mutar(id, (m) => {
      m.interno.huellas = { ...((m.interno.huellas ?? {}) as Record<string, string>), [hormiga]: huella };
    });
  }

  const previas = new Map(objetivo.map((c) => [c.clave, c]));
  const claves = new Set(objetivo.map((c) => c.clave));
  const cerradas = new Set<string>();
  const conHallazgo = new Set<string>();
  const fuentes = new Set<string>();
  const confirmados = fila.estado.activos.filter((a) => a.confirmado === 'si').map((a) => a.url);
  let enTurno: string | null = null;

  const capturas: ArchivoRef[] = [];
  for (const archivoId of Array.isArray(trabajo.datos.capturas) ? (trabajo.datos.capturas as string[]) : []) {
    const ref = await refDeArchivo(id, archivoId);
    if (ref) capturas.push(ref);
  }

  const exigir = (clave: string) => {
    if (!claves.has(clave)) throw new Error(`La cámara "${clave}" no es de esta revisión. Usa una de: ${[...claves].join(', ')}.`);
  };

  const freno = conFreno((texto, progreso) =>
    mutar(id, (m) => {
      if (enTurno && !cerradas.has(enTurno)) m.ponerCamara(enTurno, { etiqueta: texto, ...(progreso != null ? { progreso: entre0y1(progreso) } : {}) });
      m.ponerHormiga(hormiga, { etiqueta: texto });
    }),
  );

  const ctx: ContextoRevision = {
    ...contextoBase(fila, entorno, (texto, progreso) => freno.avisar(texto, progreso)),
    hormiga,
    camaras: objetivo,
    capturas,
    hilo: fila.estado.mensajes.filter((x) => x.hilo === hormiga),
    fuenteLeida(url) {
      if (url) fuentes.add(url);
    },
    async guardarLectura(nombre, datos) {
      (ctx.lecturas as Record<string, unknown>)[nombre] = datos;
      await mutar(
        id,
        (m) => {
          (m.lecturas as Record<string, unknown>)[nombre] = datos;
        },
        { lecturas: true },
      );
    },
    async camaraEnTurno(camara, etiqueta) {
      exigir(camara);
      enTurno = camara;
      const frase = (etiqueta || 'Revisando…').trim().slice(0, 60);
      await mutar(id, (m) => {
        const actual = m.camara(camara);
        if (actual && (actual.estado === 'por_revisar' || actual.estado === 'revisando' || actual.estado === 'semaforo')) m.ponerCamara(camara, { estado: 'revisando', etiqueta: frase, progreso: 0.35 });
        m.ponerHormiga(hormiga, { etiqueta: frase });
      });
    },
    async guardarHallazgo(h) {
      exigir(h.camara);
      await validarHallazgo(h, { fuentesLeidas: fuentes, activos: confirmados, archivoExiste: async (archivoId) => !!(await refDeArchivo(id, archivoId)) });
      const evidencias: Evidencia[] = [];
      for (const e of h.evidencias) {
        const archivo = e.archivoId ? await refDeArchivo(id, e.archivoId) : null;
        evidencias.push({ id: nuevoId(10, 'evi-'), tipo: e.tipo, fuente: e.fuente.trim(), url: e.url?.trim() || null, cita: e.cita?.trim() || null, archivoUrl: archivo?.url ?? null, tomadoEn: ahora() });
      }
      const guardado = await mutar(id, (m) => {
        const camara = m.camara(h.camara) as Camara;
        const hallazgo: Hallazgo = { id: nuevoId(10, 'hal-'), camaraId: camara.id, resumen: h.resumen.trim(), detalle: h.detalle?.trim() || null, semaforo: h.semaforo, evidencias, creadoEn: ahora() };
        m.emitir('hallazgo.guardado', hallazgo);
        return hallazgo;
      });
      conHallazgo.add(h.camara);
      return guardado;
    },
    async cerrarCamara(camara, v) {
      exigir(camara);
      if (!['verde', 'amarillo', 'rojo', 'gris'].includes(v.semaforo)) throw new Error('El semáforo debe ser verde, amarillo, rojo o gris.');
      if (!v.porque?.trim()) throw new Error('Explica en una o dos frases claras por qué ese color.');
      if (v.semaforo !== 'gris' && !conHallazgo.has(camara)) {
        throw new ErrorSinEvidencia(`No puedes cerrar "${camara}" en ${v.semaforo} sin un hallazgo con evidencia. Guarda primero el hallazgo; si no pudiste leer nada, ciérrala en gris y pide la captura.`);
      }
      await mutar(id, (m) => {
        const actual = m.camara(camara);
        // Solo vuelve a "semáforo" lo que estaba en revisión. Si el dueño la dejó para después, o si ya tiene su
        // solución en obra o lista (segunda vuelta con una captura), se respeta: solo se anota el nuevo color.
        const enRevision = !actual || actual.estado === 'por_revisar' || actual.estado === 'revisando' || actual.estado === 'semaforo';
        m.ponerCamara(camara, { ...(enRevision ? { estado: 'semaforo' as const, etiqueta: null, progreso: null } : {}), semaforo: v.semaforo, porque: v.porque.trim(), necesita: v.necesita ?? null });
        m.recalcular();
      });
      cerradas.add(camara);
      if (enTurno === camara) enTurno = null;
    },
    async crearAlerta(a) {
      const camara = a.camara ? fila.estado.camaras.find((c) => c.clave === a.camara || c.id === a.camara) : undefined;
      return nucleo.crearAlerta(id, { tipo: a.tipo, titulo: a.titulo, texto: a.texto, fuenteUrl: a.fuenteUrl ?? null, camaraId: camara?.id ?? null });
    },
    async decir(texto, o) {
      const camara = o?.camara ? fila.estado.camaras.find((c) => c.clave === o.camara || c.id === o.camara) : undefined;
      await nucleo.decir(id, hormiga, { texto, botones: o?.botones, pide: o?.pide ?? null, camaraId: camara?.id ?? null });
    },
  };

  let error: unknown = null;
  try {
    const revisora = conexiones.revisoraDe(hormiga);
    if (!revisora) throw new Error(`Todavía no hay quién revise ${hormiga}.`);
    await conTope(revisora(ctx), entorno.quedaMs() + 12_000, `revisión de ${hormiga}`);
  } catch (e) {
    error = e;
    entorno.bitacora(`la revisión no terminó bien: ${e instanceof Error ? e.message : String(e)}`);
  } finally {
    freno.cerrar();
  }

  // Si mientras revisaba llegó un dato nuevo (p. ej. se cerró la apertura con algo confirmado), lo que se revisó
  // con lo viejo se revisa otra vez antes de construir: se marca en el mismo cambio que cierra esta revisión.
  const filaFin = await leerFila(id);
  const refresco = filaFin && filaFin.estado.negocio.etapa !== 'platica' ? await planDeRefresco(id, filaFin) : [];

  // Lo que no se cerró queda en gris (o como estaba, si era una segunda vuelta): nunca se inventa un color.
  await mutar(id, (m) => {
    for (const c of objetivo) {
      if (cerradas.has(c.clave)) continue;
      const actual = m.camara(c.id);
      if (!actual || (actual.estado !== 'por_revisar' && actual.estado !== 'revisando')) continue;
      const previa = previas.get(c.clave);
      if (previa?.semaforo) m.ponerCamara(c.id, { estado: 'semaforo', semaforo: previa.semaforo, porque: previa.porque, necesita: previa.necesita, etiqueta: null, progreso: null });
      else m.ponerCamara(c.id, { estado: 'semaforo', semaforo: 'gris', porque: GRIS_SIN_REVISAR, etiqueta: null, progreso: null, necesita: null });
    }
    m.ponerHormiga(hormiga, { etiqueta: null });
    marcarRefresco(m, refresco);
    m.recalcular();
  });
  if (refresco.length > 0) {
    await encolarRefresco(id, refresco);
    await despachar(id);
  }
  await refrescarRevisiones(id);
  await planificarConstrucciones(id);
  if (error && cerradas.size === 0 && trabajo.intentos < MAX_INTENTOS && !pedidas) {
    // No se cerró nada: vale la pena un segundo intento completo. Se regresan a "por revisar" las que quedaron grises por falla.
    await mutar(id, (m) => {
      for (const c of objetivo) {
        const actual = m.camara(c.id);
        if (actual?.estado === 'semaforo' && actual.semaforo === 'gris' && actual.porque === GRIS_SIN_REVISAR) m.ponerCamara(c.id, { estado: 'por_revisar', semaforo: null, porque: null });
      }
      m.recalcular();
    });
    throw error;
  }
};

/* ═══════════════════════════ Construcción ═══════════════════════════ */

function dependenciasListas(elemento: ElementoCatalogo, camaras: Camara[]): boolean {
  for (const tipo of elemento.despuesDe ?? []) {
    const principal = CATALOGO.find((x) => x.solucion === tipo && !x.principal);
    if (!principal) continue;
    for (const c of grupoDe(principal.clave, camaras)) {
      if (c.estado === 'por_revisar' || c.estado === 'revisando' || c.estado === 'construyendo') return false;
      if (camaraEsperaConstruccion(c) && !c.entregableId) return false;
    }
  }
  return true;
}

/**
 * Encola lo que ya se puede construir, en orden de ataque. Se llama después de cada revisión, construcción o
 * decisión del dueño. Mientras la Gerenta sigue en la apertura (etapa `platica`, llamado temprano) no se
 * construye nada: las soluciones esperan a que el dueño termine de confirmar lo suyo. Tampoco se construye lo
 * que tiene una revisión nueva esperando turno (saldría con datos viejos).
 */
export async function planificarConstrucciones(negocioId: string): Promise<void> {
  const fila = await leerFila(negocioId);
  if (!fila) return;
  if (fila.estado.negocio.etapa === 'platica') return;
  const { camaras, entregables } = fila.estado;
  const enEspera = await revisionesEnEspera(negocioId);
  const porRevisar = (c: Camara) => {
    if (!enEspera.has(c.hormiga)) return false;
    const lista = enEspera.get(c.hormiga);
    return lista === null || lista === undefined || lista.has(c.id) || lista.has(c.clave);
  };
  const listas: Camara[] = [];
  const vistos = new Set<string>();
  for (const c of camaras) {
    if (!camaraEsperaConstruccion(c)) continue;
    const clave = clavePrincipalDe(c.clave);
    if (vistos.has(clave)) continue;
    const principal = camaras.find((x) => x.clave === clave);
    const elemento = elementoDe(clave);
    if (!principal || !elemento?.solucion) continue;
    if (grupoDe(clave, camaras).some(porRevisar)) continue;
    // Si ya existe una versión hecha, esta cámara espera al dueño (no se rehace sola).
    if (c.entregableId && entregables.some((e) => e.id === c.entregableId && e.version > 0)) continue;
    if (!dependenciasListas(elemento, camaras)) continue;
    vistos.add(clave);
    listas.push(principal);
  }
  if (listas.length === 0) return;
  const turno = (c: Camara) => Math.min(...grupoDe(c.clave, camaras).map((x) => x.ordenAtaque ?? 99));
  listas.sort((a, b) => turno(a) - turno(b));
  for (const c of listas) await encolar({ negocioId, tipo: 'construir', hormiga: c.hormiga, objetivoId: c.id }, { despachar: false });
  await despachar(negocioId);
}

function revisarResultado(r: ResultadoConstruccion): void {
  if (!r || typeof r !== 'object') throw new Error('La constructora no devolvió nada.');
  if (!Array.isArray(r.vista) || r.vista.length === 0) throw new Error('El entregable no trae vista previa.');
  if (r.archivos != null && !Array.isArray(r.archivos)) throw new Error('`archivos` debe ser una lista.');
}

export const manejarConstruir: ManejadorTrabajo = async (trabajo, entorno) => {
  const id = trabajo.negocioId;
  const inicio = await leerFila(id);
  const principal0 = inicio?.estado.camaras.find((c) => c.id === trabajo.objetivoId);
  if (!inicio || !principal0) return;
  // La solución del catálogo; o, si el catálogo cambió (p. ej. `publicidad.anuncios` pasó a solo revisión), la que ya
  // tenía hecha esa habitación en un negocio de antes.
  const tipo = elementoDe(principal0.clave)?.solucion ?? (principal0.entregableId ? inicio.estado.entregables.find((e) => e.id === principal0.entregableId)?.tipo : undefined);
  if (!tipo) return;
  const hormiga = principal0.hormiga;

  const instruccion = typeof trabajo.datos.instruccion === 'string' && trabajo.datos.instruccion.trim() ? trabajo.datos.instruccion.trim().slice(0, 2000) : null;
  const opcion = typeof trabajo.datos.opcion === 'string' && trabajo.datos.opcion.trim() ? trabajo.datos.opcion.trim() : null;
  const rehacer = !!(instruccion || opcion || trabajo.datos.rehacer);

  const grupo0 = grupoDe(principal0.clave, inicio.estado.camaras);
  const previo = entregableDeLaPrincipal(inicio.estado.entregables, principal0, tipo);
  const hayVersion = !!previo && previo.version > 0;

  // Cámaras que entran a obra: en una primera vez, las que esperan solución; al rehacer, las que ya lo muestran.
  // El trabajo personalizado entra cuando el dueño pide algo (llega con su instrucción).
  const enObra =
    rehacer && hayVersion
      ? grupo0.filter((c) => c.entregableId === previo.id)
      : grupo0.filter((c) => camaraEsperaConstruccion(c) || c.estado === 'construyendo' || (!!instruccion && esAlTerminar(c.clave) && c.estado !== 'omitido'));
  if (enObra.length === 0 || (!rehacer && hayVersion)) return;
  const idsEnObra = enObra.map((c) => c.id);
  const estadosPrevios = new Map(enObra.map((c) => [c.id, c]));

  const constructora = conexiones.constructoraDe(tipo);
  if (!constructora) {
    entorno.bitacora(`todavía no hay quién construya "${tipo}": se deja para después`);
    await mutar(id, (m) => {
      for (const cid of idsEnObra) m.ponerCamara(cid, { estado: 'omitido', etiqueta: null, progreso: null });
      m.recalcular();
    });
    await planificarConstrucciones(id);
    return;
  }

  const entregableId = previo?.id ?? nuevoId(12, 'ent-');
  const version = (previo?.version ?? 0) + 1;
  const frase = FRASES_CONSTRUIR[tipo] ?? `Preparando ${TITULO_ENTREGABLE[tipo].toLowerCase()}…`;

  await mutar(id, (m) => {
    const base: Entregable = m.estado.entregables.find((e) => e.id === entregableId) ?? {
      id: entregableId,
      camaraId: principal0.id,
      hormiga,
      tipo,
      titulo: TITULO_ENTREGABLE[tipo],
      estado: 'pendiente',
      version: 0,
      vista: [],
      archivos: [],
      miniaturaUrl: null,
      salidas: salidasPorDefecto(tipo),
      publicadoUrl: null,
      descargado: false,
      versiones: [],
      actualizadoEn: ahora(),
    };
    m.emitir('entregable.guardado', { ...base, estado: 'construyendo', actualizadoEn: ahora() });
    for (const cid of idsEnObra) m.ponerCamara(cid, { estado: 'construyendo', etiqueta: frase, progreso: 0.1, entregableId });
    m.ponerHormiga(hormiga, { etiqueta: frase });
    m.recalcular();
  });

  /** Si algo sale mal: todo vuelve a como estaba; en el último intento se deja para después y se avisa suave. */
  const deshacer = async (ultimo: boolean) => {
    await mutar(id, (m) => {
      const actual = m.estado.entregables.find((e) => e.id === entregableId);
      const guardados = (m.interno.estadoAntesDeRehacer ?? {}) as Record<string, Entregable['estado']>;
      const estadoAntes: Entregable['estado'] = hayVersion ? guardados[entregableId] ?? 'listo' : 'pendiente';
      if (actual) m.emitir('entregable.guardado', { ...actual, estado: estadoAntes, actualizadoEn: ahora() });
      for (const cid of idsEnObra) {
        const antes = estadosPrevios.get(cid) as Camara;
        if (hayVersion) m.ponerCamara(cid, { estado: antes.estado === 'construyendo' ? 'esperando_visto_bueno' : antes.estado, etiqueta: null, progreso: null });
        // El trabajo personalizado vuelve a esperar lo que le pidan (nunca se deja "para después" solo).
        else m.ponerCamara(cid, { estado: ultimo && !esAlTerminar(antes.clave) ? 'omitido' : 'semaforo', etiqueta: null, progreso: null, entregableId: null });
      }
      m.ponerHormiga(hormiga, { etiqueta: null });
      if (ultimo) {
        m.emitir('aviso', {
          tono: 'problema',
          texto: esAlTerminar(principal0.clave)
            ? 'No alcancé a terminar lo que me pediste. Pídemelo otra vez cuando quieras, aquí sigo.'
            : hayVersion
              ? `No pude rehacer "${TITULO_ENTREGABLE[tipo]}". Te dejé la versión anterior; puedes pedírmelo otra vez.`
              : `"${TITULO_ENTREGABLE[tipo]}" se me complicó. Lo dejé para después; puedes retomarlo cuando quieras.`,
          hormiga,
          camaraId: principal0.id,
        });
      }
      m.recalcular();
    });
  };

  const fila = (await leerFila(id)) as FilaCompleta;
  const kit = kitDe(fila.estado, fila.perfil);
  const grupo = grupoDe(principal0.clave, fila.estado.camaras);
  const idsGrupo = new Set(grupo.map((c) => c.id));
  const anterior = hayVersion ? await leerVersion(entregableId, (previo as Entregable).version) : null;
  const otros: ContextoConstruccion['otros'] = [];
  for (const e of fila.estado.entregables) {
    if (e.id === entregableId || e.version === 0) continue;
    const v = await leerVersion(e.id, e.version);
    otros.push({ tipo: e.tipo, estado: e.estado, contenido: v?.contenido ?? null, publicadoUrl: e.publicadoUrl, archivos: e.archivos });
  }

  const freno = conFreno((texto, progreso) =>
    mutar(id, (m) => {
      for (const cid of idsEnObra) m.ponerCamara(cid, { etiqueta: texto, ...(progreso != null ? { progreso: entre0y1(progreso) } : {}) });
      m.ponerHormiga(hormiga, { etiqueta: texto });
    }),
  );

  const ctx: ContextoConstruccion = {
    ...contextoBase(fila, entorno, (texto, progreso) => freno.avisar(texto, progreso)),
    tipo,
    hormiga,
    camara: grupo.find((c) => c.id === principal0.id) as Camara,
    camaras: grupo,
    entregableId,
    version,
    hallazgos: fila.estado.hallazgos.filter((h) => idsGrupo.has(h.camaraId)),
    kit,
    anterior: anterior ? { numero: anterior.numero, contenido: anterior.contenido, comentarioDueno: instruccion } : null,
    instruccion,
    opcionElegida: opcion,
    hilo: fila.estado.mensajes.filter((x) => x.hilo === hormiga),
    otros,
    tareas: (fila.estado.tareas ?? []).filter((t) => idsGrupo.has(t.camaraId)),
  };
  // Al rehacer, lo que pidió el dueño acompaña TODA llamada a la IA de esta construcción (ver `iaConPedido`).
  if (instruccion) ctx.ia = iaConPedido(ctx.ia, instruccion, !!anterior);

  let resultado: ResultadoConstruccion;
  let veredicto: Veredicto | null = null;
  try {
    resultado = await conTope(constructora(ctx), entorno.quedaMs() + 12_000, `construcción de ${tipo}`);
    revisarResultado(resultado);

    if (entorno.quedaMs() > 40_000) {
      await mutar(id, (m) => {
        const actual = m.estado.entregables.find((e) => e.id === entregableId);
        if (actual) m.emitir('entregable.guardado', { ...actual, estado: 'en_revision', actualizadoEn: ahora() });
        for (const cid of idsEnObra) m.ponerCamara(cid, { etiqueta: 'Revisando que quedó bien…', progreso: 0.9 });
      });
      veredicto = await conTope(conexiones.inspeccionar({ ctx, resultado }), entorno.quedaMs() - 15_000, 'inspección').catch((e) => {
        entorno.bitacora(`la inspección no se pudo hacer: ${e instanceof Error ? e.message : String(e)}`);
        return null;
      });
      // Una sola vuelta de corrección, y solo si alcanza el tiempo.
      if (veredicto && !veredicto.aprobado && veredicto.correcciones.length > 0 && entorno.quedaMs() > 110_000) {
        entorno.bitacora(`la Inspectora pidió ${veredicto.correcciones.length} corrección(es)`);
        await freno.avisar('Puliendo los detalles…', 0.6);
        const correcciones = `Correcciones de la revisión de calidad (aplícalas todas):\n- ${veredicto.correcciones.join('\n- ')}`;
        const segunda: ContextoConstruccion = { ...ctx, anterior: { numero: version, contenido: resultado.contenido, comentarioDueno: null }, instruccion: [instruccion, correcciones].filter(Boolean).join('\n\n') };
        try {
          const corregido = await conTope(constructora(segunda), entorno.quedaMs() + 12_000, `corrección de ${tipo}`);
          revisarResultado(corregido);
          resultado = corregido;
        } catch (e) {
          entorno.bitacora(`la corrección falló; se queda la primera versión: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
    }
  } catch (e) {
    freno.cerrar();
    await deshacer(trabajo.intentos >= MAX_INTENTOS);
    if (trabajo.intentos >= MAX_INTENTOS) {
      await planificarConstrucciones(id);
      return;
    }
    throw e;
  }
  freno.cerrar();

  const kitNuevo: KitMarca | null = resultado.kit ? mezclarKit(kit, resultado.kit, 'propuesta') : null;
  await guardarVersion(id, {
    entregableId,
    numero: version,
    tipo,
    contenido: resultado.contenido ?? null,
    kit: kitNuevo ?? kit,
    nota: veredicto ? { aprobado: veredicto.aprobado, calificacion: veredicto.calificacion, correcciones: veredicto.correcciones } : null,
    comentario: instruccion,
  });
  await mutar(
    id,
    (m) => {
      if (kitNuevo) m.perfil.marca = kitNuevo;
      const actual = m.estado.entregables.find((e) => e.id === entregableId) as Entregable;
      const listo: Entregable = {
        ...actual,
        titulo: resultado.titulo?.trim() || actual.titulo,
        estado: 'listo',
        version,
        vista: resultado.vista,
        archivos: resultado.archivos ?? [],
        miniaturaUrl: resultado.miniatura?.url ?? actual.miniaturaUrl,
        salidas: resultado.salidas ?? salidasPorDefecto(tipo),
        descargado: false,
        versiones: [...actual.versiones.filter((v) => v.numero !== version), { numero: version, creadoEn: ahora(), comentarioDueno: instruccion }],
        actualizadoEn: ahora(),
      };
      m.emitir('entregable.listo', listo);
      for (const cid of idsEnObra) {
        // Si el dueño la dejó para después mientras se construía, se respeta.
        if (m.camara(cid)?.estado === 'omitido') m.ponerCamara(cid, { etiqueta: null, progreso: null, entregableId });
        else m.ponerCamara(cid, { estado: 'esperando_visto_bueno', etiqueta: null, progreso: null, entregableId });
      }
      // Sus recomendaciones como tareas dentro de la habitación (acuerdo D), en la cámara principal.
      const principalAhora = m.camara(principal0.id);
      if (principalAhora && Array.isArray(resultado.tareas) && resultado.tareas.length > 0) ponerTareas(m, principalAhora, resultado.tareas);
      m.ponerHormiga(hormiga, { etiqueta: null });
      m.recalcular();
    },
    { perfil: true },
  );
  // Una sola pregunta a la vez (vuelta del dueño): solo la primera va al hilo; lo demás que haga falta debe ir como
  // tareas de la habitación (`ResultadoConstruccion.tareas`), que no se le echan encima.
  const preguntas = (resultado.preguntas ?? []).filter((p) => p?.texto?.trim());
  if (preguntas.length > 1) entorno.bitacora(`"${tipo}" trajo ${preguntas.length} preguntas: va solo la primera (las demás, mejor como tareas)`);
  const [pregunta] = preguntas;
  if (pregunta) await nucleo.decir(id, hormiga, { texto: pregunta.texto.trim(), botones: pregunta.botones, pide: pregunta.pide ?? null, camaraId: principal0.id });
  await planificarConstrucciones(id);
};

/* ═══════════════════════════ Decisiones del dueño ═══════════════════════════ */

export async function accionEntregable(negocioId: string, entregableId: string, a: AccionEntregable): Promise<void> {
  const fila = await leerFila(negocioId);
  if (!fila) throw noExiste();
  const e = fila.estado.entregables.find((x) => x.id === entregableId);
  if (!e) throw new ErrorNucleo('no_existe', 'No encontramos eso que querías abrir.', 404);
  const principal = fila.estado.camaras.find((c) => c.id === e.camaraId);
  const ids = fila.estado.camaras.filter((c) => c.entregableId === e.id).map((c) => c.id);
  const comentario = a.accion === 'hazlo_de_nuevo' ? a.comentario?.trim().slice(0, 2000) || null : a.accion === 'elegir' ? `Eligió la opción ${a.opcion}` : null;

  switch (a.accion) {
    case 'me_gusta':
    case 'descargado': {
      if (e.version === 0) throw new ErrorNucleo('aun_no', 'Todavía lo estamos preparando. Dame un momento.', 409);
      await mutar(
        negocioId,
        (m) => {
          const actual = m.estado.entregables.find((x) => x.id === e.id) as Entregable;
          const estado = actual.estado === 'listo' || actual.estado === 'en_revision' ? 'aprobado' : actual.estado;
          m.emitir('entregable.guardado', { ...actual, estado, descargado: actual.descargado || a.accion === 'descargado', actualizadoEn: ahora() });
          for (const cid of ids) if (m.camara(cid)?.estado !== 'construyendo') m.ponerCamara(cid, { estado: 'listo', etiqueta: null, progreso: null });
          // Cuando el dueño aprueba su marca, esa pasa a ser LA marca para todo lo demás.
          if (a.accion === 'me_gusta' && TIPOS_DE_MARCA.includes(e.tipo) && m.perfil.marca) m.perfil.marca = { ...m.perfil.marca, origen: 'aprobada' };
          m.recalcular();
        },
        { perfil: true },
      );
      break;
    }
    case 'publicar': {
      if (!ENTREGABLES_PUBLICABLES.includes(e.tipo) || e.salidas.conectar !== 'publicar') throw new ErrorNucleo('no_se_publica', 'Esto no se publica desde aquí; se descarga.', 409);
      if (e.version === 0 || e.estado === 'construyendo' || e.estado === 'en_revision') throw new ErrorNucleo('aun_no', 'Todavía lo estamos preparando. Dame un momento.', 409);
      const slug = await asegurarSlug(negocioId);
      await publicarVersion(negocioId, slug, e.tipo, e.id, e.version);
      const ruta = `${e.tipo === 'liga_unica' ? '/l/' : '/s/'}${slug}`;
      await mutar(negocioId, (m) => {
        const actual = m.estado.entregables.find((x) => x.id === e.id) as Entregable;
        m.emitir('entregable.guardado', { ...actual, estado: 'publicado', publicadoUrl: ruta, actualizadoEn: ahora() });
        for (const cid of ids) m.ponerCamara(cid, { estado: 'listo', etiqueta: null, progreso: null });
        m.recalcular();
      });
      break;
    }
    case 'hazlo_de_nuevo':
    case 'elegir': {
      if (!principal) throw new ErrorNucleo('no_existe', 'No encontramos eso que querías rehacer.', 404);
      if (a.accion === 'elegir' && !a.opcion?.trim()) throw new ErrorNucleo('falta_opcion', 'Dime cuál opción te gustó.', 400);
      // Opciones de estilo de las imágenes ("Con fotos reales" · "Con ilustraciones" · "Solo mis colores"): lo que
      // escoge en una solución queda como su preferencia (`perfil.notas.estilo_imagenes`) para las que vengan.
      const estilo = a.accion === 'elegir' ? /^(?:estilo_)?(fotos|ilustraciones|colores)$/.exec(a.opcion.trim())?.[1] : undefined;
      if (estilo) await nucleo.guardarPerfil(negocioId, { notas: { estilo_imagenes: estilo } });
      await orquesta.solicitarConstruccion(negocioId, principal.id, a.accion === 'elegir' ? { opcion: a.opcion } : { instruccion: a.comentario?.trim() || 'Hazlo de nuevo con otra propuesta distinta.' });
      break;
    }
    case 'despues': {
      await mutar(negocioId, (m) => {
        for (const cid of ids) m.ponerCamara(cid, { estado: 'omitido', etiqueta: null, progreso: null });
        m.recalcular();
      });
      break;
    }
    case 'retomar': {
      await mutar(negocioId, (m) => {
        for (const cid of ids) if (m.camara(cid)?.estado === 'omitido') m.ponerCamara(cid, { estado: e.version > 0 ? 'esperando_visto_bueno' : 'semaforo', etiqueta: null, progreso: null });
        m.recalcular();
      });
      break;
    }
    default:
      throw new ErrorNucleo('accion_desconocida', 'No entendí qué querías hacer con esto.', 400);
  }
  await registrarAprobacion(negocioId, { entregableId: e.id, numero: e.version, accion: a.accion, comentario });
  await planificarConstrucciones(negocioId);
}

/**
 * "Dar por terminada" (acuerdo C). Con una solución lista para ver equivale a "Me gusta"; sin ella, la habitación
 * pasa a `listo` con `finalizada: true` (conserva su color: no infla la calificación).
 */
async function finalizarCamara(negocioId: string, camaraId: string): Promise<void> {
  const fila = await leerFila(negocioId);
  if (!fila) throw noExiste();
  const c = fila.estado.camaras.find((x) => x.id === camaraId) ?? fila.estado.camaras.find((x) => x.clave === camaraId);
  if (!c) throw new ErrorNucleo('no_existe', 'No encontramos esa parte del hormiguero.', 404);
  if (c.estado === 'listo') return;
  if (c.estado === 'construyendo') throw new ErrorNucleo('aun_no', 'Todavía la estoy armando. En cuanto esté lista, la puedes dar por terminada.', 409);
  const e = c.entregableId ? fila.estado.entregables.find((x) => x.id === c.entregableId) : undefined;
  if (e && e.version > 0 && e.estado !== 'construyendo' && e.estado !== 'en_revision' && (c.estado === 'esperando_visto_bueno' || c.estado === 'omitido')) {
    await accionEntregable(negocioId, e.id, { accion: 'me_gusta' });
    return;
  }
  await mutar(negocioId, (m) => {
    const actual = m.camara(c.id);
    if (!actual || actual.estado === 'listo' || actual.estado === 'construyendo') return;
    // Lo que la hormiguita le pedía para esta habitación ya no hace falta.
    m.ponerCamara(actual.id, { estado: 'listo', finalizada: true, etiqueta: null, progreso: null, necesita: null });
    m.recalcular();
  });
  await registrarAprobacion(negocioId, { accion: 'finalizar_camara', comentario: c.id });
  await planificarConstrucciones(negocioId);
}

export async function accionCamara(negocioId: string, camaraId: string, a: AccionCamara): Promise<void> {
  const accion = (a as { accion?: unknown } | null)?.accion;
  if (accion !== 'omitir' && accion !== 'retomar' && accion !== 'finalizar') throw new ErrorNucleo('accion_desconocida', 'No entendí qué querías hacer con esto.', 400);
  if (a.accion === 'finalizar') return finalizarCamara(negocioId, camaraId);
  let revisar: Camara | null = null;
  let saltoPeticion: { hilo: ClaveRama; camaraId: string } | null = null;
  await mutar(negocioId, (m) => {
    const c = m.camara(camaraId);
    if (!c) throw new ErrorNucleo('no_existe', 'No encontramos esa parte del hormiguero.', 404);
    if (a.accion === 'omitir') {
      // "Después" sobre algo que la hormiguita pidió (una captura, una foto, un dato) solo salta la petición:
      // la cámara sigue su camino y su solución se arma con lo que ya se sabe. Sin petición de por medio,
      // "Después" sí deja la cámara completa para después.
      const delHilo = m.estado.mensajes.filter((x) => x.hilo === c.hormiga);
      const ultimo = delHilo[delHilo.length - 1];
      const peticionViva = !!ultimo && ultimo.autor === 'hormiga' && ultimo.pide != null && (ultimo.camaraId === c.id || ultimo.camaraId == null);
      if (c.necesita || peticionViva) {
        for (const x of m.estado.camaras) if (x.hormiga === c.hormiga && x.necesita) m.ponerCamara(x.id, { necesita: null });
        if (ultimo && ultimo.autor === 'hormiga' && (ultimo.pide != null || ultimo.botones.length > 0)) saltoPeticion = { hilo: c.hormiga, camaraId: c.id };
      } else m.ponerCamara(c.id, { estado: 'omitido', etiqueta: null, progreso: null });
    } else if (c.estado === 'omitido' || (c.estado === 'listo' && c.finalizada)) {
      // Retomar también deshace un "Dar por terminada".
      const entregable = c.entregableId ? m.estado.entregables.find((e) => e.id === c.entregableId) : undefined;
      if (entregable && entregable.version > 0) m.ponerCamara(c.id, { estado: entregable.estado === 'aprobado' || entregable.estado === 'publicado' ? 'listo' : 'esperando_visto_bueno', finalizada: false });
      else if (c.semaforo) m.ponerCamara(c.id, { estado: 'semaforo', entregableId: null, finalizada: false });
      else {
        m.ponerCamara(c.id, { estado: 'por_revisar', finalizada: false });
        revisar = c;
      }
    }
    m.recalcular();
  });
  await registrarAprobacion(negocioId, { accion: a.accion === 'omitir' ? 'omitir_camara' : 'retomar_camara', comentario: camaraId });
  // Queda dicho en el hilo, para que la hormiguita deje de esperar respuesta (no se le pide contestar).
  const salto = saltoPeticion as { hilo: ClaveRama; camaraId: string } | null;
  if (salto) await guardarMensajeDueno(negocioId, { hilo: salto.hilo, texto: 'Lo dejo para después.', camaraId: salto.camaraId });
  const pendiente = revisar as Camara | null;
  if (pendiente) await orquesta.solicitarRevision(negocioId, pendiente.hormiga, { camaras: [pendiente.clave] });
  await planificarConstrucciones(negocioId);
}

/** Dirección de su cuenta a partir de lo que escribió al marcar la tarea ("@dulcelupita" o un enlace). */
export function enlaceDeRespuesta(respuesta: string, red: TipoActivo | null): string | null {
  const t = respuesta.trim();
  const usuario = /^@?([\w.]{2,40})$/.exec(t)?.[1];
  if (usuario && red) {
    const base: Partial<Record<TipoActivo, string>> = {
      instagram: `https://www.instagram.com/${usuario}/`,
      tiktok: `https://www.tiktok.com/@${usuario}`,
      facebook: `https://www.facebook.com/${usuario}`,
      youtube: `https://www.youtube.com/@${usuario}`,
      x: `https://x.com/${usuario}`,
      pinterest: `https://www.pinterest.com/${usuario}/`,
    };
    return base[red] ?? null;
  }
  if (/\s/.test(t) || !t.includes('.')) return null;
  return limpiarEnlace(t);
}

/**
 * Después de que el dueño decide una tarea. Si dijo "Ya lo hice" y dejó su usuario o enlace (p. ej. abrió su
 * TikTok), esa cuenta queda como suya (activo confirmado) para todo lo que sigue. Si la tarea le pedía un dato
 * (`pide: 'texto'`, p. ej. sus precios), lo que escribió queda dicho en la plática de esa hormiguita (de ahí lo
 * leen las soluciones al rehacerse) y ella le contesta.
 */
export async function alCambiarTarea(negocioId: string, tarea: Tarea): Promise<void> {
  if (tarea.estado === 'hecha' && tarea.respuesta && tarea.pide === 'texto') {
    const texto = `${tarea.titulo}: ${tarea.respuesta}`;
    await guardarMensajeDueno(negocioId, { hilo: tarea.hormiga, texto, camaraId: tarea.camaraId });
    // En su "Trabajo personalizado", el dato que faltaba rehace el encargo (como si se lo hubiera escrito ahí).
    if (await pedirEncargo(negocioId, tarea.hormiga, texto, tarea.camaraId)) {
      await orquesta.turno(negocioId, tarea.hormiga);
      return;
    }
    // Tarea que completa su solución (`rehacer`): se rehace sola con el dato; la hormiguita lo dice y no hace falta su
    // plática (así no se rehace dos veces).
    if (tarea.rehacer && (await rehacerConDato(negocioId, tarea, texto))) return;
    await orquesta.turno(negocioId, tarea.hormiga);
    return;
  }
  if (tarea.estado === 'hecha' && tarea.respuesta && tarea.pide === 'enlace') {
    const url = enlaceDeRespuesta(tarea.respuesta, tarea.red);
    if (url) {
      const tipo = tipoDeEnlace(url);
      const activo = await nucleo.proponerActivo(negocioId, { tipo: tipo === 'sitio' && tarea.red ? tarea.red : tipo, url, origen: 'dueno' }).catch(() => null);
      // Su cuenta nueva ya cuenta para lo que todavía se puede revisar otra vez.
      if (activo) await refrescarRevisiones(negocioId);
    }
  }
}

/** Rehace la solución de la habitación de una tarea con el dato que dio el dueño. false si no hay qué rehacer. */
async function rehacerConDato(negocioId: string, tarea: Tarea, texto: string): Promise<boolean> {
  const fila = await leerFila(negocioId);
  const camara = fila?.estado.camaras.find((c) => c.id === tarea.camaraId);
  const entregable = camara?.entregableId ? fila?.estado.entregables.find((e) => e.id === camara.entregableId) : undefined;
  if (!camara || !entregable || entregable.version === 0 || entregable.estado === 'construyendo' || entregable.estado === 'en_revision') return false;
  try {
    await orquesta.solicitarConstruccion(negocioId, camara.id, { instruccion: `El dueño completó una tarea. ${texto}. Úsalo en esta versión.` });
  } catch {
    return false;
  }
  await nucleo.decir(negocioId, tarea.hormiga, { texto: '¡Gracias! Ya lo estoy poniendo en tu solución. Te aviso cuando esté lista para que la veas.', camaraId: camara.id });
  return true;
}

/* ═══════════════════════════ Trabajo personalizado ═══════════════════════════ */

/**
 * Lo que el dueño le escribe a una hormiguita sobre su "Trabajo personalizado" se construye como encargo, con su
 * texto como instrucción. Habitación: la del mensaje (`camaraId`) o, si escribió sin habitación, la que pregunta
 * "¿En qué me pongo a trabajar ahora?" justo antes. Devuelve el id de la habitación si mandó a construir.
 */
export async function pedirEncargo(negocioId: string, hilo: string, texto: string, camaraId: string | null): Promise<string | null> {
  if (!esRama(hilo) || !texto.trim() || noEsEncargo(texto)) return null;
  const fila = await leerFila(negocioId);
  if (!fila) return null;
  let camara = camaraId ? fila.estado.camaras.find((c) => c.id === camaraId) : undefined;
  if (!camaraId) {
    const delHilo = fila.estado.mensajes.filter((m) => m.hilo === hilo);
    // El último de la hormiguita antes de lo que acaba de escribir el dueño.
    const pregunta = delHilo.slice(0, -1).reverse().find((m) => m.autor === 'hormiga');
    camara = pregunta?.camaraId ? fila.estado.camaras.find((c) => c.id === pregunta.camaraId) : undefined;
  }
  if (!camara || camara.hormiga !== hilo || !esAlTerminar(camara.clave) || camara.estado === 'construyendo') return null;
  await orquesta.solicitarConstruccion(negocioId, camara.id, { instruccion: texto.trim().slice(0, 2000) });
  return camara.id;
}

/* ═══════════════════════════ Llamado temprano y presentaciones ═══════════════════════════ */

/**
 * Presentación de respaldo (acuerdo B) para cuando la Gerenta no manda una (o el dueño la activa a mano):
 * dos frases, qué hace y qué pedirle, sin pregunta.
 */
export const PRESENTACION_DE_RESPALDO: Record<ClaveRama, string> = {
  marca: '¡Hola! Soy Marca: reviso tu logo, tus colores y cómo te presentas, y te los dejo listos para usar. Si quieres cambiar algo de tu imagen, pídemelo a mí.',
  redes: '¡Hola! Soy Redes: reviso tus redes sociales y te dejo listas las publicaciones de tu semana. Si quieres algo para tus redes, pídemelo a mí.',
  visibilidad: '¡Hola! Soy Visibilidad: reviso cómo te encuentran en Google y en los mapas, y te dejo lista tu ficha. Si quieres que te encuentren más, pídemelo a mí.',
  publicidad: '¡Hola! Soy Publicidad: reviso si tienes anuncios y te dejo listos los que te convienen. Si quieres anunciarte, pídemelo a mí.',
  infraestructura: '¡Hola! Soy Infraestructura: reviso tu página, tu WhatsApp y tus enlaces, y te dejo lista tu página. Si quieres cambiar algo de tu página, pídemelo a mí.',
};

/**
 * Guarda la presentación en su hilo (marcada con `presentacion: true`), si todavía no tiene una. Dentro de una
 * mutación. Lo normal es que sea su primer mensaje; si se llamó temprano y su revisión ya escribió algo, la
 * presentación llega después y la interfaz la reconoce por su marca.
 */
function presentar(m: Mutacion, hormiga: ClaveRama, p: DecisionHormiga['presentacion']): void {
  if (m.estado.mensajes.some((x) => x.hilo === hormiga && x.presentacion)) return;
  const texto = p?.texto?.trim() || PRESENTACION_DE_RESPALDO[hormiga];
  const botones = (p?.botones ?? []).filter((b) => b && b.texto?.trim() && b.valor?.trim()).slice(0, 4);
  const mensaje: MensajeVisible = {
    id: nuevoId(10, 'men-'),
    hilo: hormiga,
    autor: 'hormiga',
    texto: texto.slice(0, 600),
    botones,
    tarjetas: [],
    adjuntos: [],
    pide: p?.texto?.trim() ? (p.pide ?? null) : null,
    camaraId: null,
    creadoEn: ahora(),
    presentacion: true,
  };
  m.emitir('mensaje.guardado', mensaje);
}

/**
 * Vuelve a revisar lo que se revisó con datos viejos (llegó un dato tarde: el dueño confirmó su página, sus redes,
 * su ciudad…). Solo las ramas cuya huella cambió, y solo sus cámaras que todavía no tienen solución en obra ni
 * lista (lo ya construido espera al dueño; con "Hazlo de nuevo" sale con lo nuevo). Devuelve las ramas que
 * vuelven a revisar.
 */
type PlanRefresco = { hormiga: ClaveRama; camaras: Camara[] }[];

/** Qué ramas revisaron con datos que ya cambiaron, y cuáles de sus cámaras se pueden revisar otra vez. */
async function planDeRefresco(negocioId: string, fila: FilaCompleta): Promise<PlanRefresco> {
  const huellas = (fila.interno.huellas ?? {}) as Record<string, string>;
  const enEspera = await revisionesEnEspera(negocioId);
  const pedidos: PlanRefresco = [];
  for (const h of fila.estado.hormigas) {
    if (!h.activada || !esRama(h.clave)) continue;
    const vieja = huellas[h.clave];
    if (!vieja || vieja === huellaDeRevision(h.clave, fila)) continue;
    if (enEspera.get(h.clave) === null) continue; // ya va a revisar todo con lo nuevo
    const camaras = fila.estado.camaras.filter((c) => c.hormiga === h.clave && c.estado === 'semaforo' && !c.entregableId && !esAlTerminar(c.clave));
    if (camaras.length > 0) pedidos.push({ hormiga: h.clave, camaras });
  }
  return pedidos;
}

/** Dentro de una mutación: pone en "Revisando con lo nuevo…" lo del plan y, si hace falta, descongela el "Antes". */
function marcarRefresco(m: Mutacion, pedidos: PlanRefresco): void {
  if (pedidos.length === 0) return;
  for (const p of pedidos) for (const c of p.camaras) if (m.camara(c.id)?.estado === 'semaforo') m.ponerCamara(c.id, { estado: 'revisando', etiqueta: 'Revisando con lo nuevo…', progreso: 0.2 });
  // La revisión no había terminado de verdad (faltaba un dato): si el dueño todavía no aprueba nada, el "Antes"
  // se vuelve a congelar cuando termine esta segunda vuelta, con todo lo que sí sabemos.
  const p = m.estado.puntaje;
  if (p.antes != null && !m.estado.entregables.some((e) => e.estado === 'aprobado' || e.estado === 'publicado')) {
    m.emitir('puntaje.actualizado', { ...p, antes: null, desglose: p.desglose.map((d) => ({ ...d, antes: null })) });
  }
}

async function encolarRefresco(negocioId: string, pedidos: PlanRefresco): Promise<void> {
  for (const p of pedidos) await encolar({ negocioId, tipo: 'revisar', hormiga: p.hormiga, datos: { camaras: p.camaras.map((c) => c.clave), refresco: true } }, { despachar: false });
}

export async function refrescarRevisiones(negocioId: string): Promise<ClaveRama[]> {
  const fila = await leerFila(negocioId);
  // Durante la apertura no: los datos siguen llegando y al cerrarla se revisa lo que cambió, una sola vez.
  if (!fila || fila.estado.negocio.etapa === 'platica') return [];
  const pedidos = await planDeRefresco(negocioId, fila);
  if (pedidos.length === 0) return [];
  await mutar(negocioId, (m) => {
    marcarRefresco(m, pedidos);
    m.recalcular();
  });
  await encolarRefresco(negocioId, pedidos);
  await despachar(negocioId);
  return pedidos.map((p) => p.hormiga);
}

/* ═══════════════════════════ La orquesta pública (firma `Orquesta`) ═══════════════════════════ */

export const orquesta: Orquesta = {
  async activarHormigas(negocioId, decisiones, o?: OpcionesLlamado) {
    const temprano = !!o?.temprano || o?.cerrarApertura === false;
    const fila = await leerFila(negocioId);
    if (!fila) throw noExiste();
    const perfil = perfilParaCatalogo(fila);
    const vistas = new Set<string>();
    const lista: DecisionHormiga[] = [];
    for (const d of decisiones ?? []) {
      if (!d || !esRama(d.hormiga) || vistas.has(d.hormiga)) continue;
      // Un "no" temprano todavía no descarta a nadie: eso lo decide el cierre de la apertura.
      if (temprano && !d.activar) continue;
      vistas.add(d.hormiga);
      lista.push(d);
    }
    if (lista.length === 0 && temprano) return;
    // Cierra la apertura solo si la etapa sigue en la plática (llamar después, p. ej. desde el resumen, no la regresa).
    const cierra = !temprano;

    if (cierra) {
      // Las que ya trabajaban (llamadas temprano) se presentan en el mismo cambio que abre el llamado: así la interfaz,
      // que presenta en cuanto la etapa sale de la plática, ya encuentra su presentación.
      const previas = fila.estado.hormigas
        .filter((h) => h.activada && esRama(h.clave))
        .map((h) => ({ hormiga: h.clave as ClaveRama, p: presentacionPara(h.clave as ClaveRama, fila, lista.find((d) => d.hormiga === h.clave)?.presentacion) }));
      await mutar(negocioId, (m) => {
        for (const x of previas) presentar(m, x.hormiga, x.p);
        if (m.estado.negocio.etapa === 'platica') m.emitir('negocio.actualizado', { ...m.estado.negocio, etapa: 'llamado' });
        actividadFijada(negocioId, 'gerenta');
        if ((m.estado.actividad.gerenta ?? null) !== null) m.emitir('hilo.actividad', { hilo: 'gerenta', texto: null });
        m.recalcular();
      });
    }

    const pausa = temprano ? 0 : PAUSA_LLAMADO();
    const llamadas: { hormiga: ClaveRama; elementos: ElementoCatalogo[] }[] = [];
    for (const d of lista) {
      const elementos = d.activar ? elementosDelTunel(d.hormiga, perfil, d.elementos) : [];
      const entra = d.activar && elementos.length > 0;
      // Su presentación se arma antes (fuera del candado del negocio) con lo que ya se sabe. En un llamado
      // temprano solo entra si la Gerenta la manda: si no, se guarda al cerrar la apertura, cuando ya se sabe más
      // (así no pregunta lo que el dueño confirma después, p. ej. lo que está en su página).
      const presentacion = d.activar ? (temprano ? (d.presentacion?.texto?.trim() ? d.presentacion : undefined) : presentacionPara(d.hormiga, fila, d.presentacion)) : undefined;
      const presentarAhora = d.activar && (!temprano || !!presentacion);
      const cambio = await mutar(negocioId, (m) => {
        const h = m.hormiga(d.hormiga);
        if (h.activada) {
          // Ya estaba trabajando (llamada temprano): si aún no se presentó, se presenta ahora; y al cierre su motivo
          // es el de la Gerenta con todo lo que ya sabe.
          if (cierra && d.activar && d.motivo?.trim() && d.motivo.trim() !== h.motivo) m.ponerHormiga(d.hormiga, { motivo: d.motivo.trim() });
          if (presentarAhora) presentar(m, d.hormiga, presentacion);
          m.recalcular();
          return false;
        }
        const motivo = d.motivo?.trim() || (entra ? `Para ayudarte con ${ELENCO[d.hormiga].area.toLowerCase()}.` : `Hoy no llamamos a ${ELENCO[d.hormiga].nombre}.`);
        if (entra) {
          const orden = m.estado.hormigas.filter((x) => x.activada && x.clave !== 'gerenta').length;
          m.ponerHormiga(d.hormiga, { activada: true, motivo, estado: 'trabajando', progreso: 0, etiqueta: null, orden }, 'hormiga.llamada');
          // Su presentación va primero en su hilo, antes de que empiece a revisar (acuerdo B).
          if (presentarAhora) presentar(m, d.hormiga, presentacion);
          m.recalcular();
          return true;
        }
        m.ponerHormiga(d.hormiga, { activada: false, motivo, estado: null, progreso: null, etiqueta: null, orden: null }, 'hormiga.descartada');
        return false;
      });
      if (cambio) llamadas.push({ hormiga: d.hormiga, elementos });
      if (pausa) await esperar(pausa);
    }

    for (const l of llamadas) {
      await abrirTunel(negocioId, l.hormiga, l.elementos);
      if (pausa) await esperar(pausa);
    }

    // Al cerrar la apertura, en el MISMO cambio que pasa a "trabajando": se presentan las que se llamaron temprano y
    // todavía no se presentan, y lo que se revisó temprano con datos que ya cambiaron queda "Revisando con lo nuevo…"
    // (así la calificación de "Antes" no se congela con lo viejo).
    const filaCierre = cierra ? await leerFila(negocioId) : null;
    const refresco = filaCierre ? await planDeRefresco(negocioId, filaCierre) : [];
    const faltanPresentar = filaCierre
      ? filaCierre.estado.hormigas
          .filter((h) => h.activada && esRama(h.clave) && !filaCierre.estado.mensajes.some((x) => x.hilo === h.clave && x.presentacion))
          .map((h) => ({ hormiga: h.clave as ClaveRama, p: presentacionPara(h.clave as ClaveRama, filaCierre, undefined) }))
      : [];
    await mutar(negocioId, (m) => {
      for (const x of faltanPresentar) presentar(m, x.hormiga, x.p);
      marcarRefresco(m, refresco);
      const etapa = m.estado.negocio.etapa;
      if (cierra && (etapa === 'platica' || etapa === 'llamado') && m.estado.camaras.length > 0) m.emitir('negocio.actualizado', { ...m.estado.negocio, etapa: 'trabajando' });
      m.recalcular();
    });
    // Primero revisan las ramas que leen redes y Google; las demás reutilizan esas lecturas ya guardadas.
    const turno = (h: ClaveRama) => ORDEN_REVISION.indexOf(h);
    for (const l of llamadas.slice().sort((a, b) => turno(a.hormiga) - turno(b.hormiga))) await encolar({ negocioId, tipo: 'revisar', hormiga: l.hormiga }, { despachar: false });
    await encolarRefresco(negocioId, refresco);
    await despachar(negocioId);
    if (cierra) await planificarConstrucciones(negocioId);
  },

  async activarAMano(negocioId, hormiga) {
    if (!esRama(hormiga)) throw new ErrorNucleo('no_existe', 'No conocemos a esa hormiguita.', 404);
    const fila = await leerFila(negocioId);
    if (!fila) throw noExiste();
    if (fila.estado.hormigas.find((h) => h.clave === hormiga)?.activada) return;
    const elementos = elementosDelTunel(hormiga, perfilParaCatalogo(fila));
    if (elementos.length === 0) throw new ErrorNucleo('sin_trabajo', `Por ahora ${ELENCO[hormiga].nombre} no tiene nada que revisar en tu negocio.`, 409);
    const presentacion = presentacionPara(hormiga, fila, undefined);
    const entro = await mutar(negocioId, (m) => {
      const h = m.hormiga(hormiga);
      if (h.activada) return false;
      const orden = m.estado.hormigas.filter((x) => x.activada && x.clave !== 'gerenta').length;
      m.ponerHormiga(hormiga, { activada: true, motivo: 'La activaste tú.', estado: 'trabajando', progreso: 0, etiqueta: null, orden }, 'hormiga.llamada');
      presentar(m, hormiga, presentacion);
      return true;
    });
    if (!entro) return;
    if (PAUSA_LLAMADO()) await esperar(PAUSA_LLAMADO());
    await abrirTunel(negocioId, hormiga, elementos);
    await mutar(negocioId, (m) => {
      const etapa = m.estado.negocio.etapa;
      if (etapa === 'platica' || etapa === 'llamado' || etapa === 'resumen') m.emitir('negocio.actualizado', { ...m.estado.negocio, etapa: 'trabajando' });
      m.recalcular();
    });
    await encolar({ negocioId, tipo: 'revisar', hormiga });
  },

  async solicitarRevision(negocioId, hormiga, o) {
    if (!esRama(hormiga)) return;
    const datos: Record<string, unknown> = {};
    if (o?.camaras?.length) datos.camaras = o.camaras;
    if (o?.capturas?.length) datos.capturas = o.capturas;
    await encolar({ negocioId, tipo: 'revisar', hormiga, datos });
  },

  async solicitarConstruccion(negocioId, camara, o) {
    const fila = await leerFila(negocioId);
    if (!fila) throw noExiste();
    const pedida = fila.estado.camaras.find((c) => c.id === camara) ?? fila.estado.camaras.find((c) => c.clave === camara);
    if (!pedida) throw new ErrorNucleo('no_existe', `No hay una cámara "${camara}" en este negocio.`, 404);
    const principal = fila.estado.camaras.find((c) => c.clave === clavePrincipalDe(pedida.clave));
    // Del catálogo, o la que ya tenía hecha esa habitación (negocios de antes de un cambio de catálogo).
    const tipo = principal && (elementoDe(principal.clave)?.solucion ?? (principal.entregableId ? fila.estado.entregables.find((e) => e.id === principal.entregableId)?.tipo : undefined));
    if (!principal || !tipo) throw new ErrorNucleo('sin_solucion', 'Esa cámara no tiene nada que construir.', 409);

    // Se nota de inmediato en pantalla, aunque el trabajo tarde unos segundos en arrancar.
    await mutar(negocioId, (m) => {
      const actual = m.camara(principal.id) ?? principal;
      const e = entregableDeLaPrincipal(m.estado.entregables, actual, tipo);
      if (!e || e.version === 0) return;
      if (e.estado !== 'construyendo' && e.estado !== 'en_revision') {
        // Se recuerda cómo estaba, por si rehacerlo falla y hay que regresar.
        m.interno.estadoAntesDeRehacer = { ...((m.interno.estadoAntesDeRehacer ?? {}) as Record<string, string>), [e.id]: e.estado };
      }
      m.emitir('entregable.guardado', { ...e, estado: 'construyendo', actualizadoEn: ahora() });
      for (const c of m.estado.camaras) if (c.entregableId === e.id) m.ponerCamara(c.id, { estado: 'construyendo', etiqueta: 'Va de nuevo…', progreso: 0.05 });
      m.recalcular();
    });
    const datos: Record<string, unknown> = { rehacer: true };
    if (o?.instruccion?.trim()) datos.instruccion = o.instruccion.trim();
    if (o?.opcion?.trim()) datos.opcion = o.opcion.trim();
    await encolar({ negocioId, tipo: 'construir', hormiga: principal.hormiga, objetivoId: principal.id, datos });
  },

  async turno(negocioId, hilo) {
    if (hilo === 'gerenta') await encolar({ negocioId, tipo: 'gerenta', hormiga: null });
    else await encolar({ negocioId, tipo: 'platica', hormiga: hilo });
  },

  async solicitarResumen(negocioId) {
    await mutar(negocioId, (m) => {
      m.interno.resumenPedido = true;
      actividadFijada(negocioId, 'gerenta');
      if (!m.estado.cierre && (m.estado.actividad.gerenta ?? null) !== 'Preparando tu resumen…') m.emitir('hilo.actividad', { hilo: 'gerenta', texto: 'Preparando tu resumen…' });
    });
    await encolar({ negocioId, tipo: 'resumen', hormiga: null });
  },

  async recalcular(negocioId) {
    await mutar(negocioId, (m) => m.recalcular());
  },

  refrescarRevisiones,

  async cerrarApertura(negocioId) {
    await orquesta.activarHormigas(negocioId, []);
  },
};

ganchos.alLlegarAlResumen = (negocioId) => orquesta.solicitarResumen(negocioId);

/* ═══════════════════════════ Qué hacer cuando un trabajo ya no tiene remedio ═══════════════════════════ */

export const FALLAS: Partial<Record<Trabajo['tipo'], (trabajo: Trabajo, error: unknown) => Promise<void>>> = {
  async gerenta(trabajo) {
    await nucleo.actividad(trabajo.negocioId, 'gerenta', null);
    await nucleo.decir(trabajo.negocioId, 'gerenta', { texto: 'Perdón, me distraje un momento. ¿Me lo repites, por favor?' });
  },
  async platica(trabajo) {
    if (!trabajo.hormiga) return;
    await nucleo.actividad(trabajo.negocioId, trabajo.hormiga, null);
    await nucleo.decir(trabajo.negocioId, trabajo.hormiga, { texto: 'Perdón, me distraje un momento. ¿Me lo repites, por favor?' });
  },
  async revisar(trabajo) {
    // Lo que no alcanzó a revisarse queda en gris: nunca se inventa.
    await mutar(trabajo.negocioId, (m) => {
      for (const c of m.estado.camaras) {
        if (c.hormiga === trabajo.hormiga && (c.estado === 'por_revisar' || c.estado === 'revisando')) m.ponerCamara(c.id, { estado: 'semaforo', semaforo: c.semaforo ?? 'gris', porque: c.porque ?? GRIS_SIN_REVISAR, etiqueta: null, progreso: null });
      }
      if (trabajo.hormiga) m.ponerHormiga(trabajo.hormiga, { etiqueta: null });
      m.recalcular();
    });
    await planificarConstrucciones(trabajo.negocioId);
  },
  async construir(trabajo) {
    await mutar(trabajo.negocioId, (m) => {
      const principal = m.estado.camaras.find((c) => c.id === trabajo.objetivoId);
      if (!principal) return;
      for (const c of grupoDe(principal.clave, m.estado.camaras)) {
        if (c.estado !== 'construyendo') continue;
        const e = c.entregableId ? m.estado.entregables.find((x) => x.id === c.entregableId) : undefined;
        if (e && e.version > 0) {
          m.ponerCamara(c.id, { estado: 'esperando_visto_bueno', etiqueta: null, progreso: null });
          if (e.estado === 'construyendo' || e.estado === 'en_revision') m.emitir('entregable.guardado', { ...e, estado: 'listo', actualizadoEn: ahora() });
        } else m.ponerCamara(c.id, { estado: esAlTerminar(c.clave) ? 'semaforo' : 'omitido', etiqueta: null, progreso: null, entregableId: null });
      }
      m.ponerHormiga(principal.hormiga, { etiqueta: null });
      const texto = esAlTerminar(principal.clave) ? 'No alcancé a terminar lo que me pediste. Pídemelo otra vez cuando quieras, aquí sigo.' : `"${principal.titulo}" se me complicó. Lo dejé para después; puedes retomarlo cuando quieras.`;
      m.emitir('aviso', { tono: 'problema', texto, hormiga: principal.hormiga, camaraId: principal.id });
      m.recalcular();
    });
    await planificarConstrucciones(trabajo.negocioId);
  },
  async resumen(trabajo) {
    const estado = await nucleo.leerEstado(trabajo.negocioId);
    // El resumen no es el final (vuelta del dueño): invita a seguir, con las mismas palabras que el cierre de la plática.
    if (!estado.cierre) {
      await nucleo.cerrarResumen(trabajo.negocioId, {
        texto: 'Aquí tienes cómo va tu negocio. Empieza por lo que marcamos con el número 1: es lo que más rápido se nota. Y esto sigue: pídele más a cualquier hormiguita, platica con un asesor de Punto Empresarios o programa tu próxima revisión.',
        contactoAsesor: null,
      });
    }
    else await nucleo.actividad(trabajo.negocioId, 'gerenta', null);
  },
};
