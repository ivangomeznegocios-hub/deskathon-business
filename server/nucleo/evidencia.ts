/**
 * CANDADO "NUNCA INVENTAR" · sin evidencia no hay hallazgo.
 * Lo usan la columna (al guardar de verdad) y el arnés de pruebas. Dueño: coordinador.
 */
import { ErrorSinEvidencia, type HallazgoNuevo } from '../tipos';

/** "https://www.Instagram.com/dulce/?hl=es" → "instagram.com/dulce". null si no es una dirección web. */
export function normalizarUrl(url: string): string | null {
  try {
    const u = new URL(url.trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    const sitio = u.hostname.toLowerCase().replace(/^(www|m|mobile|l|web)\./, '');
    const ruta = decodeURIComponent(u.pathname).replace(/\/+$/, '').toLowerCase();
    return `${sitio}${ruta}`;
  } catch {
    return null;
  }
}

/** ¿`citada` es la misma página que `conocida`, o una subpágina de ella? */
function cubre(conocida: string, citada: string): boolean {
  if (conocida === citada) return true;
  // Solo si la conocida trae ruta: leer "instagram.com/dulce" no autoriza citar todo instagram.com.
  return conocida.includes('/') && citada.startsWith(`${conocida}/`);
}

export interface ReglasEvidencia {
  /** Direcciones que el agente SÍ leyó en esta corrida. */
  fuentesLeidas: Iterable<string>;
  /** Direcciones de los activos confirmados por el dueño. */
  activos: Iterable<string>;
  archivoExiste(id: string): boolean | Promise<boolean>;
}

export async function validarHallazgo(h: HallazgoNuevo, reglas: ReglasEvidencia): Promise<void> {
  if (!h.resumen?.trim()) throw new ErrorSinEvidencia('El hallazgo necesita un resumen en español claro.');
  if (!Array.isArray(h.evidencias) || h.evidencias.length === 0) {
    throw new ErrorSinEvidencia(
      'Sin evidencia no hay hallazgo. Agrega al menos una: un enlace que sí leíste, una captura del dueño, un dato que él te dio o una medición con su fecha. Si no pudiste leer nada, cierra la cámara en gris y pide la captura.',
    );
  }
  const conocidas: string[] = [];
  for (const u of [...reglas.fuentesLeidas, ...reglas.activos]) {
    const n = normalizarUrl(u);
    if (n) conocidas.push(n);
  }
  for (const e of h.evidencias) {
    if (!e.fuente?.trim()) throw new ErrorSinEvidencia('Cada evidencia debe decir de dónde salió ("Instagram", "Google Maps", "Tú nos lo dijiste").');
    switch (e.tipo) {
      case 'enlace': {
        const citada = e.url ? normalizarUrl(e.url) : null;
        if (!citada) throw new ErrorSinEvidencia('Una evidencia de tipo "enlace" necesita la dirección completa (https://…) de la página que leíste.');
        if (!conocidas.some((c) => cubre(c, citada))) {
          throw new ErrorSinEvidencia(`No puedes citar ${e.url}: esa página no se leyó en esta revisión ni es un enlace confirmado por el dueño. Léela primero o usa una fuente que sí hayas leído.`);
        }
        break;
      }
      case 'captura': {
        if (!e.archivoId || !(await reglas.archivoExiste(e.archivoId))) {
          throw new ErrorSinEvidencia('Una evidencia de tipo "captura" necesita el archivo de la captura que mandó el dueño.');
        }
        break;
      }
      case 'dato_del_dueno': {
        if (!e.cita?.trim()) throw new ErrorSinEvidencia('Una evidencia "dato_del_dueno" necesita la cita: qué te dijo el dueño, con sus palabras.');
        break;
      }
      case 'medicion': {
        if (!e.cita?.trim()) throw new ErrorSinEvidencia('Una evidencia "medicion" necesita la cita: qué se midió o buscó, el resultado y la fecha.');
        if (e.url && !normalizarUrl(e.url)) throw new ErrorSinEvidencia('La dirección de la medición no es válida.');
        break;
      }
      default:
        throw new ErrorSinEvidencia('Tipo de evidencia desconocido. Usa: enlace, captura, dato_del_dueno o medicion.');
    }
  }
}
