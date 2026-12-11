import { describe, expect, it } from 'vitest';
import type { BloqueVista } from '../../../../shared/contrato';
import { archivosDeBloques, lineasDeBloque, tablaConTabuladores, textoDeBloques } from './texto';

describe('texto de una solución', () => {
  it('arma el texto con título, negocio y cada bloque', () => {
    const bloques: BloqueVista[] = [
      { tipo: 'campos', titulo: 'Tus textos', campos: [{ etiqueta: 'Eslogan', valor: 'Pasteles que cuentan tu historia', copiable: true }] },
      { tipo: 'paleta', colores: [{ nombre: 'Rosa', hex: '#d9467a', uso: 'Botones' }] },
    ];
    const texto = textoDeBloques('Tus textos de marca', bloques, 'Dulce Lupita');
    expect(texto).toContain('Tus textos de marca\nPara Dulce Lupita');
    expect(texto).toContain('Eslogan:\nPasteles que cuentan tu historia');
    expect(texto).toContain('- Rosa: #D9467A (Botones)');
  });

  it('no inventa nada para las vistas que no son texto', () => {
    expect(lineasDeBloque({ tipo: 'sitio', url: '/s/borrador/demo' })).toEqual([]);
    expect(lineasDeBloque({ tipo: 'enlace', texto: 'Tu página', url: '/s/x' })).toEqual(['Tu página']);
  });

  it('escribe las estrellas de cada reseña y su respuesta', () => {
    const lineas = lineasDeBloque({
      tipo: 'resenas',
      resenas: [{ autor: 'Jorge R.', estrellas: 3, texto: 'Llegó tarde.', respuesta: 'Una disculpa.' }],
    });
    expect(lineas).toContain('Jorge R. (★★★☆☆)');
    expect(lineas).toContain('Tu respuesta: Una disculpa.');
  });

  it('deja la tabla lista para pegar en una hoja de cálculo', () => {
    expect(tablaConTabuladores(['Red', 'Qué hacer'], [['Instagram', 'Subir\n2 videos']])).toBe('Red\tQué hacer\nInstagram\tSubir 2 videos');
  });
});

describe('archivos de la vista previa', () => {
  it('junta imágenes sin repetir y con nombre legible', () => {
    const piezas = archivosDeBloques([
      { tipo: 'galeria', imagenes: [{ url: 'data:image/svg+xml,a', alt: 'Logo', pie: 'Fondo claro' }, { url: 'data:image/svg+xml,a', alt: 'Otra vez' }] },
      { tipo: 'qr', imagenUrl: '/f/qr.png', destino: 'https://maps.google.com' },
      { tipo: 'texto', texto: 'Hola' },
    ]);
    expect(piezas).toEqual([
      { url: 'data:image/svg+xml,a', nombre: 'Fondo claro' },
      { url: '/f/qr.png', nombre: 'codigo qr' },
    ]);
  });

  it('de las opciones solo guarda la elegida (o todas si aún no elige)', () => {
    const opciones = (elegida: string | null): BloqueVista => ({
      tipo: 'opciones',
      pregunta: '¿Cuál te gusta?',
      elegida,
      opciones: [
        { id: 'a', titulo: 'Clásico', imagenUrl: '/f/a.png' },
        { id: 'b', titulo: 'Sello', imagenUrl: '/f/b.png' },
      ],
    });
    expect(archivosDeBloques([opciones('b')]).map((p) => p.url)).toEqual(['/f/b.png']);
    expect(archivosDeBloques([opciones(null)]).map((p) => p.url)).toEqual(['/f/a.png', '/f/b.png']);
  });
});
