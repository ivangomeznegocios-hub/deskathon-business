/**
 * La Gerenta como ayuda en cualquier momento (B3, punto 5): con quién ir y en qué habitación, de un toque.
 * Sin IA (guion de reglas) y la pista que recibe la IA. Negocios inventados.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { iaSimulada } from '../ia/simulador';
import type { EntornoTrabajo, Trabajo } from '../tipos';
import { ayudaPara, encargoParaPasar, siguientePaso, temaDeAyuda } from './ayuda';
import { CIERRE_PLATICA, turnoGerenta } from './gerenta';
import { crearMemoria, type Memoria } from './memoria';

beforeAll(() => {
  process.env.IA_SILENCIO = '1';
});

function entorno(): EntornoTrabajo {
  const limite = Date.now() + 250_000;
  return { ia: iaSimulada, limite, quedaMs: () => limite - Date.now(), bitacora: () => undefined };
}
const trabajoGerenta = (negocioId: string): Trabajo => ({ id: 't', negocioId, tipo: 'gerenta', hormiga: 'gerenta', objetivoId: null, datos: {}, intentos: 0 });

/** Un negocio ya con su equipo trabajando: Marca con sus habitaciones y Publicidad que hoy no entró. */
async function conEquipo(m: Memoria): Promise<string> {
  const id = m.crear('Vendo pasteles para bodas, se llama Dulce Lupita');
  await m.nucleo.decir(id, 'gerenta', { texto: CIERRE_PLATICA });
  m.emitir(id, { tipo: 'negocio.actualizado', datos: { ...(await m.nucleo.leerEstado(id)).negocio, etapa: 'trabajando' } });
  m.abrirTunel(id, 'marca');
  const publicidad = (await m.nucleo.leerEstado(id)).hormigas.find((h) => h.clave === 'publicidad')!;
  m.emitir(id, { tipo: 'hormiga.descartada', datos: { ...publicidad, activada: false, motivo: 'Hoy no hace falta.' } });
  return id;
}

describe('B3 · la Gerenta como ayuda (punto 5)', () => {
  it('sabe de qué habitación habla cada pregunta', () => {
    expect(temaDeAyuda('¿Dónde veo mi logo?')?.camara).toBe('marca.logo');
    expect(temaDeAyuda('¿Quién ve lo de mis reseñas?')?.camara).toBe('visibilidad.resenas');
    expect(temaDeAyuda('quiero pedirles reseñas a mis clientes')?.camara).toBe('visibilidad.pedir_resenas');
    expect(temaDeAyuda('quiero anuncios en Google')?.camara).toBe('publicidad.google');
    expect(temaDeAyuda('¿cómo le hago para aparecer en Google?')?.camara).toBe('visibilidad.google');
    expect(temaDeAyuda('¿Y mi página?')?.camara).toBe('infra.pagina');
    expect(temaDeAyuda('¿dónde cambio el botón de WhatsApp?')?.camara).toBe('infra.whatsapp');
    expect(temaDeAyuda('¿qué publico esta semana?')?.camara).toBe('redes.contenido');
    expect(temaDeAyuda('Muchas gracias')).toBeNull();
  });

  it('sin IA: le dice con quién ir y liga el mensaje a la habitación para abrirla de un toque', async () => {
    const m = crearMemoria();
    const id = await conEquipo(m);
    const logo = (await m.nucleo.leerEstado(id)).camaras.find((c) => c.clave === 'marca.logo')!;
    m.dueno(id, 'gerenta', '¿Dónde veo mi logo?');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    const r = m.hilo(id, 'gerenta').at(-1)!;
    expect(r.autor).toBe('hormiga');
    expect(r.texto).toBe(`Eso lo ve Marca, en «${logo.titulo}». Ábrela y ahí lo ves o le pides un cambio.`);
    expect(r.camaraId).toBe(logo.id);
  });

  it('si esa hormiguita no entró, le dice cómo llamarla; si no hay tema, lo invita a preguntar', async () => {
    const m = crearMemoria();
    const id = await conEquipo(m);
    m.dueno(id, 'gerenta', '¿Y lo de los anuncios quién lo ve?');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    const r = m.hilo(id, 'gerenta').at(-1)!;
    expect(r.texto).toContain('Eso lo ve Publicidad, y hoy no la llamamos');
    expect(r.texto).toContain('"Activarla"');
    expect(r.camaraId).toBeNull();
    m.dueno(id, 'gerenta', 'Muchas gracias');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    // A "gracias" no se le contesta "¡Gracias!": corto y cálido.
    expect(m.hilo(id, 'gerenta').at(-1)?.texto).toBe('¡Con gusto! Tu equipo sigue trabajando; te aviso en cuanto algo esté listo.');
    m.dueno(id, 'gerenta', 'Mi sobrina me ayuda con eso');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    expect(m.hilo(id, 'gerenta').at(-1)?.texto).toContain('dime qué y te digo dónde está');
  });

  it('la habitación que dejó para después se puede retomar', async () => {
    const m = crearMemoria();
    const id = await conEquipo(m);
    const colores = (await m.nucleo.leerEstado(id)).camaras.find((c) => c.clave === 'marca.colores')!;
    m.emitir(id, { tipo: 'camara.estado', datos: { ...colores, estado: 'omitido' } });
    const a = ayudaPara('¿dónde cambio mis colores?', await m.nucleo.leerEstado(id));
    expect(a?.texto).toContain('Lo dejaste para después');
    expect(a?.camaraId).toBe(colores.id);
  });
  it('"¿Qué me falta?" sin tema: el siguiente paso de su guía, ligado a esa habitación (con tema, la habitación del tema)', async () => {
    const m = crearMemoria();
    const id = await conEquipo(m);
    const est = await m.nucleo.leerEstado(id);
    const logo = est.camaras.find((c) => c.clave === 'marca.logo')!;
    const marca = est.hormigas.find((h) => h.clave === 'marca')!;
    m.emitir(id, { tipo: 'hormiga.llamada', datos: { ...marca, activada: true, estado: 'te_necesita' } });
    m.emitir(id, { tipo: 'camara.estado', datos: { ...logo, estado: 'semaforo', semaforo: 'gris', necesita: { tipo: 'dato', texto: 'Pásame tu logo' } } });
    m.dueno(id, 'gerenta', '¿Y ahora qué me falta?');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    const r = m.hilo(id, 'gerenta').at(-1)!;
    expect(r.texto).toBe(`Marca necesita algo tuyo para "${logo.titulo}". Ábrela y ahí lo ves.`);
    expect(r.camaraId).toBe(logo.id);
    // Con un tema, manda a la habitación del tema.
    expect(temaDeAyuda('¿Qué me falta para mi página?')?.camara).toBe('infra.pagina');
    // Si nadie lo necesita y su equipo trabaja, se lo dice sin mandarlo a ningún lado.
    m.emitir(id, { tipo: 'camara.estado', datos: { ...logo, estado: 'revisando', necesita: null } });
    m.emitir(id, { tipo: 'hormiga.llamada', datos: { ...marca, activada: true, estado: 'trabajando' } });
    const s2 = siguientePaso('¿Qué sigue?', await m.nucleo.leerEstado(id));
    expect(s2?.texto).toBe('Tus hormiguitas están trabajando. Yo te aviso en cuanto haya algo que ver.');
    expect(s2?.camaraId).toBeNull();
    expect(siguientePaso('Muchas gracias', await m.nucleo.leerEstado(id))).toBeNull();
  });
  it('"¿Quién me hace un volante?": su Trabajo personalizado (si ya apareció) o que se lo pida cuando termine lo básico', async () => {
    expect(temaDeAyuda('¿Quién me hace un volante?')?.camara).toBe('marca.personalizado');
    expect(temaDeAyuda('quiero unas tarjetas de presentación')?.camara).toBe('marca.personalizado');
    expect(temaDeAyuda('¿cómo etiqueto a mis clientes?')?.camara).not.toBe('marca.personalizado');
    const m = crearMemoria();
    const id = await conEquipo(m);
    const antes = ayudaPara('¿Quién me hace un volante?', await m.nucleo.leerEstado(id));
    expect(antes?.texto).toBe('Eso lo ve Marca: en cuanto termine lo básico, te pregunta en su plática qué más quieres, y ahí se lo pides.');
    expect(antes?.camaraId).toBeNull();
    const logo = (await m.nucleo.leerEstado(id)).camaras.find((c) => c.clave === 'marca.logo')!;
    m.emitir(id, { tipo: 'camara.estado', datos: { ...logo, id: 'cam-pers', clave: 'marca.personalizado', titulo: 'Trabajo personalizado', estado: 'semaforo', semaforo: null, entregableId: null } });
    const despues = ayudaPara('¿Quién me hace un volante?', await m.nucleo.leerEstado(id));
    expect(despues?.texto).toBe('Eso lo ve Marca, en «Trabajo personalizado». Ábrela y pídeselo ahí.');
    expect(despues?.camaraId).toBe('cam-pers');

    // Si ya se lo hizo otra (se le pide a cualquiera), lo manda con esa y no a la de Marca, vacía.
    m.abrirTunel(id, 'visibilidad');
    const base = (await m.nucleo.leerEstado(id)).camaras.find((c) => c.hormiga === 'visibilidad')!;
    m.emitir(id, { tipo: 'camara.estado', datos: { ...base, id: 'cam-vis-pers', clave: 'visibilidad.personalizado', titulo: 'Trabajo personalizado', estado: 'esperando_visto_bueno', entregableId: 'ent-vol' } });
    m.emitir(id, {
      tipo: 'entregable.guardado',
      datos: {
        id: 'ent-vol',
        camaraId: 'cam-vis-pers',
        hormiga: 'visibilidad',
        tipo: 'encargo',
        titulo: 'Un volante para el 10 de mayo',
        estado: 'listo',
        version: 1,
        vista: [{ tipo: 'imagen', titulo: 'Tu volante', url: '/f/a1/volante.png', alt: 'Tu volante', fondo: 'claro' }],
        archivos: [],
        miniaturaUrl: null,
        salidas: { descargar: true, conectar: 'no' },
        publicadoUrl: null,
        descargado: false,
        versiones: [],
        actualizadoEn: '',
      },
    } as never);
    const hecho = ayudaPara('¿Dónde quedó mi volante?', await m.nucleo.leerEstado(id));
    expect(hecho).toMatchObject({ texto: 'Eso lo ve Visibilidad: ya te hizo tu volante en «Trabajo personalizado». Ábrela y ahí lo ves o le pides un cambio.', camaraId: 'cam-vis-pers', rama: 'visibilidad' });
    // Una tarjeta nadie la ha hecho: sigue con Marca.
    expect(ayudaPara('Quiero unas tarjetas de presentación', await m.nucleo.leerEstado(id))?.camaraId).toBe('cam-pers');
  });

  it('"Hazme un volante…" dicho a ella: se lo pasa a quien lo hace (sin que lo repita) y le dice dónde verlo', async () => {
    const m = crearMemoria();
    const id = await conEquipo(m);
    const logo = (await m.nucleo.leerEstado(id)).camaras.find((c) => c.clave === 'marca.logo')!;
    const construcciones = () => m.llamadas.filter((l) => l.metodo === 'solicitarConstruccion');
    // Todavía sin su "Trabajo personalizado": la ayuda de siempre, sin construir nada.
    m.dueno(id, 'gerenta', 'Hazme un volante para el 10 de mayo');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    expect(m.hilo(id, 'gerenta').at(-1)?.texto).toBe('Eso lo ve Marca: en cuanto termine lo básico, te pregunta en su plática qué más quieres, y ahí se lo pides.');
    expect(construcciones()).toHaveLength(0);

    const pers = { ...logo, id: 'cam-pers', clave: 'marca.personalizado', titulo: 'Trabajo personalizado', estado: 'semaforo' as const, semaforo: null, entregableId: null };
    m.emitir(id, { tipo: 'camara.estado', datos: pers });
    m.dueno(id, 'gerenta', 'Hazme un volante para el 10 de mayo');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    expect(construcciones()).toHaveLength(1);
    expect(construcciones()[0].args).toEqual([id, 'cam-pers', { instruccion: 'Hazme un volante para el 10 de mayo' }]);
    expect(m.hilo(id, 'gerenta').at(-1)).toMatchObject({ texto: '¡Va! Eso lo ve Marca: ya le pasé tu pedido y lo hace en «Trabajo personalizado». Ahí lo ves en cuanto esté listo.', camaraId: 'cam-pers' });
    expect(m.hilo(id, 'marca').at(-1)).toMatchObject({
      autor: 'hormiga',
      texto: 'La Gerenta me pasó tu pedido: «Hazme un volante para el 10 de mayo». ¡Va! Me pongo a trabajar en tu volante. Te aviso aquí cuando esté listo.',
      camaraId: 'cam-pers',
    });
    // Otro turno sin mensajes nuevos no lo vuelve a pasar.
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    expect(construcciones()).toHaveLength(1);

    // Una pregunta ("¿quién me hace…?") no construye: se le dice dónde.
    m.dueno(id, 'gerenta', '¿Quién me hace unas tarjetas?');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    expect(m.hilo(id, 'gerenta').at(-1)?.texto).toBe('Eso lo ve Marca, en «Trabajo personalizado». Ábrela y pídeselo ahí.');
    expect(construcciones()).toHaveLength(1);

    // Si ahí ya está trabajando en algo, no se le encima.
    m.emitir(id, { tipo: 'camara.estado', datos: { ...pers, estado: 'construyendo' } });
    m.dueno(id, 'gerenta', 'Quiero unas tarjetas de presentación');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    expect(m.hilo(id, 'gerenta').at(-1)?.texto).toBe('Eso lo ve Marca, en «Trabajo personalizado»: ahorita está terminando otra cosa ahí. En cuanto acabe, ábrela y pídeselo.');
    expect(construcciones()).toHaveLength(1);
  });

  it('a quién se lo pasa: lo impreso a Marca, lo de sus redes a Redes, el logo a «Logo»; preguntas y temas del asesor, a nadie', async () => {
    const m = crearMemoria();
    const id = await conEquipo(m);
    m.abrirTunel(id, 'redes');
    const est0 = await m.nucleo.leerEstado(id);
    const logo = est0.camaras.find((c) => c.clave === 'marca.logo')!;
    const deRedes = est0.camaras.find((c) => c.hormiga === 'redes')!;
    m.emitir(id, { tipo: 'camara.estado', datos: { ...logo, id: 'cam-pers', clave: 'marca.personalizado', titulo: 'Trabajo personalizado', estado: 'semaforo', semaforo: null, entregableId: null } });
    m.emitir(id, { tipo: 'camara.estado', datos: { ...deRedes, id: 'cam-redes-pers', clave: 'redes.personalizado', titulo: 'Trabajo personalizado', estado: 'semaforo', semaforo: null, entregableId: null } });
    const est = await m.nucleo.leerEstado(id);
    expect(encargoParaPasar('Hazme un volante para vender más pasteles', est)).toMatchObject({ rama: 'marca', que: 'tu volante', logo: false, ocupada: false });
    expect(encargoParaPasar('Hazme 3 publicaciones para diciembre', est)?.camara.id).toBe('cam-redes-pers');
    expect(encargoParaPasar('Dame unas ideas para una promoción del 10 de mayo', est)?.rama).toBe('redes');
    expect(encargoParaPasar('¿Me haces un cartel para mi local?', est)?.rama).toBe('marca');
    // Sin logo hecho todavía, no hay qué rehacer: lo contesta la ayuda de siempre.
    expect(encargoParaPasar('Quiero otra versión de mi logo', est)).toBeNull();
    m.emitir(id, { tipo: 'camara.estado', datos: { ...logo, estado: 'esperando_visto_bueno', entregableId: 'ent-logo' } });
    expect(encargoParaPasar('Quiero otra versión de mi logo', await m.nucleo.leerEstado(id))).toMatchObject({ rama: 'marca', logo: true, camara: { clave: 'marca.logo' } });
    for (const t of ['¿Quién me hace un volante?', '¿Dónde quedó mi volante?', 'Muchas gracias', '¿Cuánto debo cobrar por un pastel?', 'Ayúdame con mis facturas']) {
      expect(encargoParaPasar(t, await m.nucleo.leerEstado(id)), t).toBeNull();
    }
    // "¿Quién ve lo de mi competencia?" ya tiene tema: Visibilidad.
    expect(temaDeAyuda('¿Quién ve lo de mi competencia?')?.camara).toBe('visibilidad.competencia');
  });
});
