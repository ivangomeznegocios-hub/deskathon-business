/**
 * "Tu competencia" con los negocios que nombró el dueño (al pedirlo o al contestar la pregunta en su plática).
 * El lector de Google Maps va simulado. npx vitest run server/entregables/google
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MensajeVisible } from '../../../shared/contrato';
import { crearArnes } from '../../arnes';
import { puntosDe, type CompetenciaLeida, type SenalesNegocio } from '../../herramientas/competencia';

const busquedas: string[][] = [];
let respuesta: { fichas: unknown[]; motivo: string | null } = { fichas: [], motivo: null };

vi.mock('../../herramientas/apify', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../herramientas/apify')>();
  return {
    ...real,
    buscarVariasFichas: vi.fn(async (b: string[]) => {
      busquedas.push(b);
      return respuesta;
    }),
    buscarFichas: vi.fn(async () => ({ fichas: [], motivo: 'Hoy no tengo con qué leer Google Maps por mi cuenta.' })),
  };
});

const { CONSTRUCTORAS_GOOGLE } = await import('./index');
const { PREGUNTA_COMPETENCIA } = await import('./competencia');

const ficha = (nombre: string, o: Record<string, unknown> = {}) => ({
  url: `https://www.google.com/maps/place/${encodeURIComponent(nombre)}`,
  placeId: nombre,
  nombre,
  categoria: 'Pastelería',
  direccion: 'Centro, 72000 Puebla, Pue., México',
  telefono: null,
  horario: ['lunes: 9 a 8'],
  sitioWeb: null,
  calificacion: 4.6,
  totalResenas: 300,
  fotos: 80,
  resenas: [],
  comoSeLeyo: 'lector',
  leidoEn: '',
  estado: 'Puebla',
  ciudad: 'Puebla',
  ...o,
});

const s = (estrellas: number | null, resenas: number, fotos: number, pagina: boolean, horario: boolean): SenalesNegocio => ({ estrellas, resenas, fotos, pagina, horario });

/** Lo que dejó la revisión: los 3 de siempre en Google Maps, y "tú" con su ficha. */
function dejoLaRevision(): CompetenciaLeida {
  const comp = (nombre: string) => ({ nombre, categoria: 'Pastelería', donde: 'Puebla', url: `https://maps.example/${nombre}`, sitioWeb: null, senales: s(4.5, 50, 10, false, true), puntos: puntosDe(s(4.5, 50, 10, false, true), 'local') });
  const tu = s(4.6, 23, 4, false, false);
  return { modo: 'local', consulta: 'pastelería para bodas Puebla', buscadoEn: new Date().toISOString(), fuenteUrl: 'https://maps.example/b', competidores: [comp('Pasteles Uno'), comp('Pasteles Dos'), comp('Pasteles Tres')], tu: { senales: tu, puntos: puntosDe(tu, 'local'), fuente: 'https://maps.example/tu' } };
}

const mensaje = (autor: 'dueno' | 'hormiga', texto: string, boton?: string): MensajeVisible => ({ id: `m-${Math.random()}`, hilo: 'visibilidad', autor, texto, botones: [], tarjetas: [], adjuntos: [], pide: null, camaraId: null, creadoEn: new Date().toISOString(), ...(boton ? { boton } : {}) });

beforeEach(() => {
  busquedas.length = 0;
  respuesta = { fichas: [], motivo: null };
});

describe('comparativa_competencia · los que nombró el dueño', () => {
  it('"compárame con…": los busca en Google Maps y los pone a ellos, no a los de siempre; dice a quién no encontró', async () => {
    respuesta = { fichas: [ficha('Farmacia La Esperanza', { categoria: 'Farmacia' }), ficha('Pastelería La Esperanza', { totalResenas: 1830 })], motivo: null };
    const arnes = crearArnes({ carpeta: 'CF-test-competencia' });
    (arnes.lecturas as Record<string, unknown>).competencia = dejoLaRevision();
    const res = await CONSTRUCTORAS_GOOGLE.comparativa_competencia!(
      arnes.contextoConstruccion('busquedas_objetivo', { tipo: 'comparativa_competencia', instruccion: 'Compárame con Pastelería La Esperanza y Dulces Mary' }),
    );
    expect(busquedas).toEqual([['Pastelería La Esperanza Puebla', 'Dulces Mary Puebla']]);
    expect(res.vista[0].tipo).toBe('imagen');
    const tabla = res.vista.find((b) => b.tipo === 'tabla');
    expect(tabla?.tipo === 'tabla' && tabla.columnas).toEqual(['Qué se compara', 'Tú', 'Pastelería La Esperanza']);
    const texto = JSON.stringify(res.vista);
    expect(texto).toMatch(/No encontré a «Dulces Mary» en Google Maps de Puebla/);
    expect(texto).not.toMatch(/Pasteles Uno|Farmacia/);
    // "Tú" como lo dejó la revisión (con tu ficha), no "sin datos".
    expect((res.contenido as { competencia: CompetenciaLeida }).competencia.tu.puntos).not.toBeNull();
    expect(res.preguntas ?? []).toEqual([]);
  }, 60_000);

  it('lo que contestó en su plática a "¿Quiénes sientes que son tu competencia?" también cuenta', async () => {
    respuesta = { fichas: [ficha('Pastelería La Esperanza'), ficha('El Globo', { categoria: 'Pastelería', totalResenas: 5000 })], motivo: null };
    const arnes = crearArnes({ carpeta: 'CF-test-competencia' });
    const hilo = [mensaje('hormiga', PREGUNTA_COMPETENCIA), mensaje('dueno', 'La Esperanza y El Globo')];
    const res = await CONSTRUCTORAS_GOOGLE.comparativa_competencia!(arnes.contextoConstruccion('busquedas_objetivo', { tipo: 'comparativa_competencia', hilo }));
    expect(busquedas).toEqual([['La Esperanza Puebla', 'El Globo Puebla']]);
    const tabla = res.vista.find((b) => b.tipo === 'tabla');
    expect(tabla?.tipo === 'tabla' && [...tabla.columnas].sort()).toEqual(['El Globo', 'Pastelería La Esperanza', 'Qué se compara', 'Tú']);
    expect(JSON.stringify(res.vista)).not.toMatch(/No encontré/);
  }, 60_000);

  it('la ronda de correcciones de la Inspectora no vuelve a buscar ni toma sus palabras como nombres del dueño', async () => {
    respuesta = { fichas: [ficha('Pastelería La Esperanza')], motivo: null };
    const arnes = crearArnes({ carpeta: 'CF-test-competencia' });
    const pide = 'Compárame con La Esperanza y Dulces Mary';
    const primera = await CONSTRUCTORAS_GOOGLE.comparativa_competencia!(arnes.contextoConstruccion('busquedas_objetivo', { tipo: 'comparativa_competencia', instruccion: pide }));
    expect(busquedas).toHaveLength(1);
    const segunda = await CONSTRUCTORAS_GOOGLE.comparativa_competencia!(
      arnes.contextoConstruccion('busquedas_objetivo', {
        tipo: 'comparativa_competencia',
        instruccion: `${pide}\n\nCorrecciones de la revisión de calidad (aplícalas todas):\n- Compara con Pasteles Uno y di de dónde salen los datos.`,
        anterior: { numero: 1, contenido: primera.contenido, comentarioDueno: null },
      }),
    );
    expect(busquedas).toHaveLength(1);
    const texto = JSON.stringify(segunda.vista);
    expect(texto).toMatch(/No encontré a «Dulces Mary»/);
    expect(texto).not.toMatch(/Pasteles Uno/);
  }, 60_000);

  it('si vende en línea, sus nombres no se buscan en un mapa; si no salen sus páginas, se lo dice y pide sus páginas', async () => {
    const arnes = crearArnes({ carpeta: 'CF-test-competencia', negocio: { tipo: 'en_linea', ciudad: null } });
    const res = await CONSTRUCTORAS_GOOGLE.comparativa_competencia!(
      arnes.contextoConstruccion('busquedas_objetivo', { tipo: 'comparativa_competencia', instruccion: 'Compárame con Dulces Mary y El Globo' }),
    );
    expect(busquedas).toEqual([]);
    expect(JSON.stringify(res.vista)).toMatch(/Hoy no pude encontrar las páginas de «Dulces Mary» ni de «El Globo»/);
    expect(res.preguntas ?? []).toEqual([]);
  }, 60_000);

  it('"ese no es mi competencia": lo quita, lo dice, y sigue quitado al rehacer', async () => {
    const arnes = crearArnes({ carpeta: 'CF-test-competencia' });
    (arnes.lecturas as Record<string, unknown>).competencia = dejoLaRevision();
    const res = await CONSTRUCTORAS_GOOGLE.comparativa_competencia!(
      arnes.contextoConstruccion('busquedas_objetivo', { tipo: 'comparativa_competencia', instruccion: 'Pasteles Dos no es mi competencia' }),
    );
    expect(busquedas).toEqual([]);
    const tabla = res.vista.find((b) => b.tipo === 'tabla');
    expect(tabla?.tipo === 'tabla' && tabla.columnas).toEqual(['Qué se compara', 'Tú', 'Pasteles Uno', 'Pasteles Tres']);
    expect(JSON.stringify(res.vista)).toMatch(/Quité a «Pasteles Dos» de tu comparación, como me pediste/);
    const otra = await CONSTRUCTORAS_GOOGLE.comparativa_competencia!(
      arnes.contextoConstruccion('busquedas_objetivo', { tipo: 'comparativa_competencia', instruccion: 'Hazlo más corto', anterior: { numero: 1, contenido: res.contenido, comentarioDueno: 'Hazlo más corto' } }),
    );
    const tabla2 = otra.vista.find((b) => b.tipo === 'tabla');
    expect(tabla2?.tipo === 'tabla' && tabla2.columnas).toEqual(['Qué se compara', 'Tú', 'Pasteles Uno', 'Pasteles Tres']);
  }, 60_000);

  it('sin a quién comparar: pregunta quiénes, salvo que su hormiguita ya tenga una petición sin contestar', async () => {
    const arnes = crearArnes({ carpeta: 'CF-test-competencia' });
    const sola = await CONSTRUCTORAS_GOOGLE.comparativa_competencia!(arnes.contextoConstruccion('busquedas_objetivo', { tipo: 'comparativa_competencia' }));
    expect(sola.preguntas?.[0]?.texto).toBe(PREGUNTA_COMPETENCIA);
    const pide = { ...mensaje('hormiga', 'Mándame una captura de tu ficha de Google Maps.'), pide: { tipo: 'captura' as const, texto: 'Captura de tu ficha' } };
    const conPeticion = await CONSTRUCTORAS_GOOGLE.comparativa_competencia!(arnes.contextoConstruccion('busquedas_objetivo', { tipo: 'comparativa_competencia', hilo: [pide] }));
    expect(conPeticion.preguntas ?? []).toEqual([]);
    expect(JSON.stringify(conPeticion.vista)).toMatch(/dime 2 o 3 negocios/);
  }, 60_000);

  it('si dijo "Después", no se busca a nadie ni se le vuelve a preguntar', async () => {
    const arnes = crearArnes({ carpeta: 'CF-test-competencia' });
    const hilo = [mensaje('hormiga', PREGUNTA_COMPETENCIA), mensaje('dueno', 'Después', 'despues')];
    const res = await CONSTRUCTORAS_GOOGLE.comparativa_competencia!(arnes.contextoConstruccion('busquedas_objetivo', { tipo: 'comparativa_competencia', hilo }));
    expect(busquedas).toEqual([]);
    expect(res.preguntas ?? []).toEqual([]);
  }, 60_000);

  it('sin con qué leer Google Maps: lo dice, no inventa datos y no le vuelve a preguntar quiénes son', async () => {
    respuesta = { fichas: [], motivo: 'Hoy no tengo con qué leer Google Maps por mi cuenta.' };
    const arnes = crearArnes({ carpeta: 'CF-test-competencia' });
    const res = await CONSTRUCTORAS_GOOGLE.comparativa_competencia!(
      arnes.contextoConstruccion('busquedas_objetivo', { tipo: 'comparativa_competencia', instruccion: 'Mi competencia es La Esperanza y Dulces Mary' }),
    );
    expect(res.vista.some((b) => b.tipo === 'tabla' || b.tipo === 'imagen')).toBe(false);
    expect(JSON.stringify(res.vista)).toMatch(/Hoy no pude buscar en Google Maps a «La Esperanza» ni a «Dulces Mary»/);
    expect(res.preguntas ?? []).toEqual([]);
  }, 60_000);
});
