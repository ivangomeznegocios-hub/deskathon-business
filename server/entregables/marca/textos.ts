/**
 * Constructora P0 · Eslogan, descripciones y voz de marca (`textos_marca`, carril E).
 * Entrega textos copiables con solo datos confirmados y actualiza `kit.eslogan` y `kit.voz`.
 */
import { z } from 'zod';
import { imagen } from '../../ia/tipos';
import { disenoVariado, motorPlantillas } from '../../render';
import type { Constructora, ContextoConstruccion, KitMarca, ResultadoConstruccion } from '../../tipos';
import {
  REGLAS_MARCA_COMUNES,
  avisoSinNombre,
  datoPropio,
  giroDelNegocio,
  guardarMiniaturaMarca,
  nombreNegocio,
  nombreReal,
  anteriorVisto,
  pedidoDelDueno,
  queHaceNegocio,
  resumenNegocioConfirmado,
  semillaDiseno,
  slugificar,
  vozNegocio,
} from './apoyo';

const EsquemaTextosMarca = z.object({
  eslogan: z.string().describe('Corto y memorable: máximo 45 caracteres, sin el nombre del negocio si se puede.'),
  descripcionCorta: z.string().describe('Máximo 150 caracteres: qué hace el negocio, para quién y dónde (solo datos confirmados).'),
  descripcionLarga: z.string().describe('De 2 a 4 oraciones, máximo 600 caracteres.'),
  bioRedes: z.string().describe('Máximo 150 caracteres, lista para Instagram o Facebook.'),
  voz: z.object({
    tono: z.string().describe('3 a 6 palabras: cómo suena la marca.'),
    comoHabla: z.string().describe('1 o 2 frases prácticas: cómo escribir mensajes y publicaciones.'),
    palabrasSi: z.array(z.string()).describe('De 3 a 6 palabras o frases cortas que sí van con la marca.'),
    palabrasNo: z.array(z.string()).describe('De 3 a 6 palabras o frases que conviene evitar.'),
  }),
});

type PropuestaTextos = z.infer<typeof EsquemaTextosMarca>;

const PROHIBIDAS = /\b(scraping|prompt|pipeline|api|deploy|token|backend|render|bug|seo|engagement|landing|cta)\b/i;
const CLICHES = /(l[ií]deres en|excelencia|calidad superior|soluciones integrales|clase mundial|n[uú]mero uno)/i;

function recortarSeguro(texto: string, max: number): string {
  const limpio = texto.replace(/\s+/g, ' ').trim();
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max - 1);
  const punto = corte.lastIndexOf('. ');
  if (punto > max * 0.55) return corte.slice(0, punto + 1);
  const esp = corte.lastIndexOf(' ');
  return `${(esp > max * 0.6 ? corte.slice(0, esp) : corte).replace(/[,;:]$/, '')}.`;
}

function minusculaInicial(t: string): string {
  return /^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t;
}

/** Cómo invitar al cliente según los canales que de verdad tiene el negocio (nunca un WhatsApp que no existe). */
function invitacion(ctx: ContextoConstruccion, base: string): { larga: string; corta: string } {
  if (ctx.negocio.whatsapp) return { larga: conCanal(base, 'WhatsApp'), corta: 'Escríbenos por WhatsApp.' };
  if (datoPropio(ctx, 'direccion') && ctx.negocio.tipo !== 'en_linea') return { larga: `${base}: pásate o mándanos mensaje.`, corta: 'Pásate o mándanos mensaje.' };
  return { larga: conCanal(base, null), corta: 'Mándanos mensaje.' };
}

/**
 * Junta la invitación del giro con el canal sin frases raras: "Ven a conocernos por WhatsApp" o "Ven por tu café por
 * WhatsApp" no se dicen (la visita y el mensaje van aparte) y "Pregunta por tallas por WhatsApp" repite "por".
 */
export function conCanal(base: string, canal: 'WhatsApp' | null): string {
  const b = base.trim().replace(/[.\s]+$/, '');
  const ultima = b.split(/ o /).pop() ?? b;
  if (/^ven\b/i.test(ultima)) return canal ? `${b} o escríbenos por ${canal}.` : `${b} o mándanos mensaje.`;
  if (/ por /i.test(` ${ultima}`)) return canal ? `${b} en ${canal}.` : `${b}: mándanos mensaje.`;
  return canal ? `${b} por ${canal}.` : `${b} por mensaje.`;
}

function textosSimulados(ctx: ContextoConstruccion): PropuestaTextos {
  const nombre = nombreReal(ctx);
  const giro = giroDelNegocio(ctx);
  const voz = vozNegocio(ctx);
  const ciudad = ctx.negocio.ciudad?.trim();
  const queHace = queHaceNegocio(ctx);
  const enCiudad = ciudad ? ` en ${ciudad}` : '';
  const instr = pedidoDelDueno(ctx);
  const masSerio = /serio|formal|ejecutiv|profesional/.test(instr);
  const masCorto = /corto|breve|directo/.test(instr);
  const otro = Boolean(ctx.anterior) && !masSerio && !masCorto;
  const inv = invitacion(ctx, voz.invitacion);

  const eslogan = otro ? voz.esloganes[1] ?? voz.esloganes[0] : masCorto ? voz.esloganes[voz.esloganes.length - 1] : voz.esloganes[0];
  const queHaceFrase = queHace ? `${queHace}${enCiudad}` : nombre ? `${nombre}${enCiudad}` : '';
  const descripcionCorta = recortarSeguro([queHaceFrase ? `${queHaceFrase}.` : '', inv.larga].filter(Boolean).join(' '), 150);
  const bioRedes = recortarSeguro([eslogan + '.', queHaceFrase ? `${queHaceFrase}.` : '', inv.corta].filter(Boolean).join(' '), 150);
  const presentacion = nombre
    ? queHace
      ? `${nombre}: ${minusculaInicial(queHace)}${enCiudad}.`
      : `Somos ${nombre}${enCiudad}.`
    : queHace
      ? `${queHace}${enCiudad}.`
      : '';
  const descripcionLarga = [presentacion, voz.oficio, inv.larga].filter(Boolean).join(' ');

  return {
    eslogan,
    descripcionCorta,
    descripcionLarga,
    bioRedes,
    voz: masSerio
      ? {
          tono: 'Clara, respetuosa y confiable',
          comoHabla: 'Habla de tú con serenidad y precisión. Explica qué incluye cada servicio sin vueltas y siempre deja un paso claro para contactarte.',
          palabrasSi: voz.si,
          palabrasNo: voz.no,
        }
      : { tono: voz.tono, comoHabla: voz.comoHabla, palabrasSi: voz.si, palabrasNo: voz.no },
  };
}

/** Deja los textos de la IA dentro de los límites y, si algo no sirve, usa el de respaldo campo por campo. */
function sanear(dato: PropuestaTextos, respaldo: PropuestaTextos): PropuestaTextos {
  const ok = (t: string | undefined, min: number) => typeof t === 'string' && t.trim().length >= min && !PROHIBIDAS.test(t) && !CLICHES.test(t);
  const lista = (l: string[] | undefined, r: string[]) => {
    const limpia = (l ?? []).map((p) => p.replace(/["“”]/g, '').trim()).filter((p) => p.length >= 2 && p.length <= 40).slice(0, 6);
    return limpia.length >= 2 ? limpia : r;
  };
  const eslogan = ok(dato.eslogan, 6) ? recortarSeguro(dato.eslogan.replace(/^["“]|["”]$/g, '').replace(/\.$/, ''), 60) : respaldo.eslogan;
  return {
    eslogan,
    descripcionCorta: ok(dato.descripcionCorta, 30) ? recortarSeguro(dato.descripcionCorta, 150) : respaldo.descripcionCorta,
    descripcionLarga: ok(dato.descripcionLarga, 60) ? recortarSeguro(dato.descripcionLarga, 650) : respaldo.descripcionLarga,
    bioRedes: ok(dato.bioRedes, 20) ? recortarSeguro(dato.bioRedes, 150) : respaldo.bioRedes,
    voz: {
      tono: ok(dato.voz?.tono, 5) ? recortarSeguro(dato.voz.tono, 90).replace(/\.$/, '') : respaldo.voz.tono,
      comoHabla: ok(dato.voz?.comoHabla, 20) ? recortarSeguro(dato.voz.comoHabla, 320) : respaldo.voz.comoHabla,
      palabrasSi: lista(dato.voz?.palabrasSi, respaldo.voz.palabrasSi),
      palabrasNo: lista(dato.voz?.palabrasNo, respaldo.voz.palabrasNo),
    },
  };
}

export const construirTextosMarca: Constructora = async (ctx): Promise<ResultadoConstruccion> => {
  await ctx.avance('Escribiendo tu eslogan…', 0.25);

  const giro = giroDelNegocio(ctx);
  const vozGiro = vozNegocio(ctx);
  const sistema = [
    'Eres la redactora de marca de DeskANT: escribes como una persona de México que conoce el negocio, no como agencia.',
    REGLAS_MARCA_COMUNES,
    'Entrega: un eslogan corto y memorable (máximo 45 caracteres), una descripción corta de MÁXIMO 150 caracteres (para perfiles y Google), una bio lista para redes (máximo 150), una descripción larga de 2 a 4 oraciones y una guía práctica de voz.',
    'Cero clichés vacíos ("líderes en el mercado", "excelencia", "calidad superior", "soluciones integrales") y nada de emojis.',
    'No inventes horarios, ubicaciones, años de historia, ingredientes, garantías, precios, entregas a domicilio ni canales de contacto que no estén en los datos. Si no hay WhatsApp confirmado, no lo menciones.',
    `Pista de tono para este giro (${giro.etiqueta}): ${vozGiro.tono}. Ejemplos de eslogan con buen tono (no los copies tal cual si puedes hacerlo mejor): ${vozGiro.esloganes.join(' / ')}.`,
    ctx.negocio.cliente === 'empresas' ? 'Le vende a empresas: tono de proveedor serio y confiable, sin perder el "tú".' : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const respaldo = textosSimulados(ctx);
  // Al rehacer, la IA ve lo que el dueño ya leyó y no le convenció: así no le devuelve el mismo eslogan.
  const visto = anteriorVisto(ctx);
  const esloganVisto = typeof visto?.eslogan === 'string' ? visto.eslogan.trim() : '';
  const textoVisto = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  const entrada = [
    resumenNegocioConfirmado(ctx),
    ...(visto
      ? [
          '',
          'VERSIÓN QUE YA VIO Y NO LE CONVENCIÓ (escribe otra claramente distinta: otro eslogan, otras frases, otra forma de empezar):',
          ...[
            ['Eslogan', esloganVisto],
            ['Descripción corta', textoVisto(visto.descripcionCorta)],
            ['Bio para redes', textoVisto(visto.bioRedes)],
          ]
            .filter(([, v]) => v)
            .map(([k, v]) => `- ${k}: «${v}»`),
        ]
      : []),
  ].join('\n');
  let dato: PropuestaTextos;
  let sinIA = false;
  try {
    const r = await ctx.ia.generarEstructurado({
      rol: 'constructora',
      sistema,
      entrada,
      esquema: EsquemaTextosMarca,
      esfuerzo: 'medium',
      limite: Math.min(ctx.limite - 60_000, Date.now() + 90_000),
      etiqueta: 'construir:textos_marca',
      simulado: respaldo,
    });
    dato = sanear(r.dato, respaldo);
    // Si aun así repitió el eslogan que ya vio, va el de respaldo (que también cambia al rehacer).
    if (esloganVisto && dato.eslogan.trim().toLowerCase() === esloganVisto.toLowerCase() && respaldo.eslogan.trim().toLowerCase() !== esloganVisto.toLowerCase()) {
      dato = { ...dato, eslogan: respaldo.eslogan };
    }
  } catch {
    dato = respaldo;
    sinIA = true;
  }

  const nombre = nombreNegocio(ctx);
  const eslogan = dato.eslogan;
  const descripcionCorta = dato.descripcionCorta;
  const bioRedes = dato.bioRedes;
  const descripcionLarga = dato.descripcionLarga;
  const voz = {
    tono: dato.voz.tono.trim(),
    palabrasSi: dato.voz.palabrasSi.map((p) => p.trim()).filter(Boolean),
    palabrasNo: dato.voz.palabrasNo.map((p) => p.trim()).filter(Boolean),
  };

  await ctx.avance('Preparando tu tarjeta de voz…', 0.7);

  const kitConVoz: KitMarca = {
    ...ctx.kit,
    nombre: nombreNegocio(ctx),
    eslogan,
    voz,
  };

  const tarjeta = await motorPlantillas.componer({
    formato: 'horizontal',
    plantilla: 'cita',
    kit: kitConVoz,
    etiqueta: 'Eslogan de marca',
    titulo: eslogan,
    texto: descripcionCorta,
    // Cada negocio con su composición de la tarjeta, y otra al rehacer.
    variante: disenoVariado('cita', semillaDiseno(ctx)),
    salida: 'png',
  });

  const textoArchivo = [
    `TEXTOS DE MARCA · ${nombre.toUpperCase()}`,
    '='.repeat(48),
    '',
    `Eslogan:\n${eslogan}`,
    '',
    `Descripción corta (${descripcionCorta.length} caracteres):\n${descripcionCorta}`,
    '',
    `Bio para redes:\n${bioRedes}`,
    '',
    `Descripción larga:\n${descripcionLarga}`,
    '',
    'CÓMO HABLA TU MARCA',
    `Tono: ${voz.tono}`,
    dato.voz.comoHabla,
    `Palabras que sí van contigo: ${voz.palabrasSi.join(', ')}`,
    `Palabras que conviene evitar: ${voz.palabrasNo.join(', ')}`,
    '',
  ].join('\n');

  const [archivoTxt, tarjetaRef, miniatura] = await Promise.all([
    ctx.archivos.guardar({
      nombre: `textos-de-marca-${slugificar(nombre)}.txt`,
      mime: 'text/plain; charset=utf-8',
      bytes: new TextEncoder().encode(textoArchivo),
      origen: 'generado',
    }),
    ctx.archivos.guardar({
      nombre: 'tarjeta-eslogan.png',
      mime: 'image/png',
      bytes: tarjeta.bytes,
      origen: 'generado',
    }),
    guardarMiniaturaMarca(ctx, {
      nombreArchivo: 'miniatura-textos.png',
      kit: kitConVoz,
      etiqueta: 'Textos',
      titulo: eslogan,
    }),
  ]);

  const resumenVoz = [
    `Tono: ${voz.tono}.`,
    dato.voz.comoHabla,
    `Palabras que sí van contigo: "${voz.palabrasSi.join('", "')}".`,
    `Mejor evitar: "${voz.palabrasNo.join('", "')}".`,
  ].join('\n\n');

  return {
    titulo: 'Tus textos de marca',
    contenido: {
      eslogan,
      descripcionCorta,
      bioRedes,
      descripcionLarga,
      voz: { ...voz, comoHabla: dato.voz.comoHabla },
    },
    vista: [
      ...avisoSinNombre(ctx),
      {
        tipo: 'campos',
        titulo: 'Tus textos listos para copiar',
        campos: [
          { etiqueta: 'Eslogan', valor: eslogan, copiable: true },
          { etiqueta: `Descripción corta (${descripcionCorta.length}/150)`, valor: descripcionCorta, copiable: true },
          { etiqueta: 'Bio para redes', valor: bioRedes, copiable: true },
          { etiqueta: 'Descripción larga', valor: descripcionLarga, copiable: true },
        ],
      },
      {
        tipo: 'texto',
        titulo: 'Cómo habla tu marca',
        texto: resumenVoz,
        copiable: true,
      },
      {
        tipo: 'imagen',
        titulo: 'Así luce tu eslogan',
        url: tarjetaRef.url,
        alt: `Tarjeta con el eslogan de ${nombre}`,
        fondo: 'claro',
      },
      ...(sinIA
        ? [
            {
              tipo: 'aviso' as const,
              tono: 'info' as const,
              texto: 'Te dejamos estos textos con lo que ya sabemos de tu negocio. Si quieres otra versión, pide "Hazlo de nuevo" y la afinamos.',
            },
          ]
        : []),
    ],
    archivos: [archivoTxt, tarjetaRef],
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    kit: {
      eslogan,
      voz,
    },
    inspeccion: {
      rubrica: [
        'Descripción corta de máximo 150 caracteres.',
        'Cero datos inventados (ningún precio, premio, horario o cifra que el dueño no dio).',
        'Español de México, de tú, natural y útil para copiar directo en perfiles y página.',
        'La guía de voz da tono y ejemplos concretos de palabras que sí y que no.',
      ].join('\n'),
      material: [imagen(tarjeta.bytes, 'image/png')],
    },
  };
};
