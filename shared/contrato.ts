/**
 * CONTRATO v1 · DeskANT
 * ─────────────────────────────────────────────────────────────────────────────
 * Única fuente de verdad entre la interfaz (web y panel de Deska) y el servidor.
 *
 * REGLAS
 *  1. Este archivo SOLO lo edita el coordinador. Si te falta algo, anótalo en
 *     docs/pedidos.md y sigue trabajando con lo que hay.
 *  2. Los eventos llevan la entidad COMPLETA (se guarda por id, nunca se parcha).
 *  3. Las rutas propias vienen relativas y empiezan con "/" (p. ej. "/f/abc/logo.png").
 *     La interfaz las convierte con `urlPropia()` de web/src/estado. Las externas
 *     vienen completas con https.
 *  4. Todo texto que ve el dueño va en español de México, de tú, sin tecnicismos.
 */

export const VERSION_CONTRATO = 1;

/* ═══════════════════════════ Elenco ═══════════════════════════ */

export const HORMIGAS = ['gerenta', 'marca', 'redes', 'visibilidad', 'publicidad', 'infraestructura'] as const;
export type ClaveHormiga = (typeof HORMIGAS)[number];

/** Las cinco que tienen túnel. La Gerenta vive en la superficie. */
export const RAMAS = ['marca', 'redes', 'visibilidad', 'publicidad', 'infraestructura'] as const;
export type ClaveRama = (typeof RAMAS)[number];

export interface FichaHormiga {
  clave: ClaveHormiga;
  /** Nombre corto para dock y encabezados. */
  nombre: string;
  /** Cómo se anuncia al llamarla: "Llamando a la hormiguita de {area}…". */
  area: string;
  accesorio: string;
  /** Color de acento (documento visual §3). */
  color: string;
}

export const ELENCO: Record<ClaveHormiga, FichaHormiga> = {
  gerenta: { clave: 'gerenta', nombre: 'Gerenta', area: 'Gerencia general', accesorio: 'Casco amarillo de obra y portapapeles', color: '#F59E0B' },
  marca: { clave: 'marca', nombre: 'Marca', area: 'Marca', accesorio: 'Boina de artista y pincel', color: '#EC4899' },
  redes: { clave: 'redes', nombre: 'Redes', area: 'Redes sociales', accesorio: 'Audífonos y cámara o celular', color: '#8B5CF6' },
  visibilidad: { clave: 'visibilidad', nombre: 'Visibilidad', area: 'Visibilidad', accesorio: 'Sombrerito de exploradora y binoculares', color: '#0EA5E9' },
  publicidad: { clave: 'publicidad', nombre: 'Publicidad', area: 'Publicidad', accesorio: 'Visera y megáfono', color: '#F97316' },
  infraestructura: { clave: 'infraestructura', nombre: 'Infraestructura', area: 'Infraestructura digital', accesorio: 'Chaleco reflejante y llave inglesa', color: '#10B981' },
};

/* ═══════════════════════════ Estados ═══════════════════════════ */

/** verde = bien · amarillo = existe pero flojo · rojo = falta o hay riesgo · gris = no se pudo leer (falta tu captura). */
export type Semaforo = 'verde' | 'amarillo' | 'rojo' | 'gris';

/** Estados de cámara del documento visual §4B. */
export type EstadoCamara =
  | 'por_revisar'
  | 'revisando'
  | 'semaforo'
  | 'construyendo'
  | 'esperando_visto_bueno'
  | 'listo'
  | 'omitido';

/** Estados del dock (documento visual §2.3). */
export type EstadoHormiga = 'trabajando' | 'te_necesita' | 'listo_para_ver' | 'termino';

/**
 * Etapa del recorrido en el servidor (vuelta del dueño: las hormiguitas trabajan desde el principio):
 *  platica     → la Gerenta abre: lista de lo encontrado con "Continuar", lo visto en su página y a lo más 2
 *                preguntas. YA PUEDE HABER hormiguitas llamadas (`Hormiga.activada = true`) con su túnel abierto
 *                y revisando "detrás", aunque el dueño todavía no las vea. Sus soluciones NO se construyen
 *                todavía: esperan a que cierre la apertura (así salen con todo lo que el dueño confirmó).
 *  llamado     → la Gerenta cerró la apertura y llama/presenta al equipo (momentáneo). La interfaz presenta a
 *                las hormiguitas de una en una, en el `orden` en que fueron llamadas.
 *  trabajando  → revisión y soluciones en paralelo; la Gerenta sigue disponible como ayuda en todo momento.
 *  resumen     → lo principal ya terminó y se armó el resumen. NO es el final: se puede seguir pidiendo,
 *                rehaciendo, dando por terminadas habitaciones y activando hormiguitas (todo sigue vivo).
 * La escena 0 es de la interfaz: todavía no existe el negocio.
 */
export type Etapa = 'platica' | 'llamado' | 'trabajando' | 'resumen';

export type Prioridad = 'P0' | 'P1';

/* ═══════════════════════════ Negocio ═══════════════════════════ */

export type TipoNegocio = 'fisico' | 'en_linea' | 'mixto';
export type TipoCliente = 'personas' | 'empresas' | 'ambos';

export interface Negocio {
  /** Id secreto: quien tiene la liga, entra. No se muestra ni se comparte. */
  id: string;
  /** Nombre público corto para direcciones: /s/<slug>. */
  slug: string | null;
  nombre: string | null;
  frase: string;
  giro: string | null;
  tipo: TipoNegocio | null;
  cliente: TipoCliente | null;
  ciudad: string | null;
  whatsapp: string | null;
  etapa: Etapa;
  creadoEn: string;
  /**
   * Próxima revisión que programó el dueño (fecha "AAAA-MM-DD"). null o ausente = sin programar.
   * Se cambia con POST /api/negocios/:id/seguimiento. (Los negocios guardados antes no traen el campo.)
   */
  proximaRevision?: string | null;
}

export interface Puntaje {
  /** 0–100 al terminar la revisión. null mientras no termina. */
  antes: number | null;
  /** 0–100 hoy: sube cada vez que el dueño aprueba, descarga o publica. */
  ahora: number | null;
  desglose: DesgloseRama[];
  /** Cámaras en gris (no cuentan para la calificación). */
  faltaRevisar: number;
}

export interface DesgloseRama {
  hormiga: ClaveRama;
  antes: number | null;
  ahora: number | null;
}

/** Píldora guía de la Gerenta. La calcula el servidor con reglas, sin IA. */
export interface Guia {
  texto: string;
  /** Texto del botón, p. ej. "Ver con Redes". Sin botón si es null. */
  boton: string | null;
  destino: DestinoGuia | null;
}

export type DestinoGuia =
  | { tipo: 'hormiga'; hormiga: ClaveHormiga; camaraId?: string | null }
  | { tipo: 'resumen' };

/* ═══════════════════════════ Activos (lo que tiene en internet) ═══════════════════════════ */

export type TipoActivo =
  | 'sitio'
  | 'instagram'
  | 'facebook'
  | 'tiktok'
  | 'youtube'
  | 'linkedin'
  | 'x'
  | 'pinterest'
  | 'whatsapp'
  | 'google_maps'
  | 'marketplace'
  | 'otro';

export interface Activo {
  id: string;
  tipo: TipoActivo;
  url: string;
  /** dueno = lo pegó el dueño · encontrado = lo halló la Gerenta en internet. */
  origen: 'dueno' | 'encontrado';
  /** Solo se revisa lo confirmado con "si". Lo que pega el dueño nace en "si". */
  confirmado: 'pendiente' | 'si' | 'no';
  titulo: string | null;
  descripcion: string | null;
  imagenUrl: string | null;
}

/* ═══════════════════════════ Archivos ═══════════════════════════ */

export interface ArchivoRef {
  id: string;
  nombre: string;
  mime: string;
  /** Bytes. */
  peso: number;
  /** Ruta propia: "/f/<id>/<nombre>". */
  url: string;
}

/* ═══════════════════════════ Plática ═══════════════════════════ */

export interface BotonRapido {
  /** Lo que se manda al servidor en `boton`. */
  valor: string;
  /** Lo que se ve y se manda como texto del dueño. */
  texto: string;
}

/**
 * Renglón de la lista "¿Es tuyo?" de la Gerenta. La interfaz dibuja TODAS las tarjetas de un mensaje como UNA
 * lista con renglones y un solo botón "Continuar" (acuerdo A de la vuelta del dueño):
 *   - renglón marcado     → confirmarActivo(…, 'si')
 *   - rechazado a propósito → confirmarActivo(…, 'no')
 *   - sin tocar           → no se manda nada (se queda 'pendiente' y no se usa)
 *   - y al final, en el hilo de la Gerenta: { texto: 'Continuar', boton: BOTON_CONTINUAR } (no se espera a nadie).
 * Contestar tarjeta por tarjeta, como antes, sigue funcionando.
 */
export interface TarjetaVerificacion {
  /** Id del activo. En una tarjeta de DATO (ver `dato`) empieza con "dato-" y no hay activo detrás. */
  activoId: string;
  tipo: TipoActivo;
  titulo: string;
  url: string;
  descripcion: string | null;
  imagenUrl: string | null;
  estado: 'pendiente' | 'si' | 'no';
  /** Viene ya marcada: está enlazada desde una página que el dueño ya confirmó. Ausente = false. */
  marcada?: boolean;
  /** De dónde salió, para el dueño: "Lo vi en tu página". Ausente o null = lo encontró la Gerenta buscando. */
  origen?: string | null;
  /**
   * Tarjeta de un dato que no es un enlace (lo leído en su página): teléfono, WhatsApp, correo, dirección u
   * horario. `titulo` trae el dato tal cual ("222 123 4567"); `url` puede ser "tel:…", "mailto:…" o "".
   * Se contesta igual que las demás (POST …/activos/:activoId con su `activoId` "dato-…"): la respuesta queda en
   * `estado` de esta misma tarjeta (evento `mensaje.guardado`) y la Gerenta la lee de ahí.
   */
  dato?: TipoDato | null;
}

/** Datos que se confirman con una tarjeta sin activo detrás (ver `TarjetaVerificacion.dato`). */
export type TipoDato = 'telefono' | 'whatsapp' | 'correo' | 'direccion' | 'horario';

/** Valor del botón "Continuar" de la lista de confirmación (va en `EnvioMensaje.boton` al hilo de la Gerenta). */
export const BOTON_CONTINUAR = 'identidad_continuar';

/** Un renglón que el dueño tocó en la lista: marcado ('si') o rechazado a propósito ('no'). */
export interface RespuestaLista {
  activoId: string;
  confirmado: 'si' | 'no';
}

/** Algo que la hormiguita necesita del dueño. Siempre se puede dejar para después. */
export interface PeticionDueno {
  tipo: 'captura' | 'foto' | 'archivo' | 'dato';
  /** "Mándame una captura de tu perfil de Instagram". */
  texto: string;
}

export interface MensajeVisible {
  id: string;
  /** Un hilo por hormiguita: memoria independiente. */
  hilo: ClaveHormiga;
  autor: 'dueno' | 'hormiga';
  /** Texto simple con saltos de línea. Sin formato especial. */
  texto: string;
  /** Respuestas rápidas. Solo valen mientras sea el último mensaje del hilo. */
  botones: BotonRapido[];
  /** "Encontré esto en internet, ¿es tu negocio?" */
  tarjetas: TarjetaVerificacion[];
  adjuntos: ArchivoRef[];
  pide: PeticionDueno | null;
  /** Si el mensaje habla de una cámara en particular. */
  camaraId: string | null;
  creadoEn: string;
  /** Solo en mensajes del dueño: `valor` del botón rápido que tocó (p. ej. BOTON_CONTINUAR). Ausente = escribió. */
  boton?: string | null;
  /**
   * Es la presentación de la hormiguita (acuerdo B): el primer mensaje de su hilo, dos frases (qué hace y qué
   * pedirle) y a lo más una pregunta con `botones` (siempre con una salida tipo "Después"). Ausente = false.
   */
  presentacion?: boolean;
}

/* ═══════════════════════════ Hormigas y cámaras ═══════════════════════════ */

export interface Hormiga {
  clave: ClaveHormiga;
  /** null = la Gerenta aún no decide · true = llamada · false = hoy no entra. */
  activada: boolean | null;
  /** Por qué entra o por qué no: "Hoy no llamamos a Visibilidad porque vendes 100% en línea". */
  motivo: string | null;
  /** null si no está activada. */
  estado: EstadoHormiga | null;
  /** 0–1 de su ramal completo. */
  progreso: number | null;
  /** Frase viva de 3 a 5 palabras de lo que hace ahora. */
  etiqueta: string | null;
  /** Orden en que fue llamada (0, 1, 2…). Define su nivel en el hormiguero. */
  orden: number | null;
}

export interface Camara {
  id: string;
  hormiga: ClaveRama;
  /** Clave del catálogo (shared/catalogo.ts), p. ej. "marca.logo". */
  clave: string;
  titulo: string;
  estado: EstadoCamara;
  /** null hasta que se revisa. */
  semaforo: Semaforo | null;
  /** Una o dos frases claras de por qué ese color. */
  porque: string | null;
  /** Micro-etiqueta viva de 3 a 5 palabras: "Midiendo tu página…". */
  etiqueta: string | null;
  /** 0–1 mientras revisa o construye. */
  progreso: number | null;
  /** Posición dentro del túnel (0 = la más cercana al túnel central). */
  orden: number;
  /** 1, 2, 3… qué conviene resolver primero. null si ya está bien o no aplica. */
  ordenAtaque: number | null;
  prioridad: Prioridad;
  /** Solución de esta cámara. Varias cámaras pueden compartir una (p. ej. la landing). */
  entregableId: string | null;
  /** Si está detenida esperando algo del dueño. */
  necesita: PeticionDueno | null;
  /**
   * El dueño la dio por terminada con su estrella sin aprobar una solución (acción `finalizar`): está en `listo`
   * pero no cuenta como resuelta en la calificación (se queda con el color de su semáforo). Ausente = false.
   */
  finalizada?: boolean;
}

/* ═══════════════════════════ Tareas del dueño (acuerdo D) ═══════════════════════════ */

/** pendiente → el dueño todavía no decide · hecha → "Ya lo hice" · descartada → "No lo quiero" · despues → "Después". */
export type EstadoTarea = 'pendiente' | 'hecha' | 'descartada' | 'despues';

/**
 * Algo que le toca hacer al dueño, dentro de su habitación ("Abre tu cuenta de TikTok"). Nada se descarga como
 * nota: las recomendaciones son tareas. Las constructoras las entregan junto con su solución.
 * Una habitación con tareas `pendiente` no se da por terminada sola; `despues` la deja en espera (no detiene al
 * equipo) y la guía lo recuerda sin insistir.
 */
export interface Tarea {
  id: string;
  camaraId: string;
  hormiga: ClaveRama;
  /** "Abre tu cuenta de TikTok". */
  titulo: string;
  /** Una o dos frases: para qué y cómo. */
  detalle: string | null;
  /** Para dibujar su ícono. */
  red: TipoActivo | null;
  /** Qué se le pide al marcarla hecha: su usuario o enlace ('enlace') o una respuesta corta ('texto'). */
  pide: 'enlace' | 'texto' | null;
  estado: EstadoTarea;
  /** Lo que escribió al marcarla hecha ("@dulcelupita"). */
  respuesta: string | null;
  actualizadaEn: string;
  /**
   * Con `pide: 'texto'`: al marcarla hecha con su dato, la solución de su habitación se rehace sola con ese dato
   * (p. ej. "Pásame tus precios" → su página con precios, otra vez "¿Te gusta?"). Ausente = false: el dato solo
   * queda dicho en la plática de su hormiguita.
   */
  rehacer?: boolean;
}

/** Cuerpo de POST /api/negocios/:id/tareas/:tareaId. */
export interface CambioTarea {
  estado: EstadoTarea;
  /** Su usuario, enlace o respuesta corta (solo con `hecha`). */
  respuesta?: string | null;
}

/* ═══════════════════════════ Hallazgos y evidencia ═══════════════════════════ */

export type TipoEvidencia = 'enlace' | 'captura' | 'dato_del_dueno' | 'medicion';

export interface Evidencia {
  id: string;
  tipo: TipoEvidencia;
  /** De dónde salió, en palabras: "Instagram", "Google Maps", "Tú nos lo dijiste". */
  fuente: string;
  /** Enlace externo para abrir la fuente. */
  url: string | null;
  /** Frase o dato exacto que se leyó ahí. */
  cita: string | null;
  /** Captura o archivo propio ("/f/..."). */
  archivoUrl: string | null;
  tomadoEn: string;
}

/** Sin evidencia no hay hallazgo: el servidor lo rechaza. */
export interface Hallazgo {
  id: string;
  camaraId: string;
  resumen: string;
  detalle: string | null;
  semaforo: Semaforo;
  evidencias: Evidencia[];
  creadoEn: string;
}

/* ═══════════════════════════ Entregables (la solución ya hecha) ═══════════════════════════ */

export type TipoEntregable =
  // Marca
  | 'logo'
  | 'paleta'
  | 'manual_marca'
  | 'textos_marca'
  | 'pasos_registro'
  | 'plantillas'
  // Redes
  | 'recomendacion_redes'
  | 'semana1'
  | 'perfiles_redes'
  | 'usuario_sugerido'
  | 'historias_guiones'
  // Visibilidad
  | 'ficha_google'
  | 'tabla_correcciones'
  | 'respuestas_resenas'
  | 'qr_resenas'
  | 'busquedas_objetivo'
  | 'texto_asistentes'
  // Infraestructura
  | 'landing'
  | 'liga_unica'
  | 'dominios'
  // Publicidad
  | 'anuncios'
  // Vuelta del dueño (habitaciones nuevas del acuerdo G; entran al catálogo cuando exista su constructora)
  /** Anuncios para Facebook e Instagram (`publicidad.meta`). */
  | 'anuncios_meta'
  /** Anuncios para las búsquedas de Google (`publicidad.google`). */
  | 'anuncios_google'
  /** Títulos, descripciones y preguntas frecuentes para subir en Google (`visibilidad.seo`). */
  | 'seo_pagina'
  /** Tu competencia: señales públicas con fuente y "aquí te gana / aquí le ganas" (`visibilidad.competencia`). */
  | 'comparativa_competencia'
  /** Trabajo personalizado: lo que el dueño le pide a una hormiguita cuando ya terminó lo básico (`<rama>.personalizado`). */
  | 'encargo';

/**
 * pendiente → construyendo → en_revision (la Inspectora) → listo (espera al dueño)
 *   → aprobado → publicado (solo la landing y la liga).  descartado = versión rehecha.
 */
export type EstadoEntregable =
  | 'pendiente'
  | 'construyendo'
  | 'en_revision'
  | 'listo'
  | 'aprobado'
  | 'publicado'
  | 'descartado';

/**
 * Vista previa genérica: la interfaz dibuja CUALQUIER entregable con estos bloques,
 * sin conocer su tipo. Las constructoras arman la lista; el orden es el orden de lectura.
 */
export type BloqueVista =
  | { tipo: 'texto'; titulo?: string; texto: string; copiable?: boolean }
  | { tipo: 'aviso'; tono: 'info' | 'riesgo' | 'bien'; texto: string }
  | { tipo: 'imagen'; titulo?: string; url: string; alt: string; fondo?: 'claro' | 'oscuro' | 'cuadros' }
  | { tipo: 'galeria'; titulo?: string; imagenes: { url: string; alt: string; pie?: string; fondo?: 'claro' | 'oscuro' | 'cuadros' }[] }
  | { tipo: 'opciones'; pregunta: string; opciones: { id: string; titulo: string; descripcion?: string; imagenUrl?: string }[]; elegida: string | null }
  | { tipo: 'paleta'; titulo?: string; colores: { nombre: string; hex: string; uso?: string }[] }
  | { tipo: 'tipografias'; titulo?: string; fuentes: { rol: string; familia: string; muestra: string; archivoUrl?: string }[] }
  | { tipo: 'publicaciones'; titulo?: string; publicaciones: PublicacionVista[] }
  | { tipo: 'calendario'; titulo?: string; dias: { dia: string; fecha?: string; red: string; titulo: string; hora?: string }[] }
  | { tipo: 'guion'; titulo: string; duracion?: string; escenas: { momento: string; seVe: string; seDice: string }[] }
  | { tipo: 'tabla'; titulo?: string; columnas: string[]; filas: string[][] }
  | { tipo: 'pasos'; titulo?: string; pasos: { titulo: string; detalle?: string; enlace?: { texto: string; url: string } }[] }
  | { tipo: 'campos'; titulo?: string; campos: { etiqueta: string; valor: string; copiable?: boolean }[] }
  | { tipo: 'resenas'; titulo?: string; resenas: { autor: string; estrellas: number | null; texto: string; fecha?: string; respuesta: string; fuenteUrl?: string }[] }
  | { tipo: 'qr'; titulo?: string; imagenUrl: string; destino: string; mensaje?: string }
  | { tipo: 'sitio'; titulo?: string; url: string; alto?: number }
  | { tipo: 'anuncio'; plataforma: string; imagenUrl?: string; titular: string; texto: string; boton?: string; publico?: string; presupuesto?: string }
  | { tipo: 'archivo'; titulo?: string; archivo: ArchivoRef; vistaUrl?: string }
  | { tipo: 'enlace'; texto: string; url: string };

export interface PublicacionVista {
  dia: string;
  red: string;
  hora?: string;
  imagenUrl?: string;
  texto: string;
  hashtags: string[];
  formato?: 'cuadrado' | 'vertical' | 'historia';
}

export interface Entregable {
  id: string;
  /** Cámara principal. Otras cámaras pueden apuntar aquí con su `entregableId`. */
  camaraId: string;
  hormiga: ClaveRama;
  tipo: TipoEntregable;
  titulo: string;
  estado: EstadoEntregable;
  /** Número de la versión vigente (1, 2, 3…). 0 si aún no hay ninguna. */
  version: number;
  /** Vista previa de la versión vigente. */
  vista: BloqueVista[];
  /** Archivos descargables de la versión vigente. */
  archivos: ArchivoRef[];
  /** Miniatura para la cámara encendida ("/f/..."). */
  miniaturaUrl: string | null;
  salidas: {
    descargar: boolean;
    /** no = no aplica · pronto = se ve "muy pronto" · publicar = lo publicamos en nuestro hospedaje con su confirmación. */
    conectar: 'no' | 'pronto' | 'publicar';
  };
  /** Dirección pública si ya se publicó ("/s/<slug>"). */
  publicadoUrl: string | null;
  /** Ya lo descargó al menos una vez. */
  descargado: boolean;
  versiones: { numero: number; creadoEn: string; comentarioDueno: string | null }[];
  actualizadoEn: string;
}

export type AccionEntregable =
  | { accion: 'me_gusta' }
  | { accion: 'hazlo_de_nuevo'; comentario?: string }
  | { accion: 'elegir'; opcion: string }
  | { accion: 'despues' }
  | { accion: 'retomar' }
  | { accion: 'descargado' }
  /** Confirmación final del dueño. Sin esta acción nada se publica. */
  | { accion: 'publicar' };

/**
 * omitir    → "Después" (si la hormiguita le pidió algo, solo salta esa petición).
 * retomar   → la regresa (también deshace un `finalizar`).
 * finalizar → "Dar por terminada" con su estrella (acuerdo C): la habitación pasa a `listo`. Vale desde
 *             `semaforo`, `esperando_visto_bueno`, `omitido` y mientras se revisa; si tiene una solución lista
 *             para ver, equivale a "Me gusta". No cambia el color del semáforo ni infla la calificación.
 *             Mientras se construye su solución contesta 409 ("todavía la estoy armando").
 */
export type AccionCamara = { accion: 'omitir' } | { accion: 'retomar' } | { accion: 'finalizar' };

/* ═══════════════════════════ Resumen ═══════════════════════════ */

export type TipoAlerta =
  | 'marca_parecida'
  | 'usuario_ocupado'
  | 'dominio_ocupado'
  | 'cuenta_ajena'
  | 'resena_sin_responder'
  | 'datos_distintos';

export interface Alerta {
  id: string;
  tipo: TipoAlerta;
  titulo: string;
  texto: string;
  fuenteUrl: string | null;
  camaraId: string | null;
}

export interface Competidor {
  id: string;
  nombre: string;
  url: string | null;
  descripcion: string;
  /** Comparación corta, aspecto por aspecto. Solo con datos públicos y su fuente. */
  comparativa: { aspecto: string; ellos: string; tu: string }[];
  fuenteUrl: string;
}

/** Lista "Esto lo ve un asesor de Punto Empresarios". */
export interface AsesorItem {
  id: string;
  tema: string;
  nota: string;
}

export interface CierreResumen {
  /** Palabras de la Gerenta al cerrar. */
  texto: string;
  contactoAsesor: { texto: string; url: string } | null;
  generadoEn: string;
}

/* ═══════════════════════════ Estado completo ═══════════════════════════ */

/** Foto completa de un negocio. La interfaz se arma con esto + los eventos. */
export interface EstadoNegocio {
  negocio: Negocio;
  puntaje: Puntaje;
  guia: Guia | null;
  /** Siempre las 6, en el orden de HORMIGAS. */
  hormigas: Hormiga[];
  camaras: Camara[];
  hallazgos: Hallazgo[];
  entregables: Entregable[];
  mensajes: MensajeVisible[];
  /** Frase viva por hilo mientras la hormiguita piensa o busca. null = en silencio. */
  actividad: Partial<Record<ClaveHormiga, string | null>>;
  activos: Activo[];
  alertas: Alerta[];
  competidores: Competidor[];
  asesor: AsesorItem[];
  cierre: CierreResumen | null;
  /**
   * Tareas del dueño, de todas las habitaciones (acuerdo D). Siempre viene: los negocios guardados antes de la
   * vuelta del dueño no la traen en la base, pero el núcleo, el cliente y el reductor la completan con `[]`
   * (`normalizarEstado` de shared/reductor.ts).
   */
  tareas: Tarea[];
  /** Id del último evento ya incluido en esta foto. */
  ultimoEvento: number;
}

/* ═══════════════════════════ Eventos ═══════════════════════════ */

interface Ev<T extends string, D> {
  /** Creciente. Úsalo en `desde`. */
  id: number;
  tipo: T;
  datos: D;
  creadoEn: string;
}

export type Evento =
  | Ev<'negocio.actualizado', Negocio>
  | Ev<'puntaje.actualizado', Puntaje>
  | Ev<'guia.actualizada', Guia>
  | Ev<'mensaje.guardado', MensajeVisible>
  | Ev<'hilo.actividad', { hilo: ClaveHormiga; texto: string | null }>
  | Ev<'activo.guardado', Activo>
  /** ¡fum! La hormiguita aparece junto a la entrada. */
  | Ev<'hormiga.llamada', Hormiga>
  /** Hoy no entra; `motivo` lo explica. El dueño puede activarla. */
  | Ev<'hormiga.descartada', Hormiga>
  | Ev<'hormiga.estado', Hormiga>
  /** ¡pum! Se abre su ramal con una cámara por elemento. */
  | Ev<'tunel.creado', { hormiga: ClaveRama; camaras: Camara[] }>
  | Ev<'camara.estado', Camara>
  | Ev<'hallazgo.guardado', Hallazgo>
  /** Cualquier cambio del entregable. */
  | Ev<'entregable.guardado', Entregable>
  /** Quedó listo para que el dueño lo vea: globito "¿Te gusta?". */
  | Ev<'entregable.listo', Entregable>
  /** Ya hay miniatura para la cámara encendida. */
  | Ev<'entregable.miniatura', Entregable>
  | Ev<'alerta.creada', Alerta>
  | Ev<'competidor.guardado', Competidor>
  | Ev<'asesor.anotado', AsesorItem>
  | Ev<'resumen.listo', CierreResumen>
  /** Una tarea del dueño, nueva o cambiada (entidad completa). */
  | Ev<'tarea.guardada', Tarea>
  /** Aviso suave para el dueño (nunca un modal). */
  | Ev<'aviso', { tono: 'info' | 'problema'; texto: string; hormiga: ClaveHormiga | null; camaraId: string | null }>;

export type TipoEvento = Evento['tipo'];
export type DatosEvento<T extends TipoEvento> = Extract<Evento, { tipo: T }>['datos'];

/* ═══════════════════════════ API ═══════════════════════════ */

/**
 * Rutas (todas responden JSON y aceptan cualquier origen):
 *
 *  POST /api/negocios                              { frase, enlaces? }            → { id, estado }
 *  GET  /api/negocios/:id                                                         → EstadoNegocio
 *  GET  /api/negocios/:id/eventos?desde=n                                         → { eventos, ultimo }
 *  POST /api/negocios/:id/mensajes                 EnvioMensaje                   → { mensaje }
 *  POST /api/negocios/:id/activos/:activoId        { confirmado: 'si' | 'no', turno?: false } → { ok }
 *        `turno: false` = la lista con "Continuar": no despierta a la Gerenta (la despierta el "Continuar").
 *  POST /api/negocios/:id/lista                    { respuestas: RespuestaLista[], continuar?: false } → { mensaje }
 *        El "Continuar" de la lista en UNA llamada: contesta los renglones tocados y deja el "Continuar" en el
 *        hilo de la Gerenta (con `continuar: false`, solo contesta y `mensaje` viene null).
 *  POST /api/negocios/:id/archivos                 multipart: archivo, nombre     → ArchivoRef
 *  POST /api/negocios/:id/hormigas/:clave/activar                                 → { ok }
 *  POST /api/negocios/:id/entregables/:eid/accion  AccionEntregable               → { ok }
 *  POST /api/negocios/:id/camaras/:cid/accion      AccionCamara                   → { ok }
 *  POST /api/negocios/:id/tareas/:tareaId          CambioTarea                    → { ok }
 *  POST /api/negocios/:id/seguimiento              { proximaRevision: 'AAAA-MM-DD' | null } → { ok }
 *  POST /api/negocios/:id/resumen                                                 → { ok }
 *  GET  /api/negocios/:id/paquete                                                 → Paquete
 *  GET  /api/salud                                                                → Salud
 *
 *  Públicas (sin id secreto):
 *  GET  /f/:archivoId/:nombre      archivo (caché larga)
 *  GET  /s/:slug                   landing publicada
 *  GET  /s/borrador/:ficha         borrador privado de la landing (para la vista previa)
 *  GET  /l/:slug                   liga única
 *
 * Errores: estado HTTP 4xx/5xx con { error: { codigo, mensaje } }; `mensaje` ya viene
 * en español llano y se le puede mostrar al dueño.
 */

export interface EnvioMensaje {
  hilo: ClaveHormiga;
  texto: string;
  /** `valor` del botón rápido que tocó, si tocó uno. */
  boton?: string;
  /** Ids de archivos ya subidos. */
  adjuntos?: string[];
  camaraId?: string | null;
}

export interface Paquete {
  /** Nombre sugerido del ZIP, sin extensión. */
  nombre: string;
  /** `ruta` = carpeta/archivo dentro del ZIP. El ZIP se arma en el navegador. */
  archivos: { ruta: string; url: string; peso: number }[];
}

export interface Salud {
  ok: boolean;
  version: string;
  ia: 'real' | 'simulada';
  datos: 'postgres' | 'local';
  hora: string;
}

export interface ErrorApi {
  error: { codigo: string; mensaje: string };
}

/** Lo implementan el cliente HTTP real y el simulado (web/src/estado). */
export interface ClienteApi {
  crearNegocio(e: { frase: string; enlaces?: string[] }): Promise<{ id: string; estado: EstadoNegocio }>;
  leerEstado(id: string): Promise<EstadoNegocio>;
  leerEventos(id: string, desde: number): Promise<{ eventos: Evento[]; ultimo: number }>;
  enviarMensaje(id: string, m: EnvioMensaje): Promise<{ mensaje: MensajeVisible }>;
  /** `o.turno = false`: parte de la lista con "Continuar" (no despierta a la Gerenta en cada renglón). */
  confirmarActivo(id: string, activoId: string, confirmado: 'si' | 'no', o?: { turno?: boolean }): Promise<void>;
  /** El "Continuar" de la lista: los renglones tocados y el "Continuar" de la Gerenta, en una sola llamada. */
  continuarLista(id: string, respuestas: RespuestaLista[]): Promise<{ mensaje: MensajeVisible | null }>;
  subirArchivo(id: string, archivo: Blob, nombre: string): Promise<ArchivoRef>;
  activarHormiga(id: string, hormiga: ClaveRama): Promise<void>;
  accionEntregable(id: string, entregableId: string, a: AccionEntregable): Promise<void>;
  accionCamara(id: string, camaraId: string, a: AccionCamara): Promise<void>;
  /** "Ya lo hice" (con su usuario o enlace si la tarea lo `pide`) · "No lo quiero" · "Después". */
  cambiarTarea(id: string, tareaId: string, c: CambioTarea): Promise<void>;
  /** Programa (o quita, con null) la próxima revisión: "AAAA-MM-DD". */
  programarRevision(id: string, fecha: string | null): Promise<void>;
  pedirResumen(id: string): Promise<void>;
  leerPaquete(id: string): Promise<Paquete>;
}

/* ═══════════════════════════ Utilidades compartidas ═══════════════════════════ */

export const TEXTO_SEMAFORO: Record<Semaforo, string> = {
  verde: 'Bien',
  amarillo: 'Mejorable',
  rojo: 'Falta',
  gris: 'Falta tu captura',
};

export const TEXTO_ESTADO_CAMARA: Record<EstadoCamara, string> = {
  por_revisar: 'Por revisar',
  revisando: 'Revisando',
  semaforo: 'Revisado',
  construyendo: 'Construyendo',
  esperando_visto_bueno: 'Esperando tu visto bueno',
  // Vuelta del dueño: lo que ya quedó se dice "Terminada" (con su estrella), como lo pidió.
  listo: 'Terminada',
  omitido: 'Después',
};

export const TEXTO_ESTADO_TAREA: Record<EstadoTarea, string> = {
  pendiente: 'Por hacer',
  hecha: 'Ya lo hice',
  descartada: 'No lo quiero',
  despues: 'Para después',
};

export const TEXTO_ESTADO_HORMIGA: Record<EstadoHormiga, string> = {
  trabajando: 'Trabajando',
  te_necesita: 'Te necesita',
  listo_para_ver: 'Listo para ver',
  termino: 'Terminó todo',
};

export function esRama(clave: string): clave is ClaveRama {
  return (RAMAS as readonly string[]).includes(clave);
}

export function esHormiga(clave: string): clave is ClaveHormiga {
  return (HORMIGAS as readonly string[]).includes(clave);
}
