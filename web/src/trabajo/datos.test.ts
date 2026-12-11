import { describe, expect, it } from 'vitest';
import { datosABlob } from './datos';

describe('datosABlob', () => {
  it('decodifica base64 con su tipo', async () => {
    // PNG de 1×1: solo revisamos la firma y el tipo.
    const png =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const blob = datosABlob(png);
    expect(blob.type).toBe('image/png');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(Array.from(bytes.slice(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47]);
  });

  it('decodifica texto escapado (SVG)', async () => {
    const svg = `data:image/svg+xml;charset=utf-8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg"><text>Ñandú</text></svg>')}`;
    const blob = datosABlob(svg);
    expect(blob.type).toBe('image/svg+xml');
    expect(await blob.text()).toContain('Ñandú');
  });

  it('sin tipo usa texto', async () => {
    const blob = datosABlob('data:,Hola%20mundo');
    expect(blob.type).toBe('text/plain');
    expect(await blob.text()).toBe('Hola mundo');
  });
});
