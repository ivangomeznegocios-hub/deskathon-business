/**
 * Constructora P1: `texto_asistentes`
 * Texto descriptivo claro y 5–6 preguntas frecuentes reales para pegar en la página
 * y perfiles, de modo que asistentes de IA entiendan bien qué hace el negocio.
 * Solo usa datos confirmados o públicos; nunca inventa precios, horarios, teléfonos,
 * años de experiencia ni garantías. Lo que falta queda como pendiente claro.
 * Punto 21 de la vuelta del dueño: abre con por qué importa (una línea), enseña la prueba real del día (qué le
 * preguntamos a un asistente y qué contestó, con fecha y fuente) y deja 3 acciones con el texto listo para pegar:
 * preguntas frecuentes para su página, descripción para sus perfiles y texto para su ficha de Google.
 */
import { z } from 'zod';
import type { ArchivoRef, BloqueVista } from '../../../shared/contrato';
import { FUENTE_PRUEBA_ASISTENTE, leerPruebaAsistente, type PruebaAsistenteLeida } from '../../hormigas/respuestas';
import type { Constructora, ContextoConstruccion, TareaNueva } from '../../tipos';
import { REGLAS_COMUNES_F, construirResumenDatos, enlaceWhatsapp, paletaSegura, unirListaEs, urlPrincipalNegocio } from '../redes/comun';
import { crearMiniaturaMarca, dibujarPng, nodo } from '../redes/imagenes';
import { type DatosBase, datosBase, telefonoDelDueno, telefonosLeidos, yaDiceConQuien } from '../redes/negocio';
import { AVISO_RESPALDO, generarConRespaldo, limpiarTexto, recortarFrase } from '../redes/seguro';

const EsquemaAsistentes = z.object({
  resumenNegocio: z.string().describe('Un párrafo de 2 a 5 frases, en tercera persona, máximo 700 caracteres.'),
  descripcionCorta: z.string().describe('Descripción para sus perfiles de redes: una o dos frases, máximo 150 caracteres, qué vende y dónde.'),
  preguntasFrecuentes: z
    .array(
      z.object({
        pregunta: z.string().describe('Como la haría un cliente, máximo 120 caracteres.'),
        respuesta: z.string().describe('En primera persona del plural ("hacemos", "escríbenos"), máximo 380 caracteres.'),
      }),
    )
    .describe('5 o 6 preguntas.'),
});

type DatoAsistentes = z.infer<typeof EsquemaAsistentes>;

interface DatosContacto {
  base: DatosBase;
  telefono: string | null;
  telefonosEnConflicto: boolean;
  whatsapp: boolean;
  pagina: string | null;
  direccion: string | null;
  horario: string | null;
}

function datosContacto(ctx: ContextoConstruccion): DatosContacto {
  const base = datosBase(ctx);
  const dueno = telefonoDelDueno(ctx);
  const leidos = telefonosLeidos(ctx);
  const distintos = [...new Map(leidos.map((t) => [t.diez, t])).values()];
  const telefono = dueno?.mostrar ?? (distintos.length === 1 ? distintos[0].mostrar : null);
  const destino = urlPrincipalNegocio(ctx);
  const google = ctx.lecturas.google;
  const direccion = (ctx.negocio.perfil.direccion?.trim() || google?.direccion?.trim() || '').replace(/\.+$/, '') || null;
  const horario = ctx.negocio.perfil.horario?.trim() || (google?.horario?.length ? google.horario.join(', ') : '') || null;
  return {
    base,
    telefono,
    telefonosEnConflicto: !dueno && distintos.length > 1,
    whatsapp: Boolean(enlaceWhatsapp(ctx)),
    pagina: destino && destino.origen !== 'whatsapp' ? destino.url : null,
    direccion,
    horario,
  };
}

function preguntaComoPedir(base: DatosBase): string {
  switch (base.arquetipo) {
    case 'comida':
    case 'a_pedido':
      return '¿Cómo hago un pedido?';
    case 'servicio':
      return '¿Cómo agendo un servicio?';
    case 'belleza':
    case 'salud':
      return '¿Cómo hago una cita?';
    case 'educacion':
      return '¿Cómo me inscribo?';
    case 'tienda':
      return '¿Cómo compro?';
    case 'empresas':
      return '¿Cómo pido una cotización?';
    default:
      return '¿Cómo los contacto?';
  }
}

function queContarnos(base: DatosBase): string {
  switch (base.arquetipo) {
    case 'comida':
      return 'Qué se te antoja, para cuántas personas y para qué fecha lo necesitas.';
    case 'a_pedido':
      return 'Tu idea, para cuándo la necesitas y, si tienes, una foto de referencia.';
    case 'servicio':
      return 'Qué está fallando y desde cuándo. Si puedes, mándanos una foto: nos ayuda a darte una idea más clara.';
    case 'belleza':
      return 'Qué servicio te interesa y qué día te acomoda.';
    case 'salud':
      return 'Qué te gustaría atender y qué día te acomoda.';
    case 'educacion':
      return 'Qué te gustaría aprender y en qué horario puedes.';
    case 'tienda':
      return 'Qué estás buscando y, si tienes, una foto de referencia.';
    case 'empresas':
      return /pedido/.test(base.vocab.unidad)
        ? 'La cantidad aproximada, para qué fecha lo necesitas y tu diseño o una referencia de lo que buscas.'
        : 'Qué necesita tu empresa y para cuándo.';
    default:
      return 'Qué necesitas y para cuándo.';
  }
}

function frasesContacto(d: DatosContacto): { tercera: string; primera: string } {
  // Dicho de él, no a él: "Para hacer un pedido o pedir informes" (no "Para pedir o pedir…"), "Para inscribirse" (no "inscribirte").
  const verbo = ({ pedir: 'hacer un pedido', inscribirte: 'inscribirse' } as Record<string, string>)[d.base.vocab.verbo] ?? d.base.vocab.verbo;
  if (d.telefono) {
    return {
      tercera: `Para ${verbo} o pedir informes, se le puede escribir${d.whatsapp ? ' por WhatsApp' : ''} o llamar al ${d.telefono}.`,
      primera: `Escríbenos${d.whatsapp ? ' por WhatsApp' : ''} o llámanos al ${d.telefono}.`,
    };
  }
  if (d.whatsapp) return { tercera: `Para ${verbo} o pedir informes, se le puede escribir por WhatsApp.`, primera: 'Escríbenos por WhatsApp.' };
  if (d.pagina) return { tercera: `Para ${verbo} o pedir informes, se le puede escribir desde su página: ${d.pagina}.`, primera: `Escríbenos desde nuestra página: ${d.pagina}.` };
  return { tercera: `Para ${verbo} o pedir informes, se le puede mandar mensaje directo por sus redes.`, primera: 'Mándanos mensaje directo por nuestras redes.' };
}

const minus = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

function construirSimulado(ctx: ContextoConstruccion, d: DatosContacto): DatoAsistentes {
  const { base } = d;
  const v = base.vocab;
  const productos = base.productos.filter((p) => p.toLowerCase() !== base.oferta.toLowerCase());
  const publico = ctx.negocio.perfil.publico?.trim();
  const contacto = frasesContacto(d);
  const precios = (ctx.negocio.perfil.productos ?? []).filter((p) => p.precio?.trim());
  const incluyeCiudad = Boolean(d.direccion && base.ciudad && d.direccion.toLowerCase().includes(base.ciudad.toLowerCase()));

  const resumen = [
    base.tieneNombre ? `${base.nombre} ofrece ${base.oferta}${base.enCiudad}.` : `Es un negocio de ${base.oferta}${base.enCiudad}.`,
    productos.length > 0 ? `Entre lo que ofrece están ${unirListaEs(productos.map((p) => p.toLowerCase()))}.` : '',
    publico ? `Atiende principalmente a ${minus(publico).replace(/\.+$/, '')}.` : base.esEmpresas && !yaDiceConQuien(base.oferta, v.publico) ? `Trabaja con ${v.publico}.` : '',
    d.direccion ? `Está en ${d.direccion}${base.ciudad && !incluyeCiudad ? `, ${base.ciudad}` : ''}.` : '',
    d.horario ? `Su horario es: ${d.horario}.` : '',
    contacto.tercera,
  ]
    .filter(Boolean)
    .join(' ');

  const preguntas: DatoAsistentes['preguntasFrecuentes'] = [
    {
      pregunta: base.tieneNombre ? `¿Qué hace ${base.nombre}?` : '¿Qué hacen?',
      respuesta: `${base.ofertaTitulo}${base.enCiudad}.${productos.length > 0 ? ` Entre lo que hacemos: ${unirListaEs(productos.map((p) => p.toLowerCase()))}.` : ''}${base.esEmpresas && !yaDiceConQuien(base.ofertaTitulo, v.publico) ? ` Trabajamos con ${v.publico}.` : ''}`,
    },
    {
      pregunta: base.tieneNombre ? `¿Dónde está ${base.nombre}?` : '¿Dónde están?',
      respuesta: d.direccion
        ? `Estamos en ${d.direccion}${base.ciudad && !incluyeCiudad ? `, ${base.ciudad}` : ''}.`
        : base.ciudad
          ? `Estamos en ${base.ciudad}. ${contacto.primera.replace(/\.$/, '')} y te decimos cómo te atendemos.`
          : `${contacto.primera.replace(/\.$/, '')} y te decimos cómo te atendemos.`,
    },
    {
      pregunta: preguntaComoPedir(base),
      respuesta: `${contacto.primera} ${v.pasos[1]}. Después, ${minus(v.pasos[2])}.`,
    },
    {
      pregunta: '¿Qué les cuento cuando les escriba?',
      respuesta: queContarnos(base),
    },
    {
      pregunta: '¿Cuánto cuesta?',
      respuesta:
        precios.length > 0
          ? `Algunos precios de referencia: ${precios.map((p) => `${p.nombre} (${p.precio!.trim()})`).join(', ')}. Para algo distinto, escríbenos y te pasamos el precio.`
          : base.esEmpresas
            ? 'Depende de la cantidad, el diseño y la fecha de entrega. Mándanos esos datos y te enviamos tu cotización.'
            : 'Depende de lo que necesites. Escríbenos con los detalles y te pasamos el precio antes de empezar.',
    },
  ];
  if (d.horario) preguntas.push({ pregunta: '¿Qué horario tienen?', respuesta: `Nuestro horario es: ${d.horario}.` });

  const corta = `${base.ofertaTitulo}${base.enCiudad}.`;
  const conContacto = `${corta} ${contacto.primera}`;
  return { resumenNegocio: resumen, descripcionCorta: conContacto.length <= 150 ? conContacto : corta, preguntasFrecuentes: preguntas };
}

/**
 * Las preguntas frecuentes de este negocio para su página (visibilidad.seo las reusa): las que ya dejó "Apareces en
 * asistentes de IA" si existen (así el dueño las pega una sola vez), si no, las de respaldo, hechas solo con datos
 * confirmados.
 */
export function preguntasFrecuentesDe(ctx: ContextoConstruccion): { pregunta: string; respuesta: string }[] {
  const hecho = ctx.otros.find((o) => o.tipo === 'texto_asistentes')?.contenido as { preguntasFrecuentes?: { pregunta?: unknown; respuesta?: unknown }[] } | undefined;
  const ya = (hecho?.preguntasFrecuentes ?? [])
    .filter((p): p is { pregunta: string; respuesta: string } => typeof p.pregunta === 'string' && typeof p.respuesta === 'string' && p.pregunta.length > 5 && p.respuesta.length > 10);
  if (ya.length >= 3) return ya.slice(0, 6);
  return construirSimulado(ctx, datosContacto(ctx)).preguntasFrecuentes;
}

/** Cómo pedirle, en una frase de "nosotros" ("Escríbenos por WhatsApp o llámanos al …"). */
export function contactoEnUnaFrase(ctx: ContextoConstruccion): string {
  return frasesContacto(datosContacto(ctx)).primera;
}

/** El texto de la ficha de Google no lleva teléfonos ni enlaces (Google no los acepta en la descripción). */
export function textoParaFicha(resumen: string): string {
  return resumen
    .split(/(?<=[.!?])\s+/)
    .filter((f) => !/(?:\d[\s-]?){8,}|https?:\/\/|www\.|whats ?app|escribir|llamar/i.test(f))
    .join(' ')
    .trim();
}

/** La prueba del día con un asistente, tal como la dejó la revisión (null si hoy no se hizo). */
export function pruebaDelDia(ctx: ContextoConstruccion): PruebaAsistenteLeida | null {
  for (const h of ctx.hallazgos) {
    for (const e of h.evidencias) {
      if (e.fuente !== FUENTE_PRUEBA_ASISTENTE) continue;
      const p = leerPruebaAsistente(e.cita);
      if (p) return { ...p, pregunta: p.pregunta.replace(/\s*Dame \d.*$/i, '').trim() };
    }
  }
  return null;
}

/** Para dibujar: sin formato de texto del asistente y cortado en palabra con "…" (es una cita, se nota que sigue). */
function citaParaDibujo(t: string, max: number): string {
  const s = t.replace(/\*\*|__|#+\s|`/g, '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const corte = s.slice(0, max);
  const espacio = corte.lastIndexOf(' ');
  return `${(espacio > max * 0.6 ? corte.slice(0, espacio) : corte).replace(/[\s,;:.\-–—]+$/, '')}…`;
}

/**
 * La prueba del día como conversación (punto 21: "que se note"): lo que le preguntamos, lo que contestó, si te mencionó
 * y los 3 textos que lo cambian. Solo con lo que de verdad contestó. null si no se pudo dibujar.
 */
async function dibujarPrueba(ctx: ContextoConstruccion, p: PruebaAsistenteLeida): Promise<ArchivoRef | null> {
  try {
    const col = paletaSegura(ctx.kit);
    // Letra grande y pocas palabras: en el celular la imagen se ve a un tercio de su tamaño (A4, 02:16).
    const ancho = 1080;
    const pregunta = citaParaDibujo(p.pregunta, 100);
    const respuesta = citaParaDibujo(p.respuesta, 190);
    const renglonesP = Math.ceil(pregunta.length / 34);
    const renglonesR = Math.ceil(respuesta.length / 48);
    const alto = 250 + (renglonesP * 54 + 64 + 28) + (renglonesR * 44 + 64 + 28) + 100 + 300;
    const burbuja = (texto: string, deNosotros: boolean) =>
      nodo(
        'div',
        { display: 'flex', justifyContent: deNosotros ? 'flex-end' : 'flex-start', marginBottom: '28px' },
        nodo(
          'div',
          {
            display: 'flex',
            maxWidth: deNosotros ? '860px' : '968px',
            padding: '30px 34px',
            borderRadius: deNosotros ? '36px 36px 10px 36px' : '36px 36px 36px 10px',
            backgroundColor: deNosotros ? col.primario : '#FFFFFF',
            color: deNosotros ? '#FFFFFF' : '#2A2A30',
            fontSize: deNosotros ? '40px' : '32px',
            fontWeight: deNosotros ? 700 : 400,
            lineHeight: 1.35,
            border: deNosotros ? 'none' : '3px solid #E7E2F3',
          },
          texto,
        ),
      );
    const paso = (n: number, texto: string) =>
      nodo(
        'div',
        { display: 'flex', alignItems: 'center', gap: '20px', marginTop: '18px' },
        nodo('div', { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '62px', height: '62px', borderRadius: '999px', backgroundColor: col.primario, color: '#FFFFFF', fontSize: '34px', fontWeight: 700, flexShrink: 0 }, String(n)),
        nodo('div', { display: 'flex', fontSize: '36px', color: '#2A2A30' }, texto),
      );
    const arbol = nodo(
      'div',
      { width: `${ancho}px`, height: `${alto}px`, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', padding: '52px 56px', backgroundColor: '#F6F4FB', fontFamily: 'Plus Jakarta Sans' },
      nodo('div', { display: 'flex', fontSize: '60px', fontWeight: 700, color: '#2A2A30' }, 'La prueba de hoy'),
      nodo('div', { display: 'flex', fontSize: '32px', color: '#6B6B73', marginTop: '6px', marginBottom: '36px' }, `Le preguntamos a un asistente de IA · ${p.fecha.replace(/ de \d{4}$/, '')}`),
      burbuja(pregunta, true),
      burbuja(respuesta, false),
      nodo(
        'div',
        { display: 'flex', marginBottom: '30px' },
        nodo(
          'div',
          { display: 'flex', padding: '14px 30px', borderRadius: '999px', fontSize: '38px', fontWeight: 700, backgroundColor: p.menciona ? '#E6F4EA' : '#FDECEA', color: p.menciona ? '#137333' : '#B3261E' },
          p.menciona ? '¡Te mencionó!' : 'Todavía no te menciona',
        ),
      ),
      nodo('div', { display: 'flex', fontSize: '36px', fontWeight: 700, color: '#2A2A30' }, p.menciona ? 'Para que te siga recomendando:' : 'Con 3 textos te empieza a conocer:'),
      paso(1, 'Preguntas en tu página'),
      paso(2, 'Tu descripción en tus perfiles'),
      paso(3, 'El texto de tu ficha de Google'),
    );
    const bytes = await dibujarPng(arbol, ancho, alto);
    return await ctx.archivos.guardar({ nombre: 'prueba-asistente.png', mime: 'image/png', bytes, origen: 'generado' });
  } catch (e) {
    ctx.bitacora('texto_asistentes: no se pudo dibujar la prueba', e instanceof Error ? e.message : String(e));
    return null;
  }
}

/** Quita respuestas de la IA que traigan datos que nadie confirmó (precios, horas, teléfonos). */
function traeDatoInventado(texto: string, d: DatosContacto, hayPrecios: boolean): boolean {
  if (!hayPrecios && /\$\s?\d|\d+\s?(pesos|mxn)\b/i.test(texto)) return true;
  if (!d.horario && /\b\d{1,2}(:\d{2})?\s?(a\.?\s?m\.?|p\.?\s?m\.?|hrs?|horas)\b/i.test(texto)) return true;
  const conocidos = new Set([d.telefono ?? ''].map((t) => t.replace(/\D/g, '')).filter(Boolean));
  for (const m of texto.matchAll(/(?:\d[\s-]?){8,}/g)) {
    const dig = m[0].replace(/\D/g, '');
    if (![...conocidos].some((c) => c.endsWith(dig.slice(-10)) || dig.endsWith(c))) return true;
  }
  return /sin compromiso|garantiza|el mejor|n[uú]mero 1|a[nñ]os de experiencia/i.test(texto);
}

export const construirTextoAsistentes: Constructora = async (ctx) => {
  await ctx.avance('Escribiendo tu texto para asistentes…', 0.25);

  const d = datosContacto(ctx);
  const { base } = d;
  const respaldo = construirSimulado(ctx, d);
  const hayPrecios = (ctx.negocio.perfil.productos ?? []).some((p) => p.precio?.trim());

  const sistema = `Eres la hormiguita de Visibilidad de DeskANT.
Tu tarea: redactar un párrafo claro de "Quién es este negocio" y 5 a 6 preguntas frecuentes con respuestas concretas para que, cuando alguien le pregunte a un asistente de IA (como ChatGPT, Google o Siri) por este tipo de negocio, encuentre información clara, verificable y exacta.

Datos ya limpios que debes respetar:
- Nombre: ${base.tieneNombre ? base.nombre : 'TODAVÍA NO TIENE NOMBRE (no inventes uno ni uses "Tu negocio"; el párrafo empieza "Es un negocio de…" y las preguntas no llevan nombre)'}
- Qué ofrece: ${base.oferta}${base.ciudad ? `\n- Ciudad: ${base.ciudad}` : ''}
- Dirección: ${d.direccion ?? 'no la tenemos (no la inventes)'}
- Horario: ${d.horario ?? 'no lo tenemos (no lo inventes y no hagas pregunta de horario)'}
- Teléfono: ${d.telefono ?? 'no lo tenemos (no lo inventes)'}
- WhatsApp: ${d.whatsapp ? 'sí' : 'no tiene (no lo menciones)'}
- Página: ${d.pagina ?? 'no tiene'}

Reglas estrictas:
- Usa ÚNICAMENTE esos datos y los productos confirmados.
- Si NO hay precios confirmados, la respuesta de precios explica cómo pedirlo, sin cifras.
- Nada de "sin compromiso", "el mejor", garantías ni años de experiencia.
- El párrafo va en tercera persona; las respuestas, en primera persona del plural ("hacemos", "escríbenos").
- Redacción natural, clara y directa en español de México. CERO tecnicismos ("GEO", "AEO", "schema", "JSON-LD", "LLM", "indexación").

${REGLAS_COMUNES_F}`;

  const entrada = construirResumenDatos(ctx, 'Genera el texto resumen y las 5 a 6 preguntas frecuentes listas para copiar en su página web y perfiles.');

  const ia = await generarConRespaldo(ctx, {
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaAsistentes,
    esfuerzo: 'low',
    maxTokens: 4000,
    etiqueta: 'construir:texto_asistentes',
    reservaMs: 20_000,
    maxMs: 80_000,
    respaldo: () => respaldo,
  });

  const resumenIA = limpiarTexto(ia.dato.resumenNegocio ?? '');
  const resumen =
    resumenIA.length >= 60 && resumenIA.length <= 900 && !traeDatoInventado(resumenIA, d, hayPrecios) ? recortarFrase(resumenIA, 760) : respaldo.resumenNegocio;
  const vistas = new Set<string>();
  const preguntasIA = (Array.isArray(ia.dato.preguntasFrecuentes) ? ia.dato.preguntasFrecuentes : [])
    .map((pf) => ({ pregunta: limpiarTexto(pf.pregunta ?? ''), respuesta: limpiarTexto(pf.respuesta ?? '') }))
    .filter((pf) => pf.pregunta.length >= 8 && pf.pregunta.length <= 160 && pf.respuesta.length >= 15 && pf.respuesta.length <= 480)
    .filter((pf) => !traeDatoInventado(pf.respuesta, d, hayPrecios))
    .filter((pf) => (d.horario ? true : !/horario|abren|cierran/i.test(pf.pregunta)))
    .filter((pf) => {
      const k = pf.pregunta.toLowerCase();
      if (vistas.has(k)) return false;
      vistas.add(k);
      return true;
    })
    .slice(0, 6);
  const preguntas = preguntasIA.length >= 4 ? preguntasIA : respaldo.preguntasFrecuentes;
  const cortaIA = limpiarTexto(ia.dato.descripcionCorta ?? '');
  const descripcionCorta = cortaIA.length >= 20 && cortaIA.length <= 150 && !traeDatoInventado(cortaIA, d, hayPrecios) ? cortaIA : respaldo.descripcionCorta;
  const dato: DatoAsistentes = { resumenNegocio: resumen, descripcionCorta, preguntasFrecuentes: preguntas };

  await ctx.avance('Guardando tus preguntas frecuentes…', 0.8);

  const faltantes = [d.direccion ? null : 'tu dirección o zona de servicio', d.horario ? null : 'tu horario', d.telefono ? null : d.telefonosEnConflicto ? 'cuál de tus teléfonos es el bueno' : 'tu teléfono'].filter(
    (x): x is string => Boolean(x),
  );
  const prueba = pruebaDelDia(ctx);
  const ficha = textoParaFicha(dato.resumenNegocio);
  const tieneFicha = Boolean(ctx.lecturas.google) || ctx.activos.some((a) => a.tipo === 'google_maps' && a.confirmado === 'si');
  const [miniatura, imagenPrueba] = await Promise.all([crearMiniaturaMarca(ctx, 'miniatura-asistentes.png', 'Asistentes de IA', 'Texto y preguntas'), prueba ? dibujarPrueba(ctx, prueba) : Promise.resolve(null)]);

  const vista: BloqueVista[] = [];
  if (ia.fallo) vista.push({ tipo: 'aviso', tono: 'info', texto: AVISO_RESPALDO });
  // Lo visual primero (punto 21: "que se note"): la conversación de la prueba de hoy.
  if (prueba && imagenPrueba) {
    vista.push({ tipo: 'imagen', titulo: `La prueba de hoy (${prueba.fecha})`, url: imagenPrueba.url, alt: `Le preguntamos a un asistente de IA: "${prueba.pregunta}". ${prueba.menciona ? 'Te mencionó.' : 'Todavía no te menciona.'}`, fondo: 'claro' });
  }
  vista.push({
    tipo: 'aviso',
    tono: 'info',
    texto: 'Cada vez más gente le pregunta a un asistente de IA qué negocio le recomienda: si no te entiende, no te menciona.',
  });
  if (prueba) {
    vista.push({
      tipo: 'campos',
      titulo: `La prueba de hoy (${prueba.fecha})`,
      campos: [
        { etiqueta: 'Le preguntamos', valor: prueba.pregunta },
        { etiqueta: 'Contestó', valor: prueba.respuesta },
        { etiqueta: '¿Te mencionó?', valor: prueba.menciona ? 'Sí, te mencionó' : 'Todavía no' },
        { etiqueta: 'Fuente', valor: 'Un asistente de IA con búsqueda en internet' },
      ],
    });
  }
  vista.push(
    {
      tipo: 'campos',
      titulo: '1 · Pon estas preguntas en tu página',
      campos: dato.preguntasFrecuentes.map((pf) => ({ etiqueta: pf.pregunta, valor: pf.respuesta, copiable: true })),
    },
    { tipo: 'texto', titulo: '2 · Tu descripción para tus perfiles', texto: dato.descripcionCorta, copiable: true },
    { tipo: 'texto', titulo: '3 · El texto para tu ficha de Google', texto: ficha || dato.resumenNegocio, copiable: true },
  );
  if (faltantes.length) {
    vista.push({
      tipo: 'aviso',
      tono: 'info',
      texto: `${faltantes.length === 1 ? 'Quedó pendiente' : 'Quedaron pendientes'} ${unirListaEs(faltantes)}: no lo puse para no inventar. Cuando me lo digas, lo agrego.`,
    });
  }

  // Acuerdo D: las tres acciones, como tareas del dueño.
  const posibles: (TareaNueva | null)[] = [
    d.pagina
      ? { clave: 'asistentes_faq', titulo: 'Pon las preguntas frecuentes en tu página', detalle: 'Cópialas tal cual en una sección de "Preguntas frecuentes": es lo que más leen los asistentes.', red: 'sitio', pide: null }
      : null,
    { clave: 'asistentes_descripcion', titulo: 'Cambia la descripción de tus perfiles', detalle: 'Pega la misma descripción en Instagram, Facebook y donde estés: así todos dicen lo mismo de ti.', red: null, pide: null },
    tieneFicha
      ? { clave: 'asistentes_ficha', titulo: 'Pega el texto en tu ficha de Google', detalle: 'En tu perfil de negocio de Google: "Editar perfil" → "Descripción".', red: 'google_maps', pide: null }
      : null,
  ];
  const tareas = posibles.filter((t): t is TareaNueva => t != null);

  await ctx.avance('Texto para asistentes listo', 1);

  return {
    titulo: 'Tu texto para asistentes de IA',
    contenido: { ...dato, textoFicha: ficha, faltantes, prueba, deIA: ia.deIA },
    vista,
    archivos: [],
    miniatura,
    tareas,
    salidas: { descargar: false, conectar: 'no' },
    inspeccion: {
      rubrica:
        'Abre con por qué importa en una línea; si hubo prueba con un asistente, la muestra tal cual (pregunta, lo que contestó, fecha y fuente); deja 3 acciones con texto listo para pegar: 5–6 preguntas frecuentes, descripción corta para perfiles y texto para la ficha (sin teléfonos ni enlaces). Todo 100% con datos confirmados (sin precios, horarios ni premios inventados). Español de México, sin tecnicismos.',
    },
  };
};
