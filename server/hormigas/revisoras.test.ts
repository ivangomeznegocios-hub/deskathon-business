/**
 * Pruebas de las revisoras con el arnés: IA simulada, sin Apify y sin red (dominios y usuarios simulados).
 * Carril C.  npx vitest run server/hormigas
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Activo, ClaveRama } from '../../shared/contrato';
import { crearArnes, LECTURAS_DEMO } from '../arnes';
import { obtenerIA } from '../ia';
import { USO_CERO, type IA } from '../ia/tipos';
import type { Lecturas } from '../tipos';
import { REVISORAS } from '.';
import { correrRevisora, Revision } from './comun';
import { invitaAComprar, redesSugeridas } from './redes';
import { buscarFichas, type LecturaFichaAmplia } from '../herramientas/apify';
import type { CompetenciaLeida } from '../herramientas/competencia';
import { analizarHtml } from '../herramientas/pagina';
import { mismaDireccion } from './visibilidad';

vi.mock('../herramientas/dominio', async (original) => {
  const real = await original<typeof import('../herramientas/dominio')>();
  return {
    ...real,
    revisarDominio: vi.fn(async (dominio: string) => ({ dominio, estado: 'parece_libre' as const, fuenteUrl: null, consultadoEn: new Date().toISOString(), como: 'dns' as const })),
  };
});

vi.mock('../herramientas/usuario', async (original) => {
  const real = await original<typeof import('../herramientas/usuario')>();
  return {
    ...real,
    revisarUsuario: vi.fn(async (red: string, usuario: string) => ({ red, usuario, estado: 'no_pude_confirmar' as const, url: `https://example.com/${usuario}`, consultadoEn: new Date().toISOString() })),
  };
});

vi.mock('../herramientas/red', async (original) => {
  const real = await original<typeof import('../herramientas/red')>();
  return { ...real, traer: vi.fn(real.traer) };
});

// Solo para "Tu competencia": las búsquedas de Google Maps se pueden simular por prueba (por defecto, la real sin token).
vi.mock('../herramientas/apify', async (original) => {
  const real = await original<typeof import('../herramientas/apify')>();
  return { ...real, buscarFichas: vi.fn(real.buscarFichas) };
});

beforeEach(() => {
  vi.stubEnv('APIFY_TOKEN', '');
  vi.stubEnv('IA_SIMULADA', '1');
  vi.stubEnv('IA_SILENCIO', '1');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

const silencio = () => {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
};

function lecturasFrescas(): Lecturas {
  const l = structuredClone(LECTURAS_DEMO);
  const ahora = new Date().toISOString();
  for (const v of Object.values(l)) if (v && typeof v === 'object' && 'leidoEn' in v) (v as { leidoEn: string }).leidoEn = ahora;
  return l;
}

const haceDias = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

/** Lectura de una página (como la deja el lector) que enlaza a estas redes. */
function sitioQueEnlaza(url: string, redes: string[]) {
  const html = `<html><head><title>Dulce Lupita</title></head><body><h1>Pasteles de boda</h1>${redes.map((u) => `<a href="${u}">red</a>`).join('')}</body></html>`;
  const a = analizarHtml(html, url);
  return {
    url, urlFinal: url, abre: true, https: true, titulo: a.titulo, descripcion: a.descripcion, vistaMovil: a.vistaMovil, pesoKb: 20, telefonos: a.telefonos, whatsapp: a.whatsapp,
    correos: a.correos, redes: a.redes, colores: [], textoPrincipal: a.textoPrincipal, estadoHttp: 200, motivo: null, respuestaMs: 300, nombreSitio: a.nombreSitio, h1: a.h1,
    logoUrl: null, imagenPrincipal: null, icono: null, temaColor: null, tipografias: [], plataforma: a.plataforma, subdominioGratis: false, mapas: a.mapas,
    enlaceResenas: a.enlaceResenas, enlacesWhatsapp: a.enlacesWhatsapp, formularios: a.formularios, senales: a.senales, datosNegocio: a.datosNegocio,
    velocidadMovil: null, leidoEn: new Date().toISOString(),
  };
}

async function correr(
  rama: ClaveRama,
  o: { lecturas?: Lecturas; activos?: Activo[]; ia?: IA; capturas?: { nombre: string; bytes: Uint8Array }[]; negocio?: Record<string, unknown>; hilo?: { autor: 'dueno' | 'hormiga'; texto: string }[] } = {},
) {
  silencio();
  const arnes = crearArnes({ carpeta: 'C/pruebas', lecturas: o.lecturas ?? lecturasFrescas(), negocio: o.negocio as never });
  if (o.activos) arnes.activos.splice(0, arnes.activos.length, ...o.activos.map((a) => ({ ...a, confirmado: 'si' as const })));
  const capturas = [];
  for (const c of o.capturas ?? []) capturas.push(await arnes.archivos.guardar({ nombre: c.nombre, mime: 'image/png', bytes: c.bytes, origen: 'dueno' }));
  const hilo = (o.hilo ?? []).map((m, i) => ({ id: `m${i}`, hilo: rama, autor: m.autor, texto: m.texto, botones: [], tarjetas: [], adjuntos: [], pide: null, camaraId: null, creadoEn: new Date().toISOString() }));
  const r = arnes.contextoRevision(rama, { ...(o.activos ? { activos: o.activos } : {}), ...(o.ia ? { ia: o.ia } : {}), capturas, hilo });
  await REVISORAS[rama]!(r.ctx);
  return { ...r, arnes };
}

function comprobarReglas(r: Awaited<ReturnType<typeof correr>>) {
  // Todas cerradas.
  expect(r.sinCerrar()).toEqual([]);
  // Ningún color sin hallazgo con evidencia.
  for (const [clave, v] of r.cierres) {
    if (v.semaforo === 'gris') continue;
    const hs = r.hallazgos.filter((h) => h.camaraId === `cam-${clave}`);
    expect(hs.length, `${clave} cerró en ${v.semaforo} sin hallazgo`).toBeGreaterThan(0);
    for (const h of hs) expect(h.evidencias.length).toBeGreaterThan(0);
  }
  // Un solo mensaje de pedidos por hormiguita.
  expect(r.mensajes.filter((m) => /captura|Mándame|Pásame|Busca en Google/.test(m)).length).toBeLessThanOrEqual(1);
  // Nada de palabras prohibidas en lo que ve el dueño.
  const visible = [...r.hallazgos.map((h) => `${h.resumen} ${h.detalle ?? ''}`), ...[...r.cierres.values()].map((c) => c.porque), ...r.mensajes].join(' ');
  expect(visible).not.toMatch(/\b(scraping|prompt|pipeline|API|deploy|token|backend|render|bug)\b/i);
}

describe('revisoras con el negocio de ejemplo', () => {
  for (const rama of ['marca', 'redes', 'visibilidad', 'infraestructura', 'publicidad'] as ClaveRama[]) {
    it(`${rama}: cierra todo, con evidencia y un solo pedido`, async () => {
      const r = await correr(rama);
      comprobarReglas(r);
    });
  }

  it('redes: con publicaciones viejas, frecuencia en rojo citando la última publicación', async () => {
    const r = await correr('redes');
    expect(r.cierres.get('redes.frecuencia')?.semaforo).toBe('rojo');
    const h = r.hallazgos.find((x) => x.camaraId === 'cam-redes.frecuencia')!;
    expect(h.evidencias.some((e) => e.tipo === 'enlace' && /instagram\.com/.test(e.url ?? ''))).toBe(true);
  });

  it('visibilidad: reseña baja sin respuesta → alerta', async () => {
    const r = await correr('visibilidad');
    expect(r.alertas.some((a) => a.tipo === 'resena_sin_responder')).toBe(true);
    expect(r.cierres.get('visibilidad.resenas')?.semaforo).toBe('amarillo');
  });
});

describe('redes', () => {
  it('H-33: sin publicar desde hace años, lo dice en años (no "44 meses" ni "más de dos meses")', async () => {
    const l = lecturasFrescas();
    l.instagram = { ...l.instagram!, publicaciones: [{ fecha: haceDias(1321), texto: 'Pastel', url: 'https://www.instagram.com/p/viejo/', imagenId: null, meGusta: 3 }], ultimaPublicacion: haceDias(1321) };
    l.facebook = { ...l.facebook!, publicaciones: [{ fecha: haceDias(1445), texto: 'Hola', url: 'https://www.facebook.com/dulcelupita.demo/posts/1', imagenId: null, meGusta: 1 }], ultimaPublicacion: haceDias(1445) };
    const r = await correr('redes', { lecturas: l });
    expect(r.cierres.get('redes.frecuencia')?.semaforo).toBe('rojo');
    const h = r.hallazgos.find((x) => x.camaraId === 'cam-redes.frecuencia')!;
    expect(h.resumen).toMatch(/hace más de 3 años y medio \(en Instagram\)/);
    expect(h.detalle).toMatch(/En Facebook tu última publicación fue hace más de 3 años y medio/);
    expect(`${h.resumen} ${h.detalle}`).not.toMatch(/meses/);
    comprobarReglas(r);
  });

  it('publica seguido → frecuencia verde', async () => {
    const l = lecturasFrescas();
    l.instagram = {
      ...l.instagram!,
      publicaciones: [1, 3, 6, 9, 13, 20].map((n, i) => ({ fecha: haceDias(n), texto: i % 2 ? 'Pide tu pastel por WhatsApp' : 'Pastel de boda', url: `https://www.instagram.com/p/x${i}/`, imagenId: null, meGusta: 10 })),
      ultimaPublicacion: haceDias(1),
    };
    // Con su Facebook abandonado (última publicación en julio) baja a amarillo…
    const conFacebook = await correr('redes', { lecturas: structuredClone(l) });
    expect(conFacebook.cierres.get('redes.frecuencia')?.semaforo).toBe('amarillo');
    // …y solo con Instagram al día, verde.
    delete l.facebook;
    const r = await correr('redes', { lecturas: l });
    expect(r.cierres.get('redes.frecuencia')?.semaforo).toBe('verde');
    comprobarReglas(r);
  });

  it('una sola alerta de marca parecida: solo la da Marca, y una vez por revisión', async () => {
    silencio();
    const arnes = crearArnes({ carpeta: 'C/pruebas', lecturas: lecturasFrescas() });
    const vis = arnes.contextoRevision('visibilidad');
    await new Revision(vis.ctx).alerta({ tipo: 'marca_parecida', titulo: 'Hay una pastelería con un nombre parecido', texto: 'Otra ficha con un nombre parecido.' });
    expect(vis.alertas).toHaveLength(0);
    const marca = arnes.contextoRevision('marca');
    const r = new Revision(marca.ctx);
    await r.alerta({ tipo: 'marca_parecida', titulo: 'Existe una marca con tu nombre', texto: 'Hay una marca registrada parecida.' });
    await r.alerta({ tipo: 'marca_parecida', titulo: 'Otra marca parecida', texto: 'Lo mismo con otras palabras.' });
    expect(marca.alertas.map((a) => a.tipo)).toEqual(['marca_parecida']);
  });

  it('punto 15: las publicaciones que citan Contenido y Frecuencia llevan su miniatura guardada con nosotros', async () => {
    const l = lecturasFrescas();
    const ig = l.instagram as NonNullable<Lecturas['instagram']>;
    ig.publicaciones = ig.publicaciones.map((p, i) => ({ ...p, imagenId: `img-pub-${i + 1}` }));
    const r = await correr('redes', { lecturas: l });
    const evidencias = (clave: string) => r.hallazgos.filter((h) => h.camaraId === `cam-${clave}`).flatMap((h) => h.evidencias);
    const deContenido = evidencias('redes.contenido').filter((e) => e.tipo === 'enlace' && /\/p\//.test(e.url ?? ''));
    expect(deContenido.length).toBeGreaterThanOrEqual(1);
    expect(deContenido.length).toBeLessThanOrEqual(3);
    // Cada publicación citada trae su enlace ("ver la fuente") y su miniatura nuestra.
    for (const e of deContenido) {
      expect(e.url).toMatch(/^https:\/\/www\.instagram\.com\//);
      expect(e.archivoUrl).toMatch(/^\/f\/img-pub-\d/);
    }
    expect(evidencias('redes.frecuencia').some((e) => e.archivoUrl === '/f/img-pub-1/captura')).toBe(true);
    comprobarReglas(r);
  });

  it('perfiles que solo enlaza su página: cuentan como suyos y, sin poder leerlos, quedan en gris pidiendo captura', async () => {
    const l = lecturasFrescas();
    delete l.instagram;
    delete l.facebook;
    const web = 'https://dulcelupita.mx/';
    l.sitio = sitioQueEnlaza(web, ['https://www.instagram.com/dulcelupita/', 'https://www.facebook.com/DulceLupitaPasteles', 'https://www.facebook.com/wix']) as never;
    const activos: Activo[] = [{ id: 'act-web', tipo: 'sitio', url: web, origen: 'dueno', confirmado: 'si', titulo: null, descripcion: null, imagenUrl: null }];
    const negocio = { whatsapp: null, perfil: { atiendeEnZona: true } };
    const r = await correr('redes', { lecturas: structuredClone(l), activos, negocio });
    for (const c of ['redes.contenido', 'redes.frecuencia', 'redes.perfiles']) expect(r.cierres.get(c)?.semaforo, c).toBe('gris');
    expect(r.cierres.get('redes.frecuencia')?.necesita?.texto).toMatch(/Instagram/);
    expect(r.hallazgos.find((h) => h.camaraId === 'cam-redes.cuales')?.resumen).toMatch(/Instagram y Facebook/);
    expect(r.hallazgos.map((h) => h.resumen).join(' ')).not.toMatch(/@wix\b/);
    comprobarReglas(r);
    // Marca no afirma de los perfiles que no pudo leer.
    const m = await correr('marca', { lecturas: l, activos, negocio });
    const textos = r.hallazgos.concat(m.hallazgos).find((h) => h.camaraId === 'cam-marca.textos');
    if (textos) expect(textos.resumen).not.toMatch(/tus perfiles/);
    comprobarReglas(m);
  });

  it('sin redes → rojo honesto; si dijo que usa una pero falta el enlace → se le pide', async () => {
    const l = lecturasFrescas();
    delete l.instagram;
    delete l.facebook;
    const sinNada = await correr('redes', { lecturas: structuredClone(l), activos: [], negocio: { whatsapp: null, perfil: { atiendeEnZona: true } } });
    expect(sinNada.cierres.get('redes.cuales')?.semaforo).toBe('rojo');
    expect(sinNada.cierres.get('redes.frecuencia')?.semaforo).toBe('rojo');
    comprobarReglas(sinNada);

    const dijo = await correr('redes', { lecturas: l, activos: [] });
    const f = dijo.cierres.get('redes.frecuencia');
    expect(f?.semaforo).toBe('gris');
    expect(f?.necesita?.texto).toMatch(/enlace de tu perfil de Instagram/);
    comprobarReglas(dijo);
  });

  it('perfil confirmado que no se puede leer → gris pidiendo captura; con la captura, se revisa', async () => {
    const ig: Activo = { id: 'act-ig', tipo: 'instagram', url: 'https://www.instagram.com/dulcelupita.demo/', origen: 'dueno', confirmado: 'si', titulo: null, descripcion: null, imagenUrl: null };
    const sinLectura = lecturasFrescas();
    delete sinLectura.instagram;
    delete sinLectura.facebook;
    const primera = await correr('redes', { lecturas: sinLectura, activos: [ig] });
    const gris = primera.cierres.get('redes.frecuencia');
    expect(gris?.semaforo).toBe('gris');
    expect(gris?.necesita?.tipo).toBe('captura');
    expect(primera.mensajes.length).toBe(1);

    // El dueño manda la captura: la IA (simulada aquí) la lee y la cámara se cierra con evidencia de captura.
    const base = obtenerIA();
    const ia: IA = {
      modo: 'simulada',
      correrAgente: (o) => base.correrAgente(o),
      juzgar: (o) => base.juzgar(o),
      generarEstructurado: async <T,>() => ({
        dato: {
          que: 'perfil_instagram', usuario: 'dulcelupita.demo', nombre: 'Dulce Lupita', descripcion: 'Pasteles en Puebla', enlace: null, seguidores: 1240, publicaciones: 87,
          fechaUltimaPublicacion: haceDias(3).slice(0, 10), calificacion: null, totalResenas: null, telefono: null, direccion: null, horario: null, resenas: [], loQueSeVe: 'Perfil de Instagram.',
        } as T,
        uso: USO_CERO,
      }),
    };
    const segunda = await correr('redes', { lecturas: structuredClone(sinLectura), activos: [ig], ia, capturas: [{ nombre: 'perfil.png', bytes: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, ...new Array(300).fill(0)]) }] });
    expect(segunda.cierres.get('redes.frecuencia')?.semaforo).toBe('verde');
    const h = segunda.hallazgos.find((x) => x.camaraId === 'cam-redes.frecuencia')!;
    expect(h.evidencias[0].tipo).toBe('captura');
    expect(segunda.arnes.lecturas.instagram?.comoSeLeyo).toBe('captura');
  });

  it('redes sugeridas según el tipo de negocio (plan §5)', () => {
    expect(redesSugeridas({ giro: 'Pastelería', tipo: 'fisico', cliente: 'personas', frase: 'Pasteles de boda' }).redes.slice(0, 2)).toEqual(['instagram', 'facebook']);
    expect(redesSugeridas({ giro: 'Consultoría fiscal', tipo: 'fisico', cliente: 'empresas', frase: '' }).redes[0]).toBe('linkedin');
    expect(redesSugeridas({ giro: 'Maquila de ropa', tipo: 'fisico', cliente: 'ambos', frase: '' }).redes).toEqual(['linkedin', 'facebook', 'whatsapp']);
    expect(redesSugeridas({ giro: 'Guitarras', tipo: 'en_linea', cliente: 'personas', frase: '' }).redes).toEqual(['instagram', 'tiktok', 'youtube', 'facebook']);
    expect(redesSugeridas({ giro: 'Impresión 3D a pedido', tipo: 'en_linea', cliente: 'personas', frase: '' }).redes).toContain('pinterest');
  });

  it('H-25: si el dueño no dijo dónde atiende ni a quién le vende, no se afirma ("un negocio local que le vende a personas")', () => {
    expect(redesSugeridas({ giro: 'Tamales', tipo: null, cliente: null, frase: 'Vendo tamales ricos' }).uno).toBe('un negocio como el tuyo');
    expect(redesSugeridas({ giro: 'Tamales', tipo: 'fisico', cliente: null, frase: '' }).uno).toBe('un negocio local como el tuyo');
    expect(redesSugeridas({ giro: 'Tamales', tipo: null, cliente: 'personas', frase: '' }).uno).toBe('un negocio que le vende a personas');
    expect(redesSugeridas({ giro: 'Tamales', tipo: 'mixto', cliente: 'personas', frase: '' }).uno).toBe('un negocio local que le vende a personas');
  });

  it('H-26: sin nombre no se propone usuario con un nombre que no existe', async () => {
    const l = lecturasFrescas();
    delete l.instagram;
    delete l.facebook;
    delete l.tiktok;
    delete l.sitio;
    const r = await correr('redes', { lecturas: l, activos: [], negocio: { nombre: null, whatsapp: null, perfil: { atiendeEnZona: true, notas: { omitido_nombre: 'sin_nombre' } } } });
    const h = r.hallazgos.find((x) => x.camaraId === 'cam-redes.usuario');
    expect(h?.resumen ?? '').not.toMatch(/tu negocio"/i);
    if (h) expect(h.resumen).toMatch(/cuando elijas el nombre/);
    comprobarReglas(r);
  });

  it('reconoce cuando una publicación invita a comprar', () => {
    expect(invitaAComprar('Pídelo por WhatsApp 222 123 4567')).toBe(true);
    expect(invitaAComprar('Link en bio para tus pedidos')).toBe(true);
    expect(invitaAComprar('Pastel de tres pisos para la boda de Ana y Luis 💍')).toBe(false);
  });
});

describe('visibilidad', () => {
  it('direcciones distintas solo entre lugares públicos (pueden ser sucursales): amarillo, sin alerta, y lo que salió de Google no se cita como dicho por el dueño', async () => {
    const l = lecturasFrescas();
    l.facebook = { ...l.facebook!, telefono: null, direccion: 'Calle 5 de Mayo 400, Centro, Puebla, Pue.' } as never;
    const r = await correr('visibilidad', { lecturas: l, negocio: { whatsapp: null, perfil: { atiendeEnZona: true, direccion: l.google!.direccion!, telefono: l.google!.telefono! } } });
    expect(r.cierres.get('visibilidad.datos')?.semaforo).toBe('amarillo');
    expect(r.alertas.some((a) => a.tipo === 'datos_distintos')).toBe(false);
    const h = r.hallazgos.find((x) => x.camaraId === 'cam-visibilidad.datos')!;
    expect(h.detalle).toMatch(/sucursal/);
    expect(h.evidencias.some((e) => e.tipo === 'dato_del_dueno')).toBe(false);
    comprobarReglas(r);
  });

  it('dos teléfonos no es un error: se pregunta si los dos son suyos (amarillo, sin alerta, con botones), nunca "unifícalos"', async () => {
    const l = lecturasFrescas();
    l.facebook = { ...l.facebook!, telefono: '222 999 8888', direccion: null } as never;
    silencio();
    const arnes = crearArnes({ carpeta: 'C/pruebas', lecturas: l });
    const dichos: { texto: string; botones: { valor: string; texto: string }[] }[] = [];
    const r = arnes.contextoRevision('visibilidad', {
      async decir(texto, o) {
        dichos.push({ texto, botones: o?.botones ?? [] });
      },
    });
    await REVISORAS.visibilidad!(r.ctx);
    const cierre = r.cierres.get('visibilidad.datos');
    expect(cierre?.semaforo).toBe('amarillo');
    expect(cierre?.necesita?.tipo).toBe('dato');
    expect(r.alertas.some((a) => a.tipo === 'datos_distintos')).toBe(false);
    const h = r.hallazgos.find((x) => x.camaraId === 'cam-visibilidad.datos')!;
    expect(h.resumen).toMatch(/222 999 8888 \(Facebook\)/);
    expect(h.resumen).toMatch(/son tuyos\?/);
    const todo = [h.resumen, h.detalle ?? '', ...dichos.map((d) => d.texto)].join(' ');
    expect(todo).not.toMatch(/unific|un solo (número|teléfono)|deja(r)? (solo )?uno/i);
    const pregunta = dichos.find((d) => d.botones.length);
    // Su WhatsApp (dato del dueño), el de su ficha y el de Facebook: tres números; los dos que no dio él se pueden marcar.
    expect(pregunta?.botones.map((b) => b.valor)).toEqual(['telefonos_ambos', 'telefonos_viejo_2227654321', 'telefonos_viejo_2229998888', 'despues']);
    expect(pregunta?.botones[0].texto).toBe('Sí, todos son míos');
    expect(pregunta?.botones[2].texto).toBe('El 222 999 8888 ya no es mío');
  });

  it('dos teléfonos: si dice que los dos son suyos, verde; si dice que uno ya no es suyo, rojo con alerta para quitarlo', async () => {
    const l = lecturasFrescas();
    l.google = { ...l.google!, telefono: '222 123 4567' };
    l.facebook = { ...l.facebook!, telefono: '222 999 8888', direccion: l.google.direccion } as never;
    const pregunta = { id: 'p1', hilo: 'visibilidad' as const, autor: 'hormiga' as const, texto: 'Vi dos teléfonos… ¿Los dos son tuyos?', botones: [{ valor: 'telefonos_ambos', texto: 'Sí, los dos son míos' }, { valor: 'telefonos_viejo_2229998888', texto: 'El 222 999 8888 ya no es mío' }, { valor: 'despues', texto: 'Después' }], tarjetas: [], adjuntos: [], pide: null, camaraId: null, creadoEn: new Date().toISOString() };
    const contesta = (texto: string) => [pregunta, { ...pregunta, id: 'p2', autor: 'dueno' as const, texto, botones: [] }];
    silencio();
    const a = crearArnes({ carpeta: 'C/pruebas', lecturas: structuredClone(l) });
    const ra = a.contextoRevision('visibilidad', { hilo: contesta('Sí, los dos son míos') });
    await REVISORAS.visibilidad!(ra.ctx);
    expect(ra.cierres.get('visibilidad.datos')?.semaforo).toBe('verde');
    expect(ra.cierres.get('visibilidad.datos')?.necesita ?? null).toBeNull();
    const ha = ra.hallazgos.find((x) => x.camaraId === 'cam-visibilidad.datos')!;
    expect(ha.evidencias.some((e) => e.tipo === 'dato_del_dueno' && /los dos teléfonos son tuyos/.test(e.cita ?? ''))).toBe(true);

    const b = crearArnes({ carpeta: 'C/pruebas', lecturas: structuredClone(l) });
    const rb = b.contextoRevision('visibilidad', { hilo: contesta('El 222 999 8888 ya no es mío') });
    await REVISORAS.visibilidad!(rb.ctx);
    expect(rb.cierres.get('visibilidad.datos')?.semaforo).toBe('rojo');
    const alerta = rb.alertas.find((x) => x.tipo === 'datos_distintos');
    expect(alerta?.titulo).toBe('Un teléfono que ya no usas sigue en Facebook');
    expect(alerta?.texto).toMatch(/Quítalo de ahí/);
  });

  it('sin Apify ni IA real, la búsqueda en Google queda en gris pidiendo una captura (nunca inventada)', async () => {
    const r = await correr('visibilidad');
    const g = r.cierres.get('visibilidad.google');
    expect(g?.semaforo).toBe('gris');
    expect(g?.necesita?.texto).toMatch(/Busca en Google/);
  });

  it('compara direcciones sin fijarse en el formato', () => {
    expect(mismaDireccion('Av. Juárez 123, Centro, 72000 Puebla, Pue.', 'Avenida Juárez #123 Col. Centro, Puebla')).toBe(true);
    expect(mismaDireccion('Av. Juárez 123, Centro, Puebla', 'Av. Juárez 456, Centro, Puebla')).toBe(false);
    expect(mismaDireccion('Calle 5 de Mayo 10, 72000 Puebla', 'Calle 5 de Mayo 10, 72160 Puebla')).toBe(false);
  });
});

describe('infraestructura', () => {
  it('sin página: rojo con evidencia, y dominios con su nombre revisados', async () => {
    const r = await correr('infraestructura');
    expect(r.cierres.get('infra.pagina')?.semaforo).toBe('rojo');
    comprobarReglas(r);
  });

  it('H-13: si el .com con su nombre ya tiene dueño (aunque el .com.mx esté libre), sale como alerta', async () => {
    const { revisarDominio } = await import('../herramientas/dominio');
    vi.mocked(revisarDominio).mockImplementation(async (dominio: string) => ({
      dominio,
      estado: dominio.endsWith('.com') ? ('ocupado' as const) : ('parece_libre' as const),
      fuenteUrl: null,
      consultadoEn: new Date().toISOString(),
      como: 'dns' as const,
    }));
    try {
      const r = await correr('infraestructura');
      expect(r.cierres.get('infra.dominio')?.semaforo).toBe('rojo');
      const a = r.alertas.find((x) => x.tipo === 'dominio_ocupado');
      expect(a?.titulo).toMatch(/dulcelupita\.com ya tiene dueño/);
      expect(a?.texto).toMatch(/asegura dulcelupita\.com\.mx/);
      comprobarReglas(r);
    } finally {
      vi.mocked(revisarDominio).mockImplementation(async (dominio: string) => ({ dominio, estado: 'parece_libre' as const, fuenteUrl: null, consultadoEn: new Date().toISOString(), como: 'dns' as const }));
    }
  });

  it('si el dueño dijo "Ya es mío" del dominio ocupado: es su dominio, sin alerta de "ya tiene dueño"', async () => {
    const { revisarDominio } = await import('../herramientas/dominio');
    vi.mocked(revisarDominio).mockImplementation(async (dominio: string) => ({ dominio, estado: 'ocupado' as const, fuenteUrl: null, consultadoEn: new Date().toISOString(), como: 'dns' as const }));
    try {
      const arnes = crearArnes({ carpeta: 'C/pruebas' });
      const r = await correr('infraestructura', { negocio: { perfil: { ...arnes.negocio.perfil, notas: { dominio_propio: 'dulcelupita.com' } } } });
      expect(r.alertas.some((x) => x.tipo === 'dominio_ocupado')).toBe(false);
      expect(r.cierres.get('infra.dominio')?.semaforo).toBe('verde');
      const h = r.hallazgos.find((x) => x.camaraId === 'cam-infra.dominio')!;
      expect(h.resumen).toMatch(/Tienes dominio propio: dulcelupita\.com/);
      expect(h.evidencias.some((e) => e.tipo === 'dato_del_dueno' && /dulcelupita\.com es tuyo/.test(e.cita ?? ''))).toBe(true);
      comprobarReglas(r);
    } finally {
      vi.mocked(revisarDominio).mockImplementation(async (dominio: string) => ({ dominio, estado: 'parece_libre' as const, fuenteUrl: null, consultadoEn: new Date().toISOString(), como: 'dns' as const }));
    }
  });
});

describe('una sola petición en la plática (punto 7)', () => {
  it('con varias cosas que pedir, el mensaje lleva solo una (la de botones primero); las demás se quedan en su habitación', async () => {
    silencio();
    const arnes = crearArnes({ carpeta: 'C/pruebas', lecturas: lecturasFrescas() });
    const v = arnes.contextoRevision('visibilidad');
    const r = new Revision(v.ctx);
    await r.pedir('visibilidad.ficha', { tipo: 'captura', texto: 'Mándame una captura de tu ficha' }, 'No pude abrir tu ficha.');
    await r.pedir('visibilidad.google', { tipo: 'captura', texto: 'Busca en Google "pastelería en Puebla" y mándame una captura' }, 'No pude buscar.');
    await r.guardar({ camara: 'visibilidad.datos', resumen: 'Vi dos teléfonos.', semaforo: 'amarillo', evidencias: [{ tipo: 'medicion', fuente: 'Revisión', cita: 'Dos teléfonos distintos.' }] });
    await r.preguntar('visibilidad.datos', { semaforo: 'amarillo', porque: 'Vi dos teléfonos.', necesita: { tipo: 'dato', texto: '¿Son tuyos los dos teléfonos?' }, mensaje: 'Vi dos teléfonos. ¿Los dos son tuyos?', botones: [{ valor: 'telefonos_ambos', texto: 'Sí, los dos son míos' }] });
    await r.enviarPedidos();
    expect(v.mensajes).toEqual(['Vi dos teléfonos. ¿Los dos son tuyos?']);
    // Las otras dos siguen pidiendo lo suyo en su habitación.
    expect(v.cierres.get('visibilidad.ficha')?.necesita?.texto).toBe('Mándame una captura de tu ficha');
    expect(v.cierres.get('visibilidad.google')?.necesita?.tipo).toBe('captura');
  });

  it('si su presentación dejó una pregunta con botones sin contestar, la revisión no suma otra', async () => {
    silencio();
    const arnes = crearArnes({ carpeta: 'C/pruebas', lecturas: lecturasFrescas() });
    const ahora = new Date().toISOString();
    const hilo = [{ id: 'p', hilo: 'visibilidad' as const, autor: 'hormiga' as const, texto: 'Soy Visibilidad… ¿Ya tienes ficha en Google?', botones: [{ valor: 'si', texto: 'Sí' }, { valor: 'despues', texto: 'Después' }], tarjetas: [], adjuntos: [], pide: null, camaraId: null, creadoEn: ahora, presentacion: true }];
    const v = arnes.contextoRevision('visibilidad', { hilo });
    const r = new Revision(v.ctx);
    await r.guardar({ camara: 'visibilidad.datos', resumen: 'Vi dos teléfonos.', semaforo: 'amarillo', evidencias: [{ tipo: 'medicion', fuente: 'Revisión', cita: 'Dos teléfonos distintos.' }] });
    await r.preguntar('visibilidad.datos', { semaforo: 'amarillo', porque: 'Vi dos teléfonos.', necesita: { tipo: 'dato', texto: '¿Son tuyos los dos teléfonos?' }, mensaje: 'Vi dos teléfonos. ¿Los dos son tuyos?', botones: [{ valor: 'telefonos_ambos', texto: 'Sí, los dos son míos' }] });
    await r.enviarPedidos();
    expect(v.mensajes).toEqual([]);
    expect(v.cierres.get('visibilidad.datos')?.necesita?.texto).toBe('¿Son tuyos los dos teléfonos?');
  });

  it('en la apertura (llamado temprano) no se le escribe nada: lo que pide se queda en su habitación', async () => {
    for (const rama of ['marca', 'publicidad', 'visibilidad'] as ClaveRama[]) {
      const r = await correr(rama, { negocio: { etapa: 'platica' } });
      expect(r.mensajes, rama).toEqual([]);
      expect([...r.cierres.values()].some((c) => c.necesita), rama).toBe(true);
    }
  });

  it('lo que ya se le pidió (y dejó para después) no se le vuelve a pedir en la segunda revisión', async () => {
    silencio();
    const arnes = crearArnes({ carpeta: 'C/pruebas', lecturas: lecturasFrescas() });
    const ahora = new Date().toISOString();
    const pide = { tipo: 'captura' as const, texto: 'Mándame una captura de tu ficha' };
    const hilo = [
      { id: 'm1', hilo: 'visibilidad' as const, autor: 'hormiga' as const, texto: 'Mándame una captura de tu ficha.', botones: [], tarjetas: [], adjuntos: [], pide, camaraId: null, creadoEn: ahora },
      { id: 'm2', hilo: 'visibilidad' as const, autor: 'dueno' as const, texto: 'Después', botones: [], tarjetas: [], adjuntos: [], pide: null, camaraId: null, creadoEn: ahora },
    ];
    const v = arnes.contextoRevision('visibilidad', { hilo });
    const r = new Revision(v.ctx);
    await r.pedir('visibilidad.ficha', pide, 'No pude abrir tu ficha.');
    await r.enviarPedidos();
    expect(v.mensajes).toEqual([]);
    expect(v.cierres.get('visibilidad.ficha')?.necesita?.texto).toBe('Mándame una captura de tu ficha');
    // Una petición nueva sin botones también espera en su habitación (una a la vez en su plática)…
    const r2 = new Revision(v.ctx);
    await r2.pedir('visibilidad.google', { tipo: 'captura', texto: 'Busca en Google "pastelería en Puebla" y mándame una captura' }, 'No pude buscar.');
    await r2.enviarPedidos();
    expect(v.mensajes).toEqual([]);
    expect(v.cierres.get('visibilidad.google')?.necesita?.tipo).toBe('captura');
    // …pero una pregunta nueva con botones (se contesta de un toque) sí sale.
    const r3 = new Revision(v.ctx);
    await r3.guardar({ camara: 'visibilidad.datos', resumen: 'Vi dos teléfonos.', semaforo: 'amarillo', evidencias: [{ tipo: 'medicion', fuente: 'Revisión', cita: 'Dos teléfonos distintos.' }] });
    await r3.preguntar('visibilidad.datos', { semaforo: 'amarillo', porque: 'Vi dos teléfonos.', necesita: { tipo: 'dato', texto: '¿Son tuyos los dos teléfonos?' }, mensaje: 'Vi dos teléfonos. ¿Los dos son tuyos?', botones: [{ valor: 'telefonos_ambos', texto: 'Sí, los dos son míos' }] });
    await r3.enviarPedidos();
    expect(v.mensajes).toEqual(['Vi dos teléfonos. ¿Los dos son tuyos?']);
  });
});

describe('publicidad', () => {
  it('sin poder revisar la biblioteca ni respuesta del dueño → gris con pregunta y botones', async () => {
    const r = await correr('publicidad');
    const c = r.cierres.get('publicidad.anuncios');
    expect(c?.semaforo).toBe('gris');
    expect(c?.necesita?.tipo).toBe('dato');
    expect(r.mensajes.length).toBe(1);
  });

  it('si el dueño ya dijo que no se anuncia → rojo con su respuesta como evidencia', async () => {
    const r = await correr('publicidad', { negocio: { perfil: { atiendeEnZona: true, notas: { anuncios: 'No' } } } });
    expect(r.cierres.get('publicidad.anuncios')?.semaforo).toBe('rojo');
    const h = r.hallazgos.find((x) => x.camaraId === 'cam-publicidad.anuncios')!;
    expect(h.evidencias[0].tipo).toBe('dato_del_dueno');
    comprobarReglas(r);
  });

  it('sin la biblioteca, vale lo que su página de Facebook ya leída dice claro ("no está publicando anuncios"), con la liga exacta a sus anuncios', async () => {
    const l = lecturasFrescas();
    l.facebook = { ...l.facebook!, anunciaHoy: false, idBibliotecaAnuncios: '1539556789622457' } as never;
    const r = await correr('publicidad', { lecturas: l });
    expect(r.cierres.get('publicidad.anuncios')?.semaforo).toBe('rojo');
    const e = r.hallazgos.find((x) => x.camaraId === 'cam-publicidad.anuncios')!.evidencias[0];
    expect(e.tipo).toBe('medicion');
    expect(e.cita).toMatch(/decía que no está publicando anuncios/);
    expect(e.url).toMatch(/view_all_page_id=1539556789622457/);
    comprobarReglas(r);
  });

  it('si su página de Facebook dice que sí anuncia, no se inventa cuántos: se pregunta', async () => {
    const l = lecturasFrescas();
    l.facebook = { ...l.facebook!, anunciaHoy: true } as never;
    const r = await correr('publicidad', { lecturas: l });
    expect(r.cierres.get('publicidad.anuncios')?.semaforo).toBe('gris');
  });

  it('lee el estado de anuncios de la página solo con frases claras, y la liga a la biblioteca usa su identificador', async () => {
    const { estadoAnuncios, bibliotecaAnunciosUrl } = await import('../herramientas/apify');
    expect(estadoAnuncios("This Page isn't currently running ads.")).toBe(false);
    expect(estadoAnuncios('This Page is currently running ads.')).toBe(true);
    expect(estadoAnuncios('Algo distinto')).toBeNull();
    expect(estadoAnuncios(undefined)).toBeNull();
    expect(bibliotecaAnunciosUrl('Pasteleria Ideal', '1539556789622457')).toMatch(/view_all_page_id=1539556789622457/);
    expect(bibliotecaAnunciosUrl('Pasteleria Ideal')).toMatch(/q=Pasteleria%20Ideal/);
  });
});

describe('enlaces que el dueño pega en el chat', () => {
  it('el enlace de Instagram pegado en el chat cuenta como suyo en la siguiente revisión', async () => {
    const l = lecturasFrescas();
    delete l.instagram;
    delete l.facebook;
    const r = await correr('redes', {
      lecturas: l,
      activos: [],
      negocio: { whatsapp: null, perfil: { atiendeEnZona: true } },
      hilo: [{ autor: 'dueno', texto: 'Este es mi insta: https://www.instagram.com/dulcelupita.demo/?hl=es' }],
    });
    // Sin lector, su Instagram queda en gris pidiendo captura (ya no "no tienes redes").
    expect(r.cierres.get('redes.frecuencia')?.semaforo).toBe('gris');
    const cuales = r.hallazgos.find((x) => x.camaraId === 'cam-redes.cuales')!;
    expect(cuales.evidencias.some((e) => e.tipo === 'dato_del_dueno' && /instagram\.com\/dulcelupita\.demo/.test(e.cita ?? ''))).toBe(true);
    comprobarReglas(r);
  });
});

describe('marca', () => {
  it('lee la respuesta del registro anotada desde el chat', async () => {
    const r = await correr('marca', { negocio: { perfil: { atiendeEnZona: true, notas: { marca_registrada: 'sí, ya está' } } } });
    expect(r.cierres.get('marca.registro')?.semaforo).toBe('verde');
  });
});

describe('tiempos', () => {
  it('si una lectura se cuelga, cierra todo en gris a tiempo (sin adivinar con datos a medias)', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      silencio();
      const arnes = crearArnes({ carpeta: 'C/pruebas', lecturas: lecturasFrescas(), minutos: 1 });
      const r = arnes.contextoRevision('infraestructura', {});
      const promesa = correrRevisora(r.ctx, { hormiga: 'infraestructura', frases: {}, leer: () => new Promise<void>(() => undefined), dictaminar: async () => [], agente: async () => null });
      await vi.advanceTimersByTimeAsync(25_000);
      const rev = await promesa;
      expect(r.sinCerrar()).toEqual([]);
      expect([...r.cierres.values()].every((c) => c.semaforo === 'gris')).toBe(true);
      expect(rev.notas.join(' ')).toMatch(/no terminó/);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('infraestructura', () => {
  it('si su página no abrió (dos intentos), eso es rojo; lo que depende de la página queda en gris, sin adivinar', async () => {
    const l = lecturasFrescas();
    delete l.instagram;
    delete l.facebook;
    const web = 'https://dulcelupita.mx/';
    l.sitio = { ...sitioQueEnlaza(web, []), abre: false, titulo: null, motivo: 'La página no respondió.', intentos: 2 } as never;
    const activos: Activo[] = [{ id: 'act-web', tipo: 'sitio', url: web, origen: 'dueno', confirmado: 'si', titulo: null, descripcion: null, imagenUrl: null }];
    const r = await correr('infraestructura', { lecturas: l, activos, negocio: { whatsapp: null, perfil: { atiendeEnZona: true } } });
    expect(r.cierres.get('infra.pagina')?.semaforo).toBe('rojo');
    expect(r.hallazgos.find((h) => h.camaraId === 'cam-infra.pagina')?.resumen).toMatch(/dos veces/);
    for (const c of ['infra.cotizador', 'infra.whatsapp', 'infra.liga']) expect(r.cierres.get(c)?.semaforo, c).toBe('gris');
    comprobarReglas(r);
  });

  it('si el registro de dominios no contesta, su dominio no se da por inexistente: verde por su página, sin fecha inventada', async () => {
    const { revisarDominio } = await import('../herramientas/dominio');
    vi.mocked(revisarDominio).mockImplementationOnce(async () => {
      throw new Error('El registro no contestó.');
    });
    const l = lecturasFrescas();
    delete l.instagram;
    delete l.facebook;
    const web = 'https://dulcelupita.mx/';
    l.sitio = { ...sitioQueEnlaza(web, []), motivoVelocidad: 'Google limitó las mediciones por hoy.' } as never;
    const activos: Activo[] = [{ id: 'act-web', tipo: 'sitio', url: web, origen: 'dueno', confirmado: 'si', titulo: null, descripcion: null, imagenUrl: null }];
    const r = await correr('infraestructura', { lecturas: l, activos, negocio: { whatsapp: null, perfil: { atiendeEnZona: true } } });
    expect(r.cierres.get('infra.dominio')?.semaforo).toBe('verde');
    const h = r.hallazgos.find((x) => x.camaraId === 'cam-infra.dominio')!;
    expect(h.resumen).toMatch(/dulcelupita\.mx/);
    expect(h.resumen).not.toMatch(/pagado|vence|No encontramos/);
    expect(h.evidencias[0].tipo).toBe('enlace');
    comprobarReglas(r);
  });

  it('una dirección prestada (wixsite) no se consulta como si fuera su dominio', async () => {
    const { revisarDominio } = await import('../herramientas/dominio');
    vi.mocked(revisarDominio).mockClear();
    const l = lecturasFrescas();
    delete l.instagram;
    delete l.facebook;
    const web = 'https://dulcelupita.wixsite.com/pasteles';
    l.sitio = { ...sitioQueEnlaza(web, []), subdominioGratis: true, motivoVelocidad: 'Google limitó las mediciones por hoy.' } as never;
    const activos: Activo[] = [{ id: 'act-web', tipo: 'sitio', url: web, origen: 'dueno', confirmado: 'si', titulo: null, descripcion: null, imagenUrl: null }];
    const r = await correr('infraestructura', { lecturas: l, activos, negocio: { whatsapp: null, perfil: { atiendeEnZona: true } } });
    expect(r.cierres.get('infra.dominio')?.semaforo).toBe('amarillo');
    expect(r.hallazgos.find((x) => x.camaraId === 'cam-infra.dominio')?.resumen).toMatch(/prestada/);
    expect(vi.mocked(revisarDominio).mock.calls.some(([x]) => /wixsite/.test(String(x)))).toBe(false);
    comprobarReglas(r);
  });

  it('la liga de su Instagram que redirige a su página cuenta como liga a su página (y se dice cómo se supo)', async () => {
    const red = await import('../herramientas/red');
    const real = await vi.importActual<typeof import('../herramientas/red')>('../herramientas/red');
    const liga = 'http://www.dulcelupita.com.mx/';
    const web = 'https://dulcelupita.mx/';
    vi.mocked(red.traer).mockImplementation(async (url, o) =>
      url === liga
        ? { ok: true, estado: 200, url: web, tipo: 'text/html', bytes: new Uint8Array(0), truncado: false, pesoBytes: 0, ms: 5, cabeceras: new Headers(), redirecciones: [liga] }
        : real.traer(url, o),
    );
    try {
      const l = lecturasFrescas();
      delete l.facebook;
      l.instagram = { ...l.instagram!, enlace: liga, enlaces: [liga] } as never;
      l.sitio = { ...sitioQueEnlaza(web, []), motivoVelocidad: 'Google limitó las mediciones por hoy.' } as never;
      const activos: Activo[] = [
        { id: 'act-web', tipo: 'sitio', url: web, origen: 'dueno', confirmado: 'si', titulo: null, descripcion: null, imagenUrl: null },
        { id: 'act-ig', tipo: 'instagram', url: 'https://www.instagram.com/dulcelupita.demo/', origen: 'dueno', confirmado: 'si', titulo: null, descripcion: null, imagenUrl: null },
      ];
      const r = await correr('infraestructura', { lecturas: l, activos, negocio: { whatsapp: null, perfil: { atiendeEnZona: true } } });
      expect(r.cierres.get('infra.liga')?.semaforo).toBe('verde');
      const h = r.hallazgos.find((x) => x.camaraId === 'cam-infra.liga')!;
      expect(h.resumen).toMatch(/lleva a tu página/);
      // El perfil solo cita la liga; a dónde lleva es una medición aparte, con la dirección a la que llegó.
      expect(h.evidencias.find((e) => e.tipo === 'enlace')?.cita).not.toMatch(/lleva a/);
      expect(h.evidencias.some((e) => e.tipo === 'medicion' && e.url === web && (e.cita ?? '').includes(liga))).toBe(true);
      comprobarReglas(r);
    } finally {
      vi.mocked(red.traer).mockImplementation(real.traer);
    }
  });
});

describe('publicidad', () => {
  it('con el píxel de Meta en su página y "sí me anuncio": verde, citando su página', async () => {
    const l = lecturasFrescas();
    const web = 'https://dulcelupita.mx/';
    const sitio = sitioQueEnlaza(web, []);
    sitio.senales = { ...sitio.senales, pixelMeta: true };
    l.sitio = sitio as never;
    const activos: Activo[] = [{ id: 'act-web', tipo: 'sitio', url: web, origen: 'dueno', confirmado: 'si', titulo: null, descripcion: null, imagenUrl: null }];
    const r = await correr('publicidad', { lecturas: l, activos, negocio: { perfil: { atiendeEnZona: true, notas: { anuncios: 'si' } } } });
    expect(r.cierres.get('publicidad.anuncios')?.semaforo).toBe('verde');
    const h = r.hallazgos.find((x) => x.camaraId === 'cam-publicidad.anuncios')!;
    expect(h.evidencias.some((e) => e.tipo === 'enlace' && /píxel de Meta/.test(e.cita ?? ''))).toBe(true);
    comprobarReglas(r);
  });
});

describe('negocio sin nombre (H-26)', () => {
  it('Marca no pregunta por el IMPI ni revisa un nombre que no existe; Visibilidad no pide buscar "tu negocio"', async () => {
    const l = lecturasFrescas();
    delete l.instagram;
    delete l.facebook;
    delete l.tiktok;
    delete l.sitio;
    delete l.google;
    const negocio = { nombre: null, giro: 'Tamales', ciudad: null, whatsapp: null, perfil: { atiendeEnZona: true, notas: { omitido_nombre: 'sin_nombre' } } };
    const marca = await correr('marca', { lecturas: structuredClone(l), activos: [], negocio });
    expect(marca.cierres.get('marca.registro')?.semaforo).toBe('gris');
    expect(marca.cierres.get('marca.registro')?.necesita ?? null).toBeNull();
    expect(marca.mensajes.some((m) => /IMPI/.test(String(m)))).toBe(false);
    if (marca.cierres.has('marca.nombre')) expect(marca.cierres.get('marca.nombre')?.porque).toMatch(/cuando lo elijas/);
    comprobarReglas(marca);

    const vis = await correr('visibilidad', { lecturas: structuredClone(l), activos: [], negocio });
    const google = vis.cierres.get('visibilidad.google');
    expect(google?.semaforo).toBe('gris');
    expect(google?.necesita?.texto ?? '').not.toMatch(/tu negocio/i);
    expect(google?.necesita?.texto ?? '').toMatch(/tamales/);
    comprobarReglas(vis);
  });
});

describe('capturas del dueño (H-10)', () => {
  it('si su captura no se pudo leer, la hormiguita lo dice y la vuelve a pedir (nunca se queda callada)', async () => {
    const l = lecturasFrescas();
    delete l.instagram;
    delete l.facebook;
    delete l.tiktok;
    const r = await correr('marca', {
      lecturas: l,
      activos: [],
      negocio: { perfil: { atiendeEnZona: true, marcaRegistrada: 'si' } },
      capturas: [{ nombre: 'mis-publicaciones.png', bytes: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]) }],
    });
    const acuse = r.mensajes.find((m) => /Recibí tu captura/.test(m));
    expect(acuse, r.mensajes.join(' | ')).toMatch(/no alcancé a leer lo que necesitaba/);
    expect(r.cierres.get('marca.plantillas')?.semaforo).toBe('gris');
    expect(r.cierres.get('marca.plantillas')?.necesita?.tipo).toBe('captura');
    comprobarReglas(r);
  });
});

describe('lo que el dueño ya dijo que no tiene (H-43)', () => {
  function sinNadaEnInternet(): Lecturas {
    const l = lecturasFrescas();
    for (const k of ['instagram', 'facebook', 'tiktok', 'sitio', 'google'] as const) delete (l as Record<string, unknown>)[k];
    return l;
  }
  const marcaDe = (r: Awaited<ReturnType<typeof correr>>, c: string) => r.hallazgos.find((h) => h.camaraId === `cam-${c}`);

  it('contestó "No tengo todavía" (logo) y "Solo uso WhatsApp": no le pide logo ni capturas y lo dice en rojo con su respuesta', async () => {
    const r = await correr('marca', {
      lecturas: sinNadaEnInternet(),
      activos: [],
      negocio: { nombre: 'Pastelería Doña Chela', ciudad: 'Puebla', perfil: { atiendeEnZona: true, marcaRegistrada: 'no', redesQueUsa: ['whatsapp'], notas: { pagina: 'no', logo: 'no' } } },
    });
    for (const c of ['marca.logo', 'marca.colores', 'marca.plantillas', 'marca.manual']) {
      expect(r.cierres.get(c)?.semaforo, c).toBe('rojo');
      expect(r.cierres.get(c)?.necesita ?? null, c).toBeNull();
      expect(marcaDe(r, c)?.evidencias[0]?.tipo, c).toBe('dato_del_dueno');
    }
    expect(marcaDe(r, 'marca.logo')?.evidencias[0]?.cita).toMatch(/todavía no tienes logo/);
    expect(marcaDe(r, 'marca.plantillas')?.evidencias[0]?.cita).toMatch(/solo usas WhatsApp/);
    expect(marcaDe(r, 'marca.colores')?.evidencias[0]?.cita).toMatch(/logo.*WhatsApp.*página/);
    expect(r.mensajes.join(' | ')).not.toMatch(/Mándame|captura/i);
    comprobarReglas(r);
  });

  it('sin página ni redes y sin saber si tiene logo: le pide solo su logo, una vez (nada de capturas de perfiles)', async () => {
    const r = await correr('marca', {
      lecturas: sinNadaEnInternet(),
      activos: [],
      negocio: { nombre: 'Pastelería Doña Chela', ciudad: 'Puebla', perfil: { atiendeEnZona: true, marcaRegistrada: 'no', redesQueUsa: [], notas: { pagina: 'no' } } },
    });
    expect(r.cierres.get('marca.logo')?.necesita?.texto).toMatch(/Mándame tu logo/);
    expect(r.cierres.get('marca.colores')?.necesita?.texto).toMatch(/Mándame tu logo/);
    expect(r.cierres.get('marca.plantillas')?.semaforo).toBe('rojo');
    expect(marcaDe(r, 'marca.plantillas')?.evidencias[0]?.cita).toMatch(/no usas redes/);
    expect(r.mensajes.join(' | ')).not.toMatch(/captura de tu perfil|últimas publicaciones/);
    expect(r.mensajes.filter((m) => /Mándame tu logo/.test(m)).length).toBe(1);
    comprobarReglas(r);
  });

  it('si ya subió su logo, no se lo vuelve a pedir', async () => {
    const r = await correr('marca', {
      lecturas: sinNadaEnInternet(),
      activos: [],
      negocio: { nombre: 'Pastelería Doña Chela', ciudad: 'Puebla', perfil: { atiendeEnZona: true, marcaRegistrada: 'no', redesQueUsa: ['whatsapp'], logoActualId: 'logo-del-dueno', notas: { pagina: 'no', logo: 'si' } } },
    });
    expect(r.cierres.get('marca.logo')?.necesita ?? null).toBeNull();
    expect(r.cierres.get('marca.colores')?.necesita ?? null).toBeNull();
    expect(r.mensajes.join(' | ')).not.toMatch(/Mándame tu logo/);
    comprobarReglas(r);
  });

  it('si no contestó nada de eso, se porta como antes (pide capturas de lo que sí puede tener)', async () => {
    const r = await correr('marca', {
      lecturas: sinNadaEnInternet(),
      activos: [],
      negocio: { nombre: 'Pastelería Doña Chela', ciudad: 'Puebla', perfil: { atiendeEnZona: true, marcaRegistrada: 'no' } },
    });
    expect(r.cierres.get('marca.plantillas')?.necesita?.tipo).toBe('captura');
    expect(r.cierres.get('marca.colores')?.necesita?.texto).toMatch(/captura de tu perfil/);
    comprobarReglas(r);
  });
});

describe('publicidad en tres habitaciones (punto 24)', () => {
  async function correrTres(o: { lecturas?: Lecturas; negocio?: Record<string, unknown> } = {}) {
    silencio();
    const arnes = crearArnes({ carpeta: 'C/pruebas', lecturas: o.lecturas ?? lecturasFrescas(), negocio: o.negocio as never });
    const r = arnes.contextoRevision('publicidad');
    const base = r.ctx.camaras[0];
    r.ctx.camaras.push(
      { ...base, id: 'cam-publicidad.meta', clave: 'publicidad.meta', titulo: 'Anuncios en Facebook e Instagram', orden: 1 },
      { ...base, id: 'cam-publicidad.google', clave: 'publicidad.google', titulo: 'Anuncios en Google', orden: 2 },
    );
    await REVISORAS.publicidad!(r.ctx);
    return r;
  }

  it('sin saber nada: una sola pregunta para las tres y las otras dos en gris esperándola', async () => {
    const r = await correrTres();
    expect(r.sinCerrar()).toEqual([]);
    expect(r.cierres.get('publicidad.anuncios')?.necesita?.tipo).toBe('dato');
    expect(r.cierres.get('publicidad.meta')?.semaforo).toBe('gris');
    expect(r.cierres.get('publicidad.meta')?.necesita ?? null).toBeNull();
    expect(r.cierres.get('publicidad.google')?.semaforo).toBe('gris');
    expect(r.mensajes.length).toBe(1);
  });

  it('con su página de Facebook leída: Meta con evidencia y Google pregunta una sola vez', async () => {
    const l = lecturasFrescas();
    l.facebook = { ...l.facebook!, anunciaHoy: false, idBibliotecaAnuncios: '1539556789622457' } as never;
    const r = await correrTres({ lecturas: l });
    expect(r.cierres.get('publicidad.meta')?.semaforo).toBe('rojo');
    const h = r.hallazgos.find((x) => x.camaraId === 'cam-publicidad.meta')!;
    expect(h.resumen).toMatch(/no te anuncias en Facebook ni en Instagram/);
    expect(h.evidencias[0].tipo).toBe('medicion');
    expect(r.cierres.get('publicidad.google')?.semaforo).toBe('gris');
    expect(r.cierres.get('publicidad.google')?.necesita?.tipo).toBe('dato');
    expect(r.mensajes.length).toBe(1);
  });

  it('si el dueño dijo que no se anuncia: las dos con su respuesta como evidencia', async () => {
    const r = await correrTres({ negocio: { perfil: { atiendeEnZona: true, notas: { anuncios: 'No' } } } });
    for (const c of ['publicidad.meta', 'publicidad.google']) {
      const h = r.hallazgos.find((x) => x.camaraId === `cam-${c}`)!;
      expect(h.evidencias[0].tipo).toBe('dato_del_dueno');
      expect(['rojo', 'amarillo']).toContain(r.cierres.get(c)?.semaforo);
    }
    expect(r.hallazgos.find((x) => x.camaraId === 'cam-publicidad.google')!.resumen).toMatch(/no te anuncias en Google/);
    expect(r.mensajes.length).toBe(0);
  });
});

describe('que tu página salga en Google (visibilidad.seo)', () => {
  const URL_SITIO = 'https://dulcelupita.example.mx/';
  async function correrSeo(html: string | null) {
    silencio();
    const l = lecturasFrescas();
    const arnes = crearArnes({ carpeta: 'C/pruebas', lecturas: l });
    if (html) {
      const a = analizarHtml(html, URL_SITIO);
      l.sitio = { ...sitioQueEnlaza(URL_SITIO, []), titulo: a.titulo, descripcion: a.descripcion, h1: a.h1, imagenPrincipal: a.imagenPrincipal, plataforma: a.plataforma } as never;
      arnes.activos.push({ id: 'act-sitio', tipo: 'sitio', url: URL_SITIO, origen: 'dueno', confirmado: 'si', titulo: null, descripcion: null, imagenUrl: null });
    }
    const r = arnes.contextoRevision('visibilidad');
    // Ya está en el catálogo (K, 01:06); si alguna vez no, se agrega aquí.
    if (!r.ctx.camaras.some((c) => c.clave === 'visibilidad.seo')) r.ctx.camaras.push({ ...r.ctx.camaras[0], id: 'cam-visibilidad.seo', clave: 'visibilidad.seo', titulo: 'Que tu página salga en Google', orden: 9 });
    await REVISORAS.visibilidad!(r.ctx);
    return { ...r, arnes };
  }

  it('página con título "Inicio" y sin descripción: rojo con su calificación y la cita de lo que se leyó', async () => {
    const r = await correrSeo('<html><head><title>Inicio</title></head><body><h1>Bienvenidos</h1></body></html>');
    expect(r.cierres.get('visibilidad.seo')?.semaforo).toBe('rojo');
    const h = r.hallazgos.find((x) => x.camaraId === 'cam-visibilidad.seo')!;
    expect(h.resumen).toMatch(/Tu título dice "Inicio": no dice quién eres ni qué vendes\. Calificación: \d+ de 100\./);
    expect(h.evidencias[0]).toMatchObject({ tipo: 'enlace', url: URL_SITIO });
    expect(h.evidencias[0].cita).toMatch(/Título: "Inicio"; sin descripción/);
    comprobarReglas(r);
  });

  it('página que dice qué vende, dónde y con foto: verde', async () => {
    const r = await correrSeo(
      '<html><head><title>Pasteles de boda en Puebla | Dulce Lupita</title><meta name="description" content="Pasteles de boda y de eventos hechos a la medida en Puebla. Cotiza el tuyo por WhatsApp."><meta property="og:image" content="https://dulcelupita.example.mx/p.jpg"></head><body><h1>Pasteles de boda en Puebla</h1></body></html>',
    );
    expect(r.cierres.get('visibilidad.seo')?.semaforo).toBe('verde');
    comprobarReglas(r);
  });

  it('una liga de Linktree no se califica como página: gris, sin pedirle cambiar su título', async () => {
    const r = await correrSeo('<html><head><title>@dulcelupita | Linktree</title></head><body><h1>Dulce Lupita</h1><a href="https://linktr.ee/dulcelupita">x</a></body></html>');
    expect(r.cierres.get('visibilidad.seo')).toMatchObject({ semaforo: 'gris', necesita: null });
    expect(r.cierres.get('visibilidad.seo')?.porque).toMatch(/liga de Linktree/);
  });

  it('sin página propia: gris, sin pedirle nada', async () => {
    const r = await correrSeo(null);
    expect(r.cierres.get('visibilidad.seo')).toMatchObject({ semaforo: 'gris', necesita: null });
    expect(r.cierres.get('visibilidad.seo')?.porque).toMatch(/Todavía no tengo una página tuya/);
  });
});

describe('tu competencia (visibilidad.competencia)', () => {
  let real: typeof buscarFichas;
  beforeAll(async () => {
    real = (await vi.importActual<typeof import('../herramientas/apify')>('../herramientas/apify')).buscarFichas;
  });
  afterEach(() => {
    vi.mocked(buscarFichas).mockImplementation(real);
  });

  const ficha = (nombre: string, o: Partial<LecturaFichaAmplia> = {}): LecturaFichaAmplia =>
    ({
      url: `https://www.google.com/maps/place/${encodeURIComponent(nombre)}`, placeId: `id-${nombre}`, nombre, categoria: 'Pastelería', direccion: 'Calle 5 #10, Centro, 72000 Puebla, Pue., México',
      telefono: '222 555 0000', horario: ['lunes: 9–19'], descripcion: null, sitioWeb: null, calificacion: 4.7, totalResenas: 300, fotos: 80, resenas: [], comoSeLeyo: 'lector',
      leidoEn: new Date().toISOString(), categorias: [], cerradoPermanente: false, cerradoTemporal: false, sinReclamar: false, cid: null, imagenUrl: null, distribucion: null,
      busqueda: 'pastelería Puebla', ciudad: 'Puebla', estado: 'Puebla', codigoPostal: '72000', ...o,
    }) as LecturaFichaAmplia;

  async function correrCompetencia(fichas: LecturaFichaAmplia[], negocio?: Record<string, unknown>) {
    vi.mocked(buscarFichas).mockClear();
    vi.mocked(buscarFichas).mockImplementation(async (entrada, o) => (o?.cuantas === 6 ? { fichas, motivo: null } : real(entrada, o)));
    silencio();
    const arnes = crearArnes({ carpeta: 'C/pruebas', lecturas: lecturasFrescas(), negocio: { giro: 'Pastelería', ...negocio } as never });
    const r = arnes.contextoRevision('visibilidad');
    if (!r.ctx.camaras.some((c) => c.clave === 'visibilidad.competencia')) r.ctx.camaras.push({ ...r.ctx.camaras[0], id: 'cam-visibilidad.competencia', clave: 'visibilidad.competencia', titulo: 'Tu competencia', orden: 10 });
    await REVISORAS.visibilidad!(r.ctx);
    return { ...r, arnes };
  }

  it('busca su giro en su ciudad, se quita a sí mismo y a los de otro estado, y compara con la misma regla', async () => {
    const r = await correrCompetencia([
      ficha('Pastelería La Esperanza', { sitioWeb: 'https://laesperanza.example.mx' }),
      // Su propia ficha (mismo teléfono) y una sucursal con su nombre: no son competencia.
      ficha('Dulce Lupita Pastelería', { telefono: '222 765 4321' }),
      ficha('Dulce Lupita Angelópolis', { telefono: '222 111 2222' }),
      ficha('Pastelería Lejana', { direccion: 'Av. Reforma 1, Monterrey, N.L., México', estado: 'Nuevo León', ciudad: 'Monterrey' }),
      ficha('Dulces Momentos', { calificacion: 4.5, totalResenas: 96, fotos: 38 }),
      ficha('Pasteles Doña Mary', { calificacion: 4.8, totalResenas: 41, fotos: 12, horario: null }),
    ]);
    expect(vi.mocked(buscarFichas)).toHaveBeenCalledWith({ nombre: 'pastelería Puebla' }, expect.objectContaining({ cuantas: 6 }));
    const c = r.arnes.lecturas.competencia as CompetenciaLeida;
    expect(c.competidores.map((x) => x.nombre)).toEqual(['Pastelería La Esperanza', 'Dulces Momentos', 'Pasteles Doña Mary']);
    expect(c.tu.puntos).toBe(34);
    expect(r.cierres.get('visibilidad.competencia')?.semaforo).toBe('rojo');
    const h = r.hallazgos.find((x) => x.camaraId === 'cam-visibilidad.competencia')!;
    expect(h.resumen).toMatch(/^Pastelería La Esperanza te gana en Google: saca 100 de 100 y tú 34\. Más reseñas en Google \(300 contra tus 23\)\./);
    expect(h.evidencias[0]).toMatchObject({ tipo: 'medicion', fuente: 'Búsqueda en Google Maps' });
    expect(h.evidencias[0].cita).toMatch(/salieron Pastelería La Esperanza \(4\.7 ★, 300 reseñas\)/);
    comprobarReglas(r);
  });

  it('la segunda revisión (llamado temprano y cierre) reusa la búsqueda de hace un rato: una lectura menos', async () => {
    const r = await correrCompetencia([ficha('Pastelería La Esperanza'), ficha('Dulces Momentos', { calificacion: 4.5, totalResenas: 96, fotos: 38 })]);
    expect(r.cierres.get('visibilidad.competencia')?.semaforo).toBeDefined();
    vi.mocked(buscarFichas).mockClear();
    const otra = r.arnes.contextoRevision('visibilidad');
    if (!otra.ctx.camaras.some((c) => c.clave === 'visibilidad.competencia')) otra.ctx.camaras.push({ ...otra.ctx.camaras[0], id: 'cam-visibilidad.competencia', clave: 'visibilidad.competencia', titulo: 'Tu competencia', orden: 10 });
    await REVISORAS.visibilidad!(otra.ctx);
    expect(vi.mocked(buscarFichas)).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ cuantas: 6 }));
    const h = otra.hallazgos.find((x) => x.camaraId === 'cam-visibilidad.competencia')!;
    expect(h.resumen).toMatch(/Pastelería La Esperanza te gana en Google/);
  });

  it('si vende en línea no busca en el mapa: gris, sin pedirle nada', async () => {
    const r = await correrCompetencia([ficha('Pastelería La Esperanza')], { tipo: 'en_linea', perfil: { atiendeEnZona: false } });
    expect(vi.mocked(buscarFichas)).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ cuantas: 6 }));
    expect(r.cierres.get('visibilidad.competencia')).toMatchObject({ semaforo: 'gris', necesita: null });
  });

  it('sin con qué buscar en Google Maps: gris honesto', async () => {
    silencio();
    const arnes = crearArnes({ carpeta: 'C/pruebas', lecturas: lecturasFrescas(), negocio: { giro: 'Pastelería' } as never });
    const r = arnes.contextoRevision('visibilidad');
    if (!r.ctx.camaras.some((c) => c.clave === 'visibilidad.competencia')) r.ctx.camaras.push({ ...r.ctx.camaras[0], id: 'cam-visibilidad.competencia', clave: 'visibilidad.competencia', titulo: 'Tu competencia', orden: 10 });
    await REVISORAS.visibilidad!(r.ctx);
    expect(r.cierres.get('visibilidad.competencia')).toMatchObject({ semaforo: 'gris', porque: 'Hoy no pude buscar a tu competencia en Google Maps.' });
  });
});
