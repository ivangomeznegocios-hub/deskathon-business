/**
 * Constructora P0 · Pasos para registrar tu marca en el IMPI (`pasos_registro`, carril E).
 * Determinista (sin llamada a IA), con enlaces oficiales verificados del IMPI,
 * sin inventar montos (remite a la tarifa oficial vigente) y claramente omitible.
 */
import type { Constructora, ContextoConstruccion, ResultadoConstruccion } from '../../tipos';
import { giroDelNegocio, guardarMiniaturaMarca, nombreReal, slugificar } from './apoyo';

const ENLACES_IMPI = {
  marcia: 'https://marcia.impi.gob.mx/marcas/search/quick',
  clasniza: 'https://clasniza.impi.gob.mx/',
  eservicios: 'https://eservicios.impi.gob.mx/',
  portal: 'https://www.gob.mx/impi',
} as const;

interface PistaClaseNiza {
  clases: string;
  explicacion: string;
}

const COMIDA_PRODUCTO: PistaClaseNiza = {
  clases: 'Clase 30 (productos) y, si atiendes en local o catering, Clase 43 (servicios de alimentos)',
  explicacion: 'Confírmalo en ClasNiza según si vendes el producto empacado, servicio en local o ambos.',
};
const COMIDA_SERVICIO: PistaClaseNiza = {
  clases: 'Clase 43 (restaurantes y servicios de alimentación)',
  explicacion: 'Si además vendes salsas o productos envasados con tu nombre, revisa también la Clase 29 o 30 en ClasNiza.',
};
const BELLEZA: PistaClaseNiza = {
  clases: 'Clase 44 (servicios de belleza, higiene y cuidado personal)',
  explicacion: 'Si vendes cosméticos con tu propia marca, revisa también la Clase 3 en ClasNiza.',
};
const SALUD: PistaClaseNiza = {
  clases: 'Clase 44 (servicios médicos, dentales, veterinarios o de bienestar)',
  explicacion: 'Confirma en ClasNiza la descripción exacta de tu consulta o clínica.',
};
const ROPA: PistaClaseNiza = {
  clases: 'Clase 25 (prendas de vestir y calzado) y/o Clase 35 (venta en tienda física o en línea)',
  explicacion: 'Confirma en ClasNiza si fabricas con tu marca (25), comercializas (35) o ambos.',
};
const CLASES_ACTIVIDAD: PistaClaseNiza = {
  clases: 'Clase 41 (educación, clases y actividades deportivas)',
  explicacion: 'Confírmalo en ClasNiza con la descripción exacta de tus clases o entrenamientos.',
};

/**
 * Orientación de clase por giro. Usa la misma tabla de giros que el resto de Marca (antes tenía sus propias palabras y
 * "Despacho contable" caía en belleza por la "spa" de "despacho"; "Clínica de celulares", en servicios médicos).
 */
const CLASE_POR_GIRO: Record<string, PistaClaseNiza> = {
  pasteleria: COMIDA_PRODUCTO,
  panaderia: COMIDA_PRODUCTO,
  cafeteria: COMIDA_PRODUCTO,
  taqueria: COMIDA_SERVICIO,
  antojitos: COMIDA_SERVICIO,
  restaurante: COMIDA_SERVICIO,
  estetica: BELLEZA,
  barberia: BELLEZA,
  ropa: ROPA,
  textil: {
    clases: 'Clase 25 (prendas con tu marca) y/o Clase 40 (maquila o confección a pedido)',
    explicacion: 'Confirma en ClasNiza si vendes prendas con tu marca (25), haces maquila para otros (40) o ambos.',
  },
  joyeria: {
    clases: 'Clase 14 (joyería) y/o Clase 35 (comercialización)',
    explicacion: 'Verifica en ClasNiza tus piezas exactas antes de llenar la solicitud.',
  },
  consultoria: {
    clases: 'Clase 35 (gestión y asesoría de negocios) o Clase 42/45 según el servicio profesional',
    explicacion: 'Usa ClasNiza para elegir la descripción exacta de tus servicios.',
  },
  comunidad: {
    clases: 'Clase 35 (servicios para negocios, como contactos y vinculación entre empresas) y/o Clase 41 (organización de conferencias, talleres y encuentros)',
    explicacion: 'Confirma en ClasNiza si lo principal es vincular negocios (35), organizar encuentros y formación (41) o ambos.',
  },
  taller: {
    clases: 'Clase 40 (tratamiento de materiales, maquila o manufactura a pedido)',
    explicacion: 'Si además haces diseño industrial o reparaciones, revisa Clase 42 o Clase 37 en ClasNiza.',
  },
  musica: {
    clases: 'Clase 15 (instrumentos musicales), Clase 35 (venta) o Clase 41 (clases/eventos)',
    explicacion: 'Elige en ClasNiza la clase que cubra tu actividad principal.',
  },
  salud: SALUD,
  dental: SALUD,
  mascotas: SALUD,
  educacion: CLASES_ACTIVIDAD,
  gimnasio: CLASES_ACTIVIDAD,
  mecanica: {
    clases: 'Clase 37 (reparación y mantenimiento de vehículos)',
    explicacion: 'Si además vendes refacciones con tu nombre, revisa también la Clase 35 en ClasNiza.',
  },
  bicicletas: {
    clases: 'Clase 12 (bicicletas y sus partes) y/o Clase 37 (reparación)',
    explicacion: 'Confirma en ClasNiza si tu actividad principal es vender bicis (12 o 35) o repararlas (37).',
  },
  tecnologia: {
    clases: 'Clase 9 (aparatos y programas), Clase 37 (reparación de equipos) o Clase 42 (desarrollo de programas)',
    explicacion: 'Elige en ClasNiza la que describe lo que más haces: vender, reparar o desarrollar.',
  },
  floreria: {
    clases: 'Clase 31 (flores y plantas naturales) y/o Clase 44 (arreglos florales)',
    explicacion: 'Confírmalo en ClasNiza según si vendes flores y plantas, armas arreglos o ambos.',
  },
  inmobiliaria: {
    clases: 'Clase 36 (servicios inmobiliarios) y/o Clase 37 (construcción)',
    explicacion: 'Usa ClasNiza para elegir si vendes o rentas (36), construyes (37) o ambos.',
  },
  fotografia: {
    clases: 'Clase 41 (servicios de fotografía y video)',
    explicacion: 'Confírmalo en ClasNiza con la descripción exacta de tus sesiones o servicios.',
  },
  eventos: {
    clases: 'Clase 41 (organización de fiestas y eventos) o Clase 43 (renta de salones), según lo que ofrezcas',
    explicacion: 'Revisa en ClasNiza cuál describe mejor lo que haces: organizar el evento, rentar el lugar o ambos.',
  },
  tienda: {
    clases: 'Clase 35 (venta en tienda física o en línea)',
    explicacion: 'Si vendes productos con tu propia marca, revisa también la clase de esos productos en ClasNiza.',
  },
};

function sugerenciaClaseNiza(ctx: ContextoConstruccion): PistaClaseNiza {
  return (
    CLASE_POR_GIRO[giroDelNegocio(ctx).clave] ?? {
      clases: 'Clases 1 a 34 para productos físicos · Clases 35 a 45 para servicios',
      explicacion: 'Escribe a qué te dedicas en ClasNiza y te dirá el número de clase exacto para tu negocio.',
    }
  );
}

export const construirPasosRegistro: Constructora = async (ctx): Promise<ResultadoConstruccion> => {
  await ctx.avance('Juntando los pasos del IMPI…', 0.35);

  // Sin nombre no se inventa uno: los pasos quedan listos para cuando lo elija.
  const nombre = nombreReal(ctx);
  const slug = nombre ? slugificar(nombre) : '';
  const yaRegistrada = ctx.negocio.perfil?.marcaRegistrada === 'si';
  const pistaClase = sugerenciaClaseNiza(ctx);

  const pasos = [
    {
      titulo: '1. Revisa que tu nombre y logo estén libres',
      detalle: `${nombre ? `Busca "${nombre}"` : 'Cuando elijas el nombre de tu negocio, búscalo'} (y variaciones parecidas en sonido o escritura) en MARCia, el buscador oficial del IMPI, para verificar que no exista una marca igual o muy parecida en tu mismo giro.`,
      enlace: { texto: 'Abrir buscador oficial MARCia', url: ENLACES_IMPI.marcia },
    },
    {
      titulo: '2. Ubica la clase exacta de tu negocio',
      detalle: `El registro protege tu marca solo en las clases que elijas. Orientación inicial: ${pistaClase.clases}. ${pistaClase.explicacion}`,
      enlace: { texto: 'Consultar tu clase en ClasNiza', url: ENLACES_IMPI.clasniza },
    },
    {
      titulo: '3. Revisa la tarifa oficial vigente',
      detalle: 'El IMPI cobra un derecho por estudio de solicitud por cada clase (y ofrece tarifa preferente al hacer el trámite en línea). Consulta siempre el monto actualizado directo en el portal oficial del IMPI antes de pagar.',
      enlace: { texto: 'Ir al portal oficial del IMPI', url: ENLACES_IMPI.portal },
    },
    {
      titulo: '4. Crea Tu Cuenta PASE y presenta tu solicitud en línea',
      detalle: 'Entra al portal de servicios electrónicos del IMPI con tu CURP y correo, selecciona "Marca en Línea", sube tu logo (el archivo PNG de tu kit te sirve directo), genera tu línea de captura oficial y guarda tu acuse.',
      enlace: { texto: 'Entrar a Marca en Línea (IMPI)', url: ENLACES_IMPI.eservicios },
    },
    {
      titulo: '5. Dale seguimiento a tus notificaciones',
      detalle: 'Revisa tu correo y Tu Cuenta PASE periódicamente para responder a tiempo si el IMPI te hace alguna observación. Cuando se aprueba, el registro dura 10 años y recuerda declarar su uso a los 3 años.',
    },
  ];

  const avisoBase = yaRegistrada
    ? 'Nos comentaste que tu marca ya está registrada. Te dejamos esta guía oficial por si necesitas renovar, registrar una clase adicional o revisar el estatus en el IMPI.'
    : 'Este paso es completamente opcional. Si hoy prefieres enfocarte en vender o todavía no es momento de hacer el gasto, puedes dejarlo para después sin problema: aquí se quedan los pasos y enlaces oficiales para cuando decidas darlo.';
  const avisoTexto = nombre
    ? avisoBase
    : `Primero ponle nombre a tu negocio: con el nombre revisas que esté libre antes de registrarlo. ${avisoBase}`;

  const guiaTexto = [
    `CÓMO REGISTRAR TU MARCA EN EL IMPI${nombre ? ` · ${nombre.toUpperCase()}` : ''}`,
    '='.repeat(56),
    '',
    avisoTexto,
    '',
    ...pasos.map(
      (p) => `${p.titulo}\n${p.detalle}${p.enlace ? `\nEnlace oficial: ${p.enlace.url}` : ''}\n`,
    ),
    'Nota: DeskANT no realiza trámites legales ni sustituye asesoría jurídica. Si tienes duda con una marca parecida, consúltalo con un especialista o con tu asesor de Punto Empresarios.',
    '',
  ].join('\n');

  const [archivoRef, miniatura] = await Promise.all([
    ctx.archivos.guardar({
      nombre: slug ? `pasos-registro-impi-${slug}.txt` : 'pasos-registro-impi.txt',
      mime: 'text/plain; charset=utf-8',
      bytes: new TextEncoder().encode(guiaTexto),
      origen: 'generado',
    }),
    guardarMiniaturaMarca(ctx, {
      nombreArchivo: 'miniatura-registro.png',
      kit: ctx.kit,
      etiqueta: 'IMPI · Opcional',
      titulo: 'Registro de marca',
    }),
  ]);

  return {
    titulo: 'Cómo registrar tu marca en el IMPI',
    contenido: {
      nombre: nombre ?? '',
      opcional: true,
      yaRegistrada,
      claseOrientativa: pistaClase.clases,
      pasos,
    },
    vista: [
      { tipo: 'aviso', tono: 'info', texto: avisoTexto },
      { tipo: 'pasos', titulo: 'Pasos oficiales en México (IMPI)', pasos },
      {
        tipo: 'texto',
        titulo: 'Antes de pagar',
        texto: 'Si encuentras una marca muy parecida a la tuya en la misma clase, no pagues todavía: la tarifa de estudio del IMPI no es reembolsable. En ese caso conviene platicarlo con un asesor antes de ingresar la solicitud.',
      },
    ],
    archivos: [archivoRef],
    miniatura,
    salidas: { descargar: true, conectar: 'no' },
    inspeccion: {
      rubrica: [
        'Todos los enlaces pertenecen a dominios oficiales del gobierno de México (impi.gob.mx / gob.mx).',
        'No inventa montos ni precios; remite a la tarifa oficial vigente del IMPI.',
        'Aclara desde el inicio que el paso es opcional y se puede dejar para después.',
      ].join('\n'),
    },
  };
};
