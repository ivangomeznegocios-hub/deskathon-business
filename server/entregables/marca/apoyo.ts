/**
 * Utilidades compartidas de las constructoras de Marca (carril E).
 * Extraen únicamente datos confirmados del negocio y componen miniaturas consistentes.
 */
import type { ArchivoRef } from '../../../shared/contrato';
import type { ContextoConstruccion, KitMarca } from '../../tipos';
import { normalizarHex, oscurecer, sanearColoresKit, textoSobre } from '../../render/color';
import { resolverFuente, resolverFuenteCuerpo } from '../../render/fuentes';
import { GIRO_GENERAL, giroSeguroDe, type Giro } from '../../render/giros';
import { renderizarArbolSatori, satoriDiv } from '../../render/plantillas';
import { vozDelNegocio, type VozGiro } from './voz';

export const REGLAS_MARCA_COMUNES = [
  'Escribe en español de México, de tú, claro, cercano y sin tecnicismos.',
  'Prohibido usar palabras técnicas como scraping, prompt, pipeline, API, deploy, token, backend, render o bug.',
  'NUNCA inventes datos del negocio: ni precios, ni horarios, ni teléfonos, ni años de experiencia, ni premios, ni direcciones, ni cifras que no aparezcan en los datos confirmados.',
  'Usa únicamente información confirmada del negocio que se te entrega abajo.',
].join('\n');

export function slugificar(texto: string): string {
  const base = texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || 'mi-negocio';
}

/**
 * El nombre para mostrar: el real o, si todavía no tiene, uno provisional con lo que vende ("Tamales ricos"),
 * igual que Redes y Página. Nunca "Tu negocio" como si fuera su nombre. El provisional NO se guarda en la marca.
 */
export function nombreNegocio(ctx: ContextoConstruccion): string {
  return nombreReal(ctx) ?? nombreProvisional(ctx);
}

/** Lo que vende, corto (máx. 30 letras y sin cortar palabras), para usarlo mientras no hay nombre. */
export function nombreProvisional(ctx: ContextoConstruccion): string {
  const que = queHaceNegocio(ctx);
  if (!que) return 'Nuestro negocio';
  if (que.length <= 30) return que;
  const corte = que.slice(0, 30);
  const espacio = corte.lastIndexOf(' ');
  return (espacio > 12 ? corte.slice(0, espacio) : corte).replace(/\s+(de|del|la|las|el|los|y|a|en|con|para|por)$/i, '').trim();
}

/** La marca con el nombre para mostrar (para dibujar; nunca para guardarla). */
export function kitParaMostrar(ctx: ContextoConstruccion, kit: KitMarca = ctx.kit): KitMarca {
  return nombreReal(ctx) ? kit : { ...kit, nombre: nombreProvisional(ctx) };
}

/** Aviso amable cuando se trabajó con un nombre provisional (el mismo que usa Redes). */
export function avisoSinNombre(ctx: ContextoConstruccion): { tipo: 'aviso'; tono: 'info'; texto: string }[] {
  if (nombreReal(ctx)) return [];
  return [
    {
      tipo: 'aviso',
      tono: 'info',
      texto: `Todavía no le pones nombre a tu negocio, así que mientras usé «${nombreProvisional(ctx)}». En cuanto me digas cómo se llama, toca "Hazlo de nuevo" y lo cambio en todo.`,
    },
  ];
}

/** La pregunta del nombre (la misma del logo): sin nombre no se dibuja logo, manual ni registro. */
export const PREGUNTA_NOMBRE = {
  texto: '¿Cómo se llama tu negocio? Con eso te dibujo tu logo y te armo lo que lleva tu nombre. Si todavía no tiene nombre, no pasa nada: lo dejamos para después.',
  pide: { tipo: 'dato' as const, texto: 'El nombre de tu negocio' },
};

/**
 * ¿La ficha de Google que se leyó es de verdad de este negocio? Sí si vino de un enlace de Maps confirmado o de una
 * captura del dueño. Una ficha hallada solo por parecido de nombre NO cuenta: puede ser de otro negocio y otra ciudad.
 */
export function fichaGoogleConfirmada(ctx: ContextoConstruccion): boolean {
  const g = ctx.lecturas.google as (NonNullable<ContextoConstruccion['lecturas']['google']> & { busqueda?: string | null }) | undefined;
  if (!g) return false;
  if (g.comoSeLeyo === 'captura') return true;
  const confirmados = ctx.activos.filter((a) => a.tipo === 'google_maps' && a.confirmado === 'si');
  if (confirmados.length === 0) return false;
  const sinBarra = (u: string) => u.trim().replace(/\/+$/, '');
  return !g.busqueda || confirmados.some((a) => sinBarra(a.url) === sinBarra(g.url));
}

const compacto = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

/**
 * Dirección, horario o teléfono del perfil, salvo que se hayan copiado de una ficha de Google que no es suya
 * (entonces no se usan: nunca se escribe una dirección u horario ajenos).
 */
export function datoPropio(ctx: ContextoConstruccion, campo: 'direccion' | 'horario' | 'telefono'): string | null {
  const valor = ctx.negocio.perfil?.[campo]?.trim();
  if (!valor) return null;
  const g = ctx.lecturas.google;
  if (!g || fichaGoogleConfirmada(ctx)) return valor;
  const deFicha = campo === 'horario' ? (g.horario ?? []).join(' ') : (g[campo] ?? '');
  const a = campo === 'telefono' ? valor.replace(/\D/g, '').slice(-10) : compacto(valor);
  const b = campo === 'telefono' ? deFicha.replace(/\D/g, '').slice(-10) : compacto(deFicha);
  if (!a || !b) return valor;
  const igual = a === b || (a.length >= 8 && b.includes(a)) || (b.length >= 8 && a.includes(b));
  return igual ? null : valor;
}

/** El nombre que dio el dueño, o null si todavía no tiene (nunca "Tu negocio"). */
export function nombreReal(ctx: ContextoConstruccion): string | null {
  const n = ctx.negocio.nombre?.trim() || ctx.kit.nombre?.trim() || '';
  return n && !/^tu negocio$/i.test(n) ? n : null;
}

/** El giro de la tabla (íconos, paleta, letras y voz) que mejor describe al negocio. */
export function giroDelNegocio(ctx: ContextoConstruccion): Giro {
  const n = ctx.negocio;
  return (
    giroSeguroDe(n.giro, n.perfil?.queVende, n.frase, ctx.kit.estiloVisual, n.nombre) ??
    giroSeguroDe(fichaGoogleConfirmada(ctx) ? ctx.lecturas.google?.categoria : null, ctx.lecturas.instagram?.descripcion, ctx.lecturas.facebook?.descripcion) ??
    GIRO_GENERAL
  );
}

/** La voz del giro afinada con lo que el negocio dice que vende (p. ej. tamales y no tacos). */
export function vozNegocio(ctx: ContextoConstruccion): VozGiro {
  const n = ctx.negocio;
  return vozDelNegocio(giroDelNegocio(ctx), n.perfil?.queVende, n.giro, n.frase, ...(n.perfil?.productos ?? []).map((p) => p.nombre));
}

/**
 * Qué hace el negocio, en palabras limpias y sin primera persona ("Pasteles de boda", "Taller de bicicletas").
 * Nunca usa la frase cruda del dueño ("vendo pasteles, se llama…"). null si no hay nada confiable.
 */
export function queHaceNegocio(ctx: ContextoConstruccion): string | null {
  const candidatos = [ctx.negocio.perfil?.queVende, ctx.negocio.giro];
  for (const c of candidatos) {
    const t = (c ?? '').replace(/\s+/g, ' ').trim().replace(/[.;]+$/, '');
    if (!t || t.length > 90) continue;
    if (/^(vendo|hago|tengo|soy|somos|arreglo|reparo|preparo|doy|ofrezco|trabajo)\b/i.test(t)) continue;
    if (/se llama|mi negocio|mi tienda/i.test(t)) continue;
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  const g = giroDelNegocio(ctx);
  return g.clave !== 'general' ? g.etiqueta : null;
}

/**
 * La columna junta en `ctx.instruccion` lo que pidió el dueño y, en la vuelta de corrección, las notas de la
 * Inspectora (empiezan con "Correcciones de la revisión de calidad"). Aquí se separan: lo del dueño manda; las
 * notas de calidad se aplican solo si mejoran (la Inspectora puede tomar por confirmada una marca provisional).
 */
const INICIO_CORRECCIONES = /Correcciones de la revisi[oó]n de calidad[^:\n]*:?/i;

export function partesInstruccion(instruccion: string | null | undefined): { delDueno: string | null; deCalidad: string | null } {
  const t = (instruccion ?? '').trim();
  if (!t) return { delDueno: null, deCalidad: null };
  const m = INICIO_CORRECCIONES.exec(t);
  if (!m) return { delDueno: t, deCalidad: null };
  return { delDueno: t.slice(0, m.index).trim() || null, deCalidad: t.slice(m.index + m[0].length).trim() || null };
}

/** Solo lo que pidió el dueño (sin las notas de la revisión de calidad), en minúsculas. */
export function pedidoDelDueno(ctx: ContextoConstruccion): string {
  return (partesInstruccion(ctx.instruccion).delDueno ?? '').toLowerCase();
}

/**
 * Semilla de diseño: fija para cada negocio (dos negocios no arrancan con la misma composición) y avanza una vez por
 * cada versión que el dueño pide rehacer (la vuelta de corrección de calidad conserva la versión, así que no cambia).
 */
export function semillaDiseno(ctx: ContextoConstruccion): number {
  const base = `${ctx.negocio.id ?? ''}|${ctx.negocio.slug ?? ''}|${ctx.negocio.nombre ?? ''}`;
  let h = 2166136261;
  for (let i = 0; i < base.length; i++) {
    h ^= base.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h % 997) + Math.max(0, (ctx.version ?? 1) - 1);
}

/** Lo que el dueño ya vio y no le convenció (al rehacer, sin contar la vuelta de corrección de calidad). */
export function anteriorVisto(ctx: ContextoConstruccion): Record<string, unknown> | null {
  if (!ctx.anterior || partesInstruccion(ctx.instruccion).deCalidad) return null;
  const c = ctx.anterior.contenido;
  return c && typeof c === 'object' ? (c as Record<string, unknown>) : null;
}

/** Resume SOLO datos confirmados para pasárselos a `ctx.ia.generarEstructurado`. */
export function resumenNegocioConfirmado(ctx: ContextoConstruccion): string {
  const n = ctx.negocio;
  const p = n.perfil ?? {};
  const lineas: string[] = [];

  const nombre = nombreReal(ctx);
  lineas.push(
    nombre
      ? `Nombre: ${nombre}`
      : 'Nombre: TODAVÍA NO TIENE NOMBRE. No inventes uno ni uses "Tu negocio" como si fuera el nombre: escribe sin nombre.',
  );
  if (n.frase) lineas.push(`Cómo lo describió el dueño: ${n.frase}`);
  if (n.giro) lineas.push(`Giro: ${n.giro}`);
  if (n.tipo) lineas.push(`Tipo de operación: ${n.tipo}`);
  if (n.cliente) lineas.push(`A quién le vende: ${n.cliente}`);
  if (n.ciudad) lineas.push(`Ciudad: ${n.ciudad}`);
  if (p.queVende) lineas.push(`Qué vende: ${p.queVende}`);
  if (p.publico) lineas.push(`Público: ${p.publico}`);
  const direccion = datoPropio(ctx, 'direccion');
  const horario = datoPropio(ctx, 'horario');
  if (direccion) lineas.push(`Dirección confirmada: ${direccion}`);
  if (horario) lineas.push(`Horario confirmado: ${horario}`);
  if (n.whatsapp) lineas.push(`WhatsApp confirmado: sí`);
  const marcaVigente = p.marca ?? ctx.kit;
  const estiloVisual = marcaVigente?.estiloVisual || ctx.kit.estiloVisual;
  if (estiloVisual) {
    // Solo es "preferido" si salió de su marca actual o si el dueño ya lo aprobó; si no, es nuestra propuesta.
    const origen = marcaVigente?.origen;
    lineas.push(
      origen === 'detectada' || origen === 'aprobada'
        ? `Estilo visual que ya usa o aprobó el dueño: ${estiloVisual}`
        : `Estilo visual de nuestra propuesta anterior (no lo pidió el dueño): ${estiloVisual}`,
    );
  }
  if (p.productos && p.productos.length > 0) {
    const prodTxt = p.productos
      .slice(0, 8)
      .map((pr) => `${pr.nombre}${pr.descripcion ? ` (${pr.descripcion})` : ''}${pr.precio ? ` — ${pr.precio}` : ''}`)
      .join('; ');
    lineas.push(`Productos o servicios confirmados: ${prodTxt}`);
  }

  // Señales reales de perfiles leídos
  const ig = ctx.lecturas.instagram;
  if (ig?.descripcion) lineas.push(`Descripción actual en Instagram: ${ig.descripcion}`);
  const fb = ctx.lecturas.facebook;
  if (fb?.descripcion) lineas.push(`Descripción actual en Facebook: ${fb.descripcion}`);
  const google = fichaGoogleConfirmada(ctx) ? ctx.lecturas.google : undefined;
  if (google?.categoria) lineas.push(`Categoría en Google: ${google.categoria}`);
  if (google?.descripcion) lineas.push(`Descripción en Google: ${google.descripcion}`);
  const sitio = ctx.activos.some((a) => a.tipo === 'sitio' && a.confirmado === 'si') ? ctx.lecturas.sitio : undefined;
  if (sitio?.titulo) lineas.push(`Título de su página actual: ${sitio.titulo}`);
  const detectados = coloresDetectados(ctx);
  if (detectados.length > 0) {
    lineas.push(`Colores que ya usa en su página actual (leídos, no propuestos): ${detectados.slice(0, 6).join(', ')}`);
  } else {
    lineas.push('Colores actuales del negocio: NINGUNO leído (no hay página ni logo con colores). No digas que un color es "suyo", "de siempre" o "que sus clientes ya reconocen": todo es propuesta nueva.');
  }

  if (ctx.hallazgos.length > 0) {
    lineas.push(
      'Hallazgos de revisión:\n' +
        ctx.hallazgos.map((h) => `- [${h.semaforo}] ${h.resumen}`).join('\n'),
    );
  }

  const mensajesDueno = ctx.hilo.filter((m) => m.autor === 'dueno').slice(-5);
  if (mensajesDueno.length > 0) {
    lineas.push(
      'Comentarios recientes del dueño:\n' +
        mensajesDueno.map((m) => `- ${m.texto}`).join('\n'),
    );
  }

  const { delDueno, deCalidad } = partesInstruccion(ctx.instruccion);
  if (delDueno) {
    lineas.push(`AJUSTE PEDIDO POR EL DUEÑO (prioridad máxima): ${delDueno}`);
  }
  if (deCalidad) {
    lineas.push(
      `NOTAS DE LA REVISIÓN DE CALIDAD (aplícalas si mejoran la propuesta y no contradicen al dueño ni los datos confirmados):\n${deCalidad}`,
    );
    if (ctx.kit.origen === 'neutra') {
      lineas.push(
        `OJO: el negocio todavía NO tiene colores ni letras propios. Los de arranque del sistema (${ctx.kit.colores.primario} con ${ctx.kit.tipografias.titulos}) son provisionales: si una nota pide usar "los colores o letras confirmados de la marca", no la sigas.`,
      );
    }
  }
  if (ctx.anterior) {
    lineas.push(
      `Versión anterior (#${ctx.anterior.numero})${ctx.anterior.comentarioDueno ? ` — comentario: "${ctx.anterior.comentarioDueno}"` : ''}: ${JSON.stringify(ctx.anterior.contenido).slice(0, 900)}`,
    );
  }

  return lineas.join('\n');
}

/**
 * Frases que presentan un color como del dueño ("tu color de siempre", "el que ya reconocen", "respeta tus colores"):
 * solo valen si de verdad se leyeron sus colores (`coloresDetectados`).
 */
export const AFIRMA_COLOR_PROPIO =
  /de siempre|ya (te )?reconoc|ya (lo |la |los |las )?usas?\b|ya conocen|que ya tienes|tu color actual|tus colores actuales|(respet|conserv|mantien|manten)[a-z]* (tus|sus) colores/i;

/**
 * Colores que el negocio YA usa: los que se leyeron de su página y los de su marca detectada (origen `detectada`,
 * que también sale de su página). Nunca los de una marca que propusimos nosotros (`propuesta`), la que el dueño
 * aprobó de lo que propusimos (`aprobada`) ni la neutra del sistema: esos no son "sus colores de siempre" (H-38).
 */
export function coloresDetectados(ctx: ContextoConstruccion): string[] {
  const encontrados: string[] = [];
  const agregar = (c: string | null | undefined) => {
    const n = normalizarHex(c, '');
    if (n && !encontrados.includes(n)) encontrados.push(n);
  };
  // Solo la página que el dueño confirmó como suya (la lectura vieja de una página que ya no es suya no cuenta).
  const sitio = ctx.lecturas.sitio;
  const paginaSuya = ctx.activos.some((a) => a.tipo === 'sitio' && a.confirmado === 'si');
  if (sitio && sitio.abre !== false && paginaSuya) for (const c of sitio.colores ?? []) agregar(c);
  for (const marca of [ctx.negocio.perfil?.marca, ctx.kit]) {
    if (marca?.origen !== 'detectada') continue;
    const m = marca.colores;
    for (const c of [m.primario, m.secundario, m.acento, m.fondo, m.texto]) agregar(c);
  }
  return encontrados;
}

/** Genera una miniatura 192×144 nítida para la cámara encendida del hormiguero. */
export async function guardarMiniaturaMarca(
  ctx: ContextoConstruccion,
  opciones: {
    nombreArchivo: string;
    kit: KitMarca;
    etiqueta: string;
    titulo: string;
    barrasColores?: string[];
  },
): Promise<ArchivoRef> {
  const c = sanearColoresKit(opciones.kit.colores);
  const fTit = resolverFuente(opciones.kit.tipografias.titulos, 'Plus Jakarta Sans').familia;
  const fCue = resolverFuenteCuerpo(opciones.kit.tipografias.cuerpo).familia;
  const fondo = c.fondo;
  const fg = textoSobre(fondo, [c.texto, '#1A1618'], 7.0);
  const tagFg = textoSobre(c.primario, ['#FFFFFF', '#1A1618'], 4.5);

  const arbol = satoriDiv(
    {
      width: 192,
      height: 144,
      backgroundColor: fondo,
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: 14,
      border: `2px solid ${oscurecer(c.fondo, 0.12)}`,
      borderRadius: 12,
      overflow: 'hidden',
    },
    satoriDiv(
      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%' },
      satoriDiv(
        {
          paddingTop: 3,
          paddingBottom: 3,
          paddingLeft: 8,
          paddingRight: 8,
          borderRadius: 99,
          backgroundColor: c.primario,
          color: tagFg,
          fontFamily: fCue,
          fontWeight: 700,
          fontSize: 10,
        },
        opciones.etiqueta.slice(0, 18),
      ),
      satoriDiv({ width: 10, height: 10, borderRadius: 99, backgroundColor: c.acento }),
    ),
    satoriDiv(
      {
        fontFamily: fTit,
        fontWeight: 700,
        fontSize: 18,
        lineHeight: 1.12,
        color: fg,
      },
      opciones.titulo.slice(0, 32),
    ),
    opciones.barrasColores && opciones.barrasColores.length > 0
      ? satoriDiv(
          { flexDirection: 'row', gap: 4, width: '100%', height: 18 },
          ...opciones.barrasColores.slice(0, 5).map((hex) =>
            satoriDiv({
              flex: 1,
              height: 18,
              borderRadius: 4,
              backgroundColor: normalizarHex(hex),
              border: '1px solid rgba(0,0,0,0.12)',
            }),
          ),
        )
      : satoriDiv(
          { flexDirection: 'row', gap: 6, width: '100%', alignItems: 'center' },
          satoriDiv({ width: 42, height: 6, borderRadius: 4, backgroundColor: c.primario }),
          satoriDiv({ width: 22, height: 6, borderRadius: 4, backgroundColor: c.acento }),
          satoriDiv({ flex: 1, height: 6, borderRadius: 4, backgroundColor: c.secundario, opacity: 0.3 }),
        ),
  );

  const bytes = await renderizarArbolSatori(arbol, 192, 144, [fTit, fCue], 'png');
  return ctx.archivos.guardar({
    nombre: opciones.nombreArchivo,
    mime: 'image/png',
    bytes,
    origen: 'generado',
  });
}
