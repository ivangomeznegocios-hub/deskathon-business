/**
 * Caso GRAVE visto en producción (11 dic, 20:31): la página de un negocio de Puebla, cuyo dueño nunca dio
 * dirección, dijo "Visítanos en CDMX · Estamos en C. 77 #34, Col. Puebla, Venustiano Carranza, 15020, CDMX".
 * La dirección venía de una ficha de Google de OTRO negocio con nombre parecido, copiada al perfil.
 */
import { describe, expect, it } from 'vitest';
import { crearArnes } from '../../arnes';
import { kitNeutro } from '../../nucleo/kit';
import type { FilaNegocio, LecturaFichaGoogle } from '../../tipos';
import { CONSTRUCTORAS_LANDING, dibujarLanding, dibujarLigaUnica, type ContenidoLanding, type ContenidoLigaUnica } from '.';
import { datoDelPerfil, estadoDeCiudad, problemaDeUbicacion, revisarDireccion, revisarFichaGoogle, sanearUbicacionLanding } from './ubicacion';

const DIRECCION_AJENA = 'C. 77 #34, Col. Puebla, Venustiano Carranza, 15020, CDMX';

/** La ficha de otro negocio ("dulce lupita", tienda en la CDMX) que la búsqueda dio por suya. */
const FICHA_AJENA: LecturaFichaGoogle & { busqueda: string } = {
  url: 'https://www.google.com/maps/search/?api=1&query=dulce%20lupita&query_place_id=ChIJajena',
  placeId: 'ChIJajena',
  nombre: 'dulce lupita',
  categoria: 'Tienda de alimentación',
  direccion: DIRECCION_AJENA,
  telefono: '55 1234 5678',
  horario: ['lunes a sábado: 9:00–20:00'],
  descripcion: null,
  sitioWeb: null,
  calificacion: 4.1,
  totalResenas: 7,
  fotos: 2,
  resenas: [{ autor: 'Cliente de otro lado', estrellas: 5, texto: 'Muy buena tienda de la colonia.', fecha: '2026-10-01', respondida: false, respuesta: null }],
  comoSeLeyo: 'lector',
  leidoEn: '2026-12-11T19:00:00.000Z',
  busqueda: 'Dulce Lupita Puebla',
};

/** Negocio de Puebla, sin nada en internet, con lo que la revisión copió de la ficha ajena al perfil. */
const NEGOCIO_PUEBLA: Partial<FilaNegocio> = {
  slug: 'dulce-lupita',
  nombre: 'Dulce Lupita',
  frase: 'Vendo pasteles para bodas en Puebla, se llama Dulce Lupita',
  giro: 'Pastelería',
  tipo: 'fisico',
  cliente: 'personas',
  ciudad: 'Puebla',
  whatsapp: '2221234567',
  perfil: {
    queVende: 'Pasteles para bodas',
    direccion: DIRECCION_AJENA,
    telefono: '+52 55 1234 5678',
    horario: 'lunes a sábado: 9:00–20:00',
  },
};

describe('Dirección contra la ciudad del dueño', () => {
  it('detecta que una dirección de la CDMX contradice "Puebla" aunque diga "Col. Puebla"', () => {
    expect(revisarDireccion(DIRECCION_AJENA, 'Puebla')).toEqual({ coincide: 'no', estadoDireccion: 'cdmx' });
    expect(revisarDireccion('Puebla 77, Roma Nte., Cuauhtémoc, 06700 Ciudad de México, CDMX', 'Puebla').coincide).toBe('no');
    expect(revisarDireccion('Av. López Mateos 2375, 45050 Zapopan, Jal., México', 'Puebla').coincide).toBe('no');
  });

  it('acepta direcciones que sí son de su ciudad o de su estado', () => {
    expect(revisarDireccion('Av. Juárez 123, Centro, Puebla, Pue.', 'Puebla').coincide).toBe('si');
    expect(revisarDireccion('Colonia La Paz, Puebla', 'Puebla').coincide).toBe('si');
    expect(revisarDireccion('Blvd. Atlixcáyotl 5320, 72810 San Andrés Cholula, Pue.', 'Puebla').coincide).toBe('si');
    expect(revisarDireccion('C. 77 #34, Col. Puebla, Venustiano Carranza, 15020, CDMX', 'Ciudad de México').coincide).toBe('si');
    expect(revisarDireccion('Av. Constitución 300, Centro, 64000 Monterrey, N.L.', 'Monterrey N.L.').coincide).toBe('si');
    // Sin ciudad del dueño o sin estado claro no se puede decir que contradice.
    expect(revisarDireccion('Calle Hidalgo 12', null).coincide).toBe('no_se');
  });

  it('entiende la ciudad que da el dueño', () => {
    expect(estadoDeCiudad('Puebla')).toBe('pue');
    expect(estadoDeCiudad('CDMX')).toBe('cdmx');
    expect(estadoDeCiudad('Coyoacán')).toBe('cdmx');
    expect(estadoDeCiudad('Zapopan, Jalisco')).toBe('jal');
    expect(estadoDeCiudad('Monterrey N.L.')).toBe('nl');
    expect(estadoDeCiudad('León')).toBe('gto');
    expect(estadoDeCiudad('Nuevo León')).toBe('nl');
    expect(estadoDeCiudad('Izúcar de Matamoros')).toBe('pue');
    expect(estadoDeCiudad('México')).toBeNull();
  });
});

describe('Candado de ubicación para los textos de la IA', () => {
  const d = { ciudad: 'Puebla', direccion: null, telefonos: ['522221234567'], horario: [], textoConfirmado: 'Vendo pasteles para bodas en Puebla' };

  it('no deja pasar otra ciudad, una calle, "Visítanos" sin dirección, teléfonos ni horarios sin confirmar', () => {
    expect(problemaDeUbicacion('Visítanos en CDMX', d)).toBe('lugar');
    expect(problemaDeUbicacion(`Estamos en ${DIRECCION_AJENA}.`, d)).not.toBeNull();
    expect(problemaDeUbicacion('Estamos en la Col. Centro, a media cuadra del zócalo.', d)).toBe('direccion');
    expect(problemaDeUbicacion('Visítanos y prueba nuestros pasteles.', d)).toBe('visita');
    expect(problemaDeUbicacion('Llámanos al 55 1234 5678.', d)).toBe('telefono');
    expect(problemaDeUbicacion('Abrimos de lunes a viernes de 9:00 a 18:00.', d)).toBe('horario');
    expect(problemaDeUbicacion('Hacemos envíos a Cholula y Atlixco.', d)).toBe('lugar');
  });

  it('deja pasar lo que sí es del dueño', () => {
    expect(problemaDeUbicacion('Pasteles para bodas en Puebla', d)).toBeNull();
    expect(problemaDeUbicacion('Escríbenos al 222 123 4567 y te cotizamos.', d)).toBeNull();
    expect(problemaDeUbicacion('De 1 a 4 pisos, decorado a mano.', d)).toBeNull();
    const conDireccion = { ...d, direccion: 'Av. Juárez 123, Centro, Puebla, Pue.', horario: ['Lunes a sábado 10:00–19:00'] };
    expect(problemaDeUbicacion('Visítanos en Av. Juárez 123, Centro.', conDireccion)).toBeNull();
    expect(problemaDeUbicacion('Abrimos de lunes a sábado de 10:00 a 19:00.', conDireccion)).toBeNull();
  });
});

describe('Ficha de Google: un nombre parecido no basta', () => {
  it('solo cuenta como suya con activo confirmado, captura, teléfono o página del dueño', () => {
    const arnes = crearArnes({ carpeta: 'D-test', negocio: NEGOCIO_PUEBLA, lecturas: { google: FICHA_AJENA } });
    const base = { negocio: arnes.negocio, lecturas: arnes.lecturas, hilo: [] };
    expect(revisarFichaGoogle({ ...base, activos: [] }).ficha).toBeNull();
    expect(revisarFichaGoogle({ ...base, activos: [] }).ajena).not.toBeNull();
    const activoMaps = { id: 'm', tipo: 'google_maps' as const, url: FICHA_AJENA.url, origen: 'dueno' as const, confirmado: 'si' as const, titulo: null, descripcion: null, imagenUrl: null };
    expect(revisarFichaGoogle({ ...base, activos: [activoMaps] }).por).toBe('activo');
    const conSuTelefono = { ...base, negocio: { ...arnes.negocio, whatsapp: '5215512345678' } };
    expect(revisarFichaGoogle({ ...conSuTelefono, activos: [] }).por).toBe('telefono');
    expect(revisarFichaGoogle({ ...base, lecturas: { google: { ...FICHA_AJENA, comoSeLeyo: 'captura' } }, activos: [] }).por).toBe('captura');
  });

  it('respeta lo que la revisión ya confirmó (confirmadaPor), pero no un parecido de nombre', () => {
    const arnes = crearArnes({ carpeta: 'D-test', negocio: NEGOCIO_PUEBLA });
    const base = { negocio: arnes.negocio, activos: [], hilo: [] };
    const conTelefono = { google: { ...FICHA_AJENA, direccion: 'Av. Juárez 123, Centro, Puebla, Pue.', confirmadaPor: ['teléfono'] } };
    expect(revisarFichaGoogle({ ...base, lecturas: conTelefono }).por).toBe('revision');
    const soloNombre = { google: { ...FICHA_AJENA, confirmadaPor: ['nombre'] } };
    expect(revisarFichaGoogle({ ...base, lecturas: soloNombre }).ficha).toBeNull();
    // Valor nuevo de C2 (21:24): el dueño contestó que sí es suya.
    const dijoQueSi = { google: { ...FICHA_AJENA, direccion: 'Av. Juárez 123, Centro, Puebla, Pue.', confirmadaPor: ['el dueño dijo que es suya'] } };
    expect(revisarFichaGoogle({ ...base, lecturas: dijoQueSi }).por).toBe('revision');
    const vacia = { google: { ...FICHA_AJENA, confirmadaPor: [] } };
    expect(revisarFichaGoogle({ ...base, lecturas: vacia }).ficha).toBeNull();
  });

  it('no usa un dato del perfil que la revisión anotó como copiado de una ficha que ya no es suya', () => {
    const arnes = crearArnes({ carpeta: 'D-test', negocio: NEGOCIO_PUEBLA });
    const sinFicha = revisarFichaGoogle({ negocio: arnes.negocio, activos: [], lecturas: {}, hilo: [] });
    // La ficha ya se descartó (no está en lecturas) pero el perfil aún trae lo que se copió de ella.
    expect(datoDelPerfil('direccion', 'Av. Reforma 10, Centro, Puebla, Pue.', sinFicha, { origenPerfil: { direccion: 'ficha' } })).toBeNull();
    expect(datoDelPerfil('telefono', '222 999 8877', sinFicha, { origenPerfil: { telefono: 'ficha' } })).toBeNull();
    // Lo que salió de su propia página o lo que dio el dueño sí se usa.
    expect(datoDelPerfil('direccion', 'Av. Reforma 10, Centro, Puebla, Pue.', sinFicha, { origenPerfil: { direccion: 'sitio' } })).toBe('Av. Reforma 10, Centro, Puebla, Pue.');
    expect(datoDelPerfil('direccion', 'Av. Reforma 10, Centro, Puebla, Pue.', sinFicha, {})).toBe('Av. Reforma 10, Centro, Puebla, Pue.');
    // Y lo copiado de su ficha confirmada, también.
    const confirmada = { ...FICHA_AJENA, confirmadaPor: ['su página la enlaza'] };
    const suya = revisarFichaGoogle({ negocio: arnes.negocio, activos: [], lecturas: { google: confirmada }, hilo: [] });
    expect(datoDelPerfil('horario', 'lunes a sábado: 9:00–20:00', suya, { origenPerfil: { horario: 'ficha' } })).toBe('lunes a sábado: 9:00–20:00');
  });
});

describe('La página no repite lo de una ficha ajena (caso de producción)', () => {
  function contextoPuebla(conIATramposa: boolean) {
    const arnes = crearArnes({ carpeta: 'D-test', negocio: structuredClone(NEGOCIO_PUEBLA), kit: kitNeutro('Dulce Lupita'), lecturas: { google: structuredClone(FICHA_AJENA) } });
    const ctx = arnes.contextoConstruccion('landing', { activos: [] });
    if (!conIATramposa) return ctx;
    // IA que repite lo de la ficha ajena, como pasó en producción.
    return {
      ...ctx,
      ia: {
        ...ctx.ia,
        async generarEstructurado<T>(o: Parameters<typeof ctx.ia.generarEstructurado<T>>[0]) {
          const original = await ctx.ia.generarEstructurado(o);
          const dato = original.dato as Record<string, any>;
          dato.heroe.etiqueta = 'Pastelería en CDMX';
          dato.contacto.titulo = 'Visítanos en CDMX';
          dato.contacto.textoInvitacion = `Estamos en ${DIRECCION_AJENA}.`;
          dato.queHacemos.introduccion = 'En Dulce Lupita hacemos pasteles para bodas. Abrimos de lunes a sábado de 9:00 a 20:00.';
          dato.preguntasFrecuentes.items = [
            { pregunta: '¿Dónde están?', respuesta: `En ${DIRECCION_AJENA}.` },
            { pregunta: '¿Cómo los contacto?', respuesta: 'Llámanos al 55 1234 5678.' },
            { pregunta: '¿Hacen pasteles de boda?', respuesta: 'Sí, cuéntanos tu idea por mensaje.' },
            { pregunta: '¿Con cuánta anticipación pido?', respuesta: 'Depende de la fecha; escríbenos y te confirmamos.' },
          ];
          return { dato: dato as T, uso: { ...original.uso, modelo: 'prueba' } };
        },
      },
    };
  }

  it('sin dirección ni mapa, con la ciudad del dueño, sin datos ajenos, y le pide su dirección', async () => {
    const ctx = contextoPuebla(true);
    const res = await CONSTRUCTORAS_LANDING.landing!(ctx);
    const contenido = res.contenido as ContenidoLanding;

    expect(contenido.contacto.direccion).toBeNull();
    expect(contenido.contacto.mostrarMapa).toBe(false);
    expect(contenido.contacto.urlMapa).toBeNull();
    expect(contenido.contacto.telefono).toBeNull();
    expect(contenido.contacto.horario).toEqual([]);
    expect(contenido.resenas.items).toEqual([]);
    expect(contenido.resenas.calificacion).toBeNull();
    expect(contenido.contacto.titulo).not.toMatch(/CDMX|Visítanos/);
    expect(contenido.heroe.etiqueta ?? '').not.toMatch(/CDMX/);

    const html = dibujarLanding(contenido, ctx.kit, ctx.negocio, { borrador: false });
    for (const ajeno of ['CDMX', 'Ciudad de México', '15020', 'C. 77', 'Venustiano', 'Visítanos', '5512345678', '55 1234 5678', '9:00', 'Cliente de otro lado', 'maps/search/?api=1&amp;query=dulce']) {
      expect(html, `la página no debe decir «${ajeno}»`).not.toContain(ajeno);
    }
    expect(html).toContain('Puebla');
    expect(html).not.toContain('class="tarjeta-mapa"');

    const pregunta = res.preguntas?.find((p) => p.pide?.texto === 'La dirección de tu negocio');
    expect(pregunta?.texto).toMatch(/Ciudad de México/);
    expect(pregunta?.texto).toMatch(/Puebla/);
    expect(res.vista.some((b) => b.tipo === 'aviso' && /No puse dirección ni mapa/.test(b.texto))).toBe(true);
  });

  it('también sin IA (versión armada con código)', async () => {
    const ctx = contextoPuebla(false);
    const contenido = (await CONSTRUCTORAS_LANDING.landing!(ctx)).contenido as ContenidoLanding;
    const html = dibujarLanding(contenido, ctx.kit, ctx.negocio, { borrador: true });
    expect(html).not.toContain('CDMX');
    expect(html).not.toContain('15020');
    expect(contenido.contacto.direccion).toBeNull();
  });

  it('una página guardada antes del arreglo se corrige sola al volver a dibujarse', async () => {
    const ctx = contextoPuebla(false);
    const limpio = (await CONSTRUCTORAS_LANDING.landing!(ctx)).contenido as ContenidoLanding;
    const vieja: ContenidoLanding = {
      ...limpio,
      heroe: { ...limpio.heroe, etiqueta: 'Pastelería en CDMX' },
      queHacemos: {
        ...limpio.queHacemos,
        introduccion: 'Hacemos pasteles para bodas. Estamos en C. 77 #34, Col. Puebla.',
        puntos: [...limpio.queHacemos.puntos, { titulo: 'Visítanos', descripcion: `Estamos en ${DIRECCION_AJENA}.`, icono: 'ubicacion' }],
      },
      contacto: { ...limpio.contacto, titulo: 'Visítanos en CDMX', textoInvitacion: `Estamos en ${DIRECCION_AJENA}.`, direccion: DIRECCION_AJENA, mostrarMapa: true, urlMapa: FICHA_AJENA.url },
    };
    const saneada = sanearUbicacionLanding(vieja, ctx.negocio);
    expect(saneada.contacto.direccion).toBeNull();
    expect(saneada.contacto.titulo).toBe('¿Hablamos?');
    expect(saneada.queHacemos.introduccion).toBe('Hacemos pasteles para bodas.');
    const html = dibujarLanding(vieja, ctx.kit, ctx.negocio, { borrador: false });
    for (const ajeno of ['CDMX', '15020', 'C. 77', 'Visítanos', 'class="tarjeta-mapa"', 'query_place_id=ChIJajena']) {
      expect(html, `la página vieja no debe decir «${ajeno}»`).not.toContain(ajeno);
    }
    // Sin nada que corregir, el contenido queda igual.
    expect(sanearUbicacionLanding(limpio, ctx.negocio)).toBe(limpio);
  });

  it('la liga única tampoco lleva a la ficha ajena ni a su teléfono', async () => {
    const arnes = crearArnes({ carpeta: 'D-test', negocio: structuredClone(NEGOCIO_PUEBLA), kit: kitNeutro('Dulce Lupita'), lecturas: { google: structuredClone(FICHA_AJENA) } });
    const ctx = arnes.contextoConstruccion('liga_unica', { activos: [] });
    const contenido = (await CONSTRUCTORAS_LANDING.liga_unica!(ctx)).contenido as ContenidoLigaUnica;
    expect(contenido.enlaces.some((e) => e.tipo === 'google_maps')).toBe(false);
    expect(contenido.enlaces.some((e) => e.tipo === 'telefono')).toBe(false);
    const html = dibujarLigaUnica(contenido, ctx.kit, ctx.negocio, { borrador: true });
    expect(html).not.toContain('CDMX');
    expect(html).not.toContain('ChIJajena');
  });

  it('con su ficha confirmada (el ejemplo de Dulce Lupita) sí muestra dirección, mapa y reseñas', async () => {
    const arnes = crearArnes({ carpeta: 'D-test' });
    const ctx = arnes.contextoConstruccion('landing');
    const contenido = (await CONSTRUCTORAS_LANDING.landing!(ctx)).contenido as ContenidoLanding;
    expect(contenido.contacto.direccion).toBe('Av. Juárez 123, Centro, Puebla, Pue.');
    expect(contenido.contacto.mostrarMapa).toBe(true);
    expect(contenido.resenas.items.length).toBeGreaterThan(0);
    const html = dibujarLanding(contenido, ctx.kit, ctx.negocio, { borrador: false });
    expect(html).toContain('Av. Juárez 123');
    expect(html).toContain('class="tarjeta-mapa"');
  });
});
