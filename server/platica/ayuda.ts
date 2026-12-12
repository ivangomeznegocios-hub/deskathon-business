/**
 * La Gerenta como ayuda en cualquier momento (vuelta del dueño, punto 5 de B3): "¿dónde veo mi logo?", "¿quién ve
 * lo de Google?", "quiero cambiar mi página" → una respuesta corta que dice con qué hormiguita y en qué habitación,
 * con su `camaraId` para que el dueño la abra de un toque. Con reglas y sin IA; con IA, la misma pista va en la
 * indicación de su turno. Carril B3.
 */
import { ELENCO, type Camara, type ClaveRama, type EstadoNegocio } from '../../shared/contrato';
import { calcularGuia } from '../../shared/reglas';
import { plano } from './datos';
import { formatoDePedido, fueraDelEncargo, nombreDeLaPieza, pideLogo, pidePieza } from './encargo-imagen';

/** De qué tema habla, en orden: lo más específico primero ("anuncios en Google" antes que "Google"). */
const TEMAS: { re: RegExp; camara: string; rama: ClaveRama }[] = [
  // Publicidad (antes que Google, Facebook e Instagram sueltos)
  { re: /anunci\w*.{0,20}google|google ads/, camara: 'publicidad.google', rama: 'publicidad' },
  { re: /anunci\w*.{0,20}(facebook|instagram|meta)|publicidad en (facebook|instagram)/, camara: 'publicidad.meta', rama: 'publicidad' },
  { re: /anunci|publicidad|campana|pautar|\bpauta\b|promocion/, camara: 'publicidad.anuncios', rama: 'publicidad' },
  // Marca
  { re: /registr\w* (de )?(mi |la )?marca|\bimpi\b/, camara: 'marca.registro', rama: 'marca' },
  // Lo que se pide como "Trabajo personalizado" de Marca (un volante, una tarjeta…), antes que "logo" y "colores".
  { re: /\b(?:volantes?|flyers?|tarjetas?(?! de (?:credito|debito))|lonas?|cartel(?:es)?|posters?|etiquetas?|stickers?|invitacion(?:es)?)\b/, camara: 'marca.personalizado', rama: 'marca' },
  { re: /\blogo(tipo)?s?\b/, camara: 'marca.logo', rama: 'marca' },
  { re: /\bcolor(es)?\b|\bletras?\b|tipografi/, camara: 'marca.colores', rama: 'marca' },
  { re: /eslogan|slogan|descripcion|como me presento/, camara: 'marca.textos', rama: 'marca' },
  { re: /plantilla/, camara: 'marca.plantillas', rama: 'marca' },
  { re: /manual/, camara: 'marca.manual', rama: 'marca' },
  // Visibilidad (antes que "página" y "redes": "pedir reseñas", "mi ficha de Google")
  { re: /pedir\w* (una |sus )?resena|\bqr\b/, camara: 'visibilidad.pedir_resenas', rama: 'visibilidad' },
  { re: /resena|opiniones|estrellas|calificacion/, camara: 'visibilidad.resenas', rama: 'visibilidad' },
  { re: /ficha|google maps|\bmaps?\b|\bmapa\b/, camara: 'visibilidad.ficha', rama: 'visibilidad' },
  { re: /asistentes|chatgpt|inteligencia artificial/, camara: 'visibilidad.asistentes', rama: 'visibilidad' },
  { re: /mismos datos|datos (iguales|distintos|diferentes)|\btelefonos?\b|\bhorarios?\b|\bdireccion\b/, camara: 'visibilidad.datos', rama: 'visibilidad' },
  { re: /competencia|competidor|\bcomparar(me)?\b|\bcomparame\b/, camara: 'visibilidad.competencia', rama: 'visibilidad' },
  // Redes
  { re: /historias?\b|\breels?\b|\bvideos?\b/, camara: 'redes.historias', rama: 'redes' },
  { re: /\busuarios?\b|\barroba\b/, camara: 'redes.usuario', rama: 'redes' },
  { re: /\bbio(grafia)?\b|foto de perfil|perfil(es)? de (mis )?redes/, camara: 'redes.perfiles', rama: 'redes' },
  { re: /publica|\bposts?\b|contenido|que subo|semana/, camara: 'redes.contenido', rama: 'redes' },
  { re: /que redes|cuales redes|\bredes\b|tik ?tok|instagram|facebook|youtube|linkedin|pinterest/, camara: 'redes.cuales', rama: 'redes' },
  // Infraestructura
  { re: /cotiza/, camara: 'infra.cotizador', rama: 'infraestructura' },
  { re: /whats/, camara: 'infra.whatsapp', rama: 'infraestructura' },
  { re: /\bliga\b|enlace (de|en) (la |mi )?bio|link (de|en) (la |mi )?bio|linktree/, camara: 'infra.liga', rama: 'infraestructura' },
  { re: /dominio|punto com|direccion web|\bwww\b/, camara: 'infra.dominio', rama: 'infraestructura' },
  { re: /pagina|sitio|\bweb\b/, camara: 'infra.pagina', rama: 'infraestructura' },
  // Lo general de Google, al final
  { re: /google|buscador|que me encuentren|aparecer/, camara: 'visibilidad.google', rama: 'visibilidad' },
];

/** El tema de lo que pregunta (la habitación del catálogo y su hormiguita), o null. */
export function temaDeAyuda(texto: string): { camara: string; rama: ClaveRama } | null {
  const t = plano(texto);
  const tema = TEMAS.find((x) => x.re.test(t));
  return tema ? { camara: tema.camara, rama: tema.rama } : null;
}

export interface Ayuda {
  texto: string;
  rama: ClaveRama;
  /** Clave de la habitación ("marca.logo"); el mensaje se liga a ella si existe. */
  camara: string;
  /** La habitación de este negocio, si existe. */
  camaraId: string | null;
}

/** Lo que se imprime o se manda (no "publicación" ni "historia": esas también son de Redes). */
const PIEZA_IMPRESA = /\b(volantes?|flyers?|tarjetas?|cartel(es)?|posters?|invitacion(es)?|afiches?|folletos?|lonas?|letreros?|banners?|mantas?)\b/;

/**
 * "¿Dónde está mi volante?": si ya se lo hizo alguna hormiguita en su "Trabajo personalizado" (no siempre Marca: se le
 * pide a cualquiera), esa habitación (la más reciente). null si no pregunta por una pieza así o nadie se la ha hecho.
 */
function encargoYaHecho(texto: string, estado: Pick<EstadoNegocio, 'camaras' | 'entregables'>): { camara: Camara; que: string } | null {
  if (!PIEZA_IMPRESA.test(plano(texto))) return null;
  const que = nombreDeLaPieza(texto);
  const hechos = estado.camaras
    .filter((c) => c.clave.endsWith('.personalizado') && c.entregableId)
    .map((c) => ({ camara: c, e: estado.entregables.find((x) => x.id === c.entregableId) }))
    .filter(({ e }) => e && e.version > 0 && e.estado !== 'descartado' && (nombreDeLaPieza(e.titulo) === que || e.vista.some((b) => b.tipo === 'imagen' && b.titulo === que)))
    .sort((a, b) => (b.e?.actualizadoEn ?? '').localeCompare(a.e?.actualizadoEn ?? ''));
  return hechos[0] ? { camara: hechos[0].camara, que } : null;
}

/**
 * La respuesta corta: con quién ir y en qué habitación. Si esa hormiguita no entró, cómo llamarla; si lo dejó para
 * después, que lo puede retomar. null si no habla de nada que alguien del equipo vea.
 */
export function ayudaPara(texto: string, estado: Pick<EstadoNegocio, 'camaras' | 'hormigas' | 'entregables'>): Ayuda | null {
  const hecho = encargoYaHecho(texto, estado);
  if (hecho) {
    const quien = ELENCO[hecho.camara.hormiga as ClaveRama].nombre;
    return {
      texto: `Eso lo ve ${quien}: ya te hizo ${hecho.que.replace(/^Tu /, 'tu ')} en «${hecho.camara.titulo}». Ábrela y ahí lo ves o le pides un cambio.`,
      rama: hecho.camara.hormiga as ClaveRama,
      camara: hecho.camara.clave,
      camaraId: hecho.camara.id,
    };
  }
  const tema = temaDeAyuda(texto);
  if (!tema) return null;
  const nombre = ELENCO[tema.rama].nombre;
  const hormiga = estado.hormigas.find((h) => h.clave === tema.rama);
  const camara: Camara | undefined = estado.camaras.find((c) => c.clave === tema.camara);
  if (hormiga && hormiga.activada === false) {
    return { texto: `Eso lo ve ${nombre}, y hoy no la llamamos. Si quieres, en tu equipo toca "Activarla" y se pone a trabajar.`, rama: tema.rama, camara: tema.camara, camaraId: null };
  }
  const personalizado = tema.camara.endsWith('.personalizado');
  if (!camara) {
    // Su "Trabajo personalizado" aparece cuando termina lo básico de su túnel (K): ahí se le pide.
    return {
      texto: personalizado
        ? `Eso lo ve ${nombre}: en cuanto termine lo básico, te pregunta en su plática qué más quieres, y ahí se lo pides.`
        : `Eso lo ve ${nombre}: escríbele en su plática y te ayuda.`,
      rama: tema.rama,
      camara: tema.camara,
      camaraId: null,
    };
  }
  if (personalizado) {
    return { texto: `Eso lo ve ${nombre}, en «${camara.titulo}». Ábrela y pídeselo ahí.`, rama: tema.rama, camara: tema.camara, camaraId: camara.id };
  }
  if (camara.estado === 'omitido') {
    return { texto: `Eso lo ve ${nombre}, en «${camara.titulo}». Lo dejaste para después: cuando quieras, ábrela y lo retomas.`, rama: tema.rama, camara: tema.camara, camaraId: camara.id };
  }
  return { texto: `Eso lo ve ${nombre}, en «${camara.titulo}». Ábrela y ahí lo ves o le pides un cambio.`, rama: tema.rama, camara: tema.camara, camaraId: camara.id };
}

/* ───────────── "Hazme un volante…" dicho a la Gerenta ───────────── */

/** Lo que se hace para sus redes (en el "Trabajo personalizado" de Redes); lo impreso y lo demás, con Marca. */
const PIEZA_DE_REDES = /\b(publicacion(es)?|posts?|historias?|estados?|reels?|videos?|guion(es)?|ideas?|promocion(es)?|anuncios?)\b/;

export interface Pase {
  /** Donde se hace: su "Trabajo personalizado" (o «Logo»). */
  camara: Camara;
  rama: ClaveRama;
  /** "tu volante", "eso"… para decírselo. */
  que: string;
  logo: boolean;
  /** Ya está trabajando en algo ahí: no se le encima otro. */
  ocupada: boolean;
}

/**
 * "Hazme un volante para el 10 de mayo" dicho a la Gerenta: a quién se lo pasa para que el dueño no tenga que repetirlo.
 * Lo impreso, a Marca; lo de sus redes, a Redes; si alguna ya le hizo esa pieza, a esa. "Otra versión de mi logo", a
 * «Logo». null si no lo pide así (una pregunta como "¿quién me hace un volante?" la contesta `ayudaPara`), si lo ve un
 * asesor o si esa habitación todavía no aparece.
 */
export function encargoParaPasar(texto: string, estado: Pick<EstadoNegocio, 'camaras' | 'hormigas' | 'entregables'>): Pase | null {
  if (fueraDelEncargo(texto)) return null;
  const activa = (r: ClaveRama) => estado.hormigas.find((h) => h.clave === r)?.activada !== false;
  if (pideLogo(texto)) {
    const logo = estado.camaras.find((c) => c.clave === 'marca.logo');
    if (!logo?.entregableId || !activa('marca')) return null;
    return { camara: logo, rama: 'marca', que: 'tu nueva versión del logo', logo: true, ocupada: logo.estado === 'construyendo' };
  }
  if (!pidePieza(texto)) return null;
  const t = plano(texto);
  const hecho = encargoYaHecho(texto, estado)?.camara;
  const rama: ClaveRama = (hecho?.hormiga as ClaveRama | undefined) ?? (PIEZA_DE_REDES.test(t) && !PIEZA_IMPRESA.test(t) ? 'redes' : 'marca');
  const camara = hecho ?? estado.camaras.find((c) => c.clave === `${rama}.personalizado`);
  if (!camara || !activa(rama)) return null;
  const que = formatoDePedido(texto) ? nombreDeLaPieza(texto).replace(/^Tu /, 'tu ') : 'eso';
  return { camara, rama, que, logo: false, ocupada: camara.estado === 'construyendo' };
}

/* ───────────── "¿Qué me falta?" ───────────── */

/** "¿Qué me falta?", "¿Qué sigue?", "¿Y ahora qué hago?", "¿Tengo pendientes?" (sin un tema: con tema, va `ayudaPara`). */
const QUE_SIGUE =
  /\bque (me |nos )?(falta|toca|sigue|hago|debo hacer|tengo que hacer|tengo pendiente)\b|\bpendientes?\b|\bpor donde (empiezo|sigo|le sigo)\b|\bque mas (hago|me falta|sigue)\b|\bcual es el siguiente paso\b/;

export interface SiguientePaso {
  texto: string;
  /** Clave de la habitación a la que lo manda ("infra.pagina"), si hay. */
  camara: string | null;
  camaraId: string | null;
}

/**
 * El siguiente paso, el mismo que le marca la píldora de su guía (`calcularGuia`): quién lo necesita (una petición o una
 * tarea), lo que ya puede ver o, si todo va, que su equipo sigue trabajando. Ligado a esa habitación si hay. null si no
 * pregunta eso.
 */
export function siguientePaso(texto: string, estado: EstadoNegocio): SiguientePaso | null {
  if (!QUE_SIGUE.test(plano(texto))) return null;
  const guia = calcularGuia(estado);
  if (!guia) return null;
  const destino = guia.destino?.tipo === 'hormiga' ? guia.destino : null;
  const camara = destino?.camaraId ? estado.camaras.find((c) => c.id === destino.camaraId) : undefined;
  const nombre = destino && destino.hormiga !== 'gerenta' ? ELENCO[destino.hormiga].nombre : null;
  const cola = camara ? ' Ábrela y ahí lo ves.' : nombre ? ` Ve con ${nombre} y ahí lo ves.` : '';
  return { texto: `${guia.texto}${cola}`, camara: camara?.clave ?? null, camaraId: camara?.id ?? null };
}
