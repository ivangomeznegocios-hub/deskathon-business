/**
 * Constructora P1 (versión reducida): `anuncios`
 * 2–3 anuncios listos con imagen de marca, titular, texto, botón, público y presupuesto
 * sugeridos. NUNCA paga ni lanza nada por su cuenta.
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
  truncar,
  urlPrincipalNegocio,
} from '../redes/comun';
import { componerImagenMarca, crearMiniaturaMarca, obtenerArteSeguro } from '../redes/imagenes';

const EsquemaAnuncios = z.object({
  resumen: z.string().min(15).max(320),
  anuncios: z
    .array(
      z.object({
        plataforma: z.string().min(3).max(50),
        necesitaImagen: z.boolean(),
        etiquetaImagen: z.string().min(2).max(26),
        tituloImagen: z.string().min(4).max(52),
        subtituloImagen: z.string().min(6).max(95),
        titular: z.string().min(5).max(75),
        texto: z.string().min(20).max(320),
        boton: z.string().min(3).max(32),
        publico: z.string().min(12).max(200),
        presupuesto: z.string().min(8).max(120),
      }),
    )
    .min(2)
    .max(3),
});

type DatoAnuncios = z.infer<typeof EsquemaAnuncios>;

function construirSimulado(ctx: ContextoConstruccion): DatoAnuncios {
  const nombre = nombreNegocio(ctx);
  const ciudad = ctx.negocio.ciudad?.trim() || 'tu ciudad';
  const productos = ctx.negocio.perfil.productos ?? [];
  const p1 = productos[0]?.nombre ?? ctx.negocio.perfil.queVende ?? ctx.negocio.giro ?? 'nuestro servicio';
  const p2 = productos[1]?.nombre ?? p1;
  const esEmpresas = ctx.negocio.cliente === 'empresas';
  const tieneWa = Boolean(enlaceWhatsapp(ctx));
  const botonContacto = tieneWa ? 'Enviar mensaje de WhatsApp' : 'Más información';

  const pubPerfil = ctx.negocio.perfil.publico?.trim();
  const yaMencionaCiudad = Boolean(pubPerfil && pubPerfil.toLowerCase().includes(ciudad.toLowerCase()));
  const publicoBase = esEmpresas
    ? `Dueños de negocio y encargados de compras de 28 a 55 años en ${ciudad} y alrededores`
    : pubPerfil
      ? `${pubPerfil}${yaMencionaCiudad ? ' y alrededores' : ` en ${ciudad} y alrededores`} (24 a 50 años)`
      : `Personas de 24 a 50 años en ${ciudad} interesadas en ${p1.toLowerCase()}`;

  return {
    resumen: `Te preparamos 3 anuncios sencillos para arrancar con poco presupuesto y probar qué mensaje te trae más mensajes reales en ${nombre}.`,
    anuncios: [
      {
        plataforma: 'Instagram y Facebook',
        necesitaImagen: true,
        etiquetaImagen: 'Cotiza hoy',
        tituloImagen: truncar(`${p1} a tu medida`, 44),
        subtituloImagen: truncar(`Atendemos en ${ciudad}. Escríbenos y cotiza rápido.`, 88),
        titular: truncar(`${p1} en ${ciudad} · ${nombre}`, 65),
        texto: `¿Buscas ${p1.toLowerCase()} en ${ciudad}? En ${nombre} lo hacemos a tu medida, con atención directa de principio a fin. Toca el botón y platícanos tu idea para cotizar sin compromiso.`,
        boton: botonContacto,
        publico: publicoBase,
        presupuesto: '$60 a $100 MXN al día durante 7 días (sugerido para probar)',
      },
      {
        plataforma: 'Instagram y Facebook',
        necesitaImagen: true,
        etiquetaImagen: 'Conócenos',
        tituloImagen: truncar(`Así trabajamos ${p2.toLowerCase()}`, 44),
        subtituloImagen: truncar(`Calidad y trato directo en ${nombre}.`, 88),
        titular: truncar(`Cotiza ${p2.toLowerCase()} en minutos`, 65),
        texto: `Ahorra vueltas y resuelve tu pedido en un solo lugar. En ${nombre} te orientamos paso a paso para elegir la mejor opción de ${p2.toLowerCase()}. Escríbenos hoy.`,
        boton: botonContacto,
        publico: publicoBase,
        presupuesto: '$60 a $100 MXN al día durante 7 días (sugerido para probar)',
      },
      {
        plataforma: 'Búsqueda en Google',
        necesitaImagen: false,
        etiquetaImagen: 'Google',
        tituloImagen: truncar(`${nombre} · ${p1}`, 44),
        subtituloImagen: truncar(`Cotiza rápido en ${ciudad}`, 88),
        titular: truncar(`${p1} en ${ciudad} | ${nombre}`, 65),
        texto: `Atención directa para ${p1.toLowerCase()}${productos[1] ? ` y ${p2.toLowerCase()}` : ''} en ${ciudad}. Pide tu cotización hoy mismo sin compromiso.`,
        boton: tieneWa ? 'Escribir por WhatsApp' : 'Ver página',
        publico: `Personas en ${ciudad} que buscan "${p1.toLowerCase()} en ${ciudad}" o "${nombre}" en Google`,
        presupuesto: '$80 a $120 MXN al día durante 7 días (sugerido para probar)',
      },
    ],
  };
}

export const construirAnuncios: Constructora = async (ctx) => {
  await ctx.avance('Preparando tus anuncios sugeridos…', 0.2);

  const nombre = nombreNegocio(ctx);
  const destino = urlPrincipalNegocio(ctx);

  const sistema = `Eres la hormiguita de Publicidad de DeskANT.
Tu tarea: crear de 2 a 3 anuncios sencillos y listos para usar (versión práctica para un dueño que nunca ha pagado anuncios), eligiendo 1 o 2 plataformas que de verdad le convengan a este negocio (por ejemplo Instagram y Facebook, y Búsqueda en Google si la gente busca su servicio ahí).

Reglas estrictas:
- Cada anuncio lleva: plataforma, titular claro y atractivo, texto breve en español de México de tú, botón sugerido, público descrito en palabras sencillas (ubicación, edades, intereses reales) y presupuesto modesto sugerido en pesos mexicanos (ej. "$60 a $100 MXN al día durante 7 días").
- NUNCA inventes promociones, descuentos ("20% off", "envío gratis"), precios ni garantías de resultados.
- CERO tecnicismos ("ROAS", "CPC", "pixel", "retargeting", "funnel", "conversiones", "CTR", "segmentación lookalike").
- Si es anuncio de Instagram/Facebook, pon necesitaImagen: true y textos muy cortos para la imagen. Si es solo texto en Búsqueda de Google, pon necesitaImagen: false.

${REGLAS_COMUNES_F}`;

  const entrada = construirResumenDatos(
    ctx,
    `Destino disponible para recibir gente de los anuncios: ${destino ? `${destino.etiqueta} (${destino.url})` : 'Mensajes directos en redes (aún sin página publicada)'}.`,
  );

  const { dato } = await ctx.ia.generarEstructurado({
    rol: 'constructora',
    sistema,
    entrada,
    esquema: EsquemaAnuncios,
    limite: Math.max(Date.now() + 15_000, ctx.limite - 20_000),
    etiqueta: 'construir:anuncios',
    simulado: () => construirSimulado(ctx),
  });

  await ctx.avance('Diseñando las imágenes de tus anuncios…', 0.55);

  const fotosReales = await cargarFotosReales(ctx, 3);
  const giroArte = ctx.negocio.giro || ctx.negocio.perfil.queVende || '';
  let usoAmbientacion = false;

  const imagenesAnuncios = await Promise.all(
    dato.anuncios.map(async (an, i) => {
      if (!an.necesitaImagen) return null;

      let foto: Uint8Array | null = null;
      let fotoMime: string | undefined;
      if (fotosReales[i]) {
        foto = fotosReales[i].bytes;
        fotoMime = fotosReales[i].mime;
      } else if (giroArte) {
        const arte = await obtenerArteSeguro(giroArte, i);
        if (arte) {
          foto = arte.bytes;
          fotoMime = arte.mime;
          usoAmbientacion = true;
        }
      }

      const comp = await componerImagenMarca({
        formato: 'cuadrado',
        plantilla: i % 2 === 0 ? 'promocion' : 'foto_franja',
        kit: ctx.kit,
        titulo: an.tituloImagen,
        texto: an.subtituloImagen,
        etiqueta: an.etiquetaImagen,
        llamada: an.boton,
        foto,
        fotoMime,
        variante: i,
        salida: foto ? 'jpeg' : 'png',
      });

      const ext = comp.mime === 'image/jpeg' ? 'jpg' : 'png';
      return ctx.archivos.guardar({
        nombre: `anuncio-0${i + 1}.${ext}`,
        mime: comp.mime,
        bytes: comp.bytes,
        origen: 'generado',
      });
    }),
  );

  await ctx.avance('Armando tu guía de anuncios…', 0.85);

  const txt = [
    `ANUNCIOS LISTOS PARA PROBAR — ${nombre.toUpperCase()}`,
    '='.repeat(56),
    '',
    'IMPORTANTE: Ningún anuncio se paga ni se publica solo. Tú decides si lo lanzas, cuándo y cuánto invertir.',
    '',
    dato.resumen,
    '',
    ...dato.anuncios.flatMap((an, i) => {
      const img = imagenesAnuncios[i];
      return [
        `--- ANUNCIO ${i + 1} (${an.plataforma}) ---`,
        ...(img ? [`Imagen: ${img.nombre}`] : ['Formato: Anuncio de solo texto']),
        `Titular: ${an.titular}`,
        `Texto: ${an.texto}`,
        `Botón sugerido: ${an.boton}`,
        `Público sugerido: ${an.publico}`,
        `Presupuesto sugerido: ${an.presupuesto}`,
        '',
      ];
    }),
  ].join('\n');

  const [archivoTxt, miniatura] = await Promise.all([
    guardarArchivoTexto(ctx, 'anuncios-listos.txt', txt),
    crearMiniaturaMarca(ctx, 'miniatura-anuncios.png', 'Publicidad', `${dato.anuncios.length} anuncios listos`),
  ]);

  const archivos: ArchivoRef[] = [
    ...imagenesAnuncios.filter((x): x is ArchivoRef => Boolean(x)),
    archivoTxt,
  ];

  const vista: BloqueVista[] = [
    {
      tipo: 'aviso',
      tono: 'info',
      texto:
        'Ningún anuncio se paga ni se publica solo. Aquí tienes el texto, la imagen, el público y un presupuesto sugerido para que tú decidas si los lanzas y con cuánto.',
    },
  ];

  if (usoAmbientacion) {
    vista.push({
      tipo: 'aviso',
      tono: 'info',
      texto: 'Estas imágenes son de ambientación; cámbialas por fotos tuyas cuando quieras: súbelas aquí en el chat.',
    });
  }

  for (let i = 0; i < dato.anuncios.length; i++) {
    const an = dato.anuncios[i];
    const img = imagenesAnuncios[i];
    vista.push({
      tipo: 'anuncio',
      plataforma: an.plataforma,
      imagenUrl: img?.url,
      titular: an.titular,
      texto: an.texto,
      boton: an.boton,
      publico: an.publico,
      presupuesto: an.presupuesto,
    });
  }

  vista.push({
    tipo: 'pasos',
    titulo: 'Cómo probar tu primer anuncio sin gastar de más',
    pasos: [
      {
        titulo: 'Empieza con un solo anuncio durante 7 días',
        detalle: 'Pon un tope diario bajo (el que te haga sentir cómodo) y revisa cuántos mensajes reales recibes.',
      },
      {
        titulo: 'Asegúrate de responder rápido los mensajes',
        detalle: 'Un anuncio funciona mucho mejor cuando contestas en menos de 15 minutos a quien te escribe.',
      },
      {
        titulo: 'Lánzalo directo desde tu cuenta de Meta o Google',
        detalle: 'Copia el titular, texto, público e imagen que te dejamos aquí arriba.',
        enlace: { texto: 'Ir a anuncios de Meta', url: 'https://business.facebook.com/' },
      },
    ],
  });

  await ctx.avance('Tus anuncios sugeridos están listos', 1);

  return {
    titulo: 'Tus anuncios listos',
    contenido: { ...dato, usoAmbientacion },
    vista,
    archivos,
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    inspeccion: {
      rubrica:
        'Incluye 2–3 anuncios concretos con titular, texto, público sencillo y presupuesto sugerido en MXN, aviso claro de que nada se paga ni lanza solo, cero descuentos/precios inventados y cero tecnicismos.',
    },
  };
};
