/**
 * Constructora P0: `recomendacion_redes`
 * Recomienda de 1 a 4 redes según lo que vende el negocio y a quién le vende
 * (reglas de docs/plan.md §5), explicando qué hacer con las que ya tiene.
 */
import { z } from 'zod';
import type { BloqueVista } from '../../../shared/contrato';
import type { Constructora, ContextoConstruccion } from '../../tipos';
import {
  REGLAS_COMUNES_F,
  construirResumenDatos,
  guardarArchivoTexto,
  nombreNegocio,
  nombreRed,
  perfilesLeidos,
  redesActivasConfirmadas,
  redesBasePorPerfil,
} from './comun';
import { crearMiniaturaMarca } from './imagenes';

const EsquemaRecomendacion = z.object({
  resumen: z.string().min(20).max(500),
  redes: z
    .array(
      z.object({
        red: z.string().min(2).max(40),
        paraQue: z.string().min(10).max(220),
        queHacerHoy: z.string().min(10).max(220),
      }),
    )
    .min(1)
    .max(4),
  sobreTusRedesActuales: z.string().min(15).max(500),
  cualesNoPorAhora: z.string().min(10).max(320),
});

type DatoRecomendacion = z.infer<typeof EsquemaRecomendacion>;

function construirSimulado(ctx: ContextoConstruccion): DatoRecomendacion {
  const nombre = nombreNegocio(ctx);
  const base = redesBasePorPerfil(ctx).slice(0, 4);
  const confirmadas = redesActivasConfirmadas(ctx);
  const leidos = perfilesLeidos(ctx);

  let sobreActuales: string;
  if (confirmadas.length === 0) {
    sobreActuales = `Todavía no tienes redes activas registradas para ${nombre}. No te abrumes abriendo todas al mismo tiempo: empieza por ${base[0]?.red ?? 'Instagram'} y ${base[1]?.red ?? 'WhatsApp Business'}, y cuando agarres ritmo sumas las demás.`;
  } else {
    const detalles = confirmadas.map((c) => {
      const lec = leidos.find((p) => p.red === c.red);
      if (lec?.ultimaPublicacion) {
        return `${nombreRed(c.red)} (última publicación: ${lec.ultimaPublicacion})`;
      }
      return nombreRed(c.red);
    });
    const faltantes = base.filter((b) => !confirmadas.some((c) => c.red === b.clave));
    sobreActuales = `Ya tienes presencia en ${detalles.join(' y ')}. Conviene dejarlas al día con los mismos datos y tu enlace de contacto${faltantes.length > 0 ? `, y abrir ${faltantes[0].red} para llegar a gente nueva` : ''}.`;
  }

  const elegidas = new Set(base.map((b) => b.red.toLowerCase()));
  const descartadas = ['X', 'LinkedIn', 'Pinterest', 'YouTube'].filter((r) => !elegidas.has(r.toLowerCase())).slice(0, 2);

  return {
    resumen: `Para ${nombre} no hace falta estar en todas las redes: te conviene concentrar tu tiempo en ${base.length} canales donde realmente busca y compra tu tipo de cliente.`,
    redes: base.map((b) => ({
      red: b.red,
      paraQue: b.paraQue,
      queHacerHoy: b.accion,
    })),
    sobreTusRedesActuales: sobreActuales,
    cualesNoPorAhora:
      descartadas.length > 0
        ? `Por ahora no necesitas dedicarle tiempo a ${descartadas.join(' ni a ')}: primero consolida las ${base.length} de arriba.`
        : 'Enfócate primero en estas redes antes de abrir cualquier otra.',
  };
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

Además explica claramente:
1) Qué hacer con las redes que el negocio YA tiene confirmadas (si no tiene ninguna, cuál abrir primero).
2) Qué redes NO le convienen por ahora para que no pierda tiempo.

${REGLAS_COMUNES_F}`;

  const entrada = construirResumenDatos(
    ctx,
    'Entrega entre 1 y 4 redes con su porqué concreto y qué acción tomar hoy en cada una.',
  );

  const { dato } = await ctx.ia.generarEstructurado({
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaRecomendacion,
    limite: Math.max(Date.now() + 15_000, ctx.limite - 15_000),
    etiqueta: 'construir:recomendacion_redes',
    simulado: () => construirSimulado(ctx),
  });

  await ctx.avance('Armando tu guía de redes…', 0.7);

  const textoArchivo = [
    `LAS REDES QUE TE CONVIENEN — ${nombreNegocio(ctx).toUpperCase()}`,
    '='.repeat(54),
    '',
    dato.resumen,
    '',
    'RECOMENDACIÓN POR RED:',
    ...dato.redes.map((r, i) => `${i + 1}. ${r.red}\n   Para qué: ${r.paraQue}\n   Qué hacer hoy: ${r.queHacerHoy}`),
    '',
    'SOBRE LAS REDES QUE YA TIENES:',
    dato.sobreTusRedesActuales,
    '',
    'CUÁLES NO NECESITAS POR AHORA:',
    dato.cualesNoPorAhora,
    '',
  ].join('\n');

  const [archivo, miniatura] = await Promise.all([
    guardarArchivoTexto(ctx, 'recomendacion-redes.txt', textoArchivo),
    crearMiniaturaMarca(ctx, 'miniatura-recomendacion-redes.png', 'Redes ideales', `${dato.redes.length} redes clave`),
  ]);

  const vista: BloqueVista[] = [
    {
      tipo: 'tabla',
      titulo: 'Las redes que te convienen',
      columnas: ['Red', 'Para qué te sirve', 'Qué hacer hoy'],
      filas: dato.redes.map((r) => [r.red, r.paraQue, r.queHacerHoy]),
    },
    {
      tipo: 'texto',
      titulo: 'Tu plan sencillo',
      texto: `${dato.resumen}\n\nSobre tus redes actuales:\n${dato.sobreTusRedesActuales}\n\nQué dejar fuera por ahora:\n${dato.cualesNoPorAhora}`,
    },
  ];

  await ctx.avance('Listo tu plan de redes', 1);

  return {
    titulo: 'Las redes que te convienen',
    contenido: dato,
    vista,
    archivos: [archivo],
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    inspeccion: {
      rubrica:
        'Debe recomendar entre 1 y 4 redes acordes al giro y cliente (nunca todas), explicar qué hacer con las redes que ya tiene, usar español de México de tú sin tecnicismos y no inventar seguidores ni datos no confirmados.',
    },
  };
};
