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
 * Etapa del recorrido en el servidor:
 *  platica     → la Gerenta platica y busca (escena 1)
 *  llamado     → ya decidió a quién llama (escenas 2 y 3)
 *  trabajando  → revisión y soluciones en paralelo (escenas 4 y 5)
 *  resumen     → lo principal ya terminó; se sugiere el resumen (escena 6)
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

export interface TarjetaVerificacion {
  activoId: string;
  tipo: TipoActivo;
  titulo: string;
  url: string;
  descripcion: string | null;
  imagenUrl: string | null;
  estado: 'pendiente' | 'si' | 'no';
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
  | 'anuncios';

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

export type AccionCamara = { accion: 'omitir' } | { accion: 'retomar' };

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
 *  POST /api/negocios/:id/activos/:activoId        { confirmado: 'si' | 'no' }    → { ok }
 *  POST /api/negocios/:id/archivos                 multipart: archivo, nombre     → ArchivoRef
 *  POST /api/negocios/:id/hormigas/:clave/activar                                 → { ok }
 *  POST /api/negocios/:id/entregables/:eid/accion  AccionEntregable               → { ok }
 *  POST /api/negocios/:id/camaras/:cid/accion      AccionCamara                   → { ok }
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
  confirmarActivo(id: string, activoId: string, confirmado: 'si' | 'no'): Promise<void>;
  subirArchivo(id: string, archivo: Blob, nombre: string): Promise<ArchivoRef>;
  activarHormiga(id: string, hormiga: ClaveRama): Promise<void>;
  accionEntregable(id: string, entregableId: string, a: AccionEntregable): Promise<void>;
  accionCamara(id: string, camaraId: string, a: AccionCamara): Promise<void>;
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
  listo: 'Listo',
  omitido: 'Después',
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
