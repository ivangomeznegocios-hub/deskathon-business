/**
 * Reglas de dibujo de las fichas (A4), sin componentes para poder probarlas. Deciden qué se ve y cómo, nunca qué
 * dice el servidor.
 */
import type { Camara, EstadoHormiga, EstadoNegocio, Evidencia } from '../../../shared/contrato';
import { esAlTerminar } from '../../../shared/catalogo';
import { tareasPendientes } from '../../../shared/reglas';
import { urlCorta } from '../ui/formato';

const normal = (t: string | null | undefined) => (t ?? '').trim().toLowerCase();

/**
 * El título de la propuesta sobra si es el mismo nombre de la habitación (ya va en el encabezado) o si lo trae
 * uno de los dos primeros bloques a la vista (a veces va antes un aviso).
 */
export function tituloRepetido(tituloPropuesta: string, tituloHabitacion: string, primeros: readonly { titulo?: string | null }[]): boolean {
  const t = normal(tituloPropuesta);
  if (!t) return false;
  return normal(tituloHabitacion) === t || primeros.slice(0, 2).some((b) => normal(b.titulo) === t);
}

/**
 * Tabla "de datos" (números, "Sí", "En camino"): en el celular cada tarjeta pone sus datos en rejilla. Cuatro
 * columnas o más y cada dato (fuera del nombre de la fila) de 16 letras o menos.
 */
export function tablaDeDatos(columnas: readonly string[], filas: readonly (readonly string[])[]): boolean {
  return columnas.length >= 4 && filas.every((fila) => fila.slice(1).every((celda) => String(celda).length <= 16));
}

/** Campo copiable corto (nombre, categoría, teléfono): su "Copiar" va al lado, en el mismo renglón. */
export function campoCorto(valor: string): boolean {
  return valor.length <= 32 && !valor.includes('\n');
}

/** El anuncio se dibuja como resultado de búsqueda si es de Google. */
export function anuncioDeGoogle(plataforma: string): boolean {
  return /google/i.test(plataforma);
}

/**
 * Si con esta habitación su hormiguita ya terminó todas las suyas (sin contar su "Trabajo personalizado"),
 * devuelve ese "Trabajo personalizado" para ofrecer "Pídele algo más"; si no, null. Con una tarea tuya pendiente
 * en cualquiera de sus habitaciones no "terminó todas" (su dock dice "?"): ahí la ficha ofrece "Sigue: …" hacia ella.
 */
export function pedirMasTrasTerminar(estado: EstadoNegocio, camara: Camara): Camara | null {
  if (esAlTerminar(camara.clave)) return null;
  const suyas = estado.camaras.filter((c) => c.hormiga === camara.hormiga && !esAlTerminar(c.clave));
  if (!suyas.length || !suyas.every((c) => c.estado === 'listo')) return null;
  const personalizado = estado.camaras.find((c) => c.hormiga === camara.hormiga && esAlTerminar(c.clave)) ?? null;
  const tareas = estado.tareas ?? [];
  if ([...suyas, ...(personalizado ? [personalizado] : [])].some((c) => tareasPendientes(c, tareas).length > 0)) return null;
  return personalizado;
}

/**
 * De dónde salió una evidencia, en una frase corta: "Lo leímos en tu página", "Captura de Instagram", el dato del
 * dueño, o la medición tal cual ("Búsqueda en Google", "Consulta de dominios"): su nombre ya dice qué medimos y
 * "Lo medimos en Búsqueda en Google" se leía raro.
 */
export function fuenteDeEvidencia(tipo: Evidencia['tipo'], fuente: string | null | undefined): string {
  const f = (fuente ?? '').trim();
  // "Tu página" a media frase va con minúscula: "Lo leímos en tu página".
  const enFrase = /^Tus?\s/.test(f) ? f[0].toLowerCase() + f.slice(1) : f;
  if (tipo === 'dato_del_dueno') return f || 'Dato tuyo';
  if (tipo === 'medicion') return f || 'Lo medimos';
  if (tipo === 'captura') return f ? `Captura de ${enFrase}` : 'Captura';
  return f ? `Lo leímos en ${enFrase}` : 'Lo leímos en internet';
}

/** Perfiles de redes que se reconocen por su usuario (instagram.com/dulce → @dulce). */
const RED_CON_USUARIO = /^(?:www\.|m\.)?(?:instagram\.com|facebook\.com|tiktok\.com|youtube\.com|x\.com|twitter\.com|threads\.net|threads\.com)$/i;
/** Lo que no es un usuario aunque vaya solo en la dirección (facebook.com/profile.php, youtube.com/watch…). */
const NO_ES_USUARIO = /^(?:profile\.php|pages|groups|watch|reel|reels|stories|share|explore|p|shorts|channel|c|user|people|events|hashtag|search)$/i;

/**
 * La dirección de una evidencia, corta: el perfil de una red se lee como "@usuario" (el ícono y "Lo leímos en
 * Instagram" ya dicen cuál red) y así "Ver la fuente" cabe en un renglón en el celular; lo demás, la dirección corta.
 */
export function direccionDeFuente(url: string): string {
  try {
    const u = new URL(url);
    const partes = u.pathname.split('/').filter(Boolean);
    const usuario = partes.length === 1 ? partes[0].replace(/^@/, '') : '';
    if (RED_CON_USUARIO.test(u.hostname) && usuario && !NO_ES_USUARIO.test(usuario) && /^[\w.]{2,40}$/.test(usuario)) return `@${usuario}`;
  } catch {
    // Sin dirección completa: se muestra corta, como venía.
  }
  return urlCorta(url, 30);
}

/**
 * El retrato del encabezado de una habitación se anima con lo que pasa en ELLA (como su señal en el hormiguero):
 * trabajando (revisa o construye), te necesita (pide algo o te dejó una tarea), lista para ver, o terminada.
 */
export function retratoDeHabitacion(camara: Camara, enObra: boolean, tareaPendiente: boolean): EstadoHormiga | null {
  if (camara.estado === 'revisando' || camara.estado === 'construyendo' || enObra) return 'trabajando';
  if ((camara.necesita && camara.estado !== 'omitido') || tareaPendiente) return 'te_necesita';
  if (camara.estado === 'esperando_visto_bueno') return 'listo_para_ver';
  if (camara.estado === 'listo') return 'termino';
  return null;
}
