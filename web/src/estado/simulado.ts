/**
 * SERVIDOR SIMULADO · vive en el navegador, sin red y sin costo.
 * Reproduce el recorrido completo del negocio de ejemplo con los MISMOS eventos del contrato.
 *
 *   http://127.0.0.1:5173/?simulado            recorrido normal
 *   …/?simulado&velocidad=5                    cinco veces más rápido
 *   …/?simulado&auto                           contesta sola: la lista (todo "es mío" + Continuar), lo visto en
 *                                              su página, las preguntas (primer botón), lo que piden ("Después")
 *                                              y las tareas
 *
 * Recorrido de la vuelta del dueño (carril K):
 *   1. La Gerenta busca y enseña UNA lista (su página, Instagram, Google Maps, Facebook) con "Continuar".
 *   2. En cuanto pasa la lista, llama al equipo TEMPRANO: cada hormiguita se presenta en su hilo (mensaje con
 *      `presentacion: true`, a lo más una pregunta con "Después") y empieza a revisar, con la etapa aún en `platica`.
 *   3. Si marcó su página: "Leí tu página completa…" con WhatsApp, teléfono, correo y las redes que enlaza, ya
 *      marcados (`marcada`, `origen`, tarjetas de dato "dato-…") y otro "Continuar".
 *   4. Una sola pregunta general ("¿Dónde atiendes?") y el cierre: "Te presento a mi equipo" → `llamado` →
 *      `trabajando`. Hasta aquí se construye.
 *   5. Las soluciones de Redes y de Google traen tareas (acuerdo D); toda habitación se puede dar por terminada
 *      (`finalizar`) y se puede programar la próxima revisión.
 *
 * Dueño: coordinador (esta vuelta, carril K). Si necesitan otro caso en el guion, pídanlo en docs/pedidos.md.
 * A3 agregó (como el servidor real): una cámara en gris que pide una captura (`D.GRIS_DEMO`), "Después" que
 * solo salta esa petición, una nueva revisión cuando llega la captura, archivos en cada solución y el paquete
 * completo en una carpeta por hormiguita.
 */
import { CATALOGO, CATALOGO_AL_TERMINAR, PREGUNTA_PERSONALIZADO, elementoDe, esAlTerminar, noEsEncargo } from '../../../shared/catalogo';
import type {
  AccionCamara,
  AccionEntregable,
  Activo,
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
  TarjetaVerificacion,
  TipoEntregable,
  TipoEvento,
} from '../../../shared/contrato';
import { BOTON_CONTINUAR, ELENCO } from '../../../shared/contrato';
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
  autoContestar(mensaje);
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

/** Como el núcleo: ¿su último mensaje espera respuesta del dueño? */
function preguntaPendiente(hilo: ClaveHormiga): boolean {
  if (!estado) return false;
  for (let i = estado.mensajes.length - 1; i >= 0; i--) {
    const m = estado.mensajes[i];
    if (m.hilo !== hilo) continue;
    if (m.autor !== 'hormiga') return false;
    return m.botones.length > 0 || m.pide != null || m.tarjetas.some((t) => t.estado === 'pendiente');
  }
  return false;
}

/** Como el núcleo: cuando un túnel ya terminó lo básico, se abre su "Trabajo personalizado" y su hormiguita pregunta. */
function abrirPersonalizadas(): void {
  if (!estado || estado.negocio.etapa === 'platica' || estado.negocio.etapa === 'llamado') return;
  for (const e of CATALOGO_AL_TERMINAR) {
    if (!hormiga(e.hormiga).activada) continue;
    const suyas = estado.camaras.filter((c) => c.hormiga === e.hormiga);
    if (suyas.length === 0 || suyas.some((c) => c.clave === e.clave)) continue;
    if (!suyas.every((c) => camaraTerminada(c, estado!.tareas ?? []))) continue;
    const nueva: Camara = {
      id: `cam-${e.clave}`,
      hormiga: e.hormiga,
      clave: e.clave,
      titulo: e.titulo,
      estado: 'semaforo',
      semaforo: null,
      porque: 'Pídeme lo que quieras y me pongo a trabajar.',
      etiqueta: null,
      progreso: null,
      orden: Math.max(...suyas.map((c) => c.orden)) + 1,
      ordenAtaque: null,
      prioridad: e.prioridad,
      entregableId: null,
      necesita: null,
    };
    // Como el núcleo: primero recuerda (una vez) lo que dejó para después; al último, la pregunta.
    const paraDespues = (estado.tareas ?? []).filter((t) => t.hormiga === e.hormiga && t.estado === 'despues');
    if (paraDespues.length > 0) {
      const mas = paraDespues.length === 2 ? ' y 1 más' : paraDespues.length > 2 ? ` y ${paraDespues.length - 1} más` : '';
      decir(e.hormiga, 'hormiga', `Te recuerdo, sin prisa: dejaste para después «${paraDespues[0].titulo}»${mas}. Cuando quieras, en su habitación tocas "Ya lo hice" o "No lo quiero".`, { camaraId: paraDespues[0].camaraId });
    }
    emitir('tunel.creado', { hormiga: e.hormiga, camaras: [nueva] });
    decir(e.hormiga, 'hormiga', PREGUNTA_PERSONALIZADO[e.hormiga], { camaraId: nueva.id });
  }
}

/** Lo que el dueño le pide en su "Trabajo personalizado" se pone en obra (como la ruta de mensajes del servidor). */
function pedirEncargo(hilo: ClaveHormiga, texto: string, camaraId: string | null, anterior: MensajeVisible | undefined): boolean {
  if (!estado || hilo === 'gerenta' || noEsEncargo(texto)) return false;
  const id = camaraId ?? (anterior?.autor === 'hormiga' ? anterior.camaraId : null);
  const c = id ? camara(id) : undefined;
  if (!c || c.hormiga !== hilo || !esAlTerminar(c.clave) || c.estado === 'construyendo') return false;
  const e = c.entregableId ? estado.entregables.find((x) => x.id === c.entregableId) : undefined;
  if (e) emitir('entregable.guardado', { ...e, estado: 'construyendo', actualizadoEn: ahora() });
  construir(c.clave, (e?.version ?? 0) + 1, texto.trim());
  return true;
}

function recalcular(): void {
  if (!estado) return;
  abrirPersonalizadas();
  for (const h of estado.hormigas) {
    if (h.clave === 'gerenta' || !h.activada) continue;
    const suyas = estado.camaras.filter((c) => c.hormiga === h.clave);
    if (suyas.length === 0) continue;
    const { estado: nuevo, progreso } = calcularEstadoHormiga(suyas, preguntaPendiente(h.clave), estado.tareas ?? []);
    if (h.estado !== nuevo || h.progreso !== progreso) emitir('hormiga.estado', { ...h, estado: nuevo, progreso, etiqueta: nuevo === 'trabajando' ? h.etiqueta : null });
  }
  const puntaje = calcularPuntaje(estado.camaras, estado.puntaje.antes != null ? estado.puntaje : null, { congelar: estado.negocio.etapa !== 'platica' });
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

/* ───────────── Escena 1 · la apertura corta de la Gerenta (vuelta del dueño) ─────────────
 *
 *   buscando → lista ("Marca lo que es tuyo" + Continuar) → [si confirmó su página] lo visto en su página, ya
 *   marcado (+ Continuar) → a lo más 2 preguntas (aquí, 1) → cierre: "Te presento a mi equipo".
 *   En cuanto pasa la lista se llama al equipo TEMPRANO: se presentan en su hilo y empiezan a revisar aunque el
 *   dueño todavía no las vea (la etapa sigue en `platica` y nada se construye hasta el cierre).
 *   Contestar tarjeta por tarjeta (como antes) también avanza cuando ya no queda ninguna sin contestar.
 */

type FaseApertura = 'buscando' | 'lista' | 'pagina' | 'preguntas' | 'cerrada';
let fase: FaseApertura = 'buscando';
let preguntaGerenta = 0;
let llamadasTempranas = false;
/** Ya se leyó su página (la confirmó en la lista). */
let conPagina = false;

/** Última lista de la Gerenta (mensaje con tarjetas). */
function ultimaLista(): MensajeVisible | undefined {
  return estado?.mensajes.filter((m) => m.hilo === 'gerenta' && m.tarjetas.length > 0).slice(-1)[0];
}

function tarjetaDeActivo(a: Activo, extra: Partial<TarjetaVerificacion> = {}): TarjetaVerificacion {
  return { activoId: a.id, tipo: a.tipo, titulo: a.titulo ?? '', url: a.url, descripcion: a.descripcion, imagenUrl: a.imagenUrl, estado: a.confirmado, ...extra };
}

function buscar(): void {
  if (!estado) return;
  emitir('hilo.actividad', { hilo: 'gerenta', texto: 'Buscando tu negocio en internet…' });
  luego(2600, () => {
    const encontrados = [D.SITIO_DEMO, ...D.ACTIVOS_DEMO];
    for (const a of encontrados) emitir('activo.guardado', a);
    fase = 'lista';
    decir('gerenta', 'hormiga', D.TEXTO_LISTA_DEMO, { tarjetas: encontrados.map((a) => tarjetaDeActivo(a)) });
    // Como lo haría la interfaz nueva: marca todo y toca "Continuar".
    if (AUTO) luego(900, () => void contestarLista('si'));
  });
}

/** Lo que haría el dueño en modo `?auto`: marcar los renglones (los ya marcados, o todos) y tocar "Continuar". */
async function contestarLista(confirmado: 'si' | 'no'): Promise<void> {
  const lista = ultimaLista();
  if (!lista) return;
  for (const t of lista.tarjetas) if (t.estado === 'pendiente') await clienteSimulado.confirmarActivo('demo', t.activoId, confirmado, { turno: false });
  await clienteSimulado.enviarMensaje('demo', { hilo: 'gerenta', texto: 'Continuar', boton: BOTON_CONTINUAR });
}

/** Avanza la apertura: un "Continuar", o la última tarjeta contestada una por una, o cualquier mensaje del dueño. */
function seguirApertura(): void {
  if (fase === 'lista') trasLista();
  else if (fase === 'pagina') trasPagina();
}

function trasLista(): void {
  if (!estado) return;
  fase = 'preguntas'; // mientras tanto, nada vuelve a disparar la lista
  conPagina = estado.activos.some((a) => a.id === D.SITIO_DEMO.id && a.confirmado === 'si');
  llamarTemprano();
  if (!conPagina) {
    preguntar();
    return;
  }
  // Su página se lee completa: de ahí sale su WhatsApp, su teléfono, su correo y las redes que enlaza.
  emitir('hilo.actividad', { hilo: 'gerenta', texto: 'Leyendo tu página completa…' });
  luego(2200, () => {
    if (!estado) return;
    const datos: TarjetaVerificacion[] = D.PAGINA_VISTA_DEMO.map((d) => ({
      activoId: `dato-${d.dato}`,
      tipo: d.dato === 'whatsapp' ? 'whatsapp' : 'otro',
      titulo: d.titulo,
      url: d.url,
      descripcion: d.descripcion,
      imagenUrl: null,
      estado: 'pendiente',
      marcada: true,
      origen: D.ORIGEN_PAGINA_DEMO,
      dato: d.dato,
    }));
    const enlazadas = estado.activos
      .filter((a) => D.ENLAZADAS_EN_PAGINA_DEMO.includes(a.tipo) && a.confirmado === 'pendiente')
      .map((a) => tarjetaDeActivo(a, { marcada: true, origen: D.ORIGEN_PAGINA_DEMO }));
    fase = 'pagina';
    decir('gerenta', 'hormiga', D.TEXTO_PAGINA_DEMO, { tarjetas: [...datos, ...enlazadas] });
    if (AUTO) luego(900, () => void contestarLista('si'));
  });
}

function trasPagina(): void {
  if (!estado) return;
  fase = 'preguntas';
  const lista = ultimaLista();
  const whatsapp = lista?.tarjetas.find((t) => t.dato === 'whatsapp' && t.estado === 'si');
  if (whatsapp) emitir('negocio.actualizado', { ...estado.negocio, whatsapp: D.NEGOCIO_DEMO.whatsapp });
  preguntar();
}

/** A lo más 2 preguntas generales de la Gerenta (aquí, 1), solo de lo que no encontró. */
function preguntar(): void {
  if (!estado) return;
  const p = D.PREGUNTAS_GERENTA_DEMO[preguntaGerenta];
  if (!p) {
    cerrarApertura();
    return;
  }
  emitir('hilo.actividad', { hilo: 'gerenta', texto: 'Anotando…' });
  luego(1000, () => decir('gerenta', 'hormiga', p.texto, { botones: p.botones.map((t) => ({ valor: t, texto: t })) }));
}

function contestarPregunta(texto: string): void {
  if (!estado) return;
  const p = D.PREGUNTAS_GERENTA_DEMO[preguntaGerenta];
  if (p?.clave === 'atencion') emitir('negocio.actualizado', { ...estado.negocio, tipo: /l[ií]nea/i.test(texto) ? 'en_linea' : 'fisico' });
  preguntaGerenta++;
  preguntar();
}

/** Lo que ya se sabe para que cada hormiguita no pregunte lo que está en su página. */
function conocidas(): Activo['tipo'][] {
  const confirmadas = (estado?.activos ?? []).filter((a) => a.confirmado === 'si').map((a) => a.tipo);
  return [...new Set([...confirmadas, ...(conPagina ? D.ENLAZADAS_EN_PAGINA_DEMO : [])])];
}

/** Llamado temprano: entran, se presentan en su hilo y empiezan a revisar; la etapa sigue en `platica`. */
function llamarTemprano(): void {
  if (!estado || llamadasTempranas) return;
  llamadasTempranas = true;
  let orden = 0;
  D.LLAMADO_DEMO.filter((d) => d.activar).forEach((d, i) => {
    luego(500 * (i + 1), () => {
      if (!estado || hormiga(d.hormiga).activada) return;
      emitir('hormiga.llamada', { ...hormiga(d.hormiga), activada: true, motivo: d.motivo, estado: 'trabajando', progreso: 0, orden: orden++ });
      presentar(d.hormiga);
      abrirTunel(d.hormiga, 900);
      recalcular();
    });
  });
}

/** Su presentación: el primer mensaje de su hilo (acuerdo B). */
function presentar(h: ClaveRama): void {
  if (!estado || estado.mensajes.some((m) => m.hilo === h && m.autor === 'hormiga')) return;
  const p = D.presentacionDemo(h, conocidas());
  decir(h, 'hormiga', p.texto, { botones: p.botones, presentacion: true });
}

/** Cierre de la apertura: la Gerenta presenta al equipo y arranca lo que ya se puede construir. */
function cerrarApertura(): void {
  if (!estado || fase === 'cerrada') return;
  fase = 'cerrada';
  decir('gerenta', 'hormiga', D.CIERRE_APERTURA_DEMO);
  emitir('negocio.actualizado', { ...estado.negocio, etapa: 'llamado' });
  for (const d of D.LLAMADO_DEMO.filter((x) => !x.activar)) {
    const base = hormiga(d.hormiga);
    if (base.activada == null) emitir('hormiga.descartada', { ...base, activada: false, motivo: d.motivo, estado: null, progreso: null });
  }
  luego(900, () => {
    if (!estado) return;
    emitir('negocio.actualizado', { ...estado.negocio, etapa: 'trabajando' });
    recalcular();
    planificar();
  });
}

function abrirTunel(h: ClaveRama, esperaRevision: number): void {
  emitir('tunel.creado', { hormiga: h, camaras: D.camarasDemo(h) });
  luego(esperaRevision, () => revisar(h, 0));
}

/** Qué hormiguita ve cada tema, para que la Gerenta diga a quién ir (demostración: por palabras). */
const TEMAS_AYUDA: { rama: ClaveRama; patron: RegExp; clave: string }[] = [
  { rama: 'marca', patron: /logo|color|marca|eslogan|letra|tipograf/i, clave: 'marca.logo' },
  { rama: 'redes', patron: /instagram|facebook|tiktok|redes|publica|historia|video|seguidor/i, clave: 'redes.contenido' },
  { rama: 'visibilidad', patron: /google|maps|mapa|rese[ñn]a|ficha|encuentr/i, clave: 'visibilidad.ficha' },
  { rama: 'infraestructura', patron: /p[aá]gina|web|whats|cotiza|liga|dominio/i, clave: 'infra.pagina' },
  { rama: 'publicidad', patron: /anuncio|publicidad|promoci/i, clave: 'publicidad.anuncios' },
];

function ayudaDeLaGerenta(texto: string): { texto: string; camaraId: string | null } {
  if (/venta|cobr|factur|precio|impuesto|contrat|legal|abogad|emplead|sueldo/i.test(texto)) {
    return { texto: 'Eso lo ve mejor una persona de Punto Empresarios: ya te lo dejé anotado en tu resumen para tu asesor.', camaraId: null };
  }
  const tema = TEMAS_AYUDA.find((t) => t.patron.test(texto));
  if (!tema) return { texto: 'Aquí estoy para ayudarte. Toca cualquier habitación del hormiguero para ver qué hizo cada hormiguita, o dime qué buscas y te digo con quién ir.', camaraId: null };
  const h = estado ? hormiga(tema.rama) : null;
  const c = estado?.camaras.find((x) => x.clave === tema.clave) ?? estado?.camaras.find((x) => x.hormiga === tema.rama);
  const nombre = ELENCO[tema.rama].nombre;
  if (!h?.activada) return { texto: `Eso lo ve ${nombre}, pero hoy no la llamamos. Si quieres, actívala desde su lugar en el dock y se pone a trabajar.`, camaraId: null };
  return { texto: `Eso lo ve ${nombre}. Tócale a su habitación "${c?.titulo ?? 'en su túnel'}" y ahí le pides lo que quieras.`, camaraId: c?.id ?? null };
}

/** En `?auto`, la hormiguita que pregunta algo recibe respuesta: el primer botón, o "Después" si pide un archivo. */
function autoContestar(m: MensajeVisible): void {
  if (!AUTO || m.autor !== 'hormiga' || (m.botones.length === 0 && !m.pide) || m.tarjetas.length > 0) return;
  luego(900, () => {
    if (!estado) return;
    const delHilo = estado.mensajes.filter((x) => x.hilo === m.hilo);
    if (delHilo[delHilo.length - 1]?.id !== m.id) return; // ya contestó o la hormiguita dijo otra cosa
    if (m.pide && m.hilo !== 'gerenta') {
      const c = estado.camaras.find((x) => x.hormiga === m.hilo && x.necesita) ?? (m.camaraId ? camara(m.camaraId) : undefined);
      if (c) {
        void clienteSimulado.accionCamara('demo', c.id, { accion: 'omitir' });
        return;
      }
    }
    const b = m.botones[0];
    if (b) void clienteSimulado.enviarMensaje('demo', { hilo: m.hilo, texto: b.texto, boton: b.valor });
  });
}

/* ───────────── Escena 4 · revisión y construcción en paralelo ───────────── */

function revisar(h: ClaveRama, indice: number): void {
  if (!estado) return;
  const suyas = estado.camaras.filter((c) => c.hormiga === h);
  const actual = suyas[indice];
  if (!actual) {
    ramasRevisadas.add(h);
    pedirLoQueFalta(h);
    alTerminarRevision();
    return;
  }
  // Con su página confirmada, lo que se mide de su página cambia (la demostración la "lee").
  const r = (conPagina && D.REVISION_CON_PAGINA_DEMO[actual.clave]) || D.REVISION_DEMO[actual.clave];
  const gris = D.GRIS_DEMO[actual.clave];
  const revisando = gris?.revisando ?? D.REVISION_DEMO[actual.clave].revisando;
  ponerCamara(actual.id, { estado: 'revisando', etiqueta: revisando, progreso: 0.4 });
  emitir('hormiga.estado', { ...hormiga(h), etiqueta: revisando });
  luego(1700 + Math.random() * 900, () => {
    if (gris) {
      // No se pudo leer: gris, sin hallazgo (sin fuente no hay hallazgo) y con una petición para el dueño.
      ponerCamara(actual.id, { estado: 'semaforo', semaforo: 'gris', porque: gris.porque, etiqueta: null, progreso: null, necesita: gris.necesita });
    } else {
      const hallazgo = D.hallazgoDemo(actual.clave);
      emitir('hallazgo.guardado', r === D.REVISION_DEMO[actual.clave] ? hallazgo : { ...hallazgo, resumen: r.porque, semaforo: r.semaforo, evidencias: [{ ...hallazgo.evidencias[0], tipo: r.evidencia.tipo, fuente: r.evidencia.fuente, url: r.evidencia.url ?? null, cita: r.evidencia.cita }] });
      ponerCamara(actual.id, { estado: 'semaforo', semaforo: r.semaforo, porque: r.porque, etiqueta: null, progreso: null });
    }
    recalcular();
    revisar(h, indice + 1);
  });
}

/** Como el servidor: al terminar de revisar, la hormiguita pide en su plática lo que no pudo leer. */
function pedirLoQueFalta(h: ClaveRama): void {
  if (!estado) return;
  for (const c of estado.camaras) {
    const gris = D.GRIS_DEMO[c.clave];
    if (c.hormiga !== h || !gris || !c.necesita) continue;
    decir(h, 'hormiga', gris.mensaje, { pide: c.necesita, camaraId: c.id });
  }
  recalcular();
}

/** El dueño mandó la captura que se le pidió: se vuelve a revisar esa cámara con ella. */
function revisarConCaptura(c: Camara, captura: ArchivoRef): void {
  const gris = D.GRIS_DEMO[c.clave];
  if (!gris) return;
  emitir('hilo.actividad', { hilo: c.hormiga, texto: 'Mirando tu captura…' });
  emitir('hormiga.estado', { ...hormiga(c.hormiga), etiqueta: 'Mirando tu captura…' });
  luego(2200, () => {
    const { semaforo, porque, cita } = gris.trasCaptura;
    emitir('hallazgo.guardado', {
      id: `hal-${c.clave}-captura`,
      camaraId: c.id,
      resumen: porque,
      detalle: null,
      semaforo,
      evidencias: [{ id: `evi-${c.clave}-captura`, tipo: 'captura', fuente: 'tu perfil de Instagram', url: null, cita, archivoUrl: captura.url, tomadoEn: ahora() }],
      creadoEn: ahora(),
    });
    const actual = camara(c.id);
    if (actual) ponerCamara(c.id, { semaforo, porque, necesita: null });
    emitir('hilo.actividad', { hilo: c.hormiga, texto: null });
    decir(c.hormiga, 'hormiga', `¡Gracias por tu captura! Con ella ya revisé "${c.titulo}".`, { camaraId: c.id });
    recalcular();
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
  planificar();
}

/** Como el servidor: encola lo que ya se puede construir. Mientras la Gerenta sigue en la apertura, nada. */
function planificar(): void {
  if (!estado || estado.negocio.etapa === 'platica') return;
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
    if (tipo === 'encargo') {
      // Uno por habitación personalizada (cada hormiguita tiene el suyo), con lo que pidió el dueño.
      const principal = camara(`cam-${clave}`) ?? grupo[0];
      Object.assign(entregable, D.encargoDemo(clave, principal?.id ?? `cam-${clave}`, principal?.hormiga ?? 'marca', comentario, version));
    }
    // Como el servidor: cada versión conserva lo que pidió el dueño para ella («Trabajos anteriores» los enlista).
    const previo = estado?.entregables.find((x) => x.id === entregable.id);
    if (previo) entregable.versiones = entregable.versiones.map((v) => (v.numero === version ? v : (previo.versiones.find((p) => p.numero === v.numero) ?? v)));
    // La demostración no rehace de verdad: la versión nueva lo dice (sin esto, la ficha decía "quedó igual a la anterior").
    if (version > 1 && tipo !== 'encargo') {
      const aviso = comentario
        ? `Esto es una demostración: con tu negocio de verdad, esta versión ya viene con lo que pediste («${comentario}»).`
        : 'Esto es una demostración: con tu negocio de verdad, aquí te queda otra propuesta distinta.';
      entregable.vista = [{ tipo: 'aviso', tono: 'info', texto: aviso }, ...entregable.vista];
    }
    if (opcion) {
      entregable.vista = entregable.vista.map((b) => (b.tipo === 'opciones' ? { ...b, elegida: opcion } : b));
      // Con la propuesta elegida, los archivos ya son el logo final (claro, oscuro e ícono).
      entregable.archivos = D.archivosDemo(tipo, entregable.vista);
      entregable.miniaturaUrl = D.miniaturaDemo(tipo, entregable.vista);
    }
    emitir('entregable.listo', entregable);
    grupo.forEach((c) => ponerCamara(c.id, { estado: 'esperando_visto_bueno', etiqueta: null, progreso: null, entregableId: entregable.id }));
    ponerTareas(clave, tipo);
    construyendo--;
    recalcular();
    despachar();
  });
}

/** Las recomendaciones de la solución, como tareas dentro de su habitación (acuerdo D). Al rehacer, se conservan. */
function ponerTareas(clave: string, tipo: TipoEntregable): void {
  const principal = estado?.camaras.find((c) => c.clave === clave);
  const nuevas = D.TAREAS_DEMO[tipo];
  if (!estado || !principal || !nuevas) return;
  nuevas.forEach((t, i) => {
    const id = `tar-${tipo}-${i + 1}`;
    if (estado!.tareas.some((x) => x.id === id)) return;
    emitir('tarea.guardada', { id, camaraId: principal.id, hormiga: principal.hormiga, titulo: t.titulo, detalle: t.detalle, red: t.red, pide: t.pide, estado: 'pendiente', respuesta: null, actualizadaEn: ahora() });
  });
  // En `?auto`: "Ya lo hice" con su usuario en lo que pide un enlace; lo demás, para después.
  if (AUTO) {
    luego(900, () => {
      for (const t of (estado?.tareas ?? []).filter((x) => x.camaraId === principal.id && x.estado === 'pendiente')) {
        void clienteSimulado.cambiarTarea('demo', t.id, t.pide === 'enlace' ? { estado: 'hecha', respuesta: '@dulcelupita.pasteles' } : { estado: 'despues' });
      }
    });
  }
}

/* ───────────── Cliente ───────────── */

function iniciar(frase: string): EstadoNegocio {
  bitacora.length = 0;
  siguiente = 1;
  nMensaje = 0;
  construyendo = 0;
  colaConstruccion.length = 0;
  ramasRevisadas.clear();
  fase = 'buscando';
  preguntaGerenta = 0;
  llamadasTempranas = false;
  conPagina = false;
  // Lo que se sabe se va llenando en la plática (como en el servidor): empieza con nombre y giro de la frase.
  estado = estadoVacio({ ...D.NEGOCIO_DEMO, frase, tipo: null, whatsapp: null, creadoEn: ahora() });
  decir('gerenta', 'dueno', frase);
  decir('gerenta', 'hormiga', '¡Perfecto, buenísimo! Dame un momento, voy a buscarte en internet.');
  luego(500, buscar);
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
    // Lo que había preguntado la hormiguita justo antes (para saber si contesta su presentación).
    const anterior = estado?.mensajes.filter((x) => x.hilo === m.hilo).slice(-1)[0];
    const mensaje = decir(m.hilo, 'dueno', m.texto, { camaraId: m.camaraId ?? null, adjuntos, ...(m.boton ? { boton: m.boton } : {}) });
    if (m.hilo === 'gerenta') {
      if (fase === 'lista' || fase === 'pagina') {
        // "Continuar" (o cualquier cosa que escriba): se sigue sin esperar a nadie; lo que no marcó no se usa.
        seguirApertura();
      } else if (fase === 'preguntas' && estado?.negocio.etapa === 'platica') {
        contestarPregunta(m.texto);
      } else {
        // La Gerenta es ayuda en cualquier momento (también después del resumen): contesta corto y dice a quién ir.
        emitir('hilo.actividad', { hilo: 'gerenta', texto: 'Pensando…' });
        luego(1400, () => {
          emitir('hilo.actividad', { hilo: 'gerenta', texto: null });
          const ayuda = ayudaDeLaGerenta(m.texto);
          decir('gerenta', 'hormiga', ayuda.texto, { camaraId: ayuda.camaraId });
        });
      }
    } else if (!m.boton && pedirEncargo(m.hilo, m.texto, m.camaraId ?? null, anterior)) {
      // Su "Trabajo personalizado": ya está en obra; la hormiguita solo contesta.
      emitir('hilo.actividad', { hilo: m.hilo, texto: 'Anotando tu encargo…' });
      luego(900, () => {
        emitir('hilo.actividad', { hilo: m.hilo, texto: null });
        decir(m.hilo, 'hormiga', '¡Va! Me pongo a trabajar en eso. Te aviso en cuanto lo tenga listo.', { camaraId: m.camaraId ?? anterior?.camaraId ?? null });
      });
    } else if (anterior?.presentacion && anterior.autor === 'hormiga' && anterior.botones.length > 0) {
      // Contestó la pregunta de su presentación (o la dejó para después).
      const despues = /despu[eé]s/i.test(`${m.boton ?? ''} ${m.texto}`);
      emitir('hilo.actividad', { hilo: m.hilo, texto: 'Anotando…' });
      luego(1100, () => {
        emitir('hilo.actividad', { hilo: m.hilo, texto: null });
        decir(m.hilo, 'hormiga', despues ? '¡Va! Lo dejamos para después. Cuando quieras, aquí estoy.' : '¡Gracias! Con eso me pongo a trabajar.');
      });
    } else {
      // ¿Es la captura que la hormiguita pidió? (en esa cámara o en su plática)
      const pedida = estado!.camaras.find((c) => c.hormiga === m.hilo && c.necesita && D.GRIS_DEMO[c.clave] && (m.camaraId == null || m.camaraId === c.id));
      const imagen = adjuntos.find((a) => a.mime.startsWith('image/')) ?? adjuntos[0];
      if (pedida && imagen) revisarConCaptura(pedida, imagen);
      else {
        emitir('hilo.actividad', { hilo: m.hilo, texto: 'Leyendo tu mensaje…' });
        luego(1600, () => {
          emitir('hilo.actividad', { hilo: m.hilo, texto: null });
          decir(m.hilo, 'hormiga', `¡Va! Lo tomo en cuenta. Si quieres que lo rehaga con eso, toca "Hazlo de nuevo" y te lo dejo listo.`, { camaraId: m.camaraId ?? null });
        });
      }
    }
    return { mensaje: copia(mensaje) };
  },

  async confirmarActivo(_id, activoId, confirmado, o) {
    const activo = estado?.activos.find((a) => a.id === activoId);
    if (!activo) {
      // Tarjeta de dato ("dato-…"): la respuesta se queda en la tarjeta, como en el servidor.
      const mensaje = estado?.mensajes.slice().reverse().find((m) => m.tarjetas.some((t) => t.activoId === activoId));
      if (!mensaje) throw new Error('No encontramos eso que querías confirmar.');
      emitir('mensaje.guardado', { ...mensaje, tarjetas: mensaje.tarjetas.map((t) => (t.activoId === activoId ? { ...t, estado: confirmado } : t)) });
      if (o?.turno !== false && !ultimaLista()?.tarjetas.some((t) => t.estado === 'pendiente')) seguirApertura();
      return;
    }
    emitir('activo.guardado', { ...activo, confirmado });
    if (o?.turno === false) return; // la lista con "Continuar": a la Gerenta la despierta el "Continuar"
    // Tarjeta por tarjeta (como antes): cuando ya no queda ninguna sin contestar en la lista, se sigue.
    if (!ultimaLista()?.tarjetas.some((t) => t.estado === 'pendiente')) seguirApertura();
  },

  async continuarLista(_id, respuestas) {
    for (const r of respuestas) await clienteSimulado.confirmarActivo(_id, r.activoId, r.confirmado, { turno: false });
    const { mensaje } = await clienteSimulado.enviarMensaje(_id, { hilo: 'gerenta', texto: 'Continuar', boton: BOTON_CONTINUAR });
    return { mensaje };
  },

  async cambiarTarea(_id, tareaId, c) {
    const tarea = (estado?.tareas ?? []).find((t) => t.id === tareaId);
    if (!tarea) throw new Error('No encontramos esa tarea. Puede que ya no exista.');
    const respuesta = c.estado === 'hecha' ? (c.respuesta?.trim() || tarea.respuesta) : tarea.respuesta;
    emitir('tarea.guardada', { ...tarea, estado: c.estado, respuesta, actualizadaEn: ahora() });
    // Como el servidor: el dato que pedía la tarea queda dicho en la plática de su hormiguita, y ella contesta.
    if (c.estado === 'hecha' && respuesta && tarea.pide === 'texto') {
      decir(tarea.hormiga, 'dueno', `${tarea.titulo}: ${respuesta}`, { camaraId: tarea.camaraId });
      luego(900, () => decir(tarea.hormiga, 'hormiga', '¡Gracias! Ya lo tengo. Si quieres que lo ponga en tu solución, toca "Hazlo de nuevo" y lo dejo listo.', { camaraId: tarea.camaraId }));
    }
    recalcular();
  },

  async programarRevision(_id, fecha) {
    if (!estado) return;
    emitir('negocio.actualizado', { ...estado.negocio, proximaRevision: fecha });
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
    presentar(clave);
    if (estado!.negocio.etapa === 'resumen') emitir('negocio.actualizado', { ...estado!.negocio, etapa: 'trabajando' });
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
    if (a.accion === 'finalizar') {
      // Como el servidor: con una solución lista para ver equivale a "Me gusta"; sin ella, `listo` + `finalizada`.
      if (c.estado === 'listo') return;
      if (c.estado === 'construyendo') throw new Error('Todavía la estoy armando. En cuanto esté lista, la puedes dar por terminada.');
      const e = c.entregableId ? estado!.entregables.find((x) => x.id === c.entregableId) : undefined;
      if (e && e.version > 0 && (c.estado === 'esperando_visto_bueno' || c.estado === 'omitido')) return clienteSimulado.accionEntregable(_id, e.id, { accion: 'me_gusta' });
      ponerCamara(c.id, { estado: 'listo', finalizada: true, etiqueta: null, progreso: null, necesita: null });
      recalcular();
      return;
    }
    if (a.accion === 'omitir') {
      // Como el servidor: "Después" sobre algo que la hormiguita pidió solo salta la petición (la cámara sigue
      // su camino con lo que ya se sabe). Sin petición de por medio, sí deja la cámara para después.
      const delHilo = estado!.mensajes.filter((x) => x.hilo === c.hormiga);
      const ultimo = delHilo[delHilo.length - 1];
      const peticionViva = !!ultimo && ultimo.autor === 'hormiga' && ultimo.pide != null && (ultimo.camaraId === c.id || ultimo.camaraId == null);
      if (c.necesita || peticionViva) {
        for (const x of estado!.camaras) if (x.hormiga === c.hormiga && x.necesita) ponerCamara(x.id, { necesita: null });
        if (ultimo && ultimo.autor === 'hormiga' && (ultimo.pide != null || ultimo.botones.length > 0)) decir(c.hormiga, 'dueno', 'Lo dejo para después.', { camaraId: c.id });
      } else ponerCamara(c.id, { estado: 'omitido', etiqueta: null, progreso: null });
    } else if (c.estado === 'omitido' || (c.estado === 'listo' && c.finalizada)) {
      const e = c.entregableId ? estado!.entregables.find((x) => x.id === c.entregableId) : undefined;
      if (e && e.version > 0) ponerCamara(c.id, { estado: e.estado === 'aprobado' || e.estado === 'publicado' ? 'listo' : 'esperando_visto_bueno', finalizada: false });
      else ponerCamara(c.id, { estado: 'semaforo', finalizada: false });
    }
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
    // Como el servidor: todo lo que ya tiene versión, en una carpeta por hormiguita y otra por solución.
    const archivos = (estado?.entregables ?? [])
      .filter((e) => e.version > 0)
      .flatMap((e) => e.archivos.map((a) => ({ ruta: `${ELENCO[e.hormiga].nombre}/${e.titulo}/${a.nombre}`, url: a.url, peso: a.peso })));
    if (archivos.length === 0) return { nombre: `${D.NEGOCIO_DEMO.slug}-deskant`, archivos: [] };
    const leeme = `Paquete de demostración · ${D.NEGOCIO_DEMO.nombre}\n\nEl negocio y sus datos son de ejemplo. En el recorrido real aquí viene lo que tus hormiguitas te dejaron hecho, en una carpeta por hormiguita.\n`;
    return {
      nombre: `${D.NEGOCIO_DEMO.slug}-deskant`,
      archivos: [{ ruta: 'LEEME.txt', url: `data:text/plain;charset=utf-8,${encodeURIComponent(leeme)}`, peso: new TextEncoder().encode(leeme).length }, ...archivos],
    };
  },
};

/** ¿Ya terminó todo lo de esta cámara? (útil para depurar el guion) */
export function depurarSimulador() {
  return { estado, bitacora, pendientes: estado?.camaras.filter((c) => !camaraTerminada(c)).map((c) => c.clave) };
}
