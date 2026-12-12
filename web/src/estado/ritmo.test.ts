import { describe, expect, it } from 'vitest';
import type { EstadoNegocio } from '../../../shared/contrato';
import { FOTO_CADA_MS, OCULTO_PAUSA_MS, POR_CONTESTAR_MS, RAPIDO_MS, SIMULADO_MS, esperaSiguiente, hayAlgoVivo, tocaFoto, type EntradaRitmo } from './ritmo';

const MIN = 60_000;
const base: EntradaRitmo = { simulado: false, visible: true, vivo: false, msDesdeNovedad: 0, fallos: 0 };
const espera = (parche: Partial<EntradaRitmo>) => esperaSiguiente({ ...base, ...parche });

/** Estado mínimo: solo lo que mira `hayAlgoVivo`. */
function estado(parche: Record<string, unknown> = {}): EstadoNegocio {
  return { negocio: { etapa: 'trabajando' }, camaras: [], entregables: [], actividad: {}, mensajes: [], ...parche } as unknown as EstadoNegocio;
}
const AHORA = Date.parse('2026-12-12T10:00:00Z');
const hace = (ms: number) => new Date(AHORA - ms).toISOString();

describe('esperaSiguiente', () => {
  it('simulado: cada 300 ms siempre, aun oculto (como antes)', () => {
    expect(espera({ simulado: true })).toBe(SIMULADO_MS);
    expect(espera({ simulado: true, visible: false, msDesdeNovedad: 60 * MIN })).toBe(SIMULADO_MS);
    expect(espera({ simulado: true, fallos: 2 })).toBe(900);
  });

  it('oculto con algo vivo: cada 8 s (hay navegadores que dicen «oculto» y sí se ve: nunca congela)', () => {
    expect(espera({ visible: false, vivo: true })).toBe(8000);
    expect(espera({ visible: false, vivo: true, msDesdeNovedad: 2 * MIN })).toBe(8000);
    expect(espera({ visible: false, vivo: true, msDesdeNovedad: 4 * MIN })).toBe(8000);
  });

  it('oculto y quieto: la escalera, pero nunca más seguido que 30 s (60 s pasado el cuarto de hora)', () => {
    // Con novedades en los últimos 3 min sigue cada 8 s aunque no se vea nada vivo: esa pregunta empuja la fila del servidor.
    expect(espera({ visible: false })).toBe(8000);
    expect(espera({ visible: false, msDesdeNovedad: 3 * MIN - 1 })).toBe(8000);
    expect(espera({ visible: false, msDesdeNovedad: 3 * MIN })).toBe(30_000);
    expect(espera({ visible: false, msDesdeNovedad: 5 * MIN })).toBe(30_000);
    expect(espera({ visible: false, msDesdeNovedad: 10 * MIN })).toBe(30_000);
    expect(espera({ visible: false, msDesdeNovedad: 15 * MIN })).toBe(60_000);
    expect(espera({ visible: false, msDesdeNovedad: 29 * MIN })).toBe(60_000);
    // «Vivo» sin una sola novedad en 5 minutos ya cuenta como quieto.
    expect(espera({ visible: false, vivo: true, msDesdeNovedad: 6 * MIN })).toBe(30_000);
    // Con fallos, igual o más despacio.
    expect(espera({ visible: false, fallos: 50, msDesdeNovedad: 5 * MIN })).toBe(30_000);
    expect(espera({ visible: false, fallos: 50 })).toBe(10_000);
  });

  it('oculto y quieto más de 30 minutos: ahora sí en pausa', () => {
    expect(espera({ visible: false, msDesdeNovedad: OCULTO_PAUSA_MS })).toBe(60_000);
    expect(espera({ visible: false, msDesdeNovedad: OCULTO_PAUSA_MS + 1 })).toBeNull();
    expect(espera({ visible: false, msDesdeNovedad: 24 * 60 * MIN })).toBeNull();
    expect(espera({ visible: false, vivo: true, msDesdeNovedad: 31 * MIN })).toBeNull();
    // A la vista, en cambio, nunca hay pausa.
    expect(espera({ visible: true, msDesdeNovedad: 24 * 60 * MIN })).toBe(60_000);
  });

  it('oculto, una hora sin tocar nada: unas 60 preguntas y luego en pausa (nunca congelada los primeros 30 min)', () => {
    let t = 0;
    let preguntas = 0;
    for (;;) {
      const ms = espera({ visible: false, msDesdeNovedad: t });
      if (ms == null) break;
      t += ms;
      preguntas++;
    }
    expect(t).toBeGreaterThan(OCULTO_PAUSA_MS);
    expect(preguntas).toBeGreaterThan(55);
    expect(preguntas).toBeLessThan(70);
  });

  it('algo vivo: rápido como hoy; sin novedades un minuto, cada 3 s', () => {
    expect(espera({ vivo: true, msDesdeNovedad: 0 })).toBe(RAPIDO_MS);
    expect(espera({ vivo: true, msDesdeNovedad: 50_000 })).toBe(RAPIDO_MS);
    expect(espera({ vivo: true, msDesdeNovedad: 2 * MIN })).toBe(3000);
  });

  it('algo "vivo" sin una sola novedad en 5 minutos ya no se queda rápido', () => {
    expect(espera({ vivo: true, msDesdeNovedad: 6 * MIN })).toBe(15_000);
    expect(espera({ vivo: true, msDesdeNovedad: 40 * MIN })).toBe(60_000);
  });

  it('quieto: rápido justo después de una acción o novedad y cada vez más espaciado', () => {
    expect(espera({ msDesdeNovedad: 0 })).toBe(RAPIDO_MS);
    expect(espera({ msDesdeNovedad: 19_000 })).toBe(RAPIDO_MS);
    expect(espera({ msDesdeNovedad: 30_000 })).toBe(3000);
    expect(espera({ msDesdeNovedad: 2 * MIN })).toBe(6000);
    expect(espera({ msDesdeNovedad: 5 * MIN })).toBe(15_000);
    expect(espera({ msDesdeNovedad: 10 * MIN })).toBe(30_000);
    expect(espera({ msDesdeNovedad: 15 * MIN })).toBe(60_000);
    expect(espera({ msDesdeNovedad: 45 * MIN })).toBe(60_000);
    expect(espera({ msDesdeNovedad: 24 * 60 * MIN })).toBe(60_000);
  });

  it('con fallos espera más, pero nunca pregunta más seguido de lo que pide la quietud', () => {
    expect(espera({ fallos: 1 })).toBe(3000);
    expect(espera({ fallos: 2 })).toBe(4500);
    expect(espera({ fallos: 50 })).toBe(10_000);
    expect(espera({ fallos: 1, msDesdeNovedad: 45 * MIN })).toBe(60_000);
  });

  it('una hora con la pestaña a la vista y nada pasando: unas 125 preguntas (antes 2,400); después, 60 por hora', () => {
    let t = 0;
    let preguntas = 0;
    while (t < 60 * MIN) {
      t += espera({ msDesdeNovedad: t }) ?? Infinity;
      preguntas++;
    }
    expect(preguntas).toBeLessThan(135);
    expect(preguntas).toBeGreaterThan(110);
  });
});

describe('tocaFoto', () => {
  it('al abrir, al volver o tras un fallo (pedida), y de red de seguridad cada 5 minutos', () => {
    expect(tocaFoto({ simulado: false, hayEstado: false, msDesdeFoto: 0, pedida: false })).toBe(true);
    expect(tocaFoto({ simulado: false, hayEstado: true, msDesdeFoto: 0, pedida: true })).toBe(true);
    expect(tocaFoto({ simulado: false, hayEstado: true, msDesdeFoto: 20_000, pedida: false })).toBe(false);
    expect(tocaFoto({ simulado: false, hayEstado: true, msDesdeFoto: FOTO_CADA_MS - 1, pedida: false })).toBe(false);
    expect(tocaFoto({ simulado: false, hayEstado: true, msDesdeFoto: FOTO_CADA_MS, pedida: false })).toBe(true);
  });

  it('simulado: cada 20 s, como antes', () => {
    expect(tocaFoto({ simulado: true, hayEstado: true, msDesdeFoto: 19_999, pedida: false })).toBe(false);
    expect(tocaFoto({ simulado: true, hayEstado: true, msDesdeFoto: 20_000, pedida: false })).toBe(true);
  });
});

describe('hayAlgoVivo', () => {
  it('nada pasando: quieto', () => {
    expect(hayAlgoVivo(estado(), AHORA)).toBe(false);
    expect(hayAlgoVivo(estado({ camaras: [{ estado: 'semaforo' }, { estado: 'listo' }, { estado: 'esperando_visto_bueno' }] }), AHORA)).toBe(false);
    expect(hayAlgoVivo(estado({ entregables: [{ estado: 'listo' }, { estado: 'pendiente' }] }), AHORA)).toBe(false);
    expect(hayAlgoVivo(estado({ actividad: { gerenta: null, marca: '' } }), AHORA)).toBe(false);
  });

  it('cámaras revisando o construyendo, la Inspectora revisando, alguien pensando o el equipo entrando', () => {
    expect(hayAlgoVivo(estado({ camaras: [{ estado: 'listo' }, { estado: 'revisando' }] }), AHORA)).toBe(true);
    expect(hayAlgoVivo(estado({ camaras: [{ estado: 'construyendo' }] }), AHORA)).toBe(true);
    expect(hayAlgoVivo(estado({ entregables: [{ estado: 'en_revision' }] }), AHORA)).toBe(true);
    expect(hayAlgoVivo(estado({ entregables: [{ estado: 'construyendo' }] }), AHORA)).toBe(true);
    expect(hayAlgoVivo(estado({ actividad: { gerenta: 'Pensando…' } }), AHORA)).toBe(true);
    expect(hayAlgoVivo(estado({ negocio: { etapa: 'llamado' } }), AHORA)).toBe(true);
  });

  it('la Gerenta por contestar: el último mensaje de su plática es del dueño y es reciente', () => {
    const pregunta = { hilo: 'gerenta', autor: 'dueno', creadoEn: hace(10_000) };
    const respuesta = { hilo: 'gerenta', autor: 'hormiga', creadoEn: hace(5000) };
    expect(hayAlgoVivo(estado({ mensajes: [pregunta] }), AHORA)).toBe(true);
    expect(hayAlgoVivo(estado({ mensajes: [pregunta, respuesta] }), AHORA)).toBe(false);
    // Otra plática distinta no cuenta como respuesta.
    expect(hayAlgoVivo(estado({ mensajes: [pregunta, { ...respuesta, hilo: 'marca' }] }), AHORA)).toBe(true);
    // Sin respuesta en 5 minutos deja de contar (no se queda rápido para siempre); una fecha rara tampoco cuenta.
    expect(hayAlgoVivo(estado({ mensajes: [{ ...pregunta, creadoEn: hace(POR_CONTESTAR_MS + 1) }] }), AHORA)).toBe(false);
    expect(hayAlgoVivo(estado({ mensajes: [{ ...pregunta, creadoEn: 'ayer' }] }), AHORA)).toBe(false);
  });
});
