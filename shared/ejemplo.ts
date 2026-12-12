/**
 * NEGOCIO DE EJEMPLO · "Dulce Lupita" (ficticio)
 * Datos de demostración para el modo simulado de la interfaz y para el arnés del servidor.
 * Nada de esto es real: las direcciones no existen. Sirve para trabajar sin servidor y sin costo.
 */
import { CATALOGO, TITULO_ENTREGABLE, elementoDe, type PerfilParaCatalogo } from './catalogo';
import type {
  Activo,
  Alerta,
  ArchivoRef,
  AsesorItem,
  BloqueVista,
  Camara,
  ClaveRama,
  Competidor,
  Entregable,
  Hallazgo,
  Negocio,
  PeticionDueno,
  Semaforo,
  Tarea,
  TipoEntregable,
  TipoEvidencia,
} from './contrato';

export const HOY_DEMO = '2026-12-11T15:00:00.000Z';

const escaparXml = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const datosSvg = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** El dibujo de relleno en SVG (texto): fondo de color con un texto. */
export function svgDemo(textoImagen: string, fondo = '#EC4899', ancho = 1080, alto = 1080, color = '#FFFFFF'): string {
  const lineas = textoImagen.split('\n');
  const tam = Math.round(Math.min(ancho, alto) / 11);
  const y0 = alto / 2 - ((lineas.length - 1) * tam * 1.25) / 2;
  const tspans = lineas
    .map((l, i) => `<text x="50%" y="${y0 + i * tam * 1.25}" text-anchor="middle" dominant-baseline="middle" font-family="Georgia, serif" font-size="${tam}" font-weight="700" fill="${color}">${escaparXml(l)}</text>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" width="${ancho}" height="${alto}"><rect width="100%" height="100%" fill="${fondo}"/><circle cx="${ancho * 0.85}" cy="${alto * 0.15}" r="${ancho * 0.22}" fill="#FFFFFF" opacity="0.14"/><circle cx="${ancho * 0.1}" cy="${alto * 0.9}" r="${ancho * 0.3}" fill="#000000" opacity="0.08"/>${tspans}</svg>`;
}

/** Imagen de relleno hecha en código (sin archivos): fondo de color con un texto. */
export function imagenDemo(textoImagen: string, fondo = '#EC4899', ancho = 1080, alto = 1080, color = '#FFFFFF'): string {
  return datosSvg(svgDemo(textoImagen, fondo, ancho, alto, color));
}

export const NEGOCIO_DEMO: Negocio = {
  id: 'demo-dulce-lupita',
  slug: 'dulce-lupita',
  nombre: 'Dulce Lupita',
  frase: 'Vendo pasteles para bodas, se llama Dulce Lupita',
  giro: 'Pastelería para bodas y eventos',
  tipo: 'fisico',
  cliente: 'personas',
  ciudad: 'Puebla',
  whatsapp: '5212221234567',
  etapa: 'platica',
  creadoEn: HOY_DEMO,
};

export const PERFIL_DEMO: PerfilParaCatalogo = { tipo: 'fisico', cliente: 'personas', atiendeEnZona: true };

const IG = 'https://www.instagram.com/dulcelupita.demo/';
const FB = 'https://www.facebook.com/dulcelupita.demo';
const MAPS = 'https://maps.google.com/?cid=000000000000demo';

export const ACTIVOS_DEMO: Activo[] = [
  { id: 'act-ig', tipo: 'instagram', url: IG, origen: 'encontrado', confirmado: 'pendiente', titulo: 'Dulce Lupita (@dulcelupita.demo)', descripcion: 'Pasteles personalizados en Puebla · 1,240 seguidores', imagenUrl: imagenDemo('DL', '#F9A8D4', 200, 200) },
  { id: 'act-maps', tipo: 'google_maps', url: MAPS, origen: 'encontrado', confirmado: 'pendiente', titulo: 'Dulce Lupita Pastelería', descripcion: 'Pastelería · Puebla, Pue. · 4.6 ★ (23 reseñas)', imagenUrl: imagenDemo('Maps', '#0EA5E9', 200, 200) },
  { id: 'act-fb', tipo: 'facebook', url: FB, origen: 'encontrado', confirmado: 'pendiente', titulo: 'Dulce Lupita Pasteles', descripcion: 'Repostería fina · 860 seguidores', imagenUrl: imagenDemo('f', '#3B82F6', 200, 200) },
];

/* ───────────── A quién llama la Gerenta ───────────── */

export const LLAMADO_DEMO: { hormiga: ClaveRama; activar: boolean; motivo: string }[] = [
  { hormiga: 'marca', activar: true, motivo: 'Para que tu pastelería se vea igual de bonita en todos lados.' },
  { hormiga: 'redes', activar: true, motivo: 'Los pasteles se venden por los ojos: Instagram y TikTok son tu vitrina.' },
  { hormiga: 'visibilidad', activar: true, motivo: 'Tienes local en Puebla: que te encuentren en Google Maps es clave.' },
  { hormiga: 'infraestructura', activar: true, motivo: 'No encontré tu página. Te armamos una con cotizador y WhatsApp.' },
  { hormiga: 'publicidad', activar: false, motivo: 'Hoy no llamamos a Publicidad: primero los cimientos. Cuando tu página esté lista, anunciarte sí va a rendir.' },
];

/* ───────────── Resultado de la revisión, cámara por cámara ───────────── */

interface RevisionDemo {
  semaforo: Semaforo;
  porque: string;
  revisando: string;
  construyendo?: string;
  evidencia: { tipo: TipoEvidencia; fuente: string; url?: string; cita: string };
}

export const REVISION_DEMO: Record<string, RevisionDemo> = {
  'marca.nombre': { semaforo: 'verde', porque: 'No encontramos marcas conocidas de pastelería con un nombre parecido al tuyo.', revisando: 'Comparando tu nombre…', evidencia: { tipo: 'medicion', fuente: 'Búsqueda en Google', url: 'https://www.google.com/search?q=%22Dulce+Lupita%22+pasteler%C3%ADa+marca', cita: 'Búsqueda "Dulce Lupita" pastelería marca, 11 dic 2026: sin marcas conocidas con ese nombre.' } },
  'marca.colores': { semaforo: 'amarillo', porque: 'En Instagram usas rosa y en Facebook azul: no hay colores fijos que te identifiquen.', revisando: 'Viendo tus colores…', construyendo: 'Mezclando tu paleta…', evidencia: { tipo: 'enlace', fuente: 'Instagram', url: IG, cita: 'Foto de perfil rosa pastel; en Facebook la portada es azul marino.' } },
  'marca.logo': { semaforo: 'amarillo', porque: 'Tu logo es una foto con letras encima; en chico no se alcanza a leer.', revisando: 'Mirando tu logo…', construyendo: 'Pintando tus propuestas de logo…', evidencia: { tipo: 'enlace', fuente: 'Instagram', url: IG, cita: 'Foto de perfil: fotografía de un pastel con el texto "Dulce Lupita" en cursiva delgada.' } },
  'marca.textos': { semaforo: 'amarillo', porque: 'En Instagram dices "pasteles personalizados" y en Facebook "repostería fina": no cuentas lo mismo.', revisando: 'Leyendo cómo te describes…', construyendo: 'Escribiendo tu eslogan…', evidencia: { tipo: 'enlace', fuente: 'Facebook', url: FB, cita: 'Descripción: "Repostería fina para toda ocasión".' } },
  'marca.manual': { semaforo: 'rojo', porque: 'No hay una guía de cómo usar tu marca, por eso cada red se ve distinta.', revisando: 'Comparando tus perfiles…', construyendo: 'Enrollando tu manual…', evidencia: { tipo: 'dato_del_dueno', fuente: 'Tú nos lo dijiste', cita: 'Dijiste que no tienes manual ni guía de marca.' } },
  'marca.registro': { semaforo: 'amarillo', porque: 'Nos dijiste que tu marca todavía no está registrada.', revisando: 'Anotando tu respuesta…', construyendo: 'Juntando los pasos…', evidencia: { tipo: 'dato_del_dueno', fuente: 'Tú nos lo dijiste', cita: 'A "¿Tu marca está registrada?" contestaste: No.' } },
  'marca.plantillas': { semaforo: 'rojo', porque: 'Cada publicación tiene un diseño distinto; no se reconoce que son tuyas.', revisando: 'Viendo tus publicaciones…', construyendo: 'Armando tus plantillas…', evidencia: { tipo: 'enlace', fuente: 'Instagram', url: IG, cita: 'Últimas 9 publicaciones: 9 estilos de letra y color diferentes.' } },
  'redes.cuales': { semaforo: 'amarillo', porque: 'Estás en Instagram y Facebook. Te falta TikTok, donde más se ven los pasteles hoy.', revisando: 'Viendo dónde estás…', construyendo: 'Eligiendo tus redes…', evidencia: { tipo: 'enlace', fuente: 'Instagram', url: IG, cita: 'Perfil activo con 1,240 seguidores. No se encontró cuenta de TikTok.' } },
  'redes.contenido': { semaforo: 'amarillo', porque: 'Tus fotos son bonitas, pero casi ninguna invita a pedir ni dice cómo.', revisando: 'Mirando tus fotos…', construyendo: 'Preparando tu semana 1…', evidencia: { tipo: 'enlace', fuente: 'Instagram', url: IG, cita: 'De las últimas 12 publicaciones, 1 menciona cómo hacer un pedido.' } },
  'redes.frecuencia': { semaforo: 'rojo', porque: 'Tu última publicación en Instagram fue hace 47 días.', revisando: 'Contando tus publicaciones…', construyendo: 'Acomodando tu calendario…', evidencia: { tipo: 'enlace', fuente: 'Instagram', url: IG, cita: 'Última publicación: 25 de octubre de 2026.' } },
  'redes.perfiles': { semaforo: 'amarillo', porque: 'Tu Instagram no tiene enlace y tu Facebook no tiene horario.', revisando: 'Revisando tus perfiles…', construyendo: 'Completando tus perfiles…', evidencia: { tipo: 'enlace', fuente: 'Instagram', url: IG, cita: 'Biografía sin enlace ni forma de contacto.' } },
  'redes.usuario': { semaforo: 'amarillo', porque: 'En Instagram eres @dulcelupita.demo y en Facebook "Dulce Lupita Pasteles": conviene el mismo.', revisando: 'Comparando tus usuarios…', construyendo: 'Buscando un usuario libre…', evidencia: { tipo: 'enlace', fuente: 'Facebook', url: FB, cita: 'Nombre de la página: "Dulce Lupita Pasteles".' } },
  'redes.historias': { semaforo: 'rojo', porque: 'No encontramos historias destacadas ni videos cortos.', revisando: 'Buscando tus videos…', construyendo: 'Escribiendo tus guiones…', evidencia: { tipo: 'enlace', fuente: 'Instagram', url: IG, cita: 'Sin historias destacadas; 0 reels publicados.' } },
  'visibilidad.ficha': { semaforo: 'amarillo', porque: 'Tu ficha de Google existe, pero no tiene horario ni descripción.', revisando: 'Abriendo tu ficha…', construyendo: 'Completando tu ficha…', evidencia: { tipo: 'enlace', fuente: 'Google Maps', url: MAPS, cita: 'Ficha "Dulce Lupita Pastelería": sin horario, sin descripción, 4 fotos.' } },
  'visibilidad.resenas': { semaforo: 'amarillo', porque: 'Tienes 4.6 estrellas con 23 reseñas, pero 2 siguen sin respuesta.', revisando: 'Leyendo tus reseñas…', construyendo: 'Redactando respuestas…', evidencia: { tipo: 'enlace', fuente: 'Google Maps', url: MAPS, cita: '23 reseñas, promedio 4.6. Sin respuesta: 2.' } },
  'visibilidad.pedir_resenas': { semaforo: 'rojo', porque: 'No tienes una forma fácil de pedirle reseñas a tus clientes.', revisando: 'Buscando tu enlace…', construyendo: 'Dibujando tu QR…', evidencia: { tipo: 'dato_del_dueno', fuente: 'Tú nos lo dijiste', cita: 'Dijiste que pides las reseñas de palabra.' } },
  'visibilidad.datos': { semaforo: 'amarillo', porque: 'El teléfono de tu Facebook es distinto al de tu ficha de Google.', revisando: 'Comparando tus datos…', construyendo: 'Armando tus correcciones…', evidencia: { tipo: 'enlace', fuente: 'Facebook', url: FB, cita: 'Teléfono en Facebook: 222 123 4567. En Google: 222 765 4321.' } },
  'visibilidad.google': { semaforo: 'amarillo', porque: 'Apareces al buscar tu nombre, pero no al buscar "pasteles para boda en Puebla".', revisando: 'Buscándote en Google…', construyendo: 'Eligiendo tus búsquedas…', evidencia: { tipo: 'medicion', fuente: 'Búsqueda en Google', url: 'https://www.google.com/search?q=pasteles+para+boda+en+Puebla', cita: 'Búsqueda "pasteles para boda en Puebla", 11 dic 2026: no apareces en los primeros 20 resultados.' } },
  'visibilidad.asistentes': { semaforo: 'rojo', porque: 'Al preguntarle a un asistente de IA por pasteles de boda en Puebla, no te menciona.', revisando: 'Preguntando por ti…', construyendo: 'Escribiendo tus respuestas…', evidencia: { tipo: 'medicion', fuente: 'Prueba con asistente de IA', cita: 'Pregunta "¿dónde pido un pastel de boda en Puebla?", 11 dic 2026: 5 negocios mencionados, ninguno es Dulce Lupita.' } },
  'visibilidad.competencia': { semaforo: 'amarillo', porque: 'Vas a menos de 20 puntos del promedio de 3 pastelerías de Puebla: te ganan en reseñas y en fotos.', revisando: 'Mirando a tu competencia…', construyendo: 'Armando tu marcador…', evidencia: { tipo: 'medicion', fuente: 'Google Maps', url: 'https://www.google.com/maps/search/pasteler%C3%ADa+Puebla', cita: 'Búsqueda "pastelería Puebla" en Google Maps, 11 dic 2026: 3 negocios con 4.4 a 4.8 estrellas y 90 a 180 reseñas.' } },
  'visibilidad.seo': { semaforo: 'amarillo', porque: 'Tu página no dice en su título que haces pasteles de boda ni que estás en Puebla. Calificación: 45 de 100.', revisando: 'Viendo cómo te lee Google…', construyendo: 'Escribiendo tus textos…', evidencia: { tipo: 'medicion', fuente: 'Tu página', url: 'https://www.dulcelupita.demo/', cita: 'Título de la página, 11 dic 2026: "Inicio".' } },
  'infra.pagina': { semaforo: 'rojo', porque: 'No encontramos una página de tu negocio.', revisando: 'Buscando tu página…', construyendo: 'Armando tu página web…', evidencia: { tipo: 'medicion', fuente: 'Búsqueda en Google', url: 'https://www.google.com/search?q=%22Dulce+Lupita%22+Puebla+sitio', cita: 'Búsqueda "Dulce Lupita" Puebla, 11 dic 2026: solo aparecen tus redes y tu ficha de Google.' } },
  'infra.cotizador': { semaforo: 'rojo', porque: 'Hoy un cliente tiene que escribirte para saber cuánto cuesta un pastel.', revisando: 'Viendo cómo cotizas…', construyendo: 'Construyendo tu cotizador…', evidencia: { tipo: 'enlace', fuente: 'Instagram', url: IG, cita: 'Biografía: "Precios por mensaje directo".' } },
  'infra.whatsapp': { semaforo: 'amarillo', porque: 'Tu WhatsApp aparece escrito en Instagram, pero no hay botón para escribirte en un toque.', revisando: 'Probando tu WhatsApp…', construyendo: 'Conectando tu WhatsApp…', evidencia: { tipo: 'enlace', fuente: 'Instagram', url: IG, cita: 'Biografía con el número escrito como texto, sin enlace.' } },
  'infra.liga': { semaforo: 'rojo', porque: 'Tus perfiles no tienen una liga que lleve a todo lo tuyo.', revisando: 'Revisando tus enlaces…', construyendo: 'Juntando tus enlaces…', evidencia: { tipo: 'enlace', fuente: 'Instagram', url: IG, cita: 'Biografía sin enlace.' } },
  'infra.dominio': { semaforo: 'rojo', porque: 'Todavía no tienes un dominio propio.', revisando: 'Buscando tu dominio…', construyendo: 'Buscando dominios libres…', evidencia: { tipo: 'medicion', fuente: 'Consulta de dominios', cita: 'dulcelupita.mx, consulta del 11 dic 2026: sin registro a tu nombre.' } },
  'publicidad.anuncios': { semaforo: 'rojo', porque: 'No encontramos anuncios activos de tu negocio. Te conviene empezar en Instagram y Facebook, donde se ven los pasteles.', revisando: 'Buscando tus anuncios…', evidencia: { tipo: 'medicion', fuente: 'Biblioteca de anuncios de Meta', url: 'https://www.facebook.com/ads/library/', cita: 'Búsqueda "Dulce Lupita", 11 dic 2026: 0 anuncios activos.' } },
  'publicidad.meta': { semaforo: 'rojo', porque: 'Hoy no te anuncias en Facebook ni en Instagram.', revisando: 'Revisando tus anuncios…', construyendo: 'Dibujando tus anuncios…', evidencia: { tipo: 'medicion', fuente: 'Biblioteca de anuncios de Meta', url: 'https://www.facebook.com/ads/library/', cita: 'Página "Dulce Lupita Pasteles", 11 dic 2026: 0 anuncios activos.' } },
  'publicidad.google': { semaforo: 'rojo', porque: 'No apareces con anuncios cuando buscan "pasteles para boda en Puebla".', revisando: 'Buscándote en Google…', construyendo: 'Escribiendo tus anuncios…', evidencia: { tipo: 'medicion', fuente: 'Búsqueda en Google', url: 'https://www.google.com/search?q=pasteles+para+boda+en+Puebla', cita: 'Búsqueda "pasteles para boda en Puebla", 11 dic 2026: sin anuncios tuyos.' } },
};

/**
 * Cámaras que en la demostración del navegador NO se pudieron leer: quedan en gris, sin hallazgo (sin fuente
 * no hay hallazgo) y la hormiguita le pide algo concreto al dueño, como hace el servidor real. Su solución se
 * arma de todos modos. Si el dueño manda la captura, se vuelve a revisar con ella (`trasCaptura`).
 * (El arnés del servidor sigue usando `REVISION_DEMO` para estas mismas cámaras.)
 */
export interface GrisDemo {
  porque: string;
  revisando: string;
  necesita: PeticionDueno;
  /** Mensaje con la petición en la plática de la hormiguita. */
  mensaje: string;
  trasCaptura: { semaforo: Exclude<Semaforo, 'gris'>; porque: string; cita: string };
}

export const GRIS_DEMO: Record<string, GrisDemo> = {
  'redes.historias': {
    porque: 'Instagram no nos dejó ver tus historias destacadas ni tus videos sin iniciar sesión.',
    revisando: 'Buscando tus videos…',
    necesita: { tipo: 'captura', texto: 'Mándame una captura de tu perfil de Instagram donde se vean tus historias destacadas' },
    mensaje: 'Instagram no me dejó ver tus historias destacadas. ¿Me mandas una captura de tu perfil donde se vean? Si hoy no puedes, no pasa nada: lo dejamos para después.',
    trasCaptura: {
      semaforo: 'amarillo',
      porque: 'Con tu captura ya vimos tus historias destacadas: son pocas y no hay videos cortos. Te dejamos guiones para empezar.',
      cita: 'Captura de tu perfil de Instagram que nos mandaste.',
    },
  },
};

export function camarasDemo(hormiga: ClaveRama): Camara[] {
  return CATALOGO.filter((e) => e.hormiga === hormiga && e.aplica(PERFIL_DEMO)).map((e, i) => ({
    id: `cam-${e.clave}`,
    hormiga,
    clave: e.clave,
    titulo: e.titulo,
    estado: 'por_revisar',
    semaforo: null,
    porque: null,
    etiqueta: null,
    progreso: null,
    orden: i,
    ordenAtaque: null,
    prioridad: e.prioridad,
    entregableId: null,
    necesita: null,
  }));
}

export function hallazgoDemo(clave: string): Hallazgo {
  const r = REVISION_DEMO[clave];
  return {
    id: `hal-${clave}`,
    camaraId: `cam-${clave}`,
    resumen: r.porque,
    detalle: null,
    semaforo: r.semaforo,
    evidencias: [{ id: `evi-${clave}`, tipo: r.evidencia.tipo, fuente: r.evidencia.fuente, url: r.evidencia.url ?? null, cita: r.evidencia.cita, archivoUrl: null, tomadoEn: HOY_DEMO }],
    creadoEn: HOY_DEMO,
  };
}

/* ───────────── Entregables de ejemplo ───────────── */

const ROSA = '#D9467A';
const CREMA = '#FFF4EC';
const VINO = '#5B1A3A';
const DORADO = '#C9973F';

const POSTS: { dia: string; titulo: string; texto: string; hora: string; color: string }[] = [
  { dia: 'Lunes', titulo: 'Así nace\ntu pastel', texto: 'Cada pastel de boda empieza con una plática. Cuéntanos tu idea y la volvemos realidad. 💍', hora: '7:00 pm', color: ROSA },
  { dia: 'Martes', titulo: '3 sabores\nfavoritos', texto: 'Vainilla con frutos rojos, chocolate belga y tres leches. ¿Cuál es el tuyo?', hora: '1:00 pm', color: VINO },
  { dia: 'Miércoles', titulo: 'Antes y\ndespués', texto: 'Del boceto a la mesa de postres. Desliza para ver cómo quedó el pastel de Ana y Luis.', hora: '7:00 pm', color: DORADO },
  { dia: 'Jueves', titulo: 'Aparta\ntu fecha', texto: 'Para bodas de febrero y marzo nos quedan pocas fechas. Escríbenos por WhatsApp y aparta la tuya.', hora: '8:00 pm', color: ROSA },
  { dia: 'Viernes', titulo: 'Detrás\ndel horno', texto: 'Te enseñamos cómo decoramos con flores naturales, paso a paso.', hora: '6:00 pm', color: VINO },
  { dia: 'Sábado', titulo: 'Lo que dicen\nnuestros novios', texto: '"El pastel fue lo más comentado de la boda." Gracias, Mariana, por confiar en nosotras.', hora: '11:00 am', color: DORADO },
  { dia: 'Domingo', titulo: '¿Cuántas\nrebanadas?', texto: 'Guía rápida: 50 invitados, 2 pisos. 100 invitados, 3 pisos. Cotiza el tuyo en nuestra página.', hora: '12:00 pm', color: ROSA },
];

const VISTAS: Partial<Record<TipoEntregable, BloqueVista[]>> = {
  paleta: [
    { tipo: 'paleta', titulo: 'Tu paleta', colores: [
      { nombre: 'Rosa Lupita', hex: ROSA, uso: 'Color principal: botones y títulos' },
      { nombre: 'Vino', hex: VINO, uso: 'Textos y fondos elegantes' },
      { nombre: 'Dorado', hex: DORADO, uso: 'Detalles y acentos' },
      { nombre: 'Crema', hex: CREMA, uso: 'Fondo general' },
    ] },
    { tipo: 'tipografias', titulo: 'Tus tipografías', fuentes: [
      { rol: 'Títulos', familia: 'Playfair Display', muestra: 'Pasteles que cuentan tu historia' },
      { rol: 'Textos', familia: 'Nunito', muestra: 'Pide el tuyo por WhatsApp, con dos semanas de anticipación.' },
    ] },
  ],
  logo: [
    { tipo: 'opciones', pregunta: '¿Cuál se parece más a tu pastelería?', elegida: null, opciones: [
      { id: 'a', titulo: 'Clásico', descripcion: 'Letras elegantes con un toque dorado.', imagenUrl: imagenDemo('Dulce Lupita', CREMA, 800, 500, VINO) },
      { id: 'b', titulo: 'Moderno', descripcion: 'Limpio y redondo, fácil de leer en chico.', imagenUrl: imagenDemo('dulce lupita', ROSA, 800, 500) },
      { id: 'c', titulo: 'Sello', descripcion: 'Tus iniciales en un círculo, ideal para cajas.', imagenUrl: imagenDemo('DL', VINO, 800, 500, DORADO) },
    ] },
    { tipo: 'galeria', titulo: 'Cómo se ve', imagenes: [
      { url: imagenDemo('Dulce Lupita', CREMA, 800, 500, VINO), alt: 'Logo en fondo claro', pie: 'Fondo claro', fondo: 'claro' },
      { url: imagenDemo('Dulce Lupita', VINO, 800, 500, CREMA), alt: 'Logo en fondo oscuro', pie: 'Fondo oscuro', fondo: 'oscuro' },
      { url: imagenDemo('DL', ROSA, 500, 500), alt: 'Ícono', pie: 'Ícono', fondo: 'cuadros' },
    ] },
  ],
  textos_marca: [
    { tipo: 'campos', titulo: 'Tus textos listos', campos: [
      { etiqueta: 'Eslogan', valor: 'Pasteles que cuentan tu historia', copiable: true },
      { etiqueta: 'Descripción corta', valor: 'Pasteles de boda hechos a tu medida en Puebla. Cotiza por WhatsApp.', copiable: true },
      { etiqueta: 'Descripción larga', valor: 'En Dulce Lupita hacemos pasteles de boda y eventos a tu medida, con ingredientes naturales y decoración a mano. Atendemos en Puebla y entregamos en tu salón.', copiable: true },
    ] },
    { tipo: 'texto', titulo: 'Cómo habla tu marca', texto: 'Cercana, dulce y confiable. Habla de tú, con frases cortas. Dice "a tu medida", "hecho a mano", "tu día". Evita "barato", "oferta" y los tecnicismos de repostería.' },
  ],
  manual_marca: [
    { tipo: 'imagen', titulo: 'Tu manual de una página', url: imagenDemo('Manual de marca\nDulce Lupita', CREMA, 850, 1100, VINO), alt: 'Vista previa del manual de marca', fondo: 'claro' },
    { tipo: 'texto', texto: 'Incluye tu logo, tus colores con sus códigos, tus tipografías y cómo habla tu marca. Mándaselo a quien te haga un letrero, una caja o un anuncio.' },
  ],
  pasos_registro: [
    { tipo: 'aviso', tono: 'info', texto: 'Esto es opcional. Si hoy no es momento, déjalo para después: aquí se quedan los pasos.' },
    { tipo: 'pasos', titulo: 'Cómo registrar tu marca en el IMPI', pasos: [
      { titulo: 'Revisa que tu nombre esté libre', detalle: 'Busca "Dulce Lupita" en el buscador de marcas del IMPI.', enlace: { texto: 'Abrir buscador de marcas', url: 'https://marcia.impi.gob.mx/' } },
      { titulo: 'Elige tu clase', detalle: 'Para pastelería suele ser la clase 30 (productos) y la 43 (servicio de alimentos).' },
      { titulo: 'Haz tu solicitud en línea', detalle: 'El trámite se hace en línea y se paga una tarifa oficial por clase.', enlace: { texto: 'Ir al IMPI', url: 'https://www.gob.mx/impi' } },
    ] },
  ],
  recomendacion_redes: [
    { tipo: 'tabla', titulo: 'Las redes que te convienen', columnas: ['Red', 'Para qué', 'Qué hacer'], filas: [
      ['Instagram', 'Tu vitrina principal: las novias buscan ideas aquí.', 'Reactivarla con tu semana 1.'],
      ['TikTok', 'Donde más se descubren pasteles hoy.', 'Abrirla y subir 2 videos cortos por semana.'],
      ['Facebook', 'Las mamás y tías preguntan por aquí.', 'Dejarla al día con los mismos datos.'],
      ['WhatsApp Business', 'Donde cierras el pedido.', 'Poner catálogo y mensaje de bienvenida.'],
    ] },
    { tipo: 'aviso', tono: 'info', texto: 'Lo que te toca hacer quedó como tareas aquí mismo: márcalas cuando las hagas, o déjalas para después.' },
  ],
  semana1: [
    { tipo: 'calendario', titulo: 'Tu semana 1', dias: POSTS.map((p) => ({ dia: p.dia, red: 'Instagram', titulo: p.titulo.replace('\n', ' '), hora: p.hora })) },
    { tipo: 'publicaciones', titulo: 'Tus 7 publicaciones', publicaciones: POSTS.map((p) => ({ dia: p.dia, red: 'Instagram', hora: p.hora, imagenUrl: imagenDemo(p.titulo, p.color), texto: p.texto, hashtags: ['#PastelesPuebla', '#PastelDeBoda', '#DulceLupita'], formato: 'cuadrado' as const })) },
  ],
  ficha_google: [
    { tipo: 'campos', titulo: 'Tu ficha lista para copiar', campos: [
      { etiqueta: 'Nombre', valor: 'Dulce Lupita Pastelería', copiable: true },
      { etiqueta: 'Categoría principal', valor: 'Pastelería', copiable: true },
      { etiqueta: 'Descripción', valor: 'Pasteles de boda y eventos hechos a tu medida en Puebla. Decoración a mano, ingredientes naturales y entrega en tu salón. Cotiza por WhatsApp.', copiable: true },
      { etiqueta: 'Horario', valor: 'Confírmanos tu horario y lo dejamos listo.', copiable: false },
    ] },
    { tipo: 'pasos', titulo: 'Cómo pegarla en Google', pasos: [
      { titulo: 'Abre tu perfil de negocio', enlace: { texto: 'Ir a Google Business', url: 'https://business.google.com/' } },
      { titulo: 'Toca "Editar perfil" y pega cada texto' },
    ] },
  ],
  respuestas_resenas: [
    { tipo: 'resenas', titulo: 'Respuestas listas', resenas: [
      { autor: 'Mariana G.', estrellas: 5, texto: 'El pastel de nuestra boda quedó precioso y riquísimo.', fecha: 'hace 3 semanas', respuesta: '¡Gracias, Mariana! Fue un gusto acompañarlos en su día. Que vengan muchos aniversarios con pastel. 💕', fuenteUrl: MAPS },
      { autor: 'Jorge R.', estrellas: 3, texto: 'Muy rico, pero llegó 40 minutos tarde al salón.', fecha: 'hace 2 meses', respuesta: 'Jorge, gracias por decírnoslo y una disculpa por el retraso. Ya ajustamos nuestras rutas de entrega para llegar con tiempo de sobra. Ojalá nos des otra oportunidad.', fuenteUrl: MAPS },
    ] },
  ],
  qr_resenas: [
    { tipo: 'qr', titulo: 'Tu QR para pedir reseñas', imagenUrl: imagenDemo('QR', '#231F20', 600, 600), destino: MAPS, mensaje: '¿Te gustó tu pastel? Cuéntalo en Google, nos ayudas muchísimo: escanea el código.' },
  ],
  tabla_correcciones: [
    { tipo: 'tabla', titulo: 'Qué corregir y dónde', columnas: ['Dato', 'Dónde está distinto', 'Déjalo así'], filas: [
      ['Teléfono', 'Facebook dice 222 123 4567; Google dice 222 765 4321', 'El que tú nos confirmes'],
      ['Nombre', 'Facebook: "Dulce Lupita Pasteles"', 'Dulce Lupita Pastelería'],
    ] },
  ],
  busquedas_objetivo: [
    { tipo: 'tabla', titulo: 'Dónde te conviene aparecer', columnas: ['Búsqueda', 'Hoy', 'Qué hacer'], filas: [
      ['pasteles para boda en Puebla', 'No apareces', 'Usar esa frase en tu página y en tu ficha'],
      ['pastelería cerca de mí', 'Apareces en Maps', 'Completar horario y fotos'],
      ['Dulce Lupita', 'Apareces primero', 'Mantener'],
    ] },
  ],
  landing: [
    { tipo: 'sitio', titulo: 'Tu página', url: '/s/borrador/demo', alto: 620 },
    { tipo: 'aviso', tono: 'info', texto: 'Trae cotizador por pisos y tamaño, botón de WhatsApp, mapa y tus redes. Nada se publica sin tu confirmación final.' },
  ],
  liga_unica: [{ tipo: 'sitio', titulo: 'Tu liga única', url: '/l/borrador/demo', alto: 520 }],
  dominios: [
    { tipo: 'tabla', titulo: 'Dominios que parecen libres', columnas: ['Dominio', 'Estado'], filas: [['dulcelupita.mx', 'Parece libre'], ['dulcelupitapasteles.com', 'Parece libre'], ['pastelesdulcelupita.mx', 'Parece libre']] },
  ],
  anuncios: [
    { tipo: 'anuncio', plataforma: 'Instagram y Facebook', imagenUrl: imagenDemo('Tu pastel de boda,\na tu medida', ROSA), titular: 'Pasteles de boda en Puebla', texto: 'Cotiza el tuyo en 1 minuto.', boton: 'Enviar mensaje', publico: 'Mujeres de 24 a 38 años en Puebla y Cholula, comprometidas', presupuesto: '$70 al día durante 10 días' },
  ],
  anuncios_meta: [
    { tipo: 'anuncio', plataforma: 'Instagram y Facebook', imagenUrl: imagenDemo('Tu pastel de boda,\na tu medida', ROSA), titular: 'Pasteles de boda en Puebla', texto: 'Cotiza el tuyo en 1 minuto.', boton: 'Enviar mensaje', publico: 'Mujeres de 24 a 38 años en Puebla y Cholula, comprometidas', presupuesto: '$70 al día durante 10 días' },
    { tipo: 'aviso', tono: 'info', texto: 'Muy pronto: conecta tu cuenta de anuncios y los dejamos montados.' },
  ],
  comparativa_competencia: [
    { tipo: 'tabla', titulo: 'Tu marcador', columnas: ['Negocio', 'Estrellas', 'Reseñas', 'Fotos', 'Página', 'Puntos'], filas: [
      ['Dulce Lupita (tú)', '4.6', '23', '4', 'En camino', '58'],
      ['La Casa del Pastel', '4.4', '180', '60', 'Sí', '81'],
      ['Azúcar y Canela', '4.8', '95', '40', 'Sí', '77'],
      ['Tartas Sofía', '4.5', '40', '12', 'No', '55'],
    ] },
    { tipo: 'campos', titulo: 'Así vas', campos: [
      { etiqueta: 'Aquí te ganan', valor: 'Tienen muchas más reseñas y fotos en Google.' },
      { etiqueta: 'Aquí les ganas', valor: 'Tu calificación (4.6) es de las más altas.' },
    ] },
    { tipo: 'aviso', tono: 'info', texto: 'Datos de ejemplo: con tu negocio de verdad, aquí salen tus competidores reales con su enlace.' },
  ],
  seo_pagina: [
    { tipo: 'campos', titulo: 'Así te verían en Google', campos: [
      { etiqueta: 'Título de tu página', valor: 'Pasteles de boda en Puebla | Dulce Lupita', copiable: true },
      { etiqueta: 'Descripción', valor: 'Pasteles de boda y eventos hechos a tu medida en Puebla, decorados a mano y con entrega en tu salón. Cotiza por WhatsApp.', copiable: true },
      { etiqueta: 'Frase grande de tu portada', valor: 'Pasteles de boda a tu medida en Puebla', copiable: true },
    ] },
    { tipo: 'aviso', tono: 'info', texto: 'Muy pronto vas a poder conectar tu página para que lo hagamos por ti.' },
  ],
  anuncios_google: [
    { tipo: 'anuncio', plataforma: 'Búsquedas de Google', titular: 'Pasteles de boda en Puebla', texto: 'Hechos a tu medida y con entrega en tu salón. Escríbenos por WhatsApp.', publico: 'Quien busca "pasteles para boda en Puebla"', presupuesto: '$60 al día durante 10 días' },
    { tipo: 'aviso', tono: 'info', texto: 'Muy pronto: conecta tu cuenta de anuncios y los dejamos montados.' },
  ],
  plantillas: [
    { tipo: 'galeria', titulo: 'Tus 3 plantillas', imagenes: [
      { url: imagenDemo('Pastel de\nla semana', ROSA), alt: 'Plantilla para presentar un pastel', pie: 'Presenta un pastel' },
      { url: imagenDemo('¿Cómo pedir\nel tuyo?', VINO, 1080, 1080, CREMA), alt: 'Plantilla para explicar cómo pedir', pie: 'Cómo pedir' },
      { url: imagenDemo('Lo que dicen\nnuestros novios', DORADO), alt: 'Plantilla para compartir la opinión de un cliente', pie: 'Opinión de un cliente' },
    ] },
    { tipo: 'texto', texto: 'Cambia la foto y el texto, y deja igual los colores y las letras: así todas tus publicaciones se reconocen como tuyas.' },
  ],
  perfiles_redes: [
    { tipo: 'imagen', titulo: 'Tu foto de perfil', url: imagenDemo('DL', ROSA, 400, 400), alt: 'Foto de perfil con las iniciales de Dulce Lupita', fondo: 'claro' },
    { tipo: 'campos', titulo: 'Tus perfiles listos para copiar', campos: [
      { etiqueta: 'Biografía de Instagram', valor: 'Pasteles de boda a tu medida en Puebla 💍 Decorados a mano y con entrega en tu salón. Cotiza por WhatsApp 👇', copiable: true },
      { etiqueta: 'Descripción de Facebook', valor: 'Pasteles de boda y eventos hechos a tu medida en Puebla. Cotiza por WhatsApp y aparta tu fecha.', copiable: true },
      { etiqueta: 'Horario', valor: 'Confírmanos tu horario y lo dejamos listo.', copiable: false },
    ] },
  ],
  usuario_sugerido: [
    { tipo: 'tabla', titulo: 'Un mismo usuario en todas tus redes', columnas: ['Usuario', 'Dónde', 'Cómo está'], filas: [
      ['@dulcelupita.pasteles', 'Instagram, Facebook y TikTok', 'Parece libre'],
      ['@dulcelupitapuebla', 'Instagram, Facebook y TikTok', 'Parece libre'],
    ] },
    { tipo: 'aviso', tono: 'info', texto: 'Antes de cambiarlo, revisa que siga libre: lo consultamos el 11 dic 2026.' },
  ],
  historias_guiones: [
    { tipo: 'galeria', titulo: 'Portadas para tus historias destacadas', imagenes: [
      { url: imagenDemo('Sabores', ROSA, 1080, 1920), alt: 'Portada de historias: Sabores', pie: 'Sabores' },
      { url: imagenDemo('Bodas', VINO, 1080, 1920, CREMA), alt: 'Portada de historias: Bodas', pie: 'Bodas' },
      { url: imagenDemo('Pedidos', DORADO, 1080, 1920), alt: 'Portada de historias: Pedidos', pie: 'Pedidos' },
    ] },
    { tipo: 'guion', titulo: 'Video 1 · Así decoramos con flores naturales', duracion: '30 segundos', escenas: [
      { momento: 'Del segundo 0 al 3', seVe: 'Tus manos acomodando la primera flor sobre el pastel.', seDice: '¿Sabías que las flores de tu pastel pueden ser naturales?' },
      { momento: 'Del 3 al 20', seVe: 'El pastel girando mientras agregas flores y hojas.', seDice: 'Las elegimos contigo para que combinen con tu boda.' },
      { momento: 'Del 20 al 30', seVe: 'El pastel terminado y tu logo.', seDice: 'Aparta tu fecha por WhatsApp.' },
    ] },
    { tipo: 'guion', titulo: 'Video 2 · ¿Cuántos pisos necesito?', duracion: '20 segundos', escenas: [
      { momento: 'Del segundo 0 al 5', seVe: 'Tres pasteles de 1, 2 y 3 pisos, uno junto al otro.', seDice: '¿Cuántos invitados tienes?' },
      { momento: 'Del 5 al 20', seVe: 'Señalas cada pastel mientras aparece el número de invitados.', seDice: '50 invitados, 2 pisos. 100 invitados, 3 pisos. Cotiza el tuyo por WhatsApp.' },
    ] },
  ],
  texto_asistentes: [
    { tipo: 'texto', titulo: 'Para que los asistentes de IA te recomienden', texto: 'Pon estas preguntas y respuestas en tu página y en tu ficha de Google: es lo que leen los asistentes cuando alguien pregunta por pasteles de boda en Puebla.' },
    { tipo: 'campos', titulo: 'Preguntas y respuestas', campos: [
      { etiqueta: '¿Dónde pido un pastel de boda en Puebla?', valor: 'En Dulce Lupita hacemos pasteles de boda a tu medida en Puebla, decorados a mano y con entrega en tu salón. Cotiza por WhatsApp.', copiable: true },
      { etiqueta: '¿Con cuánto tiempo lo pido?', valor: 'Aparta tu fecha con dos semanas de anticipación. Para bodas de febrero y marzo, con más tiempo.', copiable: true },
      { etiqueta: '¿Hacen pruebas de sabor?', valor: 'Confírmanos si haces pruebas de sabor y lo agregamos.', copiable: false },
    ] },
  ],
};

/* ───────────── Archivos de ejemplo (en línea, sin servidor y sin nada de otros sitios) ───────────── */

const SLUG_DEMO = NEGOCIO_DEMO.slug;

function bytesDe(texto: string): number {
  return new TextEncoder().encode(texto).length;
}

/** Un archivo propio hecho en código. Su dirección es `data:` (se baja sin red). */
function archivoDemo(id: string, nombre: string, mime: string, contenido: string): ArchivoRef {
  const texto = mime.startsWith('text/');
  return {
    id,
    nombre,
    mime: texto ? `${mime}; charset=utf-8` : mime,
    peso: bytesDe(contenido),
    url: `data:${mime};charset=utf-8,${encodeURIComponent(contenido)}`,
  };
}

/** El SVG que va dentro de una imagen de ejemplo (`data:image/svg+xml…`), o null si no es una. */
function svgDeImagen(url: string | undefined | null): string | null {
  if (!url || !/^data:image\/svg\+xml/i.test(url)) return null;
  try {
    return decodeURIComponent(url.slice(url.indexOf(',') + 1));
  } catch {
    return null;
  }
}

/** "Fondo claro" → "fondo-claro". */
function aNombre(texto: string): string {
  return (
    texto
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'archivo'
  );
}

/** Lámina de colores con su nombre y su código. */
function paletaSvg(colores: { nombre: string; hex: string }[], fuentes: { rol: string; familia: string }[]): string {
  const ancho = 1200;
  const alto = 800;
  const w = ancho / Math.max(1, colores.length);
  const franjas = colores
    .map((c, i) => `<rect x="${i * w}" y="0" width="${w}" height="520" fill="${c.hex}"/><text x="${i * w + w / 2}" y="580" text-anchor="middle" font-family="Georgia, serif" font-size="34" font-weight="700" fill="#231F20">${escaparXml(c.nombre)}</text><text x="${i * w + w / 2}" y="625" text-anchor="middle" font-family="Arial, sans-serif" font-size="28" fill="#555555">${c.hex}</text>`)
    .join('');
  const letras = fuentes.map((f) => `${f.rol}: ${f.familia}`).join('   ·   ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" width="${ancho}" height="${alto}"><rect width="100%" height="100%" fill="#FFFFFF"/>${franjas}<text x="50%" y="730" text-anchor="middle" font-family="Arial, sans-serif" font-size="30" fill="#231F20">${escaparXml(letras)}</text></svg>`;
}

/** Miniatura de la página: una vista chiquita de cómo se ve. */
function paginaSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 720" width="960" height="720"><rect width="960" height="720" fill="${CREMA}"/><rect width="960" height="70" fill="${VINO}"/><circle cx="50" cy="35" r="14" fill="${ROSA}"/><text x="480" y="250" text-anchor="middle" font-family="Georgia, serif" font-size="78" font-weight="700" fill="${VINO}">Dulce Lupita</text><text x="480" y="320" text-anchor="middle" font-family="Georgia, serif" font-size="34" fill="${VINO}">Pasteles que cuentan tu historia</text><rect x="300" y="370" width="360" height="84" rx="42" fill="${ROSA}"/><text x="480" y="424" text-anchor="middle" font-family="Arial, sans-serif" font-size="32" font-weight="700" fill="#FFFFFF">Cotiza por WhatsApp</text><rect x="80" y="510" width="250" height="160" rx="16" fill="${ROSA}" opacity="0.35"/><rect x="355" y="510" width="250" height="160" rx="16" fill="${DORADO}" opacity="0.45"/><rect x="630" y="510" width="250" height="160" rx="16" fill="${VINO}" opacity="0.3"/></svg>`;
}

const PIE_DEMO = 'Hecho con DeskANT para la demostración: el negocio y sus datos son de ejemplo.';

function paginaHtml(titulo: string, cuerpo: string): string {
  return `<!doctype html>
<html lang="es-MX">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo}</title>
<style>
body{margin:0;font-family:Georgia,serif;background:${CREMA};color:${VINO}}
header{padding:56px 20px 40px;text-align:center}
h1{font-size:44px;margin:0 0 8px}
h2{font-size:26px;margin:0 0 12px}
p,li{font-family:Arial,sans-serif;font-size:17px;line-height:1.55}
.boton{display:inline-block;margin-top:18px;padding:14px 26px;border-radius:999px;background:${ROSA};color:#fff;text-decoration:none;font-family:Arial,sans-serif;font-weight:700}
section{max-width:640px;margin:0 auto;padding:20px}
footer{padding:28px 20px;text-align:center;font-family:Arial,sans-serif;font-size:14px;opacity:.8}
</style>
</head>
<body>
${cuerpo}
<footer>${PIE_DEMO}</footer>
</body>
</html>
`;
}

const PAGINA_HTML = paginaHtml(
  'Dulce Lupita · Pasteles de boda en Puebla',
  `<header><h1>Dulce Lupita</h1><p>Pasteles que cuentan tu historia</p><a class="boton" href="#cotiza">Cotiza por WhatsApp</a></header>
<section><h2>Pasteles de boda a tu medida</h2><p>En Dulce Lupita hacemos pasteles de boda y eventos a tu medida, con ingredientes naturales y decoración a mano. Atendemos en Puebla y entregamos en tu salón.</p></section>
<section id="cotiza"><h2>Cómo pedir el tuyo</h2><ol><li>Cuéntanos cuántos invitados tienes y la fecha.</li><li>Elige sabor y decoración.</li><li>Aparta tu fecha por WhatsApp.</li></ol></section>`,
);

const LIGA_HTML = paginaHtml(
  'Dulce Lupita · Todo en un solo lugar',
  `<header><h1>Dulce Lupita</h1><p>Pasteles de boda en Puebla</p></header>
<section><p><a class="boton" href="#pagina">Mi página</a></p><p><a class="boton" href="#whatsapp">Escríbeme por WhatsApp</a></p><p><a class="boton" href="#instagram">Instagram</a></p><p><a class="boton" href="#facebook">Facebook</a></p></section>`,
);

/** Los textos de una solución, en limpio, para llevárselos en un .txt. */
function textoPlano(titulo: string, vista: BloqueVista[]): string {
  const l: string[] = [titulo, `${NEGOCIO_DEMO.nombre} · ${PIE_DEMO}`, ''];
  for (const b of vista) {
    switch (b.tipo) {
      case 'texto':
        if (b.titulo) l.push(b.titulo);
        l.push(b.texto, '');
        break;
      case 'aviso':
        l.push(b.texto, '');
        break;
      case 'campos':
        if (b.titulo) l.push(b.titulo, '');
        for (const c of b.campos) l.push(`${c.etiqueta}:`, c.valor, '');
        break;
      case 'tabla':
        if (b.titulo) l.push(b.titulo);
        for (const f of b.filas) l.push(f.map((celda, i) => `${b.columnas[i] ?? ''}: ${celda}`).join(' · '));
        l.push('');
        break;
      case 'pasos':
        if (b.titulo) l.push(b.titulo);
        b.pasos.forEach((p, i) => {
          l.push(`${i + 1}. ${p.titulo}`);
          if (p.detalle) l.push(`   ${p.detalle}`);
          if (p.enlace) l.push(`   ${p.enlace.texto}: ${p.enlace.url}`);
        });
        l.push('');
        break;
      case 'resenas':
        if (b.titulo) l.push(b.titulo, '');
        for (const r of b.resenas) l.push(`${r.autor}${r.estrellas != null ? ` (${r.estrellas} estrellas)` : ''}: "${r.texto}"`, `Tu respuesta: ${r.respuesta}`, '');
        break;
      case 'publicaciones':
        if (b.titulo) l.push(b.titulo, '');
        for (const p of b.publicaciones) l.push(`${p.dia}${p.hora ? ` · ${p.hora}` : ''} · ${p.red}`, p.texto, p.hashtags.join(' '), '');
        break;
      case 'guion':
        l.push(`${b.titulo}${b.duracion ? ` (${b.duracion})` : ''}`);
        for (const e of b.escenas) l.push(`- ${e.momento}. Se ve: ${e.seVe} Se dice: "${e.seDice}"`);
        l.push('');
        break;
      case 'paleta':
        if (b.titulo) l.push(b.titulo);
        for (const c of b.colores) l.push(`${c.nombre}: ${c.hex}${c.uso ? ` · ${c.uso}` : ''}`);
        l.push('');
        break;
      case 'tipografias':
        if (b.titulo) l.push(b.titulo);
        for (const f of b.fuentes) l.push(`${f.rol}: ${f.familia}`);
        l.push('');
        break;
      case 'qr':
        if (b.mensaje) l.push(b.mensaje);
        l.push(`El código lleva a: ${b.destino}`, '');
        break;
      case 'anuncio':
        l.push(`${b.plataforma}: ${b.titular}`, b.texto);
        if (b.boton) l.push(`Botón: ${b.boton}`);
        if (b.publico) l.push(`A quién: ${b.publico}`);
        if (b.presupuesto) l.push(`Cuánto: ${b.presupuesto}`);
        l.push('');
        break;
      default:
        break;
    }
  }
  return `${l.join('\n').trim()}\n`;
}

/** Nombre del .txt de cada solución (las que solo son imagen o página no llevan). */
const NOMBRE_TEXTO: Partial<Record<TipoEntregable, string>> = {
  paleta: 'paleta-y-tipografias',
  textos_marca: 'textos-de-marca',
  pasos_registro: `pasos-registro-impi-${SLUG_DEMO}`,
  semana1: 'semana-1-textos',
  perfiles_redes: 'perfiles-redes',
  usuario_sugerido: 'usuario-sugerido',
  historias_guiones: 'historias-y-guiones',
  ficha_google: 'ficha-google',
  tabla_correcciones: 'correcciones-datos',
  respuestas_resenas: 'respuestas-resenas',
  qr_resenas: 'mensaje-pedir-resenas',
  busquedas_objetivo: 'busquedas-objetivo',
  texto_asistentes: 'texto-para-asistentes',
  dominios: 'dominios',
  anuncios: 'anuncios-listos',
};

const PREFIJO_GALERIA: Partial<Record<TipoEntregable, string>> = {
  logo: 'logo',
  plantillas: 'plantilla',
  historias_guiones: 'historia',
};

/**
 * Archivos descargables de una solución de ejemplo, sacados de su vista previa: sus imágenes (.svg), su página
 * (.html) y sus textos (.txt). Nombres como los del servidor real ("propuesta-logo-a-dulce-lupita.svg").
 */
export function archivosDemo(tipo: TipoEntregable, vista: BloqueVista[]): ArchivoRef[] {
  const archivos: ArchivoRef[] = [];
  const usados = new Set<string>();
  const agregar = (base: string, extension: string, mime: string, contenido: string) => {
    let nombre = `${base}.${extension}`;
    for (let n = 2; usados.has(nombre); n++) nombre = `${base}-${n}.${extension}`;
    usados.add(nombre);
    archivos.push(archivoDemo(`arc-${tipo}-${archivos.length + 1}`, nombre, mime, contenido));
  };
  const imagen = (base: string, url: string | undefined | null) => {
    const svg = svgDeImagen(url);
    if (svg) agregar(base, 'svg', 'image/svg+xml', svg);
  };
  const logoElegido = vista.some((b) => b.tipo === 'opciones' && b.elegida != null);
  let anuncio = 0;
  for (const b of vista) {
    if (b.tipo === 'opciones') {
      if (!b.elegida) b.opciones.forEach((o) => imagen(`propuesta-logo-${o.id}-${SLUG_DEMO}`, o.imagenUrl));
    } else if (b.tipo === 'galeria') {
      // Del logo, la galería ("cómo se ve") se lleva hasta que eligió una propuesta.
      if (tipo === 'logo' && !logoElegido) continue;
      b.imagenes.forEach((im) => imagen(`${PREFIJO_GALERIA[tipo] ?? 'imagen'}-${aNombre(im.pie ?? im.alt)}`, im.url));
    } else if (b.tipo === 'imagen') {
      imagen(tipo === 'manual_marca' ? `manual-de-marca-${SLUG_DEMO}` : tipo === 'perfiles_redes' ? 'foto-perfil-redes' : aNombre(b.titulo ?? b.alt), b.url);
    } else if (b.tipo === 'publicaciones') {
      b.publicaciones.forEach((p, i) => imagen(`${String(i + 1).padStart(2, '0')}-${aNombre(p.dia)}`, p.imagenUrl));
    } else if (b.tipo === 'qr') {
      imagen('qr-resenas', b.imagenUrl);
    } else if (b.tipo === 'anuncio') {
      imagen(`anuncio-${String(++anuncio).padStart(2, '0')}`, b.imagenUrl);
    }
  }
  if (tipo === 'paleta') {
    const colores = vista.flatMap((b) => (b.tipo === 'paleta' ? b.colores : []));
    const fuentes = vista.flatMap((b) => (b.tipo === 'tipografias' ? b.fuentes : []));
    agregar('muestra-de-colores', 'svg', 'image/svg+xml', paletaSvg(colores, fuentes));
  }
  if (tipo === 'landing') agregar(`pagina-${SLUG_DEMO}`, 'html', 'text/html', PAGINA_HTML);
  if (tipo === 'liga_unica') agregar(`liga-unica-${SLUG_DEMO}`, 'html', 'text/html', LIGA_HTML);
  const texto = NOMBRE_TEXTO[tipo];
  if (texto) agregar(texto, 'txt', 'text/plain', textoPlano(TITULO_ENTREGABLE[tipo], vista));
  return archivos;
}

/** Miniatura para la cámara encendida: lo primero que se ve de la solución (o su título). */
export function miniaturaDemo(tipo: TipoEntregable, vista: BloqueVista[]): string {
  if (tipo === 'landing') return datosSvg(paginaSvg());
  if (tipo === 'paleta') {
    const colores = vista.flatMap((b) => (b.tipo === 'paleta' ? b.colores : []));
    if (colores.length) return datosSvg(paletaSvg(colores, []));
  }
  for (const b of vista) {
    if (b.tipo === 'opciones') {
      const elegida = b.opciones.find((o) => o.id === b.elegida) ?? b.opciones[0];
      if (elegida?.imagenUrl) return elegida.imagenUrl;
    }
    if (b.tipo === 'galeria' && b.imagenes[0]) return b.imagenes[0].url;
    if (b.tipo === 'imagen') return b.url;
    if (b.tipo === 'publicaciones' && b.publicaciones[0]?.imagenUrl) return b.publicaciones[0].imagenUrl;
    if (b.tipo === 'qr') return b.imagenUrl;
    if (b.tipo === 'anuncio' && b.imagenUrl) return b.imagenUrl;
  }
  return imagenDemo(TITULO_ENTREGABLE[tipo].replace('Tu ', '').replace('Tus ', ''), ROSA, 192, 144);
}

export function entregableDemo(tipo: TipoEntregable, version = 1): Entregable {
  const principal = CATALOGO.find((e) => e.solucion === tipo && !e.principal);
  const vista = VISTAS[tipo] ?? [{ tipo: 'texto', titulo: TITULO_ENTREGABLE[tipo], texto: 'Aquí va la vista previa de este entregable.' } as BloqueVista];
  const publicable = tipo === 'landing' || tipo === 'liga_unica';
  return {
    id: `ent-${tipo}`,
    camaraId: `cam-${principal?.clave ?? tipo}`,
    hormiga: principal?.hormiga ?? 'marca',
    tipo,
    titulo: TITULO_ENTREGABLE[tipo],
    estado: 'listo',
    version,
    vista,
    archivos: archivosDemo(tipo, vista),
    miniaturaUrl: miniaturaDemo(tipo, vista),
    // Nada se descarga como nota (vuelta del dueño): las recomendaciones de redes son tareas, no un archivo.
    salidas: { descargar: tipo !== 'recomendacion_redes', conectar: publicable ? 'publicar' : (['semana1', 'ficha_google', 'anuncios_meta', 'anuncios_google', 'seo_pagina'] as TipoEntregable[]).includes(tipo) ? 'pronto' : 'no' },
    publicadoUrl: null,
    descargado: false,
    versiones: Array.from({ length: version }, (_, i) => ({ numero: i + 1, creadoEn: HOY_DEMO, comentarioDueno: null })),
    actualizadoEn: HOY_DEMO,
  };
}

/** Frase viva mientras se construye una cámara. */
export function etiquetaConstruyendo(clave: string): string {
  return REVISION_DEMO[clave]?.construyendo ?? `Preparando ${elementoDe(clave)?.titulo.toLowerCase() ?? 'tu solución'}…`;
}

export const COMPETIDORES_DEMO: Competidor[] = [
  { id: 'comp-1', nombre: 'La Casa del Pastel', url: 'https://example.com/casa-del-pastel', descripcion: 'Pastelería de eventos en Puebla con página propia.', comparativa: [{ aspecto: 'Página', ellos: 'Sí, con galería', tu: 'En camino' }, { aspecto: 'Reseñas en Google', ellos: '4.4 ★ (180)', tu: '4.6 ★ (23)' }, { aspecto: 'Última publicación', ellos: 'Hace 2 días', tu: 'Hace 47 días' }], fuenteUrl: 'https://example.com/casa-del-pastel' },
  { id: 'comp-2', nombre: 'Azúcar y Canela', url: 'https://example.com/azucar-canela', descripcion: 'Repostería fina con mucha actividad en Instagram.', comparativa: [{ aspecto: 'Seguidores en Instagram', ellos: '8,900', tu: '1,240' }, { aspecto: 'Cotizador', ellos: 'No', tu: 'En camino' }], fuenteUrl: 'https://example.com/azucar-canela' },
  { id: 'comp-3', nombre: 'Tartas Sofía', url: null, descripcion: 'Pasteles de boda por encargo; solo atiende por Facebook.', comparativa: [{ aspecto: 'Ficha de Google', ellos: 'No tiene', tu: 'Sí, incompleta' }, { aspecto: 'WhatsApp directo', ellos: 'No', tu: 'En camino' }], fuenteUrl: 'https://example.com/tartas-sofia' },
];

export const ALERTAS_DEMO: Alerta[] = [
  { id: 'ale-1', tipo: 'resena_sin_responder', titulo: '2 reseñas sin responder', texto: 'Una de ellas es de 3 estrellas y lleva 2 meses sin respuesta. Ya te dejamos la respuesta redactada.', fuenteUrl: MAPS, camaraId: 'cam-visibilidad.resenas' },
  { id: 'ale-2', tipo: 'datos_distintos', titulo: 'Tu teléfono no coincide', texto: 'Facebook y Google muestran teléfonos distintos: un cliente puede marcar al equivocado.', fuenteUrl: FB, camaraId: 'cam-visibilidad.datos' },
];

export const ASESOR_DEMO: AsesorItem[] = [
  { id: 'ase-1', tema: 'Precios y anticipos', nota: 'Comentaste que no sabes cuánto anticipo pedir. Eso lo ve un asesor contigo.' },
  { id: 'ase-2', tema: 'Facturación', nota: 'Preguntaste si debes facturar los pasteles de boda: es tema para un asesor.' },
];

/* ───────────── Vuelta del dueño: la apertura corta de la demostración del navegador ───────────── */

/** Su página (ficticia), que la Gerenta encuentra buscando. Solo la usa la demostración del navegador. */
export const SITIO_DEMO: Activo = {
  id: 'act-sitio',
  tipo: 'sitio',
  url: 'https://www.dulcelupita.demo/',
  origen: 'encontrado',
  confirmado: 'pendiente',
  titulo: 'Dulce Lupita · Pasteles para bodas',
  descripcion: 'dulcelupita.demo · página con galería de pasteles',
  imagenUrl: imagenDemo('Web', '#D9467A', 200, 200),
};

/** Lo que "se lee" en su página si la confirma: se le pide confirmar todo junto, ya marcado (acuerdo A, punto 4). */
export const PAGINA_VISTA_DEMO: { dato: 'whatsapp' | 'telefono' | 'correo'; titulo: string; descripcion: string; url: string }[] = [
  { dato: 'whatsapp', titulo: '222 123 4567', descripcion: 'Tu WhatsApp (botón de tu página)', url: 'https://wa.me/522221234567' },
  { dato: 'telefono', titulo: '222 765 4321', descripcion: 'Teléfono para llamadas', url: 'tel:+522227654321' },
  { dato: 'correo', titulo: 'hola@dulcelupita.demo', descripcion: 'Tu correo', url: 'mailto:hola@dulcelupita.demo' },
];

export const TEXTO_LISTA_DEMO = 'Mira lo que encontré en internet. Marca lo que sí es tuyo: con uno basta para empezar.';
export const TEXTO_PAGINA_DEMO = 'Leí tu página completa. En ella vi esto y ya lo dejé marcado: ¿está bien?';
export const ORIGEN_PAGINA_DEMO = 'Lo vi en tu página';

/** A lo más 2 preguntas generales de la Gerenta (aquí, una): solo lo que no encontró y hace falta. */
export const PREGUNTAS_GERENTA_DEMO: { clave: string; texto: string; botones: string[] }[] = [
  { clave: 'atencion', texto: '¿Dónde atiendes a tus clientes?', botones: ['En mi local', 'A domicilio', 'Solo en línea'] },
];

export const CIERRE_APERTURA_DEMO = '¡Listo, con eso ya trabajamos! Te presento a mi equipo: cada una ya empezó con lo suyo.';

/** Redes que enlaza su página de ejemplo: si confirmó su página, esto ya se sabe y no se pregunta. */
export const ENLAZADAS_EN_PAGINA_DEMO: Activo['tipo'][] = ['instagram', 'facebook'];

/**
 * Presentación de cada hormiguita (acuerdo B): qué hace y qué pedirle, y a lo más UNA pregunta con "Después".
 * Si el dato ya se sabe (`conocidas`: lo que confirmó o lo que enlaza su página confirmada), no pregunta: dice con
 * qué se pone a trabajar.
 */
export function presentacionDemo(hormiga: ClaveRama, conocidas: Activo['tipo'][]): { texto: string; botones: { valor: string; texto: string }[] } {
  const suyo = (tipo: Activo['tipo']) => conocidas.includes(tipo);
  const despues = { valor: 'despues', texto: 'Después' };
  switch (hormiga) {
    case 'marca':
      return { texto: 'Soy Marca: cuido tu logo, tus colores y tus textos, y te los dejo listos. ¿Ya tienes un logo que te guste?', botones: [{ valor: 'logo_si', texto: 'Sí, ya tengo' }, { valor: 'logo_no', texto: 'Todavía no' }, despues] };
    case 'redes':
      if (suyo('instagram') || suyo('facebook')) {
        const cuales = [suyo('instagram') ? 'tu Instagram' : null, suyo('facebook') ? 'tu Facebook' : null].filter(Boolean).join(' y ');
        return { texto: `Soy Redes: reviso tus redes y te dejo lista tu primera semana de publicaciones. Ya tengo ${cuales}: con eso me pongo a trabajar.`, botones: [] };
      }
      return { texto: 'Soy Redes: reviso tus redes y te dejo lista tu primera semana de publicaciones. ¿Cuál usas más?', botones: [{ valor: 'red_instagram', texto: 'Instagram' }, { valor: 'red_facebook', texto: 'Facebook' }, despues] };
    case 'visibilidad':
      return { texto: 'Soy Visibilidad: veo que te encuentren en Google y en Maps, con buenas reseñas. ¿Tus clientes te dejan reseñas en Google?', botones: [{ valor: 'resenas_si', texto: 'Sí, algunas' }, { valor: 'resenas_nose', texto: 'No sé' }, despues] };
    case 'infraestructura':
      return suyo('sitio')
        ? { texto: 'Soy Infraestructura: me encargo de tu página, tu cotizador y tu liga para tus perfiles. Ya tengo tu página: con eso me pongo a trabajar.', botones: [] }
        : { texto: 'Soy Infraestructura: me encargo de tu página, tu cotizador y tu liga para tus perfiles. ¿Te escriben más por WhatsApp o por teléfono?', botones: [{ valor: 'contacto_whatsapp', texto: 'WhatsApp' }, { valor: 'contacto_telefono', texto: 'Teléfono' }, despues] };
    case 'publicidad':
    default:
      return { texto: 'Soy Publicidad: te preparo anuncios listos para cuando quieras lanzarlos, y nada se publica sin ti.', botones: [] };
  }
}

/** Tareas para el dueño que entrega cada solución en la demostración (acuerdo D): nada se descarga como nota. */
export const TAREAS_DEMO: Partial<Record<TipoEntregable, Pick<Tarea, 'titulo' | 'detalle' | 'red' | 'pide'>[]>> = {
  recomendacion_redes: [
    { titulo: 'Abre tu cuenta de TikTok', detalle: 'Ahí es donde más se descubren pasteles hoy. Con dos videos cortos por semana basta para empezar.', red: 'tiktok', pide: 'enlace' },
    { titulo: 'Activa WhatsApp Business', detalle: 'Es gratis: pon tu catálogo y un mensaje de bienvenida para cerrar pedidos más rápido.', red: 'whatsapp', pide: null },
    { titulo: 'Pon el enlace de tu página en tu Instagram', detalle: 'Así quien te ve en Instagram llega directo a cotizar.', red: 'instagram', pide: null },
  ],
  ficha_google: [{ titulo: 'Pega tu ficha nueva en Google', detalle: 'Entra a tu perfil de negocio, toca "Editar perfil" y pega cada texto de esta habitación.', red: 'google_maps', pide: null }],
};

/**
 * El "Trabajo personalizado" de la demostración: uno por habitación, con lo que pidió el dueño. En la demostración
 * no se construye de verdad: se enseña su pedido y qué entregaría la hormiguita.
 */
export function encargoDemo(clave: string, camaraId: string, hormiga: ClaveRama, pedido: string | null, version = 1): Partial<Entregable> {
  const texto = pedido?.trim() || 'Tu encargo';
  return {
    id: `ent-encargo-${clave}`,
    camaraId,
    hormiga,
    titulo: TITULO_ENTREGABLE.encargo,
    vista: [
      { tipo: 'texto', titulo: 'Lo que me pediste', texto: `«${texto}»` },
      { tipo: 'imagen', titulo: 'Así quedó', url: imagenDemo(`Tu encargo\n${texto.slice(0, 28)}`, ROSA, 1080, 1080), alt: `Vista de ejemplo de: ${texto}`, fondo: 'claro' },
      { tipo: 'aviso', tono: 'info', texto: 'Esto es una demostración: con tu negocio de verdad, aquí te queda listo lo que le pidas a tu hormiguita. Si no te gusta, toca "Hazlo de nuevo" y dile qué cambiar.' },
    ],
    archivos: [],
    miniaturaUrl: imagenDemo('Encargo', ROSA, 192, 144),
    salidas: { descargar: false, conectar: 'no' },
    versiones: Array.from({ length: version }, (_, i) => ({ numero: i + 1, creadoEn: HOY_DEMO, comentarioDueno: i === version - 1 ? texto : null })),
  };
}

/** Con su página confirmada, la revisión de su página cambia (la demostración del navegador). */
export const REVISION_CON_PAGINA_DEMO: Record<string, { semaforo: Semaforo; porque: string; evidencia: { tipo: TipoEvidencia; fuente: string; url?: string; cita: string } }> = {
  'infra.pagina': {
    semaforo: 'amarillo',
    porque: 'Tu página abre, pero en celular tarda casi 6 segundos y no dice cómo pedir un pastel.',
    evidencia: { tipo: 'medicion', fuente: 'Medición de tu página', url: 'https://www.dulcelupita.demo/', cita: 'Medición en celular, 11 dic 2026: 5.8 s en cargar; sin botón para escribirte.' },
  },
};

/** Guion de la plática de la Gerenta en el simulador. Cada paso espera una respuesta del dueño. */
export const PLATICA_DEMO: { texto: string; botones?: string[]; tarjetas?: string[]; actividad?: string }[] = [
  { actividad: 'Buscando "Dulce Lupita pasteles"…', texto: '¡Perfecto, buenísimo! Ya te busqué en internet. Mira lo que encontré.', tarjetas: ['act-ig', 'act-maps', 'act-fb'] },
  { texto: '¡Gracias! ¿Dónde atiendes a tus clientes?', botones: ['En mi local', 'A domicilio', 'Solo en línea'] },
  { texto: '¿Tienes página web?', botones: ['Sí tengo', 'No tengo todavía', 'No sé'] },
  { texto: '¿Tu marca está registrada?', botones: ['Sí', 'No', 'No sé'] },
  { texto: '¿A qué número de WhatsApp te escriben tus clientes? Si prefieres, lo vemos después.', botones: ['Después'] },
];

export const CIERRE_PLATICA_DEMO = '¡Buenísimo! Ya entendí tu negocio. Voy a ir llamando solo a las hormiguitas que sí necesitas hoy.';
export const CIERRE_RESUMEN_DEMO = 'Tu pastelería ya tiene con qué verse y venderse mejor. Empieza por publicar tu página y tu semana 1: es lo que más rápido se nota. Y esto sigue: pídele más a cualquier hormiguita, platica con un asesor de Punto Empresarios o programa tu próxima revisión.';
