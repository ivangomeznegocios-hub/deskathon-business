/**
 * Preguntas al dueño sin insistir, y datos que da en su comentario de «Hazlo de nuevo».
 *   npx vitest run server/entregables/landing/preguntas.test.ts
 */

import { describe, expect, it } from 'vitest';
import type { MensajeVisible } from '../../../shared/contrato';
import { crearArnes } from '../../arnes';
import { kitNeutro } from '../../nucleo/kit';
import type { FilaNegocio, ResultadoConstruccion } from '../../tipos';
import { CONSTRUCTORAS_LANDING } from '.';
import { avisoDatosDelComentario, preguntaDatosDelComentario, sinPreguntasRepetidas } from './preguntas';
import { datosDelComentarioSinGuardar, type DatosUbicacion } from './ubicacion';

const SIN_DATOS: DatosUbicacion = { ciudad: 'Puebla', direccion: null, telefonos: [], horario: [] };

describe('Datos que el dueño escribe en su comentario y no están guardados', () => {
  it('reconoce dirección, WhatsApp, teléfono y horario nuevos', () => {
    expect(datosDelComentarioSinGuardar('Pon que estamos en Av. Reforma 10, Col. Centro.', SIN_DATOS)).toEqual(['direccion']);
    expect(datosDelComentarioSinGuardar('estamos en calle reforma 10 col centro', SIN_DATOS)).toEqual(['direccion']);
    expect(datosDelComentarioSinGuardar('Mi WhatsApp es 222 555 1234', SIN_DATOS)).toEqual(['whatsapp']);
    expect(datosDelComentarioSinGuardar('Agrega el teléfono del local: (222) 248 9900', SIN_DATOS)).toEqual(['telefono']);
    expect(datosDelComentarioSinGuardar('Abrimos de lunes a sábado de 9:00 a 19:00', SIN_DATOS)).toEqual(['horario']);
  });

  it('no avisa de lo que ya está guardado, de lo que pide quitar ni de frases sin datos', () => {
    const guardados: DatosUbicacion = {
      ciudad: 'Puebla',
      direccion: 'Av. Reforma 10, Col. Centro, Puebla',
      telefonos: ['2225551234'],
      horario: ['Lunes a sábado de 9:00 a 19:00'],
    };
    expect(datosDelComentarioSinGuardar('Pon que estamos en Av. Reforma 10, Col. Centro.', guardados)).toEqual([]);
    expect(datosDelComentarioSinGuardar('Mi WhatsApp es 222 555 1234', guardados)).toEqual([]);
    expect(datosDelComentarioSinGuardar('Abrimos de Lun a Sáb de 9:00 a 19:00', guardados)).toEqual([]);
    expect(datosDelComentarioSinGuardar('Quita la dirección de Av. Juárez 5, ya no estamos ahí.', SIN_DATOS)).toEqual([]);
    expect(datosDelComentarioSinGuardar('Pon que hacemos comida de la calle y antojitos', SIN_DATOS)).toEqual([]);
    expect(datosDelComentarioSinGuardar('Más formal y quita la sección de preguntas', SIN_DATOS)).toEqual([]);
    expect(datosDelComentarioSinGuardar('Hazlo de nuevo con otra propuesta distinta.', SIN_DATOS)).toEqual([]);
    expect(datosDelComentarioSinGuardar('Pon que cerramos del 20-12-2026 al 05-01-2027 por vacaciones', SIN_DATOS)).toEqual([]);
    expect(datosDelComentarioSinGuardar('El pastel de 3 pisos cuesta $2,500 y el de 2 pisos $1,800', SIN_DATOS)).toEqual([]);
  });

  it('lo que ya escribió en esa plática no cuenta (ahí ya lo tienen)', () => {
    const platica = ['Estamos en Av. Reforma 10, Col. Centro', 'mi whats es 2225551234'];
    expect(datosDelComentarioSinGuardar('Pon la dirección: Av. Reforma 10', SIN_DATOS, platica)).toEqual([]);
    expect(datosDelComentarioSinGuardar('Agrega el WhatsApp 222 555 1234', SIN_DATOS, platica)).toEqual([]);
  });

  it('se lo dice con palabras sencillas, en singular o plural', () => {
    expect(avisoDatosDelComentario(['direccion'])).toBe('Tu dirección todavía no está en tu página: escríbemela en el chat para guardarla y la agrego.');
    expect(avisoDatosDelComentario(['horario', 'direccion'])).toBe(
      'Tu dirección y tu horario todavía no están en tu página: escríbemelos en el chat para guardarlos y los agrego.',
    );
    expect(avisoDatosDelComentario(['precios'])).toBe('Tus precios todavía no están en tu página: escríbemelos en el chat para guardarlos y los agrego.');
    expect(avisoDatosDelComentario([])).toBeNull();
    const pregunta = preguntaDatosDelComentario(['direccion']);
    expect(pregunta?.texto).toBe(
      'En tu comentario me diste tu dirección. Para guardarla y que salga igual en todo lo que te preparamos, ¿me la escribes aquí? En cuanto la tenga, la agrego a tu página.',
    );
    expect(pregunta?.pide).toEqual({ tipo: 'dato', texto: 'La dirección de tu negocio' });
  });
});

describe('Sin insistir: lo que ya se preguntó no se repite', () => {
  const hilo: Pick<MensajeVisible, 'autor' | 'texto' | 'pide'>[] = [
    { autor: 'hormiga', texto: 'Todavía no tengo tu WhatsApp confirmado. ¿A qué número?', pide: { tipo: 'dato', texto: 'Tu número de WhatsApp para recibir cotizaciones' } },
    { autor: 'dueno', texto: '¿Tienes alguna otra red social?', pide: null },
  ];

  it('quita la misma pregunta o el mismo dato pedido; lo del dueño no cuenta', () => {
    const preguntas = [
      { texto: 'Otra forma de pedirte el WhatsApp', pide: { tipo: 'dato' as const, texto: 'Tu número de WhatsApp para recibir cotizaciones' } },
      { texto: '¿Tienes alguna otra red social?' },
      { texto: 'todavía no tengo tu whatsapp confirmado ¿a qué número?' },
    ];
    expect(sinPreguntasRepetidas(preguntas, hilo).map((p) => p.texto)).toEqual(['¿Tienes alguna otra red social?']);
    expect(sinPreguntasRepetidas(preguntas, hilo, { porDatoPedido: false }).map((p) => p.texto)).toEqual([
      'Otra forma de pedirte el WhatsApp',
      '¿Tienes alguna otra red social?',
    ]);
  });
});

describe('Página: comentario con datos y "Hazlo de nuevo" sin repetir preguntas', () => {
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
  const avisos = (r: ResultadoConstruccion) => r.vista.filter((b) => b.tipo === 'aviso').map((b) => (b as { texto: string }).texto);
  const comoHilo = (r: ResultadoConstruccion): MensajeVisible[] =>
    (r.preguntas ?? []).map((p, i) => ({
      id: `men-${i}`,
      hilo: 'infraestructura',
      autor: 'hormiga',
      texto: p.texto,
      botones: p.botones ?? [],
      tarjetas: [],
      adjuntos: [],
      pide: p.pide ?? null,
      camaraId: null,
      creadoEn: new Date().toISOString(),
    }));

  it('si el dueño da su dirección y horario en el comentario, se le dice en la ficha y se le piden en el chat', async () => {
    const arnes = crearArnes({ carpeta: 'D-test', negocio: structuredClone(BICI), kit: kitNeutro('Bici Clínica'), lecturas: {} });
    const instruccion =
      'Pon que estamos en Av. Reforma 10, Col. Centro y que abrimos de 9:00 a 19:00.\n\nCorrecciones de la revisión de calidad (aplícalas todas):\n- Quita el teléfono 222 999 8888 que no está confirmado.';
    const r = await CONSTRUCTORAS_LANDING.landing!(arnes.contextoConstruccion('landing', { activos: [], instruccion }));
    expect(avisos(r)).toContain('Tu dirección y tu horario todavía no están en tu página: escríbemelos en el chat para guardarlos y los agrego.');
    expect(r.preguntas?.[0]?.texto).toMatch(/^En tu comentario me diste tu dirección y tu horario\./);
    expect(r.preguntas?.[0]?.pide?.texto).toBe('La dirección de tu negocio');
    // La Inspectora sabe que faltan a propósito (no gasta otra vuelta pidiendo agregarlos).
    expect(JSON.stringify(r.inspeccion?.material ?? [])).toMatch(/TODAVÍA NO ESTÁN GUARDADOS \(dirección, horario\)/);
    // Lo de la revisión de calidad no es del dueño: no se le pide "su teléfono".
    expect(avisos(r).join(' ')).not.toMatch(/teléfono todavía no/);
    expect(avisos(r).join(' ')).not.toMatch(/y tu teléfono/);
    expect(r.preguntas?.length).toBeLessThanOrEqual(3);
  });

  it('precios en el comentario: se le piden si no los dio en la plática; si ya los dio ahí, no', async () => {
    const arnes = crearArnes({ carpeta: 'D-test', negocio: structuredClone(BICI), kit: kitNeutro('Bici Clínica'), lecturas: {} });
    const instruccion = 'Agrega el ajuste completo a $450.';
    const sinPlatica = await CONSTRUCTORAS_LANDING.landing!(arnes.contextoConstruccion('landing', { activos: [], instruccion }));
    expect(avisos(sinPlatica)).toContain('Tus precios todavía no están en tu página: escríbemelos en el chat para guardarlos y los agrego.');
    const hilo: MensajeVisible[] = [
      { id: 'men-1', hilo: 'infraestructura', autor: 'dueno', texto: 'El ajuste completo cuesta $450', botones: [], tarjetas: [], adjuntos: [], pide: null, camaraId: null, creadoEn: new Date().toISOString() },
    ];
    const conPlatica = await CONSTRUCTORAS_LANDING.landing!(arnes.contextoConstruccion('landing', { activos: [], instruccion, hilo }));
    expect(avisos(conPlatica).join(' ')).not.toMatch(/Tus precios todavía/);
  });

  it('en la liga única también: su WhatsApp escrito en el comentario se le pide en el chat', async () => {
    const arnes = crearArnes({ carpeta: 'D-test', negocio: structuredClone(BICI), kit: kitNeutro('Bici Clínica'), lecturas: {} });
    const r = await CONSTRUCTORAS_LANDING.liga_unica!(arnes.contextoConstruccion('liga_unica', { activos: [], instruccion: 'Agrega mi WhatsApp 222 555 1234 y abrimos de 9:00 a 19:00' }));
    expect(avisos(r)).toContain('Tu WhatsApp todavía no está en tu liga: escríbemelo en el chat para guardarlo y lo agrego.');
    expect(r.preguntas?.[0]?.pide?.texto).toBe('Tu número de WhatsApp para recibir cotizaciones');
    expect(r.preguntas?.length).toBe(1);
  });

  it('al rehacerla, las preguntas que ya se hicieron no se repiten', async () => {
    const arnes = crearArnes({ carpeta: 'D-test', negocio: structuredClone(BICI), kit: kitNeutro('Bici Clínica'), lecturas: {} });
    const primera = await CONSTRUCTORAS_LANDING.landing!(arnes.contextoConstruccion('landing', { activos: [] }));
    expect(primera.preguntas?.length).toBeGreaterThan(0);
    const hilo = comoHilo(primera);
    const segunda = await CONSTRUCTORAS_LANDING.landing!(
      arnes.contextoConstruccion('landing', { activos: [], hilo, instruccion: 'Más formal, por favor.' }),
    );
    const antes = new Set((primera.preguntas ?? []).map((p) => p.texto));
    expect((segunda.preguntas ?? []).filter((p) => antes.has(p.texto))).toEqual([]);

    const liga1 = await CONSTRUCTORAS_LANDING.liga_unica!(arnes.contextoConstruccion('liga_unica', { activos: [] }));
    expect(liga1.preguntas?.length).toBe(1);
    const liga2 = await CONSTRUCTORAS_LANDING.liga_unica!(arnes.contextoConstruccion('liga_unica', { activos: [], hilo: [...hilo, ...comoHilo(liga1)] }));
    expect(liga2.preguntas).toEqual([]);
  });
});
