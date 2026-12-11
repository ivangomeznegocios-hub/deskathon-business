/**
 * Constructora P0 · Paleta y tipografías (`paleta`, carril E).
 * Propone 5 colores con contraste verificado por código + 2 tipografías del catálogo,
 * entrega tablero visual PNG y muestra compuesta, y actualiza `kit.colores` y `kit.tipografias`.
 */
import { z } from 'zod';
import { imagen } from '../../ia/tipos';
import {
  asegurarContraste,
  contraste,
  hexARgba,
  normalizarHex,
  oscurecer,
  sanearColoresKit,
  textoSobre,
} from '../../render/color';
import {
  FAMILIAS_CATALOGO,
  FAMILIAS_CUERPO,
  FUENTES,
  parTipograficoPorGiro,
  resolverFuente,
  resolverFuenteCuerpo,
} from '../../render/fuentes';
import { motorPlantillas } from '../../render';
import { renderizarArbolSatori, satoriDiv } from '../../render/plantillas';
import type { Constructora, ContextoConstruccion, KitMarca, ResultadoConstruccion } from '../../tipos';
import {
  REGLAS_MARCA_COMUNES,
  coloresDetectados,
  guardarMiniaturaMarca,
  nombreNegocio,
  resumenNegocioConfirmado,
} from './apoyo';

const EsquemaColor = z.object({
  nombre: z.string().min(2).max(40),
  hex: z.string().min(4).max(12),
  uso: z.string().min(4).max(90),
});

const EsquemaPaleta = z.object({
  primario: EsquemaColor,
  secundario: EsquemaColor,
  acento: EsquemaColor,
  fondo: EsquemaColor,
  texto: EsquemaColor,
  tipografias: z.object({
    titulos: z.string(),
    cuerpo: z.string(),
    muestraTitulo: z.string().min(4).max(80),
    muestraCuerpo: z.string().min(10).max(140),
  }),
  estiloVisual: z.string().min(3).max(60),
  porque: z.string().min(15).max(320),
});

type PropuestaPaleta = z.infer<typeof EsquemaPaleta>;

function propuestaSimulada(ctx: ContextoConstruccion): PropuestaPaleta {
  const nombre = nombreNegocio(ctx);
  const giro = (ctx.negocio.giro ?? ctx.negocio.frase ?? '').toLowerCase();
  const instr = (ctx.instruccion ?? '').toLowerCase();
  const par = parTipograficoPorGiro(ctx.negocio.giro ?? ctx.negocio.frase);

  // Paleta base por giro (con variación si el dueño pidió otro tono al rehacer)
  let paleta = {
    primario: { nombre: 'Azul Confianza', hex: '#1F4E79', uso: 'Color principal: botones, títulos y acentos de marca' },
    secundario: { nombre: 'Azul Profundo', hex: '#13293D', uso: 'Fondos elegantes, encabezados y contraste' },
    acento: { nombre: 'Ámbar Cálido', hex: '#D97706', uso: 'Llamados a la acción y detalles que destacan' },
    fondo: { nombre: 'Marfil Limpio', hex: '#FFFDF8', uso: 'Fondo general de tu página y materiales' },
    texto: { nombre: 'Carbón Suave', hex: '#1F1D1E', uso: 'Textos largos con lectura cómoda' },
    estiloVisual: 'editorial limpio y cercano',
  };

  if (/pastel|repost|panad|postre|dulce|boda/.test(giro)) {
    paleta = {
      primario: { nombre: 'Rosa Frambuesa', hex: '#D9467A', uso: 'Color principal: botones, títulos y detalles de marca' },
      secundario: { nombre: 'Vino Ciruela', hex: '#5B1A3A', uso: 'Fondos elegantes, encabezados y portadas' },
      acento: { nombre: 'Dorado Champagne', hex: '#C9973F', uso: 'Acentos especiales, sellos y líneas finas' },
      fondo: { nombre: 'Crema Vainilla', hex: '#FFF6EF', uso: 'Fondo suave y cálido para página y tarjetas' },
      texto: { nombre: 'Cacao Oscuro', hex: '#341322', uso: 'Textos claros y fáciles de leer' },
      estiloVisual: 'fotografía cálida y artesanal',
    };
  } else if (/cafe|restaur|taco|comida|cocin/.test(giro)) {
    paleta = {
      primario: { nombre: 'Terracota Tostado', hex: '#B84A27', uso: 'Color principal: apetitoso, cálido y memorable' },
      secundario: { nombre: 'Espresso Oscuro', hex: '#2E1E17', uso: 'Encabezados, menús y fondos con carácter' },
      acento: { nombre: 'Miel Dorada', hex: '#D99330', uso: 'Etiquetas, promociones y botones destacados' },
      fondo: { nombre: 'Lino Crema', hex: '#FAF4EC', uso: 'Fondo limpio y acogedor' },
      texto: { nombre: 'Tinta Café', hex: '#241914', uso: 'Textos con alto contraste' },
      estiloVisual: 'fotografía cálida y natural',
    };
  } else if (/salud|dental|medic|bienest|yoga|estet|spa/.test(giro)) {
    paleta = {
      primario: { nombre: 'Verde Salvia', hex: '#2B7A63', uso: 'Color principal: transmite calma y confianza' },
      secundario: { nombre: 'Bosque Profundo', hex: '#163D34', uso: 'Títulos destacados y tarjetas de contraste' },
      acento: { nombre: 'Arena Dorada', hex: '#C88D48', uso: 'Detalles cálidos y botones secundarios' },
      fondo: { nombre: 'Blanco Menta', hex: '#F6FAF8', uso: 'Fondo limpio y sereno' },
      texto: { nombre: 'Grafito', hex: '#1B2A26', uso: 'Textos cómodos y nítidos' },
      estiloVisual: 'limpio, luminoso y natural',
    };
  } else if (/taller|manuf|maquil|mecanic|herrer|industr|barber/.test(giro)) {
    paleta = {
      primario: { nombre: 'Acero Oscuro', hex: '#1E3A5F', uso: 'Color principal: sólido y profesional' },
      secundario: { nombre: 'Hierro Profundo', hex: '#111827', uso: 'Fondos firmes y portadas' },
      acento: { nombre: 'Cobre Industrial', hex: '#D97724', uso: 'Botones, avisos y acentos de energía' },
      fondo: { nombre: 'Gris Claro', hex: '#F7F8FA', uso: 'Fondo ordenado y limpio' },
      texto: { nombre: 'Tinta Oscura', hex: '#14171F', uso: 'Textos de máxima claridad' },
      estiloVisual: 'fotografía directa y precisa',
    };
  }

  // Respeta instrucciones explícitas en "Hazlo de nuevo"
  if (/rosa|fucsia|coral/.test(instr)) {
    paleta.primario = { nombre: 'Rosa Intenso', hex: '#E11D74', uso: 'Color principal vibrante elegido por ti' };
    paleta.secundario = { nombre: 'Ciruela', hex: '#500E33', uso: 'Contraste elegante y profundidad' };
  } else if (/azul|serio|corporativ/.test(instr)) {
    paleta.primario = { nombre: 'Azul Marino', hex: '#1D4ED8', uso: 'Color principal serio y confiable' };
    paleta.secundario = { nombre: 'Azul Noche', hex: '#0F172A', uso: 'Fondos formales y encabezados' };
  } else if (/verde|natural|organ/.test(instr)) {
    paleta.primario = { nombre: 'Verde Esmeralda', hex: '#15803D', uso: 'Color principal fresco y natural' };
    paleta.secundario = { nombre: 'Pino Oscuro', hex: '#143326', uso: 'Fondos con presencia y serenidad' };
  } else if (/morado|lila|violeta/.test(instr)) {
    paleta.primario = { nombre: 'Violeta Marca', hex: '#7C3AED', uso: 'Color principal creativo y moderno' };
    paleta.secundario = { nombre: 'Uva Profundo', hex: '#2E1065', uso: 'Contraste y elegancia' };
  } else if (/negro|oscuro|elegante|dorado/.test(instr)) {
    paleta.primario = { nombre: 'Ónix Elegante', hex: '#1F1F24', uso: 'Color principal sobrio y sofisticado' };
    paleta.secundario = { nombre: 'Carbón', hex: '#111114', uso: 'Fondos con presencia' };
    paleta.acento = { nombre: 'Oro Viejo', hex: '#C6923A', uso: 'Detalles luminosos y botones' };
  }

  const detectados = coloresDetectados(ctx);
  if (detectados.length > 0 && !instr && ctx.version === 1) {
    paleta.primario.hex = detectados[0];
  }

  let titulos = par.titulos;
  let cuerpo = par.cuerpo;
  if (/modern|limpi|sin patin|sans/.test(instr)) {
    titulos = 'Poppins';
    cuerpo = 'Plus Jakarta Sans';
  } else if (/elegante|cl[aá]sic|serif/.test(instr)) {
    titulos = 'Playfair Display';
    cuerpo = 'Lora';
  }

  return {
    ...paleta,
    tipografias: {
      titulos,
      cuerpo,
      muestraTitulo: ctx.kit.eslogan || `${nombre}, hecho a tu medida`,
      muestraCuerpo: `Así se leen tus mensajes, publicaciones y precios de ${nombre} en cualquier celular.`,
    },
    porque: `Elegimos estos colores y letras para que ${nombre} se reconozca al instante en redes, página y materiales impresos, cuidando siempre que todo se lea claro en celular.`,
  };
}

async function renderizarTableroPaleta(
  nombre: string,
  colores: { nombre: string; hex: string; uso: string; rol: string }[],
  titulos: string,
  cuerpo: string,
  muestraTitulo: string,
  muestraCuerpo: string,
): Promise<Uint8Array> {
  const fondo = colores.find((c) => c.rol === 'fondo')?.hex ?? '#FFFDF9';
  const texto = colores.find((c) => c.rol === 'texto')?.hex ?? '#1F1D1E';
  const primario = colores.find((c) => c.rol === 'primario')?.hex ?? '#1F3A5F';
  const fgFondo = textoSobre(fondo, [texto, '#1A1618'], 7.0);

  const arbol = satoriDiv(
    {
      width: 1200,
      height: 900,
      backgroundColor: fondo,
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: 56,
      gap: 32,
    },
    // Encabezado
    satoriDiv(
      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', width: '100%' },
      satoriDiv(
        { flexDirection: 'column', gap: 6 },
        satoriDiv(
          {
            fontFamily: cuerpo,
            fontWeight: 700,
            fontSize: 16,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: asegurarContraste(primario, fondo, 4.5),
          },
          'PALETA Y TIPOGRAFÍAS',
        ),
        satoriDiv(
          { fontFamily: titulos, fontWeight: 700, fontSize: 44, color: fgFondo, lineHeight: 1.08 },
          nombre.slice(0, 40),
        ),
      ),
      satoriDiv(
        {
          paddingTop: 8,
          paddingBottom: 8,
          paddingLeft: 16,
          paddingRight: 16,
          borderRadius: 999,
          backgroundColor: hexARgba(primario, 0.12),
          color: asegurarContraste(primario, fondo, 4.5),
          fontFamily: cuerpo,
          fontWeight: 700,
          fontSize: 15,
        },
        `Contraste ${contraste(texto, fondo).toFixed(1)}:1`,
      ),
    ),
    // 5 muestras de color
    satoriDiv(
      { flexDirection: 'row', gap: 18, width: '100%', height: 320 },
      ...colores.map((c) => {
        const fgChip = textoSobre(c.hex, ['#FFFFFF', '#1A1618'], 4.5);
        return satoriDiv(
          {
            flex: 1,
            flexDirection: 'column',
            borderRadius: 20,
            overflow: 'hidden',
            backgroundColor: '#FFFFFF',
            border: `1px solid ${hexARgba(fgFondo, 0.12)}`,
            boxShadow: '0 10px 26px rgba(0,0,0,0.06)',
          },
          satoriDiv(
            {
              height: 175,
              backgroundColor: c.hex,
              padding: 16,
              flexDirection: 'column',
              justifyContent: 'space-between',
            },
            satoriDiv(
              {
                alignSelf: 'flex-start',
                paddingTop: 4,
                paddingBottom: 4,
                paddingLeft: 10,
                paddingRight: 10,
                borderRadius: 99,
                backgroundColor: hexARgba(fgChip, 0.16),
                color: fgChip,
                fontFamily: cuerpo,
                fontWeight: 700,
                fontSize: 12,
                textTransform: 'uppercase',
              },
              c.rol,
            ),
            satoriDiv(
              { fontFamily: cuerpo, fontWeight: 700, fontSize: 20, color: fgChip, letterSpacing: '0.04em' },
              c.hex,
            ),
          ),
          satoriDiv(
            { flex: 1, flexDirection: 'column', padding: 14, gap: 6, justifyContent: 'center' },
            satoriDiv({ fontFamily: cuerpo, fontWeight: 700, fontSize: 16, color: '#1A1618' }, c.nombre.slice(0, 24)),
            satoriDiv(
              { fontFamily: cuerpo, fontWeight: 400, fontSize: 13, color: '#524C4E', lineHeight: 1.3 },
              c.uso.slice(0, 68),
            ),
          ),
        );
      }),
    ),
    // Tipografías
    satoriDiv(
      { flexDirection: 'row', gap: 20, width: '100%' },
      satoriDiv(
        {
          flex: 1,
          flexDirection: 'column',
          backgroundColor: '#FFFFFF',
          borderRadius: 20,
          padding: 26,
          gap: 10,
          border: `1px solid ${hexARgba(fgFondo, 0.12)}`,
        },
        satoriDiv(
          { fontFamily: cuerpo, fontWeight: 700, fontSize: 13, letterSpacing: '0.08em', textTransform: 'uppercase', color: asegurarContraste(primario, '#FFFFFF', 4.5) },
          `TÍTULOS · ${titulos}`,
        ),
        satoriDiv(
          { fontFamily: titulos, fontWeight: 700, fontSize: 34, color: '#1A1618', lineHeight: 1.15 },
          muestraTitulo.slice(0, 56),
        ),
        satoriDiv(
          { fontFamily: titulos, fontWeight: 400, fontSize: 18, color: '#524C4E' },
          'Aa Bb Cc Dd Ee Ññ Áéíóú 0123456789',
        ),
      ),
      satoriDiv(
        {
          flex: 1,
          flexDirection: 'column',
          backgroundColor: '#FFFFFF',
          borderRadius: 20,
          padding: 26,
          gap: 10,
          border: `1px solid ${hexARgba(fgFondo, 0.12)}`,
        },
        satoriDiv(
          { fontFamily: cuerpo, fontWeight: 700, fontSize: 13, letterSpacing: '0.08em', textTransform: 'uppercase', color: asegurarContraste(primario, '#FFFFFF', 4.5) },
          `TEXTOS · ${cuerpo}`,
        ),
        satoriDiv(
          { fontFamily: cuerpo, fontWeight: 400, fontSize: 20, color: '#1A1618', lineHeight: 1.42 },
          muestraCuerpo.slice(0, 115),
        ),
        satoriDiv(
          { fontFamily: cuerpo, fontWeight: 700, fontSize: 15, color: '#524C4E' },
          'Aa Bb Cc Dd Ee Ññ Áéíóú · Claro y cómodo en celular',
        ),
      ),
    ),
  );

  return renderizarArbolSatori(arbol, 1200, 900, [titulos, cuerpo], 'png');
}

export const construirPaleta: Constructora = async (ctx): Promise<ResultadoConstruccion> => {
  await ctx.avance('Mezclando tus colores…', 0.2);

  const sistema = [
    'Eres la diseñadora de marca de DeskANT.',
    REGLAS_MARCA_COMUNES,
    'Propón una paleta de 5 colores en hexadecimal (#RRGGBB) con nombres memorables en español y uso claro, más 2 tipografías del catálogo disponible.',
    `Catálogo permitido para TÍTULOS (usa el nombre exacto): ${FAMILIAS_CATALOGO.join(', ')}.`,
    `Catálogo permitido para CUERPO / TEXTOS (usa el nombre exacto): ${FAMILIAS_CUERPO.join(', ')}.`,
    'Cuida que el color de fondo sea limpio y claro, y que el color de texto tenga contraste fuerte sobre el fondo.',
    'Si ya se detectaron colores en su negocio y la cámara no pidió cambiarlos por completo, armonízalos en lugar de tirarlos a la basura.',
  ].join('\n\n');

  const { dato } = await ctx.ia.generarEstructurado({
    rol: 'constructora',
    sistema,
    entrada: resumenNegocioConfirmado(ctx),
    esquema: EsquemaPaleta,
    limite: Math.max(Date.now() + 10_000, ctx.limite - 15_000),
    etiqueta: 'construir:paleta',
    simulado: () => propuestaSimulada(ctx),
  });

  await ctx.avance('Revisando contraste y letras…', 0.55);

  const saneados = sanearColoresKit({
    primario: normalizarHex(dato.primario.hex, '#1F4E79'),
    secundario: normalizarHex(dato.secundario.hex, oscurecer(normalizarHex(dato.primario.hex, '#1F4E79'), 0.45)),
    acento: normalizarHex(dato.acento.hex, '#D97706'),
    fondo: normalizarHex(dato.fondo.hex, '#FFFDF9'),
    texto: normalizarHex(dato.texto.hex, '#231F20'),
  });

  const infoTitulos = resolverFuente(dato.tipografias.titulos, parTipograficoPorGiro(ctx.negocio.giro).titulos);
  const infoCuerpo = resolverFuenteCuerpo(dato.tipografias.cuerpo);

  const nombre = nombreNegocio(ctx);
  const listaColores = [
    { rol: 'primario', nombre: dato.primario.nombre, hex: saneados.primario, uso: dato.primario.uso },
    { rol: 'secundario', nombre: dato.secundario.nombre, hex: saneados.secundario, uso: dato.secundario.uso },
    { rol: 'acento', nombre: dato.acento.nombre, hex: saneados.acento, uso: dato.acento.uso },
    { rol: 'fondo', nombre: dato.fondo.nombre, hex: saneados.fondo, uso: dato.fondo.uso },
    { rol: 'texto', nombre: dato.texto.nombre, hex: saneados.texto, uso: dato.texto.uso },
  ];

  const kitActualizado: KitMarca = {
    ...ctx.kit,
    nombre,
    colores: saneados,
    tipografias: { titulos: infoTitulos.familia, cuerpo: infoCuerpo.familia },
    estiloVisual: dato.estiloVisual,
    origen: 'propuesta',
  };

  await ctx.avance('Armando la muestra visual…', 0.78);

  const [tableroBytes, muestraCompuesta] = await Promise.all([
    renderizarTableroPaleta(
      nombre,
      listaColores,
      infoTitulos.familia,
      infoCuerpo.familia,
      dato.tipografias.muestraTitulo,
      dato.tipografias.muestraCuerpo,
    ),
    motorPlantillas.componer({
      formato: 'cuadrado',
      plantilla: 'tipografia',
      kit: kitActualizado,
      etiqueta: 'Tu nueva imagen',
      titulo: dato.tipografias.muestraTitulo,
      texto: dato.tipografias.muestraCuerpo,
      llamada: 'Escríbenos hoy',
      variante: 0,
      salida: 'png',
    }),
  ]);

  const [tableroRef, muestraRef, miniatura] = await Promise.all([
    ctx.archivos.guardar({ nombre: 'paleta-y-tipografias.png', mime: 'image/png', bytes: tableroBytes, origen: 'generado' }),
    ctx.archivos.guardar({ nombre: 'muestra-de-marca.png', mime: 'image/png', bytes: muestraCompuesta.bytes, origen: 'generado' }),
    guardarMiniaturaMarca(ctx, {
      nombreArchivo: 'miniatura-paleta.png',
      kit: kitActualizado,
      etiqueta: 'Paleta',
      titulo: infoTitulos.familia,
      barrasColores: listaColores.map((c) => c.hex),
    }),
  ]);

  const fuenteTitWoff2 = FUENTES[infoTitulos.familia]?.woff2[700];
  const fuenteCueWoff2 = FUENTES[infoCuerpo.familia]?.woff2[400];

  return {
    titulo: 'Tus colores y tipografías',
    contenido: {
      colores: listaColores,
      tipografias: {
        titulos: infoTitulos.familia,
        cuerpo: infoCuerpo.familia,
        muestraTitulo: dato.tipografias.muestraTitulo,
        muestraCuerpo: dato.tipografias.muestraCuerpo,
      },
      estiloVisual: dato.estiloVisual,
      porque: dato.porque,
    },
    vista: [
      {
        tipo: 'paleta',
        titulo: 'Tu paleta de colores',
        colores: listaColores.map(({ nombre: n, hex, uso }) => ({ nombre: n, hex, uso })),
      },
      {
        tipo: 'tipografias',
        titulo: 'Tus tipografías',
        fuentes: [
          {
            rol: 'Títulos',
            familia: infoTitulos.familia,
            muestra: dato.tipografias.muestraTitulo,
            archivoUrl: fuenteTitWoff2 ? `/recursos/fuentes/${fuenteTitWoff2}` : undefined,
          },
          {
            rol: 'Textos',
            familia: infoCuerpo.familia,
            muestra: dato.tipografias.muestraCuerpo,
            archivoUrl: fuenteCueWoff2 ? `/recursos/fuentes/${fuenteCueWoff2}` : undefined,
          },
        ],
      },
      {
        tipo: 'galeria',
        titulo: 'Así se ven juntos',
        imagenes: [
          { url: tableroRef.url, alt: `Tablero de paleta y tipografías de ${nombre}`, pie: 'Paleta y letras', fondo: 'claro' },
          { url: muestraRef.url, alt: `Muestra visual con los colores de ${nombre}`, pie: 'Ejemplo en publicación', fondo: 'claro' },
        ],
      },
      {
        tipo: 'texto',
        titulo: 'Por qué te queda bien',
        texto: dato.porque,
      },
    ],
    archivos: [tableroRef, muestraRef],
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    kit: {
      colores: saneados,
      tipografias: { titulos: infoTitulos.familia, cuerpo: infoCuerpo.familia },
      estiloVisual: dato.estiloVisual,
      origen: 'propuesta',
    },
    inspeccion: {
      rubrica: [
        '5 colores coherentes con el giro del negocio y contraste legible entre texto y fondo.',
        '2 tipografías reales del catálogo que combinan bien y se leen claras.',
        'Muestra visual sin textos encimados, cortados ni ilegibles.',
        'Español de México, de tú, sin tecnicismos ni datos inventados.',
      ].join('\n'),
      material: [imagen(tableroBytes, 'image/png'), imagen(muestraCompuesta.bytes, 'image/png')],
    },
  };
};
