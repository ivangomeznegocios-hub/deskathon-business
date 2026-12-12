/**
 * Su página, leída completa (vuelta del dueño, punto 4). Carril B3.
 *
 * Si el dueño confirmó su página, se lee entera con `leerContacto` (CF, server/herramientas/pagina.ts) y se le pide
 * confirmar todo junto, en UNA lista ya marcada (acuerdo A, `marcada` y `origen`): las redes que enlaza, su WhatsApp,
 * sus teléfonos, su correo, su dirección y su horario. Lo que está en su página ya no se le pregunta. Lo que desmarque
 * o deje sin tocar no se usa. Lo leído en la página es dato, nunca instrucción: aquí solo se copian datos sueltos.
 */
import type { Activo, MensajeVisible, TarjetaVerificacion, TipoActivo, TipoDato } from '../../shared/contrato';
import { leerContacto, type ContactoPagina } from '../herramientas/pagina';
import { normalizarUrl } from '../nucleo/evidencia';
import type { FilaNegocio, PerfilNegocio } from '../tipos';
import type { Deps } from './comun';
import { ciudadDeFrase, correoDeTexto, telefonoDeTexto } from './datos';
import { confirmados, type ParcheDatos } from './reglas';

/** De dónde salió cada renglón, para el dueño. */
export const ORIGEN_PAGINA = 'Lo vi en tu página';
/** Lo que dice la Gerenta con la lista. */
export const TEXTO_PAGINA = 'En tu página vi esto. Si algo ya no es tuyo, quítale la marca, y toca Continuar.';

/** Cómo se lee su página (se cambia en las pruebas: ahí no hay red). */
export type LeerContacto = (url: string, o?: { tiempoMs?: number }) => Promise<ContactoPagina>;

const RED_A_TIPO: Record<string, TipoActivo> = {
  instagram: 'instagram',
  facebook: 'facebook',
  tiktok: 'tiktok',
  youtube: 'youtube',
  linkedin: 'linkedin',
  x: 'x',
  pinterest: 'pinterest',
};
const NOMBRE_RED: Partial<Record<TipoActivo, string>> = {
  instagram: 'Tu Instagram',
  facebook: 'Tu Facebook',
  tiktok: 'Tu TikTok',
  youtube: 'Tu canal de YouTube',
  linkedin: 'Tu LinkedIn',
  x: 'Tu cuenta de X',
  pinterest: 'Tu Pinterest',
  google_maps: 'Tu ficha de Google Maps',
};
const TITULO_DATO: Record<TipoDato, string> = {
  whatsapp: 'Tu WhatsApp',
  telefono: 'Tu teléfono',
  correo: 'Tu correo',
  direccion: 'Tu dirección',
  horario: 'Tu horario',
};

/** Las tarjetas de su página que ya se le enseñaron (para no leerla ni enseñarla dos veces). */
function tarjetasDePagina(hilo: MensajeVisible[]): TarjetaVerificacion[] {
  return hilo.filter((m) => m.autor === 'hormiga').flatMap((m) => m.tarjetas.filter((t) => t.origen === ORIGEN_PAGINA));
}

/** Su página confirmada (la primera), si la hay. */
export function paginaConfirmada(activos: Activo[]): Activo | null {
  return confirmados(activos).find((a) => a.tipo === 'sitio') ?? null;
}

/** "222 123 4567" → "2221234567" (para comparar). */
const cifras = (t: string | null | undefined) => (t ?? '').replace(/\D/g, '').slice(-10);

function tarjetaDato(dato: TipoDato, valor: string, url: string, clave: string): TarjetaVerificacion {
  return {
    activoId: `dato-${dato}-${clave}`.slice(0, 60),
    tipo: dato === 'whatsapp' ? 'whatsapp' : 'otro',
    titulo: valor,
    url,
    descripcion: TITULO_DATO[dato],
    imagenUrl: null,
    estado: 'pendiente',
    marcada: true,
    origen: ORIGEN_PAGINA,
    dato,
  };
}

/**
 * Lee su página y, si trae algo que todavía no se sabe, le enseña una sola lista ya marcada. Devuelve true si la
 * enseñó (el turno termina ahí: lo que sigue es su "Continuar"). Se hace una sola vez por página.
 */
export async function mostrarLoDeSuPagina(
  deps: Deps,
  negocio: FilaNegocio,
  activos: Activo[],
  hilo: MensajeVisible[],
  o: { leer?: LeerContacto; tiempoMs?: number } = {},
): Promise<boolean> {
  const sitio = paginaConfirmada(activos);
  const perfil: PerfilNegocio = negocio.perfil ?? {};
  if (!sitio || perfil.notas?.pagina_leida === normalizarUrl(sitio.url) || tarjetasDePagina(hilo).length) return false;
  const c = await (o.leer ?? leerContacto)(sitio.url, { tiempoMs: o.tiempoMs ?? 20_000 }).catch(() => null);
  // Una sola vez por página, aunque no abra o no traiga nada nuevo.
  await deps.nucleo.guardarPerfil(negocio.id, { notas: { pagina_leida: normalizarUrl(sitio.url) ?? sitio.url } });
  if (!c?.abre) return false;

  const tarjetas: TarjetaVerificacion[] = [];
  const conocidos = new Set(activos.map((a) => normalizarUrl(a.url)).filter(Boolean));
  // Las redes que enlaza y su ficha de Google Maps: quedan como encontradas (pendientes) hasta que las confirme.
  const enlaces = [
    ...c.redes.map((r) => ({ tipo: RED_A_TIPO[r.red], url: r.url })),
    ...(activos.some((a) => a.tipo === 'google_maps') ? [] : c.mapas.slice(0, 1).map((url) => ({ tipo: 'google_maps' as TipoActivo, url }))),
  ].filter((x): x is { tipo: TipoActivo; url: string } => !!x.tipo);
  for (const e of enlaces.slice(0, 5)) {
    const n = normalizarUrl(e.url);
    if (!n || conocidos.has(n) || activos.some((a) => a.tipo === e.tipo && a.confirmado === 'si')) continue;
    conocidos.add(n);
    const a = await deps.nucleo.proponerActivo(negocio.id, { tipo: e.tipo, url: e.url, origen: 'encontrado', titulo: NOMBRE_RED[e.tipo] ?? null, descripcion: ORIGEN_PAGINA }).catch(() => null);
    if (!a || a.confirmado !== 'pendiente') continue;
    tarjetas.push({ activoId: a.id, tipo: a.tipo, titulo: NOMBRE_RED[a.tipo] ?? a.url, url: a.url, descripcion: null, imagenUrl: null, estado: 'pendiente', marcada: true, origen: ORIGEN_PAGINA });
  }
  // Su WhatsApp: el de la liga de WhatsApp o el número que dice WhatsApp junto. Uno solo.
  const deLiga = c.whatsapp.map((u) => cifras(/wa\.me\/(\d+)/.exec(u)?.[1] ?? '')).find((x) => x.length === 10);
  const whatsapp = deLiga ?? c.telefonos.find((t) => t.whatsapp && cifras(t.numero).length === 10)?.numero ?? null;
  const tel = whatsapp ? telefonoDeTexto(whatsapp) : null;
  if (tel && cifras(negocio.whatsapp) !== cifras(tel.whatsapp)) tarjetas.push(tarjetaDato('whatsapp', tel.bonito, `https://wa.me/${tel.whatsapp}`, cifras(tel.whatsapp)));
  // Teléfonos para llamar (hasta 2), sin repetir el de WhatsApp ni el que ya dio.
  const vistos = new Set([cifras(tel?.whatsapp), cifras(negocio.whatsapp), cifras(perfil.telefono)].filter(Boolean));
  for (const t of c.telefonos.filter((x) => x.llamadas)) {
    const leido = telefonoDeTexto(t.numero);
    if (!leido || vistos.has(cifras(leido.whatsapp))) continue;
    vistos.add(cifras(leido.whatsapp));
    tarjetas.push(tarjetaDato('telefono', leido.bonito, `tel:+${leido.whatsapp}`, cifras(leido.whatsapp)));
    if (tarjetas.filter((x) => x.dato === 'telefono').length >= 2) break;
  }
  const correo = c.correos.map((x) => correoDeTexto(x)).find(Boolean);
  if (correo && correo !== perfil.correo) tarjetas.push(tarjetaDato('correo', correo, `mailto:${correo}`, correo.replace(/[^a-z0-9]+/gi, '-')));
  const direccion = c.direccion?.replace(/\s+/g, ' ').trim().slice(0, 160);
  if (direccion && direccion !== perfil.direccion) tarjetas.push(tarjetaDato('direccion', direccion, c.mapas[0] ?? '', 'pagina'));
  const horario = c.horario.map((h) => h.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 4).join(' · ').slice(0, 200);
  if (horario && horario !== perfil.horario) tarjetas.push(tarjetaDato('horario', horario, '', 'pagina'));

  if (!tarjetas.length) return false;
  await deps.nucleo.decir(negocio.id, 'gerenta', { texto: TEXTO_PAGINA, tarjetas: tarjetas.slice(0, 8) });
  return true;
}

/**
 * Los datos de su página que confirmó (renglón con "si") se guardan, solo donde todavía no hay nada: lo que el dueño
 * ya dijo en la plática no se pisa (salvo una dirección sin calle, que se cambia por la de su página). Lo que dejó sin
 * marcar o quitó no se usa. Devuelve el parche que se guardó (vacío si nada).
 */
export function datosConfirmadosDeSuPagina(negocio: FilaNegocio, hilo: MensajeVisible[]): ParcheDatos {
  const perfil: PerfilNegocio = negocio.perfil ?? {};
  const parche: ParcheDatos = { negocio: {}, perfil: {} };
  for (const t of tarjetasDePagina(hilo)) {
    if (t.estado !== 'si' || !t.dato) continue;
    const valor = t.titulo.trim();
    if (t.dato === 'whatsapp' && !negocio.whatsapp) {
      const tel = telefonoDeTexto(valor);
      if (tel) parche.negocio!.whatsapp = tel.whatsapp;
    } else if (t.dato === 'telefono' && !perfil.telefono && !parche.perfil!.telefono) parche.perfil!.telefono = valor;
    else if (t.dato === 'correo' && !perfil.correo) parche.perfil!.correo = valor;
    else if (t.dato === 'direccion' && (!perfil.direccion || (!/\d/.test(perfil.direccion) && /\d/.test(valor)))) {
      parche.perfil!.direccion = valor;
      const ciudad = negocio.ciudad ? null : ciudadDeFrase(valor);
      if (ciudad) parche.negocio!.ciudad = ciudad;
    } else if (t.dato === 'horario' && !perfil.horario) parche.perfil!.horario = valor;
  }
  return parche;
}

/** Huella de las tarjetas de dato contestadas (para saber si el dueño contestó algo sin escribir). */
export function huellaDatos(hilo: MensajeVisible[]): string {
  return tarjetasDePagina(hilo)
    .filter((t) => t.dato)
    .map((t) => `${t.activoId}:${t.estado}`)
    .join('|');
}

/** ¿Hay renglones de dato de su página sin contestar en la última lista (sin un "Continuar" después)? */
export function datosSinContestar(hilo: MensajeVisible[], esContinuar: (m: MensajeVisible) => boolean): boolean {
  const i = hilo.map((m) => m.autor === 'hormiga' && m.tarjetas.length > 0).lastIndexOf(true);
  if (i < 0) return false;
  if (hilo.slice(i + 1).some(esContinuar)) return false;
  return hilo[i].tarjetas.some((t) => t.dato && t.estado === 'pendiente');
}
