/**
 * Constructora P0 · Eslogan, descripciones y voz de marca (`textos_marca`, carril E).
 * Entrega textos copiables con solo datos confirmados y actualiza `kit.eslogan` y `kit.voz`.
 */
import { z } from 'zod';
import { imagen } from '../../ia/tipos';
import { motorPlantillas } from '../../render';
import type { Constructora, ContextoConstruccion, KitMarca, ResultadoConstruccion } from '../../tipos';
import {
  REGLAS_MARCA_COMUNES,
  guardarMiniaturaMarca,
  nombreNegocio,
  resumenNegocioConfirmado,
  slugificar,
} from './apoyo';

const EsquemaTextosMarca = z.object({
  eslogan: z.string().min(3).max(120),
  descripcionCorta: z.string().min(10).max(240),
  descripcionLarga: z.string().min(20).max(700),
  bioRedes: z.string().min(10).max(240),
  voz: z.object({
    tono: z.string().min(5).max(160),
    comoHabla: z.string().min(15).max(360),
    palabrasSi: z.array(z.string().min(2).max(50)).min(2).max(8),
    palabrasNo: z.array(z.string().min(2).max(50)).min(2).max(8),
  }),
});

type PropuestaTextos = z.infer<typeof EsquemaTextosMarca>;

function recortarSeguro(texto: string, max: number): string {
  const limpio = texto.replace(/\s+/g, ' ').trim();
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max - 1);
  const esp = corte.lastIndexOf(' ');
  return `${esp > max * 0.6 ? corte.slice(0, esp) : corte}.`;
}

function textosSimulados(ctx: ContextoConstruccion): PropuestaTextos {
  const nombre = nombreNegocio(ctx);
  const ciudad = ctx.negocio.ciudad?.trim();
  const queVende = ctx.negocio.perfil?.queVende?.trim() || ctx.negocio.giro?.trim() || ctx.negocio.frase;
  const enCiudad = ciudad ? ` en ${ciudad}` : '';
  const instr = (ctx.instruccion ?? '').toLowerCase();

  const masSerio = /serio|formal|ejecutiv|profesional/.test(instr);
  const masCorto = /corto|breve|directo/.test(instr);

  const eslogan = masSerio
    ? `${nombre}: calidad y cumplimiento en cada entrega`
    : masCorto
      ? `Hecho a tu medida${enCiudad}`
      : /pastel|repost|boda/.test(queVende.toLowerCase())
        ? 'Pasteles que cuentan tu historia'
        : `Calidad pensada para ti${enCiudad}`;

  const descripcionCorta = recortarSeguro(
    `${queVende}${enCiudad}. Escríbenos para cotizar o resolver cualquier duda.`,
    150,
  );

  const bioRedes = recortarSeguro(
    `${nombre} · ${queVende}${enCiudad}. Pide informes por WhatsApp.`,
    145,
  );

  const descripcionLarga = [
    `En ${nombre} nos dedicamos a ${queVende.charAt(0).toLowerCase() + queVende.slice(1)}${enCiudad}.`,
    ctx.negocio.perfil?.publico
      ? `Acompañamos a ${ctx.negocio.perfil.publico.charAt(0).toLowerCase() + ctx.negocio.perfil.publico.slice(1)} cuidando cada detalle desde el primer mensaje hasta la entrega.`
      : 'Atendemos de manera directa y cuidamos cada detalle desde el primer mensaje hasta la entrega.',
    'Si quieres saber disponibilidad o pedir una cotización a tu medida, escríbenos y con gusto te atendemos.',
  ].join(' ');

  return {
    eslogan: recortarSeguro(eslogan, 70),
    descripcionCorta,
    descripcionLarga,
    bioRedes,
    voz: masSerio
      ? {
          tono: 'Clara, respetuosa y confiable',
          comoHabla: `Habla de tú con serenidad y precisión. Explica qué incluye cada servicio sin vueltas y siempre deja un paso claro para contactarte.`,
          palabrasSi: ['a tu medida', 'puntual', 'claro', 'garantizado', 'con gusto'],
          palabrasNo: ['barato', 'oferta relámpago', 'los mejores del mundo'],
        }
      : {
          tono: 'Cercana, cálida y confiable',
          comoHabla: `Habla de tú, como cuando atiendes a un cliente en persona: frases cortas, amables y directas, siempre invitando a escribir o preguntar sin pena.`,
          palabrasSi: ['a tu medida', 'hecho con cuidado', 'cuéntanos tu idea', 'con gusto'],
          palabrasNo: ['barato', 'remate', 'soluciones integrales'],
        },
  };
}

export const construirTextosMarca: Constructora = async (ctx): Promise<ResultadoConstruccion> => {
  await ctx.avance('Escribiendo tu eslogan…', 0.25);

  const sistema = [
    'Eres la redactora de marca de DeskANT.',
    REGLAS_MARCA_COMUNES,
    'Entrega un eslogan memorable, una descripción corta de MÁXIMO 150 caracteres (ideal para perfil y buscadores), una bio lista para redes, una descripción larga de 2 a 4 oraciones, y una guía práctica de voz de marca.',
    'Cero clichés vacíos ("líderes en el mercado", "excelencia y calidad superior", "soluciones integrales").',
    'No inventes horarios, ubicaciones, años de historia, ingredientes, garantías ni precios que no estén en los datos confirmados.',
  ].join('\n\n');

  const { dato } = await ctx.ia.generarEstructurado({
    rol: 'constructora',
    sistema,
    entrada: resumenNegocioConfirmado(ctx),
    esquema: EsquemaTextosMarca,
    limite: Math.max(Date.now() + 10_000, ctx.limite - 15_000),
    etiqueta: 'construir:textos_marca',
    simulado: () => textosSimulados(ctx),
  });

  const nombre = nombreNegocio(ctx);
  const eslogan = recortarSeguro(dato.eslogan, 75);
  const descripcionCorta = recortarSeguro(dato.descripcionCorta, 150);
  const bioRedes = recortarSeguro(dato.bioRedes, 150);
  const descripcionLarga = dato.descripcionLarga.replace(/\s+/g, ' ').trim();
  const voz = {
    tono: dato.voz.tono.trim(),
    palabrasSi: dato.voz.palabrasSi.map((p) => p.trim()).filter(Boolean),
    palabrasNo: dato.voz.palabrasNo.map((p) => p.trim()).filter(Boolean),
  };

  await ctx.avance('Preparando tu tarjeta de voz…', 0.7);

  const kitConVoz: KitMarca = {
    ...ctx.kit,
    nombre,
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
    variante: 0,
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
