import { describe, expect, it, vi } from 'vitest';
import { crearArnes } from '../../arnes';
import { crearRutasPublicas, type NucleoPublico } from '../../rutas/publico';
import type { SitioGuardado } from '../../tipos';
import {
  CONSTRUCTORAS_LANDING,
  dibujarLanding,
  dibujarLigaUnica,
  type ContenidoLanding,
  type ContenidoLigaUnica,
} from '.';
import {
  asegurarContraste,
  escaparHtml,
  escaparJsonLd,
  normalizarWhatsapp,
  parBotonContraste,
  ratioContraste,
  sanitizarSvgLogo,
  validarUrl,
} from './seguridad';

describe('Seguridad, escape y contraste (Carril D)', () => {
  it('escapa etiquetas HTML peligrosas y evita ruptura en JSON-LD', () => {
    const malicioso = 'Pasteles <script>alert("xss")</script> & "más"';
    const esc = escaparHtml(malicioso);
    expect(esc).not.toContain('<script>');
    expect(esc).toContain('&lt;script&gt;');

    const json = escaparJsonLd({ nombre: '</script><script>alert(1)</script>' });
    expect(json).not.toContain('</script>');
    expect(json).toContain('\\u003c/script\\u003e');
  });

  it('valida estrictamente URLs permitidas (https, tel, mailto, rutas propias)', () => {
    expect(validarUrl('https://wa.me/5212221234567')).toBe('https://wa.me/5212221234567');
    expect(validarUrl('tel:+522221234567')).toBe('tel:+522221234567');
    expect(validarUrl('mailto:hola@dulcelupita.mx')).toBe('mailto:hola@dulcelupita.mx');
    expect(validarUrl('/f/abc123/foto.jpg', { permitirRelativaPropia: true })).toBe('/f/abc123/foto.jpg');

    // Bloquea esquemas peligrosos, HTTP inseguro y traversal
    expect(validarUrl('javascript:alert(1)')).toBeNull();
    expect(validarUrl('JAVASCRIPT:alert(1)')).toBeNull();
    expect(validarUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(validarUrl('http://sitio-inseguro.com')).toBeNull();
    expect(validarUrl('//evil.com/x')).toBeNull();
    expect(validarUrl('/f/../secreto', { permitirRelativaPropia: true })).toBeNull();
  });

  it('rechaza SVGs maliciosos y acepta SVGs limpios', () => {
    expect(sanitizarSvgLogo('<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>')).not.toBeNull();
    expect(sanitizarSvgLogo('<svg><script>alert(1)</script></svg>')).toBeNull();
    expect(sanitizarSvgLogo('<svg onload="alert(1)"></svg>')).toBeNull();
    expect(sanitizarSvgLogo('<svg><foreignObject><div>x</div></foreignObject></svg>')).toBeNull();
  });

  it('normaliza números de WhatsApp mexicanos correctamente', () => {
    expect(normalizarWhatsapp('222 123 4567')).toBe('522221234567');
    expect(normalizarWhatsapp('+52 1 222 123 4567')).toBe('5212221234567');
    expect(normalizarWhatsapp('123')).toBeNull();
    expect(normalizarWhatsapp(null)).toBeNull();
  });

  it('garantiza contraste WCAG AA (>= 4.5:1) en botones y textos', () => {
    for (const color of ['#D9467A', '#10B981', '#F59E0B', '#0EA5E9', '#1F3A5F', '#8B5CF6']) {
      const par = parBotonContraste(color);
      expect(ratioContraste(par.texto, par.fondo)).toBeGreaterThanOrEqual(4.5);
    }
    const textoAjustado = asegurarContraste('#CCCCCC', '#FFFFFF', 4.5);
    expect(ratioContraste(textoAjustado, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  });
});

describe('Constructora landing y dibujarLanding (P0)', () => {
  it('escapa un nombre de negocio con <script> para que nunca se ejecute en el HTML', async () => {
    const xss = 'Dulce <script>alert("pwn")</script> "Lupita"';
    const arnes = crearArnes({
      carpeta: 'D-test',
      negocio: {
        nombre: xss,
        frase: 'Pasteles <img src=x onerror=alert(2)> en Puebla',
      },
      kit: {
        nombre: xss,
        eslogan: 'Sabor </script><script>alert(3)</script>',
        colores: { primario: '#D9467A', secundario: '#5B1A3A', acento: '#C9973F', fondo: '#FFF4EC', texto: '#3A1226' },
        tipografias: { titulos: 'Playfair Display', cuerpo: 'Nunito' },
        logo: { colorId: null, blancoId: null, iconoId: null, svg: '<svg onload="alert(9)"></svg>' },
        voz: null,
        estiloVisual: null,
        origen: 'propuesta',
      },
    });
    const ctx = arnes.contextoConstruccion('landing');
    const res = await CONSTRUCTORAS_LANDING.landing!(ctx);
    const html = dibujarLanding(res.contenido as ContenidoLanding, ctx.kit, ctx.negocio, { borrador: true });

    expect(html).not.toContain('<script>alert(');
    expect(html).not.toContain('onerror=alert(');
    expect(html).not.toContain('onload="alert(9)"');
    expect(html).toContain('&lt;script&gt;alert(&quot;pwn&quot;)&lt;/script&gt;');
  });

  it('nunca inventa precios aunque el modelo intente devolver montos sin lista confirmada', async () => {
    const arnes = crearArnes({ carpeta: 'D-test' });
    const ctxBase = arnes.contextoConstruccion('landing');
    // IA falsa que intenta colar precios inventados
    const ctxTrampa = {
      ...ctxBase,
      ia: {
        ...ctxBase.ia,
        async generarEstructurado<T>(o: Parameters<typeof ctxBase.ia.generarEstructurado<T>>[0]) {
          const original = await ctxBase.ia.generarEstructurado(o);
          const d = original.dato as Record<string, any>;
          if (d?.oferta?.items?.[0]) d.oferta.items[0].precioConfirmado = '$9,999 inventados';
          if (d?.cotizador?.campos?.[0]?.opciones?.[0]) {
            d.cotizador.campos[0].opciones[0].precioConfirmadoNumero = 9999;
          }
          return { dato: d as T, uso: original.uso };
        },
      },
    };

    const res = await CONSTRUCTORAS_LANDING.landing!(ctxTrampa);
    const contenido = res.contenido as ContenidoLanding;

    expect(contenido.cotizador.mostrarEstimado).toBe(false);
    expect(contenido.oferta.items.every((i) => i.precioConfirmado === null)).toBe(true);
    expect(
      contenido.cotizador.campos.every((c) => c.opciones.every((o) => o.precioConfirmadoNumero === null)),
    ).toBe(true);
  });

  it('construye caso completo (Dulce Lupita) ligero, sin recursos externos, con cotizador, WA, QR y schema.org', async () => {
    const arnes = crearArnes({ carpeta: 'D-test' });
    const ctx = arnes.contextoConstruccion('landing');
    const res = await CONSTRUCTORAS_LANDING.landing!(ctx);
    const contenido = res.contenido as ContenidoLanding;
    const html = dibujarLanding(contenido, ctx.kit, ctx.negocio, { borrador: false });

    expect(Buffer.byteLength(html, 'utf8')).toBeLessThan(150 * 1024);
    expect(html).toContain('lang="es-MX"');
    expect(html).toContain('https://wa.me/5212221234567');
    expect(html).toContain('Hecho con DeskANT · Punto Empresarios Club');
    expect(html).toContain('Aviso de privacidad'); // publicada: sin "(borrador)" ni la nota para el dueño (H-41)
    expect(html).not.toContain('Aviso de privacidad (borrador)');
    expect(html).toContain('application/ld+json');
    expect(html).toContain('"@type":"Bakery"');
    expect(html).toContain('Mariana G.'); // reseña real de Google Maps
    // Cero recursos de terceros
    expect(html).not.toContain('fonts.googleapis.com');
    expect(html).not.toContain('<iframe');
    expect(html).not.toContain('cdn.jsdelivr.net');
    // Archivos: HTML descargable + QR PNG + miniatura real del motor de plantillas
    expect(res.archivos.some((a) => a.nombre.endsWith('.html'))).toBe(true);
    expect(res.archivos.some((a) => a.nombre.endsWith('.png') && a.mime === 'image/png')).toBe(true);
    expect(res.miniatura).not.toBeNull();
    expect(res.miniatura?.peso ?? 0).toBeGreaterThan(500);
    expect(html).toContain('/recursos/fuentes/playfair-display-700.woff2');
    expect(res.salidas).toEqual({ descargar: true, conectar: 'publicar' });
  });

  it('maneja el caso pobre sin WhatsApp, sin dirección, sin horario ni fotos sin inventar nada', async () => {
    const arnes = crearArnes({
      carpeta: 'D-test',
      negocio: {
        slug: 'el-roble',
        nombre: 'Servicios El Roble',
        frase: 'Hago mantenimiento para casas',
        giro: 'Mantenimiento',
        tipo: 'fisico',
        cliente: 'personas',
        ciudad: null,
        whatsapp: null,
        perfil: { atiendeEnZona: true, queVende: 'Reparaciones generales para el hogar' },
      },
      lecturas: {},
    });
    const ctx = arnes.contextoConstruccion('landing', { activos: [] });
    const res = await CONSTRUCTORAS_LANDING.landing!(ctx);
    const contenido = res.contenido as ContenidoLanding;
    const html = dibujarLanding(contenido, ctx.kit, ctx.negocio, { borrador: false });

    expect(contenido.contacto.whatsapp).toBeNull();
    expect(contenido.contacto.mostrarMapa).toBe(false);
    expect(contenido.contacto.horario).toEqual([]);
    expect(contenido.resenas.items).toEqual([]);
    expect(html).not.toContain('https://wa.me/');
    expect(html).toContain('Copiar mi solicitud');
    // Una sola pregunta a la vez en su chat; lo demás (precios, fotos) queda como tarea de la habitación.
    expect(res.preguntas?.length).toBe(1);
    expect(res.tareas?.map((t) => t.clave)).toEqual(expect.arrayContaining(['pagina_precios', 'pagina_fotos']));
    expect(res.preguntas?.some((p) => /whatsapp/i.test(p.texto))).toBe(true);
  });

  it('respeta "Hazlo de nuevo" con ctx.instruccion (quita la sección de preguntas)', async () => {
    const arnes = crearArnes({ carpeta: 'D-test' });
    const ctx1 = arnes.contextoConstruccion('landing');
    const res1 = await CONSTRUCTORAS_LANDING.landing!(ctx1);

    const ctx2 = arnes.contextoConstruccion('landing', {
      version: 2,
      anterior: { numero: 1, contenido: res1.contenido, comentarioDueno: 'más formal y quita la sección de preguntas' },
      instruccion: 'más formal y quita la sección de preguntas',
    });
    const res2 = await CONSTRUCTORAS_LANDING.landing!(ctx2);
    const contenido2 = res2.contenido as ContenidoLanding;
    const html2 = dibujarLanding(contenido2, ctx2.kit, ctx2.negocio, { borrador: true });

    expect(contenido2.preguntasFrecuentes.mostrar).toBe(false);
    expect(html2).not.toContain('id="preguntas"');
    expect(html2).toContain('Vista previa: aún no publicada');
  });

  it('habilita estimado en el cotizador solo cuando hay precios confirmados', async () => {
    const arnes = crearArnes({
      carpeta: 'D-test',
      negocio: {
        slug: 'cuerdas-sur',
        nombre: 'Cuerdas del Sur',
        frase: 'Guitarras en línea',
        giro: 'Tienda de guitarras en línea',
        tipo: 'en_linea',
        cliente: 'personas',
        whatsapp: '3312345678',
        perfil: {
          queVende: 'Guitarras acústicas',
          productos: [
            { nombre: 'Guitarra Cedro', precio: '$2,450 MXN', fuente: 'Dueño' },
            { nombre: 'Guitarra Concierto', precio: '$4,200 MXN', fuente: 'Dueño' },
          ],
        },
      },
      lecturas: {},
    });
    const ctx = arnes.contextoConstruccion('landing', { activos: [] });
    const res = await CONSTRUCTORAS_LANDING.landing!(ctx);
    const contenido = res.contenido as ContenidoLanding;

    expect(contenido.variante).toBe('tienda_online');
    expect(contenido.cotizador.tipo).toBe('producto_online');
    expect(contenido.cotizador.mostrarEstimado).toBe(true);
    expect(contenido.oferta.items[0].precioConfirmado).toBe('$2,450 MXN');
  });
});

describe('Rutas públicas (/s y /l) y candado de publicación', () => {
  it('sirve borrador con noindex y cinta, y bloquea /s/:slug si no está publicado', async () => {
    const arnes = crearArnes({ carpeta: 'D-test' });
    const ctx = arnes.contextoConstruccion('landing');
    const res = await CONSTRUCTORAS_LANDING.landing!(ctx);

    const sitioBorrador: SitioGuardado = {
      negocio: ctx.negocio,
      tipo: 'landing',
      version: 2,
      contenido: res.contenido,
      kit: ctx.kit,
      publicado: false,
    };
    const sitioPublicado: SitioGuardado = { ...sitioBorrador, publicado: true };

    const leerBorrador = vi.fn(async (id: string, _v?: number) => (id === 'ent-1' ? sitioBorrador : null));
    const leerPublicado = vi.fn(async (slug: string, tipo: 'landing' | 'liga_unica') => {
      if (tipo === 'landing' && slug === 'dulce-lupita') return sitioPublicado;
      if (tipo === 'landing' && slug === 'sin-confirmar') return sitioBorrador; // prueba doble candado
      return null;
    });

    const nucleo: NucleoPublico = { leerBorrador, leerPublicado };
    const app = crearRutasPublicas(() => nucleo);

    // 1. Borrador con versión específica
    const rBorrador = await app.request('/s/borrador/ent-1?v=2');
    expect(rBorrador.status).toBe(200);
    expect(leerBorrador).toHaveBeenCalledWith('ent-1', 2);
    expect(rBorrador.headers.get('X-Robots-Tag')).toContain('noindex');
    expect(rBorrador.headers.get('Content-Security-Policy')).toContain("default-src 'none'");
    const htmlBorrador = await rBorrador.text();
    expect(htmlBorrador).toContain('Vista previa: aún no publicada');

    // 2. Publicada solo tras confirmación
    const rPublica = await app.request('/s/dulce-lupita');
    expect(rPublica.status).toBe(200);
    expect(rPublica.headers.get('X-Robots-Tag')).toBeNull();
    const htmlPublica = await rPublica.text();
    expect(htmlPublica).not.toContain('Vista previa: aún no publicada');
    expect(htmlPublica).toContain('Dulce Lupita');

    // 3. Doble candado: si publicado === false, devuelve 404 amable
    const rSinConfirmar = await app.request('/s/sin-confirmar');
    expect(rSinConfirmar.status).toBe(404);
    expect(await rSinConfirmar.text()).toContain('todavía no está publicada');

    // 4. Slug inexistente → 404 amable en español
    const r404 = await app.request('/s/no-existe-jamas');
    expect(r404.status).toBe(404);
    expect(await r404.text()).toContain('DeskANT');

    // 5. Fuentes locales servidas y traversal bloqueado
    const rFuente = await app.request('/recursos/fuentes/playfair-display-700.woff2');
    expect(rFuente.status).toBe(200);
    expect(rFuente.headers.get('Content-Type')).toBe('font/woff2');

    const rTraversal = await app.request('/recursos/fuentes/..%2Flanding%2Fprivacidad-base.txt');
    expect(rTraversal.status).toBe(404);
  });
});

describe('Entregables P1: liga_unica y dominios', () => {
  it('construye y dibuja la liga única con enlaces confirmados y escape seguro', async () => {
    const arnes = crearArnes({
      carpeta: 'D-test',
      negocio: { nombre: 'Dulce <b>Lupita</b>' },
    });
    const ctx = arnes.contextoConstruccion('liga_unica', {
      otros: [
        { tipo: 'landing', estado: 'publicado', contenido: {}, publicadoUrl: '/s/dulce-lupita', archivos: [] },
      ],
    });
    const res = await CONSTRUCTORAS_LANDING.liga_unica!(ctx);
    const contenido = res.contenido as ContenidoLigaUnica;
    const html = dibujarLigaUnica(contenido, ctx.kit, ctx.negocio, { borrador: true });

    expect(contenido.enlaces.some((e) => e.url === '/s/dulce-lupita')).toBe(true);
    expect(contenido.enlaces.some((e) => e.url.startsWith('https://wa.me/'))).toBe(true);
    expect(html).not.toContain('<b>Lupita</b>');
    expect(html).toContain('&lt;b&gt;Lupita&lt;/b&gt;');
    expect(html).toContain('Vista previa: aún no publicada');
    expect(res.salidas).toEqual({ descargar: true, conectar: 'publicar' });

    // También prueba rutas /l/borrador y /l/:slug
    const sitioLiga: SitioGuardado = {
      negocio: ctx.negocio,
      tipo: 'liga_unica',
      version: 1,
      contenido,
      kit: ctx.kit,
      publicado: true,
    };
    const app = crearRutasPublicas(() => ({
      leerBorrador: async (id) => (id === 'liga-1' ? { ...sitioLiga, publicado: false } : null),
      leerPublicado: async (slug, tipo) => (tipo === 'liga_unica' && slug === 'dulce-lupita' ? sitioLiga : null),
    }));
    expect((await app.request('/l/borrador/liga-1')).status).toBe(200);
    expect((await app.request('/l/dulce-lupita')).status).toBe(200);
  });

  it('sugiere hasta 3 dominios sin afirmar nunca "libre" con certeza', async () => {
    const arnes = crearArnes({ carpeta: 'D-test' });
    const ctx = arnes.contextoConstruccion('dominios');
    const res = await CONSTRUCTORAS_LANDING.dominios!(ctx);

    const tabla = res.vista.find((b) => b.tipo === 'tabla');
    expect(tabla && tabla.tipo === 'tabla' ? tabla.filas.length : 0).toBe(3);
    if (tabla && tabla.tipo === 'tabla') {
      for (const fila of tabla.filas) {
        // Nunca dice "Libre" a secas: siempre "Parece libre" o "No se pudo confirmar ahora"
        expect(fila[1]).not.toBe('Libre');
        expect(['Parece libre', 'No se pudo confirmar ahora', 'Ocupado']).toContain(fila[1]);
      }
    }
    // Nada se descarga como nota: todo va en la ficha.
    expect(res.archivos.length).toBe(0);
    expect(res.salidas).toEqual({ descargar: false, conectar: 'no' });
    // Trae su miniatura como las demás soluciones (pedido de A3, 21:12).
    expect(res.miniatura).not.toBeNull();
    expect(res.miniatura?.mime).toMatch(/^image\/(png|jpeg)$/);
  });
  it('si ya dijo que un dominio es suyo, ese es "Tu dominio" y no se le sugieren otros', async () => {
    const arnes = crearArnes({ carpeta: 'D-test' });
    arnes.negocio.perfil = { ...arnes.negocio.perfil, notas: { dominio_propio: 'https://www.DulceLupita.com/' } };
    const res = await CONSTRUCTORAS_LANDING.dominios!(arnes.contextoConstruccion('dominios'));
    expect(res.titulo).toBe('Tu dominio');
    expect((res.contenido as { propio?: string }).propio).toBe('dulcelupita.com');
    expect(res.vista.some((b) => b.tipo === 'tabla')).toBe(false);
    expect(res.vista[0]).toMatchObject({ tipo: 'campos', campos: [{ valor: 'dulcelupita.com', copiable: true }] });
    expect(res.archivos).toEqual([]);
  });
});
