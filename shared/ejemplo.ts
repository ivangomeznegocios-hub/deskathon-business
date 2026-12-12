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
  'infra.pagina': { semaforo: 'rojo', porque: 'No encontramos una página de tu negocio.', revisando: 'Buscando tu página…', construyendo: 'Armando tu página web…', evidencia: { tipo: 'medicion', fuente: 'Búsqueda en Google', url: 'https://www.google.com/search?q=%22Dulce+Lupita%22+Puebla+sitio', cita: 'Búsqueda "Dulce Lupita" Puebla, 11 dic 2026: solo aparecen tus redes y tu ficha de Google.' } },
  'infra.cotizador': { semaforo: 'rojo', porque: 'Hoy un cliente tiene que escribirte para saber cuánto cuesta un pastel.', revisando: 'Viendo cómo cotizas…', construyendo: 'Construyendo tu cotizador…', evidencia: { tipo: 'enlace', fuente: 'Instagram', url: IG, cita: 'Biografía: "Precios por mensaje directo".' } },
  'infra.whatsapp': { semaforo: 'amarillo', porque: 'Tu WhatsApp aparece escrito en Instagram, pero no hay botón para escribirte en un toque.', revisando: 'Probando tu WhatsApp…', construyendo: 'Conectando tu WhatsApp…', evidencia: { tipo: 'enlace', fuente: 'Instagram', url: IG, cita: 'Biografía con el número escrito como texto, sin enlace.' } },
  'infra.liga': { semaforo: 'rojo', porque: 'Tus perfiles no tienen una liga que lleve a todo lo tuyo.', revisando: 'Revisando tus enlaces…', construyendo: 'Juntando tus enlaces…', evidencia: { tipo: 'enlace', fuente: 'Instagram', url: IG, cita: 'Biografía sin enlace.' } },
  'infra.dominio': { semaforo: 'rojo', porque: 'Todavía no tienes un dominio propio.', revisando: 'Buscando tu dominio…', construyendo: 'Buscando dominios libres…', evidencia: { tipo: 'medicion', fuente: 'Consulta de dominios', cita: 'dulcelupita.mx, consulta del 11 dic 2026: sin registro a tu nombre.' } },
  'publicidad.anuncios': { semaforo: 'rojo', porque: 'No encontramos anuncios activos de tu negocio.', revisando: 'Buscando tus anuncios…', construyendo: 'Dibujando tus anuncios…', evidencia: { tipo: 'medicion', fuente: 'Biblioteca de anuncios de Meta', url: 'https://www.facebook.com/ads/library/', cita: 'Búsqueda "Dulce Lupita", 11 dic 2026: 0 anuncios activos.' } },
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
};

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
    archivos: [],
    miniaturaUrl: imagenDemo(TITULO_ENTREGABLE[tipo].replace('Tu ', '').replace('Tus ', ''), ROSA, 192, 144),
    salidas: { descargar: true, conectar: publicable ? 'publicar' : tipo === 'semana1' || tipo === 'ficha_google' ? 'pronto' : 'no' },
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

/** Guion de la plática de la Gerenta en el simulador. Cada paso espera una respuesta del dueño. */
export const PLATICA_DEMO: { texto: string; botones?: string[]; tarjetas?: string[]; actividad?: string }[] = [
  { actividad: 'Buscando "Dulce Lupita pasteles"…', texto: '¡Perfecto, buenísimo! Ya te busqué en internet. Mira lo que encontré.', tarjetas: ['act-ig', 'act-maps', 'act-fb'] },
  { texto: '¡Gracias! ¿Dónde atiendes a tus clientes?', botones: ['En mi local', 'A domicilio', 'Solo en línea'] },
  { texto: '¿Tienes página web?', botones: ['Sí tengo', 'No tengo todavía', 'No sé'] },
  { texto: '¿Tu marca está registrada?', botones: ['Sí', 'No', 'No sé'] },
  { texto: '¿A qué número de WhatsApp te escriben tus clientes? Si prefieres, lo vemos después.', botones: ['Después'] },
];

export const CIERRE_PLATICA_DEMO = '¡Buenísimo! Ya entendí tu negocio. Voy a ir llamando solo a las hormiguitas que sí necesitas hoy.';
export const CIERRE_RESUMEN_DEMO = 'Tu pastelería ya tiene con qué verse y venderse mejor. Empieza por publicar tu página y tu semana 1: es lo que más rápido se nota.';
