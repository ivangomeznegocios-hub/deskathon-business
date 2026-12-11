import { describe, expect, it } from 'vitest';
import { crearArnes } from '../../arnes';
import { diasSemanaSiguiente } from './comun';
import { CONSTRUCTORAS_REDES } from './index';

const JERGAS_PROHIBIDAS = /\b(scraping|prompt|pipeline|api|deploy|token|backend|render|bug|error 500|seo|kpi|cta|engagement|funnel|roas)\b/i;

function textoDeVista(vista: unknown): string {
  return JSON.stringify(vista);
}

describe('Carril F · Redes Sociales (P0 y P1)', () => {
  it('exporta las 5 constructoras de redes esperadas', () => {
    expect(Object.keys(CONSTRUCTORAS_REDES).sort()).toEqual([
      'historias_guiones',
      'perfiles_redes',
      'recomendacion_redes',
      'semana1',
      'usuario_sugerido',
    ]);
  });

  it('diasSemanaSiguiente siempre arranca en el lunes siguiente al día dado', () => {
    // Viernes 11 dic 2026 -> Lunes 14 dic 2026
    const desdeViernes = diasSemanaSiguiente(new Date(2026, 11, 11));
    expect(desdeViernes).toHaveLength(7);
    expect(desdeViernes[0]).toEqual({ dia: 'Lunes', fecha: '14 dic', iso: '2026-12-14' });
    expect(desdeViernes[6]).toEqual({ dia: 'Domingo', fecha: '20 dic', iso: '2026-12-20' });

    // Si hoy es lunes, arranca el lunes de la siguiente semana (7 días después)
    const desdeLunes = diasSemanaSiguiente(new Date(2026, 11, 14));
    expect(desdeLunes[0].iso).toBe('2026-12-21');

    // Si hoy es domingo, arranca mañana lunes
    const desdeDomingo = diasSemanaSiguiente(new Date(2026, 11, 13));
    expect(desdeDomingo[0].iso).toBe('2026-12-14');
  });

  it('recomendacion_redes recomienda de 1 a 4 redes según el perfil (B2C local vs B2B)', async () => {
    const arnes = crearArnes({ carpeta: 'F-test-redes' });
    const res = await CONSTRUCTORAS_REDES.recomendacion_redes!(arnes.contextoConstruccion('recomendacion_redes'));

    const tabla = res.vista.find((b) => b.tipo === 'tabla');
    expect(tabla && tabla.tipo === 'tabla' ? tabla.filas.length : 0).toBeGreaterThanOrEqual(1);
    expect(tabla && tabla.tipo === 'tabla' ? tabla.filas.length : 0).toBeLessThanOrEqual(4);
    expect(res.vista.some((b) => b.tipo === 'texto')).toBe(true);
    expect(res.archivos.length).toBeGreaterThanOrEqual(1);
    expect(res.miniatura).toBeTruthy();
    expect(JERGAS_PROHIBIDAS.test(textoDeVista(res.vista))).toBe(false);

    // Perfil B2B debe incluir LinkedIn
    const arnesB2B = crearArnes({
      carpeta: 'F-test-redes',
      lecturas: {},
      negocio: {
        nombre: 'Consultora Norte',
        giro: 'Consultoría de recursos humanos',
        tipo: 'en_linea',
        cliente: 'empresas',
        ciudad: 'CDMX',
      },
    });
    const resB2B = await CONSTRUCTORAS_REDES.recomendacion_redes!(
      arnesB2B.contextoConstruccion('recomendacion_redes', { activos: [], hallazgos: [] }),
    );
    const tablaB2B = resB2B.vista.find((b) => b.tipo === 'tabla');
    const nombresB2B = tablaB2B && tablaB2B.tipo === 'tabla' ? tablaB2B.filas.map((f) => f[0]) : [];
    expect(nombresB2B).toContain('LinkedIn');
  });

  it('semana1 entrega calendario + 7 publicaciones con imagen PNG, texto y 3–6 hashtags, y salidas.conectar="pronto"', async () => {
    const arnes = crearArnes({ carpeta: 'F-test-redes' });
    const res = await CONSTRUCTORAS_REDES.semana1!(arnes.contextoConstruccion('semana1'));

    expect(res.salidas?.conectar).toBe('pronto');
    // 7 imágenes de publicación (01-lunes… 07-domingo) + textos .txt + "Así se verá tu perfil"
    expect(res.archivos.filter((a) => /^\d{2}-/.test(a.nombre) && a.mime.startsWith('image/'))).toHaveLength(7);
    expect(res.archivos.some((a) => a.nombre.endsWith('.txt'))).toBe(true);
    expect(res.archivos.some((a) => a.nombre === 'asi-se-vera-tu-perfil.png')).toBe(true);
    expect(res.miniatura).toBeTruthy();

    const cal = res.vista.find((b) => b.tipo === 'calendario');
    expect(cal && cal.tipo === 'calendario' ? cal.dias.length : 0).toBe(7);

    const pubs = res.vista.find((b) => b.tipo === 'publicaciones');
    expect(pubs && pubs.tipo === 'publicaciones' ? pubs.publicaciones.length : 0).toBe(7);
    if (pubs && pubs.tipo === 'publicaciones') {
      for (const p of pubs.publicaciones) {
        expect(p.imagenUrl).toMatch(/^\/f\//);
        expect(p.texto.length).toBeGreaterThan(20);
        expect(p.hashtags.length).toBeGreaterThanOrEqual(3);
        expect(p.hashtags.length).toBeLessThanOrEqual(6);
        for (const tag of p.hashtags) {
          expect(tag.startsWith('#')).toBe(true);
          expect(tag).not.toMatch(/\s/);
        }
      }
    }
    expect(JERGAS_PROHIBIDAS.test(textoDeVista(res.vista))).toBe(false);
  }, 60_000);

  it('semana1 sin reseñas ni lecturas NO inventa testimonios ni truena, y respeta instruccion al rehacer', async () => {
    const arnes = crearArnes({
      carpeta: 'F-test-redes',
      lecturas: {},
      negocio: {
        nombre: 'Taller Bravo',
        giro: 'Impresión 3D',
        tipo: 'mixto',
        cliente: 'ambos',
        ciudad: 'Monterrey',
        whatsapp: null,
        perfil: { atiendeEnZona: true, queVende: 'Piezas personalizadas en 3D' },
      },
    });
    const ctx = arnes.contextoConstruccion('semana1', {
      activos: [],
      hallazgos: [],
      version: 2,
      instruccion: 'Enfócalo más en regalos personalizados',
      anterior: { numero: 1, contenido: { intro: 'Versión anterior' }, comentarioDueno: 'Enfócalo más en regalos personalizados' },
    });
    const res = await CONSTRUCTORAS_REDES.semana1!(ctx);
    const pubs = res.vista.find((b) => b.tipo === 'publicaciones');
    expect(pubs && pubs.tipo === 'publicaciones' ? pubs.publicaciones.length : 0).toBe(7);
    // Sin reseñas leídas, no debe citar a "Mariana" ni testimonios ficticios
    expect(textoDeVista(res.vista)).not.toMatch(/Mariana/i);
    expect(res.preguntas && res.preguntas.length).toBeGreaterThanOrEqual(1);
  }, 60_000);

  it('semana1 prioriza fotos reales del dueño cuando existen en perfil.fotos y no pide fotos de nuevo', async () => {
    const arnes = crearArnes({ carpeta: 'F-test-redes' });
    // PNG válido 1×1 píxel
    const png1x1 = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    );
    const fotosIds: string[] = [];
    for (let i = 0; i < 4; i++) {
      const f = await arnes.archivos.guardar({
        nombre: `foto-real-${i + 1}.png`,
        mime: 'image/png',
        bytes: new Uint8Array(png1x1),
        origen: 'dueno',
      });
      fotosIds.push(f.id);
    }
    arnes.negocio.perfil.fotos = fotosIds;
    const res = await CONSTRUCTORAS_REDES.semana1!(arnes.contextoConstruccion('semana1'));
    const contenido = res.contenido as { fotosRealesUsadas: number; usoAmbientacion: boolean };
    // Las fotos van en las ranuras que lucen foto (lunes, martes y viernes); la cuarta sale en la vista del perfil.
    expect(contenido.fotosRealesUsadas).toBe(3);
    expect(contenido.usoAmbientacion).toBe(false);
    expect(res.preguntas).toBeUndefined();
  }, 60_000);

  it('perfiles_redes respeta límites de biografía y entrega foto de perfil y portada', async () => {
    const arnes = crearArnes({ carpeta: 'F-test-redes' });
    const res = await CONSTRUCTORAS_REDES.perfiles_redes!(arnes.contextoConstruccion('perfiles_redes'));

    expect(res.vista.some((b) => b.tipo === 'galeria')).toBe(true);
    const bloquesCampos = res.vista.filter((b) => b.tipo === 'campos');
    expect(bloquesCampos.length).toBeGreaterThanOrEqual(1);
    for (const b of bloquesCampos) {
      if (b.tipo !== 'campos') continue;
      const bio = b.campos.find((c) => c.etiqueta.startsWith('Biografía'));
      expect(bio).toBeTruthy();
      if (b.titulo?.includes('Instagram')) {
        expect(bio!.valor.length).toBeLessThanOrEqual(150);
      }
      if (b.titulo?.includes('TikTok')) {
        expect(bio!.valor.length).toBeLessThanOrEqual(80);
      }
    }
    expect(res.archivos.filter((a) => a.mime.startsWith('image/')).length).toBe(2);
    expect(JERGAS_PROHIBIDAS.test(textoDeVista(res.vista))).toBe(false);
  }, 30_000);

  it('usuario_sugerido nunca afirma con certeza que un usuario está libre', async () => {
    const arnes = crearArnes({ carpeta: 'F-test-redes' });
    const res = await CONSTRUCTORAS_REDES.usuario_sugerido!(arnes.contextoConstruccion('usuario_sugerido'));

    const tabla = res.vista.find((b) => b.tipo === 'tabla');
    expect(tabla && tabla.tipo === 'tabla' ? tabla.filas.length : 0).toBeGreaterThanOrEqual(1);
    if (tabla && tabla.tipo === 'tabla') {
      for (const fila of tabla.filas) {
        expect(fila[2]).not.toMatch(/^Libre$/i);
        expect(fila[2]).not.toMatch(/^Disponible$/i);
      }
    }
    expect(res.vista.some((b) => b.tipo === 'aviso')).toBe(true);
    expect(JERGAS_PROHIBIDAS.test(textoDeVista(res.vista))).toBe(false);
  });

  it('historias_guiones entrega 3 historias verticales y 2 guiones de video', async () => {
    const arnes = crearArnes({ carpeta: 'F-test-redes' });
    const res = await CONSTRUCTORAS_REDES.historias_guiones!(arnes.contextoConstruccion('historias_guiones'));

    const pubs = res.vista.find((b) => b.tipo === 'publicaciones');
    expect(pubs && pubs.tipo === 'publicaciones' ? pubs.publicaciones.length : 0).toBe(3);
    if (pubs && pubs.tipo === 'publicaciones') {
      for (const h of pubs.publicaciones) {
        expect(h.formato).toBe('historia');
        expect(h.imagenUrl).toMatch(/^\/f\//);
      }
    }
    const guiones = res.vista.filter((b) => b.tipo === 'guion');
    expect(guiones).toHaveLength(2);
    expect(res.archivos.length).toBe(4); // 3 imágenes + 1 txt
    expect(JERGAS_PROHIBIDAS.test(textoDeVista(res.vista))).toBe(false);
  }, 45_000);
});
