import { describe, expect, it } from 'vitest';
import { crearArnes } from '../../arnes';
import { AVISO_CONECTAR_ANUNCIOS, construirAnunciosGoogle, construirAnunciosMeta } from './anuncios';
import { CONSTRUCTORAS_PUBLICIDAD } from './index';

const JERGAS_PROHIBIDAS = /\b(scraping|prompt|pipeline|api|deploy|token|backend|render|bug|error 500|roas|cpc|ctr|pixel|retargeting|funnel)\b/i;

describe('Carril F · Publicidad (P1 reducido)', () => {
  it('exporta la constructora anuncios', () => {
    expect(Object.keys(CONSTRUCTORAS_PUBLICIDAD).sort()).toEqual(['anuncios', 'anuncios_google', 'anuncios_meta']);
  });

  it('anuncios genera 2–3 anuncios listos con aviso de no publicación automática, imágenes y presupuesto sugerido', async () => {
    const arnes = crearArnes({ carpeta: 'F-test-pub' });
    // `publicidad.anuncios` ya es solo revisión: el tipo viejo `anuncios` se prueba desde la habitación de Meta.
    const res = await CONSTRUCTORAS_PUBLICIDAD.anuncios!(arnes.contextoConstruccion('anuncios_meta', { tipo: 'anuncios' }));

    const anuncios = res.vista.filter((b) => b.tipo === 'anuncio');
    expect(anuncios.length).toBeGreaterThanOrEqual(2);
    expect(anuncios.length).toBeLessThanOrEqual(3);

    for (const a of anuncios) {
      if (a.tipo !== 'anuncio') continue;
      expect(a.titular.length).toBeGreaterThan(4);
      expect(a.texto.length).toBeGreaterThan(15);
      expect(a.publico).toBeTruthy();
      expect(a.presupuesto).toBeTruthy();
    }

    const avisoNoPaga = res.vista.find((b) => b.tipo === 'aviso' && /paga|publica solo/i.test(b.texto));
    expect(avisoNoPaga).toBeTruthy();

    expect(res.archivos.filter((a) => a.mime.startsWith('image/')).length).toBeGreaterThanOrEqual(1);
    expect(res.archivos.some((a) => a.nombre.endsWith('.txt'))).toBe(false);
    expect(res.miniatura).toBeTruthy();
    expect(JERGAS_PROHIBIDAS.test(JSON.stringify(res.vista))).toBe(false);
    // Nadie lanza nada sin el dueño, y el tope sugerido no se contradice.
    const todo = JSON.stringify(res.vista);
    expect(todo).not.toMatch(/Lánzalo directo|tope diario bajo|en el chat/);
    expect(todo).toMatch(/Cuando tú decidas/);
    expect(res.vista.some((b) => b.tipo === 'aviso' && b.texto === AVISO_CONECTAR_ANUNCIOS)).toBe(true);
    expect(res.salidas?.conectar).toBe('pronto');
  }, 45_000);

  it('punto 24: Instagram y Facebook por su lado, con su tarea y sin anuncios de Google', async () => {
    const arnes = crearArnes({ carpeta: 'F-test-pub' });
    const res = await construirAnunciosMeta(arnes.contextoConstruccion('anuncios_meta'));
    const anuncios = res.vista.filter((b) => b.tipo === 'anuncio');
    expect(anuncios.length).toBeGreaterThanOrEqual(2);
    for (const a of anuncios) if (a.tipo === 'anuncio') expect(a.plataforma).not.toMatch(/google/i);
    const pasos = res.vista.find((b) => b.tipo === 'pasos');
    expect(pasos && pasos.tipo === 'pasos' && pasos.pasos.map((p) => p.titulo).join(' · ')).toMatch(/lánzalo desde tu página de Facebook \(también sale en Instagram\)/);
    expect(JSON.stringify(res.vista)).not.toMatch(/Google Ads/);
    expect(res.tareas?.map((t) => t.clave)).toEqual(['probar_anuncio_meta']);
    expect(res.archivos.filter((a) => a.mime.startsWith('image/')).length).toBeGreaterThanOrEqual(1);
    expect(res.vista.some((b) => b.tipo === 'aviso' && b.texto === AVISO_CONECTAR_ANUNCIOS)).toBe(true);
  }, 45_000);

  it('punto 24: búsquedas de Google con titulares que caben y aviso si aún no hay página', async () => {
    const arnes = crearArnes({ carpeta: 'F-test-pub' });
    const res = await construirAnunciosGoogle(arnes.contextoConstruccion('anuncios_google'));
    const anuncios = res.vista.filter((b) => b.tipo === 'anuncio');
    expect(anuncios.length).toBeGreaterThanOrEqual(1);
    for (const a of anuncios) {
      if (a.tipo !== 'anuncio') continue;
      expect(a.plataforma).toMatch(/google/i);
      expect(a.titular.length).toBeLessThanOrEqual(30);
      expect(a.texto.length).toBeLessThanOrEqual(90);
      expect(a.texto).not.toMatch(/…/);
    }
    expect(JSON.stringify(res.vista)).toMatch(/créalo en Google Ads/);
    expect(res.archivos.length).toBe(0);
    expect(res.salidas?.descargar).toBe(false);

    // Sin página propia: se le avisa antes de que pague, y no se le deja la tarea de probarlo.
    const sinPagina = crearArnes({ carpeta: 'F-test-pub', lecturas: {}, negocio: { whatsapp: null } });
    sinPagina.activos.splice(0, sinPagina.activos.length);
    const res2 = await construirAnunciosGoogle(sinPagina.contextoConstruccion('anuncios_google'));
    expect(res2.vista.some((b) => b.tipo === 'aviso' && /necesita una página/.test(b.texto))).toBe(true);
    expect(res2.tareas ?? []).toEqual([]);
  }, 45_000);
});
