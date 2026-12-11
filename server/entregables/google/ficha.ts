/**
 * Constructora P0 (imprescindible): `ficha_google`
 * Ficha de Google Business Profile lista para copiar: nombre, categorías, descripción
 * (<= 750 caracteres), servicios, atributos y pasos para pegarla o crearla desde cero.
 * Horario, teléfono y dirección SOLO si están confirmados; si no, se piden sin detener.
 */
import { z } from 'zod';
import type { BloqueVista } from '../../../shared/contrato';
import type { Constructora, ContextoConstruccion } from '../../tipos';
import {
  REGLAS_COMUNES_F,
  construirResumenDatos,
  formatearTelefonoMx,
  guardarArchivoTexto,
  nombreNegocio,
  telefonoMostrable,
  truncar,
  unirListaEs,
  urlPrincipalNegocio,
} from '../redes/comun';
import { crearMiniaturaMarca } from '../redes/imagenes';

const EsquemaFichaGoogle = z.object({
  nombreSugerido: z.string().min(2).max(100),
  categoriaPrincipal: z.string().min(2).max(80),
  categoriasSecundarias: z.array(z.string().min(2).max(80)).max(3),
  descripcion: z.string().min(30).max(750),
  servicios: z.array(z.string().min(2).max(120)).min(1).max(10),
  atributosSugeridos: z.array(z.string().min(2).max(80)).max(6),
  consejoFotos: z.string().min(15).max(300),
});

type DatoFicha = z.infer<typeof EsquemaFichaGoogle>;

function construirSimulado(ctx: ContextoConstruccion): DatoFicha {
  const nombre = ctx.lecturas.google?.nombre?.trim() || nombreNegocio(ctx);
  const giro = ctx.negocio.giro?.trim() || ctx.lecturas.google?.categoria?.trim() || 'Negocio local';
  const ciudad = ctx.negocio.ciudad?.trim();
  const productos = ctx.negocio.perfil.productos ?? [];
  const queVende = ctx.negocio.perfil.queVende?.trim() || ctx.negocio.frase.trim();

  const servicios =
    productos.length > 0
      ? productos.map((p) => (p.descripcion ? `${p.nombre} — ${p.descripcion}` : p.nombre))
      : [queVende];

  const catPrincipal = ctx.lecturas.google?.categoria?.trim() || giro.split(/\s+para\s+|\s+de\s+/i)[0]?.trim() || 'Servicio local';

  const descBase = [
    `En ${nombre} nos dedicamos a ${queVende.toLowerCase()}${ciudad ? ` en ${ciudad}` : ''}.`,
    productos.length > 0 ? `Ofrecemos ${unirListaEs(productos.map((p) => p.nombre.toLowerCase()))}.` : '',
    ctx.kit.eslogan ? `${ctx.kit.eslogan}.` : '',
    ctx.negocio.whatsapp
      ? 'Escríbenos por WhatsApp para cotizar o resolver cualquier duda con trato directo.'
      : 'Contáctanos para cotizar o resolver cualquier duda con trato directo.',
  ]
    .filter(Boolean)
    .join(' ');

  const atributos: string[] = [];
  if (ctx.negocio.tipo === 'fisico' || ctx.negocio.tipo === 'mixto') atributos.push('Atención en local');
  if (ctx.negocio.tipo === 'en_linea' || ctx.negocio.tipo === 'mixto') atributos.push('Cotización en línea');
  atributos.push('Trato directo con el dueño');

  return {
    nombreSugerido: nombre,
    categoriaPrincipal: catPrincipal,
    categoriasSecundarias: giro !== catPrincipal ? [truncar(giro, 60)] : [],
    descripcion: truncar(descBase, 750),
    servicios,
    atributosSugeridos: atributos,
    consejoFotos:
      'Sube al menos 5 fotos reales y bien iluminadas: fachada o lugar de trabajo, tus productos terminados y una foto tuya o de tu equipo.',
  };
}

export const construirFichaGoogle: Constructora = async (ctx) => {
  await ctx.avance('Armando tu ficha de Google…', 0.25);

  const g = ctx.lecturas.google;
  const tieneFicha = Boolean(g || ctx.activos.some((a) => a.tipo === 'google_maps' && a.confirmado === 'si'));

  const direccionConfirmada = ctx.negocio.perfil.direccion?.trim() || g?.direccion?.trim() || null;
  const horarioConfirmado =
    ctx.negocio.perfil.horario?.trim() ||
    (g?.horario && g.horario.length > 0 ? g.horario.join(' · ') : null);
  const telNegocio = telefonoMostrable(ctx);
  const telGoogle = formatearTelefonoMx(g?.telefono);
  const telConfirmado = telNegocio || telGoogle || null;
  const hayConflictoTel = Boolean(
    telNegocio && telGoogle && telNegocio.replace(/\D/g, '').slice(-10) !== telGoogle.replace(/\D/g, '').slice(-10),
  );
  const destino = urlPrincipalNegocio(ctx);

  const sistema = `Eres la hormiguita de Visibilidad de DeskANT.
Tu tarea: redactar la ficha de Google Business Profile lista para copiar y pegar, usando SOLO datos confirmados.

Reglas estrictas:
- Nombre sugerido: el nombre real del negocio (NO agregues palabras extra ni promociones en el nombre porque Google puede suspender la ficha).
- Categoría principal: la categoría de Google más exacta en español para este negocio.
- Categorías secundarias: 0 a 3 categorías reales complementarias.
- Descripción: MÁXIMO 750 caracteres (ideal 350–650), clara, natural, menciona qué vende y la ciudad si está confirmada. NO pongas enlaces ni promociones temporales ni datos inventados.
- Servicios: lista de productos o servicios REALMENTE confirmados en el perfil o lecturas (sin inventar precios).
- Atributos sugeridos: solo características reales que coincidan con cómo atiende.
- Consejo de fotos: 1 o 2 frases prácticas sobre qué fotos reales conviene subir.

${REGLAS_COMUNES_F}`;

  const entrada = construirResumenDatos(
    ctx,
    tieneFicha
      ? 'El negocio YA tiene ficha en Google Maps; prepara textos completos y limpios para actualizarla.'
      : 'El negocio TODAVÍA NO tiene ficha confirmada en Google Maps; prepara todo listo para crearla.',
  );

  const { dato } = await ctx.ia.generarEstructurado({
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaFichaGoogle,
    limite: Math.max(Date.now() + 15_000, ctx.limite - 15_000),
    etiqueta: 'construir:ficha_google',
    simulado: () => construirSimulado(ctx),
  });

  // Garantizamos el tope oficial de 750 caracteres de Google
  const descripcionSegura = truncar(dato.descripcion, 750);

  await ctx.avance('Preparando campos para copiar…', 0.75);

  const faltantes: string[] = [];
  if (!horarioConfirmado) faltantes.push('horario');
  if (!telConfirmado) faltantes.push('teléfono');
  if (!direccionConfirmada) faltantes.push('dirección o zona');

  const campos: { etiqueta: string; valor: string; copiable?: boolean }[] = [
    { etiqueta: 'Nombre del negocio', valor: dato.nombreSugerido, copiable: true },
    { etiqueta: 'Categoría principal', valor: dato.categoriaPrincipal, copiable: true },
  ];

  if (dato.categoriasSecundarias.length > 0) {
    campos.push({
      etiqueta: 'Categorías adicionales',
      valor: dato.categoriasSecundarias.join(', '),
      copiable: true,
    });
  }

  campos.push({
    etiqueta: `Descripción (${descripcionSegura.length}/750 caracteres)`,
    valor: descripcionSegura,
    copiable: true,
  });

  campos.push({
    etiqueta: 'Servicios o productos',
    valor: dato.servicios.join('\n'),
    copiable: true,
  });

  if (dato.atributosSugeridos.length > 0) {
    campos.push({
      etiqueta: 'Atributos para activar (solo los que apliquen)',
      valor: dato.atributosSugeridos.join(' · '),
      copiable: true,
    });
  }

  campos.push(
    direccionConfirmada
      ? { etiqueta: 'Dirección', valor: direccionConfirmada, copiable: true }
      : { etiqueta: 'Dirección o zona de atención', valor: 'Pendiente — compártenos tu dirección o ciudad en el chat y la dejamos lista.', copiable: false },
  );

  campos.push(
    telConfirmado
      ? {
          etiqueta: 'Teléfono',
          valor: hayConflictoTel
            ? `${telConfirmado} (en tu ficha actual de Google aparece ${telGoogle}; deja solo tu número vigente)`
            : telConfirmado,
          copiable: !hayConflictoTel,
        }
      : { etiqueta: 'Teléfono', valor: 'Pendiente — confírmanos tu número en el chat para no equivocarnos.', copiable: false },
  );

  campos.push(
    horarioConfirmado
      ? { etiqueta: 'Horario', valor: horarioConfirmado, copiable: true }
      : { etiqueta: 'Horario', valor: 'Pendiente — confírmanos tus días y horas de atención y lo dejamos listo.', copiable: false },
  );

  campos.push(
    destino
      ? { etiqueta: 'Sitio web / enlace', valor: destino.url, copiable: true }
      : { etiqueta: 'Sitio web', valor: 'Cuando publiques tu página, pega su enlace aquí.', copiable: false },
  );

  const pasos = tieneFicha
    ? [
        {
          titulo: 'Abre tu Perfil de Negocio en Google',
          detalle: 'Inicia sesión con el correo de Gmail con el que administras tu ficha.',
          enlace: { texto: 'Ir a Google Business', url: 'https://business.google.com/' },
        },
        {
          titulo: 'Toca "Editar perfil" y pega cada campo',
          detalle: 'Actualiza categoría, descripción y servicios con los textos de arriba.',
        },
        {
          titulo: 'Completa los datos que falten y sube tus fotos',
          detalle: dato.consejoFotos,
        },
      ]
    : [
        {
          titulo: 'Crea gratis tu Perfil de Negocio en Google',
          detalle: 'Entra con tu correo de Gmail y escribe el nombre exacto de tu negocio.',
          enlace: { texto: 'Crear ficha en Google Business', url: 'https://business.google.com/' },
        },
        {
          titulo: 'Pega los campos listos de arriba',
          detalle: 'Usa la categoría principal, descripción y servicios tal cual te los dejamos.',
        },
        {
          titulo: 'Verifica tu ficha cuando Google te lo pida',
          detalle: 'Google suele pedir un video corto de tu local o un código a tu teléfono. Nosotros no podemos verificarla por ti, pero toma menos de 5 minutos.',
        },
        {
          titulo: 'Sube tus fotos reales',
          detalle: dato.consejoFotos,
        },
      ];

  const lineasTxt = [
    `FICHA DE GOOGLE LISTA PARA COPIAR — ${nombreNegocio(ctx).toUpperCase()}`,
    '='.repeat(58),
    '',
    ...campos.map((c) => `${c.etiqueta}:\n${c.valor}\n`),
    'PASOS PARA PEGARLA:',
    ...pasos.map((p, i) => `${i + 1}. ${p.titulo}${p.detalle ? ` — ${p.detalle}` : ''}${p.enlace ? ` (${p.enlace.url})` : ''}`),
    '',
  ].join('\n');

  const [archivo, miniatura] = await Promise.all([
    guardarArchivoTexto(ctx, 'ficha-google.txt', lineasTxt),
    crearMiniaturaMarca(ctx, 'miniatura-ficha-google.png', 'Google Maps', 'Tu ficha lista'),
  ]);

  const vista: BloqueVista[] = [];
  const sinReclamar = Boolean((g as (typeof g & { sinReclamar?: boolean }) | undefined)?.sinReclamar);
  if (sinReclamar) {
    vista.push({
      tipo: 'aviso',
      tono: 'riesgo',
      texto:
        'Tu ficha de Google Maps aparece sin reclamar. Entra primero a Google Business con tu correo de Gmail para reclamarla como tuya y evitar que alguien más cambie tus datos.',
    });
  }
  if (faltantes.length > 0) {
    vista.push({
      tipo: 'aviso',
      tono: 'info',
      texto: `No inventamos tu ${unirListaEs(faltantes)} porque todavía no nos lo confirmas. Pásanos ese dato en el chat cuando quieras y actualizamos tu ficha.`,
    });
  }
  vista.push(
    {
      tipo: 'campos',
      titulo: 'Tu ficha lista para copiar',
      campos,
    },
    {
      tipo: 'pasos',
      titulo: tieneFicha ? 'Cómo actualizarla en Google' : 'Cómo crear tu ficha en Google',
      pasos,
    },
  );

  const preguntas =
    faltantes.length > 0
      ? [
          {
            texto: `Para dejarte tu ficha de Google al 100%, ¿me pasas tu ${unirListaEs(faltantes)}? Si prefieres, lo vemos después.`,
            botones: [{ valor: 'despues', texto: 'Lo vemos después' }],
            pide: { tipo: 'dato' as const, texto: `Compártenos tu ${unirListaEs(faltantes)}` },
          },
        ]
      : undefined;

  await ctx.avance('Tu ficha de Google está lista', 1);

  return {
    titulo: 'Tu ficha de Google lista',
    contenido: { ...dato, descripcion: descripcionSegura, tieneFicha, faltantes },
    vista,
    archivos: [archivo],
    miniatura,
    salidas: { descargar: true, conectar: 'pronto' },
    preguntas,
    inspeccion: {
      rubrica:
        'Descripción menor o igual a 750 caracteres, nombre real sin relleno, servicios confirmados únicamente, cero horarios/teléfonos/direcciones inventados, pasos claros para pegar o crear la ficha, español de México de tú sin tecnicismos.',
    },
  };
};
