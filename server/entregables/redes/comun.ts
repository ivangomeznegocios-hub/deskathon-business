/**
 * Utilidades compartidas del carril F (Redes, Visibilidad/Google y Publicidad).
 * Reúne únicamente datos confirmados del negocio, evita inventar información y
 * formatea fechas, textos y bloques en español de México, de tú, sin tecnicismos.
 */
import type { ArchivoRef, ClaveRama, TipoActivo } from '../../../shared/contrato';
import type { ContextoConstruccion, KitMarca, LecturaPerfil } from '../../tipos';

export const REGLAS_COMUNES_F = `
Reglas obligatorias (no negociables):
- Escribe en español de México, de tú, cálido, directo y fácil de leer para un dueño de negocio.
- Prohibido usar tecnicismos: NO escribas "scraping", "prompt", "pipeline", "API", "deploy", "token", "backend", "render", "bug", "error 500", "SEO", "KPI", "CTA", "engagement", "copy", "funnel", "algoritmo", "target", "conversiones", "lead", "branding", "storytelling". Usa palabras cotidianas ("palabras con las que te buscan", "invitación a escribirte", "gente interesada", "publicaciones").
- NUNCA inventes datos: NO inventes precios, promociones, descuentos, horarios, teléfonos, direcciones, años de experiencia, premios, certificaciones, reseñas ni testimonios que no aparezcan explícitamente en los datos confirmados.
- Si falta un dato importante (por ejemplo horario, teléfono o precios), no lo adivines: omítelo del texto final o señala claramente que falta confirmarlo.
- Nada se publica ni se paga solo: todo queda listo para que el dueño lo revise, copie o descargue.
- Respeta el tono y palabras de la marca cuando estén definidos.
- A sus clientes, sin marcar género: "tu cliente", "tus clientes", "quien te compró" (no "la clienta" ni "el cliente feliz"; "te va a encantar", no "quedarás encantada").
`.trim();

export interface FotoReal {
  id: string;
  bytes: Uint8Array;
  mime: string;
  fuente: 'dueno' | 'publicacion';
}

/**
 * Contextos a los que se les puso un nombre provisional (lo que vende) porque el dueño todavía no le pone
 * nombre a su negocio. Vive aquí para que `negocio.ts` y estas utilidades lo compartan sin ciclos.
 */
export const CONTEXTOS_SIN_NOMBRE = new WeakSet<object>();

/** true si este contexto trae un nombre provisional (el negocio todavía no tiene nombre). */
export function esContextoSinNombre(ctx: ContextoConstruccion): boolean {
  return CONTEXTOS_SIN_NOMBRE.has(ctx);
}

export function nombreNegocio(ctx: ContextoConstruccion): string {
  const n = ctx.negocio.nombre?.trim() || ctx.kit.nombre?.trim();
  return n && n.length > 0 ? n : 'Tu negocio';
}

/** Donde empieza la ronda de correcciones de la Inspectora (la orquesta la pega abajo de la instrucción). -1 si no hay. */
function inicioDeCorrecciones(t: string): number {
  return /Correcciones de la revisi.{1,2}n de calidad/i.exec(t)?.index ?? -1;
}

/**
 * Lo que pidió el dueño al rehacer, sin la ronda de correcciones de la Inspectora que la orquesta le pega abajo: lo que
 * ella escribe ("cambia…", "usa fotos reales…") no es una elección del dueño. null si él no pidió nada.
 */
export function pedidoDelDueno(instruccion: string | null | undefined): string | null {
  const t = instruccion ?? '';
  const i = inicioDeCorrecciones(t);
  return (i < 0 ? t : t.slice(0, i)).trim() || null;
}

/**
 * ¿El pedido habla de cómo se ve (colores, letra, fotos, ilustración, oscuro o claro)? Eso lo resuelve el código en las
 * imágenes (`./direccion.ts`); si la IA lo toma para el texto, escribe "uñas rosas" o "fondo rosa chicle y confeti".
 */
export function pedidoEsVisual(pedido: string | null | undefined): boolean {
  const s = (pedido ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return /\b(color|colores|tono|tonos|cafe|cafes|marron|azul|azules|verde|verdes|rojo|rojos|rosa|rosas|rosado|rosados|morado|morados|lila|violeta|naranja|naranjas|amarillo|amarillos|dorado|dorados|gris|grises|negro|negros|turquesa|oscur\w*|clar[oa]s?|pastel\w*|letra|letras|tipografia|fuente|foto|fotos|ilustraci\w*|dibuj\w*|imagen|imagenes)\b/.test(s);
}

/** Las correcciones de la Inspectora (con su encabezado); null si esta no es una ronda de correcciones. */
export function correccionesDeCalidad(instruccion: string | null | undefined): string | null {
  const t = instruccion ?? '';
  const i = inicioDeCorrecciones(t);
  return i < 0 ? null : t.slice(i).trim() || null;
}

export function limpiarTelefonoParaWhatsapp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digitos = raw.replace(/\D/g, '');
  if (digitos.length < 10) return null;
  if (digitos.length === 10) return `52${digitos}`;
  return digitos;
}

export function enlaceWhatsapp(ctx: ContextoConstruccion, mensajeInicial?: string): string | null {
  const num = limpiarTelefonoParaWhatsapp(ctx.negocio.whatsapp ?? ctx.lecturas.sitio?.whatsapp ?? null);
  if (!num) return null;
  if (mensajeInicial) {
    return `https://wa.me/${num}?text=${encodeURIComponent(mensajeInicial)}`;
  }
  return `https://wa.me/${num}`;
}

export function formatearTelefonoMx(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const d = raw.replace(/\D/g, '');
  if (d.length < 10) return raw.trim() || null;
  const diez = d.slice(-10);
  // CDMX (55/56), Guadalajara (33), Monterrey (81): 2-4-4; resto de México: 3-3-4
  if (/^(55|56|33|81)/.test(diez)) {
    return `${diez.slice(0, 2)} ${diez.slice(2, 6)} ${diez.slice(6)}`;
  }
  return `${diez.slice(0, 3)} ${diez.slice(3, 6)} ${diez.slice(6)}`;
}

export function telefonoMostrable(ctx: ContextoConstruccion): string | null {
  const tel = ctx.negocio.perfil.telefono?.trim() || ctx.negocio.whatsapp?.trim() || null;
  if (!tel) return null;
  return formatearTelefonoMx(tel);
}

/** Une elementos de una lista en español natural: "a, b y c". */
export function unirListaEs(items: string[]): string {
  const limpios = items.map((s) => s.trim()).filter(Boolean);
  if (limpios.length === 0) return '';
  if (limpios.length === 1) return limpios[0];
  if (limpios.length === 2) return `${limpios[0]} y ${limpios[1]}`;
  return `${limpios.slice(0, -1).join(', ')} y ${limpios[limpios.length - 1]}`;
}

/** Construye un hashtag legible en CamelCase quitando palabras vacías sueltas al final. */
export function armarHashtag(frase: string): string {
  const stop = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'para', 'por', 'en', 'con', 'y', 'a', 'tu', 'tus']);
  const palabras = frase
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const utiles = palabras.filter((p) => !stop.has(p.toLowerCase())).slice(0, 3);
  const elegidas = utiles.length > 0 ? utiles : palabras.slice(0, 2);
  const cuerpo = elegidas
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join('')
    .slice(0, 28);
  return cuerpo ? `#${cuerpo}` : '#NegocioLocal';
}

export function minusculaConMarcas(frase: string): string {
  return (frase.charAt(0).toLowerCase() + frase.slice(1))
    .replace(/whatsapp/gi, 'WhatsApp')
    .replace(/instagram/gi, 'Instagram')
    .replace(/facebook/gi, 'Facebook')
    .replace(/tiktok/gi, 'TikTok')
    .replace(/google/gi, 'Google');
}

/** Mejor URL pública confirmada del negocio (landing publicada > liga única > sitio confirmado > WhatsApp). */
export function urlPrincipalNegocio(ctx: ContextoConstruccion): { url: string; etiqueta: string; origen: 'landing' | 'liga' | 'sitio' | 'whatsapp' } | null {
  const landing = ctx.otros.find((o) => o.tipo === 'landing' && o.publicadoUrl);
  if (landing?.publicadoUrl) {
    return { url: ctx.urlPublica(landing.publicadoUrl), etiqueta: 'Tu página web', origen: 'landing' };
  }
  const liga = ctx.otros.find((o) => o.tipo === 'liga_unica' && o.publicadoUrl);
  if (liga?.publicadoUrl) {
    return { url: ctx.urlPublica(liga.publicadoUrl), etiqueta: 'Tu liga única', origen: 'liga' };
  }
  const sitio = ctx.activos.find((a) => a.tipo === 'sitio' && a.confirmado === 'si' && a.url);
  if (sitio) {
    return { url: sitio.url, etiqueta: 'Tu página web', origen: 'sitio' };
  }
  if (ctx.lecturas.google?.sitioWeb) {
    return { url: ctx.lecturas.google.sitioWeb, etiqueta: 'Tu página web', origen: 'sitio' };
  }
  const wa = enlaceWhatsapp(ctx);
  if (wa) {
    return { url: wa, etiqueta: 'Tu WhatsApp', origen: 'whatsapp' };
  }
  return null;
}

export function perfilesLeidos(ctx: ContextoConstruccion): LecturaPerfil[] {
  const claves = ['instagram', 'facebook', 'tiktok', 'youtube', 'linkedin', 'x', 'pinterest'] as const;
  const lista: LecturaPerfil[] = [];
  for (const c of claves) {
    const p = ctx.lecturas[c] as LecturaPerfil | undefined;
    if (p && typeof p === 'object' && 'red' in p) {
      lista.push(p);
    }
  }
  return lista;
}

export const NOMBRE_RED: Record<string, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  x: 'X',
  pinterest: 'Pinterest',
  whatsapp: 'WhatsApp Business',
  google_maps: 'Google Maps',
  sitio: 'Página web',
  marketplace: 'Tienda en línea',
  otro: 'Otro',
};

export function nombreRed(clave: string): string {
  return NOMBRE_RED[clave.toLowerCase()] ?? clave;
}

export function redesActivasConfirmadas(ctx: ContextoConstruccion): { red: TipoActivo; url: string; lectura?: LecturaPerfil }[] {
  const redesTipos: TipoActivo[] = ['instagram', 'facebook', 'tiktok', 'youtube', 'linkedin', 'x', 'pinterest', 'whatsapp'];
  const mapa = new Map<TipoActivo, { red: TipoActivo; url: string; lectura?: LecturaPerfil }>();

  for (const a of ctx.activos) {
    if (a.confirmado !== 'si') continue;
    if (redesTipos.includes(a.tipo)) {
      mapa.set(a.tipo, { red: a.tipo, url: a.url });
    }
  }
  for (const p of perfilesLeidos(ctx)) {
    const tipo = p.red as TipoActivo;
    const prev = mapa.get(tipo);
    mapa.set(tipo, { red: tipo, url: prev?.url ?? p.url, lectura: p });
  }
  return [...mapa.values()];
}

/** Carga fotos reales del negocio (primero las que subió el dueño, luego las de sus publicaciones leídas). */
export async function cargarFotosReales(ctx: ContextoConstruccion, max = 7): Promise<FotoReal[]> {
  const vistas = new Set<string>();
  const fotos: FotoReal[] = [];

  const agregar = async (id: string, fuente: 'dueno' | 'publicacion') => {
    if (!id || vistas.has(id) || fotos.length >= max) return;
    vistas.add(id);
    try {
      const arch = await ctx.archivos.leer(id);
      if (arch && arch.bytes.byteLength > 0 && /^image\//i.test(arch.mime)) {
        fotos.push({ id, bytes: arch.bytes, mime: arch.mime, fuente });
      }
    } catch {
      // Si un archivo no existe o falla al leer, lo saltamos sin tronar.
    }
  };

  for (const id of ctx.negocio.perfil.fotos ?? []) {
    await agregar(id, 'dueno');
  }
  for (const p of perfilesLeidos(ctx)) {
    for (const pub of p.publicaciones) {
      if (pub.imagenId) await agregar(pub.imagenId, 'publicacion');
    }
  }
  return fotos;
}

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS_SEMANA = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

/** Devuelve los 7 días de la semana 1 arrancando el lunes siguiente al día de hoy. */
export function diasSemanaSiguiente(referencia: Date = new Date()): { dia: string; fecha: string; iso: string }[] {
  const base = new Date(referencia.getFullYear(), referencia.getMonth(), referencia.getDate());
  const diaActual = base.getDay(); // 0 = dom, 1 = lun, ... 6 = sáb
  const diasHastaLunes = diaActual === 0 ? 1 : 8 - diaActual;
  const lunes = new Date(base.getFullYear(), base.getMonth(), base.getDate() + diasHastaLunes);

  return DIAS_SEMANA.map((dia, i) => {
    const d = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + i);
    const dd = d.getDate();
    const mm = MESES_CORTOS[d.getMonth()];
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    return { dia, fecha: `${dd} ${mm}`, iso };
  });
}

/** Resume en texto claro todos los datos confirmados del negocio para pasarlos a `ctx.ia.generarEstructurado`. */
export function construirResumenDatos(ctx: ContextoConstruccion, extra?: string): string {
  const { negocio, kit } = ctx;
  const p = negocio.perfil;
  const lineas: string[] = [];

  lineas.push('=== DATOS CONFIRMADOS DEL NEGOCIO ===');
  const sinNombre = esContextoSinNombre(ctx);
  lineas.push(
    sinNombre
      ? `Nombre: TODAVÍA NO TIENE NOMBRE. No inventes uno y no uses "${nombreNegocio(ctx)}" ni "Tu negocio" como si fuera su nombre: escribe en primera persona del plural ("hacemos", "te atendemos"), sin nombre.`
      : `Nombre: ${nombreNegocio(ctx)}`,
  );
  if (negocio.frase) lineas.push(`Descripción del dueño: ${negocio.frase}`);
  if (negocio.giro) lineas.push(`Giro: ${negocio.giro}`);
  if (negocio.tipo) lineas.push(`Cómo atiende: ${negocio.tipo === 'fisico' ? 'local físico o zona' : negocio.tipo === 'en_linea' ? 'solo en línea' : 'mixto (local y en línea)'}`);
  if (negocio.cliente) lineas.push(`A quién le vende: ${negocio.cliente === 'personas' ? 'personas' : negocio.cliente === 'empresas' ? 'empresas' : 'personas y empresas'}`);
  if (negocio.ciudad) lineas.push(`Ciudad / zona: ${negocio.ciudad}`);
  if (p.queVende) lineas.push(`Qué vende: ${p.queVende}`);
  if (p.publico) lineas.push(`Público principal: ${p.publico}`);
  if (p.direccion) lineas.push(`Dirección confirmada: ${p.direccion}`);
  if (p.horario) lineas.push(`Horario confirmado: ${p.horario}`);
  if (p.telefono) lineas.push(`Teléfono confirmado: ${p.telefono}`);
  if (negocio.whatsapp) lineas.push(`WhatsApp confirmado: ${negocio.whatsapp}`);
  if (p.correo) lineas.push(`Correo confirmado: ${p.correo}`);

  if (p.productos && p.productos.length > 0) {
    lineas.push('\nProductos o servicios confirmados:');
    for (const prod of p.productos) {
      const partes = [prod.nombre];
      if (prod.descripcion) partes.push(prod.descripcion);
      if (prod.precio) partes.push(`precio: ${prod.precio}`);
      lineas.push(`- ${partes.join(' · ')} (fuente: ${prod.fuente})`);
    }
  }

  if (p.notas && Object.keys(p.notas).length > 0) {
    lineas.push('\nNotas adicionales confirmadas:');
    for (const [k, v] of Object.entries(p.notas)) {
      lineas.push(`- ${k}: ${v}`);
    }
  }

  lineas.push('\n=== MARCA VIGENTE ===');
  if (!sinNombre) lineas.push(`Nombre de marca: ${kit.nombre}`);
  if (kit.eslogan) lineas.push(`Eslogan: ${kit.eslogan}`);
  lineas.push(`Colores: primario ${kit.colores.primario}, secundario ${kit.colores.secundario}, acento ${kit.colores.acento}`);
  if (kit.voz) {
    lineas.push(`Tono de voz: ${kit.voz.tono}`);
    if (kit.voz.palabrasSi.length > 0) lineas.push(`Palabras que sí usa: ${kit.voz.palabrasSi.join(', ')}`);
    if (kit.voz.palabrasNo.length > 0) lineas.push(`Palabras que evita: ${kit.voz.palabrasNo.join(', ')}`);
  }
  if (kit.estiloVisual) lineas.push(`Estilo visual: ${kit.estiloVisual}`);

  const destino = urlPrincipalNegocio(ctx);
  if (destino) {
    lineas.push(`Enlace principal disponible: ${destino.etiqueta} (${destino.url})`);
  }

  const activosConfirmados = ctx.activos.filter((a) => a.confirmado === 'si');
  if (activosConfirmados.length > 0) {
    lineas.push('\n=== ACTIVOS CONFIRMADOS EN INTERNET ===');
    for (const a of activosConfirmados) {
      lineas.push(`- ${nombreRed(a.tipo)}: ${a.url}${a.titulo ? ` (${a.titulo})` : ''}${a.descripcion ? ` · ${a.descripcion}` : ''}`);
    }
  } else if (p.redesQueUsa && p.redesQueUsa.length > 0) {
    lineas.push(`\nRedes que dijo usar: ${p.redesQueUsa.map(nombreRed).join(', ')}`);
  }

  const perfiles = perfilesLeidos(ctx);
  if (perfiles.length > 0) {
    lineas.push('\n=== PERFILES LEÍDOS ===');
    for (const perf of perfiles) {
      lineas.push(
        `- ${nombreRed(perf.red)} (${perf.url}): usuario=${perf.usuario ?? 'sin dato'}, nombre=${perf.nombre ?? 'sin dato'}, seguidores=${perf.seguidores ?? 'sin dato'}, última publicación=${perf.ultimaPublicacion ?? 'sin dato'}, enlace=${perf.enlace ?? 'ninguno'}`,
      );
      if (perf.descripcion) lineas.push(`  Descripción actual: "${perf.descripcion}"`);
      if (perf.publicaciones.length > 0) {
        const recientes = perf.publicaciones.slice(0, 4).map((pub) => `${pub.fecha ?? 'sin fecha'}: "${(pub.texto ?? '').slice(0, 90)}"`).join(' | ');
        lineas.push(`  Publicaciones recientes: ${recientes}`);
      }
    }
  }

  const g = ctx.lecturas.google;
  if (g) {
    lineas.push('\n=== FICHA DE GOOGLE MAPS LEÍDA ===');
    lineas.push(`Nombre: ${g.nombre ?? 'sin dato'} | Categoría: ${g.categoria ?? 'sin dato'} | URL: ${g.url}`);
    lineas.push(`Dirección: ${g.direccion ?? 'sin dato'} | Teléfono: ${g.telefono ?? 'sin dato'} | Sitio web: ${g.sitioWeb ?? 'ninguno'}`);
    lineas.push(`Horario: ${g.horario && g.horario.length > 0 ? g.horario.join('; ') : 'sin horario publicado'}`);
    lineas.push(`Descripción actual: ${g.descripcion ?? 'sin descripción'}`);
    lineas.push(`Calificación: ${g.calificacion ?? 'sin dato'} (${g.totalResenas ?? 0} reseñas, ${g.fotos ?? 0} fotos)`);
    if (g.resenas.length > 0) {
      lineas.push('Reseñas reales leídas:');
      for (const r of g.resenas.slice(0, 12)) {
        lineas.push(`- ${r.autor} (${r.estrellas ?? '?'}★, ${r.fecha ?? 'sin fecha'}, ${r.respondida ? 'ya respondida' : 'SIN RESPUESTA'}): "${r.texto}"`);
      }
    }
  }

  const sitio = ctx.lecturas.sitio;
  if (sitio) {
    lineas.push('\n=== PÁGINA WEB LEÍDA ===');
    lineas.push(`URL: ${sitio.url} | Título: ${sitio.titulo ?? 'sin dato'} | Teléfonos: ${sitio.telefonos.join(', ') || 'ninguno'} | WhatsApp: ${sitio.whatsapp ?? 'ninguno'}`);
    if (sitio.textoPrincipal) lineas.push(`Texto principal: ${sitio.textoPrincipal.slice(0, 350)}`);
  }

  if (ctx.hallazgos.length > 0) {
    lineas.push('\n=== HALLAZGOS DE LA REVISIÓN ===');
    for (const h of ctx.hallazgos) {
      const citas = h.evidencias.map((e) => e.cita).filter(Boolean).join(' · ');
      lineas.push(`- [${h.semaforo}] ${h.resumen}${citas ? ` (Evidencia: ${citas})` : ''}`);
    }
  }

  const mensajesDueno = ctx.hilo.filter((m) => m.autor === 'dueno').slice(-6);
  if (mensajesDueno.length > 0) {
    lineas.push('\n=== LO QUE EL DUEÑO COMENTÓ EN EL CHAT ===');
    for (const m of mensajesDueno) {
      lineas.push(`- "${m.texto}"`);
    }
  }

  if (ctx.anterior || ctx.instruccion) {
    const delDueno = pedidoDelDueno(ctx.instruccion);
    const deCalidad = correccionesDeCalidad(ctx.instruccion);
    lineas.push(delDueno || !deCalidad ? '\n=== AJUSTE PEDIDO POR EL DUEÑO ("HAZLO DE NUEVO") ===' : '\n=== AJUSTE DE ESTA VERSIÓN ===');
    if (delDueno) lineas.push(`Petición exacta del dueño: "${delDueno}"`);
    if (delDueno && pedidoEsVisual(delDueno)) {
      lineas.push(
        'Los colores, la letra, las fotos y el estilo de las imágenes ya los cambio yo con código. En tus textos NO menciones colores ni describas cómo se ve la imagen (nada de "fondo rosa", "uñas rosas", "confeti"), y no conviertas un color en un producto o servicio. Del pedido, a ti te toca solo lo que es de texto: el tono, la longitud, qué se destaca.',
      );
    }
    // La ronda de correcciones de la Inspectora: se aplica, pero no es una petición del dueño.
    if (deCalidad) lineas.push(deCalidad);
    if (ctx.anterior?.comentarioDueno && ctx.anterior.comentarioDueno !== delDueno) {
      lineas.push(`Comentario previo: "${ctx.anterior.comentarioDueno}"`);
    }
    if (ctx.anterior?.contenido) {
      const previo = JSON.stringify(ctx.anterior.contenido);
      lineas.push(`Versión anterior (base a ajustar, respeta lo que no pidió cambiar): ${previo.slice(0, 2600)}`);
    }
  }

  if (extra) {
    lineas.push(`\n${extra}`);
  }

  return lineas.join('\n');
}

export async function guardarArchivoTexto(
  ctx: ContextoConstruccion,
  nombre: string,
  contenido: string,
): Promise<ArchivoRef> {
  const bytes = new TextEncoder().encode(contenido);
  return ctx.archivos.guardar({
    nombre,
    mime: 'text/plain; charset=utf-8',
    bytes,
    origen: 'generado',
  });
}

/** Limpia posibles tecnicismos prohibidos o caracteres sobrantes en textos cortos. */
export function truncar(texto: string, max: number): string {
  const limpio = texto.trim();
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, Math.max(1, max - 1));
  const ultimoEspacio = corte.lastIndexOf(' ');
  return `${(ultimoEspacio > max * 0.6 ? corte.slice(0, ultimoEspacio) : corte).trim()}…`;
}

const MESES_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** "2026-08-19" → "tu última publicación fue el 19 de agosto, hace casi 4 meses". null si no hay fecha. */
export function textoUltimaPublicacion(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!m) return null;
  const fecha = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const hoy = new Date();
  const dias = Math.floor((hoy.getTime() - fecha.getTime()) / 86_400_000);
  const cuando = `${Number(m[3])} de ${MESES_ES[Number(m[2]) - 1]}${fecha.getFullYear() !== hoy.getFullYear() ? ` de ${m[1]}` : ''}`;
  if (dias < 0) return `tu última publicación fue el ${cuando}`;
  if (dias <= 7) return `publicaste hace poco, el ${cuando}`;
  if (dias < 45) return `tu última publicación fue el ${cuando}, hace ${Math.round(dias / 7)} semanas`;
  return `tu última publicación fue el ${cuando}, hace ${haceCuantoTiempo(dias)}`;
}

/**
 * Cuánto tiempo, dicho como lo diría una persona (H-33): "casi 4 meses", "más de un año", "año y medio",
 * "más de 3 años y medio". Nunca "44 meses" ni "más de un año" para cuatro años.
 */
export function haceCuantoTiempo(dias: number): string {
  const anios = dias / 365.25;
  if (anios >= 1) {
    const enteros = Math.floor(anios);
    // H-33: 3.96 años es "casi 4 años", no "más de 3 años y medio".
    if (anios - enteros >= 0.85) return `casi ${enteros + 1} años`;
    const medio = anios - enteros >= 0.5;
    if (enteros === 1) return medio ? 'más de año y medio' : 'más de un año';
    return `más de ${enteros} años${medio ? ' y medio' : ''}`;
  }
  const meses = dias / 30.44;
  const enteros = Math.floor(meses);
  const fraccion = meses - enteros;
  const nombre = (n: number) => (n === 1 ? 'un mes' : `${n} meses`);
  if (fraccion >= 0.7) return enteros + 1 >= 12 ? 'casi un año' : `casi ${nombre(enteros + 1)}`;
  if (fraccion >= 0.25) return `más de ${nombre(enteros)}`;
  return nombre(enteros);
}

/** Determina de forma determinista las redes recomendadas según plan.md §5 (respaldo y simulado). */
export function redesBasePorPerfil(ctx: ContextoConstruccion): { red: string; clave: string; paraQue: string; accion: string }[] {
  const { tipo, cliente, giro } = ctx.negocio;
  const g = (giro ?? ctx.negocio.frase ?? '').toLowerCase();
  const confirmadas = new Set(redesActivasConfirmadas(ctx).map((r) => r.red as string));
  const lecturas = ctx.lecturas;

  const estadoDe = (clave: string, accionSiNo: string, accionSiExiste: string) => {
    if (!confirmadas.has(clave)) return accionSiNo;
    const lec = lecturas[clave] as LecturaPerfil | undefined;
    const ultima = textoUltimaPublicacion(lec?.ultimaPublicacion);
    return ultima ? `${accionSiExiste} (${ultima}).` : `${accionSiExiste}.`;
  };

  if (/notici|medio|periodi|revista|blog/.test(g)) {
    return [
      { red: 'X', clave: 'x', paraQue: 'Publicar noticias al instante y entrar a la conversación diaria.', accion: estadoDe('x', 'Abrirlo y compartir notas diarias', 'Mantenerlo activo con publicaciones cortas') },
      { red: 'Facebook', clave: 'facebook', paraQue: 'Llegar a lectores locales que comparten notas y comentarios.', accion: estadoDe('facebook', 'Abrir página de negocio', 'Compartir tus notas con enlace a tu página') },
      { red: 'YouTube', clave: 'youtube', paraQue: 'Resúmenes y reportajes en video que la gente busca.', accion: estadoDe('youtube', 'Abrir canal cuando tengas videos cortos', 'Subir resúmenes semanales') },
    ];
  }

  if (/maquil|manufac|fábric|fabric|industri|taller metal|herrer/.test(g)) {
    return [
      { red: 'LinkedIn', clave: 'linkedin', paraQue: 'Conectar directo con compradores, gerentes y áreas de compras.', accion: estadoDe('linkedin', 'Crear página de empresa con tus capacidades', 'Actualizar capacidades y publicar procesos reales') },
      { red: 'Facebook', clave: 'facebook', paraQue: 'Mostrar trabajos terminados a negocios y clientes de tu zona.', accion: estadoDe('facebook', 'Abrir página con teléfono y dirección', 'Mantener tus datos al día y mostrar proyectos') },
      { red: 'WhatsApp Business', clave: 'whatsapp', paraQue: 'Recibir solicitudes de cotización y mandar fichas rápido.', accion: estadoDe('whatsapp', 'Configurar horario y catálogo de servicios', 'Poner respuesta rápida para cotizaciones') },
    ];
  }

  if (cliente === 'empresas' || /consult|despach|contab|abogad|agenc|arquitec|software/.test(g)) {
    return [
      { red: 'LinkedIn', clave: 'linkedin', paraQue: 'Tu carta de presentación ante tomadores de decisión y empresas.', accion: estadoDe('linkedin', 'Crear página de empresa y publicar casos o consejos', 'Publicar 2 veces por semana temas que resuelves') },
      { red: 'YouTube', clave: 'youtube', paraQue: 'Explicar en videos cortos cómo trabajas y resolver dudas reales.', accion: estadoDe('youtube', 'Abrir canal con videos sencillos de 2 minutos', 'Subir respuestas a las dudas más frecuentes') },
      { red: 'WhatsApp Business', clave: 'whatsapp', paraQue: 'Agendar llamadas y dar seguimiento rápido y profesional.', accion: estadoDe('whatsapp', 'Activar WhatsApp Business con mensaje de bienvenida', 'Agregar enlace directo en tus perfiles y página') },
    ];
  }

  if (/3d|impresi|personaliz|artesan|bordad|regal|manualidad|diseñ/.test(g)) {
    return [
      { red: 'Instagram', clave: 'instagram', paraQue: 'Mostrar tus piezas terminadas y detalles hechos a pedido.', accion: estadoDe('instagram', 'Abrir cuenta profesional y subir tu semana 1', 'Reactivarla con tu semana 1 y botón de contacto') },
      { red: 'TikTok', clave: 'tiktok', paraQue: 'Enseñar el proceso de creación en videos cortos: se comparte muchísimo.', accion: estadoDe('tiktok', 'Abrir cuenta y subir 2 videos cortos por semana', 'Publicar procesos de fabricación paso a paso') },
      { red: 'Pinterest', clave: 'pinterest', paraQue: 'Donde la gente guarda ideas antes de mandar hacer algo a pedido.', accion: estadoDe('pinterest', 'Crear tableros con tus mejores trabajos', 'Subir fotos con enlace a tu página o WhatsApp') },
    ];
  }

  if (tipo === 'en_linea') {
    return [
      { red: 'Instagram', clave: 'instagram', paraQue: 'Tu vitrina visual para mostrar productos y cerrar compras.', accion: estadoDe('instagram', 'Abrir cuenta de negocio y subir tu semana 1', 'Reactivarla con tu semana 1 y enlace de compra') },
      { red: 'TikTok', clave: 'tiktok', paraQue: 'Llegar a gente nueva en todo el país con videos cortos del producto en uso.', accion: estadoDe('tiktok', 'Abrir cuenta y publicar 2 videos cortos por semana', 'Mostrar el producto en uso y cómo se envía') },
      { red: 'YouTube', clave: 'youtube', paraQue: 'Reseñas, demostraciones y comparativas para quien investiga antes de comprar.', accion: estadoDe('youtube', 'Abrir canal cuando tengas demostraciones cortas', 'Subir demostraciones claras con enlace de compra') },
      { red: 'Facebook', clave: 'facebook', paraQue: 'Apoyo para comunidad, recomendaciones y gente que compra desde ahí.', accion: estadoDe('facebook', 'Abrir página ligada a tu Instagram', 'Dejarla al día con los mismos datos y enlace') },
    ];
  }

  // Local o mixto a personas (pastelería, estética, restaurante, tienda local, servicios locales)
  return [
    { red: 'Instagram', clave: 'instagram', paraQue: 'Tu vitrina principal: la gente decide con los ojos antes de escribirte.', accion: estadoDe('instagram', 'Abrir cuenta de negocio y arrancar con tu semana 1', 'Reactivarla con tu semana 1 y poner tu enlace') },
    { red: 'TikTok', clave: 'tiktok', paraQue: 'Donde más gente nueva de tu ciudad te puede descubrir sin pagar anuncios.', accion: estadoDe('tiktok', 'Abrir cuenta y subir 2 videos cortos del día a día', 'Subir videos cortos mostrando tu trabajo real') },
    { red: 'Facebook', clave: 'facebook', paraQue: 'Muy fuerte para clientes locales, familias y recomendaciones de boca en boca.', accion: estadoDe('facebook', 'Abrir tu página con tus datos de contacto', 'Dejarla al día con los mismos datos que Google') },
    { red: 'WhatsApp Business', clave: 'whatsapp', paraQue: 'Donde realmente cierras cotizaciones y pedidos en un toque.', accion: estadoDe('whatsapp', 'Poner perfil de negocio, catálogo y saludo automático', 'Agregar tu enlace directo en todos tus perfiles') },
  ];
}

/** Comprueba si el entregable `recomendacion_redes` ya existe en `ctx.otros` para reutilizar las redes elegidas. */
export function redesElegidasDelNegocio(ctx: ContextoConstruccion): string[] {
  const rec = ctx.otros.find((o) => o.tipo === 'recomendacion_redes' && o.contenido && typeof o.contenido === 'object');
  if (rec?.contenido) {
    const c = rec.contenido as { redes?: { red?: string }[] };
    if (Array.isArray(c.redes) && c.redes.length > 0) {
      const nombres = c.redes.map((r) => r.red).filter((x): x is string => Boolean(x));
      if (nombres.length > 0) return nombres;
    }
  }
  const confirmadas = redesActivasConfirmadas(ctx).map((r) => nombreRed(r.red));
  if (confirmadas.length > 0) return confirmadas;
  return redesBasePorPerfil(ctx).map((r) => r.red);
}

export function etiquetaTiempoRestante(ctx: ContextoConstruccion): boolean {
  return ctx.quedaMs() < 20_000;
}

export function slugLimpio(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 24);
}

export function obtenerHormiga(ctx: ContextoConstruccion): ClaveRama {
  return ctx.hormiga;
}

export function colorSeguro(hex: string | undefined, respaldo: string): string {
  return hex && /^#[0-9a-f]{6}$/i.test(hex.trim()) ? hex.trim() : respaldo;
}

export function paletaSegura(kit: KitMarca) {
  return {
    primario: colorSeguro(kit.colores?.primario, '#1F3A5F'),
    secundario: colorSeguro(kit.colores?.secundario, '#3A1226'),
    acento: colorSeguro(kit.colores?.acento, '#D97706'),
    fondo: colorSeguro(kit.colores?.fondo, '#FFFDF9'),
    texto: colorSeguro(kit.colores?.texto, '#231F20'),
  };
}
