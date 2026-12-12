import { describe, expect, it } from 'vitest';
import type { Camara, EstadoNegocio, MensajeVisible, Tarea } from '../../../shared/contrato';
import { NEGOCIO_DEMO, camarasDemo } from '../../../shared/ejemplo';
import { estadoVacio } from '../../../shared/reductor';
import { siguientePendiente } from './pendiente';

function estadoDe(cambiar: (c: Camara) => Camara = (c) => c, mensajes: MensajeVisible[] = [], tareas: Tarea[] = []): EstadoNegocio {
  const e = estadoVacio({ ...NEGOCIO_DEMO, etapa: 'trabajando' });
  return { ...e, camaras: camarasDemo('marca').map(cambiar), mensajes, tareas };
}

function mensaje(texto: string, extra: Partial<MensajeVisible> = {}): MensajeVisible {
  return { id: `m-${texto.length}-${Math.random()}`, hilo: 'marca', autor: 'hormiga', texto, botones: [], tarjetas: [], adjuntos: [], pide: null, camaraId: null, creadoEn: '2026-12-12T06:00:00.000Z', ...extra };
}

describe('el toque del dock abre lo siguiente pendiente', () => {
  it('primero lo que una habitación te pide; si no, lo que está listo para ver', () => {
    const espera = estadoDe((c) => (c.clave === 'marca.colores' ? { ...c, estado: 'esperando_visto_bueno' } : c));
    expect(siguientePendiente(espera, 'marca')).toBe('cam-marca.colores');
    const pide = estadoDe((c) =>
      c.clave === 'marca.colores' ? { ...c, estado: 'esperando_visto_bueno' } : c.clave === 'marca.registro' ? { ...c, necesita: { tipo: 'dato', texto: '¿Está registrada?' } } : c,
    );
    expect(siguientePendiente(pide, 'marca')).toBe('cam-marca.registro');
    expect(siguientePendiente(estadoDe(), 'marca')).toBeNull();
    expect(siguientePendiente(espera, 'gerenta')).toBeNull();
  });

  it('una pregunta de su plática sin habitación (su presentación) abre su espacio, no otra ficha (A5)', () => {
    const conEspera = (c: Camara): Camara => (c.clave === 'marca.colores' ? { ...c, estado: 'esperando_visto_bueno' } : c);
    const pregunta = mensaje('¿Ya tienes un logo que te guste?', { presentacion: true, botones: [{ valor: 'logo_si', texto: 'Sí' }, { valor: 'despues', texto: 'Después' }] });
    expect(siguientePendiente(estadoDe(conEspera, [pregunta]), 'marca')).toBeNull();
    // Con habitación, esa habitación.
    const deSala = mensaje('Mándame una captura.', { pide: { tipo: 'captura', texto: 'Captura' }, camaraId: 'cam-marca.logo' });
    expect(siguientePendiente(estadoDe(conEspera, [deSala]), 'marca')).toBe('cam-marca.logo');
    // Ya contestada (lo último es del dueño): vuelve a lo listo para ver.
    const contestada = [pregunta, { ...mensaje('Sí'), autor: 'dueno' as const }];
    expect(siguientePendiente(estadoDe(conEspera, contestada), 'marca')).toBe('cam-marca.colores');
  });

  it('una tarea que ya le toca al dueño va antes que lo listo para ver', () => {
    const tarea: Tarea = { id: 't1', camaraId: 'cam-marca.registro', hormiga: 'marca', titulo: 'Registra tu marca', detalle: '', red: null, pide: null, estado: 'pendiente', respuesta: null, actualizadaEn: '2026-12-12T06:00:00.000Z' };
    const e = estadoDe((c) => (c.clave === 'marca.colores' ? { ...c, estado: 'esperando_visto_bueno' } : c.clave === 'marca.registro' ? { ...c, estado: 'listo' } : c), [], [tarea]);
    expect(siguientePendiente(e, 'marca')).toBe('cam-marca.registro');
    // Hecha: ya no.
    const hecha = { ...e, tareas: [{ ...tarea, estado: 'hecha' as const }] };
    expect(siguientePendiente(hecha, 'marca')).toBe('cam-marca.colores');
  });
});
