/**
 * Caso grave visto en producción (11 dic): dueño de Puebla sin nada en internet; la revisión tomó como suya
 * la ficha de Google de OTRO negocio con nombre parecido (en CDMX) y la copió a su perfil. Las constructoras
 * del carril F deben defenderse solas: nada de su lugar, reseñas, dirección, teléfono ni horario.
 */
import { describe, expect, it } from 'vitest';
import type { Hallazgo } from '../../../shared/contrato';
import { crearArnes } from '../../arnes';
import type { ContextoConstruccion, LecturaFichaGoogle, Lecturas } from '../../tipos';
import { CONSTRUCTORAS_REDES } from '../redes/index';
import { revisarFicha } from '../redes/fichaPropia';
import { CONSTRUCTORAS_GOOGLE } from './index';

const DIRECCION_AJENA = 'C. 77 #34, Col. Puebla, Venustiano Carranza, 15020 Ciudad de México, CDMX';
const HORARIO_AJENO = ['lunes: 8 a.m.–9 p.m.', 'martes: 8 a.m.–9 p.m.'];

/** Así llegaba la lectura: encontrada al buscar "Dulce Lupita Puebla", sin teléfono ni página que coincidan. */
const fichaAjena = (extra: Record<string, unknown> = {}): LecturaFichaGoogle =>
  ({
    url: 'https://www.google.com/maps/search/?api=1&query=dulce%20lupita&query_place_id=ChIJ_ajeno_123456',
    placeId: 'ChIJ_ajeno_123456',
    nombre: 'dulce lupita',
    categoria: 'Tienda de alimentación',
    direccion: DIRECCION_AJENA,
    telefono: '55 1234 5678',
    horario: HORARIO_AJENO,
    descripcion: null,
    sitioWeb: null,
    calificacion: 4.1,
    totalResenas: 2,
    fotos: 3,
    resenas: [
      { autor: 'Rosa Ajena', estrellas: 5, texto: 'La tiendita de la esquina con los mejores dulces de la colonia.', fecha: '2026-11-02', respondida: false, respuesta: null },
      { autor: 'Beto Ajeno', estrellas: 2, texto: 'Nunca tienen cambio para pagar.', fecha: '2026-10-20', respondida: false, respuesta: null },
    ],
    comoSeLeyo: 'lector',
    leidoEn: '2026-12-11T20:00:00.000Z',
    sinReclamar: true,
    busqueda: 'Dulce Lupita Puebla',
    ...extra,
  }) as LecturaFichaGoogle;

const hallazgoAjeno = (url: string): Hallazgo => ({
  id: 'hal-ajeno',
  camaraId: 'cam-visibilidad.ficha',
  resumen: 'Tu ficha de Google existe pero no está a tu nombre.',
  detalle: null,
  semaforo: 'amarillo',
  evidencias: [{ id: 'ev-ajeno', tipo: 'enlace', fuente: 'Google Maps', url, cita: 'Ficha sin reclamar', archivoUrl: null, tomadoEn: '2026-12-11T20:00:00.000Z' }],
  creadoEn: '2026-12-11T20:00:00.000Z',
});

function arnesConFicha(ficha: LecturaFichaGoogle, negocio: Record<string, unknown> = {}) {
  const lecturas: Lecturas = { google: ficha };
  return crearArnes({
    carpeta: 'F2/test-ficha-ajena',
    lecturas,
    negocio: {
      id: 'neg-ficha-ajena',
      slug: 'dulce-lupita',
      nombre: 'Dulce Lupita',
      frase: 'Vendo pasteles para bodas en Puebla, se llama Dulce Lupita',
      giro: 'Pasteles para bodas',
      tipo: null,
      cliente: null,
      ciudad: 'Puebla',
      whatsapp: null,
      // Lo que `completarPerfil` copió de la ficha ajena (como pasó en producción).
      perfil: { queVende: 'Pasteles para bodas', direccion: DIRECCION_AJENA, telefono: '55 1234 5678', horario: HORARIO_AJENO.join('; ') },
      ...negocio,
    },
  });
}

function ctxDe(arnes: ReturnType<typeof crearArnes>, tipo: Parameters<ReturnType<typeof crearArnes>['contextoConstruccion']>[0], ficha: LecturaFichaGoogle, extra: Partial<ContextoConstruccion> = {}) {
  return arnes.contextoConstruccion(tipo, { activos: [], hallazgos: [hallazgoAjeno(ficha.url)], ...extra });
}

/** Nada de la ficha ajena en el resultado (vista, contenido y preguntas). */
function sinRastroAjeno(res: unknown): void {
  const t = JSON.stringify(res);
  for (const ajeno of ['ChIJ_ajeno', '77 #34', 'Venustiano', 'CDMX', '1234 5678', '8 a.m.', 'Rosa Ajena', 'Beto Ajeno', 'Tienda de alimentación', 'mejores dulces', 'reclám', 'sin reclamar', 'google.com/search']) {
    expect(t, `no debe aparecer «${ajeno}»`).not.toContain(ajeno);
  }
}

describe('Carril F · una ficha de Google ajena (nombre parecido) nunca se da por suya', () => {
  it('revisarFicha: un nombre parecido no basta; teléfono, página, enlace, captura o confirmación de la revisión sí', () => {
    const arnes = arnesConFicha(fichaAjena());
    const base = (lecturas: Lecturas, extra: Partial<ContextoConstruccion> = {}) =>
      arnes.contextoConstruccion('ficha_google', { activos: [], hallazgos: [], lecturas, ...extra });

    expect(revisarFicha(base({ google: fichaAjena() })).descartada).not.toBeNull();
    expect(revisarFicha(base({ google: fichaAjena({ confirmadaPor: ['nombre'] }) })).propia).toBeNull();
    expect(revisarFicha(base({ google: fichaAjena({ confirmadaPor: ['teléfono'] }) })).por).toBe('revision');
    expect(revisarFicha(base({ google: fichaAjena({ comoSeLeyo: 'captura' }) })).por).toBe('captura');
    expect(revisarFicha(base({ google: fichaAjena({ busqueda: null }) })).por).toBe('enlace');
    // Teléfono: el WhatsApp que dio el dueño coincide con el de la ficha.
    expect(revisarFicha(base({ google: fichaAjena() }, { negocio: { ...arnes.contextoConstruccion('ficha_google').negocio, whatsapp: '5215512345678' } })).por).toBe('telefono');
    // Página: el sitio web de la ficha es la página confirmada del dueño.
    const conPagina = base(
      { google: fichaAjena({ sitioWeb: 'https://www.dulcelupita.mx/' }) },
      { activos: [{ id: 'a1', tipo: 'sitio', url: 'https://dulcelupita.mx', origen: 'dueno', confirmado: 'si', titulo: null, descripcion: null, imagenUrl: null }] },
    );
    expect(revisarFicha(conPagina).por).toBe('pagina');
    // Activo de Maps confirmado con el mismo lugar.
    const conActivo = base(
      { google: fichaAjena() },
      { activos: [{ id: 'a2', tipo: 'google_maps', url: 'https://www.google.com/maps/place/?q=place_id:x&query_place_id=ChIJ_ajeno_123456', origen: 'dueno', confirmado: 'si', titulo: null, descripcion: null, imagenUrl: null }] },
    );
    expect(revisarFicha(conActivo).por).toBe('activo');
    // El enlace de su ficha que el dueño escribió en la plática.
    const conHilo = base(
      { google: fichaAjena() },
      { hilo: [{ id: 'm1', hilo: 'visibilidad', autor: 'dueno', texto: `Esta es la mía: ${fichaAjena().url}`, botones: [], tarjetas: [], adjuntos: [], pide: null, camaraId: null, creadoEn: '2026-12-11T20:00:00.000Z' }] },
    );
    expect(revisarFicha(conHilo).por).toBe('enlace');
  });

  it('qr_resenas sin ficha confirmada: no arma un QR con el lugar ajeno; deja el mensaje y cómo sacar su enlace', async () => {
    const ficha = fichaAjena();
    const arnes = arnesConFicha(ficha);
    const ctx = ctxDe(arnes, 'qr_resenas', ficha);
    const res = await CONSTRUCTORAS_GOOGLE.qr_resenas!(ctx);
    sinRastroAjeno(res);
    expect(res.vista.some((b) => b.tipo === 'qr')).toBe(false);
    expect(res.archivos.some((a) => /qr|tarjeta/.test(a.nombre) && /png|pdf/.test(a.mime))).toBe(false);
    expect((res.contenido as { tipoDestino: string }).tipoDestino).toBe('pendiente');
    expect(JSON.stringify(res.vista)).toContain('[tu enlace para pedir reseñas]');
    expect(res.vista.some((b) => b.tipo === 'pasos')).toBe(true);
    for (const a of res.archivos) {
      const leido = await ctx.archivos.leer(a.id);
      expect(new TextDecoder().decode(leido!.bytes)).not.toContain('ChIJ_ajeno');
    }
  });

  it('ficha_google sin ficha confirmada: "lista para crear", sin "reclámala" ni datos de la ficha ajena', async () => {
    const ficha = fichaAjena();
    const arnes = arnesConFicha(ficha);
    const res = await CONSTRUCTORAS_GOOGLE.ficha_google!(ctxDe(arnes, 'ficha_google', ficha));
    // La ficha parecida solo se menciona para que el dueño diga si es suya (nombre y zona, nunca su calle).
    const sinAviso = { ...res, vista: res.vista.filter((b) => !(b.tipo === 'aviso' && /nombre parecido/.test(b.texto))), preguntas: [], contenido: { ...(res.contenido as object), fichaParecidaSinConfirmar: null } };
    sinRastroAjeno(sinAviso);
    expect(JSON.stringify(res)).not.toMatch(/77 #34|Venustiano|reclám|sin reclamar|1234 5678/);
    expect(res.titulo).toMatch(/crear/);
    expect((res.contenido as { tieneFicha: boolean }).tieneFicha).toBe(false);
    expect(res.vista.some((b) => b.tipo === 'aviso' && /nombre parecido/.test(b.texto))).toBe(true);
    const campos = res.vista.find((b) => b.tipo === 'campos');
    if (!campos || campos.tipo !== 'campos') throw new Error('sin campos');
    for (const etiqueta of ['Dirección', 'Teléfono', 'Horario']) {
      const c = campos.campos.find((x) => x.etiqueta.startsWith(etiqueta));
      expect(c?.copiable, etiqueta).toBe(false);
      expect(c?.valor, etiqueta).toMatch(/Pendiente/);
    }
  });

  it('texto_asistentes, respuestas, correcciones y búsquedas no usan la dirección, el teléfono ni las reseñas ajenas', async () => {
    const ficha = fichaAjena();
    const arnes = arnesConFicha(ficha);
    const asistentes = await CONSTRUCTORAS_GOOGLE.texto_asistentes!(ctxDe(arnes, 'texto_asistentes', ficha));
    sinRastroAjeno(asistentes);
    expect(JSON.stringify(asistentes)).not.toMatch(/Ciudad de México/);

    const resenas = await CONSTRUCTORAS_GOOGLE.respuestas_resenas!(ctxDe(arnes, 'respuestas_resenas', ficha));
    sinRastroAjeno(resenas);
    expect(resenas.titulo).toMatch(/modelo/i);
    expect(resenas.vista.some((b) => b.tipo === 'resenas')).toBe(false);

    sinRastroAjeno(await CONSTRUCTORAS_GOOGLE.tabla_correcciones!(ctxDe(arnes, 'tabla_correcciones', ficha)));
    sinRastroAjeno(await CONSTRUCTORAS_GOOGLE.busquedas_objetivo!(ctxDe(arnes, 'busquedas_objetivo', ficha)));
  }, 60_000);

  it('semana1 no cita reseñas ajenas ni da el horario o la dirección de la ficha ajena', async () => {
    const ficha = fichaAjena();
    const arnes = arnesConFicha(ficha);
    const res = await CONSTRUCTORAS_REDES.semana1!(ctxDe(arnes, 'semana1', ficha));
    sinRastroAjeno(res);
  }, 90_000);

  it('con la ficha confirmada (su WhatsApp coincide) sí usa su lugar, su dirección y sus reseñas', async () => {
    const ficha = fichaAjena({ nombre: 'Dulce Lupita', direccion: 'Av. Juárez 123, Centro, Puebla, Pue.', categoria: 'Pastelería' });
    const arnes = arnesConFicha(ficha, { whatsapp: '5512345678', perfil: { queVende: 'Pasteles para bodas' } });
    const qr = await CONSTRUCTORAS_GOOGLE.qr_resenas!(ctxDe(arnes, 'qr_resenas', ficha));
    expect((qr.contenido as { destino: string }).destino).toContain('placeid=ChIJ_ajeno_123456');
    expect(qr.vista.some((b) => b.tipo === 'qr')).toBe(true);

    const fichaRes = await CONSTRUCTORAS_GOOGLE.ficha_google!(ctxDe(arnes, 'ficha_google', ficha));
    expect((fichaRes.contenido as { tieneFicha: boolean }).tieneFicha).toBe(true);
    expect(JSON.stringify(fichaRes.vista)).toContain('Av. Juárez 123');

    const resenas = await CONSTRUCTORAS_GOOGLE.respuestas_resenas!(ctxDe(arnes, 'respuestas_resenas', ficha));
    const bloque = resenas.vista.find((b) => b.tipo === 'resenas');
    expect(bloque && bloque.tipo === 'resenas' ? bloque.resenas.length : 0).toBe(2);
  }, 60_000);
});
