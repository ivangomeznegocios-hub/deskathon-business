/**
 * Hallazgos del carril de pruebas que se cerraron en la noche del 11 dic (carril D4):
 * H-41 (aviso de privacidad "borrador" a la vista de los clientes), H-42 (texto del QR después de publicar),
 * H-09 con IA (título en primera persona) y H-37 (tamales con textos de tacos).
 */
import { describe, expect, it } from 'vitest';
import { crearArnes } from '../../arnes';
import { kitNeutro } from '../../nucleo/kit';
import type { FilaNegocio } from '../../tipos';
import { CONSTRUCTORAS_LANDING, dibujarLanding, dibujarLigaUnica, type ContenidoLanding, type ContenidoLigaUnica } from '.';
import { separarEslogan } from './liga-unica';
import { enPrimeraPersona } from './textos';

describe('Aviso de privacidad (H-41)', () => {
  it('la nota de borrador y "revísalo con tu asesor" solo la ve el dueño en su vista previa', async () => {
    const arnes = crearArnes({ carpeta: 'D-test' });
    const ctx = arnes.contextoConstruccion('landing');
    const contenido = (await CONSTRUCTORAS_LANDING.landing!(ctx)).contenido as ContenidoLanding;

    const publicada = dibujarLanding(contenido, ctx.kit, ctx.negocio, { borrador: false });
    expect(publicada).toContain('Aviso de privacidad');
    expect(publicada).not.toMatch(/\(borrador\)/i);
    expect(publicada).not.toMatch(/asesor o abogado/);
    expect(publicada).not.toContain('class="privacidad-nota"');
    // Los encabezados del aviso se leen como encabezados, no pegados al texto.
    expect(publicada).toMatch(/<strong>1\. Quién es responsable de tus datos\.<\/strong> Dulce Lupita/);

    const descargable = dibujarLanding(contenido, ctx.kit, ctx.negocio, { borrador: false, autocontenido: true });
    expect(descargable).not.toMatch(/asesor o abogado/);

    const vistaPrevia = dibujarLanding(contenido, ctx.kit, ctx.negocio, { borrador: true });
    expect(vistaPrevia).toContain('Solo tú ves esta nota:');
    expect(vistaPrevia).toMatch(/asesor o abogado/);
    expect(vistaPrevia).toContain('Aviso de privacidad (borrador)');
  });
});

describe('Texto del QR (H-42)', () => {
  it('vale antes y después de publicar', async () => {
    const arnes = crearArnes({ carpeta: 'D-test' });
    const res = await CONSTRUCTORAS_LANDING.landing!(arnes.contextoConstruccion('landing'));
    const qr = res.vista.find((b) => b.tipo === 'qr');
    expect(qr && 'mensaje' in qr ? qr.mensaje : '').not.toMatch(/Cuando confirmes/);
    const liga = await CONSTRUCTORAS_LANDING.liga_unica!(arnes.contextoConstruccion('liga_unica'));
    const qrLiga = liga.vista.find((b) => b.tipo === 'qr');
    expect(qrLiga && 'mensaje' in qrLiga ? qrLiga.mensaje : '').not.toMatch(/cuando confirmes/i);
  });
});

describe('Título sin primera persona aunque la IA copie la frase del dueño (H-09)', () => {
  it('reconoce la primera persona sin confundir sustantivos', () => {
    expect(enPrimeraPersona('Dulce Lupita · Vendo pasteles para bodas en Puebla')).toBe(true);
    expect(enPrimeraPersona('Vendo pasteles para bodas')).toBe(true);
    expect(enPrimeraPersona('Arreglo de bicicletas en Puebla')).toBe(false);
    expect(enPrimeraPersona('Diseño gráfico para marcas')).toBe(false);
    expect(enPrimeraPersona('Pasteles para bodas en Puebla')).toBe(false);
  });

  it('si la IA escribe "Vendo…" en el título o la portada, se usa la versión en voz del negocio', async () => {
    const arnes = crearArnes({ carpeta: 'D-test' });
    const ctx = arnes.contextoConstruccion('landing');
    const ctxIA = {
      ...ctx,
      ia: {
        ...ctx.ia,
        async generarEstructurado<T>(o: Parameters<typeof ctx.ia.generarEstructurado<T>>[0]) {
          const original = await ctx.ia.generarEstructurado(o);
          const dato = original.dato as Record<string, any>;
          dato.seo.titulo = 'Dulce Lupita · Vendo pasteles para bodas en Puebla';
          dato.heroe.titular = 'Vendo pasteles para bodas';
          return { dato: dato as T, uso: { ...original.uso, modelo: 'prueba' } };
        },
      },
    };
    const contenido = (await CONSTRUCTORAS_LANDING.landing!(ctxIA)).contenido as ContenidoLanding;
    expect(contenido.seo.titulo).not.toMatch(/Vendo/);
    expect(contenido.heroe.titular).not.toMatch(/^Vendo/);
    const html = dibujarLanding(contenido, ctx.kit, ctx.negocio, { borrador: false });
    expect(/<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '').not.toMatch(/Vendo/);
  });
});

describe('Tamales sin textos de tacos (H-37)', () => {
  it('la página y la liga de "Vendo tamales ricos" no hablan de tacos y sus preguntas son de pedidos', async () => {
    const negocio: Partial<FilaNegocio> = { slug: null, nombre: null, frase: 'Vendo tamales ricos', giro: null, ciudad: 'Toluca', whatsapp: '7221234567', perfil: {} };
    const arnes = crearArnes({ carpeta: 'D-test', negocio, kit: kitNeutro(null), lecturas: {} });
    const ctx = arnes.contextoConstruccion('landing', { activos: [] });
    const contenido = (await CONSTRUCTORAS_LANDING.landing!(ctx)).contenido as ContenidoLanding;
    const html = dibujarLanding(contenido, ctx.kit, ctx.negocio, { borrador: false });
    expect(html).not.toMatch(/\btacos?\b/i);
    expect(html).toMatch(/[Tt]amales/);
    expect(contenido.preguntasFrecuentes.items.some((f) => /pedido|entregas/i.test(f.pregunta))).toBe(true);
    expect(contenido.preguntasFrecuentes.items.some((f) => /cita/i.test(f.pregunta))).toBe(false);

    const ctxLiga = arnes.contextoConstruccion('liga_unica', { activos: [] });
    const liga = (await CONSTRUCTORAS_LANDING.liga_unica!(ctxLiga)).contenido as ContenidoLigaUnica;
    expect(dibujarLigaUnica(liga, ctxLiga.kit, ctxLiga.negocio, { borrador: true })).not.toMatch(/\btacos?\b/i);
  });
});

describe('Liga única: el eslogan no se dice dos veces (visto con IA real, 21:10)', () => {
  it('si el subtítulo trae el eslogan, se le quita y el eslogan queda una sola vez', () => {
    const eslogan = 'Pasteles que cuentan tu historia';
    expect(separarEslogan('Pasteles de boda y para eventos hechos a la medida en Puebla. Pasteles que cuentan tu historia.', eslogan)).toEqual({
      eslogan,
      subtitulo: 'Pasteles de boda y para eventos hechos a la medida en Puebla.',
    });
    expect(separarEslogan('Pasteles que cuentan tu historia: pasteles de boda en Puebla', eslogan)).toEqual({ eslogan, subtitulo: 'Pasteles de boda en Puebla' });
    expect(separarEslogan('Pasteles que cuentan tu historia.', eslogan)).toEqual({ eslogan: null, subtitulo: 'Pasteles que cuentan tu historia.' });
    expect(separarEslogan('Tamales con sabor de barrio. Tamales para tu desayuno en Toluca', '«Tamales con sabor de barrio.»')).toEqual({
      eslogan: 'Tamales con sabor de barrio.',
      subtitulo: 'Tamales para tu desayuno en Toluca',
    });
    expect(separarEslogan('Arreglamos tu bici en Puebla', 'Tu bici, como nueva')).toEqual({ eslogan: 'Tu bici, como nueva', subtitulo: 'Arreglamos tu bici en Puebla' });
    expect(separarEslogan('Arreglamos tu bici en Puebla', null)).toEqual({ eslogan: null, subtitulo: 'Arreglamos tu bici en Puebla' });
  });

  it('en la página de la liga sale una sola vez', async () => {
    const arnes = crearArnes({ carpeta: 'D-test' });
    const ctx = arnes.contextoConstruccion('liga_unica');
    const liga = (await CONSTRUCTORAS_LANDING.liga_unica!(ctx)).contenido as ContenidoLigaUnica;
    const eslogan = ctx.kit.eslogan as string;
    expect(eslogan).toBeTruthy();
    const conEsloganPegado = { ...liga, subtitulo: `Pasteles de boda y para eventos hechos a la medida en Puebla. ${eslogan}.` };
    const html = dibujarLigaUnica(conEsloganPegado, ctx.kit, ctx.negocio, { borrador: false });
    const cuerpo = html.slice(html.indexOf('<body'));
    expect(cuerpo.split(eslogan).length - 1).toBe(1);
    expect(html).toContain('Pasteles de boda y para eventos hechos a la medida en Puebla.');
  });
});
