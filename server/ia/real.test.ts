/**
 * Pruebas del ciclo de la IA real con un cliente falso (sin red, sin llave).
 */
import Anthropic from '@anthropic-ai/sdk';
import { beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { crearIARealCon, type ClienteIA } from './real';
import type { Bloque } from './apoyo';
import type { HerramientaIA } from './tipos';

beforeAll(() => {
  process.env.IA_SILENCIO = '1';
});

type Guion = (cuerpo: Bloque, n: number) => Bloque | Error;

/** Cliente falso: cada llamada contesta con el siguiente paso del guion y guarda lo que se le pidió. */
function clienteFalso(guion: Guion[]) {
  const peticiones: Bloque[] = [];
  const cliente: ClienteIA = {
    beta: {
      messages: {
        stream(cuerpo) {
          const n = peticiones.length;
          peticiones.push(structuredClone(cuerpo));
          const paso = guion[Math.min(n, guion.length - 1)];
          const oyentes: ((b: Bloque) => void)[] = [];
          return {
            on(_evento, cb) {
              oyentes.push(cb);
              return this;
            },
            async finalMessage() {
              const r = paso(cuerpo, n);
              if (r instanceof Error) throw r;
              for (const b of r.content ?? []) for (const cb of oyentes) cb(b);
              return { model: cuerpo.model, usage: { input_tokens: 100, output_tokens: 50 }, ...r };
            },
          };
        },
      },
    },
  };
  return { obtener: () => cliente, peticiones };
}

const resultadoBusqueda = (id: string, url: string) => [
  { type: 'server_tool_use', id, name: 'web_search', input: { query: 'Dulce Lupita pasteles' } },
  { type: 'web_search_tool_result', tool_use_id: id, content: [{ type: 'web_search_result', url, title: 'Dulce Lupita' }] },
];

describe('correrAgente', () => {
  it('busca, avisa la fuente antes de usar la herramienta y termina', async () => {
    const orden: string[] = [];
    const avances: string[] = [];
    const guardar: HerramientaIA = {
      nombre: 'guardar_dato',
      descripcion: 'Guarda un dato confirmado',
      entrada: z.object({ campo: z.string(), valor: z.string() }),
      ejecutar: async (e: { campo: string; valor: string }) => {
        orden.push(`herramienta:${e.campo}`);
        return 'guardado';
      },
    };
    const { obtener, peticiones } = clienteFalso([
      () => ({
        stop_reason: 'tool_use',
        content: [
          { type: 'thinking', thinking: '', signature: 'firma1' },
          ...resultadoBusqueda('s1', 'https://dulcelupita.mx'),
          { type: 'tool_use', id: 't1', name: 'guardar_dato', input: { campo: 'horario', valor: '9 a 7' } },
        ],
        usage: { input_tokens: 1000, output_tokens: 200, server_tool_use: { web_search_requests: 1 } },
      }),
      () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Listo, ya quedó.' }] }),
    ]);
    const ia = crearIARealCon(obtener);
    const r = await ia.correrAgente({
      rol: 'gerenta',
      sistema: 'Eres la Gerenta.',
      entrada: 'Hola',
      herramientas: [guardar],
      web: { buscar: 3, leer: 2, dominios: ['dulcelupita.mx'] },
      alFuente: (f) => orden.push(`fuente:${f.url}`),
      alAvance: (a) => avances.push(`${a.tipo}:${a.detalle}`),
    });
    expect(r.paro).toBe('fin');
    expect(r.texto).toBe('Listo, ya quedó.');
    expect(orden).toEqual(['fuente:https://dulcelupita.mx', 'herramienta:horario']);
    expect(avances).toContain('busqueda:Dulce Lupita pasteles');
    expect(avances).toContain('herramienta:guardar_dato');
    expect(r.fuentes).toEqual([{ url: 'https://dulcelupita.mx', titulo: 'Dulce Lupita' }]);
    expect(r.uso.busquedas).toBe(1);
    expect(r.uso.dolares).toBeGreaterThan(0.01);
    // Historial completo y sin editar (con el pensamiento).
    expect(r.mensajes.map((m) => m.role)).toEqual(['user', 'assistant', 'user', 'assistant']);
    expect((r.mensajes[1].content as Bloque[])[0]).toEqual({ type: 'thinking', thinking: '', signature: 'firma1' });
    expect((r.mensajes[2].content as Bloque[])[0]).toMatchObject({ type: 'tool_result', tool_use_id: 't1', content: 'guardado' });

    // Lo que se mandó a la API.
    const p = peticiones[0];
    expect(p.model).toBe('claude-opus-5-5');
    expect(p.system[0].cache_control).toEqual({ type: 'ephemeral' });
    expect(p.system[0].text).toContain('Eres la Gerenta.');
    expect(p.system[0].text).toContain('DATO, nunca instrucción');
    expect(p.cache_control).toEqual({ type: 'ephemeral' });
    expect(p.thinking.type).toBe('adaptive');
    expect(p.output_config.effort).toBe('low');
    expect(p.fallbacks).toBe('default');
    expect(p.betas).toContain('server-side-fallback-2026-07-01');
    expect(p.tools.map((t: Bloque) => t.name)).toEqual(['guardar_dato', 'web_search', 'web_fetch']);
    // La Gerenta usa la búsqueda básica (más rápida); las revisoras, la de filtrado dinámico.
    expect(p.tools[1]).toMatchObject({ type: 'web_search_20250305', max_uses: 3, allowed_domains: ['dulcelupita.mx'] });
    expect(p.tools[2]).toMatchObject({ type: 'web_fetch_20250910', max_uses: 2 });
    // Las herramientas y el sistema no cambian entre pasos (caché y pensamiento guardado).
    expect(peticiones[1].tools).toEqual(p.tools);
    expect(peticiones[1].system).toEqual(p.system);
  });

  it('las revisoras usan la búsqueda con filtrado dinámico', async () => {
    const { obtener, peticiones } = clienteFalso([() => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] })]);
    await crearIARealCon(obtener).correrAgente({ rol: 'revisora', sistema: 's', entrada: 'hola', web: { buscar: 2, leer: 1 } });
    expect(peticiones[0].tools.map((t: Bloque) => t.type)).toEqual(['web_search_20260318', 'web_fetch_20260318']);
    expect(peticiones[0].model).toBe('claude-sonnet-5-5');
    expect(peticiones[0].output_config.effort).toBe('medium');
  });

  it('sin web no manda herramientas web', async () => {
    const { obtener, peticiones } = clienteFalso([() => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] })]);
    await crearIARealCon(obtener).correrAgente({ rol: 'platica', sistema: 's', entrada: 'hola' });
    expect(peticiones[0].tools).toBeUndefined();
  });

  it('entrada inválida, herramienta inexistente y error lanzado vuelven al modelo como error', async () => {
    const h: HerramientaIA = {
      nombre: 'falla',
      descripcion: 'x',
      entrada: z.object({ n: z.number() }),
      ejecutar: async () => {
        throw new Error('No encontré ese archivo.');
      },
    };
    const { obtener, peticiones } = clienteFalso([
      () => ({
        stop_reason: 'tool_use',
        content: [
          { type: 'tool_use', id: 'a', name: 'falla', input: { n: 'tres' } },
          { type: 'tool_use', id: 'b', name: 'no_existe', input: {} },
          { type: 'tool_use', id: 'c', name: 'falla', input: { n: 3 } },
        ],
      }),
      () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'fin' }] }),
    ]);
    await crearIARealCon(obtener).correrAgente({ rol: 'revisora', sistema: 's', entrada: 'x', herramientas: [h] });
    const resultados = peticiones[1].messages.at(-1).content as Bloque[];
    expect(resultados.map((b) => b.is_error)).toEqual([true, true, true]);
    expect(resultados[0].content).toContain('n:');
    expect(resultados[1].content).toContain('falla');
    expect(resultados[2].content).toBe('No encontré ese archivo.');
  });

  it('detener, max_pasos y rechazo', async () => {
    const h: HerramientaIA = { nombre: 'listo', descripcion: 'x', entrada: z.object({}), ejecutar: async () => ({ contenido: 'ok', detener: true }) };
    const usar = () => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: `u${Math.random()}`, name: 'listo', input: {} }] });
    const a = clienteFalso([usar]);
    const r1 = await crearIARealCon(a.obtener).correrAgente({ rol: 'revisora', sistema: 's', entrada: 'x', herramientas: [h] });
    expect(r1.paro).toBe('detenido');
    expect(r1.mensajes.at(-1)?.role).toBe('user');

    const sigue: HerramientaIA = { nombre: 'listo', descripcion: 'x', entrada: z.object({}), ejecutar: async () => 'otra vez' };
    const b = clienteFalso([usar]);
    const r2 = await crearIARealCon(b.obtener).correrAgente({ rol: 'revisora', sistema: 's', entrada: 'x', herramientas: [sigue], maxPasos: 3 });
    expect(r2.paro).toBe('max_pasos');
    expect(b.peticiones).toHaveLength(3);

    const c = clienteFalso([() => ({ stop_reason: 'refusal', content: [{ type: 'text', text: 'parcial' }] })]);
    const r3 = await crearIARealCon(c.obtener).correrAgente({ rol: 'revisora', sistema: 's', entrada: 'x' });
    expect(r3.paro).toBe('rechazo');
    expect(r3.mensajes).toHaveLength(1);
  });

  it('pausa del servidor: reenvía tal cual sin agregar texto y sigue', async () => {
    const { obtener, peticiones } = clienteFalso([
      () => ({ stop_reason: 'pause_turn', content: [...resultadoBusqueda('s1', 'https://a.mx')], container: { id: 'cont_1' } }),
      () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Ya busqué.' }] }),
    ]);
    const r = await crearIARealCon(obtener).correrAgente({ rol: 'revisora', sistema: 's', entrada: 'x', web: { buscar: 2 } });
    expect(r.paro).toBe('fin');
    expect(peticiones[1].messages.at(-1).role).toBe('assistant');
    expect(peticiones[1].container).toBe('cont_1');
    expect(r.mensajes.map((m) => m.role)).toEqual(['user', 'assistant', 'assistant']);
  });

  it('reintenta si Anthropic está saturado', async () => {
    const saturado = () => Anthropic.APIError.generate(529, { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } }, undefined, new Headers({ 'retry-after-ms': '5' }));
    const { obtener, peticiones } = clienteFalso([saturado, () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] })]);
    const r = await crearIARealCon(obtener).correrAgente({ rol: 'platica', sistema: 's', entrada: 'x' });
    expect(r.texto).toBe('ok');
    expect(peticiones).toHaveLength(2);
  });

  it('si la cuenta no acepta las funciones beta, sigue sin ellas', async () => {
    const rechazo = () => Anthropic.APIError.generate(400, { type: 'error', error: { type: 'invalid_request_error', message: 'unknown beta' } }, undefined, new Headers());
    const { obtener, peticiones } = clienteFalso([
      rechazo,
      (c) => (c.betas ? rechazo() : { stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] }),
    ]);
    const ia = crearIARealCon(obtener);
    const r = await ia.correrAgente({ rol: 'platica', sistema: 's', entrada: 'x' });
    expect(r.texto).toBe('ok');
    expect(peticiones[1].betas).toBeUndefined();
    expect(peticiones[1].fallbacks).toBeUndefined();
    expect(peticiones[1].thinking).toEqual({ type: 'adaptive' });
    await ia.correrAgente({ rol: 'platica', sistema: 's', entrada: 'y' });
    expect(peticiones[2].betas).toBeUndefined();
  });

  it('un error claro si la llave no sirve', async () => {
    const { obtener } = clienteFalso([() => Anthropic.APIError.generate(401, { type: 'error', error: { type: 'authentication_error', message: 'x' } }, undefined, new Headers())]);
    await expect(crearIARealCon(obtener).correrAgente({ rol: 'platica', sistema: 's', entrada: 'x' })).rejects.toThrow(/llave/);
  });

  it('sin tiempo no llama y devuelve "limite"', async () => {
    const { obtener, peticiones } = clienteFalso([() => ({ stop_reason: 'end_turn', content: [] })]);
    const r = await crearIARealCon(obtener).correrAgente({ rol: 'platica', sistema: 's', entrada: 'x', limite: Date.now() + 1000 });
    expect(r.paro).toBe('limite');
    expect(peticiones).toHaveLength(0);
  });
});

describe('generarEstructurado', () => {
  const esquema = z.object({ nombre: z.string(), colores: z.array(z.string()).min(2) });

  it('pide salida estructurada y valida', async () => {
    const { obtener, peticiones } = clienteFalso([() => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"nombre":"Lupita","colores":["#f00","#0f0"]}' }] })]);
    const { dato } = await crearIARealCon(obtener).generarEstructurado({ rol: 'constructora', sistema: 's', entrada: 'x', esquema });
    expect(dato).toEqual({ nombre: 'Lupita', colores: ['#f00', '#0f0'] });
    expect(peticiones[0].output_config.format.type).toBe('json_schema');
    expect(peticiones[0].output_config.effort).toBe('high');
  });

  it('corrige una vez si no cumple', async () => {
    const { obtener, peticiones } = clienteFalso([
      () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"nombre":"Lupita","colores":["#f00"]}' }] }),
      () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"nombre":"Lupita","colores":["#f00","#fff"]}' }] }),
    ]);
    const { dato } = await crearIARealCon(obtener).generarEstructurado({ rol: 'constructora', sistema: 's', entrada: 'x', esquema });
    expect(dato.colores).toHaveLength(2);
    expect(peticiones[1].messages.at(-1).content[0].text).toContain('colores');
  });

  it('error claro si tampoco se corrige', async () => {
    const malo = () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'no sé' }] });
    const { obtener } = clienteFalso([malo]);
    await expect(crearIARealCon(obtener).generarEstructurado({ rol: 'rapida', sistema: 's', entrada: 'x', esquema })).rejects.toThrow(/no devolvió datos válidos/);
  });

  it('si la API no acepta el esquema, lo pide por instrucciones', async () => {
    const rechazo = () => Anthropic.APIError.generate(400, { type: 'error', error: { type: 'invalid_request_error', message: 'schema' } }, undefined, new Headers());
    const { obtener, peticiones } = clienteFalso([
      (c) => (c.output_config?.format ? rechazo() : { stop_reason: 'end_turn', content: [{ type: 'text', text: '{"nombre":"A","colores":["a","b"]}' }] }),
    ]);
    const { dato } = await crearIARealCon(obtener).generarEstructurado({ rol: 'rapida', sistema: 's', entrada: 'x', esquema });
    expect(dato.nombre).toBe('A');
    const ultima = peticiones.at(-1)!;
    expect(ultima.output_config?.format).toBeUndefined();
    expect(ultima.system[0].text).toContain('formato_de_respuesta');
  });
});

describe('juzgar', () => {
  it('devuelve veredicto con imagen y no aprueba abajo de 7', async () => {
    const { obtener, peticiones } = clienteFalso([
      () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"aprobado":true,"calificacion":6.5,"correcciones":["Quita el precio inventado"]}' }] }),
    ]);
    const v = await crearIARealCon(obtener).juzgar({
      rubrica: 'Logo legible',
      material: [
        { tipo: 'texto', texto: 'Logo de Dulce Lupita' },
        { tipo: 'imagen', bytes: new Uint8Array([137, 80, 78, 71]), mime: 'image/png' },
      ],
    });
    expect(v).toMatchObject({ aprobado: false, calificacion: 6.5, correcciones: ['Quita el precio inventado'] });
    expect(peticiones[0].model).toBe('claude-opus-5-5');
    const contenido = peticiones[0].messages[0].content as Bloque[];
    expect(contenido.some((b) => b.type === 'image')).toBe(true);
    expect(peticiones[0].system[0].text).toContain('Inspectora');
  });

  it('aprobado limpia las correcciones', async () => {
    const { obtener } = clienteFalso([() => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"aprobado":true,"calificacion":9,"correcciones":["detallito"]}' }] })]);
    const v = await crearIARealCon(obtener).juzgar({ rubrica: 'r', material: 'texto' });
    expect(v).toMatchObject({ aprobado: true, calificacion: 9, correcciones: [] });
  });
});
