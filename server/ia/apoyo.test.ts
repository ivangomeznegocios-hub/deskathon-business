import { describe, expect, it } from 'vitest';
import jpeg from 'jpeg-js';
import { z } from 'zod';
import {
  Contador,
  aBloques,
  aHerramientaApi,
  aResultado,
  avanceDe,
  extraerJson,
  fuentesDe,
  paraHistorial,
  textoDe,
  usosDeHerramienta,
} from './apoyo';
import { configDe, precioDe } from './modelos';

describe('aBloques', () => {
  it('convierte texto, imagen y documento, y nunca deja vacío', () => {
    const b = aBloques([
      { tipo: 'texto', texto: 'Hola' },
      { tipo: 'texto', texto: '   ' },
      { tipo: 'imagen', bytes: new Uint8Array([1, 2, 3]), mime: 'image/jpg' },
      { tipo: 'documento', bytes: new Uint8Array([4]), mime: 'application/pdf', nombre: 'menu.pdf' },
    ]);
    expect(b).toHaveLength(3);
    expect(b[0]).toEqual({ type: 'text', text: 'Hola' });
    expect(b[1].source.media_type).toBe('image/jpeg');
    expect(b[1].source.data).toBe('AQID');
    expect(b[2].type).toBe('document');
    expect(b[2].title).toBe('menu.pdf');
    expect(aBloques([])).toEqual([{ type: 'text', text: '(sin contenido)' }]);
    expect(aBloques('hola')).toEqual([{ type: 'text', text: 'hola' }]);
  });

  it('una imagen en formato raro se vuelve una nota, no un error', () => {
    const [b] = aBloques([{ tipo: 'imagen', bytes: new Uint8Array([1]), mime: 'image/heic' }]);
    expect(b.type).toBe('text');
  });

  it('achica una foto JPEG demasiado pesada', () => {
    // Ruido: no se comprime, así que pesa más de 3.6 MB.
    const ancho = 2600;
    const alto = 2000;
    const datos = new Uint8Array(ancho * alto * 4);
    for (let i = 0; i < datos.length; i++) datos[i] = (i * 2654435761) >>> 24;
    const pesada = new Uint8Array(jpeg.encode({ width: ancho, height: alto, data: datos }, 100).data);
    expect(pesada.byteLength).toBeGreaterThan(3_600_000);
    const [b] = aBloques([{ tipo: 'imagen', bytes: pesada, mime: 'image/jpeg' }]);
    expect(b.type).toBe('image');
    const bytes = Buffer.from(b.source.data, 'base64');
    expect(bytes.byteLength).toBeLessThan(3_600_000);
    const img = jpeg.decode(bytes);
    expect(Math.max(img.width, img.height)).toBe(1568);
  }, 30_000);
});

describe('aHerramientaApi', () => {
  it('convierte zod a esquema sin $schema', () => {
    const t = aHerramientaApi({
      nombre: 'guardar_dato',
      descripcion: 'Guarda un dato',
      entrada: z.object({ campo: z.enum(['horario', 'telefono']), valor: z.string().min(1), nota: z.string().optional() }),
      ejecutar: async () => 'ok',
    });
    expect(t.name).toBe('guardar_dato');
    expect(t.input_schema.type).toBe('object');
    expect(t.input_schema.$schema).toBeUndefined();
    expect(t.input_schema.required).toEqual(['campo', 'valor']);
  });

  it('rechaza nombres inválidos y entradas que no son objeto', () => {
    expect(() => aHerramientaApi({ nombre: 'con espacio', descripcion: '', entrada: z.object({}), ejecutar: async () => '' })).toThrow();
    expect(() => aHerramientaApi({ nombre: 'x', descripcion: '', entrada: z.string(), ejecutar: async () => '' })).toThrow();
  });
});

describe('aResultado', () => {
  it('maneja texto, partes y detener', () => {
    expect(aResultado('')).toEqual({ contenido: '(listo)', detener: false });
    expect(aResultado({ contenido: 'listo', detener: true })).toEqual({ contenido: 'listo', detener: true });
    const r = aResultado([{ tipo: 'texto', texto: 'mira' }]);
    expect(r.contenido).toEqual([{ type: 'text', text: 'mira' }]);
  });
});

describe('lectura de respuestas', () => {
  const respuesta = [
    { type: 'thinking', thinking: '', signature: 'abc' },
    { type: 'text', text: 'Encontré ' },
    { type: 'text', text: 'tu página.', citations: [] },
    { type: 'server_tool_use', id: 's1', name: 'web_search', input: { query: 'Dulce Lupita pasteles' } },
    {
      type: 'web_search_tool_result',
      tool_use_id: 's1',
      content: [
        { type: 'web_search_result', url: 'https://dulcelupita.mx', title: 'Dulce Lupita' },
        { type: 'web_search_result', url: 'https://instagram.com/dulcelupita', title: null },
      ],
    },
    { type: 'server_tool_use', id: 's2', name: 'web_fetch', input: { url: 'https://dulcelupita.mx' } },
    { type: 'web_fetch_tool_result', tool_use_id: 's2', content: { type: 'web_fetch_result', url: 'https://dulcelupita.mx', content: { title: 'Inicio' } } },
    { type: 'text', text: 'Listo.' },
    { type: 'tool_use', id: 't1', name: 'decir', input: {} },
  ];

  it('texto: pega bloques seguidos y separa grupos', () => {
    expect(textoDe(respuesta)).toBe('Encontré tu página.\n\nListo.');
  });

  it('fuentes de búsquedas y páginas leídas', () => {
    expect(fuentesDe(respuesta)).toEqual([
      { url: 'https://dulcelupita.mx', titulo: 'Dulce Lupita' },
      { url: 'https://instagram.com/dulcelupita', titulo: null },
      { url: 'https://dulcelupita.mx', titulo: 'Inicio' },
    ]);
  });

  it('avances en vivo', () => {
    expect(avanceDe(respuesta[3])).toEqual({ tipo: 'busqueda', detalle: 'Dulce Lupita pasteles' });
    expect(avanceDe(respuesta[5])).toEqual({ tipo: 'lectura', detalle: 'https://dulcelupita.mx' });
    expect(avanceDe(respuesta[0])).toBeNull();
  });

  it('usos de herramienta', () => {
    expect(usosDeHerramienta(respuesta).map((u) => u.id)).toEqual(['t1']);
  });

  it('historial: igual que llegó si no hubo cambio de modelo', () => {
    expect(paraHistorial(respuesta)).toEqual(respuesta);
  });

  it('historial: quita pensamiento sin firma (respuesta cortada)', () => {
    const cortada = [{ type: 'thinking', thinking: 'a medias' }, { type: 'text', text: 'hola' }];
    expect(paraHistorial(cortada)).toEqual([{ type: 'text', text: 'hola' }]);
  });

  it('historial: tras un cambio de modelo omite lo que la API pide omitir', () => {
    const conRespaldo = [
      { type: 'thinking', thinking: '', signature: 'x' },
      { type: 'text', text: 'Empiezo…' },
      { type: 'server_tool_use', id: 'a', name: 'web_search', input: { query: 'q' } },
      { type: 'server_tool_use', id: 'b', name: 'web_search', input: { query: 'r' } },
      { type: 'web_search_tool_result', tool_use_id: 'b', content: [] },
      { type: 'tool_use', id: 'c', name: 'x', input: {} },
      { type: 'fallback', from: { model: 'claude-opus-5-5' }, to: { model: 'claude-opus-4-8' }, trigger: { type: 'refusal' } },
      { type: 'thinking', thinking: '', signature: 'y' },
      { type: 'text', text: 'Respuesta' },
    ];
    const h = paraHistorial(conRespaldo);
    expect(h.map((b) => b.type)).toEqual(['text', 'server_tool_use', 'web_search_tool_result', 'fallback', 'thinking', 'text']);
    expect(textoDe(conRespaldo)).toBe('Respuesta');
  });
});

describe('Contador', () => {
  it('suma tokens, caché, búsquedas y dólares', () => {
    const c = new Contador('claude-opus-5-5');
    c.sumar({
      model: 'claude-opus-5-5',
      usage: {
        input_tokens: 1000,
        output_tokens: 500,
        cache_read_input_tokens: 10_000,
        cache_creation_input_tokens: 2000,
        cache_creation: { ephemeral_5m_input_tokens: 2000, ephemeral_1h_input_tokens: 0 },
        server_tool_use: { web_search_requests: 2 },
      },
    });
    const u = c.uso();
    expect(u.entrada).toBe(1000);
    expect(u.salida).toBe(500);
    expect(u.cacheLectura).toBe(10_000);
    expect(u.cacheEscritura).toBe(2000);
    expect(u.busquedas).toBe(2);
    // 1000×4 + 500×20 + 10000×0.2 + 2000×4×1.25 = 4000 + 10000 + 2000 + 10000 = 26000 / 1e6 = 0.026 + 0.02 búsquedas
    expect(u.dolares).toBeCloseTo(0.046, 4);
  });

  it('con respaldo cobra cada intento con su modelo', () => {
    const c = new Contador('claude-opus-5-5');
    c.sumar({
      model: 'claude-opus-4-8',
      usage: {
        input_tokens: 1100,
        output_tokens: 100,
        iterations: [
          { type: 'message', model: 'claude-opus-5-5', input_tokens: 1000, output_tokens: 50 },
          { type: 'fallback_message', model: 'claude-opus-4-8', input_tokens: 100, output_tokens: 50 },
        ],
      },
    });
    const u = c.uso();
    expect(u.entrada).toBe(1100);
    expect(u.modelo).toBe('claude-opus-4-8');
    // 1000×4 + 50×20 + 100×5 + 50×25 = 4000 + 1000 + 500 + 1250 = 6750
    expect(u.dolares).toBeCloseTo(0.0068, 4);
  });
});

describe('extraerJson', () => {
  it('saca el JSON de cercos o texto', () => {
    expect(extraerJson('```json\n{"a":1}\n```')).toBe('{"a":1}');
    expect(extraerJson('Aquí va: {"a":1}')).toBe('{"a":1}');
    expect(extraerJson('{"a":1}')).toBe('{"a":1}');
  });
});

describe('modelos', () => {
  it('cada rol tiene modelo y se puede cambiar por variable de entorno', () => {
    expect(configDe('gerenta').modelo).toBe('claude-opus-5-5');
    expect(configDe('revisora').modelo).toBe('claude-sonnet-5-5');
    expect(configDe('rapida').modelo).toBe('claude-haiku-5-5');
    process.env.IA_MODELO_RAPIDA = 'claude-sonnet-5-5';
    process.env.IA_ESFUERZO_RAPIDA = 'medium';
    expect(configDe('rapida')).toMatchObject({ modelo: 'claude-sonnet-5-5', esfuerzo: 'medium' });
    delete process.env.IA_MODELO_RAPIDA;
    delete process.env.IA_ESFUERZO_RAPIDA;
    expect(precioDe('claude-haiku-5-5').entrada).toBe(0.1);
  });
});
