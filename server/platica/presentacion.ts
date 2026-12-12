/**
 * Presentación de cada hormiguita (acuerdo B de la vuelta del dueño). Carril B3.
 *
 * Es el primer mensaje de su hilo: qué hace y qué pedirle, en una frase, y a lo más UNA pregunta: la que más les
 * sirve a sus habitaciones, con su salida "Después". Si ese dato ya se sabe, no pregunta: dice con qué se pone a
 * trabajar. Así la Gerenta pregunta a lo más 2 cosas generales y lo demás (logo, redes, página, WhatsApp…) lo
 * pregunta quien lo usa, al presentarse.
 *
 * La respuesta del dueño la lee el mini-chat (`respuestaDePresentacion` en hormiga.ts): se guarda limpia con las
 * mismas reglas que la Gerenta y sus habitaciones se revisan otra vez con ese dato.
 */
import type { Activo, BotonRapido, ClaveRama, MensajeVisible, PeticionDueno, TipoActivo } from '../../shared/contrato';
import type { FilaNegocio } from '../tipos';
import { claveDePeticion, confirmados, pendientes, type ClavePendiente, type Pendiente } from './reglas';

export interface Presentacion {
  /** Una frase de quién es y qué hace, y la pregunta (o con qué se pone a trabajar). */
  texto: string;
  botones: BotonRapido[];
  pide: PeticionDueno | null;
  /** La pregunta que hace, para leer la respuesta. null = no pregunta nada. */
  clave: ClavePendiente | null;
}

/** Quién es y qué le puedes pedir, en una frase. */
const QUIEN: Record<ClaveRama, string> = {
  marca: 'Soy Marca: me encargo de tu logo, tus colores y tus textos, y me puedes pedir cualquier cambio de tu imagen.',
  // "Veo qué redes te convienen" (no "reviso tus redes"): vale también para quien no tiene ninguna.
  redes: 'Soy Redes: veo qué redes te convienen y te dejo lista tu primera semana de publicaciones; pídeme ideas o textos cuando quieras.',
  visibilidad: 'Soy Visibilidad: veo que te encuentren en Google y en Google Maps, con buenas reseñas; pregúntame lo que quieras de eso.',
  infraestructura: 'Soy Infraestructura: me encargo de tu página, tu cotizador y tu liga para tus perfiles; pídeme cambios cuando quieras.',
  publicidad: 'Soy Publicidad: te preparo anuncios listos para cuando quieras lanzarlos, y nada se publica sin ti.',
};

/** Lo que cada una pregunta, en orden: la primera que haga falta. */
const PREGUNTAS: Record<ClaveRama, ClavePendiente[]> = {
  marca: ['logo', 'marca_registrada'],
  redes: ['redes'],
  visibilidad: ['donde_atiende', 'ciudad'],
  infraestructura: ['enlace_pagina', 'pagina', 'whatsapp'],
  publicidad: ['cliente'],
};

/** Habitaciones que se vuelven a revisar cuando llega la respuesta a cada pregunta. */
export const CAMARAS_DE_PREGUNTA: Partial<Record<ClavePendiente, string[]>> = {
  logo: ['marca.logo', 'marca.colores'],
  marca_registrada: ['marca.registro'],
  redes: ['redes.cuales', 'redes.contenido', 'redes.frecuencia', 'redes.perfiles', 'redes.usuario', 'redes.historias'],
  donde_atiende: ['visibilidad.ficha', 'visibilidad.resenas', 'visibilidad.pedir_resenas', 'visibilidad.datos', 'visibilidad.google'],
  ciudad: ['visibilidad.ficha', 'visibilidad.resenas', 'visibilidad.pedir_resenas', 'visibilidad.datos', 'visibilidad.google'],
  pagina: ['infra.pagina', 'infra.cotizador', 'infra.whatsapp'],
  enlace_pagina: ['infra.pagina', 'infra.cotizador', 'infra.whatsapp'],
  whatsapp: ['infra.whatsapp', 'infra.pagina'],
  cliente: ['publicidad.anuncios'],
};

const NOMBRE_RED: Partial<Record<TipoActivo, string>> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  x: 'X',
  pinterest: 'Pinterest',
};

function lista(xs: string[]): string {
  return xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`;
}

/** Sin la pregunta hecha para la Gerenta ("¡Qué bien! ¿Me pasas…?" → "¿Me pasas…?"). */
export function soloLaPregunta(p: Pendiente): string {
  return p.texto.replace(/^¡[^!]*!\s*/, '');
}

/** Con qué se pone a trabajar, cuando no le hace falta preguntar nada. */
function conQueTrabaja(rama: ClaveRama, negocio: FilaNegocio, activos: Activo[]): string {
  const suyos = confirmados(activos);
  const redes = [...new Set(suyos.map((a) => NOMBRE_RED[a.tipo]).filter((x): x is string => !!x))];
  const pagina = suyos.some((a) => a.tipo === 'sitio');
  const mapa = suyos.some((a) => a.tipo === 'google_maps');
  switch (rama) {
    case 'marca':
      return redes.length || pagina
        ? `Con tu ${redes.length ? redes[0] : 'página'} ya tengo de dónde ver tu logo y tus colores: me pongo a trabajar.`
        : 'Con lo que me contaste me pongo a trabajar en tu imagen.';
    case 'redes':
      return redes.length ? `Ya tengo tu ${lista(redes)}: me pongo a revisarl${redes.length > 1 ? 'os' : 'o'}.` : 'Me pongo a trabajar en eso.';
    case 'visibilidad':
      return mapa
        ? 'Ya tengo tu ficha de Google Maps: me pongo a revisarla, con tus reseñas.'
        : `Me pongo a buscarte en Google${negocio.ciudad ? ` y en Google Maps en ${negocio.ciudad}` : ''}.`;
    case 'infraestructura':
      return pagina ? 'Ya tengo tu página: me pongo a revisar cómo se ve en el celular.' : 'Me pongo a armarte tu página con cotizador.';
    case 'publicidad':
      return 'Me pongo a ver si ya tienes anuncios y dónde te conviene anunciarte.';
  }
}

/**
 * La presentación de una hormiguita con lo que hoy se sabe del negocio. `activos`: los que cuentan (sin los que el
 * dueño dejó sin marcar en su lista).
 */
export function presentacionDe(rama: ClaveRama, negocio: FilaNegocio, activos: Activo[]): Presentacion {
  const quien = QUIEN[rama];
  const faltan = pendientes(negocio, activos, negocio.perfil ?? {}, { presentacion: true });
  const p = PREGUNTAS[rama].map((clave) => faltan.find((x) => x.clave === clave)).find(Boolean);
  if (!p) return { texto: `${quien} ${conQueTrabaja(rama, negocio, activos)}`, botones: [], pide: null, clave: null };
  // Siempre con salida "Después" (acuerdo B), también en lo que se contesta escribiendo o subiendo algo.
  const despues = p.botones.some((b) => /(^|:)despues$/.test(b.valor)) ? [] : [{ valor: `${p.clave}:despues`, texto: 'Después' }];
  // Con el botón "Después" ya no hace falta decirlo en el texto.
  const pregunta = soloLaPregunta(p).replace(/\s*Si prefieres, lo vemos después\.?$/, '');
  return { texto: `${quien} ${pregunta}`, botones: [...p.botones, ...despues], pide: p.pide ?? null, clave: p.clave };
}

/** Lo que una pregunta de su revisora quiere saber y ya se sabe por otro lado (lo contestó escribiendo, p. ej.). */
function yaSeSabe(q: MensajeVisible, negocio: FilaNegocio): boolean {
  const p = negocio.perfil ?? {};
  const notas = p.notas ?? {};
  const valores = q.botones.map((b) => b.valor);
  if (valores.some((v) => v.startsWith('marca_registrada_'))) return !!p.marcaRegistrada || Object.keys(notas).some((k) => /^marca.?registrada$|registro.?de.?marca/i.test(k));
  if (valores.some((v) => v.startsWith('anuncios_'))) return !!notas.anuncios;
  if (valores.some((v) => v.startsWith('telefonos_'))) return !!notas.telefonos;
  return false;
}

/**
 * La pregunta con botones que su revisora ya le dejó en su hilo y sigue sin contestar (con el llamado temprano revisa
 * mientras el dueño todavía platica con la Gerenta). Cuenta como contestada si tocó uno de sus botones (o escribió
 * justo su texto) o si ese dato ya se sabe; un "Lo dejo para después" de otra petición no la contesta. Las peticiones
 * sin botones (una captura, un enlace) no cuentan aquí: son "cuando puedas" y no le quitan su pregunta a la
 * presentación. null si no hay.
 */
export function preguntaAbierta(hilo: MensajeVisible[], negocio?: FilaNegocio): MensajeVisible | null {
  let i = hilo.length - 1;
  while (i >= 0 && !(hilo[i].autor === 'hormiga' && !hilo[i].presentacion && hilo[i].botones.length > 0)) i--;
  if (i < 0) return null;
  const q = hilo[i];
  const valores = new Set(q.botones.map((b) => b.valor));
  const textos = new Set(q.botones.map((b) => b.texto.trim().toLowerCase()));
  const contestada = hilo.slice(i + 1).some((m) => m.autor === 'dueno' && ((!!m.boton && valores.has(m.boton)) || textos.has(m.texto.trim().toLowerCase())));
  if (contestada || (negocio && yaSeSabe(q, negocio))) return null;
  return q;
}

/**
 * Su presentación viendo su hilo, para que nunca haya dos preguntas abiertas a la vez: si su revisora ya le dejó una
 * pregunta con botones sin contestar, se presenta con ESA (sus botones y un "Después") en lugar de hacer otra. Si no,
 * la de siempre.
 */
export function presentacionConSuHilo(rama: ClaveRama, negocio: FilaNegocio, activos: Activo[], hilo: MensajeVisible[]): Presentacion {
  const abierta = preguntaAbierta(hilo, negocio);
  if (!abierta) return presentacionDe(rama, negocio, activos);
  const conDespues = abierta.botones.some((b) => /despu[eé]s/i.test(b.texto) || /(^|[:_])despues$/.test(b.valor));
  return {
    texto: `${QUIEN[rama]} ${abierta.texto.trim()}`,
    botones: conDespues ? abierta.botones : [...abierta.botones, { valor: 'despues', texto: 'Después' }],
    pide: abierta.pide ?? null,
    clave: claveDePeticion(abierta.pide),
  };
}

/**
 * La pregunta de una clave tal como la haría la hormiguita hoy (para repetirla, explicarla o hacer la que sigue), con
 * su salida "Después". null si ya no hace falta (el dato ya se sabe o lo dejó para después).
 */
export function pendienteDeClave(clave: ClavePendiente, negocio: FilaNegocio, activos: Activo[]): Pendiente | null {
  const p = pendientes(negocio, activos, negocio.perfil ?? {}, { presentacion: true }).find((x) => x.clave === clave);
  if (!p) return null;
  const despues = p.botones.some((b) => /(^|:)despues$/.test(b.valor)) ? [] : [{ valor: `${p.clave}:despues`, texto: 'Después' }];
  return { ...p, botones: [...p.botones, ...despues] };
}
