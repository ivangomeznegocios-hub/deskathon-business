/**
 * Vuelta del dueño (B3): la lista con "Continuar", la presentación de cada hormiguita y lo que el dueño contesta a
 * su pregunta en el mini-chat. Sin IA (guion de reglas) y con la entrada que recibe la IA. Negocios inventados.
 */
import jpeg from 'jpeg-js';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClaveRama } from '../../shared/contrato';
import { iaSimulada } from '../ia/simulador';
import type { EntornoTrabajo, Trabajo } from '../tipos';
import { CIERRE_PLATICA, turnoGerenta } from './gerenta';
import { armarEntradaHormiga, leerRespuestaDePresentacion, turnoHormiga } from './hormiga';
import { crearMemoria, type Memoria } from './memoria';
import { presentacionDe } from './presentacion';

beforeAll(() => {
  process.env.IA_SILENCIO = '1';
});

function entorno(): EntornoTrabajo {
  const limite = Date.now() + 250_000;
  return { ia: iaSimulada, limite, quedaMs: () => limite - Date.now(), bitacora: () => undefined };
}
const trabajoGerenta = (negocioId: string): Trabajo => ({ id: 't', negocioId, tipo: 'gerenta', hormiga: 'gerenta', objetivoId: null, datos: {}, intentos: 0 });
const trabajoHormiga = (negocioId: string, rama: ClaveRama): Trabajo => ({ id: 't', negocioId, tipo: 'platica', hormiga: rama, objetivoId: null, datos: {}, intentos: 0 });

function fotoPrueba(): Uint8Array {
  const datos = new Uint8Array(16 * 16 * 4).fill(180);
  return new Uint8Array(jpeg.encode({ width: 16, height: 16, data: datos }, 80).data);
}

/** Recorre la apertura como dueño (todo lo encontrado es suyo; primer botón; lo que pide, para después) hasta el llamado. */
async function hastaElLlamado(m: Memoria, frase: string): Promise<string> {
  const id = m.crear(frase);
  for (let i = 0; i < 10; i++) {
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    if ((await m.nucleo.leerNegocio(id))?.etapa !== 'platica') break;
    const ultimo = m.hilo(id, 'gerenta').at(-1)!;
    if (ultimo.tarjetas.length) for (const t of ultimo.tarjetas) m.confirmar(id, t.activoId, 'si');
    else if (ultimo.pide && !ultimo.botones.length) m.dueno(id, 'gerenta', 'Lo dejo para después.');
    else m.dueno(id, 'gerenta', ultimo.botones[0].texto);
  }
  expect((await m.nucleo.leerNegocio(id))?.etapa).not.toBe('platica');
  return id;
}

/** Pone una habitación como ya revisada (con su semáforo), como la deja la revisión. */
function revisada(m: Memoria, id: string, rama: ClaveRama, clave: string) {
  const camaras = m.abrirTunel(id, rama);
  const c = camaras.find((x) => x.clave === clave)!;
  m.emitir(id, { tipo: 'camara.estado', datos: { ...c, estado: 'semaforo', semaforo: 'amarillo' } });
}

function revisionesPedidas(m: Memoria, rama: ClaveRama): string[][] {
  return m.llamadas.filter((l) => l.metodo === 'solicitarRevision' && l.args[1] === rama).map((l) => ((l.args[2] as { camaras?: string[] })?.camaras ?? []) as string[]);
}

describe('B3 · la lista con "Continuar" (acuerdo A)', () => {
  it('con uno marcado basta: "Continuar" sigue sin esperar y lo que no marcó no se usa ni se vuelve a enseñar', async () => {
    const m = crearMemoria();
    const id = m.crear('Vendo pasteles para bodas, se llama Dulce Lupita');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    const lista = m.hilo(id, 'gerenta').at(-1)!;
    expect(lista.tarjetas).toHaveLength(3);
    expect(lista.texto).toContain('con uno basta');
    // Marca solo el primero y toca Continuar (los demás se quedan sin tocar).
    m.confirmar(id, lista.tarjetas[0].activoId, 'si');
    m.dueno(id, 'gerenta', 'Continuar');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    const siguiente = m.hilo(id, 'gerenta').at(-1)!;
    expect(siguiente.autor).toBe('hormiga');
    expect(siguiente.tarjetas).toHaveLength(0);
    expect(siguiente.texto).toContain('?');
    // Los que no marcó siguen sin confirmar y no se vuelven a enseñar en toda la plática.
    for (let i = 0; i < 8 && (await m.nucleo.leerNegocio(id))?.etapa === 'platica'; i++) {
      const ultimo = m.hilo(id, 'gerenta').at(-1)!;
      if (ultimo.pide && !ultimo.botones.length) m.dueno(id, 'gerenta', 'Lo dejo para después.');
      else m.dueno(id, 'gerenta', ultimo.botones[0].texto);
      await turnoGerenta(m, trabajoGerenta(id), entorno());
    }
    expect(m.hilo(id, 'gerenta').at(-1)?.texto).toBe(CIERRE_PLATICA);
    const activos = await m.nucleo.leerActivos(id);
    expect(activos.filter((a) => a.confirmado === 'pendiente')).toHaveLength(2);
    expect(m.hilo(id, 'gerenta').filter((x) => x.tarjetas.length)).toHaveLength(1);
    // Las presentaciones no usan lo que no marcó: Redes solo nombra la red que sí es suya.
    const suya = activos.find((a) => a.confirmado === 'si')!;
    const redes = m.hilo(id, 'redes')[0]?.texto ?? '';
    if (suya.tipo === 'instagram') expect(redes).not.toContain('Facebook');
  });

  it('un "Continuar" de más (ya había seguido tarjeta por tarjeta) no repite nada', async () => {
    const m = crearMemoria();
    const id = m.crear('Vendo pasteles para bodas, se llama Dulce Lupita');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    for (const t of m.hilo(id, 'gerenta').at(-1)!.tarjetas) m.confirmar(id, t.activoId, 'si');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    const antes = m.hilo(id, 'gerenta').length;
    m.dueno(id, 'gerenta', 'Continuar');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    expect(m.hilo(id, 'gerenta')).toHaveLength(antes + 1);
    expect(m.hilo(id, 'gerenta').at(-1)?.autor).toBe('dueno');
  });
});

describe('B3 · su página leída completa (punto 4)', () => {
  const pagina = (url: string) => ({
    url,
    abre: true,
    motivo: null,
    paginas: [url],
    whatsapp: ['https://wa.me/522221234567'],
    telefonos: [
      { numero: '222 123 4567', whatsapp: true, llamadas: false },
      { numero: '222 765 4321', whatsapp: false, llamadas: true },
    ],
    correos: ['hola@roblefino.mx'],
    redes: [{ red: 'instagram', url: 'https://www.instagram.com/roblefino/' }],
    direccion: 'Av. Juárez 123, Centro, Puebla',
    horario: ['Lunes a sábado de 9:00 a 19:00'],
    mapas: [],
    leidoEn: new Date().toISOString(),
  });

  it('se lee y se le enseña una sola lista ya marcada; lo que deja marcado se guarda y ya no se le pregunta', async () => {
    const m = crearMemoria();
    let lecturas = 0;
    m.leerContacto = async (url) => {
      lecturas++;
      return pagina(url);
    };
    const id = m.crear('Hago muebles de madera a la medida en Puebla, se llama Roble Fino, mi página es roblefino.mx');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    expect((await m.nucleo.leerActivos(id)).map((a) => [a.tipo, a.confirmado])).toEqual([['sitio', 'si']]);
    const primera = m.hilo(id, 'gerenta').at(-1)!;
    expect(primera.texto).toContain('Dónde atiendes');
    m.dueno(id, 'gerenta', 'En mi local');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    // Una sola lista, todo ya marcado y con su origen; los datos van como renglones de dato.
    const lista = m.hilo(id, 'gerenta').at(-1)!;
    expect(lista.texto).toMatch(/^En tu página vi esto\./);
    expect(lista.tarjetas.map((t) => t.dato ?? t.tipo)).toEqual(['instagram', 'whatsapp', 'telefono', 'correo', 'direccion', 'horario']);
    for (const t of lista.tarjetas) {
      expect(t.marcada).toBe(true);
      expect(t.origen).toBe('Lo vi en tu página');
    }
    expect(lista.tarjetas.find((t) => t.dato === 'whatsapp')?.url).toBe('https://wa.me/522221234567');
    // Deja todo marcado menos el teléfono (que no toca) y toca Continuar.
    for (const t of lista.tarjetas) if (t.dato !== 'telefono') m.confirmar(id, t.activoId, 'si');
    m.dueno(id, 'gerenta', 'Continuar');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    const negocio = (await m.nucleo.leerNegocio(id))!;
    expect(negocio.whatsapp).toBe('522221234567');
    expect(m.perfil(id).correo).toBe('hola@roblefino.mx');
    expect(m.perfil(id).direccion).toBe('Av. Juárez 123, Centro, Puebla');
    expect(m.perfil(id).horario).toBe('Lunes a sábado de 9:00 a 19:00');
    expect(m.perfil(id).telefono).toBeUndefined();
    expect((await m.nucleo.leerActivos(id)).find((a) => a.tipo === 'instagram')?.confirmado).toBe('si');
    // Sigue con su pregunta (la segunda) y no vuelve a leer ni a enseñar su página.
    expect(m.hilo(id, 'gerenta').at(-1)?.texto).toContain('A quién le vendes');
    m.dueno(id, 'gerenta', 'A personas');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    expect(m.hilo(id, 'gerenta').at(-1)?.texto).toBe(CIERRE_PLATICA);
    expect(lecturas).toBe(1);
    expect(m.hilo(id, 'gerenta').filter((x) => x.texto.startsWith('En tu página'))).toHaveLength(1);
    // Nadie le pregunta lo que estaba en su página: Infraestructura ya tiene su página y su WhatsApp.
    expect(m.hilo(id, 'infraestructura')[0]?.texto).not.toMatch(/WhatsApp|\?/);
  });

  it('si su página no abre o no trae nada nuevo, sigue como siempre (y no la vuelve a leer)', async () => {
    const m = crearMemoria();
    let lecturas = 0;
    m.leerContacto = async (url) => {
      lecturas++;
      return { ...pagina(url), abre: false, motivo: 'No abrió' };
    };
    const id = m.crear('Hago muebles de madera a la medida en Puebla, se llama Roble Fino, mi página es roblefino.mx');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    m.dueno(id, 'gerenta', 'En mi local');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    expect(m.hilo(id, 'gerenta').at(-1)?.texto).toContain('A quién le vendes');
    m.dueno(id, 'gerenta', 'A personas');
    await turnoGerenta(m, trabajoGerenta(id), entorno());
    expect(m.hilo(id, 'gerenta').at(-1)?.texto).toBe(CIERRE_PLATICA);
    expect(lecturas).toBe(1);
  });
});

describe('B3 · presentación de cada hormiguita (acuerdo B)', () => {
  it('a lo más una pregunta, siempre con "Después", y si el dato ya se sabe no pregunta', async () => {
    const m = crearMemoria();
    const id = await hastaElLlamado(m, 'Hago muebles de madera a la medida en Querétaro, se llama Roble Fino');
    const negocio = (await m.nucleo.leerNegocio(id))!;
    const activos = await m.nucleo.leerActivos(id);
    for (const rama of ['marca', 'redes', 'visibilidad', 'infraestructura', 'publicidad'] as const) {
      const p = presentacionDe(rama, negocio, activos);
      expect(p.texto).toMatch(/^Soy /);
      expect((p.texto.match(/\?/g) ?? []).length, p.texto).toBeLessThanOrEqual(1);
      if (p.clave) expect(p.botones.at(-1)?.texto, p.texto).toBe('Después');
      else expect(p.botones).toHaveLength(0);
      // Nunca contraseñas.
      expect(p.texto).not.toMatch(/contraseña/i);
    }
    // La ciudad ya la dijo: Visibilidad no la pregunta.
    expect(presentacionDe('visibilidad', negocio, activos).texto).not.toContain('ciudad');
  });
});

describe('B3 · el mini-chat lee la respuesta a su presentación', () => {
  it('Marca: "No entiendo" se le explica con los mismos botones; "No sé" se guarda y revisa el registro otra vez', async () => {
    const m = crearMemoria();
    const id = await hastaElLlamado(m, 'Hago muebles de madera a la medida, se llama Roble Fino, mi insta es @roblefino');
    expect(m.hilo(id, 'marca')[0].texto).toContain('marca está registrada');
    revisada(m, id, 'marca', 'marca.registro');
    m.dueno(id, 'marca', 'No entiendo');
    await turnoHormiga(m, trabajoHormiga(id, 'marca'), entorno());
    expect(m.perfil(id).marcaRegistrada).toBeUndefined();
    const otraVez = m.hilo(id, 'marca').at(-1)!;
    expect(otraVez.texto).toMatch(/^No te preocupes: registrar tu marca es apartar su nombre para que nadie más lo use\. .*marca está registrada/);
    expect(otraVez.texto).not.toContain('no te entendí');
    expect(otraVez.botones.map((b) => b.texto)).toEqual(['Sí', 'No', 'No sé', 'Después']);
    m.dueno(id, 'marca', 'No sé');
    await turnoHormiga(m, trabajoHormiga(id, 'marca'), entorno());
    expect(m.perfil(id).marcaRegistrada).toBe('no_se');
    expect(m.hilo(id, 'marca').at(-1)?.texto).toBe('¡Gracias! Ya lo anoté y me pongo a trabajar con eso.');
    expect(revisionesPedidas(m, 'marca')).toEqual([['marca.registro']]);
  });

  it('Infraestructura: "¿Mande?" no se guarda como dato; su WhatsApp sí, y se revisa lo que lo usa', async () => {
    const m = crearMemoria();
    const id = await hastaElLlamado(m, 'Hago muebles de madera a la medida en Querétaro, se llama Roble Fino');
    expect(m.hilo(id, 'infraestructura')[0].texto).toContain('WhatsApp');
    revisada(m, id, 'infraestructura', 'infra.whatsapp');
    m.dueno(id, 'infraestructura', '¿Mande?');
    await turnoHormiga(m, trabajoHormiga(id, 'infraestructura'), entorno());
    expect(m.perfil(id).notas?.omitido_whatsapp).toBeUndefined();
    expect((await m.nucleo.leerNegocio(id))?.whatsapp).toBeNull();
    const otraVez = m.hilo(id, 'infraestructura').at(-1)!;
    expect(otraVez.texto).toMatch(/^Te lo pregunto de otra forma: .*WhatsApp/);
    expect(otraVez.pide?.texto).toBe('Tu número de WhatsApp');
    m.dueno(id, 'infraestructura', 'es el 442 123 4567');
    await turnoHormiga(m, trabajoHormiga(id, 'infraestructura'), entorno());
    expect((await m.nucleo.leerNegocio(id))?.whatsapp).toBe('524421234567');
    expect(m.hilo(id, 'infraestructura').at(-1)?.texto).toContain('Ya lo anoté');
    expect(revisionesPedidas(m, 'infraestructura')).toEqual([['infra.whatsapp']]);
  });

  it('dos veces sin entender: se deja para después sin insistir; y "Después" con el botón no se vuelve a preguntar', async () => {
    const m = crearMemoria();
    const id = await hastaElLlamado(m, 'Hago muebles de madera a la medida en Querétaro, se llama Roble Fino');
    m.dueno(id, 'infraestructura', 'jajaja');
    await turnoHormiga(m, trabajoHormiga(id, 'infraestructura'), entorno());
    expect(m.hilo(id, 'infraestructura').at(-1)?.texto).toContain('no te entendí');
    m.dueno(id, 'infraestructura', 'asdf');
    await turnoHormiga(m, trabajoHormiga(id, 'infraestructura'), entorno());
    expect(m.hilo(id, 'infraestructura').at(-1)?.texto).toMatch(/^No te preocupes, eso lo vemos después\./);
    expect(m.perfil(id).notas?.omitido_whatsapp).toBe('despues');
    // Marca: "Después" con su botón.
    m.dueno(id, 'marca', 'Después');
    await turnoHormiga(m, trabajoHormiga(id, 'marca'), entorno());
    expect(m.hilo(id, 'marca').at(-1)?.texto).toMatch(/^¡Va! Lo vemos después\./);
    expect(m.perfil(id).notas?.omitido_logo).toBe('despues');
    expect(revisionesPedidas(m, 'marca')).toEqual([]);
  });

  it('Marca: el logo que sube al pedírselo queda como su logo', async () => {
    const m = crearMemoria();
    const id = await hastaElLlamado(m, 'Hago muebles de madera a la medida en Querétaro, se llama Roble Fino');
    expect(m.hilo(id, 'marca')[0].texto).toContain('logo');
    const mensaje = m.dueno(id, 'marca', '', [{ id: 'arc-logo', nombre: 'logo.jpg', mime: 'image/jpeg', bytes: fotoPrueba() }]);
    await turnoHormiga(m, trabajoHormiga(id, 'marca'), entorno());
    expect(m.perfil(id).logoActualId).toBe(mensaje.adjuntos[0].id);
    expect(m.hilo(id, 'marca').at(-1)?.texto).toContain('tu logo');
  });

  it('Infraestructura: "Sí tengo página" → le pide el enlace (un paso a la vez) y su enlace queda como suyo', async () => {
    const m = crearMemoria();
    const id = await hastaElLlamado(m, 'Hago muebles de madera a la medida, se llama Roble Fino, mi insta es @roblefino');
    expect(m.hilo(id, 'infraestructura')[0].texto).toContain('página web');
    m.dueno(id, 'infraestructura', 'Sí tengo');
    await turnoHormiga(m, trabajoHormiga(id, 'infraestructura'), entorno());
    const sigue = m.hilo(id, 'infraestructura').at(-1)!;
    expect(sigue.texto).toBe('¡Qué bien! ¿Me pasas el enlace de tu página?');
    m.dueno(id, 'infraestructura', 'es roblefino.mx');
    await turnoHormiga(m, trabajoHormiga(id, 'infraestructura'), entorno());
    const sitio = (await m.nucleo.leerActivos(id)).find((a) => a.tipo === 'sitio');
    expect(sitio?.confirmado).toBe('si');
    expect(sitio?.origen).toBe('dueno');
    expect(m.hilo(id, 'infraestructura').at(-1)?.texto).toContain('Ya lo anoté');
  });

  it('Visibilidad: "En mi local" se guarda y revisa su ficha otra vez; con IA, el mensaje llega ya guardado', async () => {
    const m = crearMemoria();
    const id = await hastaElLlamado(m, 'Hola, tengo un negocio en Puebla');
    expect(m.hilo(id, 'visibilidad')[0].texto).toContain('Dónde atiendes');
    revisada(m, id, 'visibilidad', 'visibilidad.ficha');
    m.dueno(id, 'visibilidad', 'En mi local');
    const estado = await m.nucleo.leerEstado(id);
    const hilo = m.hilo(id, 'visibilidad');
    const r = await leerRespuestaDePresentacion(m, id, 'visibilidad', hilo, [hilo.at(-1)!], estado);
    expect(r?.resultado).toBe('guardado');
    expect(m.perfil(id).atiendeEnZona).toBe(true);
    expect(revisionesPedidas(m, 'visibilidad')).toEqual([['visibilidad.ficha']]);
    // Lo que recibe la IA: el mensaje marcado con lo que contesta y lo que ya quedó guardado.
    const negocio = (await m.nucleo.leerNegocio(id))!;
    const entrada = armarEntradaHormiga('visibilidad', negocio, estado, hilo, [], [hilo.at(-1)!], r);
    expect(entrada).toContain('contesta="donde_atiende"');
    expect(entrada).toContain('ya_guardado="');
  });
});
