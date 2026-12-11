/**
 * Pruebas del adaptador del panel de Deska con un `window.deska` falso que anota cada llamada.
 * (Lo que necesita un navegador de verdad — la red de seguridad de enlaces, la landing dentro del panel,
 * la vista de celular — lo cubre `node scripts/panel/recorrido.mjs`.)
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Plataforma } from './index';

type Llamada = [string, ...unknown[]];
const llamadas: Llamada[] = [];
let fallarCon: Record<string, string> = {};

function falla(metodo: string): Promise<never> | null {
  const code = fallarCon[metodo];
  return code ? Promise.reject(Object.assign(new Error(code), { code })) : null;
}

const almacen = new Map<string, unknown>();
const sdkFalso = {
  visible: true,
  ready: () => Promise.resolve({ panel: { name: 'HormigIA' } }),
  openUrl: (url: string) => (llamadas.push(['openUrl', url]), falla('openUrl') ?? Promise.resolve(true)),
  clipboard: { write: (t: string) => (llamadas.push(['clipboard.write', t]), falla('clipboard.write') ?? Promise.resolve(true)) },
  files: { save: (b: Blob, n?: string) => (llamadas.push(['files.save', b, n]), falla('files.save') ?? Promise.resolve(true)) },
  storage: {
    get: (k: string) => (llamadas.push(['storage.get', k]), falla('storage.get') ?? Promise.resolve(almacen.has(k) ? almacen.get(k) : null)),
    set: (k: string, v: unknown) => (llamadas.push(['storage.set', k, v]), falla('storage.set') ?? (almacen.set(k, v), Promise.resolve(true))),
    remove: (k: string) => (llamadas.push(['storage.remove', k]), almacen.delete(k), Promise.resolve(true)),
  },
  embed: {
    attach: (el: unknown, url: string) => {
      llamadas.push(['embed.attach', el, url]);
      return falla('embed.attach') ?? Promise.resolve({ remove: () => llamadas.push(['embed.remove']) });
    },
  },
  setTitle: (t: string) => (llamadas.push(['setTitle', t]), Promise.resolve(true)),
  on: (evento: string) => (llamadas.push(['on', evento]), () => undefined),
};

const nada = () => undefined;
const elementoFalso = () => ({ style: {}, setAttribute: nada, appendChild: nada, addEventListener: nada, remove: nada, append: nada, replaceChildren: nada });

let panel: Plataforma;
let clasificarEnlace: (url: string) => unknown;

beforeAll(async () => {
  Object.assign(globalThis, {
    deska: sdkFalso,
    window: { addEventListener: nada },
    document: {
      visibilityState: 'visible',
      baseURI: 'http://panel.local/index.html',
      head: { appendChild: nada },
      body: { appendChild: nada },
      documentElement: { classList: { toggle: nada } },
      createElement: elementoFalso,
      addEventListener: nada,
      removeEventListener: nada,
    },
  });
  const modulo = await import('./deska');
  clasificarEnlace = modulo.clasificarEnlace;
  panel = modulo.crearPanel('https://api.deskant.mx');
});

afterEach(() => {
  llamadas.length = 0;
  fallarCon = {};
  vi.useRealTimers();
});

const hubo = (metodo: string) => llamadas.filter((l) => l[0] === metodo);

describe('enlaces', () => {
  it('clasifica qué se abre en el navegador, qué se muestra aquí y qué no', () => {
    expect(clasificarEnlace('https://wa.me/5212221234567')).toEqual({ tipo: 'web', url: 'https://wa.me/5212221234567' });
    expect(clasificarEnlace('http://dulcelupita.mx/menu')).toEqual({ tipo: 'web', url: 'https://dulcelupita.mx/menu' });
    expect(clasificarEnlace('./demo/landing.html')).toEqual({ tipo: 'paquete', url: './demo/landing.html' });
    expect(clasificarEnlace('data:image/svg+xml,abc')).toEqual({ tipo: 'imagen', url: 'data:image/svg+xml,abc' });
    expect(clasificarEnlace('blob:http://panel.local/123')).toMatchObject({ tipo: 'imagen' });
    expect(clasificarEnlace('data:text/plain,hola')).toEqual({ tipo: 'archivo', url: 'data:text/plain,hola' });
    expect(clasificarEnlace('mailto:hola@ejemplo.mx')).toBeNull();
    expect(clasificarEnlace('javascript:alert(1)')).toBeNull();
    expect(clasificarEnlace('https://usuario:clave@ejemplo.mx')).toBeNull();
    expect(clasificarEnlace(`https://ejemplo.mx/${'a'.repeat(2100)}`)).toBeNull();
    expect(clasificarEnlace('   ')).toBeNull();
    expect(clasificarEnlace('/f/abc/logo.png')).toBeNull();
  });

  it('abre los enlaces con deska.openUrl, pasando http a https', () => {
    panel.abrirEnlace('https://www.instagram.com/dulcelupita.demo');
    panel.abrirEnlace('http://dulcelupita.mx');
    expect(hubo('openUrl').map((l) => l[1])).toEqual(['https://www.instagram.com/dulcelupita.demo', 'https://dulcelupita.mx/']);
  });

  it('un archivo propio que no es imagen (un PDF que subió el dueño) se guarda en vez de mostrarse', async () => {
    const pdf = new File(['%PDF-1.4'], 'menu.pdf', { type: 'application/pdf' });
    const url = URL.createObjectURL(pdf);
    panel.abrirEnlace(url);
    panel.abrirEnlace('data:text/plain;charset=utf-8,hola');
    await new Promise((ok) => setTimeout(ok, 0));
    const guardados = hubo('files.save');
    expect(guardados.map((l) => l[2])).toEqual(['menu.pdf', 'archivo.txt']);
    expect(guardados[0][1]).toBe(pdf);
    expect(hubo('openUrl')).toEqual([]);
    URL.revokeObjectURL(url);
  });

  it('si la persona dice que no, no truena', async () => {
    fallarCon = { openUrl: 'declined' };
    expect(() => panel.abrirEnlace('https://ejemplo.mx')).not.toThrow();
    await new Promise((ok) => setTimeout(ok, 0));
  });
});

describe('archivos y portapapeles', () => {
  it('guarda con deska.files.save', async () => {
    const blob = new Blob(['hola'], { type: 'text/plain' });
    await panel.guardarArchivo(blob, 'leeme.txt');
    expect(hubo('files.save')).toEqual([['files.save', blob, 'leeme.txt']]);
  });

  it('explica en palabras simples por qué no se guardó', async () => {
    fallarCon = { 'files.save': 'not_focused' };
    await expect(panel.guardarArchivo(new Blob(['x']), 'x.txt')).rejects.toThrow('Haz clic dentro de esta ventana');
    fallarCon = { 'files.save': 'too_large' };
    await expect(panel.guardarArchivo(new Blob(['x']), 'x.txt')).rejects.toThrow('pesa demasiado');
    fallarCon = { 'files.save': 'host_error' };
    await expect(panel.guardarArchivo(new Blob(['x']), 'x.txt')).rejects.toThrow('No se pudo guardar');
  });

  it('copia con deska.clipboard.write y devuelve false si no se pudo', async () => {
    expect(await panel.copiar('#EC4899')).toBe(true);
    expect(hubo('clipboard.write')).toEqual([['clipboard.write', '#EC4899']]);
    fallarCon = { 'clipboard.write': 'not_focused' };
    expect(await panel.copiar('#EC4899')).toBe(false);
  });

  it('no intenta copiar más de 64 KB (Deska no lo acepta)', async () => {
    llamadas.length = 0;
    expect(await panel.copiar('a'.repeat(65 * 1024))).toBe(false);
    expect(hubo('clipboard.write')).toHaveLength(0);
  });
});

describe('memoria', () => {
  it('guarda, lee y borra con deska.storage', async () => {
    await panel.guardar('negocio', 'neg-123');
    expect(await panel.leer('negocio')).toBe('neg-123');
    await panel.guardar('negocio', null);
    expect(hubo('storage.remove')).toEqual([['storage.remove', 'negocio']]);
    expect(await panel.leer('negocio')).toBeNull();
  });

  it('si Deska no deja guardar, lo recuerda mientras el panel siga abierto', async () => {
    fallarCon = { 'storage.set': 'storage_full', 'storage.get': 'host_error' };
    await panel.guardar('tranquilo', '1');
    expect(await panel.leer('tranquilo')).toBe('1');
  });
});

describe('vista previa incrustada', () => {
  it('usa deska.embed.attach solo para el host del servidor y la quita al cerrar', async () => {
    const contenedor = elementoFalso() as unknown as HTMLElement;
    const quitar = panel.incrustar(contenedor, 'https://api.deskant.mx/s/borrador/abc');
    expect(typeof quitar).toBe('function');
    expect(hubo('embed.attach')).toEqual([['embed.attach', contenedor, 'https://api.deskant.mx/s/borrador/abc']]);
    await new Promise((ok) => setTimeout(ok, 0));
    quitar?.();
    await new Promise((ok) => setTimeout(ok, 0));
    expect(hubo('embed.remove')).toHaveLength(1);
  });

  it('devuelve null para otros sitios o imágenes (la interfaz muestra su respaldo)', () => {
    const contenedor = elementoFalso() as unknown as HTMLElement;
    expect(panel.incrustar(contenedor, 'https://otro-sitio.mx/')).toBeNull();
    expect(panel.incrustar(contenedor, 'data:image/png;base64,AAAA')).toBeNull();
    expect(hubo('embed.attach')).toHaveLength(0);
  });
});

describe('visibilidad y título', () => {
  it('sigue a deska.visible', () => {
    expect(panel.visible()).toBe(true);
    sdkFalso.visible = false;
    expect(panel.visible()).toBe(false);
    sdkFalso.visible = true;
  });

  it('pone el título en Deska, corto y sin saturarlo', async () => {
    vi.useFakeTimers();
    panel.ponerTitulo?.('Dulce Lupita · 40/100');
    panel.ponerTitulo?.('Dulce Lupita · 64/100');
    panel.ponerTitulo?.(`Un nombre larguísimo ${'x'.repeat(80)}`);
    await vi.advanceTimersByTimeAsync(400);
    const titulos = hubo('setTitle').map((l) => String(l[1]));
    expect(titulos).toHaveLength(1);
    expect(Array.from(titulos[0] ?? '').length).toBeLessThanOrEqual(60);
    expect(titulos[0]?.endsWith('…')).toBe(true);
  });
});
