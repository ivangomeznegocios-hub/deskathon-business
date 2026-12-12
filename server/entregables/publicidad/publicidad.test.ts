import { describe, expect, it } from 'vitest';
import { crearArnes } from '../../arnes';
import { CONSTRUCTORAS_PUBLICIDAD } from './index';

const JERGAS_PROHIBIDAS = /\b(scraping|prompt|pipeline|api|deploy|token|backend|render|bug|error 500|roas|cpc|ctr|pixel|retargeting|funnel)\b/i;

describe('Carril F · Publicidad (P1 reducido)', () => {
  it('exporta la constructora anuncios', () => {
    expect(Object.keys(CONSTRUCTORAS_PUBLICIDAD)).toEqual(['anuncios']);
  });

  it('anuncios genera 2–3 anuncios listos con aviso de no publicación automática, imágenes y presupuesto sugerido', async () => {
    const arnes = crearArnes({ carpeta: 'F-test-pub' });
    const res = await CONSTRUCTORAS_PUBLICIDAD.anuncios!(arnes.contextoConstruccion('anuncios'));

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
  }, 45_000);
});
