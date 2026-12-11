import { beforeEach, describe, expect, it } from 'vitest';
import type { ClaveRama, EstadoNegocio } from '../../../shared/contrato';
import { NEGOCIO_DEMO } from '../../../shared/ejemplo';
import { estadoVacio } from '../../../shared/reductor';
import { ESPACIO_LLEGADAS_MS, olvidarLlegadas, registrarLlegadas, relojLlegadas } from './llegadas';

function conActivas(activas: ClaveRama[], id = NEGOCIO_DEMO.id): EstadoNegocio {
  const e = estadoVacio({ ...NEGOCIO_DEMO, id });
  return {
    ...e,
    hormigas: e.hormigas.map((h) => {
      const i = activas.indexOf(h.clave as ClaveRama);
      return i === -1 ? h : { ...h, activada: true, orden: i };
    }),
  };
}

describe('llegadas del llamado', () => {
  beforeEach(() => olvidarLlegadas());

  it('varias que llegan juntas en el sondeo entran una por una, en su orden, cada 0.55 s', () => {
    registrarLlegadas(conActivas([]));
    const antes = relojLlegadas();
    const turnos = registrarLlegadas(conActivas(['marca', 'redes', 'visibilidad']));
    const marca = turnos.get('marca')!;
    expect(marca).toBeGreaterThanOrEqual(antes);
    expect(marca - antes).toBeLessThan(50);
    expect(turnos.get('redes')! - marca).toBeCloseTo(ESPACIO_LLEGADAS_MS, 6);
    expect(turnos.get('visibilidad')! - marca).toBeCloseTo(2 * ESPACIO_LLEGADAS_MS, 6);
  });

  it('al recargar o volver con la liga, las que ya estaban no se animan (turno 0)', () => {
    const turnos = registrarLlegadas(conActivas(['marca', 'infraestructura']));
    expect(turnos.get('marca')).toBe(0);
    expect(turnos.get('infraestructura')).toBe(0);
  });

  it('la que se activa después (Activarla) llega con su turno; si la desactivan y vuelve, llega otra vez', () => {
    registrarLlegadas(conActivas(['marca']));
    const t = registrarLlegadas(conActivas(['marca', 'publicidad'])).get('publicidad')!;
    expect(t).toBeGreaterThan(0);
    registrarLlegadas(conActivas(['marca']));
    expect(registrarLlegadas(conActivas(['marca'])).has('publicidad')).toBe(false);
  });

  it('otro negocio empieza de cero', () => {
    registrarLlegadas(conActivas([], 'a'));
    registrarLlegadas(conActivas(['marca'], 'a'));
    expect(registrarLlegadas(conActivas(['marca', 'redes'], 'b')).get('redes')).toBe(0);
  });
});
