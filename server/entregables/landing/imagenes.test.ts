/**
 * D5 · Página con personalidad: fotos de uso libre (con licencia y crédito), estilos "¿Cómo la prefieres?",
 * ilustraciones propias y fotos del negocio solo de perfiles confirmados.
 */
import { encode as codificarJpeg } from 'jpeg-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BloqueVista } from '../../../shared/contrato';
import { crearArnes } from '../../arnes';
import { kitNeutro } from '../../nucleo/kit';
import { CONSTRUCTORAS_LANDING, dibujarLanding, dibujarLigaUnica, type ContenidoLanding } from '.';
import { configurarFotosLibres } from './constructora';
import { esDeCitas } from './dibujar';
import type { FotoLanding, ImagenAmbiente } from './esquema';
import { anchoDeMiniatura, candidatasDeRespuesta, consultasPara, fotosLibres, giroParaFotos, medidasImagen, ordenarFotosDelNegocio, serieDe, textoPlano } from './fotos-libres';
import { estiloDelComentario, fotosParaProductos, pideOtrasFotos, repartirImagenes, soloPideSusFotos } from './imagenes';

/* ─────────── Un catálogo de mentiras (sin salir a internet) ─────────── */

/** Encabezado de JPEG con sus medidas (para probar la lectura de medidas). */
function jpegFalso(ancho: number, alto: number, peso = 4000): Uint8Array {
  const b = new Uint8Array(peso);
  b.set([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, alto >> 8, alto & 255, ancho >> 8, ancho & 255]);
  return b;
}

/** Un JPEG de verdad (un color liso), para que el motor de miniaturas lo pueda leer. */
const jpegs = new Map<number, Uint8Array>();
function jpegDeVerdad(ancho: number): Uint8Array {
  const alto = Math.round((ancho * 2) / 3);
  if (!jpegs.has(ancho)) {
    const datos = Buffer.alloc(ancho * alto * 4);
    for (let i = 0; i < datos.length; i += 4) datos.set([180, 90, 40, 255], i);
    jpegs.set(ancho, new Uint8Array(codificarJpeg({ data: datos, width: ancho, height: alto }, 70).data));
  }
  return jpegs.get(ancho)!;
}

function pagina(i: number, extra: Partial<{ titulo: string; licencia: string; autor: string; restricciones: string; ancho: number; alto: number; mime: string; categorias: string }> = {}) {
  const titulo = extra.titulo ?? `Tacos al pastor ${String.fromCharCode(96 + i)}${i}`;
  const archivo = `${titulo.replace(/ /g, '_')}.jpg`;
  return {
    title: `File:${archivo}`,
    index: i,
    imageinfo: [
      {
        url: `https://upload.wikimedia.org/wikipedia/commons/a/ab/${archivo}`,
        descriptionurl: `https://commons.wikimedia.org/wiki/File:${archivo}`,
        thumburl: `https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/${archivo}/960px-${archivo}?utm_source=commons`,
        width: extra.ancho ?? 3000,
        height: extra.alto ?? 2000,
        mime: extra.mime ?? 'image/jpeg',
        extmetadata: {
          LicenseShortName: { value: extra.licencia ?? 'CC BY-SA 4.0' },
          LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/4.0' },
          Artist: { value: extra.autor ?? `<a href="//commons.wikimedia.org/wiki/User:Ana">Ana López ${i}</a>` },
          Restrictions: { value: extra.restricciones ?? '' },
          ImageDescription: { value: 'Tacos en un plato' },
          Categories: { value: extra.categorias ?? 'Tacos al pastor|Quality images' },
        },
      },
    ],
  };
}

function traerFalso(paginas: unknown[], opciones: { fallaBusqueda?: boolean } = {}) {
  const pedidos: string[] = [];
  const traer = vi.fn(async (url: string, init?: RequestInit) => {
    pedidos.push(url);
    const agente = new Headers(init?.headers).get('user-agent') ?? '';
    expect(agente).toMatch(/^DeskANT/);
    if (url.startsWith('https://commons.wikimedia.org/w/api.php')) {
      if (opciones.fallaBusqueda) return new Response('no', { status: 503 });
      return new Response(JSON.stringify({ query: { pages: paginas } }), { headers: { 'content-type': 'application/json' } });
    }
    const ancho = Number(/\/(\d+)px-/.exec(url)?.[1] ?? 960);
    return new Response(jpegDeVerdad(ancho).slice().buffer as ArrayBuffer, { headers: { 'content-type': 'image/jpeg' } });
  });
  return { traer, pedidos };
}

const iaQueAprueba = (aprobar: (n: number) => boolean = () => true) => {
  const llamadas: unknown[] = [];
  const ia = {
    modo: 'simulada' as const,
    correrAgente: vi.fn(),
    juzgar: vi.fn(),
    generarEstructurado: vi.fn(async (o: { entrada: unknown; simulado?: unknown }) => {
      llamadas.push(o.entrada);
      const s = o.simulado as { fotos: { numero: number }[] };
      return { dato: { fotos: s.fotos.map((f) => ({ ...f, corresponde: aprobar(f.numero), personasReconocibles: false, marcasOTexto: false, calidad: 4, descripcion: 'Tacos al pastor con piña' })) }, uso: { modelo: 'simulado' } };
    }),
  };
  return { ia: ia as never, llamadas };
};

const guardados: { nombre: string; mime: string; peso: number; origen?: string; fuenteUrl?: string }[] = [];
const archivosFalsos = {
  async guardar(a: { nombre: string; mime: string; bytes: Uint8Array; origen?: string; fuenteUrl?: string }) {
    guardados.push({ nombre: a.nombre, mime: a.mime, peso: a.bytes.byteLength, origen: a.origen, fuenteUrl: a.fuenteUrl });
    const id = `arc${guardados.length}`;
    return { id, nombre: a.nombre, mime: a.mime, peso: a.bytes.byteLength, url: `/f/${id}/${a.nombre}` };
  },
};

afterEach(() => configurarFotosLibres({}));

/* ─────────── Lo que se acepta del catálogo ─────────── */

describe('fotos de uso libre: qué se acepta', () => {
  it('solo licencias que permiten uso comercial, sin restricciones, sin personas ni marcas, y con autor si piden crédito', () => {
    const lista = candidatasDeRespuesta({
      query: {
        pages: [
          pagina(1),
          pagina(2, { licencia: 'CC BY-NC 4.0' }),
          pagina(3, { licencia: 'GFDL' }),
          pagina(4, { restricciones: 'personality' }),
          pagina(5, { titulo: 'Chef cooking tacos' }),
          pagina(6, { titulo: 'Taco Bell restaurant' }),
          pagina(7, { ancho: 640, alto: 480 }),
          pagina(8, { autor: '' }),
          pagina(9, { licencia: 'CC0', autor: '' }),
          pagina(10, { mime: 'image/png' }),
          pagina(11, { titulo: 'Tacos stand 1958' }),
          pagina(12, { titulo: 'Taqueria - Fortepan 12345' }),
          pagina(13, { ancho: 1000, alto: 3000 }),
        ],
      },
    });
    expect(lista.map((c) => c.orden)).toEqual([1, 9]);
    const [c] = lista;
    expect(c.autor).toBe('Ana López 1');
    expect(c.licencia).toBe('CC BY-SA 4.0');
    expect(c.paginaUrl).toBe('https://commons.wikimedia.org/wiki/File:Tacos_al_pastor_a1.jpg');
    // Sin parámetros de rastreo en la miniatura.
    expect(c.url960).not.toContain('utm_');
    expect(anchoDeMiniatura(c.url960, 330)).toMatch(/\/330px-Tacos_al_pastor_a1\.jpg$/);
  });

  it('reconoce fotos de la misma serie (para no repetir el mismo plato)', () => {
    expect(serieDe('Al pastor tacos - 8425427339')).toBe('al pastor tacos');
    expect(serieDe('Al pastor tacos (34320411213)')).toBe('al pastor tacos');
    expect(serieDe('Tacos 2')).toBe(serieDe('Tacos'));
    expect(serieDe('Tacos de suadero')).not.toBe(serieDe('Tacos al pastor'));
  });

  it('limpia el HTML de los campos del catálogo', () => {
    expect(textoPlano('<a href="x">Ana &amp; <b>Luis</b></a>')).toBe('Ana & Luis');
    expect(textoPlano('<script>alert(1)</script>Hola')).toBe('alert(1) Hola');
  });

  it('busca por giro y por lo que vende; sin giro conocido no busca', () => {
    expect(giroParaFotos('Taquería', null, null)).toBe('taqueria');
    expect(consultasPara('taqueria', 'Tamales oaxaqueños y atole')[0]).toBe('tamales');
    expect(consultasPara('pasteleria', 'Pasteles de boda')).toContain('wedding cake');
    expect(consultasPara(null, 'algo raro')).toEqual([]);
  });

  it('lee las medidas de un JPEG, un PNG y un WebP sin decodificarlos', () => {
    expect(medidasImagen(jpegFalso(1280, 853))).toEqual({ ancho: 1280, alto: 853 });
    const png = new Uint8Array(24);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 3, 0x20, 0, 0, 2, 0x58]);
    expect(medidasImagen(png)).toEqual({ ancho: 800, alto: 600 });
    expect(medidasImagen(new Uint8Array([1, 2, 3]))).toBeNull();
  });
});

describe('fotos de uso libre: búsqueda, revisión y copia', () => {
  it('revisa con vista, copia a nuestros archivos y guarda autor, licencia y enlace', async () => {
    guardados.length = 0;
    const { traer, pedidos } = traerFalso([1, 2, 3, 4, 5].map((i) => pagina(i)));
    const { ia, llamadas } = iaQueAprueba();
    const r = await fotosLibres({ ia, archivos: archivosFalsos, giroClave: 'taqueria', giroTexto: 'Taquería', queVende: 'Tacos al pastor', semilla: 'el-fogon', cuantas: 3, limite: Date.now() + 60_000, traer });
    expect(r.motivo).toBeNull();
    expect(r.fotos).toHaveLength(3);
    // La IA vio las fotos (imágenes de verdad en la entrada).
    expect(JSON.stringify(llamadas[0])).toContain('"tipo":"imagen"');
    for (const f of r.fotos) {
      expect(f.url).toMatch(/^\/f\/arc\d+\/ambiente-\d\.jpg$/);
      expect(f.origen).toBe('libre');
      expect(f.credito.catalogo).toBe('Wikimedia Commons');
      expect(f.credito.fuenteUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(f.credito.autor).toMatch(/^Ana López/);
    }
    // La portada en 1280 y con sus medidas reales.
    expect(r.fotos[0]).toMatchObject({ ancho: 1280, alto: 853 });
    expect(guardados.every((g) => g.origen === 'leido' && g.fuenteUrl?.startsWith('https://commons.wikimedia.org/'))).toBe(true);
    expect(guardados.reduce((s, g) => s + g.peso, 0)).toBeLessThanOrEqual(1200 * 1024);
    // Se pidió la versión reducida del catálogo, nunca el original.
    expect(pedidos.filter((u) => u.includes('upload.wikimedia.org')).every((u) => /\/thumb\/.*\/\d+px-/.test(u))).toBe(true);
  });

  it('si la IA no aprueba ninguna, no se usa ninguna', async () => {
    const { traer } = traerFalso([1, 2, 3].map((i) => pagina(i)));
    const { ia } = iaQueAprueba(() => false);
    const r = await fotosLibres({ ia, archivos: archivosFalsos, giroClave: 'taqueria', giroTexto: 'Taquería', semilla: 'x', limite: Date.now() + 60_000, traer });
    expect(r.fotos).toEqual([]);
    expect(r.motivo).toMatch(/revisión/);
  });

  it('si el catálogo falla, devuelve vacío con su motivo (nunca truena)', async () => {
    const { traer } = traerFalso([], { fallaBusqueda: true });
    const { ia } = iaQueAprueba();
    const r = await fotosLibres({ ia, archivos: archivosFalsos, giroClave: 'taqueria', giroTexto: 'Taquería', semilla: 'x', limite: Date.now() + 60_000, traer });
    expect(r.fotos).toEqual([]);
    expect(r.motivo).toBeTruthy();
  });
});

describe('las fotos del propio negocio', () => {
  it('la que luce va de portada; la que trae texto encima (una promoción) solo a la galería', async () => {
    const ia = {
      modo: 'simulada' as const,
      correrAgente: vi.fn(),
      juzgar: vi.fn(),
      generarEstructurado: vi.fn(async () => ({
        dato: {
          fotos: [
            { numero: 1, textoEncima: true, luceAncha: true, calidad: 4, descripcion: 'Promoción de pasteles con precio' },
            { numero: 2, textoEncima: false, luceAncha: true, calidad: 5, descripcion: 'Pastel de tres pisos con flores' },
          ],
        },
        uso: { modelo: 'simulado' },
      })),
    };
    const fotos: { foto: FotoLanding; bytes: Uint8Array; mime: string }[] = [
      { foto: { archivoId: 'a', url: '/f/a/x', alt: 'Foto 1' }, bytes: jpegDeVerdad(960), mime: 'image/jpeg' },
      { foto: { archivoId: 'b', url: '/f/b/x', alt: 'Foto 2' }, bytes: jpegDeVerdad(960), mime: 'image/jpeg' },
    ];
    const r = await ordenarFotosDelNegocio({ ia: ia as never, fotos, giroTexto: 'Pastelería', nombre: 'Dulce Lupita', limite: Date.now() + 30_000 });
    expect(r.map((f) => f.archivoId)).toEqual(['b', 'a']);
    expect(r[0]).toMatchObject({ alt: 'Pastel de tres pisos con flores · Dulce Lupita' });
    expect(r[0].soloGaleria).toBeUndefined();
    expect(r[1].soloGaleria).toBe(true);
    // Ni de portada ni en una tarjeta: solo en la galería.
    const reparto = repartirImagenes('fotos', r.map((f) => ({ ...f, src: f.url, ancho: 960, alto: 640 })), []);
    expect(reparto.portada?.src).toBe('/f/b/x');
    expect(reparto.nosotros).toBeNull();
  });
});

/* ─────────── Estilos y reparto ─────────── */

const ambienteDe = (n: number): (ImagenAmbiente & { src: string })[] =>
  Array.from({ length: n }, (_, i) => ({
    url: `/f/amb${i}/ambiente-${i + 1}.jpg`,
    src: `/f/amb${i}/ambiente-${i + 1}.jpg`,
    ancho: 1280,
    alto: 853,
    alt: 'Tacos al pastor',
    origen: 'libre' as const,
    credito: { titulo: `Tacos ${i}`, autor: 'Ana', licencia: 'CC BY 4.0', licenciaUrl: null, fuenteUrl: `https://commons.wikimedia.org/wiki/File:T${i}.jpg`, catalogo: 'Wikimedia Commons' },
  }));

describe('estilos: con fotos, con ilustraciones o solo mis colores', () => {
  it('entiende lo que pide el dueño en su comentario', () => {
    expect(estiloDelComentario('Hazla con dibujitos')).toBe('ilustraciones');
    expect(estiloDelComentario('mejor con fotos reales')).toBe('fotos');
    expect(estiloDelComentario('sin fotos, solo mis colores')).toBe('colores');
    expect(estiloDelComentario('más formal')).toBeNull();
    expect(pideOtrasFotos('cambia las fotos por otras')).toBe(true);
    expect(pideOtrasFotos('no me gustan las fotos')).toBe(true);
    expect(pideOtrasFotos('más formal')).toBe(false);
  });

  it('las fotos del negocio van primero; las de ambiente rellenan y se dicen ilustrativas', () => {
    const negocio = [{ archivoId: 'n1', url: '/f/n1/foto', src: '/f/n1/foto', alt: 'Tacos de la casa' }];
    const r = repartirImagenes('fotos', negocio, ambienteDe(3));
    expect(r.portada).toMatchObject({ src: '/f/n1/foto', delNegocio: true });
    expect(r.nosotros).toMatchObject({ delNegocio: false });
    expect(r.nosotros!.alt).toMatch(/imagen ilustrativa/);
    expect(r.ambienteUsado).toHaveLength(2);
    expect(repartirImagenes('ilustraciones', negocio, ambienteDe(2))).toMatchObject({ portada: null, ilustrada: true, ambienteUsado: [] });
    expect(repartirImagenes('colores', negocio, ambienteDe(2))).toMatchObject({ portada: null, ilustrada: false });
    // Sin ninguna foto, la portada va ilustrada (nunca vacía).
    expect(repartirImagenes('fotos', [], [])).toMatchObject({ portada: null, ilustrada: true });
  });

  it('una tarjeta lleva la foto del negocio que nombra ese producto, nunca una al azar', () => {
    const fotos = [
      { archivoId: 'a', url: '/f/a/x', src: '/f/a/x', alt: 'Dulce Lupita: Cupcakes de vainilla con frutos rojos' },
      { archivoId: 'b', url: '/f/b/x', src: '/f/b/x', alt: 'Dulce Lupita: Mesa de postres para XV años' },
    ];
    const r = fotosParaProductos(['Pastel de boda', 'Mesa de postres', 'Cupcakes'], fotos);
    expect(r.map((f) => f?.archivoId ?? null)).toEqual([null, 'b', 'a']);
  });
});

/* ─────────── La página dibujada ─────────── */

function contenidoBase(): ContenidoLanding {
  return {
    versionEsquema: 1,
    nombre: 'Taquería El Fogón',
    variante: 'local_alimentos',
    seo: { titulo: 'Taquería El Fogón', descripcion: 'Tacos al pastor en Guadalajara.' },
    heroe: { etiqueta: 'Taquería en Guadalajara', titular: 'Tacos al pastor', subtitulo: 'Haz tu pedido por WhatsApp.', ctaPrincipal: 'Haz tu pedido', ctaSecundario: 'Escribir por WhatsApp' },
    queHacemos: { titulo: '¿Por qué nosotros?', introduccion: 'Tacos al pastor con piña.', puntos: [{ titulo: 'Pide por WhatsApp', descripcion: 'Rápido.', icono: 'mensaje' }, { titulo: 'En Guadalajara', descripcion: 'Aquí estamos.', icono: 'ubicacion' }] },
    oferta: { titulo: 'Lo que preparamos', subtitulo: null, items: [] },
    cotizador: { activo: true, tipo: 'general', titulo: 'Arma tu pedido', subtitulo: 'En un minuto.', mostrarEstimado: false, campos: [{ id: 'q', etiqueta: '¿Qué se te antoja?', tipoCampo: 'texto', opciones: [], placeholder: null, requerido: true }], textoBoton: 'Enviar por WhatsApp', prefijoMensaje: 'Hola. Me gustaría hacer un pedido:' },
    fotos: [],
    resenas: { calificacion: null, total: null, fuenteUrl: null, items: [] },
    preguntasFrecuentes: { mostrar: false, titulo: 'Preguntas', items: [] },
    contacto: { titulo: '¿Se te antojó?', textoInvitacion: 'Escríbenos.', mostrarMapa: false, direccion: null, urlMapa: null, horario: [], telefono: null, correo: null, whatsapp: '523312345678', mensajeWhatsappGeneral: 'Hola', redes: [] },
    avisoPrivacidad: { titulo: 'Aviso de privacidad (borrador)', notaBorrador: 'Borrador.', parrafos: ['Cuidamos tus datos.'] },
    seccionesOcultas: [],
    generadoEn: '2026-12-12T00:00:00.000Z',
  };
}

describe('la página con fotos, ilustraciones o colores', () => {
  const arnes = crearArnes({ carpeta: 'D5/pruebas', negocio: { nombre: 'Taquería El Fogón', giro: 'Taquería', frase: 'Tacos al pastor en Guadalajara', ciudad: 'Guadalajara', whatsapp: '3312345678' } });

  it('con fotos de ambiente: portada con foto, crédito al pie con enlaces, todo escapado y nada de otro sitio', () => {
    const amb = ambienteDe(3);
    amb[0].credito.autor = 'Ana <script>alert(1)</script>';
    const html = dibujarLanding({ ...contenidoBase(), estiloImagenes: 'fotos', ambiente: amb }, kitNeutro('Taquería El Fogón'), arnes.negocio, { borrador: false });
    expect(html).toMatch(/<section id="inicio" class="heroe heroe--foto/);
    expect(html).toContain('Imágenes ilustrativas.');
    expect(html).toContain('href="https://commons.wikimedia.org/wiki/File:T0.jpg"');
    expect(html).toContain('Ana &lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>alert(1)');
    expect(html).toMatch(/alt="Tacos al pastor \(imagen ilustrativa\)"/);
    // Ninguna imagen se carga de otro sitio.
    for (const m of html.matchAll(/<img[^>]+src="([^"]+)"/g)) expect(m[1]).toMatch(/^\/f\//);
    // La portada se pide primero; las demás, diferidas.
    expect(html).toMatch(/class="heroe-fondo"[^>]*fetchpriority="high"/);
    expect(html).toMatch(/class="nosotros-figura[^"]*"><img[^>]*loading="lazy"/);
  });

  it('lo principal de la foto no se corta: la portada se recorta hacia donde está (foco de la revisión)', () => {
    const amb = ambienteDe(1);
    amb[0].foco = 78;
    const html = dibujarLanding({ ...contenidoBase(), estiloImagenes: 'fotos', ambiente: amb }, kitNeutro('x'), arnes.negocio, { borrador: false });
    expect(html).toMatch(/class="heroe-fondo"[^>]*style="object-position:78% 50%"/);
  });

  it('en la vista previa del dueño, una nota dice que las fotos son de muestra; en la publicada no', () => {
    const c = { ...contenidoBase(), estiloImagenes: 'fotos' as const, ambiente: ambienteDe(1) };
    expect(dibujarLanding(c, kitNeutro('x'), arnes.negocio, { borrador: true })).toContain('las fotos son de muestra');
    expect(dibujarLanding(c, kitNeutro('x'), arnes.negocio, { borrador: false })).not.toContain('las fotos son de muestra');
  });

  it('con ilustraciones: dibujo propio en línea, sin fotos ni créditos', () => {
    const html = dibujarLanding({ ...contenidoBase(), estiloImagenes: 'ilustraciones', ambiente: ambienteDe(2) }, kitNeutro('x'), arnes.negocio, { borrador: false });
    expect(html).toMatch(/<section id="inicio" class="heroe [^"]*heroe--ilustrado/);
    expect(html).toMatch(/<svg class="ilustracion"/);
    expect(html).not.toContain('<img class="heroe-fondo"');
    expect(html).not.toContain('Imágenes ilustrativas');
  });

  it('solo colores: ni fotos de ambiente ni ilustraciones (las páginas de antes se ven igual)', () => {
    const html = dibujarLanding({ ...contenidoBase(), estiloImagenes: 'colores', ambiente: ambienteDe(2) }, kitNeutro('x'), arnes.negocio, { borrador: false });
    expect(html).not.toMatch(/class="heroe heroe--foto/);
    expect(html).not.toContain('class="ilustracion"');
    const antes = dibujarLanding(contenidoBase(), kitNeutro('x'), arnes.negocio, { borrador: false });
    expect(antes).not.toMatch(/class="heroe heroe--foto/);
    expect(antes).toContain('visual-arco');
  });
});

/* ─────────── Consultorios, estéticas y barberías: se agenda una cita ─────────── */

describe('consultorios y estéticas hablan de citas, no de cotizaciones', () => {
  it('reconoce los giros que atienden con cita (y no confunde una clínica de celulares)', () => {
    expect(esDeCitas('Consultorio dental')).toBe(true);
    expect(esDeCitas('Barbería')).toBe(true);
    expect(esDeCitas('Psicóloga')).toBe(true);
    expect(esDeCitas('Clínica de celulares')).toBe(false);
    expect(esDeCitas('Pastelería')).toBe(false);
  });

  it('la página de un dentista dice «Agenda tu cita» en el botón, el menú, el cotizador y el mensaje', async () => {
    configurarFotosLibres({ apagadas: true });
    const arnes = crearArnes({
      carpeta: 'D5/pruebas',
      negocio: { slug: 'sonrisa', nombre: 'Sonrisa Clara', giro: 'Consultorio dental', frase: 'Consultorio dental en Mérida', ciudad: 'Mérida', whatsapp: '9991234567', tipo: 'fisico', cliente: 'personas', perfil: { queVende: 'Limpiezas y ortodoncia' } },
      kit: kitNeutro('Sonrisa Clara'),
      lecturas: {},
    });
    const ctx = arnes.contextoConstruccion('landing', { activos: [] });
    const r = await CONSTRUCTORAS_LANDING.landing!(ctx);
    const c = r.contenido as ContenidoLanding;
    expect(c.heroe.ctaPrincipal).toBe('Agenda tu cita');
    expect(c.cotizador.prefijoMensaje).toMatch(/agendar una cita:$/);
    const html = dibujarLanding(c, ctx.kit, ctx.negocio, { borrador: false });
    expect(html).toMatch(/class="nav-enlace" href="#cotizador">Agendar</);
    expect(html).toContain('<p class="ceja">Tu cita</p>');
    expect(html).toContain('Te confirmamos día y hora.');
    expect(html).not.toMatch(/class="nav-enlace" href="#cotizador">Cotizar</);
  });
});

/* ─────────── La liga única también gana portada ─────────── */

describe('liga única con portada', () => {
  const negocio = { slug: 'el-fogon', nombre: 'Taquería El Fogón', giro: 'Taquería', frase: 'Tacos al pastor en Guadalajara', ciudad: 'Guadalajara', whatsapp: '3312345678', tipo: 'fisico' as const, cliente: 'personas' as const, perfil: { queVende: 'Tacos al pastor' } };
  const liga = async (pagina: ContenidoLanding | null) => {
    const arnes = crearArnes({ carpeta: 'D5/pruebas', negocio, kit: kitNeutro('Taquería El Fogón'), lecturas: {} });
    const ctx = arnes.contextoConstruccion('liga_unica', {
      activos: [],
      otros: pagina ? [{ tipo: 'landing', estado: 'listo', contenido: pagina, publicadoUrl: null, archivos: [] }] : [],
    });
    const r = await CONSTRUCTORAS_LANDING.liga_unica!(ctx);
    const contenido = r.contenido as import('./esquema').ContenidoLigaUnica;
    return { contenido, html: dibujarLigaUnica(contenido, ctx.kit, ctx.negocio, { borrador: false }) };
  };

  it('con la foto de ambiente de su página, con su crédito al pie', async () => {
    const { contenido, html } = await liga({ ...contenidoBase(), estiloImagenes: 'fotos', ambiente: ambienteDe(2) });
    expect(contenido.portada?.credito?.catalogo).toBe('Wikimedia Commons');
    expect(html).toContain('class="portada"><img src="/f/amb0/ambiente-1.jpg"');
    expect(html).toContain('Imagen ilustrativa:');
    expect(html).toMatch(/alt="Tacos al pastor \(imagen ilustrativa\)"/);
  });

  it('sin página: portada ilustrada con sus colores; con "solo mis colores": sin portada', async () => {
    const sola = await liga(null);
    expect(sola.html).toMatch(/class="portada portada--arte"[^>]*><svg class="ilustracion"/);
    expect(sola.html).not.toContain('Imagen ilustrativa');
    const colores = await liga({ ...contenidoBase(), estiloImagenes: 'colores' });
    expect(colores.html).not.toContain('class="portada');
  });
});

/* ─────────── La constructora ─────────── */

describe('constructora: "¿Cómo la prefieres?"', () => {
  const negocio = { slug: 'el-fogon', nombre: 'Taquería El Fogón', giro: 'Taquería', frase: 'Tacos al pastor en Guadalajara', ciudad: 'Guadalajara', whatsapp: '3312345678', tipo: 'fisico' as const, cliente: 'personas' as const, perfil: { queVende: 'Tacos al pastor' } };

  it('sin elección usa fotos de muestra (con aviso en la ficha) y pregunta cómo la prefiere, ya marcada', async () => {
    const { traer } = traerFalso([1, 2, 3, 4].map((i) => pagina(i)));
    configurarFotosLibres({ traer });
    const arnes = crearArnes({ carpeta: 'D5/pruebas', negocio, kit: kitNeutro('Taquería El Fogón'), lecturas: {} });
    const r = await CONSTRUCTORAS_LANDING.landing!(arnes.contextoConstruccion('landing', { activos: [] }));
    const c = r.contenido as ContenidoLanding;
    expect(c.estiloImagenes).toBe('fotos');
    expect(c.ambiente?.length).toBe(3);
    const opciones = r.vista.find((b): b is Extract<BloqueVista, { tipo: 'opciones' }> => b.tipo === 'opciones')!;
    expect(opciones.pregunta).toBe('¿Cómo la prefieres?');
    expect(opciones.elegida).toBe('estilo_fotos');
    expect(opciones.opciones.map((o) => o.titulo)).toEqual(['Con fotos reales', 'Con ilustraciones', 'Solo mis colores']);
    expect(opciones.opciones.every((o) => o.imagenUrl?.startsWith('/f/'))).toBe(true);
    expect(r.vista.some((b) => b.tipo === 'aviso' && /de muestra/.test(b.texto) && /no son de tu negocio/.test(b.texto))).toBe(true);
    // Una sola pregunta en su chat; pedir sus fotos queda como tarea ("en lugar de las de muestra").
    expect(r.preguntas?.length).toBeLessThanOrEqual(1);
    expect(r.tareas?.find((t) => t.clave === 'pagina_fotos')?.detalle).toMatch(/de muestra/);
  });

  it('ir a ilustraciones y volver a fotos regresa las mismas fotos, sin buscar otra vez', async () => {
    const { traer, pedidos } = traerFalso([1, 2, 3, 4].map((i) => pagina(i)));
    configurarFotosLibres({ traer });
    const arnes = crearArnes({ carpeta: 'D5/pruebas', negocio, kit: kitNeutro('Taquería El Fogón'), lecturas: {} });
    const v1 = (await CONSTRUCTORAS_LANDING.landing!(arnes.contextoConstruccion('landing', { activos: [] }))).contenido as ContenidoLanding;
    const buscadas = pedidos.length;
    expect(v1.ambiente?.length).toBe(3);
    const ctx2 = arnes.contextoConstruccion('landing', { activos: [], version: 2, anterior: { numero: 1, contenido: v1, comentarioDueno: null }, opcionElegida: 'estilo_ilustraciones' });
    const v2 = (await CONSTRUCTORAS_LANDING.landing!(ctx2)).contenido as ContenidoLanding;
    expect(v2.estiloImagenes).toBe('ilustraciones');
    expect(v2.ambiente?.map((a) => a.url)).toEqual(v1.ambiente?.map((a) => a.url));
    expect(dibujarLanding(v2, ctx2.kit, ctx2.negocio, { borrador: false })).not.toContain('Imágenes ilustrativas');
    const v3 = (await CONSTRUCTORAS_LANDING.landing!(arnes.contextoConstruccion('landing', { activos: [], version: 3, anterior: { numero: 2, contenido: v2, comentarioDueno: null }, opcionElegida: 'estilo_fotos' }))).contenido as ContenidoLanding;
    expect(v3.estiloImagenes).toBe('fotos');
    expect(v3.ambiente?.map((a) => a.url)).toEqual(v1.ambiente?.map((a) => a.url));
    expect(pedidos.length).toBe(buscadas);
  });

  it('elegir otro estilo rehace la página sin volver a escribir los textos', async () => {
    configurarFotosLibres({ apagadas: true });
    const arnes = crearArnes({ carpeta: 'D5/pruebas', negocio, kit: kitNeutro('Taquería El Fogón'), lecturas: {} });
    const v1 = await CONSTRUCTORAS_LANDING.landing!(arnes.contextoConstruccion('landing', { activos: [] }));
    const c1 = v1.contenido as ContenidoLanding;
    // Sin fotos (búsqueda apagada y sin fotos suyas): ilustraciones, nunca vacía.
    expect(c1.estiloImagenes).toBe('ilustraciones');
    const ctx = arnes.contextoConstruccion('landing', { activos: [], version: 2, anterior: { numero: 1, contenido: c1, comentarioDueno: null }, opcionElegida: 'estilo_colores' });
    const espia = vi.spyOn(ctx.ia, 'generarEstructurado');
    const v2 = await CONSTRUCTORAS_LANDING.landing!(ctx);
    const c2 = v2.contenido as ContenidoLanding;
    expect(espia).not.toHaveBeenCalled();
    expect(c2.estiloImagenes).toBe('colores');
    expect(c2.heroe.titular).toBe(c1.heroe.titular);
    expect(v2.vista.find((b) => b.tipo === 'opciones')).toMatchObject({ elegida: 'estilo_colores' });
  });

  it('al rehacer: lo que eligió el dueño se respeta; lo automático vuelve a buscar lo mejor (sus fotos nuevas)', async () => {
    configurarFotosLibres({ apagadas: true });
    const arnes = crearArnes({ carpeta: 'D5/pruebas', negocio, kit: kitNeutro('Taquería El Fogón'), lecturas: {} });
    const v1 = (await CONSTRUCTORAS_LANDING.landing!(arnes.contextoConstruccion('landing', { activos: [] }))).contenido as ContenidoLanding;
    expect(v1.estiloImagenes).toBe('ilustraciones');
    expect(v1.estiloElegido).toBeUndefined();
    // Ya mandó una foto suya: al rehacer (por otra razón) la página la usa.
    const foto = await arnes.archivos.guardar({ nombre: 'mia.jpg', mime: 'image/jpeg', bytes: jpegDeVerdad(960), origen: 'dueno' });
    arnes.negocio.perfil = { ...arnes.negocio.perfil, fotos: [foto.id] };
    const v2 = (await CONSTRUCTORAS_LANDING.landing!(arnes.contextoConstruccion('landing', { activos: [], version: 2, anterior: { numero: 1, contenido: v1, comentarioDueno: 'más formal' }, instruccion: 'más formal' }))).contenido as ContenidoLanding;
    expect(v2.estiloImagenes).toBe('fotos');
    expect(v2.fotos[0]).toMatchObject({ archivoId: foto.id, ancho: 960, alto: 640 });
    // Si eligió "Solo mis colores", se queda así aunque tenga fotos.
    const v3 = (await CONSTRUCTORAS_LANDING.landing!(arnes.contextoConstruccion('landing', { activos: [], version: 3, anterior: { numero: 2, contenido: v2, comentarioDueno: null }, opcionElegida: 'estilo_colores' }))).contenido as ContenidoLanding;
    expect(v3).toMatchObject({ estiloImagenes: 'colores', estiloElegido: true });
    const v4 = (await CONSTRUCTORAS_LANDING.landing!(arnes.contextoConstruccion('landing', { activos: [], version: 4, anterior: { numero: 3, contenido: v3, comentarioDueno: 'más corto' }, instruccion: 'más corto' }))).contenido as ContenidoLanding;
    expect(v4.estiloImagenes).toBe('colores');
  });

  it('cuando manda sus fotos ("Usa las fotos nuevas que te acabo de mandar") se usan sin reescribir textos ni buscar otras', async () => {
    expect(soloPideSusFotos('Usa las fotos nuevas que te acabo de mandar.')).toBe(true);
    expect(soloPideSusFotos('Pon mis fotos')).toBe(true);
    expect(soloPideSusFotos('Cambia las fotos por otras')).toBe(false);
    expect(pideOtrasFotos('Usa las fotos nuevas que te acabo de mandar.')).toBe(false);
    configurarFotosLibres({ apagadas: true });
    const arnes = crearArnes({ carpeta: 'D5/pruebas', negocio, kit: kitNeutro('Taquería El Fogón'), lecturas: {} });
    const v1 = (await CONSTRUCTORAS_LANDING.landing!(arnes.contextoConstruccion('landing', { activos: [] }))).contenido as ContenidoLanding;
    const foto = await arnes.archivos.guardar({ nombre: 'mia.jpg', mime: 'image/jpeg', bytes: jpegDeVerdad(960), origen: 'dueno' });
    arnes.negocio.perfil = { ...arnes.negocio.perfil, fotos: [foto.id] };
    const ctx = arnes.contextoConstruccion('landing', { activos: [], version: 2, anterior: { numero: 1, contenido: v1, comentarioDueno: null }, instruccion: 'Usa las fotos nuevas que te acabo de mandar.' });
    const espia = vi.spyOn(ctx.ia, 'generarEstructurado');
    const r = await CONSTRUCTORAS_LANDING.landing!(ctx);
    const v2 = r.contenido as ContenidoLanding;
    expect(v2).toMatchObject({ estiloImagenes: 'fotos', estiloElegido: true });
    expect(v2.heroe.titular).toBe(v1.heroe.titular);
    expect(v2.fotos[0].archivoId).toBe(foto.id);
    // Solo se revisaron sus fotos con vista (para escoger la portada); los textos no se volvieron a escribir.
    expect(espia.mock.calls.every(([o]) => (o as { etiqueta?: string }).etiqueta === 'construir:landing:fotos-negocio')).toBe(true);
    expect(r.vista.some((b) => b.tipo === 'aviso' && /quedó casi igual/.test(b.texto))).toBe(false);
  });

  it('si ya escogió un estilo en otra solución (notas.estilo_imagenes), la página lo usa sin volver a preguntar', async () => {
    const { traer, pedidos } = traerFalso([1, 2, 3].map((i) => pagina(i)));
    configurarFotosLibres({ traer });
    const arnes = crearArnes({ carpeta: 'D5/pruebas', negocio: { ...negocio, perfil: { ...negocio.perfil, notas: { estilo_imagenes: 'ilustraciones' } } }, kit: kitNeutro('x'), lecturas: {} });
    const r = await CONSTRUCTORAS_LANDING.landing!(arnes.contextoConstruccion('landing', { activos: [] }));
    expect(r.contenido as ContenidoLanding).toMatchObject({ estiloImagenes: 'ilustraciones', estiloElegido: true });
    // Con ilustraciones no se buscan fotos.
    expect(pedidos.length).toBe(0);
    expect(r.vista.find((b) => b.tipo === 'opciones')).toMatchObject({ elegida: 'estilo_ilustraciones' });
  });

  it('las fotos de un perfil que no está confirmado como suyo no se usan', async () => {
    configurarFotosLibres({ apagadas: true });
    const arnes = crearArnes({
      carpeta: 'D5/pruebas',
      negocio,
      kit: kitNeutro('Taquería El Fogón'),
      lecturas: {
        instagram: {
          red: 'instagram', url: 'https://www.instagram.com/otro.negocio/', usuario: 'otro.negocio', nombre: 'Otro', descripcion: null, seguidores: 10, enlace: null, fotoPerfilId: null,
          publicaciones: [{ fecha: null, texto: 'Tacos', url: null, imagenId: 'img-ajena', meGusta: null }], ultimaPublicacion: null, comoSeLeyo: 'lector', leidoEn: '2026-12-11',
        },
      },
    });
    const ctx = arnes.contextoConstruccion('landing', { activos: [{ id: 'a1', tipo: 'instagram', url: 'https://www.instagram.com/el.fogon/', origen: 'dueno', confirmado: 'si', titulo: null, descripcion: null, imagenUrl: null }] });
    const r = await CONSTRUCTORAS_LANDING.landing!(ctx);
    expect((r.contenido as ContenidoLanding).fotos).toEqual([]);
  });
});
