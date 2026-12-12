/**
 * CATÁLOGO DE ELEMENTOS (CÁMARAS) · DeskANT
 * ─────────────────────────────────────────────────────────────────────────────
 * Regla de oro: un elemento solo existe aquí si las hormiguitas lo pueden revisar
 * o resolver. Lo que pide criterio humano va a la lista "Esto lo ve un asesor".
 *
 * Solo lo edita el coordinador (pedidos en docs/pedidos.md).
 */
import type { ClaveRama, Prioridad, TipoCliente, TipoEntregable, TipoNegocio } from './contrato';

/** Lo mínimo que se necesita saber del negocio para decidir qué cámaras aplican. */
export interface PerfilParaCatalogo {
  tipo: TipoNegocio | null;
  cliente: TipoCliente | null;
  /** Atiende en un lugar o zona (local, taller, planta, a domicilio en su ciudad). */
  atiendeEnZona: boolean;
}

export interface ElementoCatalogo {
  /** "<rama>.<nombre>": estable, se guarda en la base. */
  clave: string;
  hormiga: ClaveRama;
  /** Nombre de la cámara, como lo ve el dueño. */
  titulo: string;
  /** Qué se revisa, en una frase (sirve para instrucciones y para la ficha). */
  queRevisa: string;
  /** Qué se le entrega hecho. */
  queEntrega: string;
  prioridad: Prioridad;
  /** Puntos de 100 cuando aplica todo. La calificación se normaliza entre lo que sí aplica. */
  peso: number;
  /** 1–5: cuánto mueve al negocio. */
  impacto: number;
  /** 1–5: cuánto le cuesta al dueño ponerlo en marcha. */
  esfuerzo: number;
  /** Tipo de entregable que la resuelve. null = solo se avisa (no hay nada que construir). */
  solucion: TipoEntregable | null;
  /** Si otra cámara construye la solución compartida, su clave (esta cámara solo la muestra). */
  principal?: string;
  /** Conviene construirla después de estos entregables (si existen para el negocio). */
  despuesDe?: TipoEntregable[];
  /** Pista para el mobiliario pixel de la cámara. */
  mobiliario: string;
  aplica(perfil: PerfilParaCatalogo): boolean;
  /**
   * No entra al abrir el túnel: aparece sola cuando todas las demás habitaciones de su túnel están terminadas u
   * omitidas (el "Trabajo personalizado"). Mientras espera que el dueño le pida algo cuenta como terminada; lo
   * que pide se construye con su texto como instrucción. Viven en `CATALOGO_AL_TERMINAR`, no en `CATALOGO`.
   */
  alTerminar?: boolean;
}

const siempre = () => true;
const siAtiendeEnZona = (p: PerfilParaCatalogo) => p.atiendeEnZona || p.tipo === 'fisico' || p.tipo === 'mixto';

export const CATALOGO: ElementoCatalogo[] = [
  /* ───────────── Marca (22) ───────────── */
  {
    clave: 'marca.nombre', hormiga: 'marca', titulo: 'Tu nombre contra marcas conocidas',
    queRevisa: 'Si el nombre se parece a una marca conocida o ya registrada que pueda dar problemas.',
    queEntrega: 'Aviso claro con la explicación y el enlace donde se ve.',
    prioridad: 'P0', peso: 3, impacto: 4, esfuerzo: 2, solucion: null, mobiliario: 'sello', aplica: siempre,
  },
  {
    clave: 'marca.colores', hormiga: 'marca', titulo: 'Colores y tipografías',
    queRevisa: 'Si usa siempre los mismos colores y letras, y si se leen bien.',
    queEntrega: 'Paleta con códigos y tipografías listas para usar.',
    prioridad: 'P0', peso: 3, impacto: 3, esfuerzo: 1, solucion: 'paleta', mobiliario: 'frascos', aplica: siempre,
  },
  {
    clave: 'marca.logo', hormiga: 'marca', titulo: 'Logo',
    queRevisa: 'Si tiene logo, si se ve nítido en chico y si funciona en fondo claro y oscuro.',
    queEntrega: 'Tres propuestas y el logo elegido en color, en blanco y como ícono.',
    prioridad: 'P0', peso: 6, impacto: 4, esfuerzo: 1, solucion: 'logo', despuesDe: ['paleta'], mobiliario: 'caballete', aplica: siempre,
  },
  {
    clave: 'marca.textos', hormiga: 'marca', titulo: 'Eslogan, descripciones y voz',
    queRevisa: 'Si explica igual y claro a qué se dedica en cada lugar donde aparece.',
    queEntrega: 'Eslogan, descripción corta y larga, y cómo habla la marca.',
    prioridad: 'P0', peso: 4, impacto: 3, esfuerzo: 1, solucion: 'textos_marca', despuesDe: ['paleta'], mobiliario: 'pergamino', aplica: siempre,
  },
  {
    clave: 'marca.manual', hormiga: 'marca', titulo: 'Uso parejo en todos lados',
    queRevisa: 'Si el logo, los colores y el nombre se ven iguales en redes, página y Google.',
    queEntrega: 'Manual de marca de una página, en PDF.',
    prioridad: 'P0', peso: 2, impacto: 2, esfuerzo: 1, solucion: 'manual_marca', despuesDe: ['paleta', 'logo', 'textos_marca'], mobiliario: 'manual', aplica: siempre,
  },
  {
    clave: 'marca.registro', hormiga: 'marca', titulo: 'Registro de marca',
    queRevisa: 'Si la marca ya está registrada (se le pregunta al dueño; no se asume).',
    queEntrega: 'Pasos y enlace oficial para registrarla. Se puede dejar para después.',
    prioridad: 'P0', peso: 2, impacto: 3, esfuerzo: 4, solucion: 'pasos_registro', mobiliario: 'pergamino', aplica: siempre,
  },
  {
    clave: 'marca.plantillas', hormiga: 'marca', titulo: 'Plantillas de publicación e historia',
    queRevisa: 'Si sus publicaciones se reconocen como de la misma marca.',
    queEntrega: 'Plantillas listas para publicación e historia.',
    prioridad: 'P1', peso: 2, impacto: 2, esfuerzo: 1, solucion: 'plantillas', despuesDe: ['paleta', 'logo'], mobiliario: 'marcos', aplica: siempre,
  },

  /* ───────────── Redes (24) ───────────── */
  {
    clave: 'redes.cuales', hormiga: 'redes', titulo: 'Las redes que te convienen',
    queRevisa: 'En qué redes está y en cuáles debería estar según lo que vende y a quién.',
    queEntrega: 'Recomendación de 1 a 4 redes, con el porqué de cada una.',
    prioridad: 'P0', peso: 4, impacto: 4, esfuerzo: 2, solucion: 'recomendacion_redes', mobiliario: 'tablero', aplica: siempre,
  },
  {
    clave: 'redes.contenido', hormiga: 'redes', titulo: 'Contenido',
    queRevisa: 'Qué publica, qué tan bien se ve y si invita a comprar o a escribir.',
    queEntrega: 'Siete publicaciones con imagen, texto y hashtags.',
    prioridad: 'P0', peso: 7, impacto: 5, esfuerzo: 2, solucion: 'semana1', despuesDe: ['paleta'], mobiliario: 'aro_de_luz', aplica: siempre,
  },
  {
    clave: 'redes.frecuencia', hormiga: 'redes', titulo: 'Qué tan seguido publicas',
    queRevisa: 'Cada cuánto publica y cuándo fue la última vez.',
    queEntrega: 'Calendario de tu semana 1: qué publicar cada día y a qué hora.',
    prioridad: 'P0', peso: 6, impacto: 4, esfuerzo: 2, solucion: 'semana1', principal: 'redes.contenido', mobiliario: 'calendario', aplica: siempre,
  },
  {
    clave: 'redes.perfiles', hormiga: 'redes', titulo: 'Perfiles completos',
    queRevisa: 'Si cada perfil tiene descripción, foto, portada y enlace.',
    queEntrega: 'Descripción, foto, portada y enlace listos para cada red.',
    prioridad: 'P1', peso: 4, impacto: 3, esfuerzo: 1, solucion: 'perfiles_redes', despuesDe: ['paleta', 'logo'], mobiliario: 'fotos', aplica: siempre,
  },
  {
    clave: 'redes.usuario', hormiga: 'redes', titulo: 'El mismo usuario en todas',
    queRevisa: 'Si usa el mismo nombre de usuario en todas sus redes.',
    queEntrega: 'Usuario sugerido y en qué redes parece estar libre.',
    prioridad: 'P1', peso: 1, impacto: 2, esfuerzo: 2, solucion: 'usuario_sugerido', mobiliario: 'letrero', aplica: siempre,
  },
  {
    clave: 'redes.historias', hormiga: 'redes', titulo: 'Historias y video corto',
    queRevisa: 'Si usa historias y video corto, que es lo que más se ve hoy.',
    queEntrega: 'Tres historias y dos guiones de video corto.',
    prioridad: 'P1', peso: 2, impacto: 3, esfuerzo: 3, solucion: 'historias_guiones', despuesDe: ['paleta'], mobiliario: 'claqueta', aplica: siempre,
  },

  /* ───────────── Visibilidad (24) ───────────── */
  {
    clave: 'visibilidad.ficha', hormiga: 'visibilidad', titulo: 'Tu ficha de Google',
    queRevisa: 'Si tiene ficha en Google Maps y qué tan completa está.',
    queEntrega: 'Ficha lista para copiar: descripción, categorías, horarios y servicios.',
    prioridad: 'P0', peso: 8, impacto: 5, esfuerzo: 2, solucion: 'ficha_google', mobiliario: 'mapa', aplica: siAtiendeEnZona,
  },
  {
    clave: 'visibilidad.resenas', hormiga: 'visibilidad', titulo: 'Reseñas',
    queRevisa: 'Cuántas reseñas tiene, su calificación y cuáles siguen sin respuesta.',
    queEntrega: 'Una respuesta redactada para cada reseña.',
    prioridad: 'P0', peso: 5, impacto: 4, esfuerzo: 1, solucion: 'respuestas_resenas', mobiliario: 'estrellas', aplica: siAtiendeEnZona,
  },
  {
    clave: 'visibilidad.pedir_resenas', hormiga: 'visibilidad', titulo: 'Pedir reseñas',
    queRevisa: 'Si tiene una forma fácil de pedirle reseñas a sus clientes.',
    queEntrega: 'Código QR y mensaje listo para pedir reseñas.',
    prioridad: 'P0', peso: 2, impacto: 3, esfuerzo: 1, solucion: 'qr_resenas', mobiliario: 'qr', aplica: siAtiendeEnZona,
  },
  {
    clave: 'visibilidad.datos', hormiga: 'visibilidad', titulo: 'Datos iguales en todos lados',
    queRevisa: 'Si nombre, teléfono, dirección y horario coinciden en Google, redes y página.',
    queEntrega: 'Tabla de qué corregir y en dónde.',
    prioridad: 'P0', peso: 3, impacto: 3, esfuerzo: 2, solucion: 'tabla_correcciones', mobiliario: 'letrero', aplica: siAtiendeEnZona,
  },
  {
    clave: 'visibilidad.google', hormiga: 'visibilidad', titulo: 'Apareces en Google',
    queRevisa: 'Si aparece al buscar su nombre y lo que vende (búsqueda real de hoy).',
    queEntrega: 'Las búsquedas donde te conviene aparecer y qué texto usar.',
    prioridad: 'P0', peso: 4, impacto: 4, esfuerzo: 3, solucion: 'busquedas_objetivo', mobiliario: 'binoculares', aplica: siempre,
  },
  {
    clave: 'visibilidad.asistentes', hormiga: 'visibilidad', titulo: 'Apareces en asistentes de IA',
    queRevisa: 'Si un asistente de IA lo menciona cuando alguien pregunta por lo que vende.',
    queEntrega: 'Texto y preguntas frecuentes para que los asistentes te entiendan.',
    prioridad: 'P1', peso: 2, impacto: 2, esfuerzo: 2, solucion: 'texto_asistentes', mobiliario: 'radar', aplica: siempre,
  },
  {
    clave: 'visibilidad.seo', hormiga: 'visibilidad', titulo: 'Que tu página salga en Google',
    queRevisa: 'Si el título, la descripción y la frase grande de su página dicen qué vende y dónde, como los lee Google.',
    queEntrega: 'Título, descripción, frase de portada y preguntas frecuentes listos para pegar.',
    prioridad: 'P1', peso: 2, impacto: 4, esfuerzo: 1, solucion: 'seo_pagina', despuesDe: ['landing', 'texto_asistentes'], mobiliario: 'binoculares', aplica: siempre,
  },
  {
    clave: 'visibilidad.competencia', hormiga: 'visibilidad', titulo: 'Tu competencia',
    queRevisa: 'Cómo vas contra 3 negocios de tu mismo giro (en tu ciudad si atiendes en una zona), solo con señales públicas.',
    queEntrega: 'Marcador con la misma calificación para todos, aquí te gana / aquí le ganas y tareas para alcanzarlos.',
    prioridad: 'P1', peso: 2, impacto: 3, esfuerzo: 2, solucion: 'comparativa_competencia', mobiliario: 'tablero', aplica: siempre,
  },

  /* ───────────── Infraestructura (24) ───────────── */
  {
    clave: 'infra.pagina', hormiga: 'infraestructura', titulo: 'Tu página y cómo carga en celular',
    queRevisa: 'Si tiene página, si abre rápido en celular y si se entiende qué vende.',
    queEntrega: 'Página lista y publicada, con tu confirmación.',
    prioridad: 'P0', peso: 9, impacto: 5, esfuerzo: 1, solucion: 'landing', despuesDe: ['paleta', 'textos_marca'], mobiliario: 'escaparate', aplica: siempre,
  },
  {
    clave: 'infra.cotizador', hormiga: 'infraestructura', titulo: 'Cotizador',
    queRevisa: 'Si un cliente puede pedir precio o cotización sin tener que llamar.',
    queEntrega: 'Cotizador dentro de tu página.',
    prioridad: 'P0', peso: 4, impacto: 4, esfuerzo: 1, solucion: 'landing', principal: 'infra.pagina', mobiliario: 'calculadora', aplica: siempre,
  },
  {
    clave: 'infra.whatsapp', hormiga: 'infraestructura', titulo: 'Botón de WhatsApp',
    queRevisa: 'Si desde su página o perfiles se le puede escribir por WhatsApp en un toque.',
    queEntrega: 'Botón de WhatsApp integrado en tu página.',
    prioridad: 'P0', peso: 5, impacto: 5, esfuerzo: 1, solucion: 'landing', principal: 'infra.pagina', mobiliario: 'boton_whatsapp', aplica: siempre,
  },
  {
    clave: 'infra.liga', hormiga: 'infraestructura', titulo: 'Liga única para tus perfiles',
    queRevisa: 'Si en sus perfiles tiene una sola liga que lleve a todo lo suyo.',
    queEntrega: 'Liga única con todos tus enlaces.',
    prioridad: 'P1', peso: 3, impacto: 3, esfuerzo: 1, solucion: 'liga_unica', despuesDe: ['paleta', 'landing'], mobiliario: 'cables', aplica: siempre,
  },
  {
    clave: 'infra.dominio', hormiga: 'infraestructura', titulo: 'Dominio',
    queRevisa: 'Si tiene dominio propio y a nombre de quién está.',
    queEntrega: 'Tres dominios que parecen libres para tu negocio.',
    prioridad: 'P1', peso: 3, impacto: 3, esfuerzo: 3, solucion: 'dominios', mobiliario: 'cartel_dominios', aplica: siempre,
  },

  /* ───────────── Publicidad (6) · en tres habitaciones desde la vuelta del dueño ───────────── */
  {
    clave: 'publicidad.anuncios', hormiga: 'publicidad', titulo: 'Tus anuncios hoy y dónde te conviene',
    queRevisa: 'Si tiene anuncios activos (bibliotecas públicas de anuncios) y en qué plataforma le conviene anunciarse.',
    queEntrega: 'Lo que vimos de tus anuncios y dónde te conviene empezar (los anuncios listos van en las otras dos).',
    prioridad: 'P1', peso: 2, impacto: 4, esfuerzo: 2, solucion: null, mobiliario: 'cartelera', aplica: siempre,
  },
  {
    clave: 'publicidad.meta', hormiga: 'publicidad', titulo: 'Anuncios en Facebook e Instagram',
    queRevisa: 'Si se anuncia en Facebook o Instagram y cómo se ven sus anuncios.',
    queEntrega: 'Anuncios listos para Facebook e Instagram, con imagen, texto, público y presupuesto sugeridos.',
    prioridad: 'P1', peso: 2, impacto: 4, esfuerzo: 3, solucion: 'anuncios_meta', despuesDe: ['paleta', 'landing'], mobiliario: 'fotos', aplica: siempre,
  },
  {
    clave: 'publicidad.google', hormiga: 'publicidad', titulo: 'Anuncios en Google',
    queRevisa: 'Si aparece con anuncios cuando buscan lo que vende.',
    queEntrega: 'Anuncios para las búsquedas de Google, con sus frases y un presupuesto sugerido.',
    prioridad: 'P1', peso: 2, impacto: 4, esfuerzo: 3, solucion: 'anuncios_google', despuesDe: ['landing'], mobiliario: 'letrero', aplica: siempre,
  },
];

/**
 * Habitaciones que aparecen solas cuando su túnel ya terminó lo básico (`alTerminar`): el "Trabajo personalizado"
 * de cada hormiguita. Van aparte para que quien recorre `CATALOGO` (túneles, pruebas de otros carriles) no las vea.
 */
export const CATALOGO_AL_TERMINAR: ElementoCatalogo[] = (
  [
    ['marca', 'marca.personalizado'],
    ['redes', 'redes.personalizado'],
    ['visibilidad', 'visibilidad.personalizado'],
    ['publicidad', 'publicidad.personalizado'],
    ['infraestructura', 'infra.personalizado'],
  ] as const
).map(([hormiga, clave]) => ({
  clave,
  hormiga,
  titulo: 'Trabajo personalizado',
  queRevisa: 'Lo que le pidas a esta hormiguita cuando ya terminó lo básico.',
  queEntrega: 'Lo que le pediste, hecho y listo para usar.',
  prioridad: 'P1' as const,
  // No mueve la calificación: es trabajo extra que pide el dueño.
  peso: 0,
  impacto: 3,
  esfuerzo: 1,
  solucion: 'encargo' as const,
  mobiliario: 'mesa_de_trabajo',
  aplica: siempre,
  alTerminar: true,
}));

const POR_CLAVE = new Map([...CATALOGO, ...CATALOGO_AL_TERMINAR].map((e) => [e.clave, e]));

export function elementoDe(clave: string): ElementoCatalogo | undefined {
  return POR_CLAVE.get(clave);
}

/** ¿Es una habitación que aparece al terminar el túnel (trabajo personalizado)? */
export function esAlTerminar(clave: string): boolean {
  return !!elementoDe(clave)?.alTerminar;
}

/** Lo que dice cada hormiguita cuando aparece su "Trabajo personalizado" (mensaje con `camaraId` de esa habitación). */
export const PREGUNTA_PERSONALIZADO: Record<ClaveRama, string> = {
  marca: 'Ya terminé lo básico de tu marca. ¿En qué me pongo a trabajar ahora? Pídeme lo que quieras: un volante, una tarjeta, otra versión de tu logo…',
  redes: 'Ya terminé lo básico de tus redes. ¿En qué me pongo a trabajar ahora? Pídeme lo que quieras: más publicaciones, ideas para una promoción, textos para tus historias…',
  visibilidad: 'Ya terminé lo básico para que te encuentren. ¿En qué me pongo a trabajar ahora? Pídeme lo que quieras: más respuestas a reseñas, textos para Google, preguntas frecuentes…',
  publicidad: 'Ya terminé lo básico de tus anuncios. ¿En qué me pongo a trabajar ahora? Pídeme lo que quieras: otro anuncio, una promoción para una fecha especial…',
  infraestructura: 'Ya terminé lo básico de tu página. ¿En qué me pongo a trabajar ahora? Pídeme lo que quieras: una sección nueva, otro texto, tus preguntas frecuentes…',
};

const PIDE_ALGO = /\b(haz|hazme|haces|harias|hagan|quiero|quisiera|necesito|ocupo|ayudame|me ayudas|puedes|podrias|crea|creame|disena|disename|escribe|escribeme|arma|armame|prepara|preparame|dame|ponme|genera|cambia|agrega|mejora|busca|buscame)\b/;
const NO_PIDE = /^(no|nada|ningun[ao]?|despues|luego|ahorita no|por ahora no|todavia no|asi esta bien|gracias|ok|okay|va|vale|listo|ya|si|claro|bueno|perfecto|no se|hola|buenas|buenos dias|que tal|hey|oye)\b/;
const PREGUNTA_ABIERTA = /^(que|cual|cuales|como|cuanto|cuanta|cuantos|cuantas|donde|cuando|quien|por que|para que)\b/;

/**
 * "No", "nada", "después", "gracias", "sí"… o una pregunta abierta ("¿Qué me recomiendas?"): contestar así a
 * "¿En qué me pongo a trabajar?" no es un encargo (eso lo contesta su plática). Lo demás sí se pone en obra.
 */
export function noEsEncargo(texto: string): boolean {
  const t = texto.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^[¡¿\s]+/, '');
  if (t.length < 3) return true;
  if (/\?\s*$/.test(t) && PREGUNTA_ABIERTA.test(t)) return true;
  return NO_PIDE.test(t) && !PIDE_ALGO.test(t);
}

/** Elementos que le tocan a una rama para este negocio. `conP1=false` deja solo lo imprescindible. */
export function elementosPara(hormiga: ClaveRama, perfil: PerfilParaCatalogo, conP1 = true): ElementoCatalogo[] {
  return CATALOGO.filter((e) => e.hormiga === hormiga && (conP1 || e.prioridad === 'P0') && e.aplica(perfil));
}

/** Qué rama construye cada tipo de entregable. */
export const RAMA_DE_ENTREGABLE: Record<TipoEntregable, ClaveRama> = {
  logo: 'marca', paleta: 'marca', manual_marca: 'marca', textos_marca: 'marca', pasos_registro: 'marca', plantillas: 'marca',
  recomendacion_redes: 'redes', semana1: 'redes', perfiles_redes: 'redes', usuario_sugerido: 'redes', historias_guiones: 'redes',
  ficha_google: 'visibilidad', tabla_correcciones: 'visibilidad', respuestas_resenas: 'visibilidad', qr_resenas: 'visibilidad',
  busquedas_objetivo: 'visibilidad', texto_asistentes: 'visibilidad',
  landing: 'infraestructura', liga_unica: 'infraestructura', dominios: 'infraestructura',
  anuncios: 'publicidad', anuncios_meta: 'publicidad', anuncios_google: 'publicidad',
  seo_pagina: 'visibilidad', comparativa_competencia: 'visibilidad',
  // El trabajo personalizado existe en las cinco ramas: la que lo hace es la de su habitación (`Camara.hormiga`).
  encargo: 'marca',
};

export const TITULO_ENTREGABLE: Record<TipoEntregable, string> = {
  logo: 'Tu logo', paleta: 'Tus colores y tipografías', manual_marca: 'Tu manual de marca', textos_marca: 'Tus textos de marca',
  pasos_registro: 'Cómo registrar tu marca', plantillas: 'Tus plantillas',
  recomendacion_redes: 'Las redes que te convienen', semana1: 'Tu semana 1 de redes', perfiles_redes: 'Tus perfiles listos',
  usuario_sugerido: 'Tu usuario sugerido', historias_guiones: 'Tus historias y guiones',
  ficha_google: 'Tu ficha de Google lista', tabla_correcciones: 'Qué corregir y dónde', respuestas_resenas: 'Respuestas a tus reseñas',
  qr_resenas: 'Tu QR para pedir reseñas', busquedas_objetivo: 'Dónde te conviene aparecer', texto_asistentes: 'Tu texto para asistentes de IA',
  landing: 'Tu página', liga_unica: 'Tu liga única', dominios: 'Dominios para tu negocio',
  anuncios: 'Tus anuncios listos', anuncios_meta: 'Tus anuncios para Facebook e Instagram', anuncios_google: 'Tus anuncios para Google',
  seo_pagina: 'Tus textos para subir en Google', comparativa_competencia: 'Tu competencia',
  // Se lee bien en la voz de la hormiguita y en la de la Gerenta ("Marca ya tiene lo que pediste").
  encargo: 'Lo que pediste',
};

/** Solo estos se publican en nuestro hospedaje, y solo con la confirmación final del dueño. */
export const ENTREGABLES_PUBLICABLES: TipoEntregable[] = ['landing', 'liga_unica'];
