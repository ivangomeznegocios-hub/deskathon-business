import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClaveRama, EstadoNegocio, Etapa, MensajeVisible } from '../../../shared/contrato';
import { NEGOCIO_DEMO, camarasDemo } from '../../../shared/ejemplo';
import { estadoVacio } from '../../../shared/reductor';

const guardado = new Map<string, string>();
vi.mock('../plataforma', () => ({
  plataforma: {
    leer: async (clave: string) => guardado.get(clave) ?? null,
    guardar: async (clave: string, valor: string | null) => void (valor == null ? guardado.delete(clave) : guardado.set(clave, valor)),
  },
}));

const P = await import('./presentacion');

function estadoCon(etapa: Etapa, llamadas: ClaveRama[], parche: Partial<EstadoNegocio> = {}): EstadoNegocio {
  const e = estadoVacio({ ...NEGOCIO_DEMO, etapa });
  return {
    ...e,
    hormigas: e.hormigas.map((h) => {
      const i = llamadas.indexOf(h.clave as ClaveRama);
      return i === -1 ? h : { ...h, activada: true, estado: 'trabajando', progreso: 0, orden: i };
    }),
    camaras: llamadas.flatMap((h) => camarasDemo(h)),
    ...parche,
  };
}

function mensaje(hilo: ClaveRama, texto: string, extra: Partial<MensajeVisible> = {}): MensajeVisible {
  return { id: `${hilo}-${texto.length}-${Math.random()}`, hilo, autor: 'hormiga', texto, botones: [], tarjetas: [], adjuntos: [], pide: null, camaraId: null, creadoEn: '2026-12-11T15:00:00.000Z', ...extra };
}

/** Espera a que se lea lo guardado (la lectura es una promesa). */
const listo = () => new Promise((r) => setTimeout(r, 0));

describe('presentación de una en una', () => {
  beforeEach(() => {
    guardado.clear();
    P.olvidarPresentacion();
  });

  it('presenta en el orden en que fueron llamadas, solo cuando la Gerenta ya terminó su apertura', async () => {
    const platica = estadoCon('platica', ['redes', 'marca', 'visibilidad']);
    P.sincronizarPresentacion(platica);
    await listo();
    expect(P.presentandoAhora(platica)).toBeNull();
    const llamado = { ...platica, negocio: { ...platica.negocio, etapa: 'llamado' as const } };
    expect(P.colaDe(llamado)).toEqual(['redes', 'marca', 'visibilidad']);
    expect(P.presentandoAhora(llamado)).toBe('redes');
    expect(P.cuentaDe(llamado)).toEqual({ van: 0, total: 3 });
  });

  it('"Siguiente" la da por presentada; al terminar la última sale "¡Ya las conoces!" y no se repite', async () => {
    const e = estadoCon('trabajando', ['marca', 'redes']);
    P.sincronizarPresentacion(e);
    await listo();
    P.presentada(e, 'marca');
    expect(P.presentandoAhora(e)).toBe('redes');
    expect(P.leerPresentacion().final).toBe(false);
    expect(P.leerPresentacion().fum).toEqual({});
    P.presentada(e, 'redes');
    expect(P.presentandoAhora(e)).toBeNull();
    expect(P.leerPresentacion().final).toBe(true);
    // Al terminar la última se desbloquea todo: ¡fum! en cada túnel.
    expect(Object.keys(P.leerPresentacion().fum).sort()).toEqual(['marca', 'redes']);
    // Al volver a abrir el mismo negocio, ya no se presenta.
    P.olvidarPresentacion();
    P.sincronizarPresentacion(e);
    await listo();
    expect(P.presentandoAhora(e)).toBeNull();
  });

  it('"Saltar presentación" desbloquea a todas de un jalón (con su ¡fum!)', async () => {
    const e = estadoCon('trabajando', ['marca', 'redes', 'publicidad']);
    P.sincronizarPresentacion(e);
    await listo();
    P.saltarPresentacion(e);
    expect(P.presentandoAhora(e)).toBeNull();
    expect(Object.keys(P.leerPresentacion().fum).sort()).toEqual(['marca', 'publicidad', 'redes']);
  });

  it('un negocio que ya venía avanzado (sin nada guardado) no repite la presentación', async () => {
    const e = estadoCon('trabajando', ['marca', 'redes']);
    const avanzado = { ...e, camaras: e.camaras.map((c, i) => (i === 0 ? { ...c, estado: 'listo' as const, semaforo: 'verde' as const } : c)) };
    P.sincronizarPresentacion(avanzado);
    await listo();
    expect(P.presentandoAhora(avanzado)).toBeNull();
  });

  it('su texto es su mensaje de presentación; la pregunta solo vale mientras no le contesten', async () => {
    const e = estadoCon('trabajando', ['redes']);
    const pres = mensaje('redes', 'Reviso tus redes. ¿Tienes TikTok?', { presentacion: true, botones: [{ valor: 'si', texto: 'Sí' }, { valor: 'despues', texto: 'Después' }] });
    const conPres = { ...e, mensajes: [pres] };
    expect(P.textoDePresentacion(conPres, 'redes')).toBe('Reviso tus redes. ¿Tienes TikTok?');
    expect(P.botonesDePresentacion(conPres, 'redes').map((b) => b.texto)).toEqual(['Sí', 'Después']);
    const contestado = { ...e, mensajes: [pres, { ...mensaje('redes', 'Sí'), autor: 'dueno' as const }] };
    expect(P.botonesDePresentacion(contestado, 'redes')).toEqual([]);
    // Sin mensaje todavía: dice qué hace, sin inventar nada del negocio.
    expect(P.textoDePresentacion(e, 'redes')).toMatch(/redes sociales/);
  });

  it('si ya le contestaste se ve tu respuesta; si su pregunta quedó vieja, la tarjeta no la hace', () => {
    const e = estadoCon('trabajando', ['redes']);
    const pres = mensaje('redes', 'Reviso tus redes. ¿Tienes TikTok?', { presentacion: true, botones: [{ valor: 'si', texto: 'Sí' }, { valor: 'despues', texto: 'Después' }] });
    const contestado = { ...e, mensajes: [pres, { ...mensaje('redes', 'Sí, ahí estoy'), autor: 'dueno' as const }, mensaje('redes', '¡Gracias!')] };
    expect(P.respuestaDePresentacion(contestado, 'redes')).toBe('Sí, ahí estoy');
    expect(P.textoDePresentacion(contestado, 'redes')).toBe('Reviso tus redes. ¿Tienes TikTok?');
    // Dijo otra cosa antes de que le contestaras: sus botones ya no valen y su pregunta no se repite aquí.
    const vieja = { ...e, mensajes: [pres, mensaje('redes', 'Mándame una captura de tu perfil.', { pide: { tipo: 'captura', texto: 'Captura' } })] };
    expect(P.respuestaDePresentacion(vieja, 'redes')).toBeNull();
    expect(P.botonesDePresentacion(vieja, 'redes')).toEqual([]);
    expect(P.textoDePresentacion(vieja, 'redes')).toBe('Reviso tus redes.');
  });
});
