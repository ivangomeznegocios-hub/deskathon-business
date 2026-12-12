/**
 * Vuelta del dueño (carril K): contrato nuevo de punta a punta contra el servidor de verdad (Hono, base en memoria,
 * fila de trabajos y orquesta) con piezas provisionales e IA simulada: sin red y sin costo.
 *
 *   A · lista con "Continuar" (tarjetas de dato, `turno: false`, `boton` guardado)
 *   B · presentación de cada hormiguita al llamarla
 *   C · dar por terminada (`finalizar`)
 *   D · tareas del dueño
 *   E · avance del equipo
 *   F · próxima revisión
 *   y el llamado temprano: revisan durante la apertura, construyen hasta el cierre, y lo que cambió se revisa otra vez.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { CATALOGO, CATALOGO_AL_TERMINAR, PREGUNTA_PERSONALIZADO, noEsEncargo } from '../shared/catalogo';
import type { Camara, ClaveRama, EstadoNegocio, Evento, Hormiga, Tarea } from '../shared/contrato';
import * as D from '../shared/ejemplo';
import { aplicarEvento, estadoVacio, normalizarEstado, presentacionDe, tareasDe } from '../shared/reductor';
import { avanceEquipo, calcularEstadoHormiga, calcularPuntaje, camaraTerminada } from '../shared/reglas';

type App = { request: (ruta: string, opciones?: RequestInit) => Response | Promise<Response> };
let app: App;
let N: typeof import('../server/nucleo');
let O: typeof import('../server/orquesta');
let T: typeof import('../server/trabajos');

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function pedir<X>(ruta: string, cuerpo?: unknown): Promise<{ estado: number; dato: X }> {
  const r = await app.request(ruta, cuerpo === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(cuerpo) });
  return { estado: r.status, dato: (await r.json()) as X };
}

async function foto(id: string): Promise<EstadoNegocio> {
  return N.nucleo.leerEstado(id);
}

async function hasta(id: string, condicion: (e: EstadoNegocio) => boolean, tope = 20_000): Promise<EstadoNegocio> {
  const inicio = Date.now();
  for (;;) {
    const e = await foto(id);
    if (condicion(e)) return e;
    if (Date.now() - inicio > tope) throw new Error(`No se cumplió la condición. etapa=${e.negocio.etapa} · ${e.camaras.map((c) => `${c.clave}:${c.estado}`).join(' ')}`);
    await esperar(15);
  }
}

async function sinTrabajo(id: string, tope = 20_000): Promise<void> {
  const inicio = Date.now();
  while (await T.hayTrabajoVivo(id)) {
    if (Date.now() - inicio > tope) throw new Error('La fila de trabajos no terminó.');
    await esperar(20);
  }
}

/** Un negocio con Marca llamada y algunas de sus cámaras ya revisadas, sin trabajos de fondo (etapa `platica`). */
async function negocioConMarca(claves: string[], ajustes: Record<string, Partial<Camara>> = {}): Promise<string> {
  const { id } = await N.crearNegocio({ frase: 'Vendo pasteles para bodas, se llama Dulce Lupita' });
  await N.mutar(id, (m) => {
    m.ponerHormiga('marca', { activada: true, motivo: 'Prueba', estado: 'trabajando', progreso: 0, etiqueta: null, orden: 0 }, 'hormiga.llamada');
    const camaras = D.camarasDemo('marca')
      .filter((c) => claves.includes(c.clave))
      .map((c) => {
        const r = D.REVISION_DEMO[c.clave];
        return { ...c, estado: 'semaforo' as const, semaforo: r.semaforo, porque: r.porque, ...(ajustes[c.clave] ?? {}) };
      });
    m.emitir('tunel.creado', { hormiga: 'marca', camaras });
    m.recalcular();
  });
  return id;
}

beforeAll(async () => {
  Object.assign(process.env, { PIEZAS: 'provisionales', IA_SIMULADA: '1', PAUSA_LLAMADO_MS: '0', PAUSA_SIMULADA_MS: '0', SILENCIO: '1', DATABASE_URL: '', POSTGRES_URL: '', DATOS_LOCALES: '' });
  app = (await import('../server/app')).app;
  N = await import('../server/nucleo');
  O = await import('../server/orquesta');
  T = await import('../server/trabajos');
}, 60_000);

/* ───────────── Reglas y reductor (sin servidor) ───────────── */

function hormiga(clave: Hormiga['clave'], activada: boolean | null): Hormiga {
  return { clave, activada, motivo: null, estado: activada ? 'trabajando' : null, progreso: null, etiqueta: null, orden: null };
}

function camara(hormigaClave: ClaveRama, clave: string, estado: Camara['estado'], extra: Partial<Camara> = {}): Camara {
  return { id: `cam-${clave}`, hormiga: hormigaClave, clave, titulo: clave, estado, semaforo: estado === 'por_revisar' || estado === 'revisando' ? null : 'amarillo', porque: null, etiqueta: null, progreso: null, orden: 0, ordenAtaque: null, prioridad: 'P0', entregableId: null, necesita: null, ...extra };
}

function tarea(camaraId: string, estado: Tarea['estado'], extra: Partial<Tarea> = {}): Tarea {
  return { id: `tar-${camaraId}-${estado}`, camaraId, hormiga: 'redes', titulo: 'Abre tu cuenta de TikTok', detalle: null, red: 'tiktok', pide: 'enlace', estado, respuesta: null, actualizadaEn: '', ...extra };
}

describe('reglas · avance del equipo (acuerdo E)', () => {
  it('cada hormiguita llamada pesa lo mismo y su parte es el promedio de sus habitaciones', () => {
    const estado = {
      hormigas: [hormiga('gerenta', true), hormiga('marca', true), hormiga('redes', true), hormiga('visibilidad', false), hormiga('publicidad', null), hormiga('infraestructura', true)],
      camaras: [
        // Marca: 0, 15, 40 (amarillo con solución por construir), 60, 80, 100, 100 → 395 / 7 = 56.4
        camara('marca', 'marca.logo', 'por_revisar'),
        camara('marca', 'marca.colores', 'revisando'),
        camara('marca', 'marca.textos', 'semaforo'),
        camara('marca', 'marca.manual', 'construyendo'),
        camara('marca', 'marca.registro', 'esperando_visto_bueno'),
        camara('marca', 'marca.plantillas', 'listo'),
        camara('marca', 'marca.nombre', 'omitido'),
        // Redes: una verde sin nada pendiente ya cuenta completa (como la estrella del dock): 100 y 40 → 70
        camara('redes', 'redes.cuales', 'semaforo', { semaforo: 'verde' }),
        camara('redes', 'redes.contenido', 'semaforo'),
        // Visibilidad no entra (no está llamada).
        camara('visibilidad', 'visibilidad.ficha', 'listo'),
      ],
      tareas: [],
    };
    const a = avanceEquipo(estado);
    expect(a.porHormiga).toEqual({ marca: 56, redes: 70, infraestructura: 0 });
    expect(a.total).toBe(Math.round((56 + 70 + 0) / 3));
    expect(avanceEquipo({ hormigas: [hormiga('gerenta', true)], camaras: [] })).toEqual({ total: 0, porHormiga: {} });
  });

  it('una habitación aprobada con tareas sin decidir no está terminada; "después" no la detiene', () => {
    const lista = camara('redes', 'redes.cuales', 'listo');
    const pendiente = [tarea(lista.id, 'pendiente')];
    expect(camaraTerminada(lista, pendiente)).toBe(false);
    expect(camaraTerminada(lista, [tarea(lista.id, 'despues')])).toBe(true);
    expect(camaraTerminada(lista, [tarea(lista.id, 'hecha')])).toBe(true);
    expect(camaraTerminada(lista)).toBe(true); // sin tareas, como antes
    expect(avanceEquipo({ hormigas: [hormiga('redes', true)], camaras: [lista], tareas: pendiente }).total).toBe(80);
    // La hormiguita te necesita por su tarea, pero no mientras su solución todavía espera tu visto bueno.
    expect(calcularEstadoHormiga([lista], false, pendiente).estado).toBe('te_necesita');
    const porVer = camara('redes', 'redes.cuales', 'esperando_visto_bueno');
    expect(calcularEstadoHormiga([porVer], false, [tarea(porVer.id, 'pendiente')]).estado).toBe('listo_para_ver');
    // Omitida o dada por terminada: sus tareas ya no la detienen.
    expect(camaraTerminada({ ...lista, finalizada: true }, pendiente)).toBe(true);
  });

  it('dar por terminada no infla la calificación; aprobar sí la sube', () => {
    const roja = camara('marca', 'marca.manual', 'semaforo', { semaforo: 'rojo' });
    const verde = camara('marca', 'marca.nombre', 'semaforo', { semaforo: 'verde' });
    const base = calcularPuntaje([roja, verde], null);
    const finalizada = calcularPuntaje([{ ...roja, estado: 'listo', finalizada: true }, verde], null);
    const aprobada = calcularPuntaje([{ ...roja, estado: 'listo' }, verde], null);
    expect(finalizada.ahora).toBe(base.ahora);
    expect(aprobada.ahora as number).toBeGreaterThan(base.ahora as number);
  });
});

describe('catálogo y demostración', () => {
  it('toda habitación del catálogo tiene revisión de ejemplo (si no, la demostración del navegador se cae)', () => {
    for (const e of CATALOGO) expect(D.REVISION_DEMO[e.clave], e.clave).toBeTruthy();
    // Y toda solución tiene título, rama y una constructora de respaldo para la demostración.
    for (const e of [...CATALOGO, ...CATALOGO_AL_TERMINAR]) if (e.solucion) expect(D.entregableDemo(e.solucion).titulo).toBeTruthy();
  });

  it('el trabajo personalizado no entra al abrir el túnel', () => {
    expect(CATALOGO.some((e) => e.alTerminar)).toBe(false);
    expect(CATALOGO_AL_TERMINAR.map((e) => e.hormiga).sort()).toEqual(['infraestructura', 'marca', 'publicidad', 'redes', 'visibilidad']);
    expect(CATALOGO_AL_TERMINAR.every((e) => e.peso === 0 && e.solucion === 'encargo')).toBe(true);
  });
});

describe('reductor · fotos guardadas antes de la vuelta del dueño', () => {
  it('una foto sin `tareas` se completa y recibe tareas nuevas', () => {
    const vieja = estadoVacio(D.NEGOCIO_DEMO) as Partial<EstadoNegocio>;
    delete vieja.tareas;
    const normal = normalizarEstado(vieja as EstadoNegocio);
    expect(normal.tareas).toEqual([]);
    expect(normalizarEstado(normal)).toBe(normal);
    const ev = { id: 1, tipo: 'tarea.guardada', datos: tarea('cam-x', 'pendiente'), creadoEn: '' } as Evento;
    const despues = aplicarEvento(vieja as EstadoNegocio, ev);
    expect(despues.tareas).toHaveLength(1);
    expect(tareasDe(despues, 'cam-x')).toHaveLength(1);
    // Un evento cualquiera también deja `tareas` lista para usarse.
    expect(aplicarEvento(vieja as EstadoNegocio, { id: 2, tipo: 'aviso', datos: { tono: 'info', texto: 'x', hormiga: null, camaraId: null }, creadoEn: '' }).tareas).toEqual([]);
  });
});

/* ───────────── Servidor ───────────── */

describe('servidor · dar por terminada (acuerdo C)', () => {
  it('sin solución: queda Terminada con su color, sin subir la calificación; "retomar" la regresa', async () => {
    const id = await negocioConMarca(['marca.nombre', 'marca.manual']);
    const antes = await foto(id);
    const manual = antes.camaras.find((c) => c.clave === 'marca.manual')!;
    const r = await pedir(`/api/negocios/${id}/camaras/${manual.id}/accion`, { accion: 'finalizar' });
    expect(r.estado).toBe(200);
    const despues = await foto(id);
    const fin = despues.camaras.find((c) => c.id === manual.id)!;
    expect(fin).toMatchObject({ estado: 'listo', finalizada: true, semaforo: 'rojo' });
    expect(despues.puntaje.ahora).toBe(antes.puntaje.ahora);
    expect(avanceEquipo(despues).porHormiga.marca).toBe(100);
    expect(despues.hormigas.find((h) => h.clave === 'marca')?.estado).toBe('termino');

    expect((await pedir(`/api/negocios/${id}/camaras/${manual.id}/accion`, { accion: 'retomar' })).estado).toBe(200);
    expect((await foto(id)).camaras.find((c) => c.id === manual.id)).toMatchObject({ estado: 'semaforo', finalizada: false, semaforo: 'rojo' });
  });

  it('con solución lista para ver equivale a "Me gusta"; mientras se construye contesta 409', async () => {
    const id = await negocioConMarca(['marca.colores', 'marca.logo'], { 'marca.colores': { estado: 'esperando_visto_bueno', entregableId: 'ent-paleta' }, 'marca.logo': { estado: 'construyendo' } });
    await N.mutar(id, (m) => {
      m.emitir('entregable.listo', { ...D.entregableDemo('paleta'), camaraId: m.camara('marca.colores')!.id });
      m.recalcular();
    });
    const antes = await foto(id);
    const colores = antes.camaras.find((c) => c.clave === 'marca.colores')!;
    expect((await pedir(`/api/negocios/${id}/camaras/${colores.id}/accion`, { accion: 'finalizar' })).estado).toBe(200);
    const despues = await foto(id);
    expect(despues.camaras.find((c) => c.id === colores.id)).toMatchObject({ estado: 'listo' });
    expect(despues.camaras.find((c) => c.id === colores.id)?.finalizada).toBeFalsy();
    expect(despues.entregables.find((e) => e.tipo === 'paleta')?.estado).toBe('aprobado');
    expect(despues.puntaje.ahora as number).toBeGreaterThan(antes.puntaje.ahora as number);

    const logo = despues.camaras.find((c) => c.clave === 'marca.logo')!;
    const ocupada = await pedir<{ error: { codigo: string; mensaje: string } }>(`/api/negocios/${id}/camaras/${logo.id}/accion`, { accion: 'finalizar' });
    expect(ocupada.estado).toBe(409);
    expect(ocupada.dato.error.mensaje).toMatch(/armando/);
    expect((await pedir(`/api/negocios/${id}/camaras/${logo.id}/accion`, { accion: 'volar' })).estado).toBe(400);
  });
});

describe('servidor · tareas del dueño (acuerdo D)', () => {
  it('se guardan en su habitación, se deciden por la ruta y "Ya lo hice" con su usuario deja su cuenta como suya', async () => {
    const id = await negocioConMarca(['marca.colores'], { 'marca.colores': { estado: 'listo' } });
    const nuevas = await N.guardarTareas(id, 'marca.colores', [
      { clave: 'abrir_tiktok', titulo: 'Abre tu cuenta de TikTok', detalle: 'Ahí se descubren pasteles todos los días.', red: 'tiktok', pide: 'enlace' },
      { titulo: 'Pon tu logo nuevo de foto de perfil', red: 'instagram' },
    ]);
    expect(nuevas).toHaveLength(2);
    let e = await foto(id);
    expect(e.tareas.map((t) => t.estado)).toEqual(['pendiente', 'pendiente']);
    expect(e.hormigas.find((h) => h.clave === 'marca')?.estado).toBe('te_necesita');

    const tiktok = e.tareas.find((t) => t.red === 'tiktok')!;
    expect((await pedir(`/api/negocios/${id}/tareas/${tiktok.id}`, { estado: 'hecha', respuesta: '@dulcelupita.pasteles' })).estado).toBe(200);
    const perfil = e.tareas.find((t) => t.red === 'instagram')!;
    expect((await pedir(`/api/negocios/${id}/tareas/${perfil.id}`, { estado: 'despues' })).estado).toBe(200);
    e = await foto(id);
    expect(e.tareas.find((t) => t.id === tiktok.id)).toMatchObject({ estado: 'hecha', respuesta: '@dulcelupita.pasteles' });
    expect(e.activos.find((a) => a.tipo === 'tiktok')).toMatchObject({ url: 'https://www.tiktok.com/@dulcelupita.pasteles', origen: 'dueno', confirmado: 'si' });
    // Lo que dejó para después no la detiene.
    expect(e.hormigas.find((h) => h.clave === 'marca')?.estado).toBe('termino');

    // Al rehacer la solución, la misma tarea conserva lo que decidió.
    await N.guardarTareas(id, 'marca.colores', [{ clave: 'abrir_tiktok', titulo: 'Abre tu TikTok', detalle: 'Otra explicación.', red: 'tiktok', pide: 'enlace' }]);
    e = await foto(id);
    expect(e.tareas).toHaveLength(2);
    expect(e.tareas.find((t) => t.id === tiktok.id)).toMatchObject({ titulo: 'Abre tu TikTok', estado: 'hecha', respuesta: '@dulcelupita.pasteles' });

    expect((await pedir(`/api/negocios/${id}/tareas/${tiktok.id}`, { estado: 'quien-sabe' })).estado).toBe(400);
    expect((await pedir(`/api/negocios/${id}/tareas/tar-no-existe`, { estado: 'hecha' })).estado).toBe(404);

    // Una tarea que pide un dato: lo que escribe queda dicho en la plática de su hormiguita (de ahí lo leen las soluciones).
    const [precios] = await N.guardarTareas(id, 'marca.colores', [{ clave: 'precios', titulo: 'Pásanos tus precios', pide: 'texto' }]).then((ts) => ts.filter((t) => t.pide === 'texto'));
    expect((await pedir(`/api/negocios/${id}/tareas/${precios.id}`, { estado: 'hecha', respuesta: 'Pastel de 3 pisos: $1,800' })).estado).toBe(200);
    const camaraColores = (await foto(id)).camaras.find((c) => c.clave === 'marca.colores')!;
    expect((await foto(id)).mensajes.filter((m) => m.hilo === 'marca' && m.autor === 'dueno').slice(-1)[0]).toMatchObject({ texto: 'Pásanos tus precios: Pastel de 3 pisos: $1,800', camaraId: camaraColores.id });
    await sinTrabajo(id);
  });
});

describe('servidor · trabajo personalizado (encargo)', () => {
  it('al terminar su túnel se abre "Trabajo personalizado"; lo que pide se construye ahí, con su propia solución', async () => {
    const id = await negocioConMarca(['marca.nombre', 'marca.manual'], { 'marca.manual': { estado: 'listo' } });
    // Una tarea que dejó para después: se le recuerda una vez, al terminar lo básico.
    const [usaManual] = await N.guardarTareas(id, 'marca.manual', [{ clave: 'imprimir', titulo: 'Imprime tu manual y pégalo en tu taller' }]);
    await N.cambiarTarea(id, usaManual.id, { estado: 'despues' });
    // Durante la apertura no aparece.
    expect((await foto(id)).camaras.some((c) => c.clave === 'marca.personalizado')).toBe(false);
    await N.mutar(id, (m) => {
      m.emitir('negocio.actualizado', { ...m.estado.negocio, etapa: 'trabajando' });
      m.recalcular();
    });
    let e = await foto(id);
    const sala = e.camaras.find((c) => c.clave === 'marca.personalizado')!;
    expect(sala).toMatchObject({ hormiga: 'marca', titulo: 'Trabajo personalizado', estado: 'semaforo', semaforo: null });
    const [recordatorio, pregunta] = e.mensajes.filter((m) => m.hilo === 'marca').slice(-2);
    expect(recordatorio).toMatchObject({ autor: 'hormiga', botones: [], texto: expect.stringContaining('«Imprime tu manual y pégalo en tu taller»') });
    expect(pregunta).toMatchObject({ autor: 'hormiga', camaraId: sala.id, texto: expect.stringContaining('¿En qué me pongo a trabajar ahora?') });
    // Solo una vez.
    await N.mutar(id, (m) => m.recalcular());
    expect((await foto(id)).mensajes.filter((m) => m.texto.includes('Te recuerdo'))).toHaveLength(1);
    // Esperar lo que le pidan no detiene a nadie ni mueve la calificación.
    expect(e.hormigas.find((h) => h.clave === 'marca')?.estado).toBe('termino');
    expect(avanceEquipo(e).porHormiga.marca).toBe(100);

    // "Gracias" no es un encargo; un pedido sí (escrito sin habitación, contestando su pregunta).
    await pedir(`/api/negocios/${id}/mensajes`, { hilo: 'marca', texto: 'Gracias' });
    await sinTrabajo(id);
    expect((await foto(id)).entregables.some((x) => x.tipo === 'encargo')).toBe(false);
    await N.nucleo.decir(id, 'marca', { texto: PREGUNTA_PERSONALIZADO.marca, camaraId: sala.id });
    await pedir(`/api/negocios/${id}/mensajes`, { hilo: 'marca', texto: 'Hazme un volante para el 10 de mayo' });
    e = await hasta(id, (x) => x.entregables.some((s) => s.tipo === 'encargo' && s.estado === 'listo'));
    const encargo = e.entregables.find((s) => s.tipo === 'encargo')!;
    expect(encargo).toMatchObject({ camaraId: sala.id, hormiga: 'marca', version: 1 });
    expect(encargo.versiones[0].comentarioDueno).toBe('Hazme un volante para el 10 de mayo');
    expect(e.camaras.find((c) => c.id === sala.id)).toMatchObject({ estado: 'esperando_visto_bueno', entregableId: encargo.id });

    // Me gusta → listo; otro pedido (ahora desde la habitación) es una versión nueva del mismo encargo.
    await pedir(`/api/negocios/${id}/entregables/${encargo.id}/accion`, { accion: 'me_gusta' });
    expect((await foto(id)).camaras.find((c) => c.id === sala.id)?.estado).toBe('listo');
    await pedir(`/api/negocios/${id}/mensajes`, { hilo: 'marca', texto: 'Ahora una tarjeta de presentación', camaraId: sala.id });
    e = await hasta(id, (x) => x.entregables.find((s) => s.id === encargo.id)?.version === 2 && x.entregables.find((s) => s.id === encargo.id)?.estado === 'listo');
    expect(e.entregables.filter((s) => s.tipo === 'encargo')).toHaveLength(1);
    await sinTrabajo(id);
  }, 40_000);

  it('qué cuenta como encargo', () => {
    for (const t of ['Gracias', 'no', 'Nada por ahora', 'Después', 'Sí', 'ok', '¿Qué me recomiendas?', 'No sé, lo vemos después', 'Hola', 'Buenas tardes']) expect(noEsEncargo(t)).toBe(true);
    for (const t of ['Hazme un volante', 'Un volante para el 10 de mayo', 'No, quiero una tarjeta', '¿Me haces un menú?', 'Textos para mis historias', 'Oye, hazme un volante']) expect(noEsEncargo(t)).toBe(false);
  });
});

describe('servidor · negocios guardados antes del catálogo nuevo', () => {
  it('"Hazlo de nuevo" sigue funcionando en los anuncios de antes (cuando `publicidad.anuncios` tenía solución)', async () => {
    const { id } = await N.crearNegocio({ frase: 'Vendo pasteles para bodas, se llama Dulce Lupita' });
    await N.mutar(id, (m) => {
      m.ponerHormiga('publicidad', { activada: true, motivo: 'Prueba', estado: 'trabajando', progreso: 0, etiqueta: null, orden: 0 }, 'hormiga.llamada');
      const camara = { ...D.camarasDemo('publicidad')[0], estado: 'esperando_visto_bueno' as const, semaforo: 'rojo' as const, porque: 'Sin anuncios.', entregableId: 'ent-viejo' };
      m.emitir('tunel.creado', { hormiga: 'publicidad', camaras: [camara] });
      m.emitir('entregable.listo', { ...D.entregableDemo('anuncios'), id: 'ent-viejo', camaraId: camara.id, hormiga: 'publicidad' });
      m.emitir('negocio.actualizado', { ...m.estado.negocio, etapa: 'trabajando' });
      m.recalcular();
    });
    expect((await pedir(`/api/negocios/${id}/entregables/ent-viejo/accion`, { accion: 'hazlo_de_nuevo', comentario: 'Más corto' })).estado).toBe(200);
    const e = await hasta(id, (x) => x.entregables.find((s) => s.id === 'ent-viejo')?.version === 2 && x.entregables.find((s) => s.id === 'ent-viejo')?.estado === 'listo');
    expect(e.entregables.find((s) => s.id === 'ent-viejo')?.tipo).toBe('anuncios');
    await sinTrabajo(id);
  });
});

describe('servidor · tarea que completa su solución', () => {
  it('con `rehacer`, el dato que da el dueño rehace la solución de esa habitación', async () => {
    const id = await negocioConMarca(['marca.colores'], { 'marca.colores': { estado: 'listo', entregableId: 'ent-paleta' } });
    await N.mutar(id, (m) => {
      m.emitir('entregable.listo', { ...D.entregableDemo('paleta'), estado: 'aprobado', camaraId: m.camara('marca.colores')!.id });
      m.emitir('negocio.actualizado', { ...m.estado.negocio, etapa: 'trabajando' });
      m.recalcular();
    });
    const [colores] = await N.guardarTareas(id, 'marca.colores', [{ clave: 'color_favorito', titulo: 'Dime tu color favorito', pide: 'texto', rehacer: true }]);
    expect(colores.rehacer).toBe(true);
    expect((await pedir(`/api/negocios/${id}/tareas/${colores.id}`, { estado: 'hecha', respuesta: 'Verde menta' })).estado).toBe(200);
    const e = await hasta(id, (x) => x.entregables.find((s) => s.id === 'ent-paleta')?.version === 2 && x.entregables.find((s) => s.id === 'ent-paleta')?.estado === 'listo');
    expect(e.entregables.find((s) => s.id === 'ent-paleta')?.versiones.slice(-1)[0].comentarioDueno).toContain('Verde menta');
    expect(e.camaras.find((c) => c.clave === 'marca.colores')?.estado).toBe('esperando_visto_bueno');
    expect(e.mensajes.filter((m) => m.hilo === 'marca' && m.autor === 'hormiga').slice(-1)[0].texto).toMatch(/poniendo en tu solución/);
    await sinTrabajo(id);
  });
});

describe('servidor · opciones de estilo', () => {
  it('el estilo de imágenes que escoge en una solución queda como su preferencia para las demás', async () => {
    const id = await negocioConMarca(['marca.colores'], { 'marca.colores': { estado: 'esperando_visto_bueno', entregableId: 'ent-paleta' } });
    await N.mutar(id, (m) => {
      m.emitir('entregable.listo', { ...D.entregableDemo('paleta'), camaraId: m.camara('marca.colores')!.id });
      m.emitir('negocio.actualizado', { ...m.estado.negocio, etapa: 'trabajando' });
      m.recalcular();
    });
    expect((await pedir(`/api/negocios/${id}/entregables/ent-paleta/accion`, { accion: 'elegir', opcion: 'estilo_colores' })).estado).toBe(200);
    expect((await N.leerFila(id))?.perfil.notas?.estilo_imagenes).toBe('colores');
    // Una opción que no es de estilo (p. ej. cuál de los tres logos) no la toca.
    await sinTrabajo(id);
    expect((await pedir(`/api/negocios/${id}/entregables/ent-paleta/accion`, { accion: 'elegir', opcion: 'b' })).estado).toBe(200);
    expect((await N.leerFila(id))?.perfil.notas?.estilo_imagenes).toBe('colores');
    await sinTrabajo(id);
  });
});

describe('servidor · próxima revisión (acuerdo F)', () => {
  it('se programa, se valida y se quita', async () => {
    const { id } = await N.crearNegocio({ frase: 'Arreglo bicicletas en Puebla' });
    expect((await pedir(`/api/negocios/${id}/seguimiento`, { proximaRevision: '2026-12-25' })).estado).toBe(200);
    expect((await foto(id)).negocio.proximaRevision).toBe('2026-12-25');
    expect((await N.nucleo.leerNegocio(id))?.proximaRevision).toBe('2026-12-25');
    const mala = await pedir<{ error: { codigo: string } }>(`/api/negocios/${id}/seguimiento`, { proximaRevision: '2026-02-30' });
    expect(mala.estado).toBe(400);
    expect((await pedir(`/api/negocios/${id}/seguimiento`, { proximaRevision: null })).estado).toBe(200);
    expect((await foto(id)).negocio.proximaRevision).toBeNull();
  });
});

describe('servidor · lista con "Continuar" (acuerdo A)', () => {
  it('una tarjeta de dato se contesta como las demás; con `turno: false` no despierta a la Gerenta; el "Continuar" sí, con su botón guardado', async () => {
    const { id } = await N.crearNegocio({ frase: 'Vendo pasteles para bodas, se llama Dulce Lupita' });
    await N.nucleo.decir(id, 'gerenta', {
      texto: 'En tu página vi esto. ¿Está bien?',
      tarjetas: [{ activoId: 'dato-telefono-1', tipo: 'otro', dato: 'telefono', titulo: '222 123 4567', url: 'tel:+522221234567', descripcion: null, imagenUrl: null, estado: 'pendiente', marcada: true, origen: 'Lo vi en tu página' }],
    });
    expect((await foto(id)).hormigas.find((h) => h.clave === 'gerenta')?.estado).toBe('te_necesita');
    expect((await pedir(`/api/negocios/${id}/activos/dato-telefono-1`, { confirmado: 'si', turno: false })).estado).toBe(200);
    const e = await foto(id);
    const tarjeta = e.mensajes.flatMap((m) => m.tarjetas).find((t) => t.activoId === 'dato-telefono-1');
    expect(tarjeta).toMatchObject({ estado: 'si', marcada: true, origen: 'Lo vi en tu página', dato: 'telefono' });
    expect(await T.hayTrabajoVivo(id)).toBe(false);
    expect((await pedir(`/api/negocios/${id}/activos/dato-no-existe`, { confirmado: 'si' })).estado).toBe(404);

    const enviado = await pedir<{ mensaje: { boton?: string } }>(`/api/negocios/${id}/mensajes`, { hilo: 'gerenta', texto: 'Continuar', boton: 'identidad_continuar' });
    expect(enviado.estado).toBe(200);
    expect(enviado.dato.mensaje.boton).toBe('identidad_continuar');
    expect((await foto(id)).mensajes.slice(-1)[0]).toMatchObject({ autor: 'dueno', texto: 'Continuar', boton: 'identidad_continuar' });
    await sinTrabajo(id);
  });

  it('la lista completa con su "Continuar" en una sola llamada', async () => {
    const { id } = await N.crearNegocio({ frase: 'Vendo pasteles para bodas, se llama Dulce Lupita' });
    const ig = await N.nucleo.proponerActivo(id, { tipo: 'instagram', url: 'https://www.instagram.com/dulcelupita.demo/', origen: 'encontrado' });
    const fb = await N.nucleo.proponerActivo(id, { tipo: 'facebook', url: 'https://www.facebook.com/dulcelupita.demo', origen: 'encontrado' });
    const maps = await N.nucleo.proponerActivo(id, { tipo: 'google_maps', url: 'https://maps.google.com/?cid=000000000000demo', origen: 'encontrado' });
    await N.nucleo.decir(id, 'gerenta', {
      texto: 'Mira lo que encontré.',
      tarjetas: [ig, fb, maps].map((a) => ({ activoId: a.id, tipo: a.tipo, titulo: a.url, url: a.url, descripcion: null, imagenUrl: null, estado: 'pendiente' as const })),
    });
    // Marca Instagram, rechaza Facebook a propósito y no toca Maps.
    const r = await pedir<{ mensaje: { boton?: string; texto: string } }>(`/api/negocios/${id}/lista`, {
      respuestas: [{ activoId: ig.id, confirmado: 'si' }, { activoId: fb.id, confirmado: 'no' }, { activoId: 'nada', confirmado: 'si' }, { activoId: maps.id, confirmado: 'quizas' }],
    });
    expect(r.estado).toBe(200);
    expect(r.dato.mensaje).toMatchObject({ texto: 'Continuar', boton: 'identidad_continuar' });
    const e = await foto(id);
    expect(e.activos.map((a) => [a.tipo, a.confirmado])).toEqual([['instagram', 'si'], ['facebook', 'no'], ['google_maps', 'pendiente']]);
    expect(e.mensajes.filter((m) => m.tarjetas.length).slice(-1)[0].tarjetas.map((t) => t.estado)).toEqual(['si', 'no', 'pendiente']);
    await sinTrabajo(id);
  });
});

describe('servidor · llamado temprano y presentaciones', () => {
  it('revisan durante la apertura sin construir; al cerrar se revisa otra vez lo que cambió y arrancan las soluciones', async () => {
    const { id } = await N.crearNegocio({ frase: 'Vendo pasteles para bodas, se llama Dulce Lupita', enlaces: ['https://www.facebook.com/dulcelupita.demo'] });
    await O.orquesta.activarHormigas(
      id,
      [
        { hormiga: 'redes', activar: true, motivo: 'Para que te vean más.', presentacion: { texto: 'Soy Redes: reviso tus redes y te dejo lista tu semana. ¿Qué redes usas?', botones: [{ valor: 'redes_ig', texto: 'Instagram' }, { valor: 'despues', texto: 'Después' }] } },
        { hormiga: 'publicidad', activar: false, motivo: 'Todavía no.' },
      ],
      { temprano: true },
    );
    let e = await foto(id);
    expect(e.negocio.etapa).toBe('platica');
    expect(e.hormigas.find((h) => h.clave === 'redes')).toMatchObject({ activada: true, orden: 0 });
    expect(e.hormigas.find((h) => h.clave === 'publicidad')?.activada).toBeNull(); // un "no" temprano no descarta
    const presentacion = presentacionDe(e, 'redes');
    expect(presentacion).toMatchObject({ presentacion: true, texto: expect.stringContaining('Soy Redes') });
    expect(e.mensajes.filter((m) => m.hilo === 'redes')[0].id).toBe(presentacion?.id);
    expect(e.camaras.filter((c) => c.hormiga === 'redes').length).toBeGreaterThan(3);

    // Revisa todo, pero no construye nada mientras la Gerenta sigue en la apertura (ni congela el "Antes").
    e = await hasta(id, (x) => x.camaras.every((c) => c.estado === 'semaforo'));
    await sinTrabajo(id);
    expect((await foto(id)).entregables).toHaveLength(0);
    expect((await foto(id)).puntaje.antes).toBeNull();
    expect(e.hormigas.find((h) => h.clave === 'redes')?.estado).toBe('te_necesita'); // su pregunta de presentación

    // Llega un dato tarde (confirma su Instagram) y se cierra la apertura.
    await N.nucleo.proponerActivo(id, { tipo: 'instagram', url: 'https://www.instagram.com/dulcelupita.demo/', origen: 'dueno' });
    const desde = (await foto(id)).ultimoEvento;
    await O.orquesta.cerrarApertura!(id);
    e = await foto(id);
    expect(['llamado', 'trabajando']).toContain(e.negocio.etapa);
    e = await hasta(id, (x) => x.negocio.etapa === 'trabajando' && x.entregables.length > 0 && x.camaras.every((c) => c.estado !== 'revisando' && c.estado !== 'por_revisar'), 30_000);
    await sinTrabajo(id, 30_000);
    const { dato } = await pedir<{ eventos: Evento[] }>(`/api/negocios/${id}/eventos?desde=${desde}`);
    const revisoOtraVez = dato.eventos.some((ev) => ev.tipo === 'camara.estado' && (ev.datos as Camara).etiqueta === 'Revisando con lo nuevo…');
    expect(revisoOtraVez).toBe(true);
    // Lo que se construyó salió después de la segunda revisión (nada se construyó con lo viejo).
    const primeraObra = dato.eventos.findIndex((ev) => ev.tipo === 'entregable.guardado');
    const ultimaRevision = dato.eventos.map((ev) => ev.tipo === 'camara.estado' && (ev.datos as Camara).estado === 'revisando').lastIndexOf(true);
    expect(primeraObra).toBeGreaterThan(ultimaRevision);
    // El "Antes" se congeló una sola vez, después de la segunda vuelta, con lo nuevo.
    const congelado = dato.eventos.findIndex((ev) => ev.tipo === 'puntaje.actualizado' && (ev.datos as EstadoNegocio['puntaje']).antes != null);
    expect(congelado).toBeGreaterThan(ultimaRevision);
    expect(dato.eventos.slice(congelado).some((ev) => ev.tipo === 'puntaje.actualizado' && (ev.datos as EstadoNegocio['puntaje']).antes == null)).toBe(false);
    expect(e.puntaje.antes).not.toBeNull();
    // El dueño activa a mano a otra: se presenta con la de respaldo (sin pregunta).
    expect((await pedir(`/api/negocios/${id}/hormigas/marca/activar`, {})).estado).toBe(200);
    expect(presentacionDe(await foto(id), 'marca')).toMatchObject({ presentacion: true, botones: [], texto: expect.stringContaining('Soy Marca') });
    await sinTrabajo(id, 30_000);
  }, 60_000);

  it('llamada temprano sin presentación: se presenta hasta el cierre (aunque su revisión ya haya escrito)', async () => {
    const { id } = await N.crearNegocio({ frase: 'Arreglo bicicletas en Puebla, se llama Rueda Libre' });
    await O.orquesta.activarHormigas(id, [{ hormiga: 'infraestructura', activar: true, motivo: 'Tu página.' }], { cerrarApertura: false });
    let e = await foto(id);
    expect(e.hormigas.find((h) => h.clave === 'infraestructura')?.activada).toBe(true);
    expect(presentacionDe(e, 'infraestructura')).toBeNull();
    // Mientras tanto, su revisión le escribe algo en su hilo.
    await N.nucleo.decir(id, 'infraestructura', { texto: '¿Me mandas una captura de tu página?', pide: { tipo: 'captura', texto: 'Captura de tu página' } });
    await sinTrabajo(id, 30_000);
    expect((await foto(id)).entregables).toHaveLength(0);
    // Segunda llamada temprano: otra entra; la que ya estaba no se llama de nuevo.
    await O.orquesta.activarHormigas(id, [{ hormiga: 'infraestructura', activar: true, motivo: 'Otra vez.' }, { hormiga: 'marca', activar: true, motivo: 'Tu marca.' }], { temprano: true });
    e = await foto(id);
    expect(e.hormigas.filter((h) => h.activada && h.clave !== 'gerenta').map((h) => [h.clave, h.orden])).toEqual([['marca', 1], ['infraestructura', 0]]);
    expect(e.hormigas.find((h) => h.clave === 'infraestructura')?.motivo).toBe('Tu página.');
    // Cierre: las dos se presentan (de respaldo, porque aquí no hay plática cargada), marcadas, y ANTES de que la
    // etapa salga de la plática (la interfaz presenta en cuanto eso pasa).
    const antesDelCierre = (await foto(id)).ultimoEvento;
    await O.orquesta.cerrarApertura!(id);
    const { dato: tras } = await pedir<{ eventos: Evento[] }>(`/api/negocios/${id}/eventos?desde=${antesDelCierre}`);
    const llamado = tras.eventos.findIndex((ev) => ev.tipo === 'negocio.actualizado' && (ev.datos as EstadoNegocio['negocio']).etapa === 'llamado');
    const presentaciones = tras.eventos.map((ev, i) => (ev.tipo === 'mensaje.guardado' && (ev.datos as { presentacion?: boolean }).presentacion ? i : -1)).filter((i) => i >= 0);
    expect(llamado).toBeGreaterThanOrEqual(0);
    expect(presentaciones).toHaveLength(2);
    expect(presentaciones.every((i) => i < llamado)).toBe(true);
    e = await foto(id);
    for (const clave of ['marca', 'infraestructura'] as const) expect(presentacionDe(e, clave)).toMatchObject({ presentacion: true });
    const hiloInfra = e.mensajes.filter((m) => m.hilo === 'infraestructura');
    expect(hiloInfra[0].presentacion).toBeFalsy(); // su revisión escribió antes; la presentación llega por su marca
    expect(['llamado', 'trabajando']).toContain(e.negocio.etapa);
    await sinTrabajo(id, 40_000);
  }, 60_000);
});
