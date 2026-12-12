import { describe, expect, it, vi } from 'vitest';
import type { BloqueVista } from '../../../shared/contrato';
import { crearArnes } from '../../arnes';
import { crearRutasPublicas, type NucleoPublico } from '../../rutas/publico';
import type { SitioGuardado } from '../../tipos';
import { CONSTRUCTORAS_LANDING, dibujarLanding, type ContenidoLanding } from '.';
import { aInformes, bloquesCotizador, codigoInsertarCotizador, contactoAsesorPagina } from './cotizador';
import { esDeInformes, modoCotizador } from './dibujar';

describe('cotizador en tres formas (punto 23)', () => {
  it('código para pegar: solo un marco, con todo escapado', () => {
    const c = codigoInsertarCotizador('https://deskant.mx/s/dulce/cotizador', 'Dulce "Lupita" <3', 'cotizar');
    expect(c.startsWith('<iframe src="https://deskant.mx/s/dulce/cotizador"')).toBe(true);
    expect(c).toContain('title="Cotiza con Dulce &quot;Lupita&quot; &lt;3"');
    expect(c).not.toMatch(/<script/i);
  });

  it('el asesor solo aparece si hay contacto https', () => {
    expect(contactoAsesorPagina({})).toBeNull();
    expect(contactoAsesorPagina({ ASESOR_URL: 'javascript:alert(1)' })).toBeNull();
    expect(contactoAsesorPagina({ ASESOR_URL: 'http://inseguro.mx' })).toBeNull();
    expect(contactoAsesorPagina({ ASESOR_URL: 'https://puntoempresarios.mx/agenda' })).toEqual({ texto: 'Hablar con un asesor de Punto Empresarios', url: 'https://puntoempresarios.mx/agenda' });
  });

  const base = { urlCotizador: 'https://x.mx/s/a/cotizador', urlVistaPrevia: '/s/borrador/e1/cotizador', nombre: 'A', conPrecios: false, canal: 'whatsapp' as const, modo: 'cotizar' as const };

  it('sin asesor: dos salidas y nunca un botón que no lleve a nada', () => {
    const b = bloquesCotizador({ ...base, asesor: null });
    const pasos = b.find((x): x is Extract<BloqueVista, { tipo: 'pasos' }> => x.tipo === 'pasos')!;
    expect(pasos.pasos.map((p) => p.titulo)).toEqual(['Úsalo en la página que te hicimos', 'Ponlo en tu propia página']);
    expect(b[0]).toMatchObject({ tipo: 'sitio', url: '/s/borrador/e1/cotizador' });
    expect(b.some((x) => x.tipo === 'texto' && x.copiable && x.texto.includes('<iframe'))).toBe(true);
    // Sin lista de precios: se dice que no se inventan montos.
    expect(b.some((x) => x.tipo === 'aviso' && /no inventamos montos/.test(x.texto))).toBe(true);
  });

  it('con asesor: tercera salida con su enlace; sin canal, aviso para dar un contacto', () => {
    const b = bloquesCotizador({ ...base, conPrecios: true, canal: 'ninguno', asesor: { texto: 'Hablar con un asesor', url: 'https://pe.mx' } });
    const pasos = b.find((x): x is Extract<BloqueVista, { tipo: 'pasos' }> => x.tipo === 'pasos')!;
    expect(pasos.pasos[2]).toMatchObject({ titulo: 'Que una persona lo haga por ti', enlace: { url: 'https://pe.mx' } });
    expect(b.some((x) => x.tipo === 'aviso' && x.tono === 'riesgo' && /WhatsApp/.test(x.texto))).toBe(true);
    expect(b.some((x) => x.tipo === 'aviso' && /solo con los precios que tú nos diste/.test(x.texto))).toBe(true);
  });
});

describe('escuelas: "Pide informes", no "Cotizar"', () => {
  it('reconoce escuelas por el giro o porque el cotizador pregunta qué quiere aprender', () => {
    expect(esDeInformes('Escuela de inglés')).toBe(true);
    expect(esDeInformes('Universidad en línea')).toBe(true);
    expect(esDeInformes('Pastelería')).toBe(false);
    expect(esDeInformes('Taller de bicicletas')).toBe(false);
    expect(esDeInformes('Taller', [{ etiqueta: '¿Qué te gustaría aprender?', etiquetaCorta: 'Quiero aprender' }])).toBe(true);
    expect(modoCotizador({ heroe: { ctaPrincipal: 'Haz tu pedido' }, cotizador: { titulo: 'Arma tu pedido', campos: [] } } as never, 'Escuela')).toBe('pedido');
  });

  it('la página de una escuela habla de informes', async () => {
    const arnes = crearArnes({
      carpeta: 'R-test',
      negocio: { slug: 'idiomas-sol', nombre: 'Idiomas Sol', frase: 'Escuela de inglés para niños y adultos en León', giro: 'Escuela de inglés', tipo: 'fisico', cliente: 'personas', whatsapp: '4771234567', ciudad: 'León' },
      lecturas: {},
    });
    const ctx = arnes.contextoConstruccion('landing', { activos: [] });
    const res = await CONSTRUCTORAS_LANDING.landing!(ctx);
    const html = dibujarLanding(res.contenido as ContenidoLanding, ctx.kit, ctx.negocio, { borrador: true });
    expect(html).toContain('Me gustaría pedir informes');
    expect(html).not.toContain('Cotizar esto');
    expect(html).not.toContain('Me gustaría cotizar');
    // Ningún texto visible habla de cotizar (las clases e ids internos sí se llaman "cotizador").
    const visible = html.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');
    expect(visible).not.toMatch(/[Cc]otiza(?!dor)|cotizaci[oó]n/);
    expect(aInformes('¿Cómo pido mi cotización? Te respondemos con tu cotización.')).toBe('¿Cómo pido informes? Te mandamos la información.');
    // Vista previa: se puede probar como cliente.
    expect(html).toContain('Pruébalo como si fueras tu cliente');
    // La ficha trae las salidas del cotizador.
    const textos = res.vista.map((b) => JSON.stringify(b)).join('\n');
    expect(textos).toContain('/s/borrador/');
    expect(textos).toContain('/cotizador');
    expect(textos).toContain('Ponlo en tu propia página');
  });
});

describe('ruta del cotizador solo', () => {
  it('publicado: se puede insertar en cualquier sitio; sin publicar: no se muestra', async () => {
    const arnes = crearArnes({ carpeta: 'R-test' });
    const ctx = arnes.contextoConstruccion('landing');
    const res = await CONSTRUCTORAS_LANDING.landing!(ctx);
    const sitio: SitioGuardado = { negocio: ctx.negocio, tipo: 'landing', version: 1, contenido: res.contenido, kit: ctx.kit, publicado: true };
    const nucleo: NucleoPublico = {
      leerBorrador: vi.fn(async (id: string) => (id === 'ent-1' ? { ...sitio, publicado: false } : null)),
      leerPublicado: vi.fn(async (slug: string) => (slug === 'publicada' ? sitio : slug === 'sin-confirmar' ? { ...sitio, publicado: false } : null)),
    };
    const app = crearRutasPublicas(() => nucleo);

    const r = await app.request('/s/publicada/cotizador');
    expect(r.status).toBe(200);
    expect(r.headers.get('Content-Security-Policy')).toContain('frame-ancestors *');
    const html = await r.text();
    expect(html).toContain('id="cotizador"');
    expect(html).toContain('solo-cotizador');
    expect(html).not.toContain('id="contacto"');
    expect(html).not.toContain('Pruébalo como si fueras tu cliente');

    const previa = await app.request('/s/borrador/ent-1/cotizador');
    expect(previa.status).toBe(200);
    expect(previa.headers.get('Content-Security-Policy')).not.toContain('frame-ancestors *');
    expect(await previa.text()).toContain('Pruébalo como si fueras tu cliente');

    expect((await app.request('/s/sin-confirmar/cotizador')).status).toBe(404);
    // La página completa y su borrador no ponen regla de marco: así se pueden enseñar dentro del panel de Deska.
    expect((await app.request('/s/publicada')).headers.get('Content-Security-Policy')).not.toContain('frame-ancestors');
    expect((await app.request('/s/borrador/ent-1')).headers.get('Content-Security-Policy')).not.toContain('frame-ancestors');
    expect((await app.request('/s/publicada')).headers.get('X-Frame-Options')).toBeNull();
  });
});
