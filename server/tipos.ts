/**
 * INTERFACES INTERNAS DEL SERVIDOR · DeskANT
 * ─────────────────────────────────────────────────────────────────────────────
 * Aquí se encuentran los carriles del servidor. Solo lo edita el coordinador.
 *
 *   Revisora      (carril C)        recibe ContextoRevision y deja hallazgos con evidencia.
 *   Constructora  (carriles D/E/F)  recibe ContextoConstruccion y devuelve el entregable hecho.
 *   Orquesta      (coordinador)     la columna: túneles, trabajos, estados, calificación, guía.
 *   Plática       (carril B)        la Gerenta, el mini-chat de cada hormiguita y la Inspectora.
 *
 * Nadie escribe en la base por su cuenta: todo pasa por el contexto o por `server/nucleo`.
 */
import type {
  Activo,
  Alerta,
  ArchivoRef,
  BloqueVista,
  BotonRapido,
  Camara,
  ClaveHormiga,
  ClaveRama,
  Entregable,
  EstadoEntregable,
  Etapa,
  Hallazgo,
  MensajeVisible,
  PeticionDueno,
  Semaforo,
  Tarea,
  TipoActivo,
  TipoAlerta,
  TipoCliente,
  TipoEntregable,
  TipoEvidencia,
  TipoNegocio,
} from '../shared/contrato';
import type { IA, ParteIA, Veredicto } from './ia/tipos';

/* ═══════════════════════════ Negocio en el servidor ═══════════════════════════ */

/** Marca vigente del negocio. Siempre hay una: detectada, propuesta por Marca o aprobada por el dueño. */
export interface KitMarca {
  nombre: string;
  eslogan: string | null;
  colores: {
    primario: string;
    secundario: string;
    acento: string;
    /** Fondo claro de la marca. */
    fondo: string;
    /** Texto sobre ese fondo. */
    texto: string;
  };
  /** Familias del catálogo de fuentes de server/render (carril E). */
  tipografias: { titulos: string; cuerpo: string };
  logo: {
    /** Ids de archivo. null si aún no hay. */
    colorId: string | null;
    blancoId: string | null;
    iconoId: string | null;
    /** SVG del logo vigente, por si se necesita incrustar. */
    svg: string | null;
  };
  voz: { tono: string; palabrasSi: string[]; palabrasNo: string[] } | null;
  /** Cómo imagina su marca: fotografía, ilustración, minimalista… */
  estiloVisual: string | null;
  /** neutra = aún no se sabe nada · detectada = leída de lo que ya tiene · propuesta = hecha por Marca · aprobada = el dueño dijo "Me gusta". */
  origen: 'neutra' | 'detectada' | 'propuesta' | 'aprobada';
}

/** Datos confirmados del negocio (columna json `negocio.perfil`). Nada aquí se inventa. */
export interface PerfilNegocio {
  atiendeEnZona?: boolean;
  /** Qué vende, en palabras del dueño o de sus propios perfiles. */
  queVende?: string;
  publico?: string;
  direccion?: string;
  horario?: string;
  telefono?: string;
  correo?: string;
  /** Productos o servicios CON la fuente de donde salieron. Precio solo si el dueño lo dio o está publicado. */
  productos?: { nombre: string; descripcion?: string; precio?: string; fuente: string }[];
  /** Ids de archivo de fotos que subió el dueño o que se leyeron de sus perfiles confirmados. */
  fotos?: string[];
  /** Id de archivo del logo actual, si lo subió o se leyó de un perfil confirmado. */
  logoActualId?: string;
  marcaRegistrada?: 'si' | 'no' | 'no_se';
  quienTieneContrasenas?: string;
  redesQueUsa?: string[];
  marca?: KitMarca;
  /** Cualquier otro dato confirmado: clave corta → valor. */
  notas?: Record<string, string>;
}

export interface FilaNegocio {
  id: string;
  slug: string | null;
  nombre: string | null;
  frase: string;
  giro: string | null;
  tipo: TipoNegocio | null;
  cliente: TipoCliente | null;
  ciudad: string | null;
  whatsapp: string | null;
  etapa: Etapa;
  perfil: PerfilNegocio;
  creadoEn: string;
  /** Próxima revisión que programó el dueño ("AAAA-MM-DD"). Ausente o null = sin programar. */
  proximaRevision?: string | null;
}

/* ═══════════════════════════ Lecturas (carril C las escribe; D, E y F las leen) ═══════════════════════════ */

/** Perfil público de una red, leído con lector o de la captura del dueño. Los campos que no se pudieron leer van en null. */
export interface LecturaPerfil {
  red: 'instagram' | 'facebook' | 'tiktok' | 'youtube' | 'linkedin' | 'x' | 'pinterest';
  url: string;
  usuario: string | null;
  nombre: string | null;
  descripcion: string | null;
  seguidores: number | null;
  /** Enlace que tiene puesto en su perfil. */
  enlace: string | null;
  fotoPerfilId: string | null;
  /** De la más nueva a la más vieja. */
  publicaciones: { fecha: string | null; texto: string | null; url: string | null; imagenId: string | null; meGusta: number | null }[];
  ultimaPublicacion: string | null;
  comoSeLeyo: 'lector' | 'captura' | 'pagina';
  leidoEn: string;
}

export interface LecturaFichaGoogle {
  url: string;
  /** Para armar la liga de "escribir reseña". */
  placeId: string | null;
  nombre: string | null;
  categoria: string | null;
  direccion: string | null;
  telefono: string | null;
  horario: string[] | null;
  descripcion: string | null;
  sitioWeb: string | null;
  calificacion: number | null;
  totalResenas: number | null;
  fotos: number | null;
  resenas: { autor: string; estrellas: number | null; texto: string; fecha: string | null; respondida: boolean; respuesta: string | null }[];
  comoSeLeyo: 'lector' | 'captura' | 'pagina';
  leidoEn: string;
}

export interface LecturaPagina {
  url: string;
  abre: boolean;
  https: boolean;
  titulo: string | null;
  descripcion: string | null;
  /** Tiene etiqueta de vista para celular. */
  vistaMovil: boolean;
  pesoKb: number | null;
  /** 0–100 de PageSpeed en celular. null si no se pudo medir. */
  velocidadMovil: number | null;
  segundosCarga: number | null;
  telefonos: string[];
  whatsapp: string | null;
  correos: string[];
  redes: string[];
  /** Colores dominantes que se leyeron de la página (hex). */
  colores: string[];
  logoId: string | null;
  textoPrincipal: string | null;
  leidoEn: string;
}

/**
 * Datos crudos de la revisión, guardados por nombre. Nombres acordados:
 *   'instagram' | 'facebook' | 'tiktok' | …  → LecturaPerfil
 *   'google'                                 → LecturaFichaGoogle
 *   'sitio'                                  → LecturaPagina
 * Cualquier otro nombre es libre (documenta su forma en docs/avance/C.md).
 */
export interface Lecturas {
  instagram?: LecturaPerfil;
  facebook?: LecturaPerfil;
  tiktok?: LecturaPerfil;
  youtube?: LecturaPerfil;
  linkedin?: LecturaPerfil;
  google?: LecturaFichaGoogle;
  sitio?: LecturaPagina;
  [otro: string]: unknown;
}

/* ═══════════════════════════ Contextos ═══════════════════════════ */

export interface Archivos {
  guardar(a: { nombre: string; mime: string; bytes: Uint8Array; origen?: 'generado' | 'leido' | 'dueno'; fuenteUrl?: string }): Promise<ArchivoRef>;
  leer(id: string): Promise<{ nombre: string; mime: string; bytes: Uint8Array } | null>;
  /** Baja una imagen pública y la guarda como "leída" (para evidencia o para usarla en un diseño). null si no se pudo. */
  traer(url: string, nombre?: string): Promise<ArchivoRef | null>;
}

export interface ContextoBase {
  negocio: FilaNegocio;
  /** Solo los confirmados como suyos. */
  activos: Activo[];
  ia: IA;
  archivos: Archivos;
  /** Hora límite de este trabajo (epoch ms). Termina antes; si no alcanzas, entrega lo que lleves. */
  limite: number;
  quedaMs(): number;
  /** Frase viva de 3 a 5 palabras + avance 0–1. Humana, sin tecnicismos: "Midiendo tu página…". */
  avance(texto: string, progreso?: number): Promise<void>;
  /** Guarda datos confirmados del negocio (se mezclan por clave). */
  guardarPerfil(parche: Partial<PerfilNegocio>): Promise<void>;
  /** Datos crudos que ya se leyeron en la revisión (reseñas, publicaciones, medición de la página…). */
  lecturas: Lecturas;
  /** Dirección completa de una ruta propia: urlPublica('/s/dulce-lupita'). */
  urlPublica(ruta: string): string;
  bitacora(mensaje: string, datos?: unknown): void;
}

export interface EvidenciaNueva {
  tipo: TipoEvidencia;
  /** De dónde salió, en palabras: "Instagram", "Google Maps", "Tú nos lo dijiste". */
  fuente: string;
  url?: string;
  cita?: string;
  /** Captura o archivo ya guardado. */
  archivoId?: string;
}

export interface HallazgoNuevo {
  /** Clave del catálogo: "redes.frecuencia". */
  camara: string;
  resumen: string;
  detalle?: string;
  semaforo: Semaforo;
  evidencias: EvidenciaNueva[];
}

/** Se lanza cuando un hallazgo no trae evidencia válida. Su mensaje explica qué falta. */
export class ErrorSinEvidencia extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorSinEvidencia';
  }
}

export interface ContextoRevision extends ContextoBase {
  hormiga: ClaveRama;
  /** Cámaras que toca revisar en esta corrida. */
  camaras: Camara[];
  /** Capturas que mandó el dueño para esta revisión. */
  capturas: ArchivoRef[];
  /** Plática del dueño con esta hormiguita. */
  hilo: MensajeVisible[];
  /**
   * Registra que una fuente SÍ se leyó (lectores propios y `alFuente` de la IA).
   * Un hallazgo solo puede citar enlaces leídos o activos confirmados.
   */
  fuenteLeida(url: string, titulo?: string | null): void;
  /** Guarda datos crudos leídos (ver `Lecturas`) para que las constructoras los usen sin volver a leer. */
  guardarLectura<K extends keyof Lecturas & string>(nombre: K, datos: Lecturas[K]): Promise<void>;
  /** Pone la cámara en "Revisando" con su frase viva. */
  camaraEnTurno(camara: string, etiqueta: string): Promise<void>;
  /**
   * Guarda un hallazgo. Lanza ErrorSinEvidencia si:
   *  - no trae evidencias;
   *  - una evidencia `enlace` cita una dirección que no se leyó ni es un activo confirmado;
   *  - una `captura` no trae archivo; una `dato_del_dueno` o `medicion` no trae cita.
   */
  guardarHallazgo(h: HallazgoNuevo): Promise<Hallazgo>;
  /**
   * Veredicto final de la cámara. Si terminas sin cerrar una cámara, queda en gris
   * ("no se pudo revisar"): nunca se inventa un color.
   */
  cerrarCamara(camara: string, v: { semaforo: Semaforo; porque: string; necesita?: PeticionDueno | null }): Promise<void>;
  crearAlerta(a: { tipo: TipoAlerta; titulo: string; texto: string; fuenteUrl?: string | null; camara?: string | null }): Promise<Alerta>;
  /** Mensaje de esta hormiguita en su hilo (p. ej. para pedir una captura). */
  decir(texto: string, o?: { botones?: BotonRapido[]; pide?: PeticionDueno | null; camara?: string | null }): Promise<void>;
}

export interface ContextoConstruccion extends ContextoBase {
  tipo: TipoEntregable;
  hormiga: ClaveRama;
  /** Cámara principal del entregable. */
  camara: Camara;
  /** Todas las cámaras que comparten este entregable (incluye la principal). */
  camaras: Camara[];
  entregableId: string;
  /** Número de la versión que se está construyendo (1, 2, 3…). */
  version: number;
  /** Hallazgos de esas cámaras. */
  hallazgos: Hallazgo[];
  /** Marca vigente. Úsala SIEMPRE para colores, tipografías y logo. */
  kit: KitMarca;
  /** Versión anterior, si es un "Hazlo de nuevo". */
  anterior: { numero: number; contenido: unknown; comentarioDueno: string | null } | null;
  /** Lo que pidió el dueño al rehacer o en el mini-chat: "más rosa", "quita el precio". */
  instruccion: string | null;
  /** Id de la opción que eligió en un bloque `opciones` (p. ej. cuál de los 3 logos). */
  opcionElegida: string | null;
  /** Plática del dueño con esta hormiguita: ahí vienen fotos, precios y preferencias. */
  hilo: MensajeVisible[];
  /** Otros entregables vigentes del negocio (p. ej. la landing, para la liga única). */
  otros: { tipo: TipoEntregable; estado: EstadoEntregable; contenido: unknown; publicadoUrl: string | null; archivos: ArchivoRef[] }[];
  /**
   * Tareas del dueño que ya existen en estas cámaras (de una versión anterior), con lo que decidió: "Ya lo hice"
   * con su usuario, "No lo quiero", "Después". Úsalas al rehacer para no volver a pedir lo que ya hizo.
   * (Opcional: los arneses viejos no la traen.)
   */
  tareas?: Tarea[];
}

/**
 * Tarea para el dueño que entrega una constructora junto con su solución (acuerdo D). La orquesta le pone id,
 * cámara (la principal), hormiguita, estado `pendiente` y fecha. Al rehacer, una tarea con la misma `clave` (o
 * el mismo título) conserva lo que el dueño ya decidió.
 */
export interface TareaNueva {
  /** Corta y estable ("abrir_tiktok"): sirve para reconocerla al rehacer. Si falta, se usa el título. */
  clave?: string;
  /** "Abre tu cuenta de TikTok" (empieza con verbo, de tú). */
  titulo: string;
  /** Una o dos frases: para qué y cómo. */
  detalle?: string | null;
  /** Red para su ícono. */
  red?: TipoActivo | null;
  /** Qué se le pide al marcarla hecha: su usuario o enlace, o una respuesta corta. */
  pide?: 'enlace' | 'texto' | null;
  /** Con `pide: 'texto'`: al marcarla hecha, esta solución se rehace sola con su dato (ver `Tarea.rehacer`). */
  rehacer?: boolean;
}

export interface ResultadoConstruccion {
  /** Título de la ficha. Por defecto, el del catálogo. */
  titulo?: string;
  /** Datos propios de la constructora (JSON). Se guardan para rehacer o ajustar. */
  contenido: unknown;
  /** Vista previa en bloques (shared/contrato.ts). */
  vista: BloqueVista[];
  /** Archivos que el dueño se lleva con "Descárgalo". */
  archivos: ArchivoRef[];
  /** Imagen chica para la cámara encendida (≈ 96×72). */
  miniatura?: ArchivoRef | null;
  salidas?: Entregable['salidas'];
  /** Si este entregable define marca (paleta, logo, textos), el parche del kit. */
  kit?: Partial<KitMarca>;
  /**
   * Preguntas para el dueño. Se publican en el hilo de la hormiguita. NO detienen nada:
   * entrega siempre una primera versión con lo confirmado y pregunta lo que la mejoraría.
   * Vuelta del dueño: UNA sola pregunta a la vez; la orquesta publica solo la primera. Lo demás que haga falta va
   * como `tareas` de la habitación.
   */
  preguntas?: { texto: string; botones?: BotonRapido[]; pide?: PeticionDueno | null }[];
  /** Qué debe revisar la Inspectora. Si falta, ve la vista y los archivos de imagen. */
  inspeccion?: { rubrica: string; material?: ParteIA[] };
  /**
   * Tareas para el dueño dentro de la habitación (acuerdo D): en vez de un archivo de texto con
   * recomendaciones, "Abre tu TikTok" con Ya lo hice / No lo quiero / Después. Máximo 6.
   */
  tareas?: TareaNueva[];
}

export type Revisora = (ctx: ContextoRevision) => Promise<void>;
export type Constructora = (ctx: ContextoConstruccion) => Promise<ResultadoConstruccion>;

/* ═══════════════════════════ Motor de plantillas (carril E; lo usan D y F) ═══════════════════════════ */

export type FormatoImagen = 'cuadrado' | 'vertical' | 'historia' | 'horizontal' | 'portada';

export interface PeticionPlantilla {
  formato: FormatoImagen;
  /** Nombre de plantilla o 'auto' para que el motor elija según el contenido. */
  plantilla?: string;
  kit: KitMarca;
  /** Frase grande. */
  titulo?: string;
  /** Texto de apoyo. */
  texto?: string;
  /** Etiqueta chica: "Nuevo", "Promo", "Tip". */
  etiqueta?: string;
  /** Llamado a la acción: "Pide el tuyo por WhatsApp". */
  llamada?: string;
  /** Foto real del negocio o arte del paquete. Sin foto, la plantilla se resuelve con color y forma. */
  foto?: Uint8Array | null;
  fotoMime?: string;
  /** Semilla para variar composición sin perder la marca (p. ej. el número de publicación). */
  variante?: number;
  salida?: 'png' | 'jpeg';
}

export interface ImagenCompuesta {
  bytes: Uint8Array;
  mime: 'image/png' | 'image/jpeg';
  ancho: number;
  alto: number;
  plantilla: string;
}

export interface MotorPlantillas {
  componer(p: PeticionPlantilla): Promise<ImagenCompuesta>;
  plantillas(): { nombre: string; descripcion: string }[];
  /**
   * Foto con IA en vivo (interruptor IMAGENES_IA). Devuelve null si está apagado o falla:
   * quien llama debe seguir con plantilla, foto real o arte del paquete.
   */
  generarFoto(p: { descripcion: string; formato: FormatoImagen }): Promise<{ bytes: Uint8Array; mime: string } | null>;
  /** Arte del paquete para un giro ("pasteleria", "estetica"…). null si no hay. */
  arteDe(giro: string, variante?: number): Promise<{ bytes: Uint8Array; mime: string } | null>;
  /** Convierte un SVG en PNG. */
  svgAPng(svg: string, ancho: number): Promise<Uint8Array>;
}

/* ═══════════════════════════ Trabajos ═══════════════════════════ */

export type TipoTrabajo =
  /** Turno de la Gerenta (carril B). */
  | 'gerenta'
  /** Turno del mini-chat de una hormiguita (carril B). */
  | 'platica'
  /** Revisión de una rama (orquesta → carril C). */
  | 'revisar'
  /** Construcción de un entregable (orquesta → carriles D/E/F → Inspectora). */
  | 'construir'
  /** Competidores y cierre del resumen (carril B). */
  | 'resumen';

export interface Trabajo {
  id: string;
  negocioId: string;
  tipo: TipoTrabajo;
  hormiga: ClaveHormiga | null;
  /** Id de cámara o entregable, según el tipo. */
  objetivoId: string | null;
  datos: Record<string, unknown>;
  intentos: number;
}

export interface EntornoTrabajo {
  ia: IA;
  /** Hora límite (epoch ms). */
  limite: number;
  quedaMs(): number;
  bitacora(mensaje: string, datos?: unknown): void;
}

export type ManejadorTrabajo = (trabajo: Trabajo, entorno: EntornoTrabajo) => Promise<void>;

/* ═══════════════════════════ Plática (carril B) ═══════════════════════════ */

export interface Platica {
  /** Turno de la Gerenta: lee lo nuevo del dueño en su hilo y contesta, busca, verifica o llama al equipo. */
  turnoGerenta: ManejadorTrabajo;
  /** Turno del mini-chat de una hormiguita (trabajo.hormiga). */
  turnoHormiga: ManejadorTrabajo;
  /** Competidores, alertas pendientes y palabras de cierre. */
  cerrarResumen: ManejadorTrabajo;
  /** La Inspectora: ¿quedó bien este entregable? */
  inspeccionar(e: { ctx: ContextoConstruccion; resultado: ResultadoConstruccion }): Promise<Veredicto>;
}

/* ═══════════════════════════ Núcleo (coordinador): datos, eventos y archivos ═══════════════════════════ */

/**
 * Lo que `server/nucleo` ofrece a la plática (carril B) y a las rutas públicas (carril D).
 * Todo lo que cambia algo visible avisa solo a la interfaz con su evento.
 */
export interface Nucleo {
  leerNegocio(id: string): Promise<FilaNegocio | null>;
  /** Cambia datos básicos y avisa (`negocio.actualizado`). Si llega `nombre` y no hay slug, lo genera. */
  actualizarNegocio(id: string, parche: Partial<Pick<FilaNegocio, 'nombre' | 'giro' | 'tipo' | 'cliente' | 'ciudad' | 'whatsapp'>>): Promise<FilaNegocio>;
  guardarPerfil(id: string, parche: Partial<PerfilNegocio>): Promise<void>;
  leerLecturas(id: string): Promise<Lecturas>;
  leerEstado(id: string): Promise<import('../shared/contrato').EstadoNegocio>;

  /* Plática */
  leerHilo(id: string, hilo: ClaveHormiga): Promise<MensajeVisible[]>;
  /**
   * Mensaje de la hormiguita en su hilo (`mensaje.guardado`). `presentacion: true` lo marca como su presentación
   * (acuerdo B); lo normal es pasarla en `DecisionHormiga.presentacion` y que la orquesta la guarde al llamarla.
   */
  decir(id: string, hilo: ClaveHormiga, m: { texto: string; botones?: BotonRapido[]; tarjetas?: import('../shared/contrato').TarjetaVerificacion[]; pide?: PeticionDueno | null; camaraId?: string | null; presentacion?: boolean }): Promise<MensajeVisible>;
  /** Frase viva del hilo mientras piensa o busca; null para callar (`hilo.actividad`). */
  actividad(id: string, hilo: ClaveHormiga, texto: string | null): Promise<void>;
  /** Historial crudo de la API por hilo: se guarda y se devuelve sin editar. */
  leerHistorialIA(id: string, hilo: ClaveHormiga): Promise<import('./ia/tipos').MensajeIA[]>;
  guardarHistorialIA(id: string, hilo: ClaveHormiga, mensajes: import('./ia/tipos').MensajeIA[]): Promise<void>;

  /* Activos */
  leerActivos(id: string): Promise<Activo[]>;
  /** Registra algo encontrado en internet (queda "pendiente" hasta que el dueño confirme) o pegado por el dueño ("si"). */
  proponerActivo(id: string, a: { tipo: Activo['tipo']; url: string; origen: Activo['origen']; titulo?: string | null; descripcion?: string | null; imagenUrl?: string | null }): Promise<Activo>;

  /* Resumen */
  crearAlerta(id: string, a: { tipo: TipoAlerta; titulo: string; texto: string; fuenteUrl?: string | null; camaraId?: string | null }): Promise<Alerta>;
  guardarCompetidor(id: string, c: Omit<import('../shared/contrato').Competidor, 'id'>): Promise<import('../shared/contrato').Competidor>;
  anotarParaAsesor(id: string, a: { tema: string; nota: string }): Promise<import('../shared/contrato').AsesorItem>;
  /** Palabras de cierre de la Gerenta (`resumen.listo`). */
  cerrarResumen(id: string, c: { texto: string; contactoAsesor?: { texto: string; url: string } | null }): Promise<void>;

  /* Archivos y sitios públicos */
  archivos(id: string): Archivos;
  /** Para /s/:slug y /l/:slug: SOLO si el dueño ya dio su confirmación final. */
  leerPublicado(slug: string, tipo: 'landing' | 'liga_unica'): Promise<SitioGuardado | null>;
  /** Para /s/borrador/:entregableId: la versión pedida o la vigente. */
  leerBorrador(entregableId: string, version?: number): Promise<SitioGuardado | null>;

  /* Tareas del dueño (acuerdo D). Opcional para que las memorias de prueba no tengan que implementarlo. */
  /**
   * Agrega (o actualiza por `clave`/título) tareas en una habitación, p. ej. desde el mini-chat de una hormiguita.
   * `camara` es id o clave del catálogo. Conserva lo que el dueño ya decidió. Devuelve las tareas de esa cámara.
   */
  guardarTareas?(id: string, camara: string, tareas: TareaNueva[]): Promise<Tarea[]>;
}

export interface SitioGuardado {
  negocio: FilaNegocio;
  tipo: TipoEntregable;
  version: number;
  /** El `contenido` que devolvió la constructora. */
  contenido: unknown;
  kit: KitMarca;
  publicado: boolean;
}

/* ═══════════════════════════ Orquesta (coordinador) ═══════════════════════════ */

export interface DecisionHormiga {
  hormiga: ClaveRama;
  activar: boolean;
  /** Por qué sí o por qué no, para el dueño. */
  motivo: string;
  /** Claves del catálogo. Si falta, entran todas las que aplican. */
  elementos?: string[];
  /**
   * Su presentación (acuerdo B): dos frases (qué hace y qué pedirle) y a lo más UNA pregunta con botones
   * (siempre con una salida tipo "Después"). La orquesta la guarda como PRIMER mensaje de su hilo, con
   * `presentacion: true`, en cuanto la llama y antes de que empiece a revisar. Solo cuenta la primera vez.
   * Si no viene, la orquesta usa `presentacionDe` de server/platica/presentacion.ts (y si tampoco, una de respaldo).
   */
  presentacion?: { texto: string; botones?: BotonRapido[]; pide?: PeticionDueno | null };
}

/** Opciones de `activarHormigas`. */
export interface OpcionesLlamado {
  /**
   * true = llamado TEMPRANO: entran y empiezan a revisar ya, pero la apertura de la Gerenta sigue (la etapa se
   * queda en `platica`) y sus soluciones esperan al cierre. Sin esto (o false) la llamada cierra la apertura:
   * etapa → `llamado` → `trabajando`, se vuelve a revisar lo que se revisó con datos viejos y se empieza a
   * construir. Se puede llamar temprano varias veces y cerrar al final (con las 5 decisiones o con
   * `cerrarApertura`). Un "no" temprano se ignora: descartar es cosa del cierre.
   */
  temprano?: boolean;
  /** Lo mismo que `temprano`, dicho al revés: `cerrarApertura: false` ⇔ `temprano: true`. */
  cerrarApertura?: boolean;
}

export interface Orquesta {
  /**
   * La Gerenta decide a quién llama: crea túneles y arranca las revisiones. Se puede llamar varias veces:
   * las que ya están trabajando no se llaman de nuevo (ver `OpcionesLlamado`).
   */
  activarHormigas(negocioId: string, decisiones: DecisionHormiga[], o?: OpcionesLlamado): Promise<void>;
  /** El dueño activa a mano una que no entró. */
  activarAMano(negocioId: string, hormiga: ClaveRama): Promise<void>;
  /** Volver a revisar cámaras (p. ej. cuando llega la captura que faltaba). */
  solicitarRevision(negocioId: string, hormiga: ClaveRama, o?: { camaras?: string[]; capturas?: string[] }): Promise<void>;
  /** Construir o rehacer la solución de una cámara. */
  solicitarConstruccion(negocioId: string, camara: string, o?: { instruccion?: string; opcion?: string }): Promise<void>;
  /** Encola un turno de plática (lo llama la ruta de mensajes). */
  turno(negocioId: string, hilo: ClaveHormiga): Promise<void>;
  /** Pide (o rehace) el cierre del resumen. */
  solicitarResumen(negocioId: string): Promise<void>;
  /** Recalcula calificación, estados del dock y píldora guía, y avisa a la interfaz. */
  recalcular(negocioId: string): Promise<void>;
  /**
   * Llegó un dato tarde (después de que una rama ya revisó): vuelve a revisar SOLO las ramas cuyos datos
   * cambiaron y solo lo que aún no se construye. Ya se llama solo al cerrar la apertura y cuando el dueño
   * confirma algo después; llámalo si guardas un dato importante fuera de eso. Devuelve las ramas que revisan.
   * (Opcional para que las memorias de prueba no tengan que implementarlo.)
   */
  refrescarRevisiones?(negocioId: string): Promise<ClaveRama[]>;
  /**
   * Cierra la apertura sin llamar a nadie más (después de llamados tempranos): etapa → `llamado` → `trabajando`,
   * revisa otra vez lo que cambió y arranca las soluciones. Igual a `activarHormigas(id, [])`.
   * (Opcional para que las memorias de prueba no tengan que implementarlo.)
   */
  cerrarApertura?(negocioId: string): Promise<void>;
}
