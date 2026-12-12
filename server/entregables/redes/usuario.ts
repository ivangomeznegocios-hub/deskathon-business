/**
 * Constructora P1: `usuario_sugerido` (punto 16 de la vuelta del dueño).
 * Primero explica en dos líneas por qué conviene el mismo usuario, le muestra los que usa hoy en cada red y le
 * PREGUNTA (bloque `opciones`: "Así las dejo" · "Quiero unificarlas"). Solo si quiere unificarlas propone un usuario
 * y revisa (de mejor esfuerzo) si parece libre. Si todavía no tiene cuentas, propone directo el que conviene usar.
 * REGLA DURA: nunca asegura que un usuario está "libre" con certeza.
 */
import { z } from 'zod';
import type { BloqueVista } from '../../../shared/contrato';
import { usuarioDeUrl } from '../../herramientas/apify';
import { usuarioComparable } from '../../herramientas/texto';
import { type EstadoUsuario, type RedConUsuario, revisarUsuario } from '../../herramientas/usuario';
import type { Constructora, ContextoConstruccion, ResultadoConstruccion, TareaNueva } from '../../tipos';
import {
  REGLAS_COMUNES_F,
  construirResumenDatos,
  esContextoSinNombre,
  nombreNegocio,
  nombreRed,
  pedidoDelDueno,
  redesActivasConfirmadas,
  redesElegidasDelNegocio,
  slugLimpio,
} from './comun';
import { crearMiniaturaMarca } from './imagenes';
import { AVISO_RESPALDO, generarConRespaldo, limpiarTexto } from './seguro';

const EsquemaUsuarios = z.object({
  usuarioPrincipal: z.string().min(3).max(28),
  alternativas: z.array(z.string().min(3).max(28)).min(2).max(3),
  motivo: z.string().min(15).max(200),
});

type DatoUsuarios = z.infer<typeof EsquemaUsuarios>;

export const OPCION_DEJAR = 'dejar';
export const OPCION_UNIFICAR = 'unificar';

const POR_QUE =
  'Con el mismo usuario en todas tus redes, quien te encuentra en una te encuentra en las demás.\nY es más fácil de dictar por teléfono o de poner en tu tarjeta.';

const AVISO_NADA_SEGURO = 'Nada es 100% seguro hasta que lo registras: a veces las redes reservan nombres o no dejan revisarlos desde fuera.';

function normalizarHandle(raw: string): string {
  const limpio = raw
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9._]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.|\.$/g, '');
  return limpio.slice(0, 24) || 'tunegocio';
}

const REDES_CON_USUARIO = new Set<string>(['instagram', 'facebook', 'tiktok', 'youtube', 'linkedin', 'x', 'pinterest']);

export interface UsuarioActual {
  red: RedConUsuario;
  /** null si esa red no tiene usuario propio (p. ej. Facebook con número). */
  usuario: string | null;
  url: string;
}

/** Los usuarios que usa hoy en cada red confirmada como suya (leídos o sacados de su enlace). */
export function usuariosActuales(ctx: ContextoConstruccion): UsuarioActual[] {
  const lista: UsuarioActual[] = [];
  for (const c of redesActivasConfirmadas(ctx)) {
    if (!REDES_CON_USUARIO.has(c.red)) continue;
    const red = c.red as RedConUsuario;
    const crudo = c.lectura?.usuario ?? usuarioDeUrl(red, c.url);
    const usuario = crudo && !/^\d+$/.test(crudo.replace(/^@/, '')) ? crudo.replace(/^@/, '') : null;
    lista.push({ red, usuario, url: c.url });
  }
  return lista;
}

/** ¿Usa usuarios distintos? (comparados sin puntos, guiones ni mayúsculas). */
export function usuariosDistintos(actuales: UsuarioActual[]): boolean {
  const con = actuales.filter((u) => u.usuario);
  return new Set(con.map((u) => usuarioComparable(u.usuario))).size > 1 || (con.length > 0 && con.length < actuales.length);
}

/** Lo que eligió: la opción de esta vez, lo que eligió antes (al rehacer) o lo que pidió con palabras. */
function eleccionDe(ctx: ContextoConstruccion): string | null {
  const opcion = ctx.opcionElegida?.trim();
  if (opcion === OPCION_DEJAR || opcion === OPCION_UNIFICAR) return opcion;
  // Solo lo que pidió el dueño: el "cambia…" de la ronda de correcciones de la Inspectora no es su elección.
  if (/unific|mismo usuario|igual(es|ar)|cambi/i.test(pedidoDelDueno(ctx.instruccion) ?? '')) return OPCION_UNIFICAR;
  const antes = (ctx.anterior?.contenido as { eleccion?: string } | null | undefined)?.eleccion;
  return antes === OPCION_DEJAR || antes === OPCION_UNIFICAR ? antes : null;
}

function bloqueOpciones(elegida: string | null): BloqueVista {
  return {
    tipo: 'opciones',
    pregunta: '¿Quieres el mismo usuario en todas?',
    opciones: [
      { id: OPCION_DEJAR, titulo: 'Así las dejo', descripcion: 'Tus usuarios se quedan como están.' },
      { id: OPCION_UNIFICAR, titulo: 'Quiero unificarlas', descripcion: 'Te propongo uno y reviso si parece libre.' },
    ],
    elegida,
  };
}

function camposActuales(actuales: UsuarioActual[]): BloqueVista {
  return {
    tipo: 'campos',
    titulo: 'Tus usuarios hoy',
    campos: actuales.map((u) => ({ etiqueta: nombreRed(u.red), valor: u.usuario ? `@${u.usuario}` : 'Sin usuario propio (solo número)' })),
  };
}

function redesARevisar(ctx: ContextoConstruccion, actuales: UsuarioActual[]): RedConUsuario[] {
  const mapa: Record<string, RedConUsuario> = {
    instagram: 'instagram',
    facebook: 'facebook',
    tiktok: 'tiktok',
    youtube: 'youtube',
    linkedin: 'linkedin',
    x: 'x',
    pinterest: 'pinterest',
  };
  const elegidas = redesElegidasDelNegocio(ctx)
    .map((r) => mapa[r.toLowerCase().trim()] ?? mapa[(r.toLowerCase().match(/instagram|facebook|tiktok|youtube|linkedin|pinterest/) ?? [''])[0]])
    .filter((x): x is RedConUsuario => Boolean(x));
  const base = [...actuales.map((u) => u.red), ...elegidas];
  return [...new Set(base.length > 0 ? base : (['instagram', 'facebook', 'tiktok'] as RedConUsuario[]))].slice(0, 4);
}

function construirSimulado(ctx: ContextoConstruccion, actuales: UsuarioActual[]): DatoUsuarios {
  const nombre = nombreNegocio(ctx);
  // El que ya usa en más redes (o el primero) es el mejor candidato: cambia menos cosas.
  const cuenta = new Map<string, { usuario: string; veces: number }>();
  for (const u of actuales) {
    if (!u.usuario) continue;
    const k = usuarioComparable(u.usuario);
    cuenta.set(k, { usuario: u.usuario, veces: (cuenta.get(k)?.veces ?? 0) + 1 });
  }
  const usuarioExistente = [...cuenta.values()].sort((a, b) => b.veces - a.veces || a.usuario.length - b.usuario.length)[0]?.usuario;

  const baseNombre = slugLimpio(nombre) || 'minegocio';
  const ciudadSlug = slugLimpio(ctx.negocio.ciudad ?? '').slice(0, 8);
  const giroSlug = slugLimpio((ctx.negocio.giro ?? '').split(/\s+/)[0] ?? '').slice(0, 10);

  const principal = usuarioExistente ? normalizarHandle(usuarioExistente) : baseNombre;
  const alt1 = ciudadSlug ? normalizarHandle(`${baseNombre}${ciudadSlug}`) : normalizarHandle(`${baseNombre}mx`);
  const alt2 = giroSlug && !baseNombre.includes(giroSlug) ? normalizarHandle(`${baseNombre}${giroSlug}`) : normalizarHandle(`hola${baseNombre}`);
  const alt3 = normalizarHandle(`${baseNombre}oficial`);
  const alternativas = [alt1, alt2, alt3].filter((a, i, arr) => a !== principal && arr.indexOf(a) === i).slice(0, 3);

  return {
    usuarioPrincipal: principal,
    alternativas: alternativas.length >= 2 ? alternativas : [normalizarHandle(`${principal}.mx`), normalizarHandle(`soy.${principal}`)],
    motivo: usuarioExistente
      ? `Ya usas @${principal}: dejarlo igual en las demás es lo que menos cambia.`
      : esContextoSinNombre(ctx)
        ? `@${principal} dice lo que vendes y es fácil de dictar.`
        : `@${principal} es corto, fácil de deletrear y suena igual que tu negocio.`,
  };
}

/** Revisa si parece libre, con tope de tiempo; nunca truena. */
async function consultarSeguro(ctx: ContextoConstruccion, red: RedConUsuario, usuario: string): Promise<EstadoUsuario> {
  const sinConfirmar = (): EstadoUsuario => ({
    red,
    usuario,
    estado: 'no_pude_confirmar',
    url: `https://www.google.com/search?q=${encodeURIComponent(`${red} ${usuario}`)}`,
    consultadoEn: new Date().toISOString(),
  });
  try {
    return await Promise.race<EstadoUsuario>([
      revisarUsuario(red, usuario),
      new Promise<EstadoUsuario>((resolve) => setTimeout(() => resolve(sinConfirmar()), Math.min(35_000, Math.max(2_000, ctx.quedaMs() - 10_000)))),
    ]);
  } catch {
    return sinConfirmar();
  }
}

function textoEstado(est: EstadoUsuario, yaEsSuyo: boolean): string {
  if (yaEsSuyo) return 'Ya es tuyo';
  if (est.estado === 'ocupado') return 'Lo tiene otra cuenta';
  if (est.estado === 'parece_libre') return 'Parece libre';
  return 'No pude confirmarlo';
}

const RUBRICA_PREGUNTA =
  'El dueño todavía no decide si quiere el mismo usuario en todas: la solución SOLO explica en dos líneas por qué conviene, muestra los usuarios que ya usa (leídos) y pregunta "Así las dejo" o "Quiero unificarlas". No debe proponer un usuario nuevo ni decir que está libre.';
const RUBRICA_PROPUESTA =
  'Propone un usuario parejo y limpio con 2 o 3 alternativas, revisa si parece libre en sus redes y NUNCA afirma con certeza que un usuario esté libre (dice "Parece libre" o "No pude confirmarlo"), con el aviso de que nada es seguro hasta registrarlo.';

export const construirUsuarioSugerido: Constructora = async (ctx) => {
  await ctx.avance('Viendo tus usuarios…', 0.2);

  const actuales = usuariosActuales(ctx);
  const distintos = usuariosDistintos(actuales);
  const eleccion = eleccionDe(ctx);
  const conUsuario = actuales.filter((u) => u.usuario);

  // 1) Ya usa el mismo en todas: se le dice y listo.
  if (conUsuario.length > 0 && !distintos) {
    const u = conUsuario[0].usuario as string;
    const miniatura = await crearMiniaturaMarca(ctx, 'miniatura-usuario.png', 'Tu @usuario', `@${u}`);
    await ctx.avance('Usuario revisado', 1);
    return {
      titulo: 'Tu usuario en redes',
      contenido: { modo: 'iguales', actuales, principal: normalizarHandle(u), eleccion: null },
      vista: [
        { tipo: 'aviso', tono: 'bien', texto: `Ya usas @${u} en ${conUsuario.length === 1 ? nombreRed(conUsuario[0].red) : 'todas tus redes'}: así está muy bien.` },
        camposActuales(actuales),
        { tipo: 'texto', titulo: 'Por qué importa', texto: POR_QUE },
      ],
      archivos: [],
      miniatura,
      salidas: { descargar: false, conectar: 'no' },
      inspeccion: { rubrica: 'El dueño ya usa el mismo usuario en sus redes: la solución solo se lo confirma, con sus usuarios leídos. No propone otro.' },
    };
  }

  // 2) Usa usuarios distintos y no ha decidido: primero se le pregunta (punto 16).
  if (distintos && eleccion == null) {
    const miniatura = await crearMiniaturaMarca(ctx, 'miniatura-usuario.png', 'Tu @usuario', `${conUsuario.length} usuarios`);
    await ctx.avance('Te pregunto antes de proponer', 1);
    return {
      titulo: 'El mismo usuario en todas',
      contenido: { modo: 'preguntar', actuales, eleccion: null },
      vista: [{ tipo: 'texto', titulo: 'Por qué importa', texto: POR_QUE }, camposActuales(actuales), bloqueOpciones(null)],
      archivos: [],
      miniatura,
      salidas: { descargar: false, conectar: 'no' },
      inspeccion: { rubrica: RUBRICA_PREGUNTA },
    };
  }

  // 3) Eligió dejarlas así: se respeta, sin insistir.
  if (distintos && eleccion === OPCION_DEJAR) {
    const miniatura = await crearMiniaturaMarca(ctx, 'miniatura-usuario.png', 'Tu @usuario', 'Así se quedan');
    await ctx.avance('Listo, así se quedan', 1);
    return {
      titulo: 'El mismo usuario en todas',
      contenido: { modo: 'dejar', actuales, eleccion: OPCION_DEJAR },
      vista: [
        { tipo: 'aviso', tono: 'bien', texto: 'Listo: tus usuarios se quedan como están. Si algún día quieres unificarlos, aquí mismo lo cambias.' },
        camposActuales(actuales),
        bloqueOpciones(OPCION_DEJAR),
      ],
      archivos: [],
      miniatura,
      salidas: { descargar: false, conectar: 'no' },
      inspeccion: { rubrica: 'El dueño eligió dejar sus usuarios como están: la solución lo respeta sin insistir ni proponer otro.' },
    };
  }

  // 4) Quiere unificarlas (o todavía no tiene cuentas): se propone y se revisa si parece libre.
  await ctx.avance('Eligiendo tu nombre de usuario…', 0.35);
  const redes = redesARevisar(ctx, actuales);
  const sistema = `Eres la hormiguita de Redes Sociales de DeskANT.
Tu tarea: proponer UN usuario principal y 2 a 3 alternativas limpias para que el negocio use el mismo @usuario en todas sus redes.

Reglas:
- Si el negocio ya usa un usuario claro en alguna red confirmada, propón ese mismo como principal (cambia menos cosas), salvo que el dueño pida otro.
- Solo letras minúsculas sin acentos, números o punto/guion bajo (sin @ al principio, sin espacios).
- Corto, memorable y fácil de dictar en voz alta.
- "motivo": UNA frase corta (máximo 120 caracteres) en español de México, de tú.

${REGLAS_COMUNES_F}`;
  const usados = actuales.map((u) => `${nombreRed(u.red)}: ${u.usuario ? `@${u.usuario}` : 'sin usuario propio'}`).join(' · ');
  const entrada = construirResumenDatos(ctx, `Usuarios que ya usa: ${usados || 'ninguno todavía'}.\nRedes donde se revisará: ${redes.map(nombreRed).join(', ')}.`);

  const respaldo = construirSimulado(ctx, actuales);
  const ia = await generarConRespaldo(ctx, {
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaUsuarios,
    esfuerzo: 'low',
    maxTokens: 1500,
    etiqueta: 'construir:usuario_sugerido',
    reservaMs: 45_000,
    maxMs: 40_000,
    respaldo: () => respaldo,
  });
  const dato: DatoUsuarios = {
    usuarioPrincipal: ia.dato.usuarioPrincipal || respaldo.usuarioPrincipal,
    alternativas: Array.isArray(ia.dato.alternativas) && ia.dato.alternativas.length >= 2 ? ia.dato.alternativas : respaldo.alternativas,
    motivo: limpiarTexto(ia.dato.motivo).length >= 15 ? limpiarTexto(ia.dato.motivo) : respaldo.motivo,
  };
  const principal = normalizarHandle(dato.usuarioPrincipal);
  const alternativas = dato.alternativas
    .map(normalizarHandle)
    .filter((u, i, arr) => u !== principal && arr.indexOf(u) === i)
    .slice(0, 3);

  await ctx.avance('Revisando si parece libre…', 0.6);
  const estados = await Promise.all(redes.map((red) => consultarSeguro(ctx, red, principal)));
  const filas = estados.map((est) => {
    const suyo = actuales.find((u) => u.red === est.red);
    const yaEsSuyo = Boolean(suyo?.usuario && usuarioComparable(suyo.usuario) === usuarioComparable(principal));
    return [nombreRed(est.red), `@${principal}`, textoEstado(est, yaEsSuyo)];
  });

  // Tareas (acuerdo D): cambiarlo en cada red donde hoy es distinto (máximo 3).
  const tareas: TareaNueva[] = actuales
    .filter((u) => !u.usuario || usuarioComparable(u.usuario) !== usuarioComparable(principal))
    .slice(0, 3)
    .map((u) => ({
      clave: `usuario_${u.red}`,
      titulo: `Cambia tu usuario de ${nombreRed(u.red)} a @${principal}`,
      detalle: `Hoy es ${u.usuario ? `@${u.usuario}` : 'un número'}. Se cambia en "Editar perfil"; si ya no está libre, usa @${alternativas[0] ?? `${principal}.mx`}.`,
      red: u.red,
      pide: null,
    }));

  const miniatura = await crearMiniaturaMarca(ctx, 'miniatura-usuario.png', 'Tu @usuario', `@${principal}`);
  const vista: BloqueVista[] = [];
  if (ia.fallo) vista.push({ tipo: 'aviso', tono: 'info', texto: AVISO_RESPALDO });
  vista.push(
    {
      tipo: 'campos',
      titulo: 'Tu usuario para todas',
      campos: [
        { etiqueta: 'El que te propongo', valor: `@${principal}`, copiable: true },
        ...alternativas.map((alt, i) => ({ etiqueta: `Si no está libre (${i + 1})`, valor: `@${alt}`, copiable: true })),
      ],
    },
    { tipo: 'texto', texto: dato.motivo },
    { tipo: 'tabla', titulo: `Cómo está @${principal} en tus redes`, columnas: ['Red', 'Usuario', 'Cómo está'], filas },
    { tipo: 'aviso', tono: 'info', texto: AVISO_NADA_SEGURO },
  );
  if (actuales.length > 0) vista.push(camposActuales(actuales));
  if (distintos) vista.push(bloqueOpciones(OPCION_UNIFICAR));

  await ctx.avance('Usuario sugerido listo', 1);

  const resultado: ResultadoConstruccion = {
    titulo: 'Tu usuario sugerido',
    contenido: { modo: 'propuesta', actuales, principal, alternativas, motivo: dato.motivo, estados, eleccion: distintos ? OPCION_UNIFICAR : null },
    vista,
    archivos: [],
    miniatura,
    tareas,
    salidas: { descargar: false, conectar: 'no' },
    inspeccion: { rubrica: RUBRICA_PROPUESTA },
  };
  return resultado;
};
