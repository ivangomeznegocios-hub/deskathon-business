/**
 * Preguntas que la página, la liga única y los dominios le dejan al dueño en su mini-chat.
 *
 * Sin insistir: al rehacer una solución ("Hazlo de nuevo"), lo que ya se le preguntó en esa plática no se
 * vuelve a preguntar (mismo texto o mismo dato pedido). Lo que falta sigue a la vista en la ficha.
 *
 * Dueño: carril D (landing).
 */

import type { BotonRapido, MensajeVisible, PeticionDueno } from '../../../shared/contrato';

export interface PreguntaDueno {
  texto: string;
  botones?: BotonRapido[];
  pide?: PeticionDueno | null;
}

function clave(t: string | null | undefined): string {
  return (t ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim();
}

/**
 * Quita las preguntas que ya se hicieron en esta plática: mismo texto, o el mismo dato pedido
 * ("Tu número de WhatsApp para recibir cotizaciones"). `porDatoPedido: false` solo compara el texto.
 */
export function sinPreguntasRepetidas<T extends PreguntaDueno>(
  preguntas: T[],
  hilo: readonly Pick<MensajeVisible, 'autor' | 'texto' | 'pide'>[] | null | undefined,
  opciones: { porDatoPedido?: boolean } = {},
): T[] {
  const porDatoPedido = opciones.porDatoPedido ?? true;
  const textos = new Set<string>();
  const pedidos = new Set<string>();
  for (const m of hilo ?? []) {
    if (m.autor !== 'hormiga') continue;
    if (m.texto?.trim()) textos.add(clave(m.texto));
    if (m.pide?.texto?.trim()) pedidos.add(clave(m.pide.texto));
  }
  const vistas = new Set<string>();
  return preguntas.filter((p) => {
    const t = clave(p.texto);
    if (!t || textos.has(t) || vistas.has(t)) return false;
    if (porDatoPedido && p.pide?.texto && pedidos.has(clave(p.pide.texto))) return false;
    vistas.add(t);
    return true;
  });
}

/* ═══════════════ Datos que el dueño dio en su comentario de «Hazlo de nuevo» y no están guardados ═══════════════ */

export type DatoPendiente = 'direccion' | 'whatsapp' | 'telefono' | 'horario' | 'precios';

const DATOS: Record<DatoPendiente, { nombre: string; femenino: boolean; plural: boolean; pide: string }> = {
  direccion: { nombre: 'tu dirección', femenino: true, plural: false, pide: 'La dirección de tu negocio' },
  whatsapp: { nombre: 'tu WhatsApp', femenino: false, plural: false, pide: 'Tu número de WhatsApp para recibir cotizaciones' },
  telefono: { nombre: 'tu teléfono', femenino: false, plural: false, pide: 'Tu teléfono' },
  horario: { nombre: 'tu horario', femenino: false, plural: false, pide: 'Tu horario de atención' },
  precios: { nombre: 'tus precios', femenino: false, plural: true, pide: 'Lista de precios (opcional)' },
};

const ORDEN: DatoPendiente[] = ['direccion', 'whatsapp', 'telefono', 'horario', 'precios'];

function forma(tipos: DatoPendiente[]) {
  const lista = ORDEN.filter((t) => tipos.includes(t));
  const nombres = lista.map((t) => DATOS[t].nombre);
  const uno = lista.length === 1 ? DATOS[lista[0]!] : null;
  const plural = !uno || uno.plural;
  return {
    lista,
    nombres: nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}` : (nombres[0] ?? ''),
    pron: plural ? 'los' : uno?.femenino ? 'la' : 'lo',
    esta: plural ? 'están' : 'está',
    salga: plural ? 'salgan' : 'salga',
  };
}

/** Lo que escribió el dueño en «Hazlo de nuevo» (sin las correcciones que agrega la revisión de calidad). */
export function comentarioDelDueno(instruccion: string | null | undefined): string {
  return ((instruccion ?? '').split(/\n*Correcciones de la revisi[oó]n de calidad/i)[0] ?? '').trim();
}

/** Para la ficha: "Tu dirección todavía no está en tu página: escríbemela en el chat para guardarla y la agrego." */
export function avisoDatosDelComentario(tipos: DatoPendiente[], donde = 'tu página'): string | null {
  const f = forma(tipos);
  if (f.lista.length === 0) return null;
  const inicio = f.nombres.charAt(0).toUpperCase() + f.nombres.slice(1);
  return `${inicio} todavía no ${f.esta} en ${donde}: escríbeme${f.pron} en el chat para guardar${f.pron} y ${f.pron} agrego.`;
}

/** Para el mini-chat: le pide el primero de esos datos (sin insistir si ya se le pidió con las mismas palabras). */
export function preguntaDatosDelComentario(tipos: DatoPendiente[], donde = 'tu página'): PreguntaDueno | null {
  const f = forma(tipos);
  if (f.lista.length === 0) return null;
  return {
    texto: `En tu comentario me diste ${f.nombres}. Para guardar${f.pron} y que ${f.salga} igual en todo lo que te preparamos, ¿me ${f.pron} escribes aquí? En cuanto ${f.pron} tenga, ${f.pron} agrego a ${donde}.`,
    botones: [{ valor: 'despues', texto: 'Después' }],
    pide: { tipo: 'dato', texto: DATOS[f.lista[0]!].pide },
  };
}

/** Lo que se pide para cada dato (para no pedir lo mismo dos veces en la misma tanda). */
export function pideDeDato(tipo: DatoPendiente): string {
  return DATOS[tipo].pide;
}
