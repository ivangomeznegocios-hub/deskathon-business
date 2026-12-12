import { describe, expect, it } from 'vitest';
import type { MensajeVisible } from '../../../shared/contrato';
import { bloqueActual, esBotonDespues, esperaRespuesta, seContestaEscribiendo } from './hilo';

let n = 0;
function m(autor: MensajeVisible['autor'], texto: string, extra: Partial<MensajeVisible> = {}): MensajeVisible {
  return { id: `m${++n}`, hilo: 'gerenta', autor, texto, botones: [], tarjetas: [], adjuntos: [], pide: null, camaraId: null, creadoEn: new Date().toISOString(), ...extra };
}

describe('la tarjeta de ahora (sin aspecto de chat)', () => {
  it('es lo que dijo la hormiguita después de lo último del dueño', () => {
    const hilo = [m('hormiga', 'Hola'), m('dueno', 'Vendo pasteles'), m('hormiga', 'Dame un momento'), m('hormiga', '¿Dónde atiendes?')];
    expect(bloqueActual(hilo).map((x) => x.texto)).toEqual(['Dame un momento', '¿Dónde atiendes?']);
  });

  it('si lo último es del dueño, no hay nada "de ahora"', () => {
    expect(bloqueActual([m('hormiga', 'Hola'), m('dueno', 'Sí')])).toEqual([]);
  });

  it('espera respuesta si trae botones, una lista para confirmar o una petición', () => {
    expect(esperaRespuesta(m('hormiga', '¿Tienes página?', { botones: [{ valor: 'si', texto: 'Sí' }] }))).toBe(true);
    expect(
      esperaRespuesta(
        m('hormiga', 'Mira lo que encontré', {
          tarjetas: [{ activoId: 'a1', tipo: 'instagram', titulo: 'Dulce', url: 'https://instagram.com/dulce', descripcion: null, imagenUrl: null, estado: 'pendiente' }],
        }),
      ),
    ).toBe(true);
    expect(esperaRespuesta(m('hormiga', 'Mándame una captura', { pide: { tipo: 'captura', texto: 'Una captura de tu perfil' } }))).toBe(true);
    expect(esperaRespuesta(m('hormiga', 'Ya quedó tu logo.'))).toBe(false);
    expect(esperaRespuesta(m('dueno', 'Sí', { botones: [{ valor: 'si', texto: 'Sí' }] }))).toBe(false);
    expect(esperaRespuesta(null)).toBe(false);
  });
});

describe('preguntas que se contestan escribiendo', () => {
  it('reconoce la salida amable', () => {
    expect(esBotonDespues({ valor: 'despues', texto: 'Después' })).toBe(true);
    expect(esBotonDespues({ valor: 'x', texto: 'Lo vemos luego' })).toBe(true);
    expect(esBotonDespues({ valor: 'si', texto: 'Sí, ya tengo' })).toBe(false);
  });

  it('una pregunta con solo "Después" se contesta escribiendo (o dictando)', () => {
    expect(seContestaEscribiendo(m('hormiga', '¿A qué número de WhatsApp te escriben?', { botones: [{ valor: 'despues', texto: 'Después' }] }))).toBe(true);
    expect(seContestaEscribiendo(m('hormiga', '¿Tienes logo?', { botones: [{ valor: 'si', texto: 'Sí' }, { valor: 'despues', texto: 'Después' }] }))).toBe(false);
    expect(seContestaEscribiendo(m('hormiga', 'Mándame una captura', { pide: { tipo: 'captura', texto: 'Una captura' }, botones: [{ valor: 'despues', texto: 'Después' }] }))).toBe(false);
    expect(seContestaEscribiendo(m('hormiga', '¿Cómo se llama?'))).toBe(false);
  });
});
