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
  unirListaEs,
  urlPrincipalNegocio,
} from './comun';
import { avisoDeCambios, direccionParaGuardar, direccionVisual, disenoPara } from './direccion';
import { estiloDeImagenes, ilustracionDelGiro } from './estilo';
import { componerImagenMarca, crearFotoPerfilMarca, crearMiniaturaMarca } from './imagenes';
import { categoriaGoogleSugerida, datosBase, invitacionCorta, normalizar, ofertaBreve, telefonoDelDueno, yaDiceConQuien } from './negocio';
import { AVISO_RESPALDO, generarConRespaldo, limpiarTexto, recortarFrase } from './seguro';

const EsquemaPerfiles = z.object({
  portadaTitulo: z
    .string()
    .describe('Máximo 40 caracteres: qué haces y dónde ("Arreglo de bicicletas en Puebla"). Sin el nombre del negocio: la portada ya lo lleva.'),
  portadaSubtitulo: z.string().describe('Máximo 80 caracteres: el eslogan o lo que ofreces, sin repetir el título ni inventar datos.'),
  perfiles: z
    .array(
      z.object({
        red: z.string(),
        nombreVisible: z.string().describe('Máximo 60 caracteres; siempre con el nombre real del negocio.'),
        categoria: z.string().describe('La categoría que conviene elegir en esa red, máximo 50 caracteres.'),
        biografia: z.string().describe('Dentro del límite de la red. Puedes usar saltos de renglón.'),
        botonAccion: z.string().describe('Máximo 40 caracteres.'),
      }),
    )
    .describe('Uno por cada red pedida, en el mismo orden.'),
});

type DatoPerfiles = z.infer<typeof EsquemaPerfiles>;

/**
 * Título de la portada: qué haces y dónde, en 40 caracteres o menos ("Arreglo de bicicletas en Puebla").
 * Sin nombre, la portada ya lleva el provisional (lo que vende): el título invita a pedir ("Haz tu pedido…").
 */
function tituloPortada(base: ReturnType<typeof datosBase>): string {
  if (!base.tieneNombre) return invitacionCorta(base);
  const completo = `${base.ofertaTitulo}${base.enCiudad}`;
  if (completo.length <= 40) return completo;
  const breve = `${ofertaBreve(base, 40 - base.enCiudad.length)}${base.enCiudad}`;
  return breve.length <= 40 && breve.length > base.enCiudad.length + 6 ? breve : ofertaBreve(base, 40);
}

/** Subtítulo de la portada: su eslogan, o lo que ofrece, o cómo pedir; nunca un dato inventado. */
function subtituloPortada(base: ReturnType<typeof datosBase>): string {
  const eslogan = base.eslogan?.replace(/\.+$/, '').trim() ?? '';
  if (eslogan && eslogan.length <= 80) return eslogan;
  const titulo = normalizar(`${base.ofertaTitulo}${base.enCiudad}`);
  const productos = base.productos.filter((p) => !titulo.includes(normalizar(p))).slice(0, 3);
  if (productos.length >= 2) {
    const lista = unirListaEs(productos.map((p, i) => (i === 0 ? p : p.charAt(0).toLowerCase() + p.slice(1))));
    if (lista.length <= 80) return lista;
  }
  return recortarFrase(base.vocab.pasos[0], 80);
}

/** true si el título de la portada repite el nombre del negocio (la plantilla ya lo pone). */
function repiteNombre(titulo: string, base: ReturnType<typeof datosBase>): boolean {
  if (!base.tieneNombre) return false;
  const n = normalizar(base.nombre);
  return n.length >= 3 && normalizar(titulo).includes(n);
}

function limiteBioRed(red: string): number {
  const r = red.toLowerCase();
  if (r.includes('tiktok')) return 80;
  if (r.includes('instagram')) return 150;
  if (/\bx\b|twitter/.test(r)) return 160;
  if (r.includes('whatsapp')) return 250;
  return 255;
}

/** Limpia una biografía respetando renglones y el límite de la red, sin cortar a media palabra. */
function bioDentroDelLimite(texto: string, lim: number): string {
  let renglones = texto
    .split(/\n+/)
    .map((r) => limpiarTexto(r))
    .filter(Boolean);
  const largo = () => renglones.join('\n').length;
  while (renglones.length > 2 && largo() > lim) renglones.splice(renglones.length - 2, 1);
  if (largo() <= lim) return renglones.join('\n');
  return recortarFrase(renglones.join(' '), lim);
}

function construirSimulado(ctx: ContextoConstruccion): DatoPerfiles {
  const base = datosBase(ctx);
  const redes = redesElegidasDelNegocio(ctx).slice(0, 4);
  const wa = Boolean(enlaceWhatsapp(ctx));
  const destino = urlPrincipalNegocio(ctx);
  const pagina = destino && destino.origen !== 'whatsapp';
  const { categoria } = categoriaGoogleSugerida(ctx, base);
  const eslogan = ctx.kit.eslogan?.trim().replace(/\.+$/, '') || '';
  const queHaces = `${base.ofertaTitulo}${base.enCiudad}`.length <= 64 ? `${base.ofertaTitulo}${base.enCiudad}` : `${ofertaBreve(base, 40)}${base.enCiudad}`;
  const queHacesCorto = `${ofertaBreve(base, 34)}${base.enCiudad}`;
  const ofertaNombre = ofertaBreve(base, 26);
  const productos = base.productos.filter((p) => p.toLowerCase() !== base.oferta.toLowerCase()).slice(0, 3);
  const ctaCorta = wa ? 'Escríbenos por WhatsApp 👇' : pagina ? 'Más información en el enlace 👇' : 'Mándanos mensaje directo';

  return {
    // La plantilla ya pone el nombre (o el logo) en la portada: el título dice qué haces y dónde.
    portadaTitulo: tituloPortada(base),
    portadaSubtitulo: subtituloPortada(base),
    perfiles: redes.map((red) => {
      const r = red.toLowerCase();
      const lim = limiteBioRed(red);
      let biografia: string;
      if (lim <= 85) {
        biografia = `${queHacesCorto} · ${wa ? 'WhatsApp 👇' : 'Escríbenos 👇'}`;
      } else if (lim <= 160) {
        biografia = [queHaces, eslogan || (productos.length ? unirListaEs(productos) : ''), ctaCorta].filter(Boolean).join('\n');
      } else {
        biografia = [
          `${queHaces}.`,
          productos.length ? `Hacemos ${unirListaEs(productos.map((p) => p.toLowerCase()))}.` : '',
          // "Maquila de playeras para marcas" ya dice con quién trabaja: no se repite "Trabajamos con marcas y empresas".
          base.esEmpresas && !yaDiceConQuien(queHaces, base.vocab.publico) ? `Trabajamos con ${base.vocab.publico}.` : '',
          eslogan ? `${eslogan}.` : '',
          `${base.contacto.llamada}.`,
        ]
          .filter(Boolean)
          .join(' ');
      }
      // Sin nombre, el provisional ya es lo que vende: no se repite ("Tamales ricos · Tamales ricos").
      const nombreBuscable =
        base.tieneNombre && /instagram|tiktok/.test(r) && `${base.nombre} · ${ofertaNombre}`.length <= 60 && !normalizar(base.nombre).includes(normalizar(ofertaNombre));
      return {
        red,
        nombreVisible: nombreBuscable ? `${base.nombre} · ${ofertaNombre.charAt(0).toUpperCase()}${ofertaNombre.slice(1)}` : base.nombre,
        categoria,
        biografia: bioDentroDelLimite(biografia, lim),
        botonAccion: wa ? 'Enviar mensaje de WhatsApp' : /linkedin/.test(r) ? 'Visitar sitio web' : 'Enviar mensaje',
      };
    }),
  };
}

function traeDatoInventado(texto: string, ctx: ContextoConstruccion): boolean {
  if (/\$\s?\d|\d+\s?(pesos|mxn)\b|%/i.test(texto)) return true;
  if (!ctx.negocio.perfil.horario && /\b\d{1,2}(:\d{2})?\s?(a\.?\s?m\.?|p\.?\s?m\.?|hrs?)\b/i.test(texto)) return true;
  const tel = telefonoDelDueno(ctx)?.diez ?? '';
  for (const m of texto.matchAll(/(?:\d[\s-]?){8,}/g)) {
    const dig = m[0].replace(/\D/g, '');
    if (!tel || !(tel.endsWith(dig.slice(-10)) || dig.endsWith(tel))) return true;
  }
  return /sin compromiso|el mejor|n[uú]mero 1|garantiza|a[nñ]os de experiencia|env[ií]os? gratis/i.test(texto);
}

export const construirPerfilesRedes: Constructora = async (ctx) => {
  await ctx.avance('Redactando tus perfiles de redes…', 0.2);

  const nombre = nombreNegocio(ctx);
  const redes = redesElegidasDelNegocio(ctx).slice(0, 4);
  const destino = urlPrincipalNegocio(ctx);
  const base = datosBase(ctx);

  const sistema = `Eres la hormiguita especialista en Redes Sociales de DeskANT.
Tu tarea: dejar listos para copiar y pegar los perfiles de estas redes: ${redes.join(', ')}.

Datos ya limpios que debes respetar:
- Nombre: ${base.tieneNombre ? base.nombre : `todavía no tiene nombre; mientras, en el nombre visible usa «${base.nombre}» tal cual (es lo que vende) y en las biografías no lo presentes como marca ni inventes otro`}
- Qué ofrece: ${base.oferta}${base.ciudad ? `\n- Ciudad: ${base.ciudad}` : ''}
- Cómo contactar: ${base.contacto.llamada}${enlaceWhatsapp(ctx) ? '' : ' (no tiene WhatsApp: no lo menciones)'}

Reglas:
- Respeta los límites reales de biografía:
  - Instagram: máximo 150 caracteres (2 o 3 renglones cortos: qué haces y dónde, algo que te distinga y cómo escribirte).
  - TikTok: máximo 80 caracteres (súper directa).
  - Facebook / WhatsApp Business / LinkedIn: máximo 250 caracteres.
- Nombre visible: el nombre real; en Instagram y TikTok puedes sumar qué haces para que te encuentren ("Nombre · Qué haces").
- Prepara también un título y subtítulo breves para la imagen de portada horizontal (Facebook / LinkedIn / YouTube). La portada ya lleva el nombre (o el logo): el título dice qué haces y dónde, sin repetir el nombre.
- CERO horarios, precios, teléfonos, descuentos o promesas inventadas. Nada de "sin compromiso" ni "el mejor".

${REGLAS_COMUNES_F}`;

  const entrada = construirResumenDatos(
    ctx,
    `Redes para preparar perfil: ${redes.join(', ')}.\nEnlace disponible para poner en biografía: ${destino ? `${destino.etiqueta} (${destino.url})` : 'Ninguno todavía (indicar que agreguen su página o WhatsApp al tenerlo)'}.`,
  );

  const respaldo = construirSimulado(ctx);
  const ia = await generarConRespaldo(ctx, {
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaPerfiles,
    esfuerzo: 'low',
    maxTokens: 4000,
    etiqueta: 'construir:perfiles_redes',
    reservaMs: 25_000,
    maxMs: 80_000,
    respaldo: () => respaldo,
  });

  const perfilesIA = Array.isArray(ia.dato.perfiles) ? ia.dato.perfiles : [];
  const nombreNorm = base.nombre.toLowerCase();
  const dato: DatoPerfiles = {
    portadaTitulo: (() => {
      const t = limpiarTexto(ia.dato.portadaTitulo ?? '').replace(/[.]+$/, '');
      return t.length >= 6 && t.length <= 44 && !repiteNombre(t, base) && !traeDatoInventado(t, ctx) ? t : respaldo.portadaTitulo;
    })(),
    portadaSubtitulo: (() => {
      const t = limpiarTexto(ia.dato.portadaSubtitulo ?? '');
      const titulo = normalizar(ia.dato.portadaTitulo ?? '');
      return t.length >= 6 && t.length <= 96 && normalizar(t) !== titulo && !traeDatoInventado(t, ctx) ? t : respaldo.portadaSubtitulo;
    })(),
    perfiles: respaldo.perfiles.map((r) => {
      const p = perfilesIA.find((x) => (x.red ?? '').toLowerCase().includes(r.red.toLowerCase().split(' ')[0]));
      if (!p) return r;
      const lim = limiteBioRed(r.red);
      const bio = bioDentroDelLimite(p.biografia ?? '', lim);
      const nombreVisible = limpiarTexto(p.nombreVisible ?? '');
      const categoria = limpiarTexto(p.categoria ?? '');
      const boton = limpiarTexto(p.botonAccion ?? '');
      return {
        red: r.red,
        nombreVisible: nombreVisible.toLowerCase().includes(nombreNorm) && nombreVisible.length <= 64 ? nombreVisible : r.nombreVisible,
        categoria: categoria.length >= 3 && categoria.length <= 60 ? categoria : r.categoria,
        biografia: bio.length >= 15 && !traeDatoInventado(bio, ctx) && (enlaceWhatsapp(ctx) || !/whats/i.test(bio)) ? bio : r.biografia,
        botonAccion: boton.length >= 3 && boton.length <= 44 && (enlaceWhatsapp(ctx) || !/whats/i.test(boton)) ? boton : r.botonAccion,
      };
    }),
  };

  await ctx.avance('Diseñando tu foto de perfil y portada…', 0.55);

  // La portada respeta el estilo que el dueño ya eligió en otra solución (§5); sin elegir, su foto si hay.
  const fotosReales = await cargarFotosReales(ctx, 1);
  const preferido = estiloDeImagenes(ctx, fotosReales.length > 0);
  const usar = preferido.elegido ? preferido.estilo : fotosReales.length ? 'fotos' : 'colores';
  const fondoPortada = usar === 'fotos' ? (fotosReales[0] ?? null) : usar === 'ilustraciones' ? await ilustracionDelGiro(ctx, 0) : null;
  const fotoPortada = fondoPortada?.bytes ?? null;
  const mimePortada = fondoPortada?.mime;
  const usoAmbientacion = false;

  // Dirección visual (F6): colores y letras con lo que pidió al rehacer; la portada cambia de variante por negocio y versión.
  const direccion = direccionVisual(ctx, 'perfiles');
  const disenoPortada = disenoPara([fotoPortada ? 'foto_franja' : 'promocion'], direccion, 0);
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
    return crearFotoPerfilMarca({ ...ctx, kit: direccion.kit }, 'foto-perfil-redes.png');
  };

  const [fotoPerfil, portadaCompuesta] = await Promise.all([
    obtenerFotoPerfil(),
    componerImagenMarca({
      formato: 'portada',
      plantilla: disenoPortada.plantilla,
      kit: direccion.kit,
      titulo: dato.portadaTitulo,
      texto: dato.portadaSubtitulo,
      llamada: base.contacto.corta,
      foto: fotoPortada,
      fotoMime: mimePortada,
      variante: disenoPortada.variante,
      salida: fotoPortada ? 'jpeg' : 'png',
    }),
  ]);

  const portadaArch = await ctx.archivos.guardar({
    nombre: `portada-redes.${portadaCompuesta.mime === 'image/jpeg' ? 'jpg' : 'png'}`,
    mime: portadaCompuesta.mime,
    bytes: portadaCompuesta.bytes,
    origen: 'generado',
  });

  const perfilesSaneados = dato.perfiles;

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

  // Lo visual primero (vuelta del dueño): su foto y su portada arriba; los avisos, abajo.
  const vista: BloqueVista[] = [];
  vista.push({
    tipo: 'galeria',
    titulo: 'Tu foto de perfil y tu portada',
    imagenes: [
      { url: fotoPerfil.url, alt: `Foto de perfil de ${nombre}`, pie: 'Foto de perfil (todas tus redes)', fondo: 'claro' },
      { url: portadaArch.url, alt: `Portada de ${nombre}`, pie: 'Portada horizontal (Facebook / LinkedIn)', fondo: 'claro' },
    ],
  });
  if (ia.fallo) vista.push({ tipo: 'aviso', tono: 'info', texto: AVISO_RESPALDO });
  const cambiosImagen = avisoDeCambios(direccion);
  if (cambiosImagen) vista.push({ tipo: 'aviso', tono: 'info', texto: cambiosImagen });
  // Si eligió "Solo mis colores" a propósito, no se le insiste con fotos.
  if (!fotoPortada && !(preferido.elegido && usar === 'colores')) {
    vista.push({
      tipo: 'aviso',
      tono: 'info',
      texto: 'La portada la armé con tus colores. Si me pasas una foto de tu trabajo o de tu lugar, la pongo de fondo.',
    });
  }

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
    contenido: { ...dato, perfiles: perfilesSaneados, enlace: destino?.url ?? null, usoAmbientacion, deIA: ia.deIA, direccion: direccionParaGuardar(direccion) },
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
