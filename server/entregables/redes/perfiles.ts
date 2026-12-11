/**
 * Constructora P1: `perfiles_redes`
 * Biografía (respetando el límite de caracteres de cada red), nombre visible,
 * enlace listo, foto de perfil y portada con la marca del negocio.
 */
import { z } from 'zod';
import type { ArchivoRef, BloqueVista } from '../../../shared/contrato';
import type { Constructora, ContextoConstruccion } from '../../tipos';
import {
  REGLAS_COMUNES_F,
  cargarFotosReales,
  construirResumenDatos,
  enlaceWhatsapp,
  guardarArchivoTexto,
  nombreNegocio,
  redesElegidasDelNegocio,
  truncar,
  urlPrincipalNegocio,
} from './comun';
import { componerImagenMarca, crearFotoPerfilMarca, crearMiniaturaMarca, obtenerArteSeguro } from './imagenes';

const EsquemaPerfiles = z.object({
  portadaTitulo: z.string().min(4).max(52),
  portadaSubtitulo: z.string().min(6).max(95),
  perfiles: z
    .array(
      z.object({
        red: z.string().min(2).max(40),
        nombreVisible: z.string().min(2).max(60),
        categoria: z.string().min(2).max(60),
        biografia: z.string().min(15).max(320),
        botonAccion: z.string().min(3).max(45),
      }),
    )
    .min(1)
    .max(4),
});

type DatoPerfiles = z.infer<typeof EsquemaPerfiles>;

function limiteBioRed(red: string): number {
  const r = red.toLowerCase();
  if (r.includes('tiktok')) return 80;
  if (r.includes('instagram')) return 150;
  if (r.includes('x')) return 160;
  if (r.includes('whatsapp')) return 250;
  return 255;
}

function construirSimulado(ctx: ContextoConstruccion): DatoPerfiles {
  const nombre = nombreNegocio(ctx);
  const giro = ctx.negocio.giro?.trim() || ctx.negocio.perfil.queVende?.trim() || 'Tu negocio';
  const ciudad = ctx.negocio.ciudad?.trim();
  const enCiudad = ciudad ? ` en ${ciudad}` : '';
  const redes = redesElegidasDelNegocio(ctx).slice(0, 4);
  const contacto = enlaceWhatsapp(ctx) ? 'Cotiza por WhatsApp 👇' : 'Escríbenos por mensaje 👇';
  const eslogan = ctx.kit.eslogan?.trim() || truncar(giro, 46);

  return {
    portadaTitulo: nombre,
    portadaSubtitulo: truncar(`${eslogan}${enCiudad}`, 90),
    perfiles: redes.map((red) => {
      const lim = limiteBioRed(red);
      const bioLarga =
        lim <= 85
          ? `${truncar(giro, 42)}${enCiudad}. ${contacto}`
          : `${giro}${enCiudad}.\n${ctx.kit.eslogan ? `${ctx.kit.eslogan}.\n` : ''}${contacto}`;
      return {
        red,
        nombreVisible: ciudad ? `${nombre} · ${ciudad}` : nombre,
        categoria: giro.split(/\s+para\s+/i)[0] || 'Negocio local',
        biografia: truncar(bioLarga, lim),
        botonAccion: enlaceWhatsapp(ctx) ? 'Enviar mensaje por WhatsApp' : 'Enviar mensaje',
      };
    }),
  };
}

export const construirPerfilesRedes: Constructora = async (ctx) => {
  await ctx.avance('Redactando tus perfiles de redes…', 0.2);

  const nombre = nombreNegocio(ctx);
  const redes = redesElegidasDelNegocio(ctx).slice(0, 4);
  const destino = urlPrincipalNegocio(ctx);

  const sistema = `Eres la hormiguita especialista en Redes Sociales de DeskANT.
Tu tarea: dejar listos para copiar y pegar los perfiles de estas redes: ${redes.join(', ')}.

Reglas:
- Respeta los límites reales de biografía:
  - Instagram: máximo 150 caracteres (clara, en 2 o 3 renglones cortos, con ciudad si está confirmada y cómo escribirte).
  - TikTok: máximo 80 caracteres (súper directa).
  - Facebook / WhatsApp Business / LinkedIn: máximo 250 caracteres.
- Incluye nombre visible claro (nombre real + giro o ciudad si ayuda a encontrarte) y categoría adecuada.
- Prepara también un título y subtítulo breves para la imagen de portada horizontal (Facebook / LinkedIn / YouTube).
- CERO horarios, precios ni teléfonos inventados.

${REGLAS_COMUNES_F}`;

  const entrada = construirResumenDatos(
    ctx,
    `Redes para preparar perfil: ${redes.join(', ')}.\nEnlace disponible para poner en biografía: ${destino ? `${destino.etiqueta} (${destino.url})` : 'Ninguno todavía (indicar que agreguen su página o WhatsApp al tenerlo)'}.`,
  );

  const { dato } = await ctx.ia.generarEstructurado({
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaPerfiles,
    limite: Math.max(Date.now() + 15_000, ctx.limite - 18_000),
    etiqueta: 'construir:perfiles_redes',
    simulado: () => construirSimulado(ctx),
  });

  await ctx.avance('Diseñando tu foto de perfil y portada…', 0.55);

  const fotosReales = await cargarFotosReales(ctx, 1);
  let fotoPortada = fotosReales[0]?.bytes ?? null;
  let mimePortada = fotosReales[0]?.mime;
  let usoAmbientacion = false;

  if (!fotoPortada && ctx.negocio.giro) {
    const arte = await obtenerArteSeguro(ctx.negocio.giro, 0);
    if (arte) {
      fotoPortada = arte.bytes;
      mimePortada = arte.mime;
      usoAmbientacion = true;
    }
  }

  const fotoPerfilExistente = ctx.kit.logo.iconoId || ctx.kit.logo.colorId;
  const obtenerFotoPerfil = async (): Promise<ArchivoRef> => {
    if (fotoPerfilExistente) {
      const arch = await ctx.archivos.leer(fotoPerfilExistente);
      if (arch && arch.bytes.byteLength > 0 && /^image\/(png|jpeg|jpg|webp)$/i.test(arch.mime)) {
        const ext = arch.mime.includes('jpeg') || arch.mime.includes('jpg') ? 'jpg' : 'png';
        return ctx.archivos.guardar({
          nombre: `foto-perfil-redes.${ext}`,
          mime: arch.mime,
          bytes: arch.bytes,
          origen: 'generado',
        });
      }
    }
    return crearFotoPerfilMarca(ctx, 'foto-perfil-redes.png');
  };

  const [fotoPerfil, portadaCompuesta] = await Promise.all([
    obtenerFotoPerfil(),
    componerImagenMarca({
      formato: 'portada',
      plantilla: fotoPortada ? 'foto_franja' : 'tipografia',
      kit: ctx.kit,
      titulo: dato.portadaTitulo,
      texto: dato.portadaSubtitulo,
      llamada: enlaceWhatsapp(ctx) ? 'Escríbenos por WhatsApp' : 'Contáctanos',
      foto: fotoPortada,
      fotoMime: mimePortada,
      variante: 0,
      salida: fotoPortada ? 'jpeg' : 'png',
    }),
  ]);

  const portadaArch = await ctx.archivos.guardar({
    nombre: `portada-redes.${portadaCompuesta.mime === 'image/jpeg' ? 'jpg' : 'png'}`,
    mime: portadaCompuesta.mime,
    bytes: portadaCompuesta.bytes,
    origen: 'generado',
  });

  const perfilesSaneados = dato.perfiles.map((p) => ({
    ...p,
    biografia: truncar(p.biografia, limiteBioRed(p.red)),
  }));

  const textoEnlace = destino
    ? destino.url
    : 'Cuando publiques tu página o liga única aquí en DeskANT, pega ese enlace en tu perfil.';

  const txt = [
    `PERFILES LISTOS PARA TUS REDES — ${nombre.toUpperCase()}`,
    '='.repeat(56),
    '',
    `Enlace sugerido para poner en tus perfiles: ${textoEnlace}`,
    '',
    ...perfilesSaneados.flatMap((p) => [
      `--- ${p.red.toUpperCase()} ---`,
      `Nombre visible: ${p.nombreVisible}`,
      `Categoría: ${p.categoria}`,
      `Biografía (${p.biografia.length} caracteres):`,
      p.biografia,
      `Botón de acción: ${p.botonAccion}`,
      '',
    ]),
    'ARCHIVOS INCLUIDOS:',
    `- ${fotoPerfil.nombre} (foto de perfil cuadrada 800×800)`,
    `- ${portadaArch.nombre} (portada horizontal para Facebook / LinkedIn)`,
    '',
  ].join('\n');

  const [archivoTxt, miniatura] = await Promise.all([
    guardarArchivoTexto(ctx, 'perfiles-redes.txt', txt),
    crearMiniaturaMarca(ctx, 'miniatura-perfiles.png', 'Perfiles listos', `${perfilesSaneados.length} redes al día`),
  ]);

  const vista: BloqueVista[] = [];
  if (usoAmbientacion) {
    vista.push({
      tipo: 'aviso',
      tono: 'info',
      texto: 'La imagen de la portada es de ambientación; cámbiala por una foto tuya cuando quieras: súbela aquí en el chat.',
    });
  }

  vista.push({
    tipo: 'galeria',
    titulo: 'Tu foto de perfil y tu portada',
    imagenes: [
      { url: fotoPerfil.url, alt: `Foto de perfil de ${nombre}`, pie: 'Foto de perfil (todas tus redes)', fondo: 'claro' },
      { url: portadaArch.url, alt: `Portada de ${nombre}`, pie: 'Portada horizontal (Facebook / LinkedIn)', fondo: 'claro' },
    ],
  });

  for (const p of perfilesSaneados) {
    vista.push({
      tipo: 'campos',
      titulo: `Perfil listo para ${p.red}`,
      campos: [
        { etiqueta: 'Nombre visible', valor: p.nombreVisible, copiable: true },
        { etiqueta: 'Categoría', valor: p.categoria, copiable: true },
        { etiqueta: `Biografía (${p.biografia.length} caracteres)`, valor: p.biografia, copiable: true },
        { etiqueta: 'Enlace en perfil', valor: textoEnlace, copiable: Boolean(destino) },
        { etiqueta: 'Botón de acción', valor: p.botonAccion, copiable: false },
      ],
    });
  }

  vista.push({
    tipo: 'pasos',
    titulo: 'Cómo dejarlos iguales hoy',
    pasos: [
      {
        titulo: 'Pon la misma foto de perfil en todas tus redes',
        detalle: 'Así la gente te reconoce en un segundo aunque te encuentre en otra red.',
      },
      {
        titulo: 'Copia y pega cada biografía y agrega tu enlace',
        detalle: 'Asegúrate de activar el botón de WhatsApp o mensaje para que te escriban en un toque.',
      },
    ],
  });

  const archivos: ArchivoRef[] = [fotoPerfil, portadaArch, archivoTxt];

  await ctx.avance('Tus perfiles están listos', 1);

  return {
    titulo: 'Tus perfiles listos',
    contenido: { ...dato, perfiles: perfilesSaneados, enlace: destino?.url ?? null },
    vista,
    archivos,
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    inspeccion: {
      rubrica:
        'Biografías dentro del límite de cada red, foto de perfil y portada con la marca del negocio, enlace confirmado (sin inventar URLs) y cero datos inventados.',
    },
  };
};
