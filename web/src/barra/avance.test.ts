import { describe, expect, it } from 'vitest';
import type { Camara, ClaveRama, EstadoNegocio } from '../../../shared/contrato';
import { elementoDe } from '../../../shared/catalogo';
import { NEGOCIO_DEMO, camarasDemo } from '../../../shared/ejemplo';
import { estadoVacio } from '../../../shared/reductor';
import { avanceEquipo, hayEquipo, parteDeCamara } from './avance';

function estadoCon(activas: ClaveRama[], cambiar: (c: Camara, i: number) => Camara = (c) => c): EstadoNegocio {
  const e = estadoVacio({ ...NEGOCIO_DEMO, etapa: 'trabajando' });
  return {
    ...e,
    hormigas: e.hormigas.map((h) => {
      const i = activas.indexOf(h.clave as ClaveRama);
      return i === -1 ? h : { ...h, activada: true, estado: 'trabajando', progreso: 0, orden: i };
    }),
    camaras: activas.flatMap((h) => camarasDemo(h)).map(cambiar),
  };
}

describe('avance del equipo (acuerdo E)', () => {
  it('sin hormiguitas llamadas: 0 y no se muestra', () => {
    const e = estadoVacio({ ...NEGOCIO_DEMO, etapa: 'platica' });
    expect(hayEquipo(e)).toBe(false);
    expect(avanceEquipo(e)).toEqual({ total: 0, porHormiga: {} });
  });

  it('cada estado de habitación vale lo acordado', () => {
    // Una habitación que sí tiene solución que construir (si no, en rojo ya cuenta como terminada).
    const base = camarasDemo('marca').find((c) => !!elementoDe(c.clave)?.solucion)!;
    const con = (parche: Partial<Camara>) => parteDeCamara({ ...base, semaforo: null, necesita: null, ...parche });
    expect(con({ estado: 'por_revisar' })).toBe(0);
    expect(con({ estado: 'revisando' })).toBe(15);
    expect(con({ estado: 'semaforo', semaforo: 'rojo' })).toBe(40);
    expect(con({ estado: 'construyendo', semaforo: 'rojo' })).toBe(60);
    expect(con({ estado: 'esperando_visto_bueno', semaforo: 'rojo' })).toBe(80);
    expect(con({ estado: 'listo', semaforo: 'rojo' })).toBe(100);
    expect(con({ estado: 'omitido' })).toBe(100);
  });

  it('cada hormiguita pesa lo mismo, tenga muchas o pocas habitaciones', () => {
    // Marca todo terminado; Redes todo por revisar → 50 %, sin importar cuántas habitaciones tenga cada una.
    const e = estadoCon(['marca', 'redes'], (c) => (c.hormiga === 'marca' ? { ...c, estado: 'listo', semaforo: 'verde' } : { ...c, estado: 'por_revisar' }));
    expect(avanceEquipo(e)).toEqual({ total: 50, porHormiga: { marca: 100, redes: 0 } });
    expect(hayEquipo(e)).toBe(true);
  });

  it('su parte es el promedio de sus habitaciones (redondeado)', () => {
    const e = estadoCon(['visibilidad'], (c, i) => ({ ...c, estado: i % 2 === 0 ? 'revisando' : 'esperando_visto_bueno', semaforo: i % 2 === 0 ? null : 'amarillo' }));
    const suyas = e.camaras.length;
    const esperado = Math.round(e.camaras.reduce((s, _c, i) => s + (i % 2 === 0 ? 15 : 80), 0) / suyas);
    expect(avanceEquipo(e).porHormiga.visibilidad).toBe(esperado);
    expect(avanceEquipo(e).total).toBe(esperado);
  });

  it('una habitación en verde que no necesita nada ya cuenta completa (como la estrella del dock)', () => {
    const base = camarasDemo('redes')[0]!;
    expect(parteDeCamara({ ...base, estado: 'semaforo', semaforo: 'verde', necesita: null })).toBe(100);
    expect(parteDeCamara({ ...base, estado: 'semaforo', semaforo: 'verde', necesita: { tipo: 'captura', texto: 'Una captura de tu perfil' } })).toBe(40);
  });
});
