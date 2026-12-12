/**
 * Recorrido de punta a punta contra el SERVIDOR DE VERDAD (la app de Hono, la base de datos en memoria, la
 * fila de trabajos y la orquesta), con las piezas provisionales y la IA simulada: sin red y sin costo.
 *
 *   frase → plática → llamado → túneles → revisión → soluciones → visto bueno → publicación → resumen
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ArchivoRef, EstadoNegocio, Evento, Paquete } from '../shared/contrato';
import { aplicarEventos, estadoVacio } from '../shared/reductor';

type App = { request: (ruta: string, opciones?: RequestInit) => Response | Promise<Response> };
let app: App;

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function pedir<T>(ruta: string, cuerpo?: unknown): Promise<{ estado: number; dato: T }> {
  const r = await app.request(ruta, cuerpo === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(cuerpo) });
  return { estado: r.status, dato: (await r.json()) as T };
}

async function foto(id: string): Promise<EstadoNegocio> {
  const { estado, dato } = await pedir<EstadoNegocio>(`/api/negocios/${id}`);
  expect(estado).toBe(200);
  return dato;
}

function resumir(e: EstadoNegocio): string {
  const camaras = e.camaras.map((c) => `${c.clave}:${c.estado}`).join(' ');
  const hilo = e.mensajes.filter((m) => m.hilo === 'gerenta').slice(-1)[0];
  return `etapa=${e.negocio.etapa} · último de gerenta=${hilo ? `${hilo.autor}: ${hilo.texto.slice(0, 50)}` : '—'} · ${camaras}`;
}

async function hasta(id: string, condicion: (e: EstadoNegocio) => boolean, tope = 20_000): Promise<EstadoNegocio> {
  const inicio = Date.now();
  for (;;) {
    const estado = await foto(id);
    if (condicion(estado)) return estado;
    if (Date.now() - inicio > tope) throw new Error(`No se cumplió la condición. ${resumir(estado)}`);
    await esperar(15);
  }
}

async function todosLosEventos(id: string): Promise<Evento[]> {
  const todos: Evento[] = [];
  for (let desde = 0; ; ) {
    const { dato } = await pedir<{ eventos: Evento[] }>(`/api/negocios/${id}/eventos?desde=${desde}`);
    if (dato.eventos.length === 0) return todos;
    todos.push(...dato.eventos);
    desde = dato.eventos[dato.eventos.length - 1].id;
  }
}

beforeAll(async () => {
  Object.assign(process.env, { PIEZAS: 'provisionales', IA_SIMULADA: '1', PAUSA_LLAMADO_MS: '0', PAUSA_SIMULADA_MS: '0', SILENCIO: '1', DATABASE_URL: '', POSTGRES_URL: '', DATOS_LOCALES: '' });
  app = (await import('../server/app')).app;
}, 60_000);

describe('servidor · recorrido completo', () => {
  it('reporta su salud', async () => {
    const { estado, dato } = await pedir<{ ok: boolean; ia: string; datos: string }>('/api/salud');
    expect(estado).toBe(200);
    expect(dato).toMatchObject({ ok: true, ia: 'simulada', datos: 'local' });
  });

  it('contesta en español llano cuando algo no cuadra', async () => {
    const sinFrase = await pedir<{ error: { codigo: string; mensaje: string } }>('/api/negocios', { frase: ' ' });
    expect(sinFrase.estado).toBe(400);
    expect(sinFrase.dato.error.codigo).toBe('falta_frase');
    const noExiste = await pedir<{ error: { codigo: string } }>('/api/negocios/noexiste12345');
    expect(noExiste.estado).toBe(404);
    expect(noExiste.dato.error.codigo).toBe('no_existe');
    const roto = await app.request('/api/negocios', { method: 'POST', body: '{esto no es json' });
    expect(roto.status).toBe(400);
    const preflight = await app.request('/api/negocios', { method: 'OPTIONS' });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-origin')).toBe('*');
  });

  it('llega de la frase al resumen, publica solo con permiso y la calificación sube', async () => {
    const creado = await pedir<{ id: string; estado: EstadoNegocio }>('/api/negocios', {
      frase: 'Vendo pasteles para bodas, se llama Dulce Lupita',
      enlaces: ['instagram.com/dulcelupita.pasteles'],
    });
    expect(creado.estado).toBe(200);
    const id = creado.dato.id;
    expect(id.length).toBeGreaterThanOrEqual(20);
    expect(creado.dato.estado.negocio.etapa).toBe('platica');
    expect(creado.dato.estado.activos).toHaveLength(1);
    expect(creado.dato.estado.activos[0]).toMatchObject({ tipo: 'instagram', confirmado: 'si', origen: 'dueno' });

    // La Gerenta pregunta de una en una; el dueño contesta con los botones.
    let respondidas = 0;
    for (;;) {
      const e = await hasta(id, (x) => {
        if (x.negocio.etapa !== 'platica') return true;
        const ultimo = x.mensajes.filter((m) => m.hilo === 'gerenta').slice(-1)[0];
        return !!ultimo && ultimo.autor !== 'dueno' && (ultimo.botones?.length ?? 0) > 0;
      });
      if (e.negocio.etapa !== 'platica') break;
      const ultimo = e.mensajes.filter((m) => m.hilo === 'gerenta').slice(-1)[0];
      const enviado = await pedir<{ mensaje: { id: string } }>(`/api/negocios/${id}/mensajes`, { hilo: 'gerenta', texto: ultimo.botones![0].texto });
      expect(enviado.estado).toBe(200);
      expect(enviado.dato.mensaje.id).toBeTruthy();
      respondidas++;
      expect(respondidas).toBeLessThan(12);
    }
    expect(respondidas).toBeGreaterThanOrEqual(3);

    // El llamado: cuatro ramas entran, Publicidad se queda con su porqué.
    const trabajando = await hasta(id, (e) => e.negocio.etapa === 'trabajando' && e.camaras.length > 0);
    expect(trabajando.negocio.nombre).toBe('Dulce Lupita');
    expect(trabajando.negocio.slug).toBe('dulce-lupita');
    expect(trabajando.hormigas.find((h) => h.clave === 'publicidad')?.activada).toBe(false);
    expect(trabajando.hormigas.filter((h) => h.activada && h.clave !== 'gerenta')).toHaveLength(4);

    // Revisión completa: hay "Antes" y todo hallazgo trae evidencia.
    const revisado = await hasta(id, (e) => e.puntaje.antes != null);
    expect(revisado.hallazgos.length).toBeGreaterThan(10);
    expect(revisado.hallazgos.every((h) => h.evidencias.length > 0)).toBe(true);

    // Las soluciones quedan esperando el visto bueno; nada se publicó solo.
    const listo = await hasta(id, (e) => e.entregables.length > 8 && e.camaras.every((c) => c.estado === 'esperando_visto_bueno' || c.estado === 'semaforo' || c.estado === 'omitido'), 40_000);
    expect(listo.entregables.every((e) => e.estado === 'listo')).toBe(true);
    expect(listo.entregables.every((e) => e.publicadoUrl === null)).toBe(true);
    expect(listo.guia?.destino?.tipo).toBe('hormiga');
    const landing = listo.entregables.find((e) => e.tipo === 'landing')!;
    expect(landing.salidas.conectar).toBe('publicar');
    expect((await app.request('/s/dulce-lupita')).status).toBe(404);

    // "Hazlo de nuevo" crea otra versión sin detener lo demás.
    const logo = listo.entregables.find((e) => e.tipo === 'logo')!;
    expect((await pedir(`/api/negocios/${id}/entregables/${logo.id}/accion`, { accion: 'hazlo_de_nuevo', comentario: 'Más sencillo, por favor' })).estado).toBe(200);
    const rehecho = await hasta(id, (e) => {
      const l = e.entregables.find((x) => x.id === logo.id)!;
      return l.estado === 'listo' && l.version === 2;
    });
    expect(rehecho.entregables.find((x) => x.id === logo.id)?.version).toBe(2);

    // El dueño aprueba todo; la landing además se publica.
    for (const e of rehecho.entregables) {
      const r = await pedir(`/api/negocios/${id}/entregables/${e.id}/accion`, { accion: e.tipo === 'landing' ? 'publicar' : 'me_gusta' });
      expect(r.estado).toBe(200);
    }
    const final = await hasta(id, (e) => e.negocio.etapa === 'resumen' && e.cierre != null);
    expect(final.entregables.find((e) => e.tipo === 'landing')?.publicadoUrl).toBe('/s/dulce-lupita');
    expect(final.puntaje.ahora as number).toBeGreaterThan(final.puntaje.antes as number);
    expect(final.guia?.destino).toEqual({ tipo: 'resumen' });

    // Los eventos solos reconstruyen la misma foto (el reductor es fiel) y vienen sin huecos.
    const eventos = await todosLosEventos(id);
    expect(eventos.map((e) => e.id)).toEqual(eventos.map((_, i) => i + 1));
    expect(eventos[eventos.length - 1].id).toBe(final.ultimoEvento);
    const reconstruido = aplicarEventos(estadoVacio(creado.dato.estado.negocio), eventos);
    expect(reconstruido.camaras).toEqual(final.camaras);
    expect(reconstruido.puntaje).toEqual(final.puntaje);
    expect(reconstruido.entregables).toEqual(final.entregables);
    expect(reconstruido.mensajes).toEqual(final.mensajes);

    // El paquete para "Descargar todo" responde con la forma del contrato.
    const paquete = await pedir<Paquete>(`/api/negocios/${id}/paquete`);
    expect(paquete.estado).toBe(200);
    expect(paquete.dato.nombre).toBe('dulce-lupita-deskant');
    expect(Array.isArray(paquete.dato.archivos)).toBe(true);
  }, 90_000);

  it('recibe una foto del dueño y la sirve en su dirección', async () => {
    const { dato } = await pedir<{ id: string }>('/api/negocios', { frase: 'Arreglo bicicletas en Puebla' });
    const forma = new FormData();
    const pixeles = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);
    forma.append('archivo', new File([pixeles], 'mi logo.png', { type: 'image/png' }));
    forma.append('nombre', 'mi logo.png');
    const subida = await app.request(`/api/negocios/${dato.id}/archivos`, { method: 'POST', body: forma });
    expect(subida.status).toBe(200);
    const ref = (await subida.json()) as ArchivoRef;
    expect(ref.url.startsWith('/f/')).toBe(true);
    expect(ref.mime).toBe('image/png');
    const leido = await app.request(ref.url);
    expect(leido.status).toBe(200);
    expect(leido.headers.get('content-type')).toBe('image/png');
    expect(new Uint8Array(await leido.arrayBuffer())).toEqual(pixeles);

    const malo = new FormData();
    malo.append('archivo', new File(['<script>alert(1)</script>'], 'pagina.html', { type: 'text/html' }));
    expect((await app.request(`/api/negocios/${dato.id}/archivos`, { method: 'POST', body: malo })).status).toBe(415);
  });

  it('el primer mensaje del dueño no repite los enlaces que ya escribió en su frase', async () => {
    const frase = 'Tengo una panadería, se llama Rosetta. Mi página es https://www.panaderiarosetta.mx/ y también panaderiarosetta.com.';
    const { dato } = await pedir<{ id: string; estado: EstadoNegocio }>('/api/negocios', { frase, enlaces: ['instagram.com/panaderiarosetta'] });
    const primero = dato.estado.mensajes.find((m) => m.autor === 'dueno');
    // Lo escrito en la frase no se repite; lo que llegó aparte sí se agrega.
    expect(primero?.texto).toBe(`${frase}\nhttps://instagram.com/panaderiarosetta`);
    expect(dato.estado.activos.map((a) => a.url)).toEqual(
      expect.arrayContaining(['https://instagram.com/panaderiarosetta', 'https://www.panaderiarosetta.mx/', 'https://panaderiarosetta.com/']),
    );
  });
});
