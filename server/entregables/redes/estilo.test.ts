/**
 * Opciones de estilo (§5): fotos reales · ilustraciones · solo mis colores. npx vitest run server/entregables/redes
 */
import { describe, expect, it } from 'vitest';
import { crearArnes } from '../../arnes';
import { CONSTRUCTORAS_PUBLICIDAD } from '../publicidad';
import { correccionesDeCalidad, pedidoDelDueno } from './comun';
import { estiloDeImagenes, estiloDeOpcion, estiloDeTexto, OPCION_ESTILO } from './estilo';
import { CONSTRUCTORAS_REDES } from './index';

describe('estilo de las imágenes', () => {
  it('entiende la opción elegida y lo que pide con palabras al rehacer', () => {
    expect(estiloDeOpcion('estilo_colores')).toBe('colores');
    expect(estiloDeOpcion('ilustraciones')).toBe('ilustraciones');
    expect(estiloDeOpcion('a_cuadro')).toBeNull();
    expect(estiloDeTexto('Hazlas con dibujitos')).toBe('ilustraciones');
    expect(estiloDeTexto('mejor con fotos reales')).toBe('fotos');
    expect(estiloDeTexto('solo mis colores, sin fotos')).toBe('colores');
    expect(estiloDeTexto('más corto el texto')).toBeNull();
  });

  it('la ronda de correcciones de la Inspectora no es una elección del dueño: no cambia su estilo', () => {
    const correcciones = 'Correcciones de la revisión de calidad (aplícalas todas):\n- Usa fotos reales del producto en vez de ilustraciones.';
    expect(pedidoDelDueno(`Más rosa\n\n${correcciones}`)).toBe('Más rosa');
    expect(correccionesDeCalidad(`Más rosa\n\n${correcciones}`)).toBe(correcciones);
    expect(pedidoDelDueno(correcciones)).toBeNull();
    expect(correccionesDeCalidad('Más rosa')).toBeNull();
    const arnes = crearArnes({ carpeta: 'CF-test-estilo' });
    const ctx = arnes.contextoConstruccion('semana1', { instruccion: correcciones, anterior: { numero: 1, contenido: { estilo: OPCION_ESTILO.colores }, comentarioDueno: null } });
    expect(estiloDeImagenes(ctx, true)).toEqual({ estilo: 'colores', elegido: true });
  });

  it('semana 1 sin fotos: sale con ilustraciones, ya marcada, con vista previa de los otros estilos y pide fotos una vez', async () => {
    const arnes = crearArnes({ carpeta: 'CF-test-estilo' });
    const res = await CONSTRUCTORAS_REDES.semana1!(arnes.contextoConstruccion('semana1'));
    const op = res.vista.find((b) => b.tipo === 'opciones');
    expect(op?.tipo).toBe('opciones');
    if (op?.tipo !== 'opciones') return;
    expect(op.elegida).toBe(OPCION_ESTILO.ilustraciones);
    expect(op.opciones.map((o) => o.titulo)).toEqual(['Con fotos reales', 'Con ilustraciones', 'Solo mis colores']);
    expect(op.opciones[0].imagenUrl).toBeUndefined();
    expect(op.opciones[1].imagenUrl).toMatch(/^\/f\//);
    expect(op.opciones[2].imagenUrl).toMatch(/estilo-colores/);
    expect((res.contenido as { estilo: string }).estilo).toBe('ilustraciones');
    expect(res.preguntas?.length).toBe(1);
  }, 90_000);

  it('al elegir "Solo mis colores" se rehace así, no vuelve a pedir fotos y se recuerda al rehacer', async () => {
    const arnes = crearArnes({ carpeta: 'CF-test-estilo' });
    const res = await CONSTRUCTORAS_REDES.semana1!(arnes.contextoConstruccion('semana1', { opcionElegida: OPCION_ESTILO.colores }));
    expect((res.contenido as { estilo: string }).estilo).toBe('colores');
    expect(res.preguntas ?? []).toEqual([]);
    const otra = await CONSTRUCTORAS_REDES.semana1!(arnes.contextoConstruccion('semana1', { anterior: { numero: 2, contenido: res.contenido, comentarioDueno: 'más corto' }, instruccion: 'más corto' }));
    expect((otra.contenido as { estilo: string }).estilo).toBe('colores');
  }, 120_000);

  it('anuncios de Facebook e Instagram también preguntan el estilo; los de Google (sin imagen) no', async () => {
    const arnes = crearArnes({ carpeta: 'CF-test-estilo' });
    const meta = await CONSTRUCTORAS_PUBLICIDAD.anuncios_meta!(arnes.contextoConstruccion('anuncios_meta'));
    const op = meta.vista.find((b) => b.tipo === 'opciones');
    expect(op?.tipo === 'opciones' && op.pregunta).toBe('¿Cómo prefieres las imágenes de tus anuncios?');
    const google = await CONSTRUCTORAS_PUBLICIDAD.anuncios_google!(arnes.contextoConstruccion('anuncios_google'));
    expect(google.vista.some((b) => b.tipo === 'opciones')).toBe(false);
  }, 90_000);
});
