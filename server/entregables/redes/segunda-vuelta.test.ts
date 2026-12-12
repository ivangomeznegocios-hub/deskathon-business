/**
 * Pruebas de la segunda vuelta del carril F (F2): H-02 (frase cruda) y H-26 (negocio sin nombre).
 */
import { describe, expect, it } from 'vitest';
import { CATALOGO, RAMA_DE_ENTREGABLE } from '../../../shared/catalogo';
import type { TipoEntregable } from '../../../shared/contrato';
import { crearArnes } from '../../arnes';
import type { ContextoConstruccion } from '../../tipos';
import { CONSTRUCTORAS_GOOGLE } from '../google';
import { CONSTRUCTORAS_PUBLICIDAD } from '../publicidad';
import { CONSTRUCTORAS_REDES } from './index';
import { haceCuantoTiempo } from './comun';
import { hashtagNatural, ofertaDesdeFrase } from './negocio';

/**
 * El arnés arma el contexto desde la habitación del catálogo que construye ese tipo. Los tipos sin habitación propia
 * (el `anuncios` de antes, que hoy es solo revisión, o uno nuevo que todavía no entra al catálogo) se arman desde
 * otra habitación de la misma hormiguita, con su propio `tipo`.
 */
function contexto(arnes: ReturnType<typeof crearArnes>, tipo: TipoEntregable, extra: Partial<ContextoConstruccion> = {}): ContextoConstruccion {
  const propia = CATALOGO.some((e) => e.solucion === tipo && !e.principal);
  const base = propia ? tipo : (CATALOGO.find((e) => e.hormiga === RAMA_DE_ENTREGABLE[tipo] && e.solucion && !e.principal)?.solucion as TipoEntregable);
  return arnes.contextoConstruccion(base, { ...extra, tipo });
}

describe('Carril F2 · frase del dueño y negocio sin nombre', () => {
  it('H-02: la oferta sale limpia de la frase cruda', () => {
    expect(ofertaDesdeFrase('Nos dedicamos a vendo pasteles para bodas, se llama dulce lupita', null, null)).toBe('pasteles para bodas');
    expect(ofertaDesdeFrase('Me dedico a arreglar bicicletas en Puebla', null, 'Puebla')).toBe('arreglo de bicicletas');
    expect(ofertaDesdeFrase('Tenemos una taquería en el Centro de la Ciudad de México, se llama Los Cocuyos', null, null)).toBe('taquería');
    // "Arreglo" y "Diseño" también son sustantivos: no se repite la preposición ("arreglo de de bicicletas").
    expect(ofertaDesdeFrase('Arreglo de bicicletas', null, null)).toBe('arreglo de bicicletas');
    expect(ofertaDesdeFrase('Diseño de logotipos', null, null)).toBe('diseño de logotipos');
  });

  it('H-26: sin nombre, ninguna constructora dice "Tu negocio" como nombre ni "Somos …"', async () => {
    const arnes = crearArnes({
      carpeta: 'F2-test-sin-nombre',
      lecturas: {},
      kit: {
        nombre: 'Tu negocio',
        eslogan: null,
        colores: { primario: '#1F3A5F', secundario: '#F3EDE4', acento: '#D97706', fondo: '#FFFDF9', texto: '#231F20' },
        tipografias: { titulos: 'Plus Jakarta Sans', cuerpo: 'Plus Jakarta Sans' },
        logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
        voz: null,
        estiloVisual: null,
        origen: 'neutra',
      },
      negocio: { nombre: null, frase: 'Vendo tamales ricos', giro: null, tipo: null, cliente: null, ciudad: null, whatsapp: null, perfil: { queVende: 'Tamales ricos' } },
    });
    const tipos = ['semana1', 'ficha_google', 'busquedas_objetivo', 'texto_asistentes', 'anuncios_meta', 'anuncios_google'] as const;
    const todas = { ...CONSTRUCTORAS_REDES, ...CONSTRUCTORAS_GOOGLE, ...CONSTRUCTORAS_PUBLICIDAD };
    for (const tipo of tipos) {
      const res = await todas[tipo]!(contexto(arnes, tipo, { activos: [], hallazgos: [] }));
      const texto = JSON.stringify({ vista: res.vista, contenido: res.contenido });
      expect(texto, tipo).not.toMatch(/Tu negocio[^a-z ]|TU NEGOCIO|Somos Tu|Somos Tamales/);
      if (tipo === 'ficha_google') {
        const campos = res.vista.find((b) => b.tipo === 'campos');
        const nombre = campos && campos.tipo === 'campos' ? campos.campos.find((c) => c.etiqueta.startsWith('Nombre')) : null;
        expect(nombre?.copiable).toBe(false);
      }
    }
  }, 120_000);

  it('La portada de redes no repite el nombre (la plantilla ya lo pone): dice qué haces o invita a pedir', async () => {
    const kit = {
      eslogan: null,
      colores: { primario: '#1F3A5F', secundario: '#F3EDE4', acento: '#D97706', fondo: '#FFFDF9', texto: '#231F20' },
      tipografias: { titulos: 'Plus Jakarta Sans', cuerpo: 'Plus Jakarta Sans' },
      logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
      voz: null,
      estiloVisual: null,
      origen: 'neutra' as const,
    };
    const conNombre = crearArnes({
      carpeta: 'F2-test-portada',
      lecturas: {},
      kit: { ...kit, nombre: 'Bici Clínica' },
      negocio: { nombre: 'Bici Clínica', frase: 'Arreglo bicicletas en Puebla', giro: null, tipo: null, cliente: null, ciudad: 'Puebla', whatsapp: null, perfil: { queVende: 'Arreglo de bicicletas' } },
    });
    const a = await CONSTRUCTORAS_REDES.perfiles_redes!(conNombre.contextoConstruccion('perfiles_redes', { activos: [], hallazgos: [] }));
    const ca = a.contenido as { portadaTitulo: string; portadaSubtitulo: string };
    expect(ca.portadaTitulo).toBe('Arreglo de bicicletas en Puebla');
    expect(ca.portadaSubtitulo.length).toBeGreaterThan(5);

    const sinNombre = crearArnes({
      carpeta: 'F2-test-portada-sin-nombre',
      lecturas: {},
      kit: { ...kit, nombre: 'Tu negocio' },
      negocio: { nombre: null, frase: 'Vendo tamales ricos', giro: null, tipo: null, cliente: null, ciudad: null, whatsapp: null, perfil: { queVende: 'Tamales ricos' } },
    });
    const b = await CONSTRUCTORAS_REDES.perfiles_redes!(sinNombre.contextoConstruccion('perfiles_redes', { activos: [], hallazgos: [] }));
    const cb = b.contenido as { portadaTitulo: string };
    expect(cb.portadaTitulo).not.toMatch(/tamales ricos|tu negocio/i);
    expect(cb.portadaTitulo).toMatch(/^Haz tu pedido/);
  }, 120_000);

  it('H-33: el tiempo sin publicar se dice como lo diría una persona', () => {
    expect(haceCuantoTiempo(1320)).toBe('más de 3 años y medio');
    expect(haceCuantoTiempo(1445)).toBe('casi 4 años');
    expect(haceCuantoTiempo(75)).toBe('más de 2 meses');
  });

  it('Hashtags que sí se buscan: con su "de" y sin tres palabras pegadas (nota de B3)', () => {
    expect(hashtagNatural('pasteles de boda y de eventos hechos a la medida')).toBe('#PastelesDeBoda');
    expect(hashtagNatural('pasteles de tres leches y para fiestas')).toBe('#PastelesDeTresLeches');
    expect(hashtagNatural('tamales ricos')).toBe('#TamalesRicos');
  });

  it('H-45: el anuncio de búsqueda en Google cabe tal cual (30 y 90 letras), sin "…"', async () => {
    const arnes = crearArnes({
      carpeta: 'F2-test-h45',
      negocio: { nombre: 'Pastelería Doña Chela', frase: 'Hago pasteles de tres leches y para fiestas en Puebla', giro: null, tipo: null, cliente: null, ciudad: 'Puebla', whatsapp: '2221234567', perfil: { queVende: 'Pasteles de tres leches y para fiestas' } },
    });
    const sitio = { id: 'act-sitio', tipo: 'sitio', url: 'https://donachela.example.mx', origen: 'dueno', confirmado: 'si', titulo: null, descripcion: null, imagenUrl: null } as const;
    const res = await CONSTRUCTORAS_PUBLICIDAD.anuncios_google!(arnes.contextoConstruccion('anuncios_google', { activos: [sitio] as never }));
    const c = res.contenido as { anuncios: { plataforma: string; titular: string; texto: string }[] };
    const google = c.anuncios.find((a) => /google/i.test(a.plataforma));
    expect(google).toBeTruthy();
    expect(google!.titular.length).toBeLessThanOrEqual(30);
    expect(google!.texto.length).toBeLessThanOrEqual(90);
    expect(JSON.stringify(c.anuncios)).not.toContain('…');
    expect(google!.texto).toMatch(/[.!]$/);
  }, 120_000);

  it('Con nombre y descripción muy largos: ningún texto cortado con "…" y el nombre nunca a medias', async () => {
    const nombre = 'Pastelería y Repostería Fina Doña Chela de Puebla';
    const arnes = crearArnes({
      carpeta: 'F2-test-largos',
      negocio: {
        nombre,
        frase: 'Hago pasteles de tres leches y para fiestas, bodas, bautizos, primeras comuniones y graduaciones en Puebla',
        giro: null,
        tipo: null,
        cliente: null,
        ciudad: 'Puebla',
        whatsapp: '2221234567',
        perfil: {
          queVende: 'Pasteles de tres leches y para fiestas, bodas, bautizos, primeras comuniones y graduaciones hechos a mano',
          productos: [
            { nombre: 'Pastel de tres leches con fresas naturales y crema batida casera', descripcion: 'De medio kilo a cinco kilos, decorado a mano con fruta de temporada', fuente: 'dueno' },
            { nombre: 'Gelatinas artísticas para mesas de postres de eventos grandes', descripcion: null, fuente: 'dueno' },
          ],
        },
      } as never,
    });
    const todas = { ...CONSTRUCTORAS_REDES, ...CONSTRUCTORAS_GOOGLE, ...CONSTRUCTORAS_PUBLICIDAD };
    for (const [tipo, fn] of Object.entries(todas)) {
      const res = await fn!(contexto(arnes, tipo as TipoEntregable));
      const texto = JSON.stringify({ vista: res.vista, contenido: res.contenido });
      expect(texto, tipo).not.toContain('…');
      if (tipo === 'semana1') {
        const titulos = (res.contenido as { publicaciones: { tituloImagen: string }[] }).publicaciones.map((p) => p.tituloImagen);
        expect(titulos[0]).toBe(`Somos ${nombre}`);
        expect(titulos).toContain('Pastel de tres leches');
      }
    }
  }, 180_000);

  it('Negocio que le vende a empresas (maquila sin WhatsApp): sin repetir con quién trabaja ni el verbo, y sin marcar género', async () => {
    const arnes = crearArnes({
      carpeta: 'F2-test-maquila',
      lecturas: {},
      kit: {
        nombre: 'Textiles Ordaz',
        eslogan: null,
        colores: { primario: '#1F3A5F', secundario: '#F3EDE4', acento: '#D97706', fondo: '#FFFDF9', texto: '#231F20' },
        tipografias: { titulos: 'Plus Jakarta Sans', cuerpo: 'Plus Jakarta Sans' },
        logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
        voz: null,
        estiloVisual: null,
        origen: 'neutra',
      },
      negocio: {
        nombre: 'Textiles Ordaz',
        frase: 'Maquila de playeras para marcas, se llama Textiles Ordaz',
        giro: 'Maquila de playeras',
        tipo: 'fisico',
        cliente: 'empresas',
        ciudad: 'León',
        whatsapp: null,
        perfil: { queVende: 'Maquila de playeras para marcas' },
      },
    });
    const todas = { ...CONSTRUCTORAS_REDES, ...CONSTRUCTORAS_GOOGLE, ...CONSTRUCTORAS_PUBLICIDAD };
    const textos: Record<string, string> = {};
    for (const tipo of ['semana1', 'perfiles_redes', 'ficha_google', 'respuestas_resenas', 'texto_asistentes', 'anuncios_meta'] as const) {
      const res = await todas[tipo]!(contexto(arnes, tipo, { activos: [], hallazgos: [] }));
      textos[tipo] = JSON.stringify({ vista: res.vista, contenido: res.contenido });
      // "Maquila de playeras para marcas" ya dice con quién trabaja.
      expect(textos[tipo], tipo).not.toMatch(/Trabaja(mos)? con marcas/);
      // Ni "Mándanos cantidad… Mándanos mensaje" ni "Escríbenos hoy… Escríbenos por WhatsApp" en la misma frase.
      expect(textos[tipo], tipo).not.toMatch(/Mándanos [^."]*\. Mándanos|Escríbenos hoy/);
    }
    // Reseñas: sin "marcas y empresas contentos" y sin mandarlo a un WhatsApp que no tiene.
    expect(textos.respuestas_resenas).toContain('que ya confían en ti');
    expect(textos.respuestas_resenas).not.toMatch(/contentos|Por WhatsApp/);
    // Anuncio "Cómo cotizar": empieza por cómo contactar, no por el paso 2.
    expect(textos.anuncios_meta).toContain('Mándanos mensaje hoy. Te enviamos tu cotización con tiempos y arrancamos tu pedido.');
  }, 120_000);

  it('H-46: Visibilidad no repite la pregunta de la ficha; si la revisión ya la pidió, mis constructoras no agregan otra', async () => {
    const arnes = crearArnes({
      carpeta: 'F2-test-h46',
      lecturas: {},
      negocio: { nombre: 'Pastelería Doña Chela', frase: 'Hago pasteles para bodas en Puebla', giro: null, tipo: null, cliente: null, ciudad: 'Puebla', whatsapp: '2221234567', perfil: { queVende: 'Pasteles para bodas' } } as never,
    });
    const tipos = ['ficha_google', 'respuestas_resenas', 'qr_resenas', 'tabla_correcciones', 'busquedas_objetivo', 'texto_asistentes'] as const;
    const contar = async (yaPidio: boolean) => {
      let total = 0;
      for (const tipo of tipos) {
        const ctx = arnes.contextoConstruccion(tipo, { activos: [], hallazgos: [] });
        const camaras = ctx.camaras.map((c) =>
          yaPidio && (c.clave === 'visibilidad.ficha' || c.clave === 'visibilidad.resenas')
            ? { ...c, semaforo: 'gris' as const, necesita: { tipo: 'dato' as const, texto: 'Pásame el enlace de tu ficha de Google Maps (o una captura de ella)' } }
            : { ...c, necesita: null },
        );
        const res = await CONSTRUCTORAS_GOOGLE[tipo]!({ ...ctx, camaras });
        total += res.preguntas?.length ?? 0;
      }
      return total;
    };
    expect(await contar(true)).toBe(0);
    expect(await contar(false)).toBe(1);
  }, 180_000);
});
