import { beforeEach, describe, expect, it } from 'vitest';
import type { Camara, ClaveRama, EstadoNegocio, Etapa } from '../../../shared/contrato';
import { NEGOCIO_DEMO, camarasDemo } from '../../../shared/ejemplo';
import { estadoVacio } from '../../../shared/reductor';
import type { Vista } from '../estado';
import { olvidarLlegadas } from '../ui/llegadas';
import { Director, textoGlobo } from './director';
import { calcularMapa, ramasDelEstado } from './escenario';

function vista(parche: Partial<Vista> = {}): Vista {
  return { hormiga: null, camaraId: null, resumenAbierto: false, bajo: false, tranquilo: false, borradores: {}, ...parche };
}

function estadoCon(etapa: Etapa, activas: ClaveRama[], conTuneles = true, cambiar: (c: Camara) => Camara = (c) => c): EstadoNegocio {
  const e = estadoVacio({ ...NEGOCIO_DEMO, etapa });
  return {
    ...e,
    hormigas: e.hormigas.map((h) => {
      const i = activas.indexOf(h.clave as ClaveRama);
      return i === -1 ? h : { ...h, activada: true, estado: 'trabajando', progreso: 0, orden: i };
    }),
    camaras: conTuneles ? activas.flatMap((h) => camarasDemo(h)).map(cambiar) : [],
  };
}

function mapaDe(e: EstadoNegocio) {
  return calcularMapa({ anchoCss: 605, altoCss: 660, inicio: false, ramas: ramasDelEstado(e) });
}

/** Avanza el reloj del director en pasos de 33 ms. */
function correr(d: Director, desde: number, ms: number): number {
  let t = desde;
  for (; t < desde + ms; t += 33) d.avanzar(t);
  return t;
}

describe('director del hormiguero', () => {
  beforeEach(() => olvidarLlegadas());

  it('recarga con vista.bajo: dibuja todo directo, sin repetir animaciones', () => {
    const d = new Director();
    const e = estadoCon('trabajando', ['marca', 'redes']);
    d.sincronizar(e, vista({ bajo: true }), mapaDe(e), false, 1000);
    expect(d.resumen().excavaciones).toEqual({ marca: 'lista', redes: 'lista' });
    expect(d.pops.length).toBe(0);
    expect(d.particulas.length).toBe(0);
    for (const a of d.actores.values()) expect(a.ruta.length).toBe(0);
  });

  it('recarga desde la escena 0: el negocio llega ya avanzado y se dibuja directo', () => {
    const d = new Director();
    const vacio = calcularMapa({ anchoCss: 605, altoCss: 660, inicio: true, ramas: [] });
    d.sincronizar(null, vista(), vacio, false, 0);
    const e = estadoCon('trabajando', ['marca', 'redes', 'visibilidad']);
    d.sincronizar(e, vista({ bajo: true }), mapaDe(e), false, 50);
    expect(d.resumen().excavaciones).toEqual({ marca: 'lista', redes: 'lista', visibilidad: 'lista' });
    expect(d.pops.length).toBe(0);
    for (const a of d.actores.values()) expect(a.especial).toBeNull();
  });

  it('los túneles que llegan antes de bajar se guardan y se excavan al bajar', () => {
    const d = new Director();
    const platica = estadoCon('platica', [], false);
    d.sincronizar(platica, vista(), mapaDe(platica), false, 0);
    // Llamado: ¡fum! y túneles creados, pero el dueño todavía no baja.
    const llamado = estadoCon('llamado', ['marca', 'redes', 'visibilidad']);
    d.sincronizar(llamado, vista(), mapaDe(llamado), false, 100);
    expect(d.pops.some((p) => p.texto === 'fum')).toBe(true);
    let t = correr(d, 100, 3000);
    expect(Object.values(d.resumen().excavaciones as Record<string, string>).every((f) => f === 'pendiente')).toBe(true);
    // Baja: cada una corre a su nivel y excava su ramal (¡pum!).
    d.sincronizar(llamado, vista({ bajo: true }), mapaDe(llamado), false, t);
    let vioPum = false;
    for (let i = 0; i < 400 && !Object.values(d.resumen().excavaciones as Record<string, string>).every((f) => f === 'lista'); i++) {
      t += 33;
      d.avanzar(t);
      vioPum ||= d.pops.some((p) => p.texto === 'pum');
    }
    expect(d.resumen().excavaciones).toEqual({ marca: 'lista', redes: 'lista', visibilidad: 'lista' });
    expect(vioPum).toBe(true);
  });

  it('si la pantalla cambia de alto mientras bajan, igual excavan su ramal (A4: Infraestructura se quedaba atorada)', () => {
    const d = new Director();
    const platica = estadoCon('platica', [], false);
    d.sincronizar(platica, vista(), mapaDe(platica), false, 0);
    const llamado = estadoCon('llamado', ['marca', 'redes', 'visibilidad', 'infraestructura']);
    d.sincronizar(llamado, vista(), mapaDe(llamado), false, 100);
    let t = correr(d, 100, 3000);
    d.sincronizar(llamado, vista({ bajo: true }), mapaDe(llamado), false, t);
    // Hasta que alguna vaya bajando por el pozo…
    for (let i = 0; i < 200 && !Object.values(d.resumen().excavaciones as Record<string, string>).includes('bajando'); i++) d.avanzar((t += 33));
    expect(Object.values(d.resumen().excavaciones as Record<string, string>)).toContain('bajando');
    // …y entonces cambia el alto del hormiguero (en el celular, la píldora de abajo cambió de renglones).
    const otroAlto = calcularMapa({ anchoCss: 605, altoCss: 610, inicio: false, ramas: ramasDelEstado(llamado) });
    d.sincronizar(llamado, vista({ bajo: true }), otroAlto, false, t);
    for (let i = 0; i < 400 && !Object.values(d.resumen().excavaciones as Record<string, string>).every((f) => f === 'lista'); i++) d.avanzar((t += 33));
    expect(d.resumen().excavaciones).toEqual({ marca: 'lista', redes: 'lista', visibilidad: 'lista', infraestructura: 'lista' });
  });

  it('cada hormiguita va a donde trabaja; si te necesita, eso va primero', () => {
    const d = new Director();
    const e = estadoCon('trabajando', ['marca'], true, (c) =>
      c.clave === 'marca.logo' ? { ...c, estado: 'construyendo', etiqueta: 'Pintando tus propuestas…', progreso: 0.4 } : c.clave === 'marca.colores' ? { ...c, estado: 'esperando_visto_bueno' } : c,
    );
    const mapa = mapaDe(e);
    d.sincronizar(e, vista({ bajo: true }), mapa, false, 0);
    const marca = d.actores.get('marca')!;
    expect(marca.meta?.accion).toBe('trabajar');
    expect(marca.meta?.camaraId).toBe('cam-marca.logo');

    const conPeticion = { ...e, camaras: e.camaras.map((c) => (c.clave === 'marca.registro' ? { ...c, necesita: { tipo: 'dato' as const, texto: '¿Tu marca está registrada?' } } : c)) };
    d.sincronizar(conPeticion, vista({ bajo: true }), mapa, false, 100);
    expect(d.metaDe(marca).accion).toBe('esperar');
    // Espera junto a esa habitación; el "?" lo lleva la habitación (sin globito encima que lo tape).
    expect(d.metaDe(marca).camaraId).toBe('cam-marca.registro');
    expect(d.metaDe(marca).globo).toBeNull();

    // Una pregunta en su plática (sin habitación que la pida): te espera en su nido con "¿Me ayudas?".
    const conPregunta = { ...e, hormigas: e.hormigas.map((h) => (h.clave === 'marca' ? { ...h, estado: 'te_necesita' as const } : h)) };
    d.sincronizar(conPregunta, vista({ bajo: true }), mapa, false, 150);
    expect(d.metaDe(marca).accion).toBe('esperar');
    expect(d.metaDe(marca).camaraId).toBeNull();
    expect(d.metaDe(marca).globo).toBe('¿Me ayudas?');

    const soloEspera = { ...e, camaras: e.camaras.map((c) => (c.clave === 'marca.logo' ? { ...c, estado: 'esperando_visto_bueno' as const } : c)) };
    d.sincronizar(soloEspera, vista({ bajo: true }), mapa, false, 200);
    expect(d.metaDe(marca).accion).toBe('esperar');
    // Se queda junto a la habitación que espera su visto bueno; el «¿Te gusta?» lo lleva la habitación (A4), no un globito repetido.
    const espera = soloEspera.camaras.find((c) => c.estado === 'esperando_visto_bueno')!;
    expect(d.metaDe(marca).camaraId).toBe(espera.id);
    expect(d.metaDe(marca).globo).toBeNull();
    expect(textoGlobo(espera)).toBe('¿Te gusta?');
  });

  it('al terminar su ramal se sienta con su cafecito; en el resumen celebra', () => {
    const d = new Director();
    const e = estadoCon('trabajando', ['redes'], true, (c) => ({ ...c, estado: 'listo', semaforo: 'verde' }));
    const terminado = { ...e, hormigas: e.hormigas.map((h) => (h.clave === 'redes' ? { ...h, estado: 'termino' as const } : h)) };
    d.sincronizar(terminado, vista({ bajo: true }), mapaDe(terminado), false, 0);
    expect(d.metaDe(d.actores.get('redes')!).accion).toBe('cafe');
    const resumen = { ...terminado, negocio: { ...terminado.negocio, etapa: 'resumen' as const } };
    d.sincronizar(resumen, vista({ bajo: true }), mapaDe(resumen), false, 100);
    expect(d.metaDe(d.actores.get('redes')!).accion).toBe('celebrar');
  });

  it('cuando la última habitación de una hormiguita recibe su estrella: "¡listo!", confeti y festejo (una sola vez)', () => {
    const d = new Director();
    const casi = estadoCon('trabajando', ['marca', 'redes'], true, (c) => ({ ...c, estado: 'listo', semaforo: 'verde' }));
    const ultima = casi.camaras.find((c) => c.hormiga === 'marca')!;
    const antes = { ...casi, camaras: casi.camaras.map((c) => (c.id === ultima.id ? { ...c, estado: 'esperando_visto_bueno' as const } : c)) };
    d.sincronizar(antes, vista({ bajo: true }), mapaDe(antes), false, 0);
    expect(d.pops.length).toBe(0);
    d.sincronizar(casi, vista({ bajo: true }), mapaDe(casi), false, 100);
    expect(d.pops.map((p) => p.texto)).toEqual(['listo']);
    expect(d.actores.get('marca')!.especial?.accion).toBe('celebrar');
    expect(d.actores.get('redes')!.especial).toBeNull();
    // Otro cambio cualquiera después no la repite.
    d.sincronizar({ ...casi, camaras: casi.camaras.map((c) => ({ ...c })) }, vista({ bajo: true }), mapaDe(casi), false, 200);
    expect(d.pops.filter((p) => p.texto === 'listo').length).toBe(1);
  });

  it('modo tranquilo: todo en su lugar al instante y sin bucles', () => {
    const d = new Director();
    const platica = estadoCon('platica', [], false);
    d.sincronizar(platica, vista({ tranquilo: true }), mapaDe(platica), true, 0);
    const e = estadoCon('trabajando', ['marca', 'infraestructura'], true, (c) => ({ ...c, estado: 'revisando', etiqueta: 'Midiendo tu página…' }));
    d.sincronizar(e, vista({ bajo: true, tranquilo: true }), mapaDe(e), true, 50);
    expect(d.resumen().excavaciones).toEqual({ marca: 'lista', infraestructura: 'lista' });
    expect(d.pops.length).toBe(0);
    expect(d.avanzar(80)).toBe(false);
    for (const a of d.actores.values()) {
      expect(a.ruta.length).toBe(0);
      expect(a.x).toBe(a.meta?.x);
    }
  });
});
