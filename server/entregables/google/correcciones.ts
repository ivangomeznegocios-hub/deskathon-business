/**
 * Constructora P0: `tabla_correcciones`
 * Compara los datos REALES leídos entre Google Maps, redes sociales, página web y
 * lo confirmado por el dueño (nombre, teléfono, dirección, horario, enlace).
 * Solo señala diferencias reales o huecos reales; nunca inventa un dato.
 */
import { z } from 'zod';
import type { BloqueVista } from '../../../shared/contrato';
import type { Constructora, ContextoConstruccion } from '../../tipos';
import {
  REGLAS_COMUNES_F,
  construirResumenDatos,
  esContextoSinNombre,
  formatearTelefonoMx,
  guardarArchivoTexto,
  nombreNegocio,
  nombreRed,
  perfilesLeidos,
  unirListaEs,
  urlPrincipalNegocio,
} from '../redes/comun';
import { crearMiniaturaMarca } from '../redes/imagenes';
import { datosBase } from '../redes/negocio';
import { dibujarMatrizDatos, type EstadoCelda } from './dibujos';
import { AVISO_RESPALDO, generarConRespaldo, limpiarTexto, recortarFrase } from '../redes/seguro';
import { respuestaTelefonos, type RespuestaTelefonos } from '../../hormigas/respuestas';

const EsquemaCorrecciones = z.object({
  resumen: z.string().describe('1 o 2 frases, máximo 300 caracteres.'),
  filas: z
    .array(
      z.object({
        dato: z.string().describe('Nombre, Teléfono, Dirección, Horario o Enlace.'),
        dondeEstaDistinto: z.string().describe('Qué dice cada lugar, máximo 220 caracteres.'),
        comoDebeQuedar: z.string().describe('Cómo debe quedar, sin inventar datos. Máximo 180 caracteres.'),
      }),
    )
    .describe('Solo diferencias o faltantes reales.'),
  pasos: z.array(z.object({ titulo: z.string(), detalle: z.string() })).describe('1 a 4 pasos en orden.'),
});

type DatoCorrecciones = z.infer<typeof EsquemaCorrecciones>;

interface ObservacionReal {
  dato: string;
  valores: { fuente: string; valor: string }[];
  faltantes: string[];
  distinto: boolean;
  /**
   * Solo teléfonos (punto 11 del dueño): dos números NO es un error. 'pregunta' = vi varios y no sabemos si todos son
   * suyos · 'ambos' = nos dijo que todos son suyos · 'viejo' = nos dijo que uno ya no es suyo (ese sí se corrige).
   */
  telefonos?: { estado: 'pregunta' | 'ambos' | 'viejo' | 'despues'; viejo: string | null };
}

/** Lo que contestó el dueño sobre sus teléfonos, como estado de la fila. */
function estadoTelefonos(r: RespuestaTelefonos | null): NonNullable<ObservacionReal['telefonos']> {
  if (r?.tipo === 'ambos') return { estado: 'ambos', viejo: null };
  if (r?.tipo === 'viejo') return { estado: 'viejo', viejo: r.numero };
  if (r?.tipo === 'despues') return { estado: 'despues', viejo: null };
  return { estado: 'pregunta', viejo: null };
}

/** El nombre que dio el dueño, o null si todavía no tiene (el provisional no es un dato que comparar). */
function nombreConfirmado(ctx: ContextoConstruccion): string | null {
  return esContextoSinNombre(ctx) ? null : nombreNegocio(ctx);
}

function normalizarTelefono(t: string): string {
  const d = t.replace(/\D/g, '');
  return d.length > 10 ? d.slice(-10) : d;
}

function extraerTelefonosDeTexto(texto: string | null | undefined): string[] {
  if (!texto) return [];
  const matches = texto.match(/(?:\+?52\s*)?(?:\(?\d{2,3}\)?[\s.-]?){2,3}\d{3,4}/g) ?? [];
  return matches.map((m) => m.trim()).filter((m) => m.replace(/\D/g, '').length >= 10);
}

function normalizarTextoComp(t: string): string {
  return t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function analizarFuentesReales(ctx: ContextoConstruccion): {
  hayLecturas: boolean;
  observaciones: ObservacionReal[];
  hayDiferencias: boolean;
} {
  const g = ctx.lecturas.google;
  const sitio = ctx.lecturas.sitio;
  const perfiles = perfilesLeidos(ctx);
  const hayLecturas = Boolean(g || sitio || perfiles.length > 0);

  // 1. Nombre
  const nombres: { fuente: string; valor: string }[] = [];
  const propio = nombreConfirmado(ctx);
  if (propio && ctx.negocio.nombre) nombres.push({ fuente: 'Lo que nos dijiste', valor: ctx.negocio.nombre });
  if (g?.nombre) nombres.push({ fuente: 'Google Maps', valor: g.nombre });
  for (const p of perfiles) {
    if (p.nombre) nombres.push({ fuente: nombreRed(p.red), valor: p.nombre });
  }
  const nombresNorm = new Set(nombres.map((n) => normalizarTextoComp(n.valor)));

  // 2. Teléfono / WhatsApp
  const telefonos: { fuente: string; valor: string }[] = [];
  const telFaltantes: string[] = [];
  if (ctx.negocio.whatsapp) telefonos.push({ fuente: 'WhatsApp confirmado', valor: formatearTelefonoMx(ctx.negocio.whatsapp) ?? ctx.negocio.whatsapp });
  else if (ctx.negocio.perfil.telefono) telefonos.push({ fuente: 'Teléfono confirmado', valor: formatearTelefonoMx(ctx.negocio.perfil.telefono) ?? ctx.negocio.perfil.telefono });
  if (g?.telefono) telefonos.push({ fuente: 'Google Maps', valor: formatearTelefonoMx(g.telefono) ?? g.telefono });
  else if (g) telFaltantes.push('Google Maps');

  for (const p of perfiles) {
    const extraP = p as typeof p & { telefono?: string | null; direccion?: string | null };
    if (extraP.telefono) {
      telefonos.push({ fuente: nombreRed(p.red), valor: formatearTelefonoMx(extraP.telefono) ?? extraP.telefono });
    } else {
      const enBio = extraerTelefonosDeTexto(p.descripcion);
      if (enBio.length > 0) {
        telefonos.push({ fuente: nombreRed(p.red), valor: formatearTelefonoMx(enBio[0]) ?? enBio[0] });
      }
    }
  }
  const sitioExtra = sitio as (typeof sitio & { datosNegocio?: { telefono?: string | null; direccion?: string | null; horario?: string[] | null } | null }) | undefined;
  if (sitio) {
    const telSitio = sitio.whatsapp || sitio.telefonos[0] || sitioExtra?.datosNegocio?.telefono;
    if (telSitio) telefonos.push({ fuente: 'Página web', valor: formatearTelefonoMx(telSitio) ?? telSitio });
    else telFaltantes.push('Página web');
  }
  const telsNorm = new Set(telefonos.map((t) => normalizarTelefono(t.valor)).filter(Boolean));
  const variosTelefonos = telsNorm.size > 1 ? estadoTelefonos(respuestaTelefonos(ctx.hilo, ctx.negocio.perfil)) : undefined;
  // Un número que dijo que ya no es suyo solo es algo que corregir si sigue publicado en algún lado.
  const viejoPublicado = variosTelefonos?.viejo ? telefonos.some((t) => normalizarTelefono(t.valor) === variosTelefonos.viejo && !/confirmad/i.test(t.fuente)) : false;

  // 3. Dirección
  const direcciones: { fuente: string; valor: string }[] = [];
  const dirFaltantes: string[] = [];
  if (ctx.negocio.perfil.direccion) direcciones.push({ fuente: 'Dato confirmado', valor: ctx.negocio.perfil.direccion });
  if (g?.direccion) direcciones.push({ fuente: 'Google Maps', valor: g.direccion });
  else if (g) dirFaltantes.push('Google Maps');
  for (const p of perfiles) {
    const extraP = p as typeof p & { direccion?: string | null };
    if (extraP.direccion) direcciones.push({ fuente: nombreRed(p.red), valor: extraP.direccion });
  }
  if (sitioExtra?.datosNegocio?.direccion) {
    direcciones.push({ fuente: 'Página web', valor: sitioExtra.datosNegocio.direccion });
  }
  const dirsNorm = new Set(direcciones.map((d) => normalizarTextoComp(d.valor)));

  // 4. Horario
  const horarios: { fuente: string; valor: string }[] = [];
  const horFaltantes: string[] = [];
  if (ctx.negocio.perfil.horario) horarios.push({ fuente: 'Dato confirmado', valor: ctx.negocio.perfil.horario });
  if (g?.horario && g.horario.length > 0) horarios.push({ fuente: 'Google Maps', valor: g.horario.join(', ') });
  else if (g) horFaltantes.push('Google Maps');
  if (sitioExtra?.datosNegocio?.horario && sitioExtra.datosNegocio.horario.length > 0) {
    horarios.push({ fuente: 'Página web', valor: sitioExtra.datosNegocio.horario.join(', ') });
  }

  // 5. Enlace en perfiles / sitio
  const enlaces: { fuente: string; valor: string }[] = [];
  const enlFaltantes: string[] = [];
  if (g?.sitioWeb) enlaces.push({ fuente: 'Google Maps', valor: g.sitioWeb });
  else if (g) enlFaltantes.push('Google Maps');
  for (const p of perfiles) {
    if (p.enlace) enlaces.push({ fuente: nombreRed(p.red), valor: p.enlace });
    else enlFaltantes.push(nombreRed(p.red));
  }

  const observaciones: ObservacionReal[] = [
    { dato: 'Nombre', valores: nombres, faltantes: [], distinto: nombresNorm.size > 1 },
    { dato: 'Teléfono / WhatsApp', valores: telefonos, faltantes: telFaltantes, distinto: viejoPublicado, telefonos: variosTelefonos },
    { dato: 'Dirección', valores: direcciones, faltantes: dirFaltantes, distinto: dirsNorm.size > 1 },
    { dato: 'Horario', valores: horarios, faltantes: horFaltantes, distinto: false },
    { dato: 'Enlace / sitio web', valores: enlaces, faltantes: enlFaltantes, distinto: false },
  ];

  const hayDiferencias = observaciones.some((o) => o.distinto || o.faltantes.length > 0);
  return { hayLecturas, observaciones, hayDiferencias };
}

const COLUMNA: Record<string, string> = { Nombre: 'Nombre', 'Teléfono / WhatsApp': 'Teléfono', Dirección: 'Dirección', Horario: 'Horario', 'Enlace / sitio web': 'Enlace' };
const ES_DEL_DUENO = /confirmad|nos dijiste/i;
const ORDEN_LUGAR = ['Google Maps', 'Página web', 'Instagram', 'Facebook', 'TikTok'];

/**
 * La matriz "Tus datos en cada lugar" (lo visual primero): por lugar leído y por dato, "Bien", "Falta" o "Distinto".
 * Distinto = el nombre o la dirección no coinciden con la de referencia (la que dio el dueño o, si no, la de Google
 * Maps); un teléfono solo es "Distinto" si nos dijo que ya no es suyo (dos números no es un error, punto 11).
 */
function matrizDatos(observaciones: ObservacionReal[]): { columnas: string[]; filas: { lugar: string; celdas: EstadoCelda[] }[] } {
  const lugares = new Set<string>();
  for (const o of observaciones) {
    for (const v of o.valores) if (!ES_DEL_DUENO.test(v.fuente)) lugares.add(v.fuente);
    for (const f of o.faltantes) lugares.add(f);
  }
  const orden = [...lugares].sort((a, b) => (ORDEN_LUGAR.indexOf(a) + 1 || 99) - (ORDEN_LUGAR.indexOf(b) + 1 || 99));
  const columnas = observaciones.map((o) => COLUMNA[o.dato] ?? o.dato);
  const filas = orden.map((lugar) => ({
    lugar,
    celdas: observaciones.map((o): EstadoCelda => {
      if (o.faltantes.includes(lugar)) return 'falta';
      const v = o.valores.find((x) => x.fuente === lugar);
      if (!v) return null;
      if (o.dato === 'Teléfono / WhatsApp') return o.telefonos?.viejo && normalizarTelefono(v.valor) === o.telefonos.viejo ? 'distinto' : 'bien';
      if (o.dato === 'Nombre' || o.dato === 'Dirección') {
        const ref = o.valores.find((x) => ES_DEL_DUENO.test(x.fuente)) ?? o.valores.find((x) => x.fuente === 'Google Maps') ?? o.valores[0];
        const a = normalizarTextoComp(v.valor);
        const b = normalizarTextoComp(ref.valor);
        return a === b || (o.dato === 'Nombre' && (a.includes(b) || b.includes(a))) ? 'bien' : 'distinto';
      }
      return 'bien';
    }),
  }));
  return { columnas, filas };
}

/**
 * La fila de teléfonos, siempre armada con código (punto 11 del dueño): varios números no es un error. Si nos dijo que
 * uno ya no es suyo, esa sí es una corrección ("Quítalo de…"); si no, solo se le pregunta. Nunca "unifícalos".
 * `correccion: false` = fila informativa (no cuenta como algo que corregir).
 */
function filaTelefonos(o: ObservacionReal): { fila: DatoCorrecciones['filas'][number]; correccion: boolean } | null {
  const t = o.telefonos;
  if (!t) return null;
  const porNumero = new Map<string, { valor: string; fuentes: string[] }>();
  for (const v of o.valores) {
    const k = normalizarTelefono(v.valor);
    const x = porNumero.get(k) ?? { valor: v.valor, fuentes: [] };
    if (!x.fuentes.includes(v.fuente)) x.fuentes.push(v.fuente);
    porNumero.set(k, x);
  }
  const todos = porNumero.size === 2 ? 'los dos' : 'todos';
  const vistos = [...porNumero.values()].map((x) => `${x.valor} (${unirListaEs(x.fuentes)})`).join(' · ');
  if (t.estado === 'viejo' && t.viejo && o.distinto) {
    const viejo = porNumero.get(t.viejo);
    const donde = (viejo?.fuentes ?? []).filter((f) => !/confirmad/i.test(f));
    const quedan = [...porNumero.entries()].filter(([k]) => k !== t.viejo).map(([, x]) => x.valor);
    return {
      fila: { dato: 'Teléfono', dondeEstaDistinto: `El ${viejo?.valor ?? t.viejo} ya no es tuyo y sigue en ${unirListaEs(donde)}`, comoDebeQuedar: `Quítalo de ${unirListaEs(donde)}${quedan.length ? `; deja ${unirListaEs(quedan)}` : ''}` },
      correccion: true,
    };
  }
  if (t.estado === 'ambos' || t.estado === 'viejo') return { fila: { dato: 'Teléfonos', dondeEstaDistinto: vistos, comoDebeQuedar: `Así está bien: nos confirmaste que ${todos} son tuyos` }, correccion: false };
  return {
    fila: { dato: 'Teléfonos', dondeEstaDistinto: `Vi ${porNumero.size}: ${vistos}`, comoDebeQuedar: `Si ${todos} son tuyos (WhatsApp y llamadas, o sucursales), así está bien. Si uno ya no lo usas, dime cuál y te digo dónde quitarlo.` },
    correccion: false,
  };
}

function construirSimulado(ctx: ContextoConstruccion, obs: ObservacionReal[]): DatoCorrecciones {
  const propio = nombreConfirmado(ctx);
  const nombre = propio ?? 'el nombre que elijas';
  const deNombre = propio ? `de ${propio}` : 'de tu negocio';
  const destino = urlPrincipalNegocio(ctx);
  const filas: DatoCorrecciones['filas'] = [];
  const informativas: DatoCorrecciones['filas'] = [];

  for (const o of obs) {
    const tel = filaTelefonos(o);
    if (tel) {
      (tel.correccion ? filas : informativas).push(tel.fila);
      continue;
    }
    if (o.distinto) {
      const detalle = o.valores.map((v) => `${v.fuente}: ${v.valor}`).join(' · ');
      const delDueno = o.valores.find((v) => /confirmad|nos dijiste|tú/i.test(v.fuente));
      const distintos = delDueno ? o.valores.filter((v) => v.valor.replace(/\D/g, '') !== delDueno.valor.replace(/\D/g, '')).map((v) => v.fuente) : [];
      const sugerido =
        o.dato === 'Nombre'
          ? nombre
          : o.dato === 'Teléfono / WhatsApp'
            ? delDueno
              ? `${delDueno.valor} (el que nos confirmaste)${distintos.length > 0 ? `: cámbialo en ${distintos.join(' y ')}` : ''}`
              : 'Pendiente: dime cuál es el bueno y lo pones igual en todos lados'
            : o.valores[0]?.valor ?? 'El dato oficial que nos confirmes';
      filas.push({ dato: o.dato, dondeEstaDistinto: detalle, comoDebeQuedar: sugerido });
    } else if (o.faltantes.length > 0) {
      const donde = `Falta en: ${o.faltantes.join(', ')}`;
      let como = 'Confírmalo y agrégalo igual en todos tus perfiles';
      if (o.dato === 'Enlace / sitio web') {
        como = destino ? destino.url : 'Agrega el enlace de tu página o tu WhatsApp directo';
      } else if (o.valores[0]) {
        como = o.valores[0].valor;
      }
      filas.push({ dato: o.dato, dondeEstaDistinto: donde, comoDebeQuedar: como });
    }
  }

  // También incorporar hallazgos explícitos de la revisión si mencionan discrepancias no cubiertas (nunca los teléfonos:
  // varios números no es un error).
  for (const h of ctx.hallazgos) {
    if (/distint|coincid|diferent/i.test(h.resumen) && !/tel[eé]fono/i.test(h.resumen) && filas.length === 0) {
      filas.push({
        dato: 'Datos de contacto',
        dondeEstaDistinto: h.resumen,
        comoDebeQuedar: 'Revísalo y déjalo como tú decidas en cada lugar',
      });
    }
  }

  if (filas.length === 0) {
    return {
      resumen: informativas.length
        ? `Tus datos ${deNombre} coinciden en lo que pudimos leer. Solo vi más de un teléfono: si todos son tuyos, así está bien.`
        : `Los datos públicos que pudimos leer ${deNombre} coinciden bien entre sí. Mantén siempre los mismos datos cada vez que cambies de horario o teléfono.`,
      filas: [
        ...informativas,
        {
          dato: 'Nombre y contacto',
          dondeEstaDistinto: 'Sin diferencias encontradas en lo leído',
          comoDebeQuedar: propio
            ? `Conserva siempre "${propio}" en Google, redes y página`
            : 'Cuando elijas tu nombre, escríbelo igual en Google, redes y página',
        },
      ],
      pasos: [
        {
          titulo: 'Revisa cada cambio de horario o número',
          detalle: 'Cuando cambies un dato, actualízalo el mismo día en Google Maps, redes y tu página.',
        },
      ],
    };
  }

  return {
    resumen: `Encontré ${filas.length === 1 ? 'un dato' : `${filas.length} datos`} ${deNombre} que ${filas.length === 1 ? 'está distinto o incompleto' : 'están distintos o incompletos'} entre tus canales. Corregirlos evita que un cliente llegue a otro lugar o piense que estás cerrado.`,
    filas: [...filas, ...informativas],
    pasos: [
      {
        titulo: 'Escribe tu nombre igual en todos lados',
        detalle: 'Usa el mismo nombre en Google, redes y página. Si usas más de un teléfono, di para qué es cada uno (WhatsApp o llamadas).',
      },
      {
        titulo: 'Corrige primero Google Maps y luego tus redes',
        detalle: 'Google cruza los datos de tu ficha con Facebook, Instagram y tu página; cuando coinciden, te muestra más.',
      },
    ],
  };
}

export const construirTablaCorrecciones: Constructora = async (ctx) => {
  await ctx.avance('Comparando tus datos en internet…', 0.25);

  const propio = nombreConfirmado(ctx);
  const nombre = propio ?? 'tu negocio';
  const analisis = analizarFuentesReales(ctx);

  // Caso sin lecturas públicas ni hallazgos de discrepancia
  if (!analisis.hayLecturas && ctx.hallazgos.length === 0) {
    const base = datosBase(ctx);
    const tel = formatearTelefonoMx(ctx.negocio.perfil.telefono || ctx.negocio.whatsapp || null);
    const enlace = urlPrincipalNegocio(ctx);
    const filasBase: [string, string, string][] = [
      propio
        ? ['Nombre del negocio', 'Todavía no hay perfiles que comparar', propio]
        : ['Nombre del negocio', 'Falta', 'Pendiente: cuando elijas el nombre, escríbelo igual en todos lados'],
      ['Teléfono / WhatsApp', tel ? 'Confirmado por ti' : 'Falta', tel || 'Pendiente: el número que quieras que vea la gente'],
      [
        'Dirección / zona',
        base.direccion ? 'Confirmada por ti' : 'Falta',
        base.direccion || (base.ciudad ? `${base.ciudad} (falta la dirección exacta o tu zona de servicio)` : 'Pendiente: tu dirección o la zona donde atiendes'),
      ],
      ['Horario', base.horario ? 'Confirmado por ti' : 'Falta', base.horario || 'Pendiente: tus días y horas de atención'],
      ['Enlace principal', enlace ? 'Listo' : 'Falta', enlace?.url || 'Cuando tengas tu página, ese enlace va en todas tus biografías'],
    ];

    const txt = [
      `DATOS IGUALES EN TODOS LADOS${propio ? ` — ${propio.toUpperCase()}` : ''}`,
      '='.repeat(54),
      '',
      'Todavía no pudimos leer perfiles públicos o ficha de Google para comparar.',
      'Usa esta tabla como tu hoja oficial para escribir exactamente lo mismo en cada lugar que abras:',
      '',
      ...filasBase.map(([d, _, c]) => `- ${d}: ${c}`),
      '',
    ].join('\n');

    const [archivo, miniatura] = await Promise.all([
      guardarArchivoTexto(ctx, 'correcciones-datos.txt', txt),
      crearMiniaturaMarca(ctx, 'miniatura-correcciones.png', 'Tus datos', 'Guía oficial'),
    ]);

    await ctx.avance('Guía de datos lista', 1);

    return {
      titulo: 'Qué corregir y dónde',
      contenido: { hayLecturas: false, filas: filasBase },
      vista: [
        {
          tipo: 'aviso',
          tono: 'info',
          texto:
            'No encontré perfiles ni ficha de Google para comparar tus datos. Te dejo tu hoja de datos oficiales: cuando abras tus perfiles, copia exactamente lo mismo en cada uno.',
        },
        {
          tipo: 'tabla',
          titulo: 'Tu hoja de datos oficiales',
          columnas: ['Dato', 'Estado actual', 'Cómo debe quedar'],
          filas: filasBase,
        },
      ],
      archivos: [archivo],
      miniatura,
      salidas: { descargar: true, conectar: 'no' },
      // H-46: sin pregunta propia; la revisión ya le pide sus perfiles y su ficha si hacen falta.
      inspeccion: {
        rubrica:
          'Sin lecturas públicas, no debe inventar errores ni teléfonos. Debe presentar una tabla limpia con los datos confirmados.',
      },
    };
  }

  const resumenComparacion = analisis.observaciones
    .map((o) => {
      const vals = o.valores.map((v) => `${v.fuente}="${v.valor}"`).join(' | ') || 'ninguno leído';
      const falt = o.faltantes.length > 0 ? ` | Falta en: ${o.faltantes.join(', ')}` : '';
      if (o.telefonos) return `- ${o.dato} (VARIOS NÚMEROS: no es error; esa fila la armamos nosotros): ${vals}`;
      return `- ${o.dato} (${o.distinto ? 'DISTINTO' : 'revisar faltantes'}): ${vals}${falt}`;
    })
    .join('\n');

  const sistema = `Eres la hormiguita de Visibilidad de DeskANT.
Tu tarea: armar una tabla clara de "Qué corregir y dónde" usando ÚNICAMENTE los datos reales comparados abajo y los hallazgos de la revisión.

Reglas estrictas:
- NUNCA inventes un teléfono, dirección ni horario.
- TELÉFONOS: no escribas filas de teléfono (esa fila la armamos nosotros). Dos números distintos NO son un error: muchos negocios tienen uno para WhatsApp y otro para llamadas, o uno por sucursal. Nunca digas que los unifique, que deje uno solo ni "el mismo teléfono en todos lados".
- Incluye solo diferencias reales o campos clave que realmente faltan (ej. falta horario en Google Maps, falta enlace en Instagram).
- Español de México, de tú, claro y sin tecnicismos (NO digas "NAP", "citaciones", "SEO local").

${REGLAS_COMUNES_F}`;

  const entrada = construirResumenDatos(
    ctx,
    `COMPARACIÓN REAL DETECTADA ENTRE TUS CANALES:\n${resumenComparacion}`,
  );

  const respaldo = construirSimulado(ctx, analisis.observaciones);
  const ia = await generarConRespaldo(ctx, {
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaCorrecciones,
    esfuerzo: 'low',
    maxTokens: 4000,
    etiqueta: 'construir:tabla_correcciones',
    reservaMs: 20_000,
    maxMs: 80_000,
    respaldo: () => respaldo,
  });
  // Nada de "unifica", "un solo número" ni "el mismo teléfono en todos lados" (punto 11 del dueño).
  const UNIFICA = /unific|un solo (n[uú]mero|tel[eé]fono)|el mismo (n[uú]mero|tel[eé]fono)|mismo tel[eé]fono|deja(r)? (solo )?uno/i;
  const filaTel = analisis.observaciones.map(filaTelefonos).find((x) => x) ?? null;
  const filasIA = (Array.isArray(ia.dato.filas) ? ia.dato.filas : [])
    .map((f) => ({ dato: limpiarTexto(f.dato), dondeEstaDistinto: recortarFrase(limpiarTexto(f.dondeEstaDistinto), 260), comoDebeQuedar: recortarFrase(limpiarTexto(f.comoDebeQuedar), 220) }))
    .filter((f) => f.dato.length >= 2 && f.dato.length <= 40 && f.dondeEstaDistinto.length >= 4 && f.comoDebeQuedar.length >= 4)
    // La fila de teléfonos siempre es la nuestra.
    .filter((f) => !/tel[eé]fono|whats|celular|n[uú]mero/i.test(f.dato) && !UNIFICA.test(`${f.dondeEstaDistinto} ${f.comoDebeQuedar}`));
  if (filaTel && filasIA.length > 0) filasIA.push(filaTel.fila);
  const pasosIA = (Array.isArray(ia.dato.pasos) ? ia.dato.pasos : [])
    .map((p) => ({ titulo: recortarFrase(limpiarTexto(p.titulo), 100), detalle: recortarFrase(limpiarTexto(p.detalle), 240) }))
    .filter((p) => p.titulo.length >= 4 && p.detalle.length >= 6 && !UNIFICA.test(`${p.titulo} ${p.detalle}`))
    .slice(0, 5);
  const resumenIA = limpiarTexto(ia.dato.resumen);
  const dato: DatoCorrecciones = {
    resumen: resumenIA.length >= 15 && !UNIFICA.test(resumenIA) ? recortarFrase(resumenIA, 380) : respaldo.resumen,
    filas: filasIA.length > 0 ? filasIA : respaldo.filas,
    pasos: pasosIA.length > 0 ? pasosIA : respaldo.pasos,
  };

  await ctx.avance('Armando tu tabla de correcciones…', 0.8);

  const txt = [
    `QUÉ CORREGIR Y DÓNDE${propio ? ` — ${nombre.toUpperCase()}` : ''}`,
    '='.repeat(54),
    '',
    dato.resumen,
    '',
    ...dato.filas.map(
      (f, i) => `${i + 1}. ${f.dato}\n   Hoy: ${f.dondeEstaDistinto}\n   Cómo debe quedar: ${f.comoDebeQuedar}`,
    ),
    '',
    'PASOS RECOMENDADOS:',
    ...dato.pasos.map((p, i) => `${i + 1}. ${p.titulo} — ${p.detalle}`),
    '',
  ].join('\n');

  const matriz = matrizDatos(analisis.observaciones);
  const [archivo, miniatura, imagen] = await Promise.all([
    guardarArchivoTexto(ctx, 'correcciones-datos.txt', txt),
    crearMiniaturaMarca(
      ctx,
      'miniatura-correcciones.png',
      'Datos iguales',
      analisis.hayDiferencias ? `${dato.filas.length} por alinear` : 'Todo parejo',
    ),
    analisis.hayLecturas ? dibujarMatrizDatos(ctx, matriz.columnas, matriz.filas) : Promise.resolve(null),
  ]);

  const vista: BloqueVista[] = [];
  if (ia.fallo) vista.push({ tipo: 'aviso', tono: 'info', texto: AVISO_RESPALDO });
  // Lo visual primero: cada lugar y cada dato de un vistazo (solo lo leído).
  if (imagen) {
    vista.push({
      tipo: 'imagen',
      titulo: 'Tus datos en cada lugar',
      url: imagen.url,
      alt: matriz.filas.map((f) => `${f.lugar}: ${matriz.columnas.map((c, i) => `${c} ${f.celdas[i] ?? 'sin dato'}`).join(', ')}`).join('. '),
      fondo: 'claro',
    });
  }
  vista.push(
    {
      tipo: 'aviso',
      tono: analisis.hayDiferencias ? 'riesgo' : 'bien',
      texto: dato.resumen,
    },
    {
      tipo: 'tabla',
      titulo: 'Qué corregir y dónde',
      columnas: ['Dato', 'Qué vi', 'Qué hacer'],
      filas: dato.filas.map((f) => [f.dato, f.dondeEstaDistinto, f.comoDebeQuedar]),
    },
    {
      tipo: 'pasos',
      titulo: 'En qué orden corregirlo',
      pasos: dato.pasos,
    },
  );

  await ctx.avance('Tabla de correcciones lista', 1);

  return {
    titulo: 'Qué corregir y dónde',
    contenido: { ...dato, hayDiferencias: analisis.hayDiferencias, deIA: ia.deIA },
    vista,
    archivos: [archivo],
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    inspeccion: {
      rubrica:
        'Solo debe reportar diferencias y faltantes realmente presentes en las lecturas o hallazgos. Cero teléfonos, direcciones u horarios inventados. Tabla clara en español de México sin tecnicismos.',
    },
  };
};
