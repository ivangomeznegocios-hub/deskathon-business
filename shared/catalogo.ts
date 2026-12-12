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

  /* ───────────── Publicidad (6) ───────────── */
  {
    clave: 'publicidad.anuncios', hormiga: 'publicidad', titulo: 'Anuncios y dónde te conviene anunciarte',
    queRevisa: 'Si tiene anuncios activos (bibliotecas públicas de anuncios) y en qué plataforma le conviene.',
    queEntrega: 'Anuncios listos con imagen, texto, público y presupuesto sugeridos.',
    prioridad: 'P1', peso: 6, impacto: 4, esfuerzo: 3, solucion: 'anuncios', despuesDe: ['paleta', 'landing'], mobiliario: 'cartelera', aplica: siempre,
  },
];

const POR_CLAVE = new Map(CATALOGO.map((e) => [e.clave, e]));

export function elementoDe(clave: string): ElementoCatalogo | undefined {
  return POR_CLAVE.get(clave);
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
  anuncios: 'publicidad',
};

export const TITULO_ENTREGABLE: Record<TipoEntregable, string> = {
  logo: 'Tu logo', paleta: 'Tus colores y tipografías', manual_marca: 'Tu manual de marca', textos_marca: 'Tus textos de marca',
  pasos_registro: 'Cómo registrar tu marca', plantillas: 'Tus plantillas',
  recomendacion_redes: 'Las redes que te convienen', semana1: 'Tu semana 1 de redes', perfiles_redes: 'Tus perfiles listos',
  usuario_sugerido: 'Tu usuario sugerido', historias_guiones: 'Tus historias y guiones',
  ficha_google: 'Tu ficha de Google lista', tabla_correcciones: 'Qué corregir y dónde', respuestas_resenas: 'Respuestas a tus reseñas',
  qr_resenas: 'Tu QR para pedir reseñas', busquedas_objetivo: 'Dónde te conviene aparecer', texto_asistentes: 'Tu texto para asistentes de IA',
  landing: 'Tu página', liga_unica: 'Tu liga única', dominios: 'Dominios para tu negocio',
  anuncios: 'Tus anuncios listos',
};

/** Solo estos se publican en nuestro hospedaje, y solo con la confirmación final del dueño. */
export const ENTREGABLES_PUBLICABLES: TipoEntregable[] = ['landing', 'liga_unica'];
