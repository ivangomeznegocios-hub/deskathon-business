/**
 * Constructora P0: `recomendacion_redes` (punto 14 de la vuelta del dueño).
 * De 1 a 4 redes según lo que vende y a quién le vende (docs/plan.md §5), en tarjetas cortas: para qué le sirve,
 * qué hacer hoy y cómo está hoy su presencia en esa red, calificada SOLO con lo que se leyó de su perfil (sin
 * lectura: "sin datos"). Lo que hay que hacer va como tareas del dueño (acuerdo D), nunca como nota descargable.
 */
import { z } from 'zod';
import type { ArchivoRef, BloqueVista, Tarea, TipoActivo } from '../../../shared/contrato';
import type { Constructora, ContextoConstruccion, LecturaPerfil, TareaNueva } from '../../tipos';
import {
  REGLAS_COMUNES_F,
  construirResumenDatos,
  enlaceWhatsapp,
  esContextoSinNombre,
  haceCuantoTiempo,
  nombreNegocio,
  nombreRed,
  perfilesLeidos,
  redesActivasConfirmadas,
  redesBasePorPerfil,
} from './comun';
import { crearMiniaturaMarca, dibujarPng, nodo } from './imagenes';
import { AVISO_RESPALDO, generarConRespaldo, limpiarTexto, recortarFrase } from './seguro';

const EsquemaRecomendacion = z.object({
  redes: z
    .array(
      z.object({
        red: z.string().describe('Una de: Instagram, Facebook, TikTok, YouTube, LinkedIn, X, Pinterest, WhatsApp Business.'),
        paraQue: z.string().describe('Para qué le sirve a ESTE negocio. Una línea, máximo 90 caracteres.'),
        queHacerHoy: z.string().describe('Una acción concreta para hoy, empieza con verbo. Una línea, máximo 90 caracteres.'),
      }),
    )
    .describe('De 1 a 4 redes, la más importante primero.'),
  cualesNoPorAhora: z.string().describe('Qué redes no le convienen por ahora y por qué. Una línea, máximo 120 caracteres.'),
});

type DatoRecomendacion = z.infer<typeof EsquemaRecomendacion>;

/* ───────────── Presencia por red: solo con lo leído ───────────── */

type RedSocial = LecturaPerfil['red'];

/** Cómo se calcula la presencia (se le explica al dueño con estas mismas palabras). Suma 100. */
export const CRITERIOS_PRESENCIA = [
  { clave: 'recientes', puntos: 35, texto: 'publicaste en el último mes' },
  { clave: 'seguidores', puntos: 20, texto: 'seguidores' },
  { clave: 'descripcion', puntos: 15, texto: 'descripción de qué vendes' },
  { clave: 'enlace', puntos: 15, texto: 'enlace para escribirte' },
  { clave: 'publicaciones', puntos: 15, texto: 'publicaciones que se ven' },
] as const;

export const COMO_SE_CALCULA =
  'Sumo lo que vi en tu perfil: publicaste en el último mes (35), seguidores (20), descripción de qué vendes (15), enlace para escribirte (15) y publicaciones que se ven (15). Lo que no pude ver no suma. Si no pude leer una red, dice "sin datos".';

export type FaltaPresencia = 'publicar' | 'enlace' | 'descripcion';

export interface PresenciaRed {
  /** 0 a 100; null = sin datos (no se pudo leer). */
  puntos: number | null;
  /** Lo que sí se vio, en corto y con números reales: "1,240 seguidores", "publicaste hace 3 días". */
  vi: string[];
  /** Lo que le falta, de lo más importante a lo menos. */
  falta: FaltaPresencia[];
  /** Días desde su última publicación leída (null si no se vio ninguna fecha). */
  diasSinPublicar: number | null;
  seguidores: number | null;
}

const SIN_DATOS: PresenciaRed = { puntos: null, vi: [], falta: [], diasSinPublicar: null, seguidores: null };

function diasDesde(iso: string | null | undefined, hoy: Date): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec((iso ?? '').trim());
  if (!m) return null;
  const fecha = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const base = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const dias = Math.round((base.getTime() - fecha.getTime()) / 86_400_000);
  return dias >= 0 ? dias : null;
}

function miles(n: number): string {
  return Math.round(n).toLocaleString('es-MX');
}

/** "publicaste hoy" · "publicaste hace 3 días" · "llevas 4 meses sin publicar". */
export function textoDias(dias: number): string {
  if (dias <= 0) return 'publicaste hoy';
  if (dias === 1) return 'publicaste ayer';
  if (dias <= 30) return `publicaste hace ${dias} días`;
  if (dias < 60) return `llevas ${dias} días sin publicar`;
  return `llevas ${haceCuantoTiempo(dias)} sin publicar`;
}

/** Califica su presencia en una red con lo que se leyó de su perfil, y nada más. */
export function presenciaDe(p: LecturaPerfil | undefined | null, hoy: Date = new Date()): PresenciaRed {
  if (!p) return SIN_DATOS;
  const publicaciones = Array.isArray(p.publicaciones) ? p.publicaciones : [];
  const descripcion = (p.descripcion ?? '').trim();
  const seVioAlgo =
    p.seguidores != null || Boolean(p.ultimaPublicacion) || publicaciones.length > 0 || descripcion.length > 0 || Boolean(p.fotoPerfilId) || Boolean(p.enlace);
  if (!seVioAlgo) return SIN_DATOS;

  const fechaUltima = p.ultimaPublicacion ?? publicaciones.find((x) => x.fecha)?.fecha ?? null;
  const dias = diasDesde(fechaUltima, hoy);
  // Con una captura o una página suelta, que algo no se vea no quiere decir que no exista: solo se señala lo
  // que falta cuando el perfil se leyó completo (lector). Lo que no se vio no suma, pero tampoco se reclama.
  const completo = p.comoSeLeyo === 'lector';
  let puntos = 0;
  const vi: string[] = [];
  const falta: FaltaPresencia[] = [];

  if (dias != null) {
    puntos += dias <= 7 ? 35 : dias <= 30 ? 25 : dias <= 90 ? 10 : 0;
    vi.push(textoDias(dias));
    if (dias > 30) falta.push('publicar');
  } else if (publicaciones.length === 0 && completo) {
    falta.push('publicar');
  }

  if (p.seguidores != null && p.seguidores >= 0) {
    const s = p.seguidores;
    puntos += s >= 5000 ? 20 : s >= 1000 ? 16 : s >= 300 ? 12 : s >= 100 ? 8 : s > 0 ? 4 : 0;
    vi.unshift(`${miles(s)} ${s === 1 ? 'seguidor' : 'seguidores'}`);
  }
  if (descripcion.length >= 15) puntos += 15;
  else if (completo) falta.push('descripcion');
  if (p.enlace) puntos += 15;
  else if (completo) falta.push('enlace');
  puntos += publicaciones.length >= 6 ? 15 : publicaciones.length >= 3 ? 10 : publicaciones.length >= 1 ? 5 : 0;
  // La foto de perfil no se califica: el lector no la trae, y no se reclama lo que no se pudo ver.

  // El orden de `falta` es el de la importancia: publicar, enlace, descripción.
  const orden: FaltaPresencia[] = ['publicar', 'enlace', 'descripcion'];
  falta.sort((a, b) => orden.indexOf(a) - orden.indexOf(b));
  return { puntos: Math.max(0, Math.min(100, puntos)), vi, falta, diasSinPublicar: dias, seguidores: p.seguidores ?? null };
}

/* ───────────── Redes: nombres y claves ───────────── */

const CLAVES_RED: [RegExp, TipoActivo][] = [
  [/instagram|\big\b/i, 'instagram'],
  [/facebook|\bfb\b/i, 'facebook'],
  [/tik ?tok/i, 'tiktok'],
  [/youtube/i, 'youtube'],
  [/linked ?in/i, 'linkedin'],
  [/pinterest/i, 'pinterest'],
  [/whats ?app/i, 'whatsapp'],
  [/^\s*(x|twitter)\b|\(x\)|twitter/i, 'x'],
];

export function claveDeRed(nombre: string): TipoActivo | null {
  for (const [re, clave] of CLAVES_RED) if (re.test(nombre)) return clave;
  return null;
}

const ES_RED_SOCIAL = new Set<string>(['instagram', 'facebook', 'tiktok', 'youtube', 'linkedin', 'x', 'pinterest']);

interface RedRecomendada {
  red: string;
  clave: TipoActivo;
  paraQue: string;
  queHacerHoy: string;
}

/** Las acciones de respaldo vienen en infinitivo ("Abrir cuenta…"): al dueño se le habla de tú ("Abre tu cuenta…"). */
const DE_TU: Record<string, string> = {
  abrir: 'Abre', poner: 'Pon', crear: 'Crea', subir: 'Sube', activar: 'Activa', configurar: 'Configura', publicar: 'Publica',
  mantener: 'Mantén', mantenerlo: 'Mantenlo', reactivarla: 'Reactívala', compartir: 'Comparte', agregar: 'Agrega', mostrar: 'Muestra',
  actualizar: 'Actualiza', dejarla: 'Déjala', dejarlo: 'Déjalo', enseñar: 'Enseña', grabar: 'Graba', responder: 'Responde',
};
export function deTu(accion: string): string {
  return accion
    .replace(/^\s*([A-Za-zÁÉÍÓÚáéíóúñÑ]+)/, (todo, verbo: string) => DE_TU[verbo.toLowerCase()] ?? todo)
    .replace(/\b(y|e) ([a-záéíóúñ]+)\b/g, (todo, y: string, verbo: string) => (DE_TU[verbo] ? `${y} ${DE_TU[verbo].toLowerCase()}` : todo));
}

function construirSimulado(ctx: ContextoConstruccion): DatoRecomendacion {
  const base = redesBasePorPerfil(ctx).slice(0, 4);
  const elegidas = new Set(base.map((b) => b.red.toLowerCase()));
  const descartadas = ['X', 'LinkedIn', 'Pinterest', 'YouTube'].filter((r) => !elegidas.has(r.toLowerCase())).slice(0, 2);
  return {
    redes: base.map((b) => ({ red: b.red, paraQue: b.paraQue, queHacerHoy: deTu(b.accion) })),
    cualesNoPorAhora:
      descartadas.length > 0 ? `Por ahora no necesitas ${descartadas.join(' ni ')}: primero estas.` : 'Primero estas; las demás pueden esperar.',
  };
}

/* ───────────── Tarjetas y tareas ───────────── */

interface FilaRed {
  red: string;
  clave: TipoActivo;
  recomendada: boolean;
  paraQue: string;
  presencia: string;
  hoy: string;
  calificacion: PresenciaRed;
}

function tareaPrevia(ctx: ContextoConstruccion, titulo: string): Tarea | undefined {
  return (ctx.tareas ?? []).find((t) => t.titulo === titulo);
}

const TITULO_ABRIR = (red: string) => `Abre tu cuenta de ${red}`;

function accionPorFalta(f: FaltaPresencia, red: string, c: PresenciaRed, conWhatsapp: boolean): string {
  switch (f) {
    case 'publicar':
      // Los días ya se ven en "Cómo vas hoy": aquí solo lo que hay que hacer.
      return c.diasSinPublicar != null ? 'Sube hoy una publicación de tu semana 1' : 'Sube tu primera publicación';
    case 'enlace':
      return conWhatsapp ? `Pon tu WhatsApp como enlace en tu perfil de ${red}` : `Pon un enlace para escribirte en tu perfil de ${red}`;
    case 'descripcion':
      return 'Escribe en tu descripción qué vendes y dónde';
  }
}

function tareaPorFalta(f: FaltaPresencia, red: string, clave: TipoActivo, c: PresenciaRed, conWhatsapp: boolean): TareaNueva {
  switch (f) {
    case 'publicar':
      return {
        clave: `publicar_${clave}`,
        titulo: `Vuelve a publicar en ${red}`,
        detalle:
          c.diasSinPublicar != null
            ? `${textoDias(c.diasSinPublicar).replace(/^./, (l) => l.toUpperCase())}. Tu semana 1 ya trae publicaciones listas para subir.`
            : 'No vi publicaciones tuyas. Tu semana 1 ya trae publicaciones listas para subir.',
        red: clave,
        pide: null,
      };
    case 'enlace':
      return {
        clave: `enlace_${clave}`,
        titulo: conWhatsapp ? `Pon tu WhatsApp en tu perfil de ${red}` : `Pon un enlace para escribirte en ${red}`,
        detalle: 'Así te escriben en un toque. Se pone al editar tu perfil, en "Enlaces" o "Sitio web".',
        red: clave,
        pide: null,
      };
    case 'descripcion':
      return {
        clave: `descripcion_${clave}`,
        titulo: `Escribe qué vendes en tu perfil de ${red}`,
        detalle: 'Una línea: qué vendes, dónde estás y cómo pedirte.',
        red: clave,
        pide: null,
      };
  }
}

/** Arma las tarjetas (una por red) y las tareas del dueño, solo con lo leído y lo que él confirmó. */
export function tarjetasYTareas(
  ctx: ContextoConstruccion,
  recomendadas: RedRecomendada[],
  hoy: Date = new Date(),
): { filas: FilaRed[]; tareas: TareaNueva[] } {
  const confirmadas = redesActivasConfirmadas(ctx);
  const tiene = new Map(confirmadas.map((c) => [c.red as string, c]));
  const leidos = new Map(perfilesLeidos(ctx).map((p) => [p.red as string, p]));
  const conWhatsapp = Boolean(enlaceWhatsapp(ctx));
  const filas: FilaRed[] = [];
  const abrir: TareaNueva[] = [];
  const arreglos: { tarea: TareaNueva; peso: number }[] = [];

  const agregarFila = (red: string, clave: TipoActivo, paraQue: string, queHacerHoy: string, recomendada: boolean) => {
    if (filas.some((f) => f.clave === clave)) return;
    const suya = tiene.get(clave);
    const lectura = leidos.get(clave);
    const calificacion = ES_RED_SOCIAL.has(clave) ? presenciaDe(lectura, hoy) : SIN_DATOS;
    let presencia: string;
    let hoyTexto = queHacerHoy;

    if (clave === 'whatsapp') {
      presencia = suya || conWhatsapp ? 'Ya lo usas · no se califica desde fuera' : 'Aún no lo tienes';
      if (!suya && !conWhatsapp && recomendada) {
        const titulo = 'Activa WhatsApp Business';
        const previa = tareaPrevia(ctx, titulo);
        if (previa?.estado === 'hecha') presencia = previa.respuesta ? `Ya lo activaste (${previa.respuesta})` : 'Ya lo activaste';
        else if (previa?.estado === 'descartada') hoyTexto = 'Nos dijiste que por ahora no';
        abrir.push({
          clave: 'abrir_whatsapp',
          titulo,
          detalle: 'Es gratis: catálogo, horario y respuestas rápidas. Cuando lo tengas, escribe aquí tu número.',
          red: 'whatsapp',
          pide: 'texto',
        });
      }
    } else if (!suya && !lectura) {
      presencia = 'Aún no la tienes';
      if (recomendada) {
        const titulo = TITULO_ABRIR(red);
        const previa = tareaPrevia(ctx, titulo);
        if (previa?.estado === 'hecha') presencia = previa.respuesta ? `Ya la abriste (${recortarFrase(previa.respuesta, 60)})` : 'Ya la abriste';
        else if (previa?.estado === 'descartada') hoyTexto = 'Nos dijiste que por ahora no';
        abrir.push({
          clave: `abrir_${clave}`,
          titulo,
          detalle: `${recortarFrase(paraQue, 110)} Cuando la tengas, pega aquí tu usuario y la reviso.`,
          red: clave,
          pide: 'enlace',
        });
      }
    } else if (calificacion.puntos == null) {
      presencia = 'Sin datos: no pude leerla';
    } else {
      presencia = [`${calificacion.puntos} de 100`, ...calificacion.vi.slice(0, 2)].join(' · ');
      const primera = calificacion.falta[0];
      if (primera) hoyTexto = accionPorFalta(primera, red, calificacion, conWhatsapp);
      calificacion.falta.forEach((f, i) => {
        const peso = { publicar: 3, enlace: 2, descripcion: 1 }[f] * 10 - i;
        arreglos.push({ tarea: tareaPorFalta(f, red, clave, calificacion, conWhatsapp), peso });
      });
    }
    filas.push({ red, clave, recomendada, paraQue, presencia, hoy: hoyTexto, calificacion });
  };

  for (const r of recomendadas) agregarFila(r.red, r.clave, r.paraQue, r.queHacerHoy, true);
  // Las redes que ya tiene y no están entre las recomendadas también se califican (qué hacer con ellas).
  for (const c of confirmadas) {
    if (filas.length >= 5) break;
    if (!ES_RED_SOCIAL.has(c.red)) continue;
    agregarFila(nombreRed(c.red), c.red, 'Ya la tienes: mantenla al día con tus mismos datos.', 'Revisa que tu teléfono y horario estén al día', false);
  }

  arreglos.sort((a, b) => b.peso - a.peso);
  // Primero abrir lo que más le conviene (hasta 2), luego arreglar lo que ya tiene; máximo 6 (acuerdo D).
  const tareas = [...abrir.slice(0, 2), ...arreglos.map((a) => a.tarea), ...abrir.slice(2)].slice(0, 6);
  return { filas, tareas };
}

/* ───────────── "Tus redes hoy" (lo visual primero) ───────────── */

const COLOR_RED: Partial<Record<TipoActivo, string>> = {
  instagram: '#E1306C', facebook: '#1877F2', tiktok: '#111111', youtube: '#FF0000', linkedin: '#0A66C2', x: '#111111', pinterest: '#E60023', whatsapp: '#25D366',
};

/**
 * Una fila por red: su calificación como barra (solo con lo leído), lo que se vio con sus números y si te conviene.
 * Sin lectura: "Sin datos"; sin cuenta: "Aún no la tienes". null si no se pudo dibujar.
 */
async function dibujarRedes(ctx: ContextoConstruccion, filas: FilaRed[]): Promise<ArchivoRef | null> {
  try {
    // Letra grande: en el celular la imagen se ve a un tercio de su tamaño (A4, 02:16).
    const ancho = 1080;
    const alto = 240 + filas.length * 196;
    const fila = (f: FilaRed) => {
      const color = COLOR_RED[f.clave] ?? '#6B6B73';
      const puntos = f.calificacion.puntos;
      const sinCuenta = /^Aún no/.test(f.presencia);
      const debajo =
        puntos != null
          ? f.calificacion.vi.slice(0, 2).join(' · ')
          : f.clave === 'whatsapp'
            ? (sinCuenta ? 'Aún no lo tienes · es gratis' : 'Ya lo usas')
            : sinCuenta
              ? 'Aún no la tienes'
              : /^Ya la abriste|^Ya lo activaste/.test(f.presencia)
                ? f.presencia
                : 'Sin datos: no pude leerla';
      return nodo(
        'div',
        { display: 'flex', alignItems: 'center', gap: '28px', marginBottom: '40px' },
        nodo('div', { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '104px', height: '104px', borderRadius: '28px', backgroundColor: color, color: '#FFFFFF', fontSize: '50px', fontWeight: 700, flexShrink: 0 }, (Array.from(f.red)[0] ?? '?').toUpperCase()),
        nodo(
          'div',
          { display: 'flex', flexDirection: 'column', flex: 1 },
          nodo(
            'div',
            { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
            nodo(
              'div',
              { display: 'flex', alignItems: 'center', gap: '14px' },
              nodo('div', { display: 'flex', fontSize: '44px', fontWeight: 700, color: '#231F20' }, f.red.replace(/ Business$/, '')),
              f.recomendada ? nodo('div', { display: 'flex', padding: '6px 16px', borderRadius: '999px', backgroundColor: '#E6F4EA', color: '#137333', fontSize: '28px', fontWeight: 700 }, 'Te conviene') : null,
            ),
            puntos != null
              ? nodo('div', { display: 'flex', alignItems: 'baseline', gap: '6px' }, nodo('div', { display: 'flex', fontSize: '54px', fontWeight: 700, color: '#231F20' }, String(puntos)), nodo('div', { display: 'flex', fontSize: '28px', color: '#6B6B73' }, 'de 100'))
              : null,
          ),
          // WhatsApp no se califica desde fuera: sin barra.
          f.clave === 'whatsapp' && puntos == null
            ? null
            : nodo(
                'div',
                { display: 'flex', width: '780px', height: '32px', borderRadius: '999px', backgroundColor: puntos != null ? '#ECE7E1' : '#F6F3EF', border: puntos != null ? 'none' : '3px dashed #D9D2C9', marginTop: '12px', overflow: 'hidden' },
                puntos != null ? nodo('div', { display: 'flex', width: `${Math.max(6, Math.round(7.8 * puntos))}px`, height: '32px', borderRadius: '999px', backgroundColor: color }) : null,
              ),
          nodo('div', { display: 'flex', fontSize: '30px', color: '#5F5A63', marginTop: '10px' }, debajo),
        ),
      );
    };
    const arbol = nodo(
      'div',
      { width: `${ancho}px`, height: `${alto}px`, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', padding: '52px 60px', backgroundColor: '#FFFDF9', fontFamily: 'Plus Jakarta Sans' },
      nodo('div', { display: 'flex', fontSize: '64px', fontWeight: 700, color: '#231F20', marginBottom: '40px' }, 'Tus redes hoy'),
      ...filas.map(fila),
    );
    const bytes = await dibujarPng(arbol, ancho, alto);
    return await ctx.archivos.guardar({ nombre: 'tus-redes-hoy.png', mime: 'image/png', bytes, origen: 'generado' });
  } catch (e) {
    ctx.bitacora('recomendacion_redes: no se pudo dibujar "Tus redes hoy"', e instanceof Error ? e.message : String(e));
    return null;
  }
}

export const construirRecomendacionRedes: Constructora = async (ctx) => {
  await ctx.avance('Eligiendo las redes que te convienen…', 0.25);

  const sistema = `Eres la hormiguita especialista en Redes Sociales de DeskANT.
Tu tarea: recomendar de 1 a 4 redes sociales para este negocio según lo que vende, a quién le vende y cómo atiende.
Guía base de canales (adapta al negocio real, nunca recomiendes "todas por tenerlas"):
- Local a personas (pastelería, estética, restaurante, tienda): Instagram, TikTok, Facebook, WhatsApp Business.
- Producto en línea: Instagram, TikTok, YouTube, Facebook.
- Servicio a empresas: LinkedIn, YouTube, WhatsApp Business.
- Maquila o manufactura: LinkedIn, Facebook, WhatsApp Business.
- Hecho a pedido / artesanal / personalización: Instagram, TikTok, Pinterest.
- Medio o noticias: X, Facebook, YouTube.

Escribe POCO: cada "para qué" y cada "qué hacer hoy" es UNA línea corta (máximo 90 caracteres), concreta para
ESTE negocio. Nada de números de seguidores ni fechas: esos los pone el sistema con lo que leyó.
En "cualesNoPorAhora", una línea con las redes que no le convienen por ahora.

${REGLAS_COMUNES_F}`;

  const entrada = construirResumenDatos(ctx, 'Entrega entre 1 y 4 redes con su para qué y qué hacer hoy, en una línea cada uno.');

  const respaldo = construirSimulado(ctx);
  const ia = await generarConRespaldo(ctx, {
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaRecomendacion,
    esfuerzo: 'low',
    maxTokens: 2500,
    etiqueta: 'construir:recomendacion_redes',
    reservaMs: 20_000,
    maxMs: 70_000,
    respaldo: () => respaldo,
  });

  const deLaIa: RedRecomendada[] = [];
  for (const r of Array.isArray(ia.dato.redes) ? ia.dato.redes : []) {
    const nombre = limpiarTexto(r?.red);
    const clave = claveDeRed(nombre);
    const paraQue = recortarFrase(limpiarTexto(r?.paraQue), 120);
    const queHacerHoy = deTu(recortarFrase(limpiarTexto(r?.queHacerHoy), 110));
    if (!clave || deLaIa.some((x) => x.clave === clave) || paraQue.length < 10 || queHacerHoy.length < 8) continue;
    deLaIa.push({ red: nombreRed(clave), clave, paraQue, queHacerHoy });
  }
  const delRespaldo: RedRecomendada[] = respaldo.redes
    .map((r) => ({ red: r.red, clave: claveDeRed(r.red), paraQue: r.paraQue, queHacerHoy: r.queHacerHoy }))
    .filter((r): r is RedRecomendada => r.clave != null);
  const recomendadas = (deLaIa.length > 0 ? deLaIa : delRespaldo).slice(0, 4);
  const noPorAhora = (() => {
    const t = limpiarTexto(ia.dato.cualesNoPorAhora);
    return t.length >= 10 ? recortarFrase(t, 160) : respaldo.cualesNoPorAhora;
  })();

  await ctx.avance('Midiendo tus redes…', 0.6);

  const { filas, tareas } = tarjetasYTareas(ctx, recomendadas);
  const enGris = ctx.camaras.some((c) => c.clave === 'redes.cuales' && c.semaforo === 'gris');
  const calificadas = filas.filter((f) => f.calificacion.puntos != null);
  const nombre = esContextoSinNombre(ctx) ? 'tu negocio' : nombreNegocio(ctx);
  const resumen = `Para ${nombre}: ${recomendadas.map((r) => r.red).join(', ')}.`;

  const [miniatura, imagen] = await Promise.all([crearMiniaturaMarca(ctx, 'miniatura-recomendacion-redes.png', 'Redes ideales', `${recomendadas.length} redes clave`), dibujarRedes(ctx, filas)]);

  const vista: BloqueVista[] = [];
  if (ia.fallo) vista.push({ tipo: 'aviso', tono: 'info', texto: AVISO_RESPALDO });
  // Lo visual primero: cómo vas en cada red, de un vistazo (la tabla con el detalle queda abajo).
  if (imagen) vista.push({ tipo: 'imagen', titulo: 'Tus redes hoy', url: imagen.url, alt: filas.map((f) => `${f.red}: ${f.presencia}`).join('. '), fondo: 'claro' });
  if (enGris) vista.push({ tipo: 'aviso', tono: 'info', texto: 'No pude leer tus redes. Si ya tienes alguna, pégame su enlace y la califico.' });
  vista.push({
    tipo: 'tabla',
    titulo: 'Las redes que te convienen',
    columnas: ['Red', 'Cómo vas hoy', 'Para qué te sirve', 'Qué hacer hoy'],
    filas: filas.map((f) => [f.red, f.presencia, f.paraQue, f.hoy]),
  });
  if (calificadas.length > 0) vista.push({ tipo: 'texto', titulo: 'Cómo califico tu presencia', texto: COMO_SE_CALCULA });
  vista.push({ tipo: 'aviso', tono: 'info', texto: noPorAhora });

  await ctx.avance('Listo tu plan de redes', 1);

  return {
    titulo: 'Las redes que te convienen',
    contenido: {
      resumen,
      // `redes` son solo las recomendadas (las usan la semana 1 y los perfiles); `tarjetas`, todas las que se ven.
      redes: filas.filter((f) => f.recomendada).map((f) => ({ red: f.red, clave: f.clave, paraQue: f.paraQue, queHacerHoy: f.hoy })),
      tarjetas: filas.map((f) => ({
        red: f.red,
        clave: f.clave,
        recomendada: f.recomendada,
        paraQue: f.paraQue,
        queHacerHoy: f.hoy,
        comoVas: f.presencia,
        presencia: f.calificacion.puntos,
        vi: f.calificacion.vi,
      })),
      cualesNoPorAhora: noPorAhora,
      comoSeCalcula: COMO_SE_CALCULA,
      deIA: ia.deIA,
    },
    vista,
    archivos: [],
    miniatura,
    tareas,
    salidas: { descargar: false, conectar: 'no' },
    inspeccion: {
      rubrica:
        'Debe recomendar entre 1 y 4 redes acordes al giro y cliente (nunca todas), en una línea cada cosa; la calificación de cada red sale solo de lo leído (sin lectura dice "sin datos"); usa español de México de tú sin tecnicismos y no inventa seguidores, fechas ni datos.',
    },
  };
};
