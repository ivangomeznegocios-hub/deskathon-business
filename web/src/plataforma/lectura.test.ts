import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { datosABlob, instalarLecturaLocal } from './lectura';

const bytes = async (b: Blob | null) => Array.from(new Uint8Array(await b!.arrayBuffer()));

describe('datosABlob', () => {
  it('lee texto con %XX como UTF-8', async () => {
    const b = datosABlob(`data:text/plain;charset=utf-8,${encodeURIComponent('Hola mamá #1')}`);
    expect(b?.type).toBe('text/plain;charset=utf-8');
    expect(await b!.text()).toBe('Hola mamá #1');
  });

  it('lee base64', async () => {
    const b = datosABlob('data:image/png;base64,iVBORw0KGgo=');
    expect(b?.type).toBe('image/png');
    expect(await bytes(b)).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  });

  it('sin tipo es texto, y lo que va después de # no cuenta', async () => {
    const b = datosABlob('data:,Hola#fragmento');
    expect(b?.type).toBe('text/plain');
    expect(await b!.text()).toBe('Hola');
  });

  it('un SVG hecho con encodeURIComponent sale idéntico', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><text fill="#F59E0B">Ñandú</text></svg>';
    const b = datosABlob(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
    expect(await b!.text()).toBe(svg);
  });

  it('lo mal formado da null', () => {
    expect(datosABlob('data:sin-coma')).toBeNull();
    expect(datosABlob('data:;base64,@@@')).toBeNull();
    expect(datosABlob('https://ejemplo.mx/a.png')).toBeNull();
  });
});

describe('instalarLecturaLocal', () => {
  const fetchOriginal = globalThis.fetch;
  const red = vi.fn(async () => new Response('de la red'));

  beforeAll(() => {
    globalThis.fetch = red as unknown as typeof fetch;
    instalarLecturaLocal();
    instalarLecturaLocal(); // dos veces no envuelve dos veces
  });

  afterAll(() => {
    globalThis.fetch = fetchOriginal;
  });

  it('data: se contesta sin red', async () => {
    red.mockClear();
    const r = await fetch('data:text/plain;charset=utf-8,LEEME');
    expect(r.ok).toBe(true);
    expect(await r.text()).toBe('LEEME');
    expect(red).not.toHaveBeenCalled();
  });

  it('un blob: creado aquí se lee sin red; ya soltado, va a la red', async () => {
    red.mockClear();
    const url = URL.createObjectURL(new Blob(['foto'], { type: 'image/jpeg' }));
    const r = await fetch(url);
    expect((await r.blob()).type).toBe('image/jpeg');
    expect(red).not.toHaveBeenCalled();
    URL.revokeObjectURL(url);
    await fetch(url);
    expect(red).toHaveBeenCalledTimes(1);
  });

  it('lo demás pasa directo al fetch original, con sus opciones', async () => {
    red.mockClear();
    const opciones = { method: 'POST', body: '{}' };
    await fetch('https://api.deskant.mx/api/sesiones', opciones);
    expect(red).toHaveBeenCalledWith('https://api.deskant.mx/api/sesiones', opciones);
    await fetch('data:text/plain,x', { method: 'POST' });
    expect(red).toHaveBeenCalledTimes(2);
  });

  it('data: mal formado falla como fallaría el navegador', async () => {
    await expect(fetch('data:;base64,@@@')).rejects.toThrow(TypeError);
  });
});
