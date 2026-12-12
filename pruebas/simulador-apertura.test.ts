/**
 * Demostración del navegador con el recorrido de la vuelta del dueño (carril K), contestada como lo haría la
 * interfaz nueva (sin `?auto`): una lista con "Continuar" donde solo marca su página, lo visto en su página ya
 * marcado, una sola pregunta, presentaciones, revisión temprana sin construir, tareas, dar por terminada y la
 * próxima revisión. Sin red, sin costo.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BOTON_CONTINUAR, type ClienteApi, type EstadoNegocio, type MensajeVisible } from '../shared/contrato';
import { presentacionDe, tareasDe } from '../shared/reductor';
import { avanceEquipo } from '../shared/reglas';

let cliente: ClienteApi;

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function hasta(condicion: (e: EstadoNegocio) => boolean, tope = 15_000): Promise<EstadoNegocio> {
  const inicio = Date.now();
  for (;;) {
    const estado = await cliente.leerEstado('demo');
    if (condicion(estado)) return estado;
    if (Date.now() - inicio > tope) throw new Error(`No se cumplió la condición. Etapa: ${estado.negocio.etapa}`);
    await esperar(10);
  }
}

const listaDe = (e: EstadoNegocio): MensajeVisible | undefined => e.mensajes.filter((m) => m.hilo === 'gerenta' && m.tarjetas.length > 0).slice(-1)[0];
const ultimoDe = (e: EstadoNegocio, hilo: string) => e.mensajes.filter((m) => m.hilo === hilo).slice(-1)[0];

beforeAll(async () => {
  (globalThis as any).location = { search: '?simulado&velocidad=400' };
  cliente = (await import('../web/src/estado/simulado')).clienteSimulado;
});

describe('demostración · apertura corta, presentaciones, tareas y dar por terminada', () => {
  it('con solo su página marcada y "Continuar" se trabaja; lo de su página se confirma junto; nada se construye hasta el cierre', async () => {
    await cliente.crearNegocio({ frase: 'Vendo pasteles para bodas, se llama Dulce Lupita' });

    // 1) Una sola lista con todo lo encontrado; nada viene marcado (lo encontró buscando).
    let e = await hasta((x) => !!listaDe(x));
    const lista = listaDe(e)!;
    expect(lista.tarjetas.map((t) => t.tipo)).toEqual(['sitio', 'instagram', 'google_maps', 'facebook']);
    expect(lista.tarjetas.every((t) => !t.marcada && !t.origen)).toBe(true);

    // 2) Marca SOLO su página (sin despertar a la Gerenta) y toca "Continuar".
    await cliente.confirmarActivo('demo', 'act-sitio', 'si', { turno: false });
    await esperar(30);
    e = await cliente.leerEstado('demo');
    expect(e.hormigas.filter((h) => h.activada && h.clave !== 'gerenta')).toHaveLength(0);
    await cliente.enviarMensaje('demo', { hilo: 'gerenta', texto: 'Continuar', boton: BOTON_CONTINUAR });
    expect(ultimoDe(await cliente.leerEstado('demo'), 'gerenta')).toMatchObject({ autor: 'dueno', boton: BOTON_CONTINUAR });

    // 3) Lo visto en su página, ya marcado y con su origen: WhatsApp, teléfono, correo y las redes que enlaza.
    e = await hasta((x) => listaDe(x)?.id !== lista.id);
    const pagina = listaDe(e)!;
    expect(pagina.tarjetas.every((t) => t.marcada === true && t.origen === 'Lo vi en tu página')).toBe(true);
    expect(pagina.tarjetas.map((t) => t.dato ?? t.tipo)).toEqual(['whatsapp', 'telefono', 'correo', 'instagram', 'facebook']);
    expect(pagina.tarjetas.filter((t) => t.dato).every((t) => t.activoId.startsWith('dato-'))).toBe(true);

    // 4) Mientras tanto ya trabajan (llamado temprano): cada una se presentó primero en su hilo y revisa.
    e = await hasta((x) => x.hormigas.filter((h) => h.activada && h.clave !== 'gerenta').length === 4 && x.camaras.length > 15);
    expect(e.negocio.etapa).toBe('platica');
    for (const h of e.hormigas.filter((x) => x.activada && x.clave !== 'gerenta')) {
      const p = presentacionDe(e, h.clave);
      expect(p?.presentacion).toBe(true);
      expect(e.mensajes.find((m) => m.hilo === h.clave)?.id).toBe(p?.id);
      // A lo más una pregunta, y siempre con salida "Después".
      if (p && p.botones.length) expect(p.botones.some((b) => /despu[eé]s/i.test(b.texto))).toBe(true);
    }
    expect(e.hormigas.filter((h) => h.activada && h.clave !== 'gerenta').map((h) => h.orden).sort()).toEqual([0, 1, 2, 3]);
    // Redes no pregunta qué redes usa: su página las enlaza.
    expect(presentacionDe(e, 'redes')?.botones).toHaveLength(0);

    // 5) Confirma lo de su página (todo marcado → "sí") y "Continuar": queda su WhatsApp y llega UNA pregunta.
    for (const t of pagina.tarjetas) await cliente.confirmarActivo('demo', t.activoId, 'si', { turno: false });
    await cliente.enviarMensaje('demo', { hilo: 'gerenta', texto: 'Continuar', boton: BOTON_CONTINUAR });
    e = await hasta((x) => ultimoDe(x, 'gerenta')?.autor === 'hormiga' && ultimoDe(x, 'gerenta')!.botones.length > 0);
    expect(e.negocio.whatsapp).toBeTruthy();
    expect(listaDe(e)!.tarjetas.every((t) => t.estado === 'si')).toBe(true);
    expect(e.activos.find((a) => a.tipo === 'instagram')?.confirmado).toBe('si');
    // Lo que no marcó no se usa ni se vuelve a preguntar.
    expect(e.activos.find((a) => a.tipo === 'google_maps')?.confirmado).toBe('pendiente');

    // 6) Revisan todo durante la apertura, pero no construyen nada todavía.
    e = await hasta((x) => x.camaras.every((c) => c.estado === 'semaforo'));
    await esperar(60);
    e = await cliente.leerEstado('demo');
    expect(e.negocio.etapa).toBe('platica');
    expect(e.entregables).toHaveLength(0);
    expect(avanceEquipo(e).total).toBeGreaterThan(0);

    // 7) Contesta la única pregunta: cierre ("Te presento a mi equipo") y arrancan las soluciones.
    const pregunta = ultimoDe(e, 'gerenta')!;
    await cliente.enviarMensaje('demo', { hilo: 'gerenta', texto: pregunta.botones[0].texto, boton: pregunta.botones[0].valor });
    e = await hasta((x) => x.negocio.etapa === 'trabajando' && x.entregables.length > 0);
    expect(e.negocio.tipo).toBe('fisico');
    expect(e.hormigas.find((h) => h.clave === 'publicidad')?.activada).toBe(false);
    // La Gerenta preguntó a lo más 2 cosas generales (sin contar sus listas).
    const preguntasGerenta = e.mensajes.filter((m) => m.hilo === 'gerenta' && m.autor === 'hormiga' && m.botones.length > 0);
    expect(preguntasGerenta.length).toBeLessThanOrEqual(2);
  });

  it('tareas dentro de la habitación, dar por terminada y la próxima revisión', async () => {
    // Las recomendaciones de redes llegan como tareas, no como archivo.
    let e = await hasta((x) => x.entregables.some((s) => s.tipo === 'recomendacion_redes' && s.version > 0));
    const recomendacion = e.entregables.find((s) => s.tipo === 'recomendacion_redes')!;
    expect(recomendacion.salidas.descargar).toBe(false);
    const camara = e.camaras.find((c) => c.clave === 'redes.cuales')!;
    const tareas = tareasDe(e, camara.id);
    expect(tareas.map((t) => t.estado)).toEqual(['pendiente', 'pendiente', 'pendiente']);
    expect(tareas[0]).toMatchObject({ red: 'tiktok', pide: 'enlace' });

    // Le gusta la solución: la habitación queda esperando sus tareas y Redes "te necesita".
    await cliente.accionEntregable('demo', recomendacion.id, { accion: 'me_gusta' });
    e = await hasta((x) => x.camaras.find((c) => c.id === camara.id)?.estado === 'listo');
    e = await hasta((x) => x.hormigas.find((h) => h.clave === 'redes')?.estado === 'te_necesita');
    expect(e.guia?.texto).toMatch(/tarea|pregunta|necesita/);

    await cliente.cambiarTarea('demo', tareas[0].id, { estado: 'hecha', respuesta: '@dulcelupita.pasteles' });
    await cliente.cambiarTarea('demo', tareas[1].id, { estado: 'descartada' });
    await cliente.cambiarTarea('demo', tareas[2].id, { estado: 'despues' });
    e = await cliente.leerEstado('demo');
    expect(tareasDe(e, camara.id).map((t) => t.estado)).toEqual(['hecha', 'descartada', 'despues']);
    expect(tareasDe(e, camara.id)[0].respuesta).toBe('@dulcelupita.pasteles');

    // Dar por terminada: una habitación sin solución (su nombre, en verde) se queda con su estrella.
    const nombre = e.camaras.find((c) => c.clave === 'marca.nombre')!;
    const antes = e.puntaje.ahora;
    await cliente.accionCamara('demo', nombre.id, { accion: 'finalizar' });
    e = await cliente.leerEstado('demo');
    expect(e.camaras.find((c) => c.id === nombre.id)).toMatchObject({ estado: 'listo', finalizada: true });
    expect(e.puntaje.ahora).toBe(antes);
    // Con una solución lista para ver, "dar por terminada" es "Me gusta".
    e = await hasta((x) => x.camaras.some((c) => c.estado === 'esperando_visto_bueno'));
    const porVer = e.camaras.find((c) => c.estado === 'esperando_visto_bueno')!;
    await cliente.accionCamara('demo', porVer.id, { accion: 'finalizar' });
    e = await cliente.leerEstado('demo');
    expect(e.camaras.find((c) => c.id === porVer.id)?.estado).toBe('listo');
    expect(e.entregables.find((x) => x.id === porVer.entregableId)?.estado).toBe('aprobado');

    // Próxima revisión.
    await cliente.programarRevision('demo', '2026-12-26');
    expect((await cliente.leerEstado('demo')).negocio.proximaRevision).toBe('2026-12-26');
  });

  it('al terminar el túnel de Marca aparece su "Trabajo personalizado" y lo que le pide se construye ahí', async () => {
    // Aprueba todo lo de Marca en cuanto está listo.
    let e = await hasta((x) => x.camaras.filter((c) => c.hormiga === 'marca').every((c) => c.estado !== 'por_revisar' && c.estado !== 'revisando' && c.estado !== 'construyendo' && (c.estado !== 'semaforo' || !c.entregableId)) && x.entregables.some((s) => s.hormiga === 'marca'));
    for (const s of e.entregables.filter((x) => x.hormiga === 'marca' && x.estado === 'listo')) await cliente.accionEntregable('demo', s.id, { accion: 'me_gusta' });
    // Lo que todavía espera solución (si queda) se da por terminado.
    e = await cliente.leerEstado('demo');
    for (const c of e.camaras.filter((x) => x.hormiga === 'marca' && x.clave !== 'marca.personalizado' && x.estado !== 'listo' && x.estado !== 'omitido' && x.estado !== 'construyendo')) await cliente.accionCamara('demo', c.id, { accion: 'finalizar' });
    e = await hasta((x) => x.camaras.some((c) => c.clave === 'marca.personalizado'));
    const sala = e.camaras.find((c) => c.clave === 'marca.personalizado')!;
    expect(sala).toMatchObject({ titulo: 'Trabajo personalizado', estado: 'semaforo' });
    expect(ultimoDe(e, 'marca')).toMatchObject({ camaraId: sala.id, texto: expect.stringContaining('¿En qué me pongo a trabajar ahora?') });

    await cliente.enviarMensaje('demo', { hilo: 'marca', texto: 'Hazme un volante para el 10 de mayo', camaraId: sala.id });
    e = await hasta((x) => x.camaras.find((c) => c.id === sala.id)?.estado === 'esperando_visto_bueno');
    const encargo = e.entregables.find((s) => s.tipo === 'encargo')!;
    expect(encargo).toMatchObject({ camaraId: sala.id, hormiga: 'marca' });
    expect(JSON.stringify(encargo.vista)).toContain('Hazme un volante para el 10 de mayo');
  });

  it('Publicidad activada a mano: se presenta y arma sus anuncios en tres habitaciones', async () => {
    await cliente.activarHormiga('demo', 'publicidad');
    let e = await hasta((x) => x.camaras.filter((c) => c.hormiga === 'publicidad').length === 3);
    expect(presentacionDe(e, 'publicidad')?.presentacion).toBe(true);
    expect(e.camaras.filter((c) => c.hormiga === 'publicidad').map((c) => c.clave)).toEqual(['publicidad.anuncios', 'publicidad.meta', 'publicidad.google']);
    e = await hasta((x) => ['anuncios_meta', 'anuncios_google'].every((t) => x.entregables.some((s) => s.tipo === t && s.estado === 'listo')));
    expect(e.entregables.find((s) => s.tipo === 'anuncios_meta')).toMatchObject({ hormiga: 'publicidad', salidas: { conectar: 'pronto' } });
    // La de solo revisión no construye nada.
    expect(e.camaras.find((c) => c.clave === 'publicidad.anuncios')?.entregableId).toBeNull();
  });
});
