/**
 * Trabajo personalizado (solución `encargo`, B3 con K): la constructora y lo que contesta el mini-chat de esa
 * habitación. Sin IA (simulada) y con una IA falsa que inventa. Negocios inventados.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import jpeg from 'jpeg-js';
import type { ArchivoRef, BloqueVista, Camara, ClaveRama, Entregable } from '../../shared/contrato';
import { KIT_DEMO } from '../arnes';
import { iaSimulada } from '../ia/simulador';
import type { IA } from '../ia/tipos';
import type { ContextoConstruccion, EntornoTrabajo, PeticionPlantilla, Trabajo } from '../tipos';
import { aMediaFrase, construirEncargo, depurarPendientes, loQueFalta, necesidadDe, pospuestos, sinInventar, sinPedirDeNuevo, tituloDePedido, type DatoEncargo } from './encargo';
import { dibujante, esOtroPedido, estiloDeEstaVez, estiloDeTexto, formatoDePedido, fueraDelEncargo, nombreDeLaPieza, ocasionDe, pideLogo, pidePieza } from './encargo-imagen';
import { turnoHormiga } from './hormiga';
import { crearMemoria, type Memoria } from './memoria';

beforeAll(() => {
  process.env.IA_SILENCIO = '1';
});

const USO = { modelo: 'x', entrada: 0, salida: 0, cacheLectura: 0, cacheEscritura: 0, busquedas: 0, dolares: 0, ms: 0 };

function contexto(o: { instruccion: string | null; ia?: IA; whatsapp?: string | null; dueno?: string[]; anterior?: ContextoConstruccion['anterior'] }): ContextoConstruccion {
  return {
    tipo: 'encargo',
    hormiga: 'marca',
    negocio: { id: 'n', slug: null, nombre: 'Dulce Lupita', frase: 'Vendo pasteles para bodas', giro: 'Pastelería', tipo: 'fisico', cliente: 'personas', ciudad: 'Puebla', whatsapp: o.whatsapp ?? null, etapa: 'trabajando', perfil: {}, creadoEn: '' },
    activos: [],
    hallazgos: [],
    kit: KIT_DEMO,
    instruccion: o.instruccion,
    anterior: o.anterior ?? null,
    opcionElegida: null,
    hilo: (o.dueno ?? []).map((texto, i) => ({ id: `m${i}`, hilo: 'marca', autor: 'dueno', texto, botones: [], tarjetas: [], adjuntos: [], pide: null, camaraId: null, creadoEn: '' })),
    otros: [],
    ia: o.ia ?? iaSimulada,
    limite: Date.now() + 200_000,
    quedaMs: () => 200_000,
    avance: async () => undefined,
    bitacora: () => undefined,
  } as unknown as ContextoConstruccion;
}

/** Una IA "real" que contesta lo que se le diga (para probar los candados). */
function iaQueContesta(dato: DatoEncargo): IA {
  return { ...iaSimulada, modo: 'real', generarEstructurado: (async () => ({ dato, uso: USO })) as IA['generarEstructurado'] };
}

describe('B3 · encargo: la constructora', () => {
  it('el título sale de lo que pidió, sin "hazme" ni "quiero"', () => {
    expect(tituloDePedido('Hazme un volante para el día de las madres')).toBe('Un volante para el día de las madres');
    expect(tituloDePedido('oye, quiero más publicaciones para diciembre!')).toBe('Más publicaciones para diciembre');
    expect(tituloDePedido('   ')).toBe('Lo que me pediste');
  });

  it('lo que falta se lee como frase: en minúscula, con "y" y "me faltan" si son varios (los nombres propios no se tocan)', () => {
    expect(aMediaFrase('Tu precio o desde cuánto cuestan.')).toBe('tu precio o desde cuánto cuestan');
    expect(aMediaFrase('La fecha límite para apartar')).toBe('la fecha límite para apartar');
    expect(aMediaFrase('WhatsApp para pedidos')).toBe('WhatsApp para pedidos');
    expect(aMediaFrase('Precio del pastel individual')).toBe('precio del pastel individual');
    expect(aMediaFrase('Sabores disponibles')).toBe('sabores disponibles');
    expect(aMediaFrase('Facebook de tu negocio')).toBe('Facebook de tu negocio');
    expect(aMediaFrase('IMPI: número de registro')).toBe('IMPI: número de registro');
    expect(loQueFalta(['tu precio'])).toBe('Para dejarlo completo me falta tu precio');
    expect(loQueFalta(['tu precio', 'la fecha límite', 'los sabores'])).toBe('Para dejarlo completo me faltan tu precio, la fecha límite y los sabores');
  });

  it('candado: precios, teléfonos y descuentos que nadie dio se cambian por un espacio; los suyos se quedan', () => {
    const permitido = { numeros: new Set(['450']), telefonos: new Set(['2221234567']) };
    const r = sinInventar('Pastel de 3 pisos a $450. Tarta a $380. Llama al 222 123 4567 o al 55 9876 5432. Hoy 20% menos.', permitido);
    expect(r.texto).toBe('Pastel de 3 pisos a $450. Tarta a [tu precio]. Llama al 222 123 4567 o al [tu número]. Hoy [tu descuento] menos.');
    expect(r.faltan.sort()).toEqual(['el descuento que quieres dar', 'tu número', 'tu precio']);
  });

  it('sin IA: una versión sencilla y honesta con lo que pidió (sin WhatsApp inventado)', async () => {
    const r = await construirEncargo(contexto({ instruccion: 'Hazme un volante para el día de las madres' }));
    expect(r.titulo).toBe('Un volante para el día de las madres');
    expect(r.vista[0]).toMatchObject({ tipo: 'aviso', tono: 'bien' });
    const texto = r.vista.find((b) => b.tipo === 'texto');
    expect(texto).toMatchObject({ copiable: true });
    expect(JSON.stringify(r.vista)).not.toContain('WhatsApp');
    expect(r.preguntas ?? []).toHaveLength(0);
    expect((r.contenido as { pedido: string }).pedido).toBe('Hazme un volante para el día de las madres');
    // Con su WhatsApp confirmado, sí va (con el número bonito).
    const conWhats = await construirEncargo(contexto({ instruccion: 'Un volante', whatsapp: '522221234567' }));
    expect(JSON.stringify(conWhats.vista)).toContain('222 123 4567');
  });

  it('con IA que inventa un precio: se cambia por [tu precio], se avisa y se le pregunta una sola cosa', async () => {
    const ia = iaQueContesta({
      titulo: 'Volante del Día de las Madres',
      queEs: 'Te dejo el texto de tu volante, listo para imprimir.',
      piezas: [{ titulo: 'Texto del volante', texto: 'Este 10 de mayo, consiente a mamá.\nPastel individual a $250.\nPide al 55 1111 2222.' }],
      pasos: [{ titulo: 'Ponlo con tus colores' }],
      tareas: [{ titulo: 'Imprime 50 volantes' }],
      faltan: [],
    });
    const r = await construirEncargo(contexto({ instruccion: 'Un volante para el 10 de mayo', ia }));
    const vista = JSON.stringify(r.vista);
    expect(vista).toContain('Pastel individual a [tu precio]');
    expect(vista).toContain('Pide al [tu número]');
    expect(vista).toContain('10 de mayo');
    expect(vista).toContain('me falta');
    expect(r.preguntas).toHaveLength(1);
    expect(r.preguntas![0].texto.match(/\?/g)).toHaveLength(1);
    expect(r.preguntas![0].botones?.[0]).toEqual({ valor: 'despues', texto: 'Después' });
    expect(r.tareas?.[0]).toMatchObject({ titulo: 'Imprime 50 volantes', clave: 'imprime_50_volantes' });
    expect(r.inspeccion?.rubrica).toContain('Un volante para el 10 de mayo');
  });

  it('el aviso de lo que falta solo habla de corchetes si de verdad los hay, y sin mayúsculas a media frase', async () => {
    const conEspacio = iaQueContesta({
      titulo: 'Volante',
      queEs: 'Tu volante.',
      piezas: [{ titulo: 'Texto', texto: 'Pastel individual a [tu precio por pieza].' }],
      pasos: [],
      tareas: [],
      faltan: ['Tu precio por pieza'],
    });
    const r1 = await construirEncargo(contexto({ instruccion: 'Un volante con el pastel individual', ia: conEspacio }));
    const aviso1 = r1.vista.filter((b) => b.tipo === 'aviso').map((b) => (b as { texto: string }).texto).at(-1);
    expect(aviso1).toBe('Para dejarlo completo me falta tu precio por pieza. Le dejé su lugar entre corchetes; cuando lo tengas, dímelo en nuestra plática y lo completo.');

    const sinEspacio = iaQueContesta({
      titulo: 'Volante',
      queEs: 'Tu volante.',
      piezas: [{ titulo: 'Texto', texto: 'Pastel individual hecho en casa, en [tus sabores].' }],
      pasos: [],
      tareas: [],
      faltan: ['Sabores disponibles', 'Si haces entrega a domicilio'],
    });
    const r2 = await construirEncargo(contexto({ instruccion: 'Un volante con el pastel individual', ia: sinEspacio }));
    const aviso2 = r2.vista.filter((b) => b.tipo === 'aviso').map((b) => (b as { texto: string }).texto).at(-1);
    expect(aviso2).toBe('Para dejarlo completo me faltan sabores disponibles y si haces entrega a domicilio. Cuando lo tengas, dímelo en nuestra plática y lo completo.');
  });

  it('el precio que sí dio el dueño se respeta', async () => {
    const ia = iaQueContesta({ titulo: 'Volante', queEs: 'Tu volante.', piezas: [{ titulo: 'Texto', texto: 'Pastel individual a $250.' }], pasos: [], tareas: [], faltan: [] });
    const r = await construirEncargo(contexto({ instruccion: 'Un volante con el pastel individual a $250', ia }));
    expect(JSON.stringify(r.vista)).toContain('a $250');
    expect(r.preguntas ?? []).toHaveLength(0);
  });

  it('"otra versión de mi logo" no se escribe en palabras: dice dónde sale (su habitación «Logo»), sin IA', async () => {
    let llamada = false;
    const ia = { ...iaSimulada, generarEstructurado: (async () => ((llamada = true), { dato: null, uso: USO })) as unknown as IA['generarEstructurado'] };
    const r = await construirEncargo({ ...contexto({ instruccion: 'Quiero otra versión de mi logo, más moderno', ia }), otros: [{ tipo: 'logo', estado: 'listo', contenido: null, publicadoUrl: null, archivos: [] }] } as unknown as ContextoConstruccion);
    expect(llamada).toBe(false);
    expect(r.titulo).toBe('Tu logo');
    expect(JSON.stringify(r.vista)).toContain('la hago en su habitación «Logo»');
    expect(r.archivos).toEqual([]);
  });

  it('qué lo ve un asesor y qué no: una pieza o un cambio a lo hecho sí se hacen aunque hablen de ventas', () => {
    expect(fueraDelEncargo('Hazme un volante para vender más pasteles en Navidad')).toBe(false);
    expect(fueraDelEncargo('Quiero 3 publicaciones para tener más ventas')).toBe(false);
    expect(fueraDelEncargo('Ponle que es para vender más')).toBe(false);
    expect(fueraDelEncargo('Hazme un volante para el 10 de mayo')).toBe(false);
    expect(fueraDelEncargo('¿Cómo le hago para vender más?')).toBe(true);
    expect(fueraDelEncargo('¿Cuánto debo cobrar por un pastel de bodas?')).toBe(true);
    expect(fueraDelEncargo('Hazme un contrato para mis clientes')).toBe(true);
    expect(fueraDelEncargo('Ayúdame con mis facturas')).toBe(true);
    expect(pidePieza('¿Me haces un cartel para mi local?')).toBe(true);
    expect(pidePieza('¿Quién me hace un volante?')).toBe(false);
  });

  it('fuera de alcance (cobros, facturas…): no se hace ni se llama a la IA; se dice con cariño que lo ve un asesor', async () => {
    let llamada = false;
    const ia = { ...iaSimulada, generarEstructurado: (async () => ((llamada = true), { dato: null, uso: USO })) as unknown as IA['generarEstructurado'] };
    const r = await construirEncargo(contexto({ instruccion: '¿Cuánto debo cobrar por un pastel de bodas?', ia }));
    expect(llamada).toBe(false);
    expect(JSON.stringify(r.vista)).toContain('asesor de Punto Empresarios');
  });

  it('al rehacer, ajusta lo anterior con lo que dijo (y su número ya no es inventado)', async () => {
    let recibido = '';
    const ia = {
      ...iaSimulada,
      modo: 'real' as const,
      generarEstructurado: (async (o: { entrada: string }) => {
        recibido = o.entrada;
        return { dato: { titulo: 'Volante', queEs: 'Tu volante.', piezas: [{ titulo: 'Texto', texto: 'Pastel a $300.' }], pasos: [], tareas: [], faltan: [] }, uso: USO };
      }) as unknown as IA['generarEstructurado'],
    };
    const anterior = { numero: 1, comentarioDueno: null, contenido: { pedido: 'Un volante', titulo: 'Volante', piezas: [{ titulo: 'Texto', texto: 'Pastel a [tu precio].' }] } };
    const r = await construirEncargo(contexto({ instruccion: 'El pastel cuesta $300', ia, anterior }));
    expect(JSON.parse(recibido)).toMatchObject({ pedido: 'Un volante', ajuste_o_dato_que_faltaba: 'El pastel cuesta $300' });
    expect(JSON.stringify(r.vista)).toContain('Pastel a $300');
    expect((r.contenido as { pedido: string }).pedido).toBe('Un volante');
  });
});

/* ───────────── El mini-chat de esa habitación ───────────── */

function entorno(): EntornoTrabajo {
  const limite = Date.now() + 250_000;
  return { ia: iaSimulada, limite, quedaMs: () => limite - Date.now(), bitacora: () => undefined };
}
const trabajoHormiga = (negocioId: string, rama: ClaveRama): Trabajo => ({ id: 't', negocioId, tipo: 'platica', hormiga: rama, objetivoId: null, datos: {}, intentos: 0 });

/** Un negocio con la habitación "Trabajo personalizado" de Marca y su pregunta en el hilo. */
async function conTrabajoPersonalizado(m: Memoria): Promise<{ id: string; camara: Camara }> {
  const id = m.crear('Vendo pasteles para bodas, se llama Dulce Lupita');
  const base = m.abrirTunel(id, 'marca')[0];
  const camara: Camara = { ...base, id: 'cam-personalizado', clave: 'marca.personalizado', titulo: 'Trabajo personalizado', estado: 'por_revisar' };
  m.emitir(id, { tipo: 'tunel.creado', datos: { hormiga: 'marca', camaras: [camara] } } as never);
  await m.nucleo.decir(id, 'marca', { texto: 'Ya terminé lo básico de tu marca. ¿En qué me pongo a trabajar ahora?', camaraId: camara.id });
  return { id, camara };
}

describe('B3 · encargo: el mini-chat solo contesta corto (la ruta ya lo mandó a construir)', () => {
  it('lo que pide → "¡Va! Me pongo a trabajar en tu volante." sin construir otra vez', async () => {
    const m = crearMemoria();
    const { id, camara } = await conTrabajoPersonalizado(m);
    m.dueno(id, 'marca', 'Hazme un volante para el día de las madres');
    await turnoHormiga(m, trabajoHormiga(id, 'marca'), entorno());
    const ultimo = m.hilo(id, 'marca').at(-1)!;
    expect(ultimo.texto).toBe('¡Va! Me pongo a trabajar en tu volante. Te aviso aquí cuando esté listo.');
    expect(ultimo.camaraId).toBe(camara.id);
    expect(m.llamadas.filter((l) => l.metodo === 'solicitarConstruccion')).toHaveLength(0);

    m.dueno(id, 'marca', 'Escríbeme 5 ideas de publicaciones para diciembre');
    await turnoHormiga(m, trabajoHormiga(id, 'marca'), entorno());
    expect(m.hilo(id, 'marca').at(-1)?.texto).toBe('¡Va! Me pongo a trabajar en eso. Te aviso aquí cuando esté listo.');
  });

  it('una pregunta no construye nada: "¿cómo lo descargo?" e "¿lo imprimo?" se contestan; "¿qué me recomiendas?", ideas; otra, su plática de siempre', async () => {
    const m = crearMemoria();
    const { id, camara } = await conTrabajoPersonalizado(m);
    const contestar = async (texto: string) => {
      m.dueno(id, 'marca', texto);
      await turnoHormiga(m, trabajoHormiga(id, 'marca'), entorno());
      return m.hilo(id, 'marca').at(-1)!;
    };
    expect(await contestar('¿Cómo lo descargo?')).toMatchObject({ texto: 'En su ficha toca "Me gusta" y luego "Descárgalo": se guarda en tu celular o en tu computadora.', camaraId: camara.id });
    expect((await contestar('¿Dónde lo imprimo?')).texto).toBe('En la papelería o imprenta que uses: descárgalo desde su ficha y llévales el archivo.');
    expect((await contestar('¿Cuánto cuesta imprimirlo?')).texto).toBe('Eso depende de la papelería o imprenta que uses: descárgalo desde su ficha y ahí te dicen cuánto.');
    expect((await contestar('¿Lo puedo imprimir en blanco y negro?')).texto).toBe('Sí: descárgalo desde su ficha y llévalo a imprimir a la papelería o imprenta que uses.');
    expect((await contestar('¿Lo puedo subir a Facebook?')).texto).toBe('¡Claro! Es tuyo: descárgalo desde su ficha y úsalo donde quieras, en WhatsApp, en tus redes o impreso.');
    expect((await contestar('¿Le puedo cambiar algo?')).texto).toBe('¡Claro! En su ficha toca "Hazlo de nuevo" y escríbeme qué le cambiarías.');
    // "¿Me lo puedes hacer más grande?" sí es un encargo (lo hago yo).
    expect((await contestar('¿Me lo puedes hacer más grande?')).texto).toBe('¡Va! Me pongo a trabajar en eso. Te aviso aquí cuando esté listo.');
    expect((await contestar('¿Qué me recomiendas?')).texto).toMatch(/^Te propongo, por ejemplo: /);
    expect((await contestar('¿Cuánto tarda en estar listo?')).texto).not.toMatch(/^Te propongo/);
    expect(m.llamadas.filter((l) => l.metodo === 'solicitarConstruccion')).toHaveLength(0);
  });

  it('"otra versión de mi logo" (Marca lo ofrece): se rehace su «Logo» con lo que dijo, sin pedirlo dos veces', async () => {
    expect(pideLogo('Quiero otra versión de mi logo, más moderno')).toBe(true);
    expect(pideLogo('Cambia mi logo')).toBe(true);
    expect(pideLogo('quiero un logo nuevo')).toBe(true);
    expect(pideLogo('Hazme un volante con mi logo')).toBe(false);
    expect(pideLogo('ponle mi logo más grande')).toBe(false);
    expect(pideLogo('¿Quedó con mi logo?')).toBe(false);
    const m = crearMemoria();
    const { id, camara } = await conTrabajoPersonalizado(m);
    const logo = (await m.nucleo.leerEstado(id)).camaras.find((c) => c.clave === 'marca.logo')!;
    m.emitir(id, { tipo: 'camara.estado', datos: { ...logo, estado: 'esperando_visto_bueno', entregableId: 'ent-logo' } });
    m.dueno(id, 'marca', 'Quiero otra versión de mi logo, más moderno');
    await turnoHormiga(m, trabajoHormiga(id, 'marca'), entorno());
    expect(m.hilo(id, 'marca').at(-1)).toMatchObject({ texto: `¡Va! Tu nueva versión del logo sale en «${logo.titulo}». Te aviso aquí cuando esté lista.`, camaraId: logo.id });
    const pedidas = m.llamadas.filter((l) => l.metodo === 'solicitarConstruccion');
    expect(pedidas).toHaveLength(1);
    expect(JSON.stringify(pedidas[0].args)).toContain(logo.id);
    expect(JSON.stringify(pedidas[0].args)).toContain('más moderno');
    // Si ya va de nuevo, no se pide otra vez.
    m.emitir(id, { tipo: 'camara.estado', datos: { ...logo, estado: 'construyendo', entregableId: 'ent-logo' } });
    await m.nucleo.decir(id, 'marca', { texto: '¿Qué más quieres que haga?', camaraId: camara.id });
    m.dueno(id, 'marca', 'Cambia mi logo');
    await turnoHormiga(m, trabajoHormiga(id, 'marca'), entorno());
    expect(m.hilo(id, 'marca').at(-1)?.texto).toBe(`¡Va! Tu nueva versión del logo sale en «${logo.titulo}», que ya va de nuevo. Te aviso aquí cuando esté lista.`);
    expect(m.llamadas.filter((l) => l.metodo === 'solicitarConstruccion')).toHaveLength(1);
  });

  it('contesta lo que le faltaba a su trabajo → se le agradece el dato', async () => {
    const m = crearMemoria();
    const { id, camara } = await conTrabajoPersonalizado(m);
    await m.nucleo.decir(id, 'marca', { texto: 'Para dejarlo completo me falta tu precio por pieza. ¿Me lo pasas?', camaraId: camara.id });
    m.dueno(id, 'marca', 'Cuesta $35 cada uno');
    await turnoHormiga(m, trabajoHormiga(id, 'marca'), entorno());
    expect(m.hilo(id, 'marca').at(-1)).toMatchObject({ texto: '¡Gracias! Con eso lo completo. Te aviso aquí cuando esté listo.', camaraId: camara.id });
    expect(m.llamadas.filter((l) => l.metodo === 'solicitarConstruccion')).toHaveLength(0);
  });

  it('"Hazme un volante para vender más" se toma como encargo, no como tema del asesor', async () => {
    const m = crearMemoria();
    const { id, camara } = await conTrabajoPersonalizado(m);
    m.dueno(id, 'marca', 'Hazme un volante para vender más pasteles en Navidad');
    await turnoHormiga(m, trabajoHormiga(id, 'marca'), entorno());
    expect(m.hilo(id, 'marca').at(-1)).toMatchObject({ texto: '¡Va! Me pongo a trabajar en tu volante. Te aviso aquí cuando esté listo.', camaraId: camara.id });
    expect((await m.nucleo.leerEstado(id)).asesor).toHaveLength(0);
  });

  it('"No, gracias" no es un encargo; un cobro se anota para el asesor', async () => {
    const m = crearMemoria();
    const { id } = await conTrabajoPersonalizado(m);
    m.dueno(id, 'marca', 'No, gracias');
    await turnoHormiga(m, trabajoHormiga(id, 'marca'), entorno());
    expect(m.hilo(id, 'marca').at(-1)?.texto).toBe('¡Va! Aquí estoy cuando quieras pedirme algo.');
    await m.nucleo.decir(id, 'marca', { texto: '¿En qué me pongo a trabajar ahora?', camaraId: 'cam-personalizado' });
    m.dueno(id, 'marca', '¿Cuánto debo cobrar por un pastel de bodas?');
    await turnoHormiga(m, trabajoHormiga(id, 'marca'), entorno());
    expect(m.hilo(id, 'marca').at(-1)?.texto).toContain('asesor de Punto Empresarios');
    expect((await m.nucleo.leerEstado(id)).asesor.length).toBe(1);
  });
});

describe('B3 · dominio ocupado: "Ya es mío" no lo manda a "Hazlo de nuevo"', () => {
  it('se anota como suyo y se le dice qué sigue; "No es mío" → las otras opciones', async () => {
    const m = crearMemoria();
    const id = m.crear('Vendo pasteles para bodas, se llama Dulce Lupita');
    m.abrirTunel(id, 'infraestructura');
    const pregunta = 'Notamos que dulcelupita.com ya aparece ocupado. Si ya es tuyo, avísanos para tomarlo en cuenta; si no, revisa las otras opciones de arriba.';
    const botones = [
      { valor: 'es_mio', texto: 'Ya es mío' },
      { valor: 'no_es_mio', texto: 'No es mío' },
    ];
    await m.nucleo.decir(id, 'infraestructura', { texto: pregunta, botones });
    m.dueno(id, 'infraestructura', 'Ya es mío');
    await turnoHormiga(m, trabajoHormiga(id, 'infraestructura'), entorno());
    expect(m.hilo(id, 'infraestructura').at(-1)?.texto).toBe('¡Qué bien que dulcelupita.com ya es tuyo! Lo anoto para tomarlo en cuenta en tu página.');
    expect(m.perfil(id).notas?.dominio_propio).toBe('dulcelupita.com');
    // Su revisión de dominios se vuelve a correr con eso (la alerta de "ocupado" no aplica si es suyo).
    expect(m.llamadas.find((l) => l.metodo === 'solicitarRevision')?.args[2]).toMatchObject({ camaras: ['infra.dominio'] });
    await m.nucleo.decir(id, 'infraestructura', { texto: pregunta, botones });
    m.dueno(id, 'infraestructura', 'No es mío');
    await turnoHormiga(m, trabajoHormiga(id, 'infraestructura'), entorno());
    expect(m.hilo(id, 'infraestructura').at(-1)?.texto).toContain('cualquiera de las otras opciones');
  });
});

describe('B3 · encargo: lo que no es un pedido se contesta sin decir que ya se puso a trabajar', () => {
  it('"¿Qué me recomiendas?" → ideas para elegir; "Sí" → qué quiere que haga', async () => {
    const m = crearMemoria();
    const { id } = await conTrabajoPersonalizado(m);
    m.dueno(id, 'marca', '¿Qué me recomiendas?');
    await turnoHormiga(m, trabajoHormiga(id, 'marca'), entorno());
    expect(m.hilo(id, 'marca').at(-1)?.texto).toBe('Te propongo, por ejemplo: un volante, una tarjeta, otra versión de tu logo. Dime cuál quieres y me pongo a trabajar.');
    await m.nucleo.decir(id, 'marca', { texto: '¿En qué me pongo a trabajar ahora?', camaraId: 'cam-personalizado' });
    m.dueno(id, 'marca', 'Sí');
    await turnoHormiga(m, trabajoHormiga(id, 'marca'), entorno());
    expect(m.hilo(id, 'marca').at(-1)?.texto).toBe('¡Va! Dime qué quieres que haga. Por ejemplo: un volante, una tarjeta, otra versión de tu logo.');
  });
});

describe('B3 · encargo con imagen (volante, tarjeta…): se entrega dibujado con su marca', () => {
  const pedidas: PeticionPlantilla[] = [];
  const original = { ...dibujante };
  beforeAll(() => {
    dibujante.arte = async () => ({ bytes: new Uint8Array([137, 80, 78, 71]), mime: 'image/png' });
    dibujante.componer = async (p) => {
      pedidas.push(p);
      return { bytes: new Uint8Array([137, 80, 78, 71]), mime: 'image/png', ancho: 1080, alto: 1350, plantilla: p.plantilla ?? 'auto' };
    };
  });
  afterAll(() => {
    Object.assign(dibujante, original);
  });

  /** Con dónde guardar la imagen (y, si se quiere, fotos suyas que se pueden leer). */
  function conArchivos(c: ContextoConstruccion, fotos: Record<string, string> = {}): ContextoConstruccion {
    let n = 0;
    return {
      ...c,
      negocio: { ...c.negocio, perfil: { ...c.negocio.perfil, ...(Object.keys(fotos).length ? { fotos: Object.keys(fotos) } : {}) } },
      archivos: {
        guardar: async (a) => {
          n++;
          return { id: `a${n}`, nombre: a.nombre, mime: a.mime, peso: a.bytes.byteLength, url: `/f/a${n}/${a.nombre}` };
        },
        leer: async (id) => (fotos[id] ? { nombre: `${id}.jpg`, mime: fotos[id] as string, bytes: new Uint8Array([255, 216, 255]) } : null),
        traer: async () => null,
      },
    };
  }

  it('qué pedidos llevan imagen y en qué forma, la fecha que dijo y cómo lo pide con palabras', () => {
    expect(formatoDePedido('Hazme un volante para el 10 de mayo')).toBe('vertical');
    expect(formatoDePedido('Quiero tarjetas de presentación')).toBe('horizontal');
    expect(formatoDePedido('Una publicación para el buen fin')).toBe('cuadrado');
    expect(formatoDePedido('Una historia para Instagram del pastel nuevo')).toBe('historia');
    expect(formatoDePedido('Escríbeme la historia de mi negocio para mi página')).toBeNull();
    expect(formatoDePedido('Más publicaciones para diciembre')).toBeNull();
    expect(nombreDeLaPieza('Quiero tarjetas de presentación')).toBe('Tu tarjeta');
    expect(nombreDeLaPieza('unas invitaciones para la reapertura')).toBe('Tu invitación');
    expect(ocasionDe('Hazme un volante para el 10 de mayo')).toBe('10 de mayo');
    expect(ocasionDe('un cartel para el día de las madres, porfa')).toBe('Día de las madres');
    expect(ocasionDe('un volante para repartir en la colonia')).toBeNull();
    expect(estiloDeTexto('Hazlo con la foto que te acabo de mandar.')).toBe('fotos');
    expect(estiloDeTexto('mejor con un dibujito')).toBe('ilustraciones');
    expect(estiloDeTexto('solo con mis colores')).toBe('colores');
    expect(estiloDeTexto('ponle el precio')).toBeNull();
    expect(estiloDeTexto('Ilustraciones')).toBe('ilustraciones');
    expect(estiloDeTexto('hazlo de dibujitos')).toBe('ilustraciones');
    // Describir la imagen no es pedir ese estilo (lo escribe la IA o la Inspectora).
    expect(estiloDeTexto('Usa la imagen nueva que mandó el dueño (ilustración de pastel rosa) como imagen principal.')).toBeNull();
    expect(estiloDeTexto('El dibujo es un pastel de tres pisos, que parece de boda.')).toBeNull();
  });

  it('sin IA: el volante sale dibujado con su frase, la fecha que dijo y su WhatsApp, y pregunta cómo lo prefiere', async () => {
    pedidas.length = 0;
    const r = await construirEncargo(conArchivos(contexto({ instruccion: 'Hazme un volante para el 10 de mayo', whatsapp: '522221234567' })));
    const p = pedidas[0] as PeticionPlantilla;
    expect(p).toMatchObject({ formato: 'vertical', plantilla: 'promocion', titulo: 'Pasteles que cuentan tu historia', etiqueta: '10 de mayo' });
    expect(p.llamada).toContain('222 123 4567');
    // Con ilustraciones va el dibujo de su giro (no lo adivina el motor).
    expect(p.foto?.byteLength).toBeGreaterThan(0);
    expect(JSON.stringify({ ...p, kit: null })).not.toContain('[');
    expect(r.vista.find((b) => b.tipo === 'imagen')).toMatchObject({ titulo: 'Tu volante', url: '/f/a1/volante.png' });
    expect(r.vista.find((b) => b.tipo === 'opciones')).toMatchObject({ pregunta: '¿Cómo prefieres tu volante?', elegida: 'estilo_ilustraciones' });
    // Cada estilo enseña cómo quedaría (la elegida, con la imagen de esta versión); con fotos, sin fotos suyas, su
    // descripción. Las vistas previas no se descargan.
    const opciones = (r.vista.find((b) => b.tipo === 'opciones') as Extract<BloqueVista, { tipo: 'opciones' }>).opciones;
    expect(opciones.map((o) => o.imagenUrl ?? null)).toEqual([null, '/f/a1/volante.png', '/f/a2/volante-colores.png']);
    expect(pedidas.map((x) => x.plantilla)).toEqual(['promocion', 'tipografia']);
    expect(r.archivos.map((a) => a.nombre)).toEqual(['volante.png']);
    expect((r.contenido as { imagen?: { estilo: string; formato: string } }).imagen).toMatchObject({ estilo: 'ilustraciones', formato: 'vertical' });
    // Cómo usarlo: descargarlo, no diseñarlo.
    expect(JSON.stringify(r.vista)).toContain('Descárgalo');
  });

  it('con IA que inventa un precio y un teléfono en la imagen: esas líneas no se dibujan (lo demás sí)', async () => {
    pedidas.length = 0;
    const ia = iaQueContesta({
      titulo: 'Volante del 10 de mayo',
      queEs: 'Tu volante para el 10 de mayo, listo para mandar.',
      piezas: [{ titulo: 'Texto para WhatsApp', texto: 'Este 10 de mayo consiente a mamá con un pastel hecho a mano.' }],
      pasos: [],
      tareas: [],
      faltan: [],
      imagen: { titulo: 'Consiente a mamá este 10 de mayo', texto: 'Pastel individual a $250', etiqueta: '10 de mayo', llamada: 'Pídelo al 55 9876 5432' },
    });
    const r = await construirEncargo(conArchivos(contexto({ instruccion: 'Hazme un volante para el 10 de mayo', ia })));
    const p = pedidas[0] as PeticionPlantilla;
    expect(p.titulo).toBe('Consiente a mamá este 10 de mayo');
    expect(p.etiqueta).toBe('10 de mayo');
    expect(p.texto).toBeUndefined();
    expect(p.llamada).toBeUndefined();
    expect(r.vista.some((b) => b.tipo === 'imagen')).toBe(true);
  });

  it('la vuelta de corrección de la Inspectora solo pule los textos: no cambia el estilo ni lo manda con un asesor', async () => {
    pedidas.length = 0;
    const primera = await construirEncargo(conArchivos(contexto({ instruccion: 'Hazme un volante para el 10 de mayo', whatsapp: '522221234567' })));
    expect((primera.contenido as { imagen: { estilo: string } }).imagen.estilo).toBe('ilustraciones');
    let recibido = '';
    const ia = {
      ...iaSimulada,
      modo: 'real' as const,
      generarEstructurado: (async (o: { entrada: string }) => {
        recibido = o.entrada;
        return {
          dato: {
            titulo: 'Volante',
            queEs: 'Tu volante para el 10 de mayo.',
            piezas: [{ titulo: 'Texto', texto: 'Consiente a mamá con un pastel de Dulce Lupita.' }],
            pasos: [],
            tareas: [],
            faltan: [],
            imagen: { titulo: 'Consiente a mamá este 10 de mayo', texto: null, etiqueta: '10 de mayo', llamada: null },
          },
          uso: USO,
        };
      }) as unknown as IA['generarEstructurado'],
    };
    const correcciones = 'Correcciones de la revisión de calidad (aplícalas todas):\n- Di "clientes" y no "clientas", para no perder ventas.\n- Usa una foto del pastel individual en vez del dibujo.';
    pedidas.length = 0;
    const segunda = await construirEncargo(
      conArchivos(
        contexto({
          instruccion: `Hazme un volante para el 10 de mayo\n\n${correcciones}`,
          ia,
          whatsapp: '522221234567',
          anterior: { numero: 1, contenido: primera.contenido, comentarioDueno: null },
        }),
      ),
    );
    expect(segunda.titulo).not.toBe('Lo ve un asesor');
    const entrada = JSON.parse(recibido);
    expect(entrada.correcciones_de_calidad).toContain('clientes');
    expect(entrada.ajuste_o_dato_que_faltaba).toBeUndefined();
    expect(entrada.lo_anterior.imagen.titulo).toBe('Pasteles que cuentan tu historia');
    expect((segunda.contenido as { imagen: { estilo: string; titulo: string } }).imagen).toMatchObject({ estilo: 'ilustraciones', titulo: 'Consiente a mamá este 10 de mayo' });
    expect(pedidas[0]?.titulo).toBe('Consiente a mamá este 10 de mayo');
  });

  it('"Ahora unas tarjetas" sobre un volante ya hecho es otro trabajo: sale nuevo, con su forma y su nombre', async () => {
    const antes = 'Hazme un volante para el 10 de mayo';
    expect(esOtroPedido('Ahora unas tarjetas de presentación', antes)).toBe(true);
    expect(esOtroPedido('¡Gracias! Ahora hazme una invitación para la reapertura', antes)).toBe(true);
    expect(esOtroPedido('Hazme otro volante para Navidad', antes)).toBe(true);
    expect(esOtroPedido('Hazme el volante más bonito', antes)).toBe(false);
    expect(esOtroPedido('Hazme un volante más bonito', antes)).toBe(false);
    expect(esOtroPedido('Ponle letras más grandes', antes)).toBe(false);
    expect(esOtroPedido('Necesito una letra más grande', antes)).toBe(false);
    expect(esOtroPedido('Cuesta $35 cada uno', antes)).toBe(false);
    pedidas.length = 0;
    const volante = await construirEncargo(conArchivos(contexto({ instruccion: antes })));
    pedidas.length = 0;
    const otra = 'Ahora unas tarjetas de presentación';
    const r = await construirEncargo(conArchivos(contexto({ instruccion: otra, anterior: { numero: 1, contenido: volante.contenido, comentarioDueno: otra } })));
    expect(pedidas[0]?.formato).toBe('horizontal');
    expect(pedidas[0]?.etiqueta ?? null).toBeNull();
    expect(r.vista.find((b) => b.tipo === 'imagen')).toMatchObject({ titulo: 'Tu tarjeta' });
    expect(r.vista.find((b) => b.tipo === 'opciones')).toMatchObject({ pregunta: '¿Cómo prefieres tu tarjeta?' });
    expect((r.contenido as { pedido: string }).pedido).toBe(otra);
  });

  it('si acaba de mandar una foto, se usa aunque la instrucción de la IA diga "ilustración" (salvo que él pida otro estilo)', () => {
    const conFoto = (texto: string) =>
      ({
        ...contexto({ instruccion: null }),
        hilo: [{ id: 'm1', hilo: 'marca', autor: 'dueno', texto, botones: [], tarjetas: [], adjuntos: [{ id: 'f1', nombre: 'pastel.jpg', mime: 'image/jpeg', peso: 3, url: '/f/f1' }], pide: null, camaraId: null, creadoEn: '' }],
      }) as unknown as ContextoConstruccion;
    const dichoDeLaIA = 'Usa la imagen nueva que mandó el dueño (ilustración de pastel rosa) como imagen principal del volante.';
    expect(estiloDeEstaVez(conFoto('Usa esta foto para mi volante'), { dicho: dichoDeLaIA, anterior: 'ilustraciones' })).toBe('fotos');
    expect(estiloDeEstaVez(conFoto(''), { dicho: dichoDeLaIA, anterior: 'colores' })).toBe('fotos');
    expect(estiloDeEstaVez(conFoto('Mejor hazlo con dibujitos, la foto es para que veas el pastel'), { dicho: dichoDeLaIA })).toBe('ilustraciones');
  });

  it('si la IA le escribe texto a una imagen que el pedido no nombra ("3 publicaciones"), también se dibuja', async () => {
    const ia = iaQueContesta({
      titulo: 'Tres publicaciones para diciembre',
      queEs: 'Te dejo tres publicaciones. La imagen va con la primera y puedes usarla en las tres.',
      piezas: [
        { titulo: 'Publicación 1: Posadas', texto: '¡Llegaron las posadas! Pide tu pastel por WhatsApp.' },
        { titulo: 'Publicación 2: Navidad', texto: 'Una Navidad más dulce.' },
      ],
      pasos: [{ titulo: 'Descarga la imagen', detalle: 'Te sirve para las tres publicaciones.' }],
      tareas: [],
      faltan: [],
      imagen: { titulo: 'Una Navidad más dulce', texto: null, etiqueta: 'Diciembre', llamada: null },
    });
    pedidas.length = 0;
    const r = await construirEncargo(conArchivos(contexto({ instruccion: 'Hazme 3 publicaciones para diciembre', ia })));
    expect(pedidas[0]).toMatchObject({ formato: 'cuadrado', titulo: 'Una Navidad más dulce' });
    expect(r.vista.find((b) => b.tipo === 'imagen')).toMatchObject({ titulo: 'Tu publicación' });
    expect(r.archivos.map((a) => a.nombre)).toEqual(['publicacion.png']);
    // Sin texto para una imagen, no se dibuja nada (como antes).
    pedidas.length = 0;
    const soloTextos = iaQueContesta({ titulo: 'Tres publicaciones', queEs: 'Tres publicaciones.', piezas: [{ titulo: 'Uno', texto: 'Hola.' }], pasos: [], tareas: [], faltan: [] });
    const r2 = await construirEncargo(conArchivos(contexto({ instruccion: 'Hazme 3 publicaciones para diciembre', ia: soloTextos })));
    expect(pedidas).toHaveLength(0);
    expect(r2.archivos).toEqual([]);
  });

  it('"un volante para vender más" sí se hace: es una pieza de su marca, no un tema del asesor', async () => {
    pedidas.length = 0;
    const r = await construirEncargo(conArchivos(contexto({ instruccion: 'Hazme un volante para vender más pasteles en Navidad' })));
    expect(r.titulo).not.toBe('Lo ve un asesor');
    expect((r.contenido as { fueraDeAlcance?: boolean }).fueraDeAlcance).toBeUndefined();
    expect(r.vista.some((b) => b.tipo === 'imagen')).toBe(true);
    // "¿Cómo le hago para vender más?" sí lo ve un asesor.
    const asesor = await construirEncargo(conArchivos(contexto({ instruccion: '¿Cómo le hago para vender más?' })));
    expect(asesor.titulo).toBe('Lo ve un asesor');
  });

  it('la primera vez cuenta cómo lo pidió: "un volante con ilustraciones" o "solo con mis colores"', async () => {
    pedidas.length = 0;
    const r = await construirEncargo(conArchivos(contexto({ instruccion: 'Hazme una tarjeta solo con mis colores' })));
    expect((r.contenido as { imagen: { estilo: string } }).imagen.estilo).toBe('colores');
    expect(pedidas[0]?.plantilla).toBe('tipografia');
    expect(r.vista.find((b) => b.tipo === 'opciones')).toMatchObject({ elegida: 'estilo_colores' });
  });

  it('al elegir "Solo mis colores" se vuelve a dibujar con los mismos textos, sin volver a escribirlos', async () => {
    pedidas.length = 0;
    const primera = await construirEncargo(conArchivos(contexto({ instruccion: 'Hazme un volante para el 10 de mayo' })));
    const iaQueNoDebe: IA = {
      ...iaSimulada,
      modo: 'real',
      generarEstructurado: (async () => {
        throw new Error('no debía volver a escribir los textos');
      }) as IA['generarEstructurado'],
    };
    const c = conArchivos(contexto({ instruccion: null, ia: iaQueNoDebe, anterior: { numero: 1, contenido: primera.contenido, comentarioDueno: null } }));
    pedidas.length = 0;
    const r = await construirEncargo({ ...c, opcionElegida: 'estilo_colores', version: 2 });
    expect(pedidas[0]?.plantilla).toBe('tipografia');
    expect(r.vista.find((b) => b.tipo === 'opciones')).toMatchObject({ elegida: 'estilo_colores' });
    expect(r.vista.filter((b) => b.tipo === 'texto')).toEqual(primera.vista.filter((b) => b.tipo === 'texto'));
  });

  it('"Hazlo con la foto que te acabo de mandar" lo dibuja con su foto más nueva; "con fotos" sin ninguna foto lo dice', async () => {
    pedidas.length = 0;
    const primera = await construirEncargo(conArchivos(contexto({ instruccion: 'Hazme un volante para el 10 de mayo' })));
    const c = conArchivos(contexto({ instruccion: 'Hazlo con la foto que te acabo de mandar.', anterior: { numero: 1, contenido: primera.contenido, comentarioDueno: null } }), {
      vieja: 'image/jpeg',
      nueva: 'image/jpeg',
    });
    pedidas.length = 0;
    const conSuFoto = await construirEncargo({ ...c, version: 2 });
    const conFoto = pedidas[0] as PeticionPlantilla;
    expect(conFoto.foto?.byteLength).toBeGreaterThan(0);
    expect(conFoto.plantilla).toBe('promocion');
    // Una foto va en JPEG (más ligera); lo demás, en PNG.
    expect(conFoto.salida).toBe('jpeg');
    expect(pedidas.slice(1).map((x) => x.salida)).toEqual(['png', 'png']);
    // Con fotos suyas, los tres estilos tienen vista previa.
    const tres = (conSuFoto.vista.find((b) => b.tipo === 'opciones') as Extract<BloqueVista, { tipo: 'opciones' }>).opciones;
    expect(tres.every((o) => o.imagenUrl)).toBe(true);

    pedidas.length = 0;
    const sinFotos = await construirEncargo({ ...conArchivos(contexto({ instruccion: null, anterior: { numero: 1, contenido: primera.contenido, comentarioDueno: null } })), opcionElegida: 'estilo_fotos', version: 2 });
    expect(pedidas[0]?.plantilla).toBe('tipografia');
    expect(JSON.stringify(sinFotos.vista)).toContain('mándamela en nuestra plática');
    // Quedó con sus colores: esa es la vista previa de "Solo mis colores"; "Con fotos" enseña cómo mandarla.
    const sinFoto = (sinFotos.vista.find((b) => b.tipo === 'opciones') as Extract<BloqueVista, { tipo: 'opciones' }>).opciones;
    expect(sinFoto.map((o) => o.imagenUrl ?? null)).toEqual([null, '/f/a2/volante-ilustraciones.png', '/f/a1/volante.png']);
  });

  it('lo que no lleva imagen no pregunta estilos; y si no se pudo dibujar, quedan los textos con un aviso', async () => {
    const r = await construirEncargo(conArchivos(contexto({ instruccion: 'Más publicaciones para diciembre' })));
    expect(r.vista.some((b) => b.tipo === 'imagen' || b.tipo === 'opciones')).toBe(false);
    expect(r.archivos).toEqual([]);

    dibujante.componer = async () => {
      throw new Error('sin memoria');
    };
    try {
      const sin = await construirEncargo(conArchivos(contexto({ instruccion: 'Hazme un volante para el 10 de mayo' })));
      expect(sin.vista.some((b) => b.tipo === 'imagen')).toBe(false);
      expect(JSON.stringify(sin.vista)).toContain('no pude dibujar');
      expect(sin.vista.some((b) => b.tipo === 'texto')).toBe(true);
    } finally {
      dibujante.componer = async (p) => {
        pedidas.push(p);
        return { bytes: new Uint8Array([137, 80, 78, 71]), mime: 'image/png', ancho: 1080, alto: 1350, plantilla: p.plantilla ?? 'auto' };
      };
    }
  });
});

describe('B3 · fotos que manda el dueño y tareas de su "Trabajo personalizado" (con K y D5)', () => {
  const dibujada: ArchivoRef = { id: 'img-1', nombre: 'volante.png', mime: 'image/png', peso: 4, url: '/f/img-1/volante.png' };
  const hecho = (id: string, camaraId: string, hormiga: ClaveRama, tipo: Entregable['tipo'], archivos: ArchivoRef[]): Entregable => ({
    id,
    camaraId,
    hormiga,
    tipo,
    titulo: 'Hecho',
    estado: 'listo',
    version: 1,
    vista: [],
    archivos,
    miniaturaUrl: null,
    salidas: { descargar: true, conectar: 'no' },
    publicadoUrl: null,
    descargado: false,
    versiones: [],
    actualizadoEn: '',
  });
  const foto = (nombre: string) => ({ id: nombre, nombre: `${nombre}.jpg`, mime: 'image/jpeg', bytes: new Uint8Array(jpeg.encode({ width: 8, height: 8, data: new Uint8Array(8 * 8 * 4).fill(180) }, 80).data) });
  const rehechas = (m: Memoria) => m.llamadas.filter((l) => l.metodo === 'solicitarConstruccion');

  it('su foto rehace el volante que ya le dibujé; si ya va de nuevo, no lo pide otra vez', async () => {
    const m = crearMemoria();
    const { id, camara } = await conTrabajoPersonalizado(m);
    m.emitir(id, { tipo: 'entregable.guardado', datos: { ...hecho('ent-enc', camara.id, 'marca', 'encargo', [dibujada]), titulo: 'Un volante para el 10 de mayo' } });
    m.emitir(id, { tipo: 'camara.estado', datos: { ...camara, estado: 'esperando_visto_bueno', entregableId: 'ent-enc' } });
    m.dueno(id, 'marca', '', [foto('local')]);
    await turnoHormiga(m, trabajoHormiga(id, 'marca'), entorno());
    const r = m.hilo(id, 'marca').at(-1)!;
    expect(r.texto).toBe('¡Gracias! Guardé tu foto y rehago «Un volante para el 10 de mayo» con ella; la nueva versión aparece en su ficha en un momento.');
    expect(r.camaraId).toBe(camara.id);
    expect(rehechas(m)).toHaveLength(1);
    expect(JSON.stringify(rehechas(m)[0].args)).toContain('Usa las fotos nuevas que te acabo de mandar');
    expect(m.perfil(id).fotos).toHaveLength(1);

    // Escribió algo con sus fotos y la ruta ya lo mandó a rehacer: se usan ahí, sin pedirlo dos veces.
    m.emitir(id, { tipo: 'camara.estado', datos: { ...camara, estado: 'construyendo', entregableId: 'ent-enc' } });
    m.dueno(id, 'marca', 'Usa estas para el volante', [foto('a'), foto('b')]);
    await turnoHormiga(m, trabajoHormiga(id, 'marca'), entorno());
    expect(m.hilo(id, 'marca').at(-1)?.texto).toBe('¡Gracias! Guardé tus fotos y las uso en «Un volante para el 10 de mayo», que ya va de nuevo.');
    expect(rehechas(m)).toHaveLength(1);
  });

  it('en la plática de Infraestructura, sus fotos rehacen "Tu página" ya hecha (pedido de D5); sin nada que las use, solo se guardan', async () => {
    const m = crearMemoria();
    const id = m.crear('Vendo pasteles, se llama Pasteles Lupe');
    const pagina = m.abrirTunel(id, 'infraestructura').find((c) => c.clave === 'infra.pagina')!;
    m.dueno(id, 'infraestructura', '', [foto('uno')]);
    await turnoHormiga(m, trabajoHormiga(id, 'infraestructura'), entorno());
    expect(m.hilo(id, 'infraestructura').at(-1)?.texto).toBe('¡Gracias! Guardé tu foto para usarla en tus diseños.');
    expect(rehechas(m)).toHaveLength(0);

    m.emitir(id, { tipo: 'entregable.guardado', datos: hecho('ent-pagina', pagina.id, 'infraestructura', 'landing', []) });
    m.emitir(id, { tipo: 'camara.estado', datos: { ...pagina, estado: 'esperando_visto_bueno', entregableId: 'ent-pagina' } });
    m.dueno(id, 'infraestructura', 'Estas son de mi local', [foto('dos'), foto('tres')]);
    await turnoHormiga(m, trabajoHormiga(id, 'infraestructura'), entorno());
    const r = m.hilo(id, 'infraestructura').at(-1)!;
    expect(r.texto).toBe(`¡Gracias! Guardé tus fotos y rehago «${pagina.titulo}» con ellas; la nueva versión aparece en su ficha en un momento.`);
    expect(r.camaraId).toBe(pagina.id);
    expect(rehechas(m)).toHaveLength(1);
    expect(m.perfil(id).fotos).toHaveLength(3);
  });

  it('la respuesta de una tarea de su "Trabajo personalizado" no lo rehace dos veces (ya lo rehace la orquesta)', async () => {
    const m = crearMemoria();
    const { id, camara } = await conTrabajoPersonalizado(m);
    m.emitir(id, { tipo: 'entregable.guardado', datos: hecho('ent-enc', camara.id, 'marca', 'encargo', [dibujada]) });
    m.emitir(id, { tipo: 'camara.estado', datos: { ...camara, estado: 'esperando_visto_bueno', entregableId: 'ent-enc' } });
    m.emitir(id, {
      tipo: 'tarea.guardada',
      datos: { id: 'tar-1', camaraId: camara.id, hormiga: 'marca', titulo: 'Dime tu precio', detalle: null, red: null, pide: 'texto', estado: 'hecha', respuesta: '$250 la pieza', actualizadaEn: '' },
    });
    const msj = m.dueno(id, 'marca', 'Dime tu precio: $250 la pieza');
    m.emitir(id, { tipo: 'mensaje.guardado', datos: { ...msj, camaraId: camara.id } });
    await turnoHormiga(m, trabajoHormiga(id, 'marca'), entorno());
    expect(m.hilo(id, 'marca').at(-1)?.texto).toBe('¡Gracias! Ya lo tengo. Rehago «Trabajo personalizado» con eso; la nueva versión aparece en su ficha en un momento.');
    expect(rehechas(m)).toHaveLength(0);

    // Con IA: si pide rehacerlo mientras ya va de nuevo, la herramienta no lo pide otra vez.
    m.emitir(id, { tipo: 'camara.estado', datos: { ...camara, estado: 'construyendo', entregableId: 'ent-enc' } });
    let contesto = '';
    const ia: IA = {
      ...iaSimulada,
      modo: 'real',
      async correrAgente(o) {
        const rehacer = (o.herramientas ?? []).find((h) => h.nombre === 'rehacer_solucion');
        contesto = String(await rehacer?.ejecutar({ camara: 'marca.personalizado', instruccion: 'Usa su precio: $250 la pieza' } as never));
        return { texto: '¡Gracias! Ya va de nuevo con tu precio.', mensajes: [], paro: 'fin', fuentes: [], uso: USO };
      },
    };
    m.emitir(id, {
      tipo: 'tarea.guardada',
      datos: { id: 'tar-2', camaraId: camara.id, hormiga: 'marca', titulo: 'Dime tu horario', detalle: null, red: null, pide: 'texto', estado: 'hecha', respuesta: 'De 9 a 7', actualizadaEn: '' },
    });
    const otro = m.dueno(id, 'marca', 'Dime tu horario: De 9 a 7');
    m.emitir(id, { tipo: 'mensaje.guardado', datos: { ...otro, camaraId: camara.id } });
    const limite = Date.now() + 250_000;
    await turnoHormiga(m, trabajoHormiga(id, 'marca'), { ia, limite, quedaMs: () => limite - Date.now(), bitacora: () => undefined });
    expect(contesto).toContain('ya se está rehaciendo');
    expect(rehechas(m)).toHaveLength(0);
  });
});

describe('B4 · lo que falta se pide una sola vez y nunca lo que ya dio (A6 10:05)', () => {
  /** Lo que contestó la IA de verdad al pedirle un volante (prueba de A6 con un negocio sin WhatsApp). */
  const comoLaIA = (o: { texto?: string; llamada?: string | null } = {}): DatoEncargo => ({
    titulo: 'Volante de tu pastelería',
    queEs: 'Te dejo tu volante listo para compartir. Cuando me pases tu WhatsApp, lo agrego.',
    piezas: [{ titulo: 'Texto para WhatsApp', texto: o.texto ?? 'Pasteles hechos a mano para tus fiestas.\nPídelo por WhatsApp: [tu número de WhatsApp]' }],
    pasos: [{ titulo: 'Descárgalo y compártelo con tus clientes' }],
    tareas: [
      { titulo: 'Decide cómo te van a contactar tus clientes', detalle: 'Puede ser un número, una red social o tu local; así lo agregamos al volante.' },
      { titulo: 'Revisa los textos antes de publicarlos' },
      { titulo: 'Pásame tu número de WhatsApp', detalle: 'Es lo único que falta para que tus clientes te escriban.' },
    ],
    faltan: ['tu número de WhatsApp'],
    imagen: { titulo: 'Pasteles para tus fiestas', texto: null, etiqueta: null, llamada: o.llamada ?? null },
  });
  // Sin dibujar de verdad (la imagen no es lo que se prueba aquí).
  const original = { ...dibujante };
  beforeAll(() => {
    dibujante.arte = async () => null;
    dibujante.componer = async (p) => ({ bytes: new Uint8Array([137, 80, 78, 71]), mime: 'image/png', ancho: 1080, alto: 1350, plantilla: p.plantilla ?? 'auto' });
  });
  afterAll(() => {
    Object.assign(dibujante, original);
  });
  const sinDibujo = (ctx: ContextoConstruccion) => ctx;

  it('el caso de A6, sin WhatsApp: el dato va una sola vez, como pregunta, y no quedan tareas que lo repitan', async () => {
    const r = await construirEncargo(sinDibujo(contexto({ instruccion: 'Hazme un volante', ia: iaQueContesta(comoLaIA()) })));
    expect(r.tareas ?? []).toHaveLength(0);
    expect(r.preguntas).toHaveLength(1);
    expect(r.preguntas![0].texto).toBe('Para dejarlo completo me falta tu número de WhatsApp. ¿Me lo pasas?');
    expect((r.contenido as { faltan: string[] }).faltan).toEqual(['tu número de WhatsApp']);
    // Lo que falta se dice en la ficha una vez, y sin inventar un número.
    const vista = JSON.stringify(r.vista);
    expect(vista.match(/me falta/g)).toHaveLength(1);
    expect(vista).toContain('[tu número de WhatsApp]');
    // Lo que falta no se repite en "qué es" (ya lo dicen el aviso y la pregunta).
    expect(r.vista[0]).toMatchObject({ tipo: 'aviso', texto: 'Te dejo tu volante listo para compartir.' });
  });

  it('con su WhatsApp confirmado: se usa (en el texto y en la imagen) y no se pide ni como tarea ni como pregunta', async () => {
    const ia = iaQueContesta(comoLaIA({ llamada: 'Pídelo al [tu número]' }));
    const r = await construirEncargo(sinDibujo(contexto({ instruccion: 'Hazme un volante', ia, whatsapp: '522221234567' })));
    expect(r.tareas ?? []).toHaveLength(0);
    expect(r.preguntas ?? []).toHaveLength(0);
    const vista = JSON.stringify(r.vista);
    expect(vista).toContain('Pídelo por WhatsApp: 222 123 4567');
    expect(vista).not.toMatch(/\[tu número|me falta/);
    expect((r.contenido as { imagen: { llamada: string | null } }).imagen.llamada).toBe('Pídelo al 222 123 4567');
  });

  it('con su WhatsApp: un número inventado por la IA se cambia por el suyo, no por un espacio que habría que pedir', async () => {
    const ia = iaQueContesta({ ...comoLaIA({ texto: 'Pide al 55 1111 2222.' }), tareas: [], faltan: [] });
    const r = await construirEncargo(sinDibujo(contexto({ instruccion: 'Hazme una tarjeta de presentación', ia, whatsapp: '522221234567' })));
    expect(JSON.stringify(r.vista)).toContain('Pide al 222 123 4567.');
    expect(JSON.stringify(r.vista)).not.toContain('55 1111 2222');
    expect(r.preguntas ?? []).toHaveLength(0);
  });

  it('una tarea que pide un dato que no estaba en lo que falta pasa a ser la pregunta (no las dos)', async () => {
    const ia = iaQueContesta({ ...comoLaIA({ texto: 'Pasteles hechos a mano.' }), faltan: [], tareas: [{ titulo: 'Pásame tu horario de los sábados' }, { titulo: 'Lleva el volante a imprimir' }] });
    const r = await construirEncargo(sinDibujo(contexto({ instruccion: 'Hazme un volante', ia })));
    expect(r.tareas?.map((t) => t.titulo)).toEqual(['Lleva el volante a imprimir']);
    expect(r.preguntas).toHaveLength(1);
    expect(r.preguntas![0].texto).toBe('Para dejarlo completo me falta tu horario de los sábados. ¿Me lo pasas?');
    expect((r.contenido as { faltan: string[] }).faltan).toEqual(['tu horario de los sábados']);
  });

  it('si ya lo dejó para después, no se le vuelve a preguntar (la ficha sí dice qué falta)', async () => {
    const ctx = sinDibujo(contexto({ instruccion: 'Hazme una tarjeta de presentación', ia: iaQueContesta(comoLaIA()) }));
    const msj = (autor: 'hormiga' | 'dueno', texto: string, i: number) => ({ id: `h${i}`, hilo: 'marca', autor, texto, botones: [], tarjetas: [], adjuntos: [], pide: null, camaraId: null, creadoEn: '' });
    (ctx as { hilo: unknown[] }).hilo = [msj('hormiga', 'Para dejarlo completo me falta tu WhatsApp. ¿Me lo pasas?', 1), msj('dueno', 'Después', 2)];
    const r = await construirEncargo(ctx);
    expect(r.preguntas ?? []).toHaveLength(0);
    expect(r.tareas ?? []).toHaveLength(0);
    expect(JSON.stringify(r.vista)).toContain('me falta tu número de WhatsApp');
  });

  it('reglas: mismo dato con otras palabras, tareas que piden datos y lo que ya dio', () => {
    expect(necesidadDe('Decide cómo te van a contactar tus clientes')).toBe('contacto');
    expect(necesidadDe('tu número')).toBe('contacto');
    expect(necesidadDe('tu número de piezas mínimo')).toBeNull();
    expect(necesidadDe('si haces entrega a domicilio')).toBeNull();
    expect(necesidadDe('Elige la fecha de tu promoción')).toBe('fecha');
    expect(necesidadDe('tu precio con descuento')).toBe('precio');
    const nada = () => null;
    const r = depurarPendientes(
      ['tu precio por pieza', 'Tu precio', 'la fecha límite'],
      [
        { titulo: 'Dime el precio de tu pastel' },
        { titulo: 'Comparte el volante en tus estados de WhatsApp' },
        { titulo: 'Comparte el volante en tus estados de WhatsApp' },
        { titulo: 'Checa el volante antes de imprimirlo' },
        { titulo: 'Revisa tus reseñas cada semana' },
        { titulo: 'Elige la fecha de tu promoción' },
      ],
      nada,
    );
    expect(r.faltan).toEqual(['tu precio por pieza', 'la fecha límite']);
    expect(r.tareas.map((t) => t.titulo)).toEqual(['Comparte el volante en tus estados de WhatsApp', 'Revisa tus reseñas cada semana']);
    // Lo que ya dio no se pide; "tu WhatsApp" con solo un teléfono fijo, sí.
    const conTelefono = (t: string) => (/whats/i.test(t) ? null : necesidadDe(t) === 'contacto' ? '222 123 4567' : null);
    expect(depurarPendientes(['tu número', 'tu WhatsApp'], [], conTelefono).faltan).toEqual(['tu WhatsApp']);
    const hilo = [
      { autor: 'hormiga', texto: 'Para dejarlo completo me faltan tu precio y la fecha. ¿Me lo pasas?' },
      { autor: 'dueno', texto: 'después' },
    ] as unknown as ContextoConstruccion['hilo'];
    expect([...pospuestos(hilo)]).toEqual(['precio']);
    expect(sinPedirDeNuevo('Tu tarjeta, lista para imprimir. Cuando me pases tu dirección y tu horario, los agrego.')).toBe('Tu tarjeta, lista para imprimir.');
    expect(sinPedirDeNuevo('Si me pasas tu horario, lo pongo.')).toBe('Si me pasas tu horario, lo pongo.');
  });
});
