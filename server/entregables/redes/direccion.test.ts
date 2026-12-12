/**
 * Vuelta de cierre (F6): lo que pide el dueño al rehacer se nota en las imágenes, y la primera versión no es la misma
 * maqueta para todos los negocios.
 */
import { describe, expect, it } from 'vitest';
import { crearArnes } from '../../arnes';
import type { ContextoConstruccion } from '../../tipos';
import { pedidoEsVisual } from './comun';
import { avisoDeCambios, composicionDe, diasIguales, direccionVisual, leerPedidoVisual } from './direccion';
import { estiloDeTexto } from './estilo';
import { textoSinEmojis } from './imagenes';

const OPCIONES = [['tipografia'], ['foto_marco'], ['antes_despues'], ['tip'], ['promocion', 'tipografia'], ['cita'], ['tipografia']];

function ctxDe(o: { nombre: string; giro: string; ciudad: string; version?: number; instruccion?: string | null; anterior?: unknown }): ContextoConstruccion {
  const arnes = crearArnes({ carpeta: 'F6/pruebas', negocio: { nombre: o.nombre, giro: o.giro, ciudad: o.ciudad } });
  return arnes.contextoConstruccion('semana1', {
    version: o.version ?? 1,
    instruccion: o.instruccion ?? null,
    anterior: o.anterior ? { numero: (o.version ?? 2) - 1, contenido: o.anterior, comentarioDueno: o.instruccion ?? null } : null,
  });
}

describe('dirección visual de cada versión', () => {
  it('entiende lo que pide con palabras: color, tono, letra, quitar un color y volver a su marca', () => {
    expect(leerPedidoVisual('Más divertido y en tonos cafés')).toMatchObject({ tono: 'divertido', color: { nombre: 'tonos cafés' } });
    expect(leerPedidoVisual('más elegante y más oscuro')).toMatchObject({ tono: 'elegante', oscuro: true });
    expect(leerPedidoVisual('sin el rojo, algo más sencillo').quitar.map((c) => c.nombre)).toEqual(['tonos rojos']);
    expect(leerPedidoVisual('sin el rojo').color).toBeNull();
    expect(leerPedidoVisual('cambia la letra').otraLetra).toBe(true);
    expect(leerPedidoVisual('regresa a mis colores').volverASuMarca).toBe(true);
    expect(leerPedidoVisual('solo mis colores').volverASuMarca).toBe(false);
    expect(leerPedidoVisual('Hazlo de nuevo con otra propuesta distinta.')).toMatchObject({ color: null, tono: null, oscuro: false, claro: false, otraLetra: false });
  });

  it('a la IA se le dice que lo de colores y fotos ya va en las imágenes (antes escribía "uñas rosas")', () => {
    expect(pedidoEsVisual('Más divertido y en tonos rosas')).toBe(true);
    expect(pedidoEsVisual('sin fotos, solo ilustración')).toBe(true);
    expect(pedidoEsVisual('Más cortas y más cálidas')).toBe(false);
    const ctx = ctxDe({ nombre: 'Huellitas Spa', giro: 'Estética canina', ciudad: 'Guadalajara', version: 2, instruccion: 'Más divertido y en tonos rosas', anterior: { estilo: 'ilustraciones' } });
    expect(avisoDeCambios(direccionVisual(ctx, 'anuncios-meta'))).toMatch(/rosas/);
  });

  it('los emojis no entran a las imágenes (salían como un cuadrito o ≡), los acentos y signos sí', () => {
    expect(textoSinEmojis('¿Tu pastel fue la estrella del día? 🎂')).toBe('¿Tu pastel fue la estrella del día?');
    expect(textoSinEmojis('Nos cuentas → lo hacemos 💚')).toBe('Nos cuentas → lo hacemos');
    expect(textoSinEmojis('¡Ñandú, ánimo! ¿Qué tal?')).toBe('¡Ñandú, ánimo! ¿Qué tal?');
  });

  it('"sin fotos, solo ilustración" es ilustración (antes salía solo color)', () => {
    expect(estiloDeTexto('Sin fotos, solo ilustración')).toBe('ilustraciones');
    expect(estiloDeTexto('sin dibujos, con mis fotos')).toBe('fotos');
    expect(estiloDeTexto('sin fotos')).toBe('colores');
  });

  it('con pedido cambia la imagen: colores, letra y familia; sin pedido, mismos colores y otra composición', () => {
    const v1 = ctxDe({ nombre: 'Dulce Lupita', giro: 'Pastelería', ciudad: 'Puebla' });
    const d1 = direccionVisual(v1, 'semana1');
    expect(d1.kit.colores).toEqual(v1.kit.colores);
    expect(d1.cambios).toEqual([]);
    const comp1 = composicionDe(v1, d1, OPCIONES);
    const contenido1 = { direccion: d1, composicion: comp1 };

    const cafe = ctxDe({ nombre: 'Dulce Lupita', giro: 'Pastelería', ciudad: 'Puebla', version: 2, instruccion: 'Más divertido y en tonos cafés', anterior: contenido1 });
    const d2 = direccionVisual(cafe, 'semana1');
    expect(d2.kit.colores.primario).not.toBe(v1.kit.colores.primario);
    expect(d2.kit.tipografias.titulos).not.toBe(v1.kit.tipografias.titulos);
    expect(d2.familia).toBe('intensa');
    expect(d2.cambios.join(' ')).toMatch(/cafés/);

    // Sin comentario: se recuerdan los cafés que pidió antes y la composición cambia en al menos la mitad de los días.
    const otra = ctxDe({ nombre: 'Dulce Lupita', giro: 'Pastelería', ciudad: 'Puebla', version: 3, instruccion: 'Hazlo de nuevo con otra propuesta distinta.', anterior: { direccion: d2, composicion: composicionDe(cafe, d2, OPCIONES) } });
    const d3 = direccionVisual(otra, 'semana1');
    expect(d3.kit.colores).toEqual(d2.kit.colores);
    expect(d3.familia).not.toBe(d2.familia);
    const comp3 = composicionDe(otra, d3, OPCIONES);
    expect(OPCIONES.length - diasIguales(comp3, composicionDe(cafe, d2, OPCIONES))).toBeGreaterThanOrEqual(4);

    // "Vuelve a mis colores" quita lo pedido.
    const volver = ctxDe({ nombre: 'Dulce Lupita', giro: 'Pastelería', ciudad: 'Puebla', version: 4, instruccion: 'regresa a mis colores de antes', anterior: { direccion: d3 } });
    expect(direccionVisual(volver, 'semana1').kit.colores).toEqual(v1.kit.colores);
  });

  it('si solo elige el estilo de sus imágenes, se queda la misma composición', () => {
    const v1 = ctxDe({ nombre: 'Huellitas Spa', giro: 'Estética canina', ciudad: 'Guadalajara' });
    const d1 = direccionVisual(v1, 'semana1');
    const comp1 = composicionDe(v1, d1, OPCIONES);
    const eligio = { ...ctxDe({ nombre: 'Huellitas Spa', giro: 'Estética canina', ciudad: 'Guadalajara', version: 2, anterior: { direccion: d1, composicion: comp1 } }), opcionElegida: 'estilo_colores' };
    const d2 = direccionVisual(eligio, 'semana1');
    expect(d2.familia).toBe(d1.familia);
    expect(composicionDe(eligio, d2, OPCIONES)).toEqual(comp1);
  });

  it('la primera versión no es la misma maqueta para negocios distintos', () => {
    const negocios = [
      { nombre: 'Dulce Lupita', giro: 'Pastelería', ciudad: 'Puebla' },
      { nombre: 'Barbería El Güero', giro: 'Barbería', ciudad: 'Monterrey' },
      { nombre: 'Ríos Contadores', giro: 'Despacho contable', ciudad: 'Ciudad de México' },
      { nombre: 'Huellitas Spa', giro: 'Estética canina', ciudad: 'Guadalajara' },
    ];
    const comps = negocios.map((n) => {
      const ctx = ctxDe(n);
      return composicionDe(ctx, direccionVisual(ctx, 'semana1'), OPCIONES);
    });
    for (let i = 0; i < comps.length; i++) {
      for (let j = i + 1; j < comps.length; j++) expect(diasIguales(comps[i], comps[j])).toBeLessThan(OPCIONES.length);
    }
    const distintas = new Set(comps.map((c) => c.map((d) => `${d.plantilla}${d.variante}`).join(' ')));
    expect(distintas.size).toBe(negocios.length);
  });
});
