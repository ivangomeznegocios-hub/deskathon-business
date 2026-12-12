/**
 * HORMIGUITA DE VISIBILIDAD · ficha de Google Maps, reseñas, forma de pedir reseñas, datos iguales en todos
 * lados, si aparece en Google (búsqueda real de hoy) y si un asistente de IA lo menciona. Carril C.
 */
import type { Revisora } from '../tipos';
import type { EvidenciaNueva } from '../tipos';
import { buscarEnGoogle, buscarFichas, hayApify, type LecturaFichaAmplia, type LecturaPerfilAmplia, type ResultadoBusqueda } from '../herramientas/apify';
import { armarCompetencia, comparar, COMO_SE_CALIFICA, competenciaReciente, consultaCompetencia, esPaginaPropia, promedio, renglonCompetidor, tuEnCompetencia, type CompetenciaLeida } from '../herramientas/competencia';
import type { LecturaPaginaAmplia } from '../herramientas/pagina';
import { conTope, fechaCorta } from '../herramientas/red';
import { analizarSeo, ciudadParaSeo, esLigaDeEnlaces, giroParaSeo, type DiagnosticoSeo } from '../herramientas/seo';
import { diasDesde, fechaLarga, formatoTelefono, nombreContenido, palabras, parecido, sinAcentos, telefonoMx, telefonosEnTexto } from '../herramientas/texto';
import { estadoDeTexto, lugarDeFicha, normalizarLugar, type LugarFicha } from '../herramientas/lugares';
import { capturasParaModelo, fichaDeCaptura, leerCapturas, type CapturaLeida } from './capturas';
import { correrRevisora, ev, nombreReal, seguro, type AlertaNueva, type DefinicionRevisora, type Dictamen, type Revision } from './comun';
import { botonesTelefonos, type BusquedaGuardada, citaBusqueda, citaPruebaAsistente, FUENTE_BUSQUEDA, FUENTE_PRUEBA_ASISTENTE, respuestaTelefonos, type RespuestaTelefonos } from './respuestas';
import { activosDe, asegurarFicha, asegurarRed, asegurarSitio, completarPerfil, DIJO_QUE_ES_SUYA, fichaParaModelo, lecturaRedVigente, perfilParaModelo, PREGUNTA_FICHA, sitioParaModelo, type FichaLeida } from './lecturas';

/* ═══════════════════════════ Datos de la corrida ═══════════════════════════ */

interface PruebaAsistente {
  pregunta: string;
  respuesta: string;
  menciona: boolean;
  hechaEn: string;
}

interface DatosVisibilidad {
  sitio: LecturaPaginaAmplia | null;
  ficha: FichaLeida | null;
  /** Archivo de la captura de la que salió la ficha, si salió de una. */
  fichaCaptura: string | null;
  instagram: LecturaPerfilAmplia | null;
  facebook: LecturaPerfilAmplia | null;
  capturas: CapturaLeida[];
  busquedas: ResultadoBusqueda[] | null;
  /** La búsqueda por su nombre (null si todavía no tiene nombre). */
  consultaNombre?: string | null;
  asistente: PruebaAsistente | null;
  /** Negocios de su giro en su ciudad, buscados en Google Maps (habitación `visibilidad.competencia`). */
  competencia?: { consulta: string; fichas: LecturaFichaAmplia[]; motivo: string | null; buscadoEn: string } | null;
  /** Lo que se buscaría para su competencia (null si vende en línea o no se sabe qué vende o dónde). */
  consultaCompetencia?: string | null;
  /** La comparación de hace poco con la misma búsqueda (se reusa; solo se vuelve a calcular "Tú"). */
  competenciaPrevia?: CompetenciaLeida | null;
}

const datos = new WeakMap<Revision, DatosVisibilidad>();

const FRASES: Record<string, string> = {
  'visibilidad.ficha': 'Buscando tu ficha en Google…',
  'visibilidad.resenas': 'Leyendo tus reseñas…',
  'visibilidad.pedir_resenas': 'Buscando cómo pides reseñas…',
  'visibilidad.datos': 'Comparando tus datos…',
  'visibilidad.google': 'Buscándote en Google…',
  'visibilidad.asistentes': 'Preguntándole a un asistente…',
  'visibilidad.seo': 'Viendo cómo te lee Google…',
  'visibilidad.competencia': 'Buscando a tu competencia…',
};

const DE_GOOGLE = ['visibilidad.ficha', 'visibilidad.resenas', 'visibilidad.pedir_resenas', 'visibilidad.datos'];

/** Lo que vende, en pocas palabras, para buscarlo como lo buscaría un cliente. */
export function queBuscaria(r: Revision): string | null {
  const n = r.ctx.negocio;
  const base = (n.giro ?? n.perfil.queVende ?? '').trim();
  if (!base) return null;
  return base.split(/[,.;(]/)[0].trim().toLowerCase().slice(0, 60) || null;
}

async function leer(r: Revision): Promise<void> {
  const d: DatosVisibilidad = { sitio: null, ficha: null, fichaCaptura: null, instagram: null, facebook: null, capturas: [], busquedas: null, asistente: null };
  datos.set(r, d);
  const n = r.ctx.negocio;
  const necesitaFicha = DE_GOOGLE.some((c) => r.tiene(c));
  const [capturas, sitio] = await Promise.all([
    seguro(r, 'Capturas', () => leerCapturas(r), [] as CapturaLeida[]),
    seguro(r, 'Página', () => asegurarSitio(r, { velocidad: false }), { activo: null, lectura: null }),
  ]);
  d.capturas = capturas;
  d.sitio = sitio.lectura;
  const s = d.sitio?.abre ? d.sitio : null;

  const nombre = nombreReal(r);
  const ciudad = n.ciudad?.trim();
  const giro = queBuscaria(r);
  d.consultaNombre = nombre ? [nombre, ciudad].filter(Boolean).join(' ') : null;
  const consultas = [d.consultaNombre, giro && ciudad ? `${giro} en ${ciudad}` : null].filter((x): x is string => !!x);

  // La página ya se leyó: si no hay perfil confirmado, se usa el que ella enlaza.
  const leerIg = r.tiene('visibilidad.datos') ? seguro(r, 'Instagram', () => asegurarRed(r, 'instagram', { sitio: Promise.resolve() }), null) : Promise.resolve(null);
  const leerFb = r.tiene('visibilidad.datos') ? seguro(r, 'Facebook', () => asegurarRed(r, 'facebook', { sitio: Promise.resolve() }), null) : Promise.resolve(null);
  const [ficha, ig, fb, busquedas, asistente] = await Promise.all([
    necesitaFicha
      ? seguro(
          r,
          'Google Maps',
          // Sus perfiles pueden traer el teléfono que confirma una ficha encontrada buscando.
          () => asegurarFicha(r, { buscar: true, telefonos: s?.telefonos ?? [], sitios: s ? [s.urlFinal ?? s.url] : [], desdeSitio: s?.mapas ?? [], antesDeConfirmar: Promise.all([leerIg, leerFb]) }),
          null,
        )
      : Promise.resolve(null),
    leerIg,
    leerFb,
    r.tiene('visibilidad.google') && hayApify() && consultas.length
      ? seguro(r, 'Búsqueda en Google', () => conTope(buscarEnGoogle(consultas, { tiempoMs: 60_000 }), 65_000, null), null)
      : Promise.resolve(null),
    r.tiene('visibilidad.asistentes') ? seguro(r, 'Asistente', () => probarAsistente(r), null) : Promise.resolve(null),
  ]);
  d.ficha = ficha;
  // Tu competencia (solo si atiende en una zona): DESPUÉS de lo suyo y solo si queda tiempo. El lector tiene un tope
  // de 5 lecturas al mismo tiempo para todo DeskANT (visto el 12 dic): primero su ficha y sus búsquedas. Si aquí no
  // alcanza, la busca la solución "Tu competencia".
  d.consultaCompetencia = r.tiene('visibilidad.competencia') ? consultaCompetencia(n) : null;
  const consulta = d.consultaCompetencia;
  // Si hace poco ya se buscó lo mismo (la revisión temprana, o la de hace un rato), se reusa: una lectura menos.
  d.competenciaPrevia = consulta ? competenciaReciente(r.ctx.lecturas as Record<string, unknown>, consulta) : null;
  if (d.competenciaPrevia) {
    r.nota(`Competencia: uso la búsqueda de hace un rato ("${consulta}").`);
  } else if (consulta && r.ctx.quedaMs() > 150_000) {
    await r.avance('Buscando a tu competencia…');
    const res = await seguro(r, 'Competencia', () => conTope(buscarFichas({ nombre: consulta }, { cuantas: 6, resenas: 0, memoriaMb: 1024, tiempoMs: Math.min(60_000, r.ctx.quedaMs() - 110_000) }), 65_000, { fichas: [], motivo: 'Google Maps tardó demasiado.' }), { fichas: [], motivo: 'No se pudo buscar.' });
    d.competencia = { consulta, fichas: res.fichas, motivo: res.motivo, buscadoEn: new Date().toISOString() };
    r.nota(`Competencia en Google Maps "${consulta}": ${res.fichas.length} negocios${res.motivo ? ` (${res.motivo})` : ''}.`);
  } else if (consulta) {
    r.nota('Competencia: esta vez no hubo tiempo o lector para buscarla; la busca la solución.');
  }
  // Si esta vez no se leyeron las redes, sirve lo que ya leyó otra hormiguita (solo si sigue siendo un perfil suyo).
  d.instagram = ig?.lectura ?? lecturaRedVigente(r, 'instagram');
  d.facebook = fb?.lectura ?? lecturaRedVigente(r, 'facebook');
  d.busquedas = busquedas;
  d.asistente = asistente;
  for (const b of busquedas ?? []) r.nota(`Búsqueda en Google "${b.consulta}" (${fechaLarga(b.buscadoEn)}): ${b.resultados.length} resultados; primeros: ${b.resultados.slice(0, 3).map((x) => x.url).join(' · ')}.`);

  // Si no se pudo leer la ficha pero el dueño mandó una captura de ella, se usa la captura.
  if (d.ficha && !d.ficha.ficha) {
    const c = capturas.find((cap) => fichaDeCaptura(cap, d.ficha?.activo?.url ?? 'captura'));
    const f = c ? fichaDeCaptura(c, d.ficha.activo?.url ?? `captura:${c.archivo.id}`) : null;
    if (c && f) {
      d.ficha = { ...d.ficha, ficha: f, como: d.ficha.activo ? 'enlace' : null };
      d.fichaCaptura = c.archivo.id;
      if (!r.ctx.lecturas.google) await r.guardarLectura('google', f);
      r.nota('Google Maps: uso la captura que mandaste de tu ficha.');
    }
  }
  // Solo una ficha confirmada como suya llena su perfil (completarPerfil también lo revisa).
  await completarPerfil(r, { sitio: d.sitio, ficha: d.ficha?.ficha && d.ficha.ficha.comoSeLeyo !== 'captura' && d.ficha.ficha.confirmadaPor?.length ? d.ficha.ficha : null, redes: [d.instagram, d.facebook] });
  // Punto 22: el lugar en que sale hoy en cada búsqueda queda guardado para "Cómo te ve Google hoy".
  if (busquedas?.length) {
    const guardadas: BusquedaGuardada[] = busquedas.map((b) => {
      const pos = b.resultados.find((x) => esSuyo(r, d, x.url));
      return {
        consulta: b.consulta,
        porNombre: b.consulta === d.consultaNombre,
        lugar: pos?.posicion ?? null,
        vistos: b.resultados.length,
        url: b.url ?? null,
        buscadoEn: b.buscadoEn,
        // Cómo salió su resultado (para "Así te ve Google hoy") y quién más salió (para ver quién le gana).
        titulo: pos?.titulo ?? null,
        descripcion: pos?.descripcion ?? null,
        otros: b.resultados.filter((x) => !esSuyo(r, d, x.url)).slice(0, 5).map((x) => ({ posicion: x.posicion, titulo: x.titulo, url: x.url })),
      };
    });
    await r.guardarLectura('busquedas', guardadas);
  }
}

/* ═══════════════════════════ Prueba con un asistente de IA ═══════════════════════════ */

/** Le pregunta a un asistente (con búsqueda web, como lo haría un cliente) y revisa si menciona al negocio. */
async function probarAsistente(r: Revision): Promise<PruebaAsistente | null> {
  const n = r.ctx.negocio;
  const giro = queBuscaria(r);
  // Sin IA real no hay prueba: nunca se inventa una respuesta.
  const nombre = nombreReal(r);
  if (r.ctx.ia.modo !== 'real' || !giro || !nombre) return null;
  const pregunta = n.ciudad ? `¿Qué ${giro} me recomiendas en ${n.ciudad}? Dame 3 a 5 opciones con su nombre.` : `¿Qué ${giro} me recomiendas en México para comprar en línea? Dame 3 a 5 opciones con su nombre.`;
  const limite = Math.min(r.ctx.limite - 90_000, Date.now() + 60_000);
  if (limite - Date.now() < 20_000) return null;
  const res = await r.ctx.ia
    .correrAgente({
      rol: 'rapida',
      sistema: 'Eres un asistente que ayuda a la gente a encontrar negocios. Contesta en español de México, breve, con nombres concretos de negocios que existan.',
      entrada: pregunta,
      // Con 2 búsquedas a veces se le acababan antes de contestar: 3, y un paso más para responder.
      web: { buscar: 3 },
      maxPasos: 4,
      limite,
      etiqueta: 'revisar:asistentes',
    })
    .catch(() => null);
  if (!res?.texto?.trim()) return null;
  const respuesta = res.texto.trim();
  // Si el asistente no pudo contestar (se le acabaron las búsquedas, "lo siento, no pude…"), no hubo prueba: nunca se
  // dice "no te menciona" con una respuesta que no recomendó a nadie (visto con IA real el 12 dic).
  if (/no pude (completar|buscar|encontrar|hacer)|no puedo (buscar|acceder|navegar)|se agot[oó]|l[ií]mite de b[uú]squeda|lo siento|int[eé]ntalo (de nuevo|m[aá]s tarde)|no tengo acceso/i.test(respuesta)) {
    r.nota(`Asistente de IA: no pudo contestar esta vez ("${respuesta.slice(0, 80)}…"); no cuenta como prueba.`);
    return null;
  }
  const usuarios = activosDe(r, ['instagram', 'facebook', 'tiktok', 'sitio']).map((a) => a.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').toLowerCase());
  const menciona = nombreContenido(nombre, respuesta) || respuesta.split(/\n|\.|;/).some((l) => parecido(nombre, l) >= 0.75) || usuarios.some((u) => u.length > 6 && respuesta.toLowerCase().includes(u));
  r.nota(`Asistente de IA (${fechaLarga(new Date())}): "${pregunta}" → ${menciona ? 'sí te menciona' : 'no te menciona'}.`);
  return { pregunta, respuesta, menciona, hechaEn: new Date().toISOString() };
}

/* ═══════════════════════════ Utilidades ═══════════════════════════ */

function lista(xs: string[]): string {
  if (xs.length <= 1) return xs.join('');
  return `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`;
}

function recorte(t: string | null | undefined, n = 150): string {
  const s = (t ?? '').replace(/\s+/g, ' ').trim();
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

/** Evidencia de la ficha: el enlace leído o la captura del dueño. */
function evFicha(d: DatosVisibilidad, f: LecturaFichaAmplia, cita: string): EvidenciaNueva {
  return d.fichaCaptura ? ev.captura('Tu captura de Google Maps', d.fichaCaptura, cita) : ev.enlace('Google Maps', f.url, cita);
}

const PIDE_FICHA = 'Pásame el enlace de tu ficha de Google Maps (o una captura de ella). Si no tienes, dime y te ayudamos a crearla';

/** "Calle 5 #10, Centro, 72000 Puebla, Pue., México" → sin el país al final. */
function sinPais(t: string): string {
  return t.replace(/,?\s*(M[ée]xico|Mexico)\.?\s*$/i, '').trim();
}

interface Dudosa {
  f: LecturaFichaAmplia;
  lugar: LugarFicha;
}

/** Fichas parecidas que salieron al buscar y no se pudieron confirmar, con dónde quedan respecto a su ciudad. */
function dudosasConLugar(r: Revision, d: DatosVisibilidad): Dudosa[] {
  return (d.ficha?.dudosas ?? []).map((f) => ({ f, lugar: lugarDeFicha(f, r.ctx.negocio.ciudad) }));
}

/**
 * "dulce lupita" (tienda de alimentación) en la Ciudad de México · "Dulce Lupita" (pastelería) en Av. 5 de Mayo
 * 210, Centro, Puebla. Si es de otro lugar, basta el lugar (para descartarla de un vistazo); si es de su ciudad, la
 * calle y la colonia (para que la reconozca).
 */
function describirDudosa(x: Dudosa): string {
  const cat = x.f.categoria ? ` (${x.f.categoria.charAt(0).toLowerCase()}${x.f.categoria.slice(1)})` : '';
  const lejos = x.lugar.otroEstado === true || x.lugar.otraCiudad === true;
  const calle = x.f.direccion ? sinPais(x.f.direccion).split(',').map((t) => t.trim()).filter(Boolean).slice(0, 2).join(', ') : '';
  // Tras la calle, el lugar sin artículo y solo si la calle no lo dice ya ("…, Centro Histórico de la Cdad. de México").
  const lugar = x.lugar.donde ?? '';
  const yaLoDice = !!calle && !!lugar && (estadoDeTexto(calle)?.clave === estadoDeTexto(lugar)?.clave && !!estadoDeTexto(calle) || normalizarLugar(calle).includes(normalizarLugar(lugar.replace(/^(la|el) /i, ''))));
  const donde = lejos && lugar ? lugar : calle ? (yaLoDice ? calle : [calle, lugar.replace(/^(la|el) /i, '')].filter(Boolean).join(', ')) : lugar;
  return `"${x.f.nombre ?? 'sin nombre'}"${cat}${donde ? ` en ${recorte(donde, 90).replace(/\.+$/, '')}` : ''}`;
}

/** Lo que se le pide cuando salió algo parecido en su ciudad: que diga si es suya (con su enlace) o no. */
function pedirConfirmar(xs: Dudosa[]): string {
  return xs.length === 1
    ? `Si la ficha ${describirDudosa(xs[0])} es tuya, ${PREGUNTA_FICHA}; si no es tuya, dime y te ayudamos a crear la tuya`
    : `Si alguna de estas fichas es tuya (${xs.map(describirDudosa).join(' o ')}), ${PREGUNTA_FICHA}; si ninguna es tuya, dime y te ayudamos a crear la tuya`;
}

/** Resumen de cada cámara cuando lo que salió al buscar no es suyo (de otro estado). */
const SIN_CONFIRMAR: Record<string, string> = {
  'visibilidad.ficha': 'No encontré una ficha de Google Maps que pueda confirmar como tuya: quien busca lo que vendes cerca no te ve.',
};

/** Qué esperar mientras no sabemos cuál es su ficha (cámaras que dependen de ella). */
const ESPERA_FICHA: Record<string, string> = {
  'visibilidad.resenas': 'Para ver tus reseñas primero necesito saber cuál es tu ficha de Google.',
  'visibilidad.pedir_resenas': 'Para armarte la forma de pedir reseñas primero necesito saber cuál es tu ficha de Google.',
  'visibilidad.datos': 'Para comparar tus datos primero necesito saber cuál es tu ficha de Google.',
};

/**
 * Sin ficha suya: si se buscó y no hay, rojo con la búsqueda; si salió una que solo se parece por nombre, nunca se
 * da por suya: si es de otro estado, es como no encontrarla (rojo, diciendo qué salió y dónde); si es de su ciudad
 * (o no se sabe), gris preguntándole si es suya. Si no se pudo leer, gris con petición. Todo en firme: ninguna
 * lectura con criterio puede tomar como suya una ficha sin confirmar.
 */
function sinFicha(r: Revision, d: DatosVisibilidad, camara: string, rojo: string): Dictamen | null {
  const fl = d.ficha;
  if (!fl) return null;
  const evBusqueda = (cita: string) => ev.medicion('Búsqueda en Google Maps', cita, `https://www.google.com/maps/search/${encodeURIComponent(fl.busqueda ?? '')}`);
  if (fl.dudosas.length) {
    const xs = dudosasConLugar(r, d);
    const lista = xs.map(describirDudosa).join(' y ');
    const ciudad = r.ctx.negocio.ciudad?.trim() || null;
    const deOtroEstado = xs.every((x) => x.lugar.otroEstado === true);
    const una = xs.length === 1;
    const cita = `Buscamos "${fl.busqueda}" en Google Maps el ${r.fecha}: salió ${lista}. ${una ? 'Ni su teléfono ni su página coinciden' : 'En ninguna coinciden el teléfono o la página'} con los tuyos${deOtroEstado && ciudad ? ` y ${una ? 'no es' : 'no son'} de ${ciudad}` : ''}: un nombre parecido no basta para tomarla como tuya.`;
    if (deOtroEstado) {
      return {
        camara,
        semaforo: 'rojo',
        resumen: SIN_CONFIRMAR[camara] ?? rojo,
        detalle:
          camara === 'visibilidad.ficha' || camara === 'visibilidad.resenas'
            ? `Al buscar "${fl.busqueda}" salió ${lista}${ciudad ? `, no en ${ciudad}` : ''}: no la tomé como tuya${camara === 'visibilidad.resenas' ? ' ni cuento sus reseñas' : ''}. Si sí tienes una ficha de Google, pásame su enlace y la reviso.`
            : undefined,
        evidencias: [evBusqueda(cita)],
        firmeza: 'firme',
      };
    }
    const pide = pedirConfirmar(xs);
    if (camara === 'visibilidad.ficha') {
      return {
        camara,
        semaforo: 'gris',
        resumen: `Encontré ${una ? 'una ficha parecida' : 'fichas parecidas'} en Google Maps, pero no puedo confirmar que ${una ? 'sea tuya' : 'alguna sea tuya'}: ${una ? 'ni su teléfono ni su página coinciden' : 'no coinciden su teléfono ni su página'} con los tuyos.`,
        detalle: `Al buscar "${fl.busqueda}" salió ${lista}. ${una ? 'Si es tuya' : 'Si alguna es tuya'}, pásame su enlace y la reviso; si no, te ayudamos a crear la tuya.`,
        porque: `Salió ${una ? 'una ficha parecida' : 'más de una ficha parecida'} en Google Maps y no puedo confirmar que sea tuya.`,
        evidencias: [evBusqueda(cita)],
        firmeza: 'firme',
        necesita: { tipo: 'dato', texto: pide },
      };
    }
    return { camara, semaforo: 'gris', resumen: ESPERA_FICHA[camara] ?? 'Primero necesito saber cuál es tu ficha de Google.', evidencias: [], firmeza: 'firme', necesita: { tipo: 'dato', texto: pide } };
  }
  if (fl.busqueda && !fl.activo) {
    // Las que salieron y el dueño dijo que no son suyas: se dice, con su respuesta, y no se le vuelve a preguntar.
    const negadas = fl.negadas ?? [];
    const nombres = negadas.map((f) => `"${f.nombre ?? 'sin nombre'}"`).join(' y ');
    const noEsTuya = negadas.length > 1 ? 'no son tuyas' : 'no es tuya';
    return {
      camara,
      semaforo: 'rojo',
      resumen: rojo,
      detalle: negadas.length && camara === 'visibilidad.ficha' ? `Al buscar "${fl.busqueda}" salió ${nombres}, pero nos dijiste que ${noEsTuya}: no la tomé en cuenta.` : undefined,
      evidencias: [
        evBusqueda(`Buscamos "${fl.busqueda}" en Google Maps el ${r.fecha}: no apareció una ficha de tu negocio${negadas.length ? ` (salió ${nombres}, que nos dijiste que ${noEsTuya})` : ''}.`),
        ...(negadas.length ? [ev.dueno(`Nos dijiste que ${negadas.length > 1 ? 'las fichas' : 'la ficha'} ${nombres} ${noEsTuya}.`)] : []),
      ],
      firmeza: 'firme',
    };
  }
  // No se pudo leer (H-36): gris, diciendo qué no se pudo y pidiendo la captura o el enlace (nunca se adivina).
  const verbo = fl.activo ? 'abrir' : 'buscar';
  const porque: Record<string, string> = {
    'visibilidad.ficha': `Hoy Google Maps no me dejó ${verbo} tu ficha. Con una captura (o su enlace) la reviso.`,
    'visibilidad.resenas': `Hoy no pude ver tus reseñas: Google Maps no me dejó ${verbo} tu ficha.`,
    'visibilidad.pedir_resenas': `Hoy no pude revisar cómo pides reseñas: Google Maps no me dejó ${verbo} tu ficha.`,
    'visibilidad.datos': `Hoy no pude comparar tus datos con Google Maps: no me dejó ${verbo} tu ficha.`,
  };
  return {
    camara,
    semaforo: 'gris',
    resumen: fl.activo ? 'Hoy no pude abrir tu ficha de Google Maps.' : 'Hoy no pude buscar tu ficha de Google Maps.',
    porque: porque[camara] ?? (fl.activo ? 'Hoy no pude abrir tu ficha de Google Maps.' : 'Hoy no pude buscar tu ficha en Google Maps.'),
    evidencias: [],
    firmeza: 'firme',
    necesita: fl.activo ? { tipo: 'captura', texto: 'Mándame una captura de tu ficha de Google Maps (donde se vean tus datos y tus estrellas)' } : { tipo: 'dato', texto: PIDE_FICHA },
  };
}

/* ═══════════════════════════ Dictámenes ═══════════════════════════ */

export function dictamenFicha(r: Revision, d: DatosVisibilidad): Dictamen | null {
  const f = d.ficha?.ficha;
  if (!f) return sinFicha(r, d, 'visibilidad.ficha', 'No encontramos tu negocio en Google Maps: quien busca lo que vendes cerca no te ve.');
  const tiene: string[] = [];
  const falta: string[] = [];
  const captura = f.comoSeLeyo === 'captura';
  const anota = (cond: boolean | null, si: string, no: string) => {
    if (cond === true) tiene.push(si);
    else if (cond === false) falta.push(no);
  };
  anota(f.categoria ? true : captura ? null : false, `categoría (${f.categoria})`, 'categoría');
  anota(f.telefono ? true : captura ? null : false, `teléfono (${f.telefono})`, 'teléfono');
  anota(f.direccion ? true : captura ? null : false, 'dirección', 'dirección');
  anota(f.horario?.length ? true : captura ? null : false, 'horario', 'horario');
  anota(f.sitioWeb ? true : captura ? null : false, 'enlace a tu página o WhatsApp', 'enlace a tu página o WhatsApp');
  anota(f.descripcion ? true : captura ? null : false, 'descripción', 'descripción del negocio');
  if (f.fotos != null) anota(f.fotos >= 10, `${f.fotos} fotos`, f.fotos === 0 ? 'fotos' : `más fotos (solo tiene ${f.fotos})`);
  const cita = `${f.nombre ?? 'Tu ficha'}${tiene.length ? `. Tiene: ${tiene.join(', ')}` : ''}${falta.length ? `. Le falta: ${falta.join(', ')}` : ''}.`;
  const evidencias = [evFicha(d, f, cita)];
  const encontrada =
    d.ficha?.como !== 'busqueda'
      ? ''
      : d.ficha.coincidePor.includes(DIJO_QUE_ES_SUYA)
        ? ` La encontramos al buscar "${d.ficha.busqueda}" y nos dijiste que es tuya.`
        : ` La encontramos al buscar "${d.ficha.busqueda}" y coincide por ${lista(d.ficha.coincidePor)}.`;
  if (f.cerradoPermanente) {
    return { camara: 'visibilidad.ficha', semaforo: 'rojo', resumen: 'Tu ficha de Google aparece como "cerrado permanentemente": quien te busca piensa que ya no existes.', detalle: encontrada || undefined, evidencias, firmeza: 'firme' };
  }
  if (f.sinReclamar) {
    return {
      camara: 'visibilidad.ficha',
      semaforo: 'rojo',
      resumen: 'Tu ficha de Google existe, pero no está a tu nombre (Google muestra "¿Es tu negocio?"): cualquiera puede sugerir cambios y tú no puedes contestar reseñas.',
      detalle: `${falta.length ? `Además le falta: ${falta.join(', ')}.` : ''}${encontrada}`.trim() || undefined,
      evidencias,
      firmeza: 'firme',
    };
  }
  const basicos = ['categoría', 'teléfono', 'dirección', 'horario'].filter((x) => falta.includes(x)).length;
  const semaforo = falta.length === 0 ? 'verde' : basicos >= 2 || f.cerradoTemporal ? 'rojo' : 'amarillo';
  const mas = falta.length > 3 ? ` y ${falta.length - 3} cosa${falta.length - 3 > 1 ? 's' : ''} más` : '';
  return {
    camara: 'visibilidad.ficha',
    semaforo,
    resumen:
      semaforo === 'verde'
        ? 'Tu ficha de Google está completa: tiene tus datos, horario, enlace y fotos.'
        : f.cerradoTemporal
          ? 'Tu ficha de Google dice "cerrado temporalmente": si ya abriste, hay que cambiarlo cuanto antes.'
          : `Tienes ficha en Google, pero le falta ${falta.length > 3 ? falta.slice(0, 3).join(', ') : lista(falta)}${mas}.`,
    detalle: encontrada.trim() || undefined,
    evidencias,
    firmeza: 'sugerido',
  };
}

export function dictamenResenas(r: Revision, d: DatosVisibilidad): Dictamen | null {
  const f = d.ficha?.ficha;
  if (!f) return sinFicha(r, d, 'visibilidad.resenas', 'Sin ficha en Google Maps no hay dónde dejarte reseñas: es lo primero que mira un cliente nuevo.');
  const total = f.totalResenas ?? (f.comoSeLeyo === 'captura' ? null : f.resenas.length);
  const cal = f.calificacion;
  if (total == null) return null;
  if (total === 0) {
    return { camara: 'visibilidad.resenas', semaforo: 'rojo', resumen: 'Tu ficha de Google todavía no tiene reseñas: es lo primero que mira un cliente nuevo.', evidencias: [evFicha(d, f, 'Sin reseñas.')], firmeza: 'firme' };
  }
  const leidas = f.resenas;
  const sinResponder = leidas.filter((x) => !x.respondida);
  const negativas = sinResponder.filter((x) => x.estrellas != null && x.estrellas <= 3);
  const evidencias: EvidenciaNueva[] = [
    evFicha(d, f, `${cal != null ? `${cal} estrellas` : 'Calificación sin dato'} con ${total} reseñas.${leidas.length ? ` De las ${leidas.length} más recientes, ${sinResponder.length} no tienen respuesta.` : ''}`),
  ];
  const ejemplo = negativas[0] ?? sinResponder[0];
  if (ejemplo) {
    const cuando = [ejemplo.estrellas != null ? `${ejemplo.estrellas} ★` : null, ejemplo.fecha ? fechaLarga(ejemplo.fecha) : null].filter(Boolean).join(', ');
    const texto = ejemplo.texto ? `"${recorte(ejemplo.texto, 140).replace(/[.\s]+$/, '')}"` : 'solo dejó estrellas';
    evidencias.push(evFicha(d, f, `Reseña de ${ejemplo.autor}${cuando ? ` (${cuando})` : ''}: ${texto}. Sin respuesta.`));
  }
  const alertas: AlertaNueva[] = negativas.length
    ? [{ tipo: 'resena_sin_responder', titulo: `${negativas.length === 1 ? 'Una reseña baja sin respuesta' : `${negativas.length} reseñas bajas sin respuesta`}`, texto: `${ejemplo?.autor ?? 'Un cliente'} te dejó ${ejemplo?.estrellas ?? 'pocas'} estrellas y nadie le contestó. Una respuesta amable cambia cómo te ven los demás.`, fuenteUrl: d.fichaCaptura ? null : f.url }]
    : [];
  const pctSin = leidas.length ? sinResponder.length / leidas.length : 0;
  let semaforo: 'verde' | 'amarillo' | 'rojo';
  if ((cal != null && cal < 4) || total < 5 || negativas.length >= 2) semaforo = 'rojo';
  else if ((cal != null && cal < 4.5) || total < 20 || pctSin > 0.3 || negativas.length === 1) semaforo = 'amarillo';
  else semaforo = 'verde';
  const partes = [`Tienes ${cal != null ? `${cal} estrellas con ` : ''}${total} reseñas en Google`];
  const resumen =
    semaforo === 'verde'
      ? `${partes[0]} y contestas casi todas. ¡Muy bien!`
      : sinResponder.length
        ? `${partes[0]}, pero ${sinResponder.length} de las ${leidas.length} más recientes siguen sin respuesta${negativas.length ? ` (${negativas.length} con calificación baja)` : ''}.`
        : total < 20
          ? `${partes[0]}: todavía son pocas para que un cliente nuevo se anime.`
          : `${partes[0]}; la calificación puede subir.`;
  return { camara: 'visibilidad.resenas', semaforo, resumen, evidencias, firmeza: 'firme', alertas };
}

const ES_LIGA_RESENA = /g\.page\/r\/|\/writereview|search\.google\.com\/local\/writereview|maps\.app\.goo\.gl.*review/i;

export function dictamenPedirResenas(r: Revision, d: DatosVisibilidad): Dictamen | null {
  const f = d.ficha?.ficha;
  const s = d.sitio?.abre ? d.sitio : null;
  const enBio = [d.instagram, d.facebook].filter((x): x is LecturaPerfilAmplia => !!x).flatMap((p) => (p.enlaces ?? []).filter((u) => ES_LIGA_RESENA.test(u)).map((u) => ({ p, u })));
  if (s?.enlaceResenas) {
    return { camara: 'visibilidad.pedir_resenas', semaforo: 'verde', resumen: 'Tu página ya tiene un enlace directo para dejarte reseña en Google. ¡Bien!', evidencias: [ev.enlace('Tu página', s.urlFinal ?? s.url, `Tiene el enlace para reseñar: ${s.enlaceResenas}`)], firmeza: 'sugerido' };
  }
  if (enBio.length) {
    const x = enBio[0];
    return { camara: 'visibilidad.pedir_resenas', semaforo: 'verde', resumen: 'En tu perfil tienes un enlace directo para dejarte reseña. ¡Bien!', evidencias: [ev.enlace(x.p.red === 'instagram' ? 'Instagram' : 'Facebook', x.p.url, `Enlace en tu perfil: ${x.u}`)], firmeza: 'sugerido' };
  }
  if (!f) return sinFicha(r, d, 'visibilidad.pedir_resenas', 'Antes de pedir reseñas necesitas tu ficha en Google; luego te damos el QR y el mensaje para pedirlas.');
  const donde = [s ? 'tu página' : null, d.instagram ? 'tu Instagram' : null, d.facebook ? 'tu Facebook' : null].filter((x): x is string => !!x);
  const recientes = f.resenas.filter((x) => (diasDesde(x.fecha, r.hoy) ?? 999) <= 30).length;
  const evidencias: EvidenciaNueva[] = [
    ev.medicion('Revisión de tus enlaces', `Revisamos ${donde.length ? lista(donde) : 'tus enlaces'} el ${r.fecha}: no hay un enlace directo para dejar reseña en Google.`),
  ];
  if (recientes >= 4) {
    evidencias.push(evFicha(d, f, `${recientes} reseñas en los últimos 30 días.`));
    return { camara: 'visibilidad.pedir_resenas', semaforo: 'amarillo', resumen: `Te siguen llegando reseñas (${recientes} en el último mes), pero no encontramos un enlace o QR directo para pedirlas: con uno te llegarían más.`, evidencias, firmeza: 'sugerido' };
  }
  return { camara: 'visibilidad.pedir_resenas', semaforo: 'rojo', resumen: 'No encontramos una forma fácil de pedir reseñas (un enlace o un QR directo a tu ficha). Tus clientes contentos no saben dónde dejarla.', evidencias, firmeza: 'sugerido' };
}

/* ───────────── Datos iguales en todos lados ───────────── */

interface FuenteDatos {
  donde: string;
  url: string | null;
  evidencia: (cita: string) => EvidenciaNueva;
  nombre: string | null;
  telefonos: string[];
  direccion: string | null;
  /** Huecos reales: el lugar sí se leyó completo y ese dato no está. */
  sinTelefono: boolean;
  sinDireccion: boolean;
}

function cp(t: string): string | null {
  return /\b\d{5}\b/.exec(t)?.[0] ?? null;
}

function numeroCalle(t: string): string | null {
  return sinAcentos(t).match(/\b\d{1,4}\b/)?.[0] ?? null;
}

/** ¿Dos direcciones dicen lo mismo? null si no hay cómo saberlo. */
export function mismaDireccion(a: string | null, b: string | null): boolean | null {
  if (!a || !b) return null;
  const ca = cp(a);
  const cb = cp(b);
  if (ca && cb && ca !== cb) return false;
  const na = numeroCalle(a.replace(/\b\d{5}\b/g, ''));
  const nb = numeroCalle(b.replace(/\b\d{5}\b/g, ''));
  if (na && nb && na !== nb) return false;
  if (palabras(a).length < 2 || palabras(b).length < 2) return null;
  return parecido(a, b) >= 0.34 || (!!ca && ca === cb && !!na && na === nb);
}

function fuentesDeDatos(r: Revision, d: DatosVisibilidad): FuenteDatos[] {
  const res: FuenteDatos[] = [];
  const local = r.ctx.negocio.tipo !== 'en_linea';
  const f = d.ficha?.ficha;
  if (f) {
    const tels = [telefonoMx(f.telefono)].filter((x): x is string => !!x);
    const leida = f.comoSeLeyo !== 'captura';
    res.push({ donde: 'Google Maps', url: f.url, evidencia: (c) => evFicha(d, f, c), nombre: f.nombre, telefonos: tels, direccion: f.direccion, sinTelefono: leida && !tels.length, sinDireccion: leida && !f.direccion && local });
  }
  const s = d.sitio?.abre ? d.sitio : null;
  if (s) {
    const tels = [...(s.datosNegocio?.telefono ? [s.datosNegocio.telefono] : []), ...s.telefonos].map((t) => telefonoMx(t)).filter((x): x is string => !!x);
    res.push({
      donde: 'Tu página',
      url: s.urlFinal ?? s.url,
      evidencia: (c) => ev.enlace('Tu página', s.urlFinal ?? s.url, c),
      nombre: s.datosNegocio?.nombre ?? s.nombreSitio ?? null,
      telefonos: [...new Set(tels)],
      direccion: s.datosNegocio?.direccion ?? null,
      sinTelefono: tels.length === 0 && s.enlacesWhatsapp.length === 0,
      sinDireccion: false,
    });
  }
  for (const p of [d.facebook, d.instagram]) {
    if (!p) continue;
    const donde = p.red === 'facebook' ? 'Facebook' : 'Instagram';
    const tels = [p.telefono, ...telefonosEnTexto(p.descripcion ?? '')].map((t) => telefonoMx(t)).filter((x): x is string => !!x);
    res.push({
      donde,
      url: p.comoSeLeyo === 'captura' ? null : p.url,
      evidencia: (c) => ev.enlace(donde, p.url, c),
      nombre: p.nombre,
      telefonos: [...new Set(tels)],
      direccion: p.direccion ?? null,
      // Solo Facebook tiene lugar para teléfono y dirección; y solo cuenta si el lector trajo ese dato vacío.
      sinTelefono: p.red === 'facebook' && p.comoSeLeyo !== 'captura' && p.telefono === null && tels.length === 0,
      sinDireccion: p.red === 'facebook' && local && p.comoSeLeyo !== 'captura' && p.direccion === null,
    });
  }
  return res.filter((x) => x.url || x.donde === 'Google Maps');
}

/**
 * Lo que dio el dueño: su WhatsApp y lo de su perfil que NO salió de una lectura (las revisoras llenan los huecos
 * del perfil con lo leído en Google, su página o sus redes; eso no se cita como "tú nos lo dijiste").
 */
function datosDelDueno(r: Revision, fuentes: FuenteDatos[]): { telefonos: string[]; direccion: string | null } {
  const n = r.ctx.negocio;
  const tels = new Set<string>();
  const dirs: string[] = [];
  for (const x of fuentes) {
    for (const t of x.telefonos) tels.add(t);
    if (x.direccion) dirs.push(x.direccion);
  }
  const lec = r.ctx.lecturas as Record<string, { telefono?: string | null; telefonos?: string[]; direccion?: string | null; datosNegocio?: { telefono?: string | null; direccion?: string | null } | null } | undefined>;
  for (const l of [lec.google, lec.sitio, lec.facebook, lec.instagram, lec.tiktok]) {
    if (!l) continue;
    for (const t of [l.telefono, ...(l.telefonos ?? []), l.datosNegocio?.telefono]) {
      const m = telefonoMx(t ?? null);
      if (m) tels.add(m);
    }
    for (const x of [l.direccion, l.datosNegocio?.direccion]) if (x) dirs.push(x);
  }
  const telPerfil = telefonoMx(n.perfil.telefono ?? null);
  const dirPerfil = n.perfil.direccion?.trim() || null;
  return {
    telefonos: [telPerfil && !tels.has(telPerfil) ? telPerfil : null, telefonoMx(n.whatsapp)].filter((x): x is string => !!x),
    direccion: dirPerfil && !dirs.some((x) => x === dirPerfil || mismaDireccion(x, dirPerfil) === true) ? dirPerfil : null,
  };
}

/** "Tu página" a media frase: "tu página". */
function dondeEnFrase(donde: string): string {
  return donde === 'Tu página' ? 'tu página' : donde;
}

export interface AnalisisTelefonos {
  /** Cada número que se vio y dónde ("tu WhatsApp", "Tu página", "Google Maps", "Facebook"…). */
  todos: { numero: string; donde: string[] }[];
  /** Números que salen en algún lado y no son de los que ya sabemos suyos (los que dio y los de su propia página). */
  dudosos: string[];
  respuesta: RespuestaTelefonos | null;
  /** El que dijo que ya no es suyo, si todavía sale en algún lugar público. */
  viejo: { numero: string; donde: string[] } | null;
  /** Hay que preguntarle (todavía no contesta ni lo dejó para después). */
  pregunta: boolean;
}

/**
 * Teléfonos (punto 11 del dueño): dos números NO es un error (uno para WhatsApp y otro para llamadas, o de sucursales).
 * Los suyos son los que dio y los de su propia página (sin esos, los de su ficha); un número que sale en otro lado se le
 * pregunta. Solo si dice que uno ya no es suyo, ese se corrige. Nunca "unifícalos".
 */
export function analizarTelefonos(r: Revision, fuentes: FuenteDatos[], delDueno: string[]): AnalisisTelefonos {
  const mapa = new Map<string, string[]>();
  const anotar = (t: string, donde: string) => {
    const l = mapa.get(t) ?? [];
    if (!l.includes(donde)) l.push(donde);
    mapa.set(t, l);
  };
  const wa = telefonoMx(r.ctx.negocio.whatsapp);
  for (const t of delDueno) anotar(t, t === wa ? 'tu WhatsApp' : 'lo que nos diste');
  for (const x of fuentes) for (const t of x.telefonos) anotar(t, x.donde);
  const conocidos = new Set([...delDueno, ...(fuentes.find((x) => x.donde === 'Tu página')?.telefonos ?? [])]);
  if (!conocidos.size) for (const t of fuentes.find((x) => x.donde === 'Google Maps')?.telefonos ?? []) conocidos.add(t);
  if (!conocidos.size && mapa.size) conocidos.add([...mapa.keys()][0]);
  const dudosos = [...mapa.keys()].filter((t) => !conocidos.has(t));
  const respuesta = respuestaTelefonos(r.ctx.hilo, r.ctx.negocio.perfil);
  const numViejo = respuesta?.tipo === 'viejo' ? respuesta.numero : null;
  const dondeViejo = numViejo ? (mapa.get(numViejo) ?? []).filter((x) => x !== 'tu WhatsApp' && x !== 'lo que nos diste') : [];
  return {
    todos: [...mapa.entries()].map(([numero, donde]) => ({ numero, donde })),
    dudosos,
    respuesta,
    viejo: numViejo && dondeViejo.length ? { numero: numViejo, donde: dondeViejo } : null,
    pregunta: dudosos.length > 0 && !respuesta,
  };
}

/** "222 123 4567 (tu WhatsApp y tu página) y 222 765 4321 (Facebook)". */
function telefonosConDonde(tel: AnalisisTelefonos): string {
  return lista(tel.todos.slice(0, 3).map((t) => `${formatoTelefono(t.numero)} (${lista(t.donde.map(dondeEnFrase))})`));
}

export function dictamenDatos(r: Revision, d: DatosVisibilidad): Dictamen | null {
  const fuentes = fuentesDeDatos(r, d);
  const dueno = datosDelDueno(r, fuentes);
  const delDueno = dueno.telefonos;
  const conDatos = fuentes.filter((x) => x.telefonos.length || x.direccion || x.nombre);
  if (conDatos.length < 2 && !(conDatos.length === 1 && (delDueno.length || dueno.direccion))) {
    if (d.ficha && !d.ficha.ficha) return sinFicha(r, d, 'visibilidad.datos', 'Tus datos no aparecen en Google Maps, que es donde más te buscan: no encontramos tu ficha.');
    return null;
  }
  // `firme`: choca con lo que dio el dueño. Si solo difieren lugares públicos entre sí, pueden ser sucursales.
  const diferencias: { que: string; texto: string; fuentes: FuenteDatos[]; firme?: boolean }[] = [];
  const tel = analizarTelefonos(r, fuentes, delDueno);
  // Solo cuenta como algo que corregir el número que el dueño dijo que ya no es suyo.
  if (tel.viejo) {
    const donde = tel.viejo.donde;
    diferencias.push({ que: 'teléfono', texto: `el ${formatoTelefono(tel.viejo.numero)} ya no es tuyo y sigue en ${lista(donde.map(dondeEnFrase))}`, fuentes: fuentes.filter((x) => donde.includes(x.donde)), firme: true });
  }
  const cuantos = tel.todos.length === 2 ? 'dos' : String(tel.todos.length);
  const preguntaTelefonos: Pick<Dictamen, 'necesita' | 'mensaje' | 'pregunta'> | null = tel.pregunta
    ? {
        necesita: { tipo: 'dato', texto: `¿Son tuyos los ${cuantos} teléfonos que vi: ${lista(tel.todos.slice(0, 3).map((t) => formatoTelefono(t.numero)))}?` },
        mensaje: `Vi ${cuantos} teléfonos: ${telefonosConDonde(tel)}. ¿${tel.todos.length === 2 ? 'Los dos' : 'Todos'} son tuyos? Puede ser uno para WhatsApp y otro para llamadas, o de sucursales: si es así, está muy bien.`,
        pregunta: { botones: botonesTelefonos(tel.dudosos, tel.todos.length) },
      }
    : null;
  // Dirección: contra la de la ficha o la que dio el dueño.
  const dirRef = dueno.direccion ?? fuentes.find((x) => x.donde === 'Google Maps')?.direccion ?? null;
  if (dirRef) {
    const contra = dueno.direccion ? 'la que nos diste' : 'la de tu ficha de Google';
    for (const x of fuentes) {
      if (x.direccion && x.direccion !== dirRef && mismaDireccion(x.direccion, dirRef) === false) diferencias.push({ que: 'dirección', texto: `en ${x.donde} dice "${recorte(x.direccion, 80)}", distinta a ${contra}`, fuentes: [x], firme: !!dueno.direccion });
    }
  }
  // Nombre: que se reconozca el mismo negocio.
  const nombre = nombreReal(r);
  if (nombre) {
    for (const x of fuentes) {
      if (x.nombre && !nombreContenido(nombre, x.nombre) && !nombreContenido(x.nombre, nombre) && parecido(nombre, x.nombre) < 0.5) diferencias.push({ que: 'nombre', texto: `en ${x.donde} apareces como "${recorte(x.nombre, 60)}"`, fuentes: [x] });
    }
  }
  const cita = (x: FuenteDatos) =>
    [x.nombre ? `Nombre: "${recorte(x.nombre, 60)}"` : null, x.telefonos.length ? `teléfono: ${x.telefonos.map(formatoTelefono).join(' / ')}` : 'sin teléfono', x.direccion ? `dirección: "${recorte(x.direccion, 90)}"` : null].filter(Boolean).join('; ') + '.';
  const evidencias: EvidenciaNueva[] = (diferencias.length ? [...new Set(diferencias.flatMap((x) => x.fuentes))] : conDatos).slice(0, 3).map((x) => x.evidencia(cita(x)));
  if (delDueno.length || dueno.direccion) evidencias.push(ev.dueno(`Tus datos: ${[delDueno.length ? `teléfono ${delDueno.map(formatoTelefono).join(' / ')}` : null, dueno.direccion ? `dirección "${dueno.direccion}"` : null].filter(Boolean).join('; ')}.`));
  // Lo que contestó de sus teléfonos también es evidencia.
  const losNumeros = lista(tel.todos.slice(0, 3).map((t) => formatoTelefono(t.numero)));
  if (tel.respuesta?.tipo === 'ambos' && tel.todos.length > 1) evidencias.push(ev.dueno(`Nos confirmaste que ${tel.todos.length === 2 ? 'los dos teléfonos son tuyos' : 'todos tus teléfonos son tuyos'}: ${losNumeros}.`));
  if (tel.viejo) evidencias.push(ev.dueno(`Nos dijiste que el ${formatoTelefono(tel.viejo.numero)} ya no es tuyo.`));
  // Si hay que preguntar por un teléfono, que se vea dónde salió cada uno.
  if (tel.dudosos.length) for (const x of fuentes.filter((f) => f.telefonos.some((t) => tel.dudosos.includes(t)))) if (!evidencias.some((e) => e.url && e.url === x.url)) evidencias.push(x.evidencia(cita(x)));
  // Sin referencia del dueño, la dirección de la ficha se cita para que la comparación se pueda ver.
  const ficha = fuentes.find((x) => x.donde === 'Google Maps');
  if (diferencias.some((x) => x.que === 'dirección' && !x.firme) && ficha && !evidencias.some((e) => e.url === ficha.url)) evidencias.push(ficha.evidencia(cita(ficha)));
  const huecos = fuentes.flatMap((x) => [x.sinTelefono ? `en ${x.donde} falta tu teléfono` : null, x.sinDireccion ? `en ${x.donde} falta tu dirección` : null]).filter((x): x is string => !!x);
  if (diferencias.length === 0) {
    const comparado = [
      'nombre',
      fuentes.filter((x) => x.telefonos.length).length + (delDueno.length ? 1 : 0) >= 2 ? 'teléfono' : null,
      fuentes.filter((x) => x.direccion).length + (dueno.direccion ? 1 : 0) >= 2 ? 'dirección' : null,
    ].filter((x): x is string => !!x);
    const lugares = lista(conDatos.map((x) => x.donde));
    if (preguntaTelefonos) {
      // Dos teléfonos: se pregunta, no se corrige. Amarillo mientras no lo confirma; nunca rojo ni alerta.
      return {
        camara: 'visibilidad.datos',
        semaforo: 'amarillo',
        resumen: `Vi ${cuantos} teléfonos: ${telefonosConDonde(tel)}. ¿${tel.todos.length === 2 ? 'Los dos' : 'Todos'} son tuyos?`,
        detalle: ['Puede estar muy bien: uno para WhatsApp y otro para llamadas, o uno por sucursal. Solo lo confirmo contigo.', ...huecos.map((h) => `· ${h}`)].join('\n'),
        porque: `Vi ${cuantos} teléfonos y quiero confirmar contigo que ${tel.todos.length === 2 ? 'los dos' : 'todos'} son tuyos.`,
        evidencias,
        firmeza: 'firme',
        ...preguntaTelefonos,
      };
    }
    if (tel.dudosos.length && tel.respuesta?.tipo === 'despues') {
      return {
        camara: 'visibilidad.datos',
        semaforo: 'amarillo',
        resumen: `Vi ${cuantos} teléfonos: ${telefonosConDonde(tel)}. Cuando quieras, me dices si ${tel.todos.length === 2 ? 'los dos' : 'todos'} son tuyos.`,
        detalle: huecos.length ? huecos.map((h) => `· ${h}`).join('\n') : undefined,
        evidencias,
        firmeza: 'firme',
      };
    }
    const confirmoAmbos = tel.respuesta?.tipo === 'ambos' && tel.todos.length > 1 ? ` Usas ${cuantos} teléfonos y nos confirmaste que ${tel.todos.length === 2 ? 'los dos' : 'todos'} son tuyos.` : '';
    if (huecos.length) {
      for (const x of fuentes.filter((f) => f.sinTelefono || f.sinDireccion)) if (!evidencias.some((e) => e.url === x.url)) evidencias.push(x.evidencia(cita(x)));
      return {
        camara: 'visibilidad.datos',
        semaforo: 'amarillo',
        resumen: `Lo que tienes publicado coincide, pero ${huecos[0]}${huecos.length > 1 ? ` (y ${huecos.length - 1} hueco${huecos.length > 2 ? 's' : ''} más)` : ''}.${confirmoAmbos}`,
        detalle: huecos.length > 1 ? huecos.map((h) => `· ${h}`).join('\n') : undefined,
        evidencias,
        firmeza: 'sugerido',
      };
    }
    return {
      camara: 'visibilidad.datos',
      semaforo: 'verde',
      resumen: `Tu ${lista(comparado)} coinciden en ${lugares}.${confirmoAmbos}`,
      evidencias,
      firmeza: confirmoAmbos ? 'firme' : 'sugerido',
    };
  }
  // Rojo y alerta solo cuando choca con lo que dio el dueño; entre lugares públicos puede ser otra sucursal.
  // Un teléfono solo es grave si el dueño dijo que ya no es suyo; una dirección, si choca con la que él dio.
  const graves = diferencias.filter((x) => x.firme && x.que === 'dirección');
  const alertas: AlertaNueva[] = [];
  if (tel.viejo) {
    const donde = lista(tel.viejo.donde.map(dondeEnFrase));
    alertas.push({ tipo: 'datos_distintos', titulo: `Un teléfono que ya no usas sigue en ${donde}`, texto: `El ${formatoTelefono(tel.viejo.numero)} ya no es tuyo, pero sigue en ${donde}: alguien puede marcarle y no encontrarte. Quítalo de ahí.` });
  }
  if (graves.length) alertas.push({ tipo: 'datos_distintos', titulo: `Tu dirección no coincide en ${lista([...new Set(graves.map((x) => dondeEnFrase(x.fuentes[0].donde)))])}`, texto: `${graves.map((x) => x.texto).slice(0, 2).join('; ')}. Un cliente que ve dos direcciones no sabe a cuál ir.` });
  const sucursales = diferencias.some((x) => !x.firme && x.que === 'dirección');
  const lineas = [
    ...(diferencias.length > 1 ? diferencias.map((x) => `· ${x.texto}`) : []),
    ...(sucursales ? ['Si tienes más de una sucursal, puede estar bien; si no, corrige la que esté mal para que nadie llegue al lugar equivocado.'] : []),
    ...(preguntaTelefonos ? [`También vi ${cuantos} teléfonos: ${telefonosConDonde(tel)}. Si ${tel.todos.length === 2 ? 'los dos' : 'todos'} son tuyos, está muy bien.`] : []),
  ];
  return {
    camara: 'visibilidad.datos',
    semaforo: tel.viejo || graves.length ? 'rojo' : 'amarillo',
    resumen: `Tus datos no coinciden en todos lados: ${diferencias[0].texto}.`,
    detalle: lineas.length ? lineas.join('\n') : undefined,
    evidencias,
    firmeza: preguntaTelefonos || tel.viejo ? 'firme' : 'sugerido',
    alertas: alertas.length ? alertas : undefined,
    ...(preguntaTelefonos ?? {}),
  };
}

/* ───────────── Apareces en Google ───────────── */

/**
 * ¿Ese resultado de Google es suyo? Solo si es su página, uno de sus perfiles confirmados (o enlazados desde su
 * página) o su ficha confirmada. Un resultado que solo trae su nombre en el título NO cuenta (puede ser otro
 * negocio con el mismo nombre).
 */
function esSuyo(r: Revision, d: DatosVisibilidad, url: string): boolean {
  const limpia = (u: string) => u.replace(/^https?:\/\/(www\.|m\.)?/i, '').replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();
  const u = limpia(url);
  const propios = [
    ...activosDe(r, ['sitio', 'instagram', 'facebook', 'tiktok', 'youtube', 'linkedin', 'x', 'pinterest', 'google_maps']).map((a) => a.url),
    d.sitio?.abre ? (d.sitio.urlFinal ?? d.sitio.url) : null,
    d.ficha?.ficha && d.ficha.ficha.comoSeLeyo !== 'captura' ? d.ficha.ficha.url : null,
  ]
    .filter((x): x is string => !!x)
    .map(limpia);
  return propios.some((p) => p && (u === p || u.startsWith(`${p}/`) || (p.split('/')[0] === u.split('/')[0] && !/instagram|facebook|tiktok|google|youtube|linkedin|x\.com|twitter|pinterest/.test(p))));
}

/** Un resultado con su nombre en el título que no es suyo confirmado (para decirlo, nunca para contarlo como suyo). */
function conSuNombre(r: Revision, titulo: string): boolean {
  const nombre = nombreReal(r);
  return !!nombre && nombreContenido(nombre, titulo) && parecido(nombre, titulo) >= 0.5;
}

/** Qué pedirle que busque si no pudimos buscar nosotros: como lo buscaría un cliente, o su nombre; nunca "tu negocio". */
function pedirBusqueda(r: Revision): string {
  const n = r.ctx.negocio;
  const giro = queBuscaria(r);
  const nombre = nombreReal(r);
  const consulta = giro && n.ciudad ? `${giro} en ${n.ciudad}` : (nombre ?? giro);
  return consulta ? `Busca en Google "${consulta}" y mándame una captura de lo que sale` : 'Busca en Google lo que vendes, como te buscaría un cliente, y mándame una captura de lo que sale';
}

export function dictamenGoogle(r: Revision, d: DatosVisibilidad): Dictamen | null {
  if (!d.busquedas?.length) {
    // Con IA real, el agente hace la búsqueda; si no la cierra, queda este pedido.
    return {
      camara: 'visibilidad.google',
      semaforo: 'gris',
      resumen: 'Hoy no pude buscarte en Google.',
      porque: 'Hoy no pude hacer la búsqueda en Google por mi cuenta.',
      evidencias: [],
      firmeza: 'sugerido',
      necesita: { tipo: 'captura', texto: pedirBusqueda(r) },
    };
  }
  const resultados = d.busquedas.map((b) => {
    const pos = b.resultados.find((x) => esSuyo(r, d, x.url));
    return { b, pos, ajenos: b.resultados.filter((x) => !esSuyo(r, d, x.url) && conSuNombre(r, x.titulo)) };
  });
  // Cuál búsqueda fue por su nombre (si tiene nombre) y cuál por lo que vende.
  const porNombre = resultados.find((x) => x.b.consulta === d.consultaNombre) ?? null;
  const porGiro = resultados.find((x) => x !== porNombre) ?? null;
  const fecha = r.fecha;
  const evidencias: EvidenciaNueva[] = resultados.map(({ b, pos }) =>
    ev.medicion(FUENTE_BUSQUEDA, citaBusqueda({ consulta: b.consulta, fecha, lugar: pos ? pos.posicion : null, url: pos?.url ?? null, vistos: b.resultados.length }), b.url),
  );
  if (!porNombre) {
    // Sin nombre todavía: solo cuenta cómo lo encuentra un cliente nuevo.
    if (!porGiro) return null;
    return porGiro.pos
      ? { camara: 'visibilidad.google', semaforo: 'verde', resumen: `Apareces en Google al buscar "${porGiro.b.consulta}" (lugar ${porGiro.pos.posicion}).`, evidencias, firmeza: 'firme' }
      : {
          camara: 'visibilidad.google',
          semaforo: 'amarillo',
          resumen: `Al buscar "${porGiro.b.consulta}" en Google todavía no apareces en la primera página.`,
          detalle: nombreReal(r) ? 'Esta vez no pude ver bien la búsqueda por tu nombre.' : 'Cuando elijas el nombre de tu negocio, también vemos si te encuentran por él.',
          evidencias,
          firmeza: 'firme',
        };
  }
  if (!porNombre.pos) {
    const ajeno = porNombre.ajenos[0];
    return {
      camara: 'visibilidad.google',
      semaforo: 'rojo',
      resumen: ajeno
        ? `Al buscar tu nombre en Google ("${porNombre.b.consulta}") no sale ninguna página tuya en la primera página: salen otros resultados con tu nombre que no puedo confirmar como tuyos.`
        : `Al buscar tu nombre en Google ("${porNombre.b.consulta}") no apareces en la primera página: quien ya te conoce no te encuentra.`,
      detalle: ajeno ? `Por ejemplo, en el lugar ${ajeno.posicion}: "${recorte(ajeno.titulo, 80)}". Si alguno sí es tuyo (tu página o un perfil), pásame el enlace y lo cuento.` : undefined,
      evidencias,
      firmeza: 'firme',
    };
  }
  if (porGiro && porGiro.pos) {
    return { camara: 'visibilidad.google', semaforo: 'verde', resumen: `Apareces en Google al buscar tu nombre (lugar ${porNombre.pos.posicion}) y también al buscar "${porGiro.b.consulta}" (lugar ${porGiro.pos.posicion}).`, evidencias, firmeza: 'firme' };
  }
  return {
    camara: 'visibilidad.google',
    semaforo: porGiro ? 'amarillo' : 'verde',
    resumen: porGiro
      ? `Te encuentran si buscan tu nombre (lugar ${porNombre.pos.posicion}), pero no al buscar "${porGiro.b.consulta}", que es como te busca un cliente nuevo.`
      : `Apareces en Google al buscar tu nombre (lugar ${porNombre.pos.posicion}).`,
    evidencias,
    firmeza: 'firme',
  };
}

export function dictamenAsistentes(r: Revision, d: DatosVisibilidad): Dictamen | null {
  const a = d.asistente;
  if (!a) return null;
  const evidencia = ev.medicion(FUENTE_PRUEBA_ASISTENTE, citaPruebaAsistente({ fecha: fechaLarga(a.hechaEn), pregunta: a.pregunta, menciona: a.menciona, respuesta: recorte(a.respuesta, 220) }));
  if (a.menciona) return { camara: 'visibilidad.asistentes', semaforo: 'verde', resumen: 'Cuando alguien le pregunta a un asistente de IA por lo que vendes, te menciona. ¡Muy bien!', evidencias: [evidencia], firmeza: 'firme' };
  return {
    camara: 'visibilidad.asistentes',
    semaforo: 'amarillo',
    resumen: 'Cuando alguien le pregunta a un asistente de IA por lo que vendes en tu ciudad, todavía no te menciona. Con textos claros en tu página y tu ficha te empieza a conocer.',
    evidencias: [evidencia],
    firmeza: 'firme',
  };
}

/* ───────────── Que tu página salga en Google (visibilidad.seo) ───────────── */

/** "Título: "…". Descripción: "…"." tal cual se leyó (o "no tiene"). */
export function citaSeo(diag: Pick<DiagnosticoSeo, 'titulo' | 'descripcion' | 'encabezado'>): string {
  const t = diag.titulo ? `Título: "${recorte(diag.titulo, 110)}"` : 'Sin título';
  const dsc = diag.descripcion ? `descripción: "${recorte(diag.descripcion, 200)}"` : 'sin descripción';
  const h = diag.encabezado ? `frase grande de la portada: "${recorte(diag.encabezado, 90)}"` : 'sin frase grande en la portada';
  return `${t}; ${dsc}; ${h}.`;
}

/**
 * Cómo lee Google su página: el título, la descripción, la frase grande de la portada y la foto al compartir, tal como
 * están en SU página (lo leído es dato). Puntos de 0 a 100 con las mismas reglas para todos (`analizarSeo`). Sin
 * página propia o si hoy no abrió: gris, sin pedirle nada (de su página se ocupa Infraestructura).
 */
export function dictamenSeo(r: Revision, d: DatosVisibilidad): Dictamen | null {
  const s = d.sitio;
  if (!s) {
    return {
      camara: 'visibilidad.seo',
      semaforo: 'gris',
      resumen: 'Todavía no tengo una página tuya que revisar.',
      porque: 'Todavía no tengo una página tuya que revisar: en cuanto la tengas, te digo cómo la ve Google.',
      evidencias: [],
      firmeza: 'firme',
    };
  }
  if (!s.abre) {
    return { camara: 'visibilidad.seo', semaforo: 'gris', resumen: 'Hoy no pude abrir tu página.', porque: 'Hoy no pude abrir tu página para ver cómo la lee Google.', evidencias: [], firmeza: 'firme' };
  }
  // Una liga de enlaces (Linktree, Beacons) o una página "en construcción" no es una página que Google muestre por lo
  // que vendes: no se le pide cambiar ahí su título.
  if (esLigaDeEnlaces(s.plataforma) || s.senales?.enConstruccion) {
    const porque = s.senales?.enConstruccion
      ? 'Tu página dice que está en construcción: cuando esté lista, te digo cómo la ve Google.'
      : `Tu enlace es una liga de ${s.plataforma}: ahí no se cambia lo que ve Google. Cuando tengas tu página, te digo cómo la ve.`;
    return { camara: 'visibilidad.seo', semaforo: 'gris', resumen: porque, porque, evidencias: [], firmeza: 'firme' };
  }
  const diag = analizarSeo(s, { giro: giroParaSeo(r.ctx.negocio), ciudad: ciudadParaSeo(r.ctx.negocio) });
  const url = s.urlFinal ?? s.url;
  const evidencias: EvidenciaNueva[] = [ev.enlace('Tu página', url, citaSeo(diag))];
  // Si al buscarlo hoy salió su página, así la enseñó Google (con la búsqueda y la fecha).
  const suya = (r.ctx.lecturas.busquedas as BusquedaGuardada[] | undefined)?.find((b) => b.lugar != null && b.titulo);
  if (suya) {
    evidencias.push(
      ev.medicion(FUENTE_BUSQUEDA, `Al buscar "${suya.consulta}" en Google el ${r.fecha}, tu página salió en el lugar ${suya.lugar} así: "${recorte(suya.titulo, 90)}"${suya.descripcion ? ` — "${recorte(suya.descripcion, 160)}"` : ''}.`, suya.url),
    );
  }
  const semaforo = diag.puntos >= 85 ? 'verde' : diag.puntos >= 55 ? 'amarillo' : 'rojo';
  const [primero, ...demas] = diag.problemas;
  return {
    camara: 'visibilidad.seo',
    semaforo,
    resumen: `${semaforo === 'verde' || !primero ? 'Tu página le dice bien a Google qué vendes.' : primero.texto} Calificación: ${diag.puntos} de 100.`,
    detalle: [...demas.slice(0, 3).map((p) => `· ${p.texto}`), ...(diag.bien.length ? [`Bien: ${lista(diag.bien.map((b) => b.replace(/\.$/, '').replace(/^./, (l) => l.toLowerCase())))}.`] : [])].join('\n') || undefined,
    evidencias,
    firmeza: 'firme',
  };
}

/* ───────────── Tu competencia (visibilidad.competencia) ───────────── */

/** "pastelería Puebla": su giro en pocas palabras y su ciudad (ver `consultaCompetencia`). */
export function consultaDeCompetencia(r: Revision): string | null {
  return consultaCompetencia(r.ctx.negocio);
}

/**
 * Tres negocios de su giro en su ciudad (Google Maps), con sus señales públicas y la misma calificación para todos
 * (`armarCompetencia`). Verde si va parejo o adelante del promedio; amarillo si está a menos de 20 puntos; rojo si
 * más. Lo que no se pudo buscar o comparar queda en gris, sin pedirle nada (la ficha ya pregunta lo suyo); si aquí no
 * alcanzó, la busca la solución.
 */
export async function dictamenCompetencia(r: Revision, d: DatosVisibilidad): Promise<Dictamen | null> {
  const gris = (porque: string): Dictamen => ({ camara: 'visibilidad.competencia', semaforo: 'gris', resumen: porque, porque, evidencias: [], firmeza: 'firme' });
  const n = r.ctx.negocio;
  const c = d.competencia;
  if (!c && !d.competenciaPrevia) {
    const enLinea = n.tipo === 'en_linea' || n.perfil.atiendeEnZona === false;
    if (d.consultaCompetencia) return gris('Esta vez no alcancé a buscar a tu competencia: la busco al preparar tu comparación.');
    return gris(
      ciudadParaSeo(n)
        ? 'Para buscar a tu competencia necesito saber qué vendes.'
        : enLinea
          ? 'Vendes en línea: a tu competencia no la encuentro en un mapa. Te la busco en internet al preparar tu comparación.'
          : 'Para buscar a tu competencia necesito saber en qué ciudad atiendes.',
    );
  }
  // Si el lector sí está pero esta vez no respondió, se dice qué sigue: la solución la vuelve a buscar.
  if (c && !c.fichas.length)
    return gris(c.motivo && /no tengo con qu/i.test(c.motivo) ? 'Hoy no pude buscar a tu competencia en Google Maps.' : `Hoy no pude buscar a tu competencia en Google Maps ("${c.consulta}"). La vuelvo a buscar al preparar tu comparación.`);
  // Su ficha: la de esta vuelta o, si esta vez no se leyó (no se buscó o Google no dejó), la que ya se leyó como suya
  // (`lecturas.google` solo guarda una ficha confirmada como suya).
  const suya = d.ficha?.ficha ?? ((r.ctx.lecturas.google as LecturaFichaAmplia | undefined) ?? null);
  const sinFicha = !suya && !!d.ficha && !!d.ficha.busqueda && !d.ficha.activo && d.ficha.dudosas.length === 0;
  if (!suya && !sinFicha) return gris('Para compararte primero necesito saber cuál es tu ficha de Google.');
  const tienePagina = !!d.sitio?.abre || activosDe(r, 'sitio').length > 0 || esPaginaPropia(suya?.sitioWeb);
  // Con la búsqueda de hace un rato: los mismos competidores; solo "Tú" se vuelve a calcular con lo de hoy.
  const armada: CompetenciaLeida | { motivo: string } = c
    ? armarCompetencia({
        consulta: c.consulta,
        ciudad: n.ciudad,
        fichas: c.fichas,
        buscadoEn: c.buscadoEn,
        suya,
        sinFicha,
        tienePagina,
        propios: {
          nombre: nombreReal(r),
          telefonos: [n.whatsapp, n.perfil.telefono, suya?.telefono, ...(d.sitio?.telefonos ?? [])],
          sitios: [...activosDe(r, 'sitio').map((a) => a.url), d.sitio?.urlFinal ?? null],
        },
      })
    : { ...(d.competenciaPrevia as CompetenciaLeida), tu: tuEnCompetencia(suya, sinFicha, tienePagina) };
  if ('motivo' in armada) return gris(armada.motivo);
  for (const x of armada.competidores) r.leida(x.url, x.nombre);
  await r.guardarLectura('competencia', armada);
  const consultaUsada = armada.consulta;

  const tu = armada.tu.senales;
  const puntos = armada.tu.puntos ?? 0;
  const prom = promedio(armada) ?? 0;
  const mejor = armada.competidores[0];
  const ventaja = comparar(tu, mejor.senales, 'local').teGana[0];
  const semaforo = puntos >= prom ? 'verde' : puntos >= prom - 20 ? 'amarillo' : 'rojo';
  const evidencias: EvidenciaNueva[] = [
    ev.medicion('Búsqueda en Google Maps', `Buscamos "${consultaUsada}" en Google Maps el ${fechaCorta(armada.buscadoEn)}: salieron ${lista(armada.competidores.map((x) => renglonCompetidor(x, 'local')))}.`, armada.fuenteUrl),
  ];
  if (suya) evidencias.push(evFicha(d, suya, `Tú: ${[tu.estrellas != null ? `${tu.estrellas.toFixed(1)} ★` : null, tu.resenas != null ? `${tu.resenas} reseñas` : null, tu.fotos != null ? `${tu.fotos} fotos` : null].filter(Boolean).join(', ') || 'tu ficha'}.`));
  return {
    camara: 'visibilidad.competencia',
    semaforo,
    resumen:
      semaforo === 'verde'
        ? `Vas parejo o adelante de tu competencia en Google: tú sacas ${puntos} de 100 y ellos ${prom} en promedio.`
        : `${mejor.nombre} te gana en Google: saca ${mejor.puntos} de 100 y tú ${puntos}.${ventaja ? ` ${ventaja}` : ''}`,
    detalle: [...armada.competidores.map((x) => `· ${renglonCompetidor(x, 'local')}: ${x.puntos} de 100`), COMO_SE_CALIFICA.local].join('\n'),
    evidencias,
    firmeza: 'firme',
  };
}

async function dictaminar(r: Revision): Promise<(Dictamen | null)[]> {
  const d = datos.get(r);
  if (!d) return [];
  return [
    r.tiene('visibilidad.ficha') ? dictamenFicha(r, d) : null,
    r.tiene('visibilidad.resenas') ? dictamenResenas(r, d) : null,
    r.tiene('visibilidad.pedir_resenas') ? dictamenPedirResenas(r, d) : null,
    r.tiene('visibilidad.datos') ? dictamenDatos(r, d) : null,
    r.tiene('visibilidad.google') ? dictamenGoogle(r, d) : null,
    r.tiene('visibilidad.asistentes') ? dictamenAsistentes(r, d) : null,
    r.tiene('visibilidad.seo') ? dictamenSeo(r, d) : null,
    r.tiene('visibilidad.competencia') ? await dictamenCompetencia(r, d) : null,
  ];
}

/* ═══════════════════════════ Agente ═══════════════════════════ */

function criterios(r: Revision, d: DatosVisibilidad): string {
  const n = r.ctx.negocio;
  const giro = queBuscaria(r) ?? 'lo que vende';
  const busco = d.busquedas?.length
    ? '- visibilidad.google: ya está medida con una búsqueda real en Google de hoy; no la cambies.'
    : nombreReal(r) == null
      ? `- visibilidad.google: el negocio todavía no tiene nombre. Haz tú la búsqueda de hoy con tu búsqueda web: "${giro}${n.ciudad ? ` en ${n.ciudad}` : ''}" y revisa si aparece su página, sus redes o su ficha. Evidencia medicion: qué buscaste, si apareció y en qué lugar, y la fecha de hoy. Di "búsqueda en internet" (no "Google"). Verde si aparece; amarillo si no aparece en la primera página. Si no puedes buscar, acepta la sugerencia (pide la captura).`
      : `- visibilidad.google: haz tú la búsqueda de hoy con tu búsqueda web: "${[nombreReal(r), n.ciudad].filter(Boolean).join(' ')}" y "${giro}${n.ciudad ? ` en ${n.ciudad}` : ''}". Revisa si aparece su página, sus redes o su ficha. Evidencia medicion: qué buscaste, si apareció y en qué lugar, y la fecha de hoy. Di "búsqueda en internet" (no "Google"), porque tu búsqueda no es la de Google. Verde si aparece con su nombre y con lo que vende; amarillo si solo con su nombre; rojo si ni con su nombre. Si no puedes buscar, acepta la sugerencia (pide la captura).`;
  return `- Regla de identidad (no se rompe): solo es suya una ficha, página o perfil que el dueño confirmó, que enlaza su propia página, o que coincide por teléfono o por página con sus datos. Un nombre parecido NUNCA basta, por exacto que sea: hay muchos negocios con el mismo nombre. Lo que encuentres en tu búsqueda web con su nombre no lo tomes como suyo ni lo califiques como suyo; si quieres, menciónalo como "salió uno parecido que no pude confirmar".
- visibilidad.ficha: completa = categoría, teléfono, dirección, horario, enlace, descripción y al menos 10 fotos, y reclamada por el dueño. Acepta la sugerencia salvo que los datos digan otra cosa.
- visibilidad.resenas: ya está medida (calificación, cuántas y cuáles siguen sin respuesta).
- visibilidad.pedir_resenas: ¿hay un enlace o QR directo para dejar reseña? Acepta la sugerencia.
- visibilidad.datos: compara nombre, teléfono, dirección y horario entre Google Maps, su página y sus redes. TELÉFONOS: dos números distintos NO son un error (uno para WhatsApp y otro para llamadas, o de sucursales): nunca le pidas unificarlos ni dejar uno solo, nunca rojo ni alerta por eso; ya va una pregunta con botones medida con código, acéptala. Solo si el dueño dijo que un número ya no es suyo y sigue publicado, eso sí se corrige. Si una dirección choca con la que dio el dueño, rojo y crea la alerta datos_distintos. Si solo difieren lugares públicos entre sí (Google contra Facebook, por ejemplo), puede ser otra sucursal: amarillo, sin alerta, y dilo así. Lo que se completó desde Google, su página o sus redes no es dato del dueño. Si solo es el formato (abreviaturas, lada), no cuenta como diferencia. Revisa también los horarios si hay en dos lugares.
${busco}
- visibilidad.asistentes: ya está medida con una pregunta real a un asistente; no la cambies.
- visibilidad.seo: ya está medida con código (título, descripción y frase grande de su página); no la cambies.
- visibilidad.competencia: ya está medida con código (negocios de su giro en Google Maps, misma regla para todos); no la cambies ni agregues competidores que no se leyeron.`;
}

async function agente(r: Revision) {
  const d = datos.get(r);
  if (!d) return null;
  const material = [
    {
      tipo: 'texto' as const,
      texto: `Ficha de Google Maps confirmada como suya:\n${JSON.stringify(fichaParaModelo(d.ficha?.ficha ?? null))}\nCómo se llegó a ella: ${d.ficha?.como ?? 'no hay una confirmada'}${d.ficha?.busqueda ? ` (búsqueda "${d.ficha.busqueda}")` : ''}.\nFichas parecidas que NO son suyas (no coinciden su teléfono ni su página; no las cites ni las califiques como suyas): ${JSON.stringify(dudosasConLugar(r, d).map((x) => ({ nombre: x.f.nombre, categoria: x.f.categoria, donde: x.lugar.donde ?? x.f.direccion, otroEstado: x.lugar.otroEstado })))}`,
    },
    { tipo: 'texto' as const, texto: `Página:\n${JSON.stringify(sitioParaModelo(d.sitio))}` },
    { tipo: 'texto' as const, texto: `Redes:\n${JSON.stringify([d.instagram, d.facebook].map(perfilParaModelo))}` },
    { tipo: 'texto' as const, texto: `Búsquedas en Google de hoy: ${JSON.stringify(d.busquedas)}\nPrueba con asistente: ${JSON.stringify(d.asistente)}` },
    ...(await capturasParaModelo(r, d.capturas)),
  ];
  const web = d.busquedas?.length ? undefined : { buscar: 3, leer: 1 };
  return { criterios: criterios(r, d), material, web, maxPasos: 18 };
}

const DEFINICION: DefinicionRevisora = { hormiga: 'visibilidad', frases: FRASES, leer, dictaminar, agente };

export const revisarVisibilidad: Revisora = async (ctx) => {
  await correrRevisora(ctx, DEFINICION);
};

/** Solo para pruebas. */
export const _visibilidad = { datos, esSuyo };
