/**
 * Recorrido simulado de punta a punta (sin red, sin costo):
 * frase → plática → llamado → túneles → revisión → soluciones → visto bueno → resumen.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi, EstadoNegocio } from '../shared/contrato';
import { aplicarEventos, estadoVacio } from '../shared/reductor';

let cliente: ClienteApi;

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function hasta(condicion: (e: EstadoNegocio) => boolean, tope = 15_000): Promise<EstadoNegocio> {
  const inicio = Date.now();
  for (;;) {
    const estado = await cliente.leerEstado('demo');
    if (condicion(estado)) return estado;
    if (Date.now() - inicio > tope) throw new Error(`No se cumplió la condición. Etapa: ${estado.negocio.etapa}`);
    await esperar(20);
  }
}

beforeAll(async () => {
  (globalThis as any).location = { search: '?simulado&velocidad=400&auto' };
  cliente = (await import('../web/src/estado/simulado')).clienteSimulado;
});

describe('recorrido simulado', () => {
  it('llega de la frase al resumen y la calificación sube al aprobar', async () => {
    const { estado: inicial } = await cliente.crearNegocio({ frase: 'Vendo pasteles para bodas, se llama Dulce Lupita' });
    expect(inicial.negocio.etapa).toBe('platica');

    // La plática se contesta sola (?auto) y la Gerenta llama al equipo.
    const trabajando = await hasta((e) => e.negocio.etapa === 'trabajando' && e.camaras.length > 0);
    expect(trabajando.hormigas.find((h) => h.clave === 'publicidad')?.activada).toBe(false);
    expect(trabajando.hormigas.filter((h) => h.activada && h.clave !== 'gerenta')).toHaveLength(4);

    // Revisión completa: hay "Antes" y todo hallazgo trae evidencia.
    const revisado = await hasta((e) => e.puntaje.antes != null);
    expect(revisado.hallazgos.length).toBeGreaterThan(10);
    expect(revisado.hallazgos.every((h) => h.evidencias.length > 0)).toBe(true);

    // Se construyen las soluciones y quedan esperando el visto bueno.
    const listo = await hasta((e) => e.camaras.every((c) => c.estado === 'esperando_visto_bueno' || c.estado === 'semaforo'));
    expect(listo.entregables.length).toBeGreaterThan(8);
    expect(listo.guia?.destino?.tipo).toBe('hormiga');

    // El dueño aprueba todo; la landing además se publica.
    for (const e of listo.entregables) await cliente.accionEntregable('demo', e.id, { accion: e.tipo === 'landing' ? 'publicar' : 'me_gusta' });
    const final = await hasta((e) => e.negocio.etapa === 'resumen');
    expect(final.entregables.find((e) => e.tipo === 'landing')?.publicadoUrl).toBe('/s/dulce-lupita');
    expect(final.puntaje.ahora as number).toBeGreaterThan(final.puntaje.antes as number);
    expect(final.cierre).not.toBeNull();
    expect(final.guia?.destino).toEqual({ tipo: 'resumen' });

    // Los eventos solos reconstruyen la misma foto (el reductor es fiel).
    const { eventos } = await cliente.leerEventos('demo', 0);
    const reconstruido = aplicarEventos(estadoVacio(inicial.negocio), eventos);
    expect(reconstruido.camaras).toEqual(final.camaras);
    expect(reconstruido.puntaje).toEqual(final.puntaje);
  });
});
