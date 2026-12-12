import { describe, expect, it } from 'vitest';
import { datosABlob, rutaVigente } from './datos';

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

describe('rutaVigente (H-42)', () => {
  it('ya publicada, enseña la dirección pública en vez del borrador', () => {
    expect(rutaVigente('/s/borrador/ent-abc123', '/s/dulce-lupita')).toBe('/s/dulce-lupita');
    expect(rutaVigente('http://127.0.0.1:5189/s/borrador/ent-abc123', '/s/dulce-lupita')).toBe('/s/dulce-lupita');
    expect(rutaVigente('/l/borrador/ent-xyz', '/l/dulce-lupita')).toBe('/l/dulce-lupita');
  });

  it('sin publicar, o si no es el mismo tipo de página, la deja igual', () => {
    expect(rutaVigente('/s/borrador/ent-abc123', null)).toBe('/s/borrador/ent-abc123');
    expect(rutaVigente('/l/borrador/ent-xyz', '/s/dulce-lupita')).toBe('/l/borrador/ent-xyz');
    expect(rutaVigente('/s/dulce-lupita', '/s/dulce-lupita-2')).toBe('/s/dulce-lupita');
  });
});
