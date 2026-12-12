import { describe, expect, it } from 'vitest';
import { crearNegocio, nucleo } from '../server/nucleo';

/**
 * Los avisos de actividad se lanzan sin esperar. Uno que llega tarde no puede dejar a la hormiguita
 * "trabajando" después de que ya terminó (pasó en producción con "Escribiendo tu resumen…").
 */
describe('avisos de actividad', () => {
  it('un aviso pedido antes del cierre del resumen no revive después del cierre', async () => {
    const { id } = await crearNegocio({ frase: 'Vendo pasteles para bodas, se llama Dulce Lupita' });
    await nucleo.actividad(id, 'gerenta', 'Comparándote con ellos…');
    // Se pide sin esperar (como hace la plática) y enseguida se cierra el resumen.
    const tardio = nucleo.actividad(id, 'gerenta', 'Escribiendo tu resumen…');
    await nucleo.cerrarResumen(id, { texto: 'Ya quedó lo principal.', contactoAsesor: null });
    await tardio;
    const estado = await nucleo.leerEstado(id);
    expect(estado.cierre?.texto).toBe('Ya quedó lo principal.');
    expect(estado.actividad.gerenta ?? null).toBeNull();
  });

  it('un aviso pedido antes de que la hormiguita conteste no revive después de su mensaje', async () => {
    const { id } = await crearNegocio({ frase: 'Arreglo bicicletas en Puebla' });
    const tardio = nucleo.actividad(id, 'gerenta', 'Leyendo tu mensaje…');
    await nucleo.decir(id, 'gerenta', { texto: '¡Listo! ¿En qué ciudad estás?' });
    await tardio;
    expect((await nucleo.leerEstado(id)).actividad.gerenta ?? null).toBeNull();
  });

  it('los avisos nuevos sí se guardan, en orden', async () => {
    const { id } = await crearNegocio({ frase: 'Vendo tamales' });
    await nucleo.actividad(id, 'gerenta', 'Buscándote en internet…');
    expect((await nucleo.leerEstado(id)).actividad.gerenta).toBe('Buscándote en internet…');
    await nucleo.actividad(id, 'gerenta', null);
    expect((await nucleo.leerEstado(id)).actividad.gerenta ?? null).toBeNull();
    await nucleo.actividad(id, 'gerenta', 'Pensando…');
    expect((await nucleo.leerEstado(id)).actividad.gerenta).toBe('Pensando…');
  });
});
