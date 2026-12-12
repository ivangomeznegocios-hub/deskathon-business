/**
 * "Tu competencia" (visibilidad.competencia · comparativa_competencia). npx vitest run server/entregables/google
 */
import { describe, expect, it } from 'vitest';
import { crearArnes } from '../../arnes';
import { armarCompetencia, armarNombrados, comparar, mismoNegocio, nombresDeCompetencia, puntosDe, quitadosDeCompetencia, senalesDeFicha, type CompetenciaLeida, type SenalesNegocio } from '../../herramientas/competencia';
import { CONSTRUCTORAS_GOOGLE } from './index';

const JERGAS_PROHIBIDAS = /\b(scraping|prompt|pipeline|api|deploy|token|backend|render|bug|error 500|seo|kpi|cta|engagement|serp)\b/i;

const s = (estrellas: number | null, resenas: number, fotos: number, pagina: boolean, horario: boolean): SenalesNegocio => ({ estrellas, resenas, fotos, pagina, horario });

function lectura(tu: SenalesNegocio): CompetenciaLeida {
  const comp = (nombre: string, senales: SenalesNegocio) => ({ nombre, categoria: 'Pastelería', donde: 'Centro, Puebla', url: `https://www.google.com/maps/place/${encodeURIComponent(nombre)}`, sitioWeb: null, senales, puntos: puntosDe(senales, 'local') });
  return {
    modo: 'local',
    consulta: 'pastelería Puebla',
    buscadoEn: new Date().toISOString(),
    fuenteUrl: 'https://www.google.com/maps/search/pasteler%C3%ADa%20Puebla',
    competidores: [comp('Pastelería La Esperanza', s(4.7, 1830, 412, true, true)), comp('Dulces Momentos', s(4.5, 96, 38, true, true)), comp('Pasteles Doña Mary', s(4.8, 41, 12, false, true))],
    tu: { senales: tu, puntos: puntosDe(tu, 'local'), fuente: null },
  };
}

describe('la misma regla para todos (herramientas/competencia)', () => {
  it('califica de 0 a 100 solo con lo que se vio', () => {
    expect(puntosDe(s(4.8, 250, 60, true, true), 'local')).toBe(100);
    expect(puntosDe(s(null, 0, 0, false, false), 'local')).toBe(0);
    expect(puntosDe(senalesDeFicha({ calificacion: 4.6, totalResenas: 23, fotos: 4, sitioWeb: 'https://www.facebook.com/x', horario: null }), 'local')).toBe(34);
  });

  it('armarCompetencia: su mismo giro, sin él ni sus sucursales, de mayor a menor; sin saber de su ficha, "sin datos"', () => {
    const f = (nombre: string, o: Record<string, unknown> = {}) =>
      ({ url: `https://maps.example/${nombre}`, placeId: nombre, nombre, categoria: 'Pastelería', direccion: 'Centro, 72000 Puebla, Pue., México', telefono: null, horario: ['lunes'], sitioWeb: null, calificacion: 4.5, totalResenas: 50, fotos: 20, resenas: [], comoSeLeyo: 'lector', leidoEn: '', estado: 'Puebla', ciudad: 'Puebla', ...o }) as never;
    const r = armarCompetencia({
      consulta: 'pastelería Puebla',
      ciudad: 'Puebla',
      fichas: [f('Tienda La Esquina', { categoria: 'Tienda de abarrotes' }), f('Dulce Lupita Centro'), f('Pastelería Ana', { totalResenas: 300 }), f('Pasteles Bety', { telefono: '222 123 4567' }), f('Pastelería Luz')],
      buscadoEn: new Date().toISOString(),
      suya: null,
      sinFicha: false,
      tienePagina: false,
      propios: { nombre: 'Dulce Lupita', telefonos: ['2221234567'], sitios: [] },
    });
    if ('motivo' in r) throw new Error(r.motivo);
    expect(r.competidores.map((x) => x.nombre)).toEqual(['Pastelería Ana', 'Pastelería Luz']);
    expect(r.tu.puntos).toBeNull();
  });

  it('nombresDeCompetencia: solo los negocios que de verdad nombró', () => {
    expect(nombresDeCompetencia('Compárame con Pastelería La Esperanza y Dulces Mary')).toEqual(['Pastelería La Esperanza', 'Dulces Mary']);
    expect(nombresDeCompetencia('Mis competidores son Pastelería Plaza Dorada, Nopalitos y Dulces Mary también. Gracias')).toEqual(['Pastelería Plaza Dorada', 'Nopalitos', 'Dulces Mary']);
    expect(nombresDeCompetencia('La Esperanza, Dulces Mary y El Globo', { respuesta: true })).toEqual(['La Esperanza', 'Dulces Mary', 'El Globo']);
    expect(nombresDeCompetencia('Pues creo que La Esperanza y la de la esquina', { respuesta: true })).toEqual(['La Esperanza']);
    // Sin pedir la comparación, una instrucción no es una lista de nombres; y lo vago no se adivina.
    expect(nombresDeCompetencia('Hazlo más bonito')).toEqual([]);
    for (const t of ['no sé', 'Después', 'Gracias', 'los del mercado', '¿cómo que mi competencia?', 'Hazlo más bonito']) expect(nombresDeCompetencia(t, { respuesta: true })).toEqual([]);
    // "No me compares con…" es quitar, no comparar.
    expect(nombresDeCompetencia('no me compares con El Globo. Compárame con La Esperanza')).toEqual(['La Esperanza']);
  });

  it('quitadosDeCompetencia: a quién pide sacar de su comparación', () => {
    expect(quitadosDeCompetencia('Quita a Sweet Delight, no es mi competencia')).toEqual(['Sweet Delight']);
    expect(quitadosDeCompetencia('Petit choux no es mi competencia')).toEqual(['Petit choux']);
    expect(quitadosDeCompetencia('Sácale a DaMonts y a Petit choux porque son más caros')).toEqual(['DaMonts', 'Petit choux']);
    expect(quitadosDeCompetencia('Hazlo más bonito')).toEqual([]);
    expect(mismoNegocio('DaMonts', 'Pasteleria DaMonts Puebla')).toBe(true);
    expect(mismoNegocio('Sweet Delights', 'Sweet Delight')).toBe(true);
    expect(mismoNegocio('las estrellas', 'Sweet Delight')).toBe(false);
  });

  it('armarNombrados: la ficha que lleva su nombre (la de su giro si hay dos), nunca otro en su lugar', () => {
    const f = (nombre: string, o: Record<string, unknown> = {}) =>
      ({ url: `https://maps.example/${nombre}`, placeId: nombre, nombre, categoria: 'Pastelería', direccion: 'Centro, 72000 Puebla, Pue., México', telefono: null, horario: ['lunes'], sitioWeb: null, calificacion: 4.5, totalResenas: 50, fotos: 20, resenas: [], comoSeLeyo: 'lector', leidoEn: '', estado: 'Puebla', ciudad: 'Puebla', ...o }) as never;
    const r = armarNombrados({
      nombres: ['La Esperanza', 'Dulces Mary', 'Café', 'Pastelería'],
      consulta: 'pastelería Puebla',
      ciudad: 'Puebla',
      fichas: [f('Farmacia La Esperanza', { categoria: 'Farmacia' }), f('Pastelería La Esperanza', { totalResenas: 900 }), f('Café Tal', { categoria: 'Cafetería' }), f('Pastelería Ana')],
      buscadoEn: new Date().toISOString(),
      suya: null,
      sinFicha: false,
      tienePagina: false,
      propios: { nombre: 'Dulce Lupita', telefonos: [], sitios: [] },
    });
    expect(r.competencia?.competidores.map((x) => x.nombre)).toEqual(['Pastelería La Esperanza']);
    expect(r.faltan).toEqual(['Dulces Mary', 'Café']);
    expect(r.competencia?.consulta).toBe('los negocios que me diste');
  });

  it('"aquí te gana / aquí le ganas" con números, y una reseña de diferencia no cuenta', () => {
    const r = comparar(s(4.6, 23, 4, false, false), s(4.7, 1830, 412, true, true), 'local');
    expect(r.teGana[0]).toBe('Más reseñas en Google (1,830 contra tus 23).');
    expect(r.teGana).toContain('Tiene página propia y tú no.');
    expect(comparar(s(4.6, 23, 4, true, true), s(4.6, 24, 5, true, true), 'local')).toEqual({ teGana: [], leGanas: [] });
    expect(comparar(s(4.9, 300, 80, true, true), s(4.2, 30, 5, false, true), 'local').leGanas[0]).toBe('Mejor calificación (tus 4.9 ★ contra 4.2 ★).');
  });
});

describe('comparativa_competencia · Tu competencia', () => {
  it('con la lectura de la revisión: marcador primero, lado a lado, enlaces a su fuente y tareas con sus números', async () => {
    const arnes = crearArnes({ carpeta: 'CF-test-competencia' });
    (arnes.lecturas as Record<string, unknown>).competencia = lectura(s(4.6, 23, 4, false, false));
    const res = await CONSTRUCTORAS_GOOGLE.comparativa_competencia!(arnes.contextoConstruccion('busquedas_objetivo', { tipo: 'comparativa_competencia' }));
    expect(res.vista[0].tipo).toBe('imagen');
    const tabla = res.vista.find((b) => b.tipo === 'tabla');
    expect(tabla?.tipo === 'tabla' && tabla.columnas).toEqual(['Qué se compara', 'Tú', 'Pastelería La Esperanza', 'Dulces Momentos', 'Pasteles Doña Mary']);
    const enlaces = res.vista.filter((b) => b.tipo === 'enlace');
    expect(enlaces).toHaveLength(3);
    expect(res.tareas?.[0]).toMatchObject({ clave: 'competencia_resenas', detalle: expect.stringMatching(/1,830 y tú 23/) });
    expect(res.tareas!.length).toBeLessThanOrEqual(3);
    const texto = JSON.stringify(res.vista);
    expect(texto).toMatch(/misma regla para todos/);
    expect(JERGAS_PROHIBIDAS.test(texto)).toBe(false);
    expect(res.salidas).toEqual({ descargar: false, conectar: 'no' });
  }, 60_000);

  it('si le gana a su competencia, lo dice en verde y sin tareas de más', async () => {
    const arnes = crearArnes({ carpeta: 'CF-test-competencia' });
    (arnes.lecturas as Record<string, unknown>).competencia = lectura(s(4.9, 2100, 500, true, true));
    const res = await CONSTRUCTORAS_GOOGLE.comparativa_competencia!(arnes.contextoConstruccion('busquedas_objetivo', { tipo: 'comparativa_competencia' }));
    expect(res.vista.some((b) => b.tipo === 'aviso' && b.tono === 'bien' && /Vas parejo o adelante/.test(b.texto))).toBe(true);
    expect(res.tareas ?? []).toEqual([]);
  }, 60_000);

  it('si todavía no se pudo leer su ficha: enseña a su competencia sin ponerle "0 de 100"', async () => {
    const arnes = crearArnes({ carpeta: 'CF-test-competencia' });
    const c = lectura(s(null, 0, 0, false, false));
    (arnes.lecturas as Record<string, unknown>).competencia = { ...c, tu: { senales: { pagina: false }, puntos: null, fuente: null } };
    const res = await CONSTRUCTORAS_GOOGLE.comparativa_competencia!(arnes.contextoConstruccion('busquedas_objetivo', { tipo: 'comparativa_competencia' }));
    const texto = JSON.stringify(res.vista);
    expect(texto).toMatch(/Todavía no pude leer tu ficha de Google para calificarte/);
    expect(texto).not.toMatch(/sacas 0 de 100|"0 de 100"/);
    const tabla = res.vista.find((b) => b.tipo === 'tabla');
    expect(tabla?.tipo === 'tabla' && tabla.filas[tabla.filas.length - 1][1]).toBe('Sin dato');
  }, 60_000);

  it('sin lectura y sin IA: no inventa a nadie y pregunta (con "Después")', async () => {
    const arnes = crearArnes({ carpeta: 'CF-test-competencia' });
    const res = await CONSTRUCTORAS_GOOGLE.comparativa_competencia!(arnes.contextoConstruccion('busquedas_objetivo', { tipo: 'comparativa_competencia' }));
    expect(res.vista.some((b) => b.tipo === 'tabla' || b.tipo === 'enlace' || b.tipo === 'imagen')).toBe(false);
    expect(JSON.stringify(res.vista)).toMatch(/No te invento a nadie/);
    expect(res.preguntas?.[0].botones?.some((b) => b.valor === 'despues')).toBe(true);
  }, 60_000);
});
