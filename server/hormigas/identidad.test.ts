/**
 * IDENTIDAD · un parecido de nombre nunca basta para dar algo por suyo (GRAVE visto en producción el 11 dic 2026:
 * "Dulce Lupita", pastelería de Puebla sin nada en internet, recibió la ficha de Google de "dulce lupita", una
 * tienda de alimentación de la CDMX: "tu ficha existe pero no está a tu nombre", "no tiene reseñas", un QR al lugar
 * de otro negocio y "Visítanos en CDMX" en su página).
 * Lector de Google Maps simulado; IA simulada; sin red. Carril C.  npx vitest run server/hormigas/identidad.test.ts
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Activo, ClaveRama } from '../../shared/contrato';
import { crearArnes } from '../arnes';
import type { Lecturas, PerfilNegocio } from '../tipos';
import { mapearFicha, type LecturaFichaAmplia, type ResultadoBusqueda } from '../herramientas/apify';
import { REVISORAS } from '.';
import { normalizarUrl } from '../nucleo/evidencia';

const fichas = vi.hoisted(() => ({ lista: [] as unknown[], google: null as unknown }));

vi.mock('../herramientas/apify', async (original) => {
  const real = await original<typeof import('../herramientas/apify')>();
  return {
    ...real,
    hayApify: () => true,
    buscarFichas: vi.fn(async () => ({ fichas: structuredClone(fichas.lista) as LecturaFichaAmplia[], motivo: fichas.lista.length ? null : 'No encontré una ficha en Google Maps al buscar "Dulce Lupita Puebla".' })),
    buscarEnGoogle: vi.fn(async () => fichas.google as ResultadoBusqueda[] | null),
    leerPerfilConMotivo: vi.fn(async () => ({ lectura: null, motivo: 'Sin lector en esta prueba.' })),
    anunciosActivos: vi.fn(async () => ({ lectura: null, motivo: 'Sin lector en esta prueba.' })),
  };
});

vi.mock('../herramientas/dominio', async (original) => {
  const real = await original<typeof import('../herramientas/dominio')>();
  return { ...real, revisarDominio: vi.fn(async (dominio: string) => ({ dominio, estado: 'parece_libre' as const, fuenteUrl: null, consultadoEn: new Date().toISOString(), como: 'dns' as const })) };
});

vi.mock('../herramientas/usuario', async (original) => {
  const real = await original<typeof import('../herramientas/usuario')>();
  return { ...real, revisarUsuario: vi.fn(async (red: string, usuario: string) => ({ red, usuario, estado: 'no_pude_confirmar' as const, url: `https://example.com/${usuario}`, consultadoEn: new Date().toISOString() })) };
});

beforeEach(() => {
  vi.stubEnv('IA_SIMULADA', '1');
  vi.stubEnv('IA_SILENCIO', '1');
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  fichas.lista = [];
  fichas.google = null;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

/** La ficha ajena tal como la devuelve el lector (forma de compass/crawler-google-places). */
const FICHA_CDMX = mapearFicha(
  {
    title: 'dulce lupita',
    categoryName: 'Tienda de alimentación',
    address: 'C. 77 #34, Col. Puebla, Venustiano Carranza, 15020 Ciudad de México, CDMX, México',
    city: 'Venustiano Carranza, Ciudad de México',
    state: 'Cd. de México',
    postalCode: '15020',
    phone: '+52 55 2643 1187',
    website: null,
    totalScore: null,
    reviewsCount: 0,
    reviews: [],
    placeId: 'ChIJcdmxDulceLupita',
    cid: '4455667788',
    claimThisBusiness: true,
    url: 'https://www.google.com/maps/search/?api=1&query=dulce%20lupita&query_place_id=ChIJcdmxDulceLupita',
    openingHours: [{ day: 'lunes', hours: '9 a.m.–7 p.m.' }],
  },
  'Dulce Lupita Puebla',
) as LecturaFichaAmplia;

/** Otra, en Puebla, con el mismo nombre (puede ser suya o de otro). */
const FICHA_PUEBLA = mapearFicha(
  {
    title: 'Dulce Lupita',
    categoryName: 'Pastelería',
    address: 'Av. 5 de Mayo 210, Centro, 72000 Heroica Puebla de Zaragoza, Pue., México',
    city: 'Heroica Puebla de Zaragoza',
    state: 'Pue.',
    postalCode: '72000',
    phone: '+52 222 410 8899',
    website: null,
    totalScore: 4.8,
    reviewsCount: 12,
    reviews: [],
    placeId: 'ChIJpueblaDulceLupita',
    cid: '9988776655',
    claimThisBusiness: false,
    url: 'https://www.google.com/maps/search/?api=1&query=Dulce%20Lupita&query_place_id=ChIJpueblaDulceLupita',
  },
  'Dulce Lupita Puebla',
) as LecturaFichaAmplia;

/** Otro negocio que sale en la misma búsqueda pero ni se llama parecido (no se le pregunta por él). */
const FICHA_MISC = mapearFicha(
  {
    title: 'Misc Mi Lupita',
    categoryName: 'Tienda de alimentación',
    address: 'Felipe Díaz Palacios 14, San Cristóbal Tulcingo, 72100 Heroica Puebla de Zaragoza, Pue., México',
    city: 'Heroica Puebla de Zaragoza',
    state: 'Pue.',
    phone: null,
    reviewsCount: 3,
    reviews: [],
    placeId: 'ChIJmiscMiLupita',
    url: 'https://www.google.com/maps/search/?api=1&query=Misc%20Mi%20Lupita&query_place_id=ChIJmiscMiLupita',
  },
  'Dulce Lupita Puebla',
) as LecturaFichaAmplia;

const NEGOCIO = {
  id: 'prueba-identidad',
  slug: null,
  nombre: 'Dulce Lupita',
  frase: 'Vendo pasteles para bodas, se llama Dulce Lupita. No tengo nada en internet.',
  giro: 'Pastelería',
  tipo: 'fisico' as const,
  cliente: 'personas' as const,
  ciudad: 'Puebla',
  whatsapp: null as string | null,
};

async function correr(rama: ClaveRama, o: { lecturas?: Lecturas; activos?: Activo[]; perfil?: PerfilNegocio; whatsapp?: string | null; hilo?: { autor: 'dueno' | 'hormiga'; texto: string }[] } = {}) {
  const arnes = crearArnes({ carpeta: 'C/pruebas', lecturas: o.lecturas ?? {}, negocio: { ...NEGOCIO, whatsapp: o.whatsapp ?? null, perfil: o.perfil ?? { atiendeEnZona: true } } });
  const activos = (o.activos ?? []).map((a) => ({ ...a, confirmado: 'si' as const }));
  arnes.activos.splice(0, arnes.activos.length, ...activos);
  const hilo = (o.hilo ?? []).map((m, i) => ({ id: `m${i}`, hilo: rama, autor: m.autor, texto: m.texto, botones: [], tarjetas: [], adjuntos: [], pide: null, camaraId: null, creadoEn: new Date().toISOString() }));
  const r = arnes.contextoRevision(rama, { activos, hilo });
  await REVISORAS[rama]!(r.ctx);
  return { ...r, arnes, perfil: r.ctx.negocio.perfil };
}

const DE_GOOGLE = ['visibilidad.ficha', 'visibilidad.resenas', 'visibilidad.pedir_resenas', 'visibilidad.datos'];

function textoVisible(r: Awaited<ReturnType<typeof correr>>): string {
  return [...r.hallazgos.map((h) => `${h.resumen} ${h.detalle ?? ''}`), ...[...r.cierres.values()].map((c) => `${c.porque} ${c.necesita?.texto ?? ''}`), ...r.mensajes].join('\n');
}

function reglasBasicas(r: Awaited<ReturnType<typeof correr>>) {
  expect(r.sinCerrar()).toEqual([]);
  for (const [clave, v] of r.cierres) {
    if (v.semaforo === 'gris') continue;
    const hs = r.hallazgos.filter((h) => h.camaraId === `cam-${clave}`);
    expect(hs.length, `${clave} cerró en ${v.semaforo} sin hallazgo`).toBeGreaterThan(0);
    for (const h of hs) expect(h.evidencias.length).toBeGreaterThan(0);
  }
  expect(textoVisible(r)).not.toMatch(/\b(scraping|prompt|pipeline|API|deploy|token|backend|render|bug)\b/i);
}

describe('identidad: un nombre parecido nunca basta', () => {
  it('CASO EXACTO: dueño sin activos, nombre común, ficha parecida en otra ciudad → no se toma como suya', async () => {
    fichas.lista = [FICHA_CDMX];
    const r = await correr('visibilidad');
    reglasBasicas(r);
    // No se guarda como su ficha ni llena su perfil.
    expect(r.arnes.lecturas.google).toBeUndefined();
    expect(r.perfil.direccion ?? null).toBeNull();
    expect(r.perfil.telefono ?? null).toBeNull();
    expect(r.perfil.horario ?? null).toBeNull();
    // Las cuatro cámaras de Google: rojo honesto ("no encontré una que pueda confirmar como tuya"), con la búsqueda de evidencia.
    for (const c of DE_GOOGLE) expect(r.cierres.get(c)?.semaforo, c).toBe('rojo');
    const ficha = r.hallazgos.find((h) => h.camaraId === 'cam-visibilidad.ficha')!;
    expect(ficha.resumen).toMatch(/No encontré una ficha de Google Maps que pueda confirmar como tuya/);
    expect(ficha.detalle).toMatch(/"dulce lupita" \(tienda de alimentación\) en la Ciudad de México, no en Puebla/);
    expect(ficha.evidencias[0].tipo).toBe('medicion');
    expect(ficha.evidencias[0].cita).toMatch(/Buscamos "Dulce Lupita Puebla" en Google Maps/);
    expect(ficha.evidencias[0].url).toMatch(/google\.com\/maps\/search\/Dulce%20Lupita%20Puebla/);
    // Lo que vio el dueño en producción ya no puede salir.
    const visible = textoVisible(r);
    expect(visible).not.toMatch(/existe, pero no está a tu nombre|todavía no tiene reseñas|recl[aá]m|C\. 77|Venustiano Carranza|15020/i);
    expect(r.hallazgos.flatMap((h) => h.evidencias).some((e) => e.tipo === 'enlace' && /query_place_id=ChIJcdmx/.test(e.url ?? ''))).toBe(false);
    // Nadie le insiste: sin pedido en el chat por esto (la ficha nueva se le arma igual).
    expect(r.mensajes.filter((m) => /ficha/i.test(m))).toEqual([]);
  });

  it('lo que salió en la búsqueda real (11 dic): la de la CDMX y una tienda de Puebla con otro nombre → rojo, solo se menciona la parecida', async () => {
    fichas.lista = [FICHA_CDMX, FICHA_MISC];
    const r = await correr('visibilidad');
    reglasBasicas(r);
    expect(r.arnes.lecturas.google).toBeUndefined();
    for (const c of DE_GOOGLE) expect(r.cierres.get(c)?.semaforo, c).toBe('rojo');
    expect(textoVisible(r)).not.toMatch(/Misc Mi Lupita/);
    expect(r.hallazgos.find((h) => h.camaraId === 'cam-visibilidad.ficha')?.detalle).toMatch(/en la Ciudad de México, no en Puebla/);
  });

  it('si en la búsqueda no sale nada con su nombre → rojo "no encontramos" con la búsqueda (sin preguntarle por negocios ajenos)', async () => {
    fichas.lista = [FICHA_MISC];
    const r = await correr('visibilidad');
    reglasBasicas(r);
    for (const c of DE_GOOGLE) expect(r.cierres.get(c)?.semaforo, c).toBe('rojo');
    expect(r.hallazgos.find((h) => h.camaraId === 'cam-visibilidad.ficha')?.resumen).toMatch(/No encontramos tu negocio en Google Maps/);
    expect(textoVisible(r)).not.toMatch(/Misc Mi Lupita/);
    expect(r.mensajes.filter((m) => /ficha/i.test(m))).toEqual([]);
  });

  it('ficha parecida en su misma ciudad, sin teléfono ni página que coincidan → gris preguntándole si es suya (un solo mensaje)', async () => {
    fichas.lista = [FICHA_PUEBLA];
    const r = await correr('visibilidad');
    reglasBasicas(r);
    expect(r.arnes.lecturas.google).toBeUndefined();
    expect(r.perfil.direccion ?? null).toBeNull();
    for (const c of DE_GOOGLE) expect(r.cierres.get(c)?.semaforo, c).toBe('gris');
    const ficha = r.hallazgos.find((h) => h.camaraId === 'cam-visibilidad.ficha')!;
    expect(ficha.resumen).toMatch(/no puedo confirmar que sea tuya/);
    expect(ficha.detalle).toMatch(/salió "Dulce Lupita" \(pastelería\) en Av\. 5 de Mayo 210, Centro, Puebla\. Si es tuya/);
    expect(r.cierres.get('visibilidad.ficha')?.necesita?.texto).toMatch(/Si la ficha "Dulce Lupita" \(pastelería\) .* es tuya, pásame su enlace/);
    expect(r.cierres.get('visibilidad.resenas')?.porque).toMatch(/primero necesito saber cuál es tu ficha/);
    expect(r.mensajes.filter((m) => /es tuya/.test(m))).toHaveLength(1);
    expect(textoVisible(r)).not.toMatch(/Tienes \d|estrellas con|existe, pero/);
  });

  it('la misma ficha SÍ es suya si coincide su teléfono con el WhatsApp que dio el dueño (y entonces llena su perfil, anotando de dónde salió)', async () => {
    fichas.lista = [FICHA_PUEBLA];
    const r = await correr('visibilidad', { whatsapp: '222 410 8899' });
    expect(r.arnes.lecturas.google?.nombre).toBe('Dulce Lupita');
    expect((r.arnes.lecturas.google as LecturaFichaAmplia).confirmadaPor).toEqual(['teléfono']);
    expect(r.perfil.direccion).toMatch(/Av\. 5 de Mayo 210/);
    expect((r.arnes.lecturas.origenPerfil as Record<string, string>).direccion).toBe('ficha');
    expect(r.cierres.get('visibilidad.ficha')?.semaforo).not.toBe('gris');
    expect(r.hallazgos.find((h) => h.camaraId === 'cam-visibilidad.ficha')?.detalle).toMatch(/coincide por teléfono/);
  });

  it('una ficha guardada antes del arreglo (tomada solo por el nombre) se descarta: se borra, se quita del perfil lo que se copió de ella y no se vuelve a tomar', async () => {
    fichas.lista = [FICHA_CDMX];
    const vieja = { ...structuredClone(FICHA_CDMX), leidoEn: new Date().toISOString() };
    delete (vieja as Partial<LecturaFichaAmplia>).confirmadaPor;
    const r = await correr('visibilidad', {
      lecturas: { google: vieja },
      perfil: { atiendeEnZona: true, direccion: FICHA_CDMX.direccion!, telefono: '55 2643 1187', horario: 'lunes: 9 a.m.–7 p.m.', queVende: 'Pasteles para bodas' },
    });
    reglasBasicas(r);
    expect(r.arnes.lecturas.google).toBeUndefined();
    expect(r.perfil.direccion ?? null).toBeNull();
    expect(r.perfil.telefono ?? null).toBeNull();
    expect(r.perfil.horario ?? null).toBeNull();
    expect(r.perfil.queVende).toBe('Pasteles para bodas');
    expect(r.arnes.lecturas.fichasDescartadas).toEqual(expect.arrayContaining(['place:ChIJcdmxDulceLupita']));
    for (const c of DE_GOOGLE) expect(r.cierres.get(c)?.semaforo, c).toBe('rojo');
  });

  it('lo que dijo el dueño no se toca aunque la ficha guardada se descarte', async () => {
    fichas.lista = [FICHA_CDMX];
    const vieja = { ...structuredClone(FICHA_CDMX), leidoEn: new Date().toISOString() };
    const r = await correr('visibilidad', { lecturas: { google: vieja }, perfil: { atiendeEnZona: true, direccion: 'Calle 3 Sur 1502, Puebla', telefono: '222 555 0101' } });
    expect(r.arnes.lecturas.google).toBeUndefined();
    expect(r.perfil.direccion).toBe('Calle 3 Sur 1502, Puebla');
    expect(r.perfil.telefono).toBe('222 555 0101');
  });

  it('Marca no usa una ficha guardada que no está confirmada como suya', async () => {
    const vieja = { ...structuredClone(FICHA_CDMX), leidoEn: new Date().toISOString() };
    const r = await correr('marca', { lecturas: { google: vieja } });
    expect(r.perfil.direccion ?? null).toBeNull();
    expect(r.fuentes.has(FICHA_CDMX.url)).toBe(false);
  });

  it('en Google, un resultado que solo trae su nombre no cuenta como suyo', async () => {
    const ahora = new Date().toISOString();
    fichas.google = [
      {
        consulta: 'Dulce Lupita Puebla',
        url: 'https://www.google.com/search?q=Dulce+Lupita+Puebla',
        resultados: [
          { posicion: 1, titulo: 'Dulce Lupita - Tienda de alimentación en CDMX', url: 'https://www.ejemplo-directorio.mx/dulce-lupita-cdmx', descripcion: null },
          { posicion: 2, titulo: 'Pasteles en Puebla', url: 'https://www.otro.mx/', descripcion: null },
          { posicion: 3, titulo: 'Recetas de pastel', url: 'https://www.recetas.mx/', descripcion: null },
        ],
        buscadoEn: ahora,
      },
    ];
    const r = await correr('visibilidad');
    expect(r.cierres.get('visibilidad.google')?.semaforo).toBe('rojo');
    const h = r.hallazgos.find((x) => x.camaraId === 'cam-visibilidad.google')!;
    expect(h.resumen).toMatch(/no sale ninguna página tuya/);
    expect(h.resumen).not.toMatch(/Apareces/);
    expect(h.detalle).toMatch(/Dulce Lupita - Tienda de alimentación en CDMX/);
  });
});

describe('identidad: lo que contesta el dueño a "¿es tuya esta ficha?"', () => {
  /** Primera revisión: ficha parecida en su ciudad → se le pregunta. Devuelve el mensaje con la pregunta. */
  async function preguntar(): Promise<string> {
    fichas.lista = [FICHA_PUEBLA];
    const r = await correr('visibilidad');
    const pregunta = r.mensajes.find((m) => /es tuya/.test(m));
    expect(pregunta).toBeTruthy();
    return pregunta as string;
  }

  it('"Sí, es mía" (pregunta por una sola ficha de su ciudad) → la toma como suya por su respuesta', async () => {
    const pregunta = await preguntar();
    const r = await correr('visibilidad', { hilo: [{ autor: 'hormiga', texto: pregunta }, { autor: 'dueno', texto: 'Sí, es mía' }] });
    reglasBasicas(r);
    const g = r.arnes.lecturas.google as LecturaFichaAmplia | undefined;
    expect(g?.placeId).toBe('ChIJpueblaDulceLupita');
    expect(g?.confirmadaPor).toEqual(['el dueño dijo que es suya']);
    expect(r.cierres.get('visibilidad.ficha')?.semaforo).not.toBe('gris');
    expect(r.hallazgos.find((h) => h.camaraId === 'cam-visibilidad.ficha')?.detalle ?? '').toMatch(/nos dijiste que es tuya/);
    expect(r.mensajes.filter((m) => /es tuya/.test(m))).toEqual([]);
  });

  it('"No, esa no es mía" → rojo "no encontramos" citando su respuesta, y no se le vuelve a preguntar', async () => {
    const pregunta = await preguntar();
    const r = await correr('visibilidad', { hilo: [{ autor: 'hormiga', texto: pregunta }, { autor: 'dueno', texto: 'No, esa no es mía' }] });
    reglasBasicas(r);
    expect(r.arnes.lecturas.google).toBeUndefined();
    for (const c of DE_GOOGLE) expect(r.cierres.get(c)?.semaforo, c).toBe('rojo');
    const ficha = r.hallazgos.find((h) => h.camaraId === 'cam-visibilidad.ficha');
    expect(ficha?.detalle).toMatch(/salió "Dulce Lupita", pero nos dijiste que no es tuya/);
    expect(ficha?.evidencias.some((e) => e.tipo === 'dato_del_dueno')).toBe(true);
    expect(r.mensajes.filter((m) => /es tuya/.test(m))).toEqual([]);
    // Otra revisión más tarde (sin repetir la plática): sigue sin preguntarle.
    const otra = await correr('visibilidad', { lecturas: r.arnes.lecturas });
    expect(otra.cierres.get('visibilidad.ficha')?.semaforo).toBe('rojo');
    expect(otra.mensajes.filter((m) => /es tuya/.test(m))).toEqual([]);
  });

  it('"No sé" o algo que no contesta la pregunta → sigue preguntando (ni suya ni ajena)', async () => {
    const pregunta = await preguntar();
    for (const texto of ['No sé', 'no puedo ahorita', '¿Cuándo está lista mi página?']) {
      const r = await correr('visibilidad', { hilo: [{ autor: 'hormiga', texto: pregunta }, { autor: 'dueno', texto }] });
      expect(r.arnes.lecturas.google, texto).toBeUndefined();
      expect(r.cierres.get('visibilidad.ficha')?.semaforo, texto).toBe('gris');
    }
  });

  it('una ficha descartada no hace que otra cuente como descartada (la clave ya no es la dirección sin su id)', async () => {
    // Antes la clave salía de la dirección sin lo de después del "?": todas las fichas de Maps compartían la misma y,
    // con una sola descartada, ninguna otra se podía confirmar con el teléfono que dio el dueño.
    fichas.lista = [FICHA_PUEBLA];
    const vieja = `url:${normalizarUrl(FICHA_CDMX.url) ?? FICHA_CDMX.url}`;
    const r = await correr('visibilidad', { perfil: { atiendeEnZona: true, telefono: '222 410 8899' }, lecturas: { fichasDescartadas: ['place:ChIJcdmxDulceLupita', vieja] } as unknown as Lecturas });
    const g = r.arnes.lecturas.google as LecturaFichaAmplia | undefined;
    expect(g?.placeId).toBe('ChIJpueblaDulceLupita');
    expect(g?.confirmadaPor).toContain('teléfono');
  });
});
