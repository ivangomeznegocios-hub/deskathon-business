/**
 * Carril AH · lo que el servidor publicado gasta por cada pregunta de la interfaz.
 *  - El sondeo y la foto del estado no cargan las piezas de los carriles (una función recién despierta contesta ligera).
 *  - Los archivos /f/… y los recursos los puede guardar la red de Vercel (`s-maxage`); la API nunca se guarda.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';

const cargas = vi.hoisted(() => ({ n: 0 }));
vi.mock('../registro', async (importOriginal) => {
  const real = await importOriginal<typeof import('../registro')>();
  return {
    ...real,
    prepararRegistro: () => {
      cargas.n++;
      return real.prepararRegistro();
    },
  };
});

type App = { request: (ruta: string, opciones?: RequestInit) => Response | Promise<Response> };
let app: App;
let id = '';

const json = (datos: unknown): RequestInit => ({ method: 'POST', headers: { 'content-type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(datos) });

/** Cuántas veces se pidieron las piezas de los carriles durante `hacer`. */
async function cargasDurante(hacer: () => Promise<unknown>): Promise<number> {
  const antes = cargas.n;
  await hacer();
  return cargas.n - antes;
}

beforeAll(async () => {
  Object.assign(process.env, { PIEZAS: 'provisionales', IA_SIMULADA: '1', PAUSA_LLAMADO_MS: '0', PAUSA_SIMULADA_MS: '0', SILENCIO: '1', DATABASE_URL: '', POSTGRES_URL: '', DATOS_LOCALES: '' });
  app = (await import('../app')).app;
  const r = await app.request('/api/negocios', json({ frase: 'Pastelería de prueba en Puebla', enlaces: [] }));
  expect(r.status).toBe(200);
  id = ((await r.json()) as { id: string }).id;
}, 60_000);

describe('preguntar barato', () => {
  it('el sondeo de eventos y la foto del estado no cargan las piezas de los carriles, y no se guardan en ningún lado', async () => {
    let eventos: Response | null = null;
    let estado: Response | null = null;
    expect(await cargasDurante(async () => (eventos = await app.request(`/api/negocios/${id}/eventos?desde=0`)))).toBe(0);
    expect(await cargasDurante(async () => (estado = await app.request(`/api/negocios/${id}`)))).toBe(0);
    expect(eventos!.status).toBe(200);
    expect(estado!.status).toBe(200);
    expect(eventos!.headers.get('cache-control')).toBe('no-store');
    expect(estado!.headers.get('cache-control')).toBe('no-store');
    expect(eventos!.headers.get('access-control-allow-origin')).toBe('*');
  });

  it('lo que cambia algo o necesita a las hormiguitas sí las carga', async () => {
    expect(await cargasDurante(() => Promise.resolve(app.request('/api/salud')))).toBe(1);
    expect(await cargasDurante(() => Promise.resolve(app.request(`/api/negocios/${id}/resumen`, json({}))))).toBe(1);
    expect(await cargasDurante(() => Promise.resolve(app.request(`/api/negocios/${id}/paquete`)))).toBe(1);
  });
});

describe('lo que la red de Vercel puede guardar', () => {
  it('un archivo /f/… se guarda un año en la red (s-maxage) sin cargar las piezas', async () => {
    const forma = new FormData();
    forma.append('archivo', new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])], { type: 'image/png' }), 'captura.png');
    forma.append('nombre', 'captura.png');
    const subida = await app.request(`/api/negocios/${id}/archivos`, { method: 'POST', body: forma });
    expect(subida.status).toBe(200);
    const { url } = (await subida.json()) as { url: string };
    let archivo: Response | null = null;
    expect(await cargasDurante(async () => (archivo = await app.request(url)))).toBe(0);
    expect(archivo!.status).toBe(200);
    expect(archivo!.headers.get('cache-control')).toBe('public, max-age=31536000, s-maxage=31536000, immutable');
    expect(archivo!.headers.get('content-security-policy')).toContain('sandbox');
  });

  it('un archivo que no existe no se guarda', async () => {
    const r = await app.request('/f/no-existe/logo.png');
    expect(r.status).toBe(404);
    expect(r.headers.get('cache-control') ?? '').not.toContain('max-age');
  });

  it('las fuentes y el arte se guardan un día en la red', async () => {
    const r = await app.request('/recursos/fuentes/bebas-neue-400.woff2');
    expect(r.status).toBe(200);
    expect(r.headers.get('cache-control')).toBe('public, max-age=86400, s-maxage=86400');
  });
});
