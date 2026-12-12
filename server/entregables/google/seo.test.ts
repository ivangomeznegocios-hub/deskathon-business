/**
 * "Que tu página salga en Google" (visibilidad.seo · seo_pagina). npx vitest run server/entregables/google
 */
import { describe, expect, it } from 'vitest';
import { crearArnes } from '../../arnes';
import { analizarHtml } from '../../herramientas/pagina';
import { analizarSeo, diceElGiro, palabrasDelGiro } from '../../herramientas/seo';
import { CONSTRUCTORAS_GOOGLE } from './index';
import { AVISO_CONECTAR_PAGINA } from './seo';

const JERGAS_PROHIBIDAS = /\b(scraping|prompt|pipeline|api|deploy|token|backend|render|bug|error 500|seo|kpi|cta|engagement|serp|json-ld|meta ?tags?)\b/i;
const URL = 'https://dulcelupita.example.mx/';

/** Lectura de una página (como la deja el lector) con este HTML. */
function sitioDe(html: string, extra: Record<string, unknown> = {}) {
  const a = analizarHtml(html, URL);
  return {
    url: URL, urlFinal: URL, abre: true, https: true, titulo: a.titulo, descripcion: a.descripcion, vistaMovil: a.vistaMovil, pesoKb: 20, telefonos: a.telefonos, whatsapp: a.whatsapp,
    correos: a.correos, redes: a.redes, colores: [], textoPrincipal: a.textoPrincipal, estadoHttp: 200, motivo: null, respuestaMs: 300, nombreSitio: a.nombreSitio, h1: a.h1,
    logoUrl: null, imagenPrincipal: a.imagenPrincipal, icono: null, temaColor: null, tipografias: [], plataforma: a.plataforma, subdominioGratis: false, mapas: a.mapas,
    enlaceResenas: a.enlaceResenas, enlacesWhatsapp: a.enlacesWhatsapp, formularios: a.formularios, senales: a.senales, datosNegocio: a.datosNegocio,
    velocidadMovil: null, segundosCarga: null, logoId: null, leidoEn: new Date().toISOString(), ...extra,
  };
}

const POBRE = '<html><head><title>Inicio</title><meta name="generator" content="WordPress 6.4"></head><body><h1>Bienvenidos</h1></body></html>';
const BUENA =
  '<html><head><title>Pastelería de bodas en Puebla | Dulce Lupita</title><meta name="description" content="Pasteles de boda y de eventos hechos a la medida en Puebla. Cotiza el tuyo por WhatsApp y te ayudamos a elegir."><meta property="og:image" content="https://dulcelupita.example.mx/portada.jpg"></head><body><h1>Pasteles de boda en Puebla</h1></body></html>';

describe('cómo lee Google su página (analizarSeo)', () => {
  const giro = ['Pasteles de boda y de eventos hechos a la medida'];

  it('"pastelería" cuenta como decir "pasteles" (misma familia), y "Inicio" no dice nada', () => {
    const palabras = palabrasDelGiro(...giro);
    expect(diceElGiro('Dulce Lupita | Pastelería en Puebla', palabras)).toBe(true);
    expect(diceElGiro('Inicio', palabras)).toBe(false);
  });

  it('una página pobre saca pocos puntos y dice por qué, de lo más importante a lo menos', () => {
    const d = analizarSeo(sitioDe(POBRE) as never, { giro, ciudad: 'Puebla' });
    expect(d.puntos).toBeLessThan(55);
    expect(d.problemas[0].clave).toBe('titulo_sin_giro');
    expect(d.problemas[0].texto).toMatch(/"Inicio": no dice quién eres ni qué vendes/);
    expect(d.problemas.map((p) => p.clave)).toEqual(expect.arrayContaining(['sin_descripcion', 'titulo_sin_ciudad', 'sin_imagen']));
    expect(d.plataforma).toBe('WordPress');
  });

  it('una página bien hecha sale arriba de 85, y a quien vende en línea no se le pide ciudad', () => {
    const d = analizarSeo(sitioDe(BUENA) as never, { giro, ciudad: 'Puebla' });
    expect(d.puntos).toBeGreaterThanOrEqual(85);
    const enLinea = analizarSeo(sitioDe(BUENA.replace(/ en Puebla/g, '')) as never, { giro, ciudad: null });
    expect(enLinea.problemas.some((p) => p.clave === 'titulo_sin_ciudad')).toBe(false);
  });
});

describe('seo_pagina · Tus textos para salir en Google', () => {
  it('con su página: primero la imagen de cómo se ve hoy y cómo se vería, textos que caben, pasos y tareas', async () => {
    const arnes = crearArnes({ carpeta: 'CF-test-seo' });
    arnes.lecturas.sitio = sitioDe(POBRE) as never;
    arnes.activos.push({ id: 'act-sitio', tipo: 'sitio', url: URL, origen: 'dueno', confirmado: 'si', titulo: null, descripcion: null, imagenUrl: null });
    const res = await CONSTRUCTORAS_GOOGLE.seo_pagina!(arnes.contextoConstruccion('busquedas_objetivo', { tipo: 'seo_pagina' }));

    expect(res.vista[0].tipo).toBe('imagen');
    const campos = res.vista.find((b) => b.tipo === 'campos' && /listos para pegar/.test(b.titulo ?? ''));
    expect(campos?.tipo).toBe('campos');
    if (campos?.tipo === 'campos') {
      const [titulo, descripcion, portada] = campos.campos;
      expect(titulo.valor.length).toBeLessThanOrEqual(60);
      expect(titulo.valor).toMatch(/Puebla/);
      expect(titulo.valor).toMatch(/Dulce Lupita/);
      expect(descripcion.valor.length).toBeLessThanOrEqual(155);
      expect(descripcion.valor).not.toMatch(/…|\$|\d/);
      expect(portada.copiable).toBe(true);
    }
    const pasos = res.vista.find((b) => b.tipo === 'pasos');
    expect(pasos?.tipo === 'pasos' && pasos.pasos[1].titulo).toBe('Pégalos en WordPress');
    expect(res.vista.some((b) => b.tipo === 'aviso' && b.texto === AVISO_CONECTAR_PAGINA)).toBe(true);
    expect(res.salidas).toEqual({ descargar: false, conectar: 'pronto' });
    expect(res.tareas?.map((t) => t.clave)).toEqual(['seo_titulo', 'seo_portada', 'seo_preguntas']);
    expect(JERGAS_PROHIBIDAS.test(JSON.stringify(res.vista))).toBe(false);
  }, 60_000);

  it('si "Asistentes de IA" ya dejó sus preguntas, no se repite la tarea', async () => {
    const arnes = crearArnes({ carpeta: 'CF-test-seo' });
    arnes.lecturas.sitio = sitioDe(POBRE) as never;
    arnes.activos.push({ id: 'act-sitio', tipo: 'sitio', url: URL, origen: 'dueno', confirmado: 'si', titulo: null, descripcion: null, imagenUrl: null });
    const otros = [{ tipo: 'texto_asistentes' as const, estado: 'listo' as const, contenido: { preguntasFrecuentes: [1, 2, 3].map((i) => ({ pregunta: `¿Pregunta número ${i}?`, respuesta: `Respuesta completa ${i} con detalle.` })) }, publicadoUrl: null, archivos: [] }];
    const res = await CONSTRUCTORAS_GOOGLE.seo_pagina!(arnes.contextoConstruccion('busquedas_objetivo', { tipo: 'seo_pagina', otros }));
    expect(res.tareas?.map((t) => t.clave)).toEqual(['seo_titulo', 'seo_portada']);
    expect(JSON.stringify(res.vista)).toMatch(/las mismas de «Asistentes de IA»/);
  }, 60_000);

  it('sin página propia: textos para cuando la tenga, sin tareas ni pasos', async () => {
    const arnes = crearArnes({ carpeta: 'CF-test-seo' });
    const res = await CONSTRUCTORAS_GOOGLE.seo_pagina!(arnes.contextoConstruccion('busquedas_objetivo', { tipo: 'seo_pagina' }));
    expect(res.vista.some((b) => b.tipo === 'aviso' && /Todavía no tienes página propia/.test(b.texto))).toBe(true);
    expect(res.vista.some((b) => b.tipo === 'pasos')).toBe(false);
    expect(res.tareas ?? []).toEqual([]);
  }, 60_000);
});
