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
import { consejoSeguro } from './dominios';
import { separarEslogan } from './liga-unica';
import { enPrimeraPersona, nombreDePaginaEnEnlace, rangosSinHuecos, usuarioDeEnlace, usuarioVisible } from './textos';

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

describe('Cotizador: rangos sin huecos ni números repetidos (pedido de B3, 21:15)', () => {
  it('corrige huecos y encimados, y deja igual lo que no es un rango', () => {
    expect(rangosSinHuecos(['Hasta 30', '40 a 70', '80 a 120', 'Más de 120'])).toEqual(['Hasta 30', '31 a 70', '71 a 120', 'Más de 120']);
    // Como los escribió la IA real a las 21:05.
    expect(rangosSinHuecos(['Hasta 50', '50 a 100', '100 a 200', 'Más de 200', 'Aún no sé'])).toEqual(['Hasta 50', '51 a 100', '101 a 200', 'Más de 200', 'Aún no sé']);
    expect(rangosSinHuecos(['Menos de 100', '100 a 500', '500 a 1,000', 'Más de 1,000'])).toEqual(['Menos de 100', '100 a 500', '501 a 1,000', 'Más de 1,000']);
    expect(rangosSinHuecos(['De 10 a 20 personas', 'De 20 a 50 personas', 'Más de 60 personas'])).toEqual(['De 10 a 20 personas', 'De 21 a 50 personas', 'Más de 50 personas']);
    expect(rangosSinHuecos(['1 piso', '2 pisos', '3 pisos', '4 pisos o más'])).toEqual(['1 piso', '2 pisos', '3 pisos', '4 pisos o más']);
    expect(rangosSinHuecos(['Muestra o menos de 50', '50 a 200', '200 a 1,000', 'Más de 1,000'])).toEqual(['Muestra o menos de 50', '50 a 200', '201 a 1,000', 'Más de 1,000']);
    // Lo que se mide con decimales o no va de menos a más no se toca.
    expect(rangosSinHuecos(['1 a 2 kg', '2 a 5 kg', 'Más de 5 kg'])).toEqual(['1 a 2 kg', '2 a 5 kg', 'Más de 5 kg']);
    expect(rangosSinHuecos(['Más de 100', '50 a 100', 'Hasta 50'])).toEqual(['Más de 100', '50 a 100', 'Hasta 50']);
    expect(rangosSinHuecos(['Pastel de boda', 'Mesa de postres', 'Cupcakes'])).toEqual(['Pastel de boda', 'Mesa de postres', 'Cupcakes']);
  });

  it('la página de la pastelería ya no deja huecos aunque la IA los escriba', async () => {
    const arnes = crearArnes({ carpeta: 'D-test' });
    const ctx = arnes.contextoConstruccion('landing');
    let reemplazadas = false;
    const conHuecos = {
      ...ctx,
      ia: {
        ...ctx.ia,
        async generarEstructurado<T>(o: Parameters<typeof ctx.ia.generarEstructurado<T>>[0]) {
          const original = await ctx.ia.generarEstructurado(o);
          const dato = original.dato as Record<string, any>;
          const personas = (dato.cotizador.campos as { opciones: { etiqueta: string; valor: string }[] }[]).find((c) => c.opciones?.some((op) => /a 70/.test(op.etiqueta)));
          if (personas) {
            personas.opciones = ['Hasta 30', '40 a 70', '80 a 120', 'Más de 120'].map((t) => ({ etiqueta: t, valor: t }));
            reemplazadas = true;
          }
          return original;
        },
      },
    };
    const contenido = (await CONSTRUCTORAS_LANDING.landing!(conHuecos)).contenido as ContenidoLanding;
    expect(reemplazadas).toBe(true);
    const todas = contenido.cotizador.campos.flatMap((c) => c.opciones.map((op) => op.etiqueta));
    expect(todas).toEqual(expect.arrayContaining(['Hasta 30', '31 a 70', '71 a 120', 'Más de 120']));
    expect(todas).not.toContain('40 a 70');
    expect(todas).not.toContain('80 a 120');
    const html = dibujarLanding(contenido, ctx.kit, ctx.negocio, { borrador: false });
    expect(html).not.toContain('40 a 70');
  });
});

describe('WhatsApp que el dueño da después de armar la página', () => {
  const BICI: Partial<FilaNegocio> = {
    slug: 'bici-clinica',
    nombre: 'Bici Clínica',
    frase: 'Arreglo bicicletas en Puebla, se llama Bici Clínica',
    giro: 'Taller de bicicletas',
    tipo: 'fisico',
    cliente: 'personas',
    ciudad: 'Puebla',
    whatsapp: null,
    perfil: {},
  };

  it('la página guardada sin WhatsApp lo toma al dibujarse, sin rehacerla', async () => {
    const arnes = crearArnes({ carpeta: 'D-test', negocio: structuredClone(BICI), kit: kitNeutro('Bici Clínica'), lecturas: {} });
    const ctx = arnes.contextoConstruccion('landing', { activos: [] });
    const contenido = (await CONSTRUCTORAS_LANDING.landing!(ctx)).contenido as ContenidoLanding;
    expect(contenido.contacto.whatsapp).toBeNull();
    const antes = dibujarLanding(contenido, ctx.kit, ctx.negocio, { borrador: false });
    expect(antes).toContain('Copiar mi solicitud');
    expect(antes).not.toContain('wa.me');

    const despues = dibujarLanding(contenido, ctx.kit, { ...ctx.negocio, whatsapp: '222 555 1234' }, { borrador: false });
    expect(despues).toContain('https://wa.me/522225551234');
    expect(despues).toContain('id="cotizador-enviar"');
    expect(despues).not.toContain('id="cotizador-copiar"');
  });

  it('la liga única también', async () => {
    const arnes = crearArnes({ carpeta: 'D-test', negocio: structuredClone(BICI), kit: kitNeutro('Bici Clínica'), lecturas: {} });
    const ctx = arnes.contextoConstruccion('liga_unica', { activos: [] });
    const liga = (await CONSTRUCTORAS_LANDING.liga_unica!(ctx)).contenido as ContenidoLigaUnica;
    expect(liga.enlaces.some((e) => e.tipo === 'whatsapp')).toBe(false);
    const html = dibujarLigaUnica(liga, ctx.kit, { ...ctx.negocio, whatsapp: '222 555 1234' }, { borrador: false });
    expect(html).toContain('Escribir por WhatsApp');
    expect(html).toContain('https://wa.me/522225551234');
  });
});

describe('Dirección sin mapa y negocio sin WhatsApp con local', () => {
  it('"quita el mapa" no borra la dirección: queda como dato con su enlace para llegar', async () => {
    const arnes = crearArnes({ carpeta: 'D-test' });
    const ctx = arnes.contextoConstruccion('landing');
    const contenido = (await CONSTRUCTORAS_LANDING.landing!(ctx)).contenido as ContenidoLanding;
    const sinMapa: ContenidoLanding = { ...contenido, seccionesOcultas: [...(contenido.seccionesOcultas ?? []), 'mapa'] };
    const html = dibujarLanding(sinMapa, ctx.kit, ctx.negocio, { borrador: false });
    expect(html).not.toContain('class="tarjeta-mapa"');
    expect(html).toContain('Av. Juárez 123');
    expect(html).toContain('<span class="dato-etq">Dirección</span>');
  });

  it('sin WhatsApp pero con dirección, el cotizador dice qué hacer con la solicitud', async () => {
    const arnes = crearArnes({ carpeta: 'D-test' });
    const ctx = arnes.contextoConstruccion('landing');
    const contenido = (await CONSTRUCTORAS_LANDING.landing!(ctx)).contenido as ContenidoLanding;
    const sinCanales: ContenidoLanding = { ...contenido, contacto: { ...contenido.contacto, whatsapp: null, telefono: null, correo: null, redes: [] } };
    const html = dibujarLanding(sinCanales, ctx.kit, { ...ctx.negocio, whatsapp: null }, { borrador: false });
    expect(html).toContain('Copiar mi solicitud');
    expect(html).toContain('muéstrala cuando nos visites');
  });
});

describe('Facebook sin usuario: nunca "@people" (visto en producción, 21:17)', () => {
  const URL_PEOPLE = 'https://www.facebook.com/people/Dulce-Lupita/100063512345678/';

  it('el usuario leído "people" no cuenta; se usa el nombre de la página', () => {
    expect(usuarioVisible('people')).toBeNull();
    expect(usuarioVisible('@profile.php')).toBeNull();
    expect(usuarioVisible('100063512345678')).toBeNull();
    expect(usuarioVisible('@dulce.lupita')).toBe('dulce.lupita');
    expect(usuarioVisible('@dulce-lupita')).toBe('dulce-lupita');
    expect(usuarioVisible('Taqueria-Los-cocuyos-1543322369260267')).toBeNull();
    expect(usuarioDeEnlace('https://www.youtube.com/@dulce-lupita')).toBe('dulce-lupita');
    expect(usuarioDeEnlace('https://www.facebook.com/Taqueria-Los-cocuyos-1543322369260267')).toBeNull();
    expect(usuarioDeEnlace(URL_PEOPLE, { url: URL_PEOPLE, usuario: 'people' })).toBeNull();
    expect(usuarioDeEnlace('https://www.instagram.com/dulce.lupita/', { url: 'https://instagram.com/dulce.lupita', usuario: 'dulce.lupita' })).toBe('dulce.lupita');
    expect(nombreDePaginaEnEnlace(URL_PEOPLE)).toBe('Dulce Lupita');
    expect(nombreDePaginaEnEnlace('https://www.facebook.com/Taqueria-Los-cocuyos-1543322369260267')).toBe('Taqueria Los cocuyos');
    expect(nombreDePaginaEnEnlace('https://www.facebook.com/dulcelupita')).toBeNull();
    expect(nombreDePaginaEnEnlace('https://www.facebook.com/profile.php?id=100063512345678')).toBeNull();
    expect(nombreDePaginaEnEnlace(URL_PEOPLE, { url: URL_PEOPLE, nombre: 'Dulce Lupita Pastelería' })).toBe('Dulce Lupita Pastelería');
  });

  it('la liga única nueva, la ya guardada y la página no dicen "@people"', async () => {
    const arnes = crearArnes({ carpeta: 'D-test' });
    const activos = [
      { id: 'fb', tipo: 'facebook' as const, url: URL_PEOPLE, origen: 'dueno' as const, confirmado: 'si' as const, titulo: null, descripcion: null, imagenUrl: null },
    ];
    const lecturas = { facebook: { red: 'facebook', url: URL_PEOPLE, usuario: 'people', nombre: null, publicaciones: [] } };
    const ctx = arnes.contextoConstruccion('liga_unica', { activos, lecturas: lecturas as never });
    const liga = (await CONSTRUCTORAS_LANDING.liga_unica!(ctx)).contenido as ContenidoLigaUnica;
    const fb = liga.enlaces.find((e) => e.tipo === 'facebook');
    expect(fb?.descripcion).toBe('Dulce Lupita');
    expect(dibujarLigaUnica(liga, ctx.kit, ctx.negocio, { borrador: false })).not.toContain('@people');

    // Una liga guardada antes del arreglo se corrige sola al dibujarse.
    const vieja: ContenidoLigaUnica = { ...liga, enlaces: liga.enlaces.map((e) => (e.tipo === 'facebook' ? { ...e, descripcion: '@people' } : e)) };
    const html = dibujarLigaUnica(vieja, ctx.kit, ctx.negocio, { borrador: false });
    expect(html).not.toContain('@people');
    expect(html).toContain('Dulce Lupita');

    const ctxPagina = arnes.contextoConstruccion('landing', { activos, lecturas: lecturas as never });
    const contenido = (await CONSTRUCTORAS_LANDING.landing!(ctxPagina)).contenido as ContenidoLanding;
    expect(contenido.contacto.redes.find((r) => r.tipo === 'facebook')?.usuario ?? null).toBeNull();
    const paginaVieja: ContenidoLanding = {
      ...contenido,
      contacto: { ...contenido.contacto, redes: contenido.contacto.redes.map((r) => (r.tipo === 'facebook' ? { ...r, usuario: 'people' } : r)) },
    };
    const pagina = dibujarLanding(paginaVieja, ctxPagina.kit, ctxPagina.negocio, { borrador: false });
    expect(pagina).not.toContain('@people');
  });
});

describe('Liga única: "Cómo llegar" lleva la dirección confirmada, no el título del enlace', () => {
  it('con su enlace de Maps confirmado, el renglón dice dónde está', async () => {
    const arnes = crearArnes({ carpeta: 'D-test' });
    const ctx = arnes.contextoConstruccion('liga_unica');
    const liga = (await CONSTRUCTORAS_LANDING.liga_unica!(ctx)).contenido as ContenidoLigaUnica;
    const maps = liga.enlaces.filter((e) => e.tipo === 'google_maps');
    expect(maps).toHaveLength(1);
    expect(maps[0]!.descripcion).toMatch(/Av\. Juárez 123/);
  });
});

describe('Dominios: el consejo no recomienda uno que puede estar ocupado (visto con IA real, 21:25)', () => {
  it('si el consejo nombra dominios, terminaciones, registradores o "botones", se usa el general', () => {
    const general = 'Regístralo a tu nombre y con tu correo personal.';
    expect(consejoSeguro('Revisa que esten libres en akky.mx y registra primero dulcelupita.mx y su version .com para proteger tu nombre.', general)).toBe(general);
    expect(consejoSeguro('Si puedes, aparta el .mx y el .com.mx del mismo nombre. El registro lo haces tu con tu boton.', general)).toBe(general);
    const bueno = 'Registra el dominio a tu nombre y con tu propio correo. Antes de pagar, revisa bien cómo está escrito.';
    expect(consejoSeguro(bueno, general)).toBe(bueno);
    expect(consejoSeguro('', general)).toBe(general);
  });
});

describe('Ruta pública con red de seguridad', () => {
  it('si la base falla o la página guardada viene rota, el visitante ve una página amable (sin caché)', async () => {
    const { crearRutasPublicas } = await import('../../rutas/publico');
    const falla = crearRutasPublicas(() => ({
      async leerPublicado() {
        throw new Error('la base no contesta');
      },
      async leerBorrador() {
        throw new Error('la base no contesta');
      },
    }));
    const r1 = await falla.request('/s/dulce-lupita');
    expect(r1.status).toBe(503);
    const html1 = await r1.text();
    expect(html1).toContain('Esta página no se pudo mostrar ahorita');
    expect(html1).not.toMatch(/Internal Server Error|error 500/i);
    expect(r1.headers.get('cache-control') ?? '').toMatch(/no-store/);

    const arnes = crearArnes({ carpeta: 'D-test' });
    const rota = crearRutasPublicas(() => ({
      async leerPublicado() {
        // Pasa la revisión de forma, pero le faltan datos por dentro.
        return { negocio: arnes.negocio, tipo: 'landing', version: 1, kit: arnes.kit, publicado: true, contenido: { seo: {}, heroe: {}, queHacemos: {}, cotizador: {}, contacto: {}, avisoPrivacidad: {} } } as never;
      },
      async leerBorrador() {
        return null;
      },
    }));
    const r2 = await rota.request('/s/dulce-lupita');
    expect(r2.status).toBe(503);
    expect(await r2.text()).toContain('Vuelve a intentarlo en un momento');
    const r3 = await rota.request('/l/borrador/ent-x');
    expect(r3.status).toBe(404);
  });
});
