/**
 * D6 · Página con personalidad: la familia de composición cambia al rehacer sin comentario, la primera versión toma
 * la que sugiere su marca cuando su giro no trae una, la portada con foto se compone distinto según la familia y el
 * tema oscuro no deja la portada como lo más brillante de la página.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { crearArnes } from '../../arnes';
import { crearRutasPublicas, type NucleoPublico } from '../../rutas/publico';
import type { KitMarca, SitioGuardado } from '../../tipos';
import { CONSTRUCTORAS_LANDING, dibujarLanding, type ContenidoLanding } from '.';
import { configurarFotosLibres } from './constructora';
import { estiloPedidoPorElDueno, familiaPorMarca, otraFamilia, pideOtraPropuesta, type EstiloLanding } from './estilo';

const kitTaller: KitMarca = {
  nombre: 'Taller Hermanos Garza',
  eslogan: 'Tu coche en manos de confianza',
  colores: { primario: '#C2410C', secundario: '#1C1917', acento: '#FACC15', fondo: '#F5F5F4', texto: '#1C1917' },
  tipografias: { titulos: 'Oswald', cuerpo: 'Inter' },
  logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
  voz: { tono: 'Directa, honesta y de confianza', palabrasSi: [], palabrasNo: [] },
  estiloVisual: 'industrial con contraste',
  origen: 'propuesta',
};
const taller = {
  slug: 'taller-garza',
  nombre: 'Taller Hermanos Garza',
  frase: 'Taller mecánico en Monterrey: afinaciones y frenos',
  giro: 'Taller mecánico automotriz',
  tipo: 'fisico' as const,
  cliente: 'personas' as const,
  ciudad: 'Monterrey',
  whatsapp: '8111223344',
  perfil: { queVende: 'Afinaciones y frenos' },
};
const OTRA = 'Hazlo de nuevo con otra propuesta distinta.';

afterEach(() => configurarFotosLibres({}));

describe('lo que pide el dueño para el estilo', () => {
  it('separa tema y familia de sus palabras', () => {
    expect(estiloPedidoPorElDueno('Hazla más oscura y elegante, con fotos de castillos')).toEqual({ tema: 'oscuro', estilo: 'empresa' });
    expect(estiloPedidoPorElDueno('Más sencilla')).toEqual({ estilo: 'oficio' });
    expect(estiloPedidoPorElDueno('con fotos de castillos')).toEqual({});
    expect(estiloPedidoPorElDueno(OTRA)).toEqual({});
  });

  it('reconoce el «Hazlo de nuevo» sin comentario', () => {
    expect(pideOtraPropuesta(OTRA)).toBe(true);
    expect(pideOtraPropuesta('Más rosa, por favor')).toBe(false);
    expect(pideOtraPropuesta(null)).toBe(false);
  });

  it('otra familia nunca es la que está viendo ni la de su primera versión, y cambia en cada vuelta', () => {
    const todas: EstiloLanding[] = ['calido', 'creativo', 'oficio', 'empresa', 'industrial', 'tienda'];
    for (const inicial of todas) {
      let actual = inicial;
      const vistas: EstiloLanding[] = [inicial];
      for (let version = 2; version <= 6; version++) {
        const nueva = otraFamilia(actual, inicial, version);
        expect(nueva).not.toBe(actual);
        expect(nueva).not.toBe(inicial);
        expect(nueva).not.toBe('tienda');
        vistas.push(nueva);
        actual = nueva;
      }
      expect(new Set(vistas).size).toBeGreaterThanOrEqual(3);
    }
  });

  it('la familia que sugiere la marca sale de cómo se ve y, si no dice nada, de cómo habla', () => {
    expect(familiaPorMarca(kitTaller)).toBe('industrial');
    expect(familiaPorMarca({ ...kitTaller, estiloVisual: 'romántico con encaje' })).toBe('calido');
    expect(familiaPorMarca({ ...kitTaller, estiloVisual: 'sobrio y elegante' })).toBe('empresa');
    expect(familiaPorMarca({ ...kitTaller, estiloVisual: null, voz: { tono: 'Cercana y alegre', palabrasSi: [], palabrasNo: [] } })).toBe('calido');
    expect(familiaPorMarca({ ...kitTaller, estiloVisual: 'limpio', voz: null })).toBeNull();
    expect(familiaPorMarca({ ...kitTaller, origen: 'neutra' })).toBeNull();
  });
});

describe('constructora: personalidad desde la primera versión y al rehacer', () => {
  it('un giro sin familia propia toma la de su marca; «Hazlo de nuevo» sin comentario cambia de composición cada vez', async () => {
    configurarFotosLibres({ apagadas: true });
    const arnes = crearArnes({ carpeta: 'D6/pruebas', negocio: taller, kit: kitTaller, lecturas: {} });
    const v1 = (await CONSTRUCTORAS_LANDING.landing!(arnes.contextoConstruccion('landing', { activos: [] }))).contenido as ContenidoLanding;
    expect(v1.variante).toBe('general');
    expect(v1.estilo).toBe('industrial');
    expect(v1.tema).toBeUndefined();

    const v2 = (
      await CONSTRUCTORAS_LANDING.landing!(
        arnes.contextoConstruccion('landing', { activos: [], version: 2, anterior: { numero: 1, contenido: v1, comentarioDueno: null }, instruccion: OTRA }),
      )
    ).contenido as ContenidoLanding;
    expect(v2.estilo).toBeDefined();
    expect(v2.estilo).not.toBe(v1.estilo);

    const v3 = (
      await CONSTRUCTORAS_LANDING.landing!(
        arnes.contextoConstruccion('landing', { activos: [], version: 3, anterior: { numero: 2, contenido: v2, comentarioDueno: OTRA }, instruccion: OTRA }),
      )
    ).contenido as ContenidoLanding;
    expect([v1.estilo, v2.estilo]).not.toContain(v3.estilo);
  });

  it('con comentario hace lo que pidió y lo conserva; las notas de calidad no cambian el estilo', async () => {
    configurarFotosLibres({ apagadas: true });
    const arnes = crearArnes({ carpeta: 'D6/pruebas', negocio: taller, kit: kitTaller, lecturas: {} });
    const v1 = (await CONSTRUCTORAS_LANDING.landing!(arnes.contextoConstruccion('landing', { activos: [] }))).contenido as ContenidoLanding;
    const v2 = (
      await CONSTRUCTORAS_LANDING.landing!(
        arnes.contextoConstruccion('landing', { activos: [], version: 2, anterior: { numero: 1, contenido: v1, comentarioDueno: null }, instruccion: 'Más oscura y elegante' }),
      )
    ).contenido as ContenidoLanding;
    expect(v2.tema).toBe('oscuro');
    expect(v2.estilo).toBe('empresa');
    // Una corrección de calidad que habla de "fondo claro" no le quita lo oscuro que pidió el dueño.
    const v3 = (
      await CONSTRUCTORAS_LANDING.landing!(
        arnes.contextoConstruccion('landing', {
          activos: [],
          version: 3,
          anterior: { numero: 2, contenido: v2, comentarioDueno: 'Más oscura y elegante' },
          instruccion: 'Quita la sección de preguntas\n\nCorrecciones de la revisión de calidad: el botón se ve mejor sobre fondo blanco y más sencillo.',
        }),
      )
    ).contenido as ContenidoLanding;
    expect(v3.tema).toBe('oscuro');
    expect(v3.estilo).toBe('empresa');
  });
});

describe('dibujo: portada según la familia y tema oscuro', () => {
  async function base(): Promise<{ contenido: ContenidoLanding; ctx: ReturnType<ReturnType<typeof crearArnes>['contextoConstruccion']> }> {
    configurarFotosLibres({ apagadas: true });
    const arnes = crearArnes({ carpeta: 'D6/pruebas', negocio: taller, kit: kitTaller, lecturas: {} });
    const ctx = arnes.contextoConstruccion('landing', { activos: [] });
    const contenido = (await CONSTRUCTORAS_LANDING.landing!(ctx)).contenido as ContenidoLanding;
    contenido.estiloImagenes = 'fotos';
    contenido.ambiente = [
      {
        url: '/f/abc123/ambiente-1.jpg',
        ancho: 1280,
        alto: 853,
        alt: 'Herramientas sobre un banco de trabajo',
        origen: 'libre',
        credito: { titulo: 'Tools', autor: 'Ana', licencia: 'CC BY-SA 4.0', licenciaUrl: 'https://creativecommons.org/licenses/by-sa/4.0', fuenteUrl: 'https://commons.wikimedia.org/wiki/File:Tools.jpg', catalogo: 'Wikimedia Commons' },
      },
    ];
    return { contenido, ctx };
  }

  it('con foto: enmarcada en oficio y tienda, a todo lo ancho en cálido, dividida en empresa; siempre con su crédito', async () => {
    const { contenido, ctx } = await base();
    const con = (estilo: EstiloLanding) => dibujarLanding({ ...contenido, estilo }, ctx.kit, ctx.negocio, { borrador: false });
    const oficio = con('oficio');
    expect(oficio).toMatch(/class="heroe heroe--solido[^"]*heroe--marco/);
    expect(oficio).toContain('visual-foto');
    expect(oficio).not.toContain('class="heroe-fondo"');
    expect(con('tienda')).toMatch(/class="heroe heroe--suave[^"]*heroe--marco/);
    const calido = con('calido');
    expect(calido).toMatch(/class="heroe heroe--foto/);
    expect(calido).toContain('class="heroe-fondo"');
    expect(con('empresa')).toMatch(/class="heroe heroe--foto heroe--dividido/);
    for (const html of [oficio, calido]) expect(html).toContain('Imágenes ilustrativas.');
  });

  it('en oscuro la portada sólida va sobre el tono profundo de su marca', async () => {
    const { contenido, ctx } = await base();
    const sinFotos = { ...contenido, estiloImagenes: 'colores' as const, ambiente: [], estilo: 'oficio' as const };
    expect(dibujarLanding(sinFotos, ctx.kit, ctx.negocio, { borrador: false })).toMatch(/class="heroe heroe--solido/);
    const oscura = dibujarLanding({ ...sinFotos, tema: 'oscuro' }, ctx.kit, ctx.negocio, { borrador: false });
    expect(oscura).toMatch(/class="heroe heroe--oscuro/);
    expect(oscura).toContain('class="estilo-oficio tema-oscuro"');
  });
});

describe('la red guarda solo lo publicado (pedido de AH)', () => {
  it('página publicada y letras con s-maxage; borrador, 404 y página sin confirmar sin guardar; marcos como antes', async () => {
    configurarFotosLibres({ apagadas: true });
    const arnes = crearArnes({ carpeta: 'D6/pruebas', negocio: taller, kit: kitTaller, lecturas: {} });
    const ctx = arnes.contextoConstruccion('landing', { activos: [] });
    const contenido = (await CONSTRUCTORAS_LANDING.landing!(ctx)).contenido;
    const sitio: SitioGuardado = { negocio: ctx.negocio, tipo: 'landing', version: 1, contenido, kit: ctx.kit, publicado: true };
    const nucleo: NucleoPublico = {
      leerBorrador: async (id: string) => (id === 'ent-1' ? { ...sitio, publicado: false } : null),
      leerPublicado: async (slug: string) => (slug === 'publicada' ? sitio : slug === 'sin-confirmar' ? { ...sitio, publicado: false } : null),
    };
    const app = crearRutasPublicas(() => nucleo);

    const publicada = await app.request('/s/publicada');
    expect(publicada.status).toBe(200);
    expect(publicada.headers.get('Cache-Control')).toBe('public, max-age=30, s-maxage=30, stale-while-revalidate=60');
    expect(publicada.headers.get('Content-Security-Policy')).not.toContain('frame-ancestors');
    const cotizador = await app.request('/s/publicada/cotizador');
    expect(cotizador.headers.get('Content-Security-Policy')).toContain('frame-ancestors *');

    const borrador = await app.request('/s/borrador/ent-1');
    expect(borrador.headers.get('Cache-Control')).toBe('no-store, max-age=0');
    expect(borrador.headers.get('Content-Security-Policy')).not.toContain('frame-ancestors');
    for (const ruta of ['/s/sin-confirmar', '/s/no-existe', '/s/borrador/otro']) {
      const r = await app.request(ruta);
      expect(r.status).toBe(404);
      expect(r.headers.get('Cache-Control') ?? '').not.toContain('s-maxage');
    }

    const letra = await app.request('/recursos/fuentes/inter-400.woff2');
    expect(letra.status).toBe(200);
    expect(letra.headers.get('Cache-Control')).toBe('public, max-age=31536000, s-maxage=31536000, immutable');
  });
});
