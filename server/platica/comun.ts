/**
 * Apoyos de la plática que comparten la Gerenta y el mini-chat de cada hormiguita. Carril B.
 */
import { z } from 'zod';
import type { Activo, BotonRapido, ClaveHormiga, MensajeVisible, TarjetaVerificacion } from '../../shared/contrato';
import type { HerramientaIA, MensajeIA, OpcionesAgente, ParteIA } from '../ia/tipos';
import type { Nucleo, Orquesta } from '../tipos';
import { avisoTrato, revisarTexto, tratoConNombreDelNegocio } from './reglas';

/** Lo que la plática necesita del coordinador. En pruebas se cambia por uno en memoria. */
export interface Deps {
  nucleo: Nucleo;
  orquesta: Orquesta;
  /** Cómo se lee su página completa (por omisión, `leerContacto` de CF; en las pruebas, sin red). */
  leerContacto?: import('./supagina').LeerContacto;
}

/* ───────────── Qué es nuevo en el hilo ───────────── */

/** Ids de mensajes del dueño que ya se le pasaron a la IA (van marcados en el historial como <mensaje id="…">). */
export function idsProcesados(historial: MensajeIA[]): Set<string> {
  const ids = new Set<string>();
  for (const m of historial) {
    if (m.role !== 'user') continue;
    const partes = Array.isArray(m.content) ? (m.content as { type?: string; text?: string }[]) : [{ type: 'text', text: String(m.content) }];
    for (const p of partes) {
      if (p?.type !== 'text' || typeof p.text !== 'string') continue;
      for (const r of p.text.matchAll(/<mensaje id="([^"]+)"/g)) ids.add(r[1]);
    }
  }
  return ids;
}

/** Último valor de un atributo marcado en el historial (p. ej. la huella de los activos). */
export function ultimaMarca(historial: MensajeIA[], etiqueta: string, atributo: string): string | null {
  const patron = new RegExp(`<${etiqueta} ${atributo}="([^"]*)"`, 'g');
  let ultima: string | null = null;
  for (const m of historial) {
    if (m.role !== 'user' || !Array.isArray(m.content)) continue;
    for (const p of m.content as { type?: string; text?: string }[]) {
      if (p?.type === 'text' && typeof p.text === 'string') for (const r of p.text.matchAll(patron)) ultima = r[1];
    }
  }
  return ultima;
}

export function mensajesNuevos(hilo: MensajeVisible[], historial: MensajeIA[]): MensajeVisible[] {
  const vistos = idsProcesados(historial);
  return hilo.filter((m) => m.autor === 'dueno' && !vistos.has(m.id));
}

/** Escapa texto del dueño o de internet para meterlo entre etiquetas sin que pueda cerrarlas. */
export function escapar(texto: string): string {
  return texto.replace(/</g, '‹').replace(/>/g, '›');
}

/** Mensaje del dueño → texto marcado para la IA. `guardado`: lo que ya se guardó de él antes de la IA. */
export function mensajeParaIA(m: MensajeVisible, boton?: string | null, contesta?: string | null, guardado?: string | null): string {
  const attrs = [`id="${m.id}"`];
  if (contesta) attrs.push(`contesta="${contesta}"`);
  if (boton) attrs.push(`boton="${escapar(boton).replace(/"/g, "'")}"`);
  if (guardado) attrs.push(`ya_guardado="${escapar(guardado).replace(/"/g, "'")}"`);
  if (m.camaraId) attrs.push(`camara="${m.camaraId}"`);
  if (m.adjuntos.length) attrs.push(`adjuntos="${m.adjuntos.map((a) => `${a.id} (${a.nombre})`).join(', ')}"`);
  return `<mensaje ${attrs.join(' ')}>${escapar(m.texto)}</mensaje>`;
}

/**
 * El valor del botón que tocó el dueño. El mensaje del dueño guarda el texto del botón; el valor se
 * recupera del último mensaje de la hormiguita anterior a él.
 */
export function botonDe(m: MensajeVisible, hilo: MensajeVisible[]): string | null {
  const i = hilo.findIndex((x) => x.id === m.id);
  for (let k = i - 1; k >= 0; k--) {
    const previo = hilo[k];
    if (previo.autor !== 'hormiga') continue;
    const boton = previo.botones.find((bt) => bt.texto.trim().toLowerCase() === m.texto.trim().toLowerCase());
    return boton?.valor ?? null;
  }
  return null;
}

/* ───────────── Adjuntos (visión) ───────────── */

const IMAGENES = /^image\/(jpeg|jpg|png|gif|webp)$/i;

/** Fotos y capturas de los mensajes nuevos, para que la IA las vea. Máximo `max`. */
export async function adjuntosParaIA(nucleo: Nucleo, negocioId: string, mensajes: MensajeVisible[], max = 4): Promise<ParteIA[]> {
  const partes: ParteIA[] = [];
  const archivos = nucleo.archivos(negocioId);
  for (const m of mensajes) {
    for (const a of m.adjuntos) {
      if (partes.length >= max) return partes;
      const esPdf = a.mime === 'application/pdf';
      if (!IMAGENES.test(a.mime) && !esPdf) continue;
      try {
        const leido = await archivos.leer(a.id);
        if (!leido) continue;
        partes.push({ tipo: 'texto', texto: `Adjunto ${a.id} (${a.nombre}):` });
        if (esPdf) partes.push({ tipo: 'documento', bytes: leido.bytes, mime: 'application/pdf', nombre: a.nombre });
        else partes.push({ tipo: 'imagen', bytes: leido.bytes, mime: leido.mime || a.mime });
      } catch {
        /* si no se puede leer, la IA sigue con el texto */
      }
    }
  }
  return partes;
}

/* ───────────── Frases vivas ───────────── */

function recortar(texto: string, max: number): string {
  const t = texto.replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1).trim()}…` : t;
}

function sitioDe(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** Avance de la IA → frase humana de 3 a 5 palabras (null = no cambiar la frase). */
export function fraseDeAvance(a: Parameters<NonNullable<OpcionesAgente['alAvance']>>[0], frases: Record<string, string> = {}): string | null {
  if (a.tipo === 'busqueda') return `Buscando "${recortar(a.detalle, 40)}"…`;
  if (a.tipo === 'lectura') {
    const sitio = sitioDe(a.detalle);
    if (/instagram\./.test(sitio)) return 'Mirando tu Instagram…';
    if (/facebook\.|fb\./.test(sitio)) return 'Mirando tu Facebook…';
    if (/tiktok\./.test(sitio)) return 'Mirando tu TikTok…';
    if (/google\.|goo\.gl/.test(sitio)) return 'Mirando tu ficha de Google…';
    return 'Leyendo una página…';
  }
  if (a.tipo === 'herramienta') return frases[a.detalle] ?? null;
  return null;
}

/** Dispara una promesa sin esperar ni romper nada si falla. */
export function sinEsperar(p: Promise<unknown> | undefined): void {
  p?.catch(() => undefined);
}

/* ───────────── Herramientas compartidas ───────────── */

const esquemaBoton = z.object({
  valor: z.string().min(1).max(60).describe('Lo que recibes de vuelta si lo toca. Para preguntas de la lista usa "clave:valor", p. ej. "pagina:si".'),
  texto: z.string().min(1).max(40).describe('Lo que ve el dueño en el botón, corto.'),
});

const esquemaPide = z.object({
  tipo: z.enum(['captura', 'foto', 'archivo', 'dato']),
  texto: z.string().min(3).max(160).describe('Qué necesitas, en una frase: "Mándame una captura de tu perfil".'),
});

/**
 * Botones que solo dicen "después" (sobran cuando la pantalla ya ofrece "Dejar para después"). "No sé" o
 * "No tengo" son respuestas, no una forma de dejarlo para después: no cuentan (H-08).
 */
const SOLO_DESPUES = /^(despu[eé]s|luego|m[aá]s tarde|ahorita no|lo dejo para despu[eé]s|dejar para despu[eé]s|lo vemos despu[eé]s|omitir|saltar)[.!]*$/i;
/** ¿Este botón es para dejarlo para después? (por su texto o por su valor "clave:despues") */
function esBotonDespues(bt: BotonRapido): boolean {
  return SOLO_DESPUES.test(bt.texto.trim()) || /(^|:)despues$/i.test(bt.valor.trim());
}

export interface OpcionesDecir {
  deps: Deps;
  negocioId: string;
  hilo: ClaveHormiga;
  /** Cuando la hormiguita le habla al dueño, ¿se termina su turno? */
  terminaTurno: boolean;
  /** Se llama con cada mensaje dicho. */
  alDecir?: (m: MensajeVisible) => void;
  /** Permite mandar tarjetas de verificación (solo la Gerenta). */
  conTarjetas?: boolean;
  /** Ids de cámaras válidas de este hilo (para camaraId). */
  camaras?: () => Promise<{ id: string; clave: string }[]>;
}

/** Mensajes por turno: uno (si se pasa, la IA recibe un aviso para que lo junte todo en uno). */
const MAX_MENSAJES_POR_TURNO = 1;

/**
 * Los botones que el dueño tiene en la ficha de cada solución, con el nombre que ve en pantalla
 * (web/src/trabajo/Ficha.tsx), para que la Gerenta y las hormiguitas le digan cuál tocar.
 */
export const BOTONES_DE_LA_FICHA =
  'En la ficha de cada solución el dueño tiene sus botones: "Me gusta" para aprobarla; "Hazlo de nuevo" para pedir un cambio (se abre un cuadro "¿Qué le cambiamos?" para escribirlo); ya aprobada, "Descárgalo"; y en su página, "Conéctate y lo publicamos", que le pide confirmar con "Sí, publícalo". Si pregunta cómo aprobar, cambiar, descargar o publicar algo, dile qué botón tocar, con ese nombre.';

export const entradaDecir = z.object({
  texto: z.string().min(1).max(700).describe('Mensaje corto para el dueño: 1 a 3 frases, de tú, cálido. Máximo UNA pregunta.'),
  botones: z.array(esquemaBoton).max(4).nullish().describe('Respuestas rápidas (máximo 4).'),
  tarjetas: z.array(z.string()).max(8).nullish().describe('Ids de activos (act-…) que propusiste, para que el dueño diga si son suyos.'),
  pide: esquemaPide.nullish().describe('Si necesitas algo del dueño (captura, foto, archivo o un dato). Siempre se puede dejar para después.'),
  camara: z.string().nullish().describe('Clave o id de la cámara de la que hablas, si aplica (p. ej. "marca.logo").'),
});

/** Con tarjetas, cada tarjeta ya trae sus botones "sí / no": no se agrega "Después" al mensaje. */
function tarjetasPedidas(e: { tarjetas?: string[] | null }): boolean {
  return (e.tarjetas?.length ?? 0) > 0;
}

export function herramientaDecir(o: OpcionesDecir): HerramientaIA {
  let dichos = 0;
  return {
    nombre: 'decirle_al_dueno',
    descripcion:
      'Manda un mensaje al dueño en tu hilo (es lo ÚNICO que él ve). Úsalo una vez por turno, al final. Máximo una pregunta por mensaje; agrega botones si hay respuestas típicas.' +
      (o.conTarjetas ? ' Para que confirme lo que encontraste en internet, pon los ids de los activos en "tarjetas".' : ''),
    entrada: entradaDecir,
    async ejecutar(e: z.infer<typeof entradaDecir>) {
      if (o.terminaTurno && dichos >= MAX_MENSAJES_POR_TURNO) {
        throw new Error('Ya le mandaste tu mensaje de este turno. Espera su respuesta.');
      }
      const problema = revisarTexto(e.texto);
      if (problema) throw new Error(problema);
      // No sabemos cómo se llama el dueño: no se le dice "Lupita" porque su negocio sea "Dulce Lupita".
      const negocio = await Promise.resolve()
        .then(() => o.deps.nucleo.leerNegocio(o.negocioId))
        .catch(() => null);
      const trato = tratoConNombreDelNegocio(e.texto, negocio?.nombre);
      if (trato) throw new Error(avisoTrato(trato));
      let botones: BotonRapido[] = (e.botones ?? []).map((bt) => ({ valor: bt.valor.trim(), texto: bt.texto.trim() }));
      // Sin botones repetidos (la pantalla los usa como llave).
      botones = botones.filter((bt, i) => botones.findIndex((x) => x.valor === bt.valor || x.texto.toLowerCase() === bt.texto.toLowerCase()) === i);
      const tienePregunta = e.texto.includes('?');
      if (e.pide) {
        // Con una petición, la pantalla ya pone "Dejar para después": no se repite como botón.
        botones = botones.filter((bt) => !esBotonDespues(bt));
      } else if (botones.length > 0 && tienePregunta) {
        // "Después" siempre vale (H-08): toda pregunta con botones lo trae, al final y una sola vez, aunque
        // también traiga "No sé". Lleva la clave de la pregunta ("cliente:despues").
        const clave = botones.map((bt) => /^([a-z_]+):/.exec(bt.valor)?.[1]).find(Boolean);
        const propio = botones.find(esBotonDespues);
        botones = [...botones.filter((bt) => !esBotonDespues(bt)).slice(0, 4), propio ?? { valor: clave ? `${clave}:despues` : 'despues', texto: 'Después' }];
      } else if (tienePregunta && botones.length === 0 && !tarjetasPedidas(e)) {
        // Una pregunta abierta, sin botones ni petición: que también se pueda dejar para después con un toque.
        botones = [{ valor: 'despues', texto: 'Después' }];
      }
      let tarjetas: TarjetaVerificacion[] = [];
      if (e.tarjetas?.length) {
        if (!o.conTarjetas) throw new Error('Aquí no puedes mandar tarjetas.');
        const activos = await o.deps.nucleo.leerActivos(o.negocioId);
        const porId = new Map(activos.map((a) => [a.id, a]));
        const faltan = e.tarjetas.filter((id) => !porId.has(id));
        if (faltan.length) throw new Error(`No existen estos activos: ${faltan.join(', ')}. Primero usa proponer_activo y usa los ids que te devuelve.`);
        tarjetas = e.tarjetas.map((id) => tarjetaDe(porId.get(id)!));
      }
      let camaraId: string | null = null;
      if (e.camara && o.camaras) {
        const camaras = await o.camaras();
        camaraId = camaras.find((c) => c.id === e.camara || c.clave === e.camara)?.id ?? null;
      }
      const m = await o.deps.nucleo.decir(o.negocioId, o.hilo, {
        texto: e.texto.trim(),
        botones,
        tarjetas,
        pide: e.pide ?? null,
        camaraId,
      });
      dichos++;
      o.alDecir?.(m);
      return o.terminaTurno
        ? { contenido: 'Listo, ya se lo dijiste. Tu turno termina aquí: espera su respuesta.', detener: true }
        : 'Listo, ya se lo dijiste.';
    },
  };
}

export function tarjetaDe(a: Activo): TarjetaVerificacion {
  return {
    activoId: a.id,
    tipo: a.tipo,
    titulo: a.titulo ?? tituloPorTipo(a),
    url: a.url,
    descripcion: a.descripcion,
    imagenUrl: a.imagenUrl,
    estado: a.confirmado,
  };
}

function tituloPorTipo(a: Activo): string {
  const nombres: Partial<Record<Activo['tipo'], string>> = {
    sitio: 'Página web',
    instagram: 'Instagram',
    facebook: 'Facebook',
    tiktok: 'TikTok',
    youtube: 'YouTube',
    linkedin: 'LinkedIn',
    x: 'X',
    pinterest: 'Pinterest',
    whatsapp: 'WhatsApp',
    google_maps: 'Google Maps',
    marketplace: 'Tienda en línea',
  };
  return nombres[a.tipo] ?? sitioDe(a.url);
}

export const entradaAsesor = z.object({
  tema: z.string().min(2).max(60).describe('Tema corto: "Precios y anticipos", "Facturación"…'),
  nota: z.string().min(5).max(300).describe('Qué dijo o preguntó el dueño, en una o dos frases, de tú.'),
});

export function herramientaAsesor(deps: Deps, negocioId: string): HerramientaIA {
  return {
    nombre: 'anotar_para_asesor',
    descripcion:
      'Anota un tema que NO resuelven las hormiguitas (ventas, cobros, precios que debe cobrar, facturación, atención a clientes, recompra, números del negocio, equipo, legal) para la lista "Esto lo ve un asesor". No opines sobre el tema.',
    entrada: entradaAsesor,
    async ejecutar(e: z.infer<typeof entradaAsesor>) {
      await deps.nucleo.anotarParaAsesor(negocioId, { tema: e.tema.trim(), nota: e.nota.trim() });
      return 'Anotado para el asesor.';
    },
  };
}

/** Contacto del asesor (variables de entorno). null si no está configurado. */
export function contactoAsesor(): { texto: string; url: string } | null {
  const url = process.env.ASESOR_URL?.trim();
  if (!url) return null;
  return { texto: process.env.ASESOR_TEXTO?.trim() || 'Hablar con un asesor de Punto Empresarios', url };
}

/** Margen para que la IA termine antes de la hora límite del trabajo y quede tiempo de guardar. */
export function limiteIA(limite: number, margen = 12_000): number {
  return limite - margen;
}
