import { describe, expect, it } from 'vitest';
import { crearArnes, LECTURAS_DEMO } from '../../arnes';
import { citaPruebaAsistente, FUENTE_PRUEBA_ASISTENTE } from '../../hormigas/respuestas';
import { textoParaFicha } from './asistentes';
import { CONSTRUCTORAS_GOOGLE } from './index';

const JERGAS_PROHIBIDAS = /\b(scraping|prompt|pipeline|api|deploy|token|backend|render|bug|error 500|seo|kpi|cta|engagement|serp|json-ld)\b/i;

function textoDeVista(vista: unknown): string {
  return JSON.stringify(vista);
}

describe('Carril F · Visibilidad / Google (P0 y P1)', () => {
  it('exporta las constructoras de Google esperadas', () => {
    expect(Object.keys(CONSTRUCTORAS_GOOGLE).sort()).toEqual([
      'busquedas_objetivo',
      'comparativa_competencia',
      'ficha_google',
      'qr_resenas',
      'respuestas_resenas',
      'seo_pagina',
      'tabla_correcciones',
      'texto_asistentes',
    ]);
  });

  it('ficha_google limita la descripción a <= 750 caracteres y NO inventa horarios faltantes', async () => {
    const arnes = crearArnes({ carpeta: 'F-test-google' });
    const res = await CONSTRUCTORAS_GOOGLE.ficha_google!(arnes.contextoConstruccion('ficha_google'));

    expect(res.salidas?.conectar).toBe('pronto');
    const campos = res.vista.find((b) => b.tipo === 'campos' && /Tu ficha lista/.test(b.titulo ?? ''));
    expect(campos && campos.tipo === 'campos').toBe(true);
    if (campos && campos.tipo === 'campos') {
      const desc = campos.campos.find((c) => c.etiqueta.startsWith('Descripción'));
      expect(desc).toBeTruthy();
      expect(desc!.valor.length).toBeLessThanOrEqual(750);

      const horario = campos.campos.find((c) => c.etiqueta === 'Horario');
      expect(horario).toBeTruthy();
      expect(horario!.copiable).toBe(false);
      expect(horario!.valor).toMatch(/Pendiente/i);
    }
    expect(res.preguntas && res.preguntas.length).toBeGreaterThanOrEqual(1);
    expect(res.vista.some((b) => b.tipo === 'pasos')).toBe(true);
    expect(JERGAS_PROHIBIDAS.test(textoDeVista(res.vista))).toBe(false);
  });

  it('respuestas_resenas responde cada reseña real (primero sin respuesta) y jamás inventa reseñas cuando no hay', async () => {
    const arnes = crearArnes({ carpeta: 'F-test-google' });
    const res = await CONSTRUCTORAS_GOOGLE.respuestas_resenas!(arnes.contextoConstruccion('respuestas_resenas'));

    const bloque = res.vista.find((b) => b.tipo === 'resenas');
    expect(bloque && bloque.tipo === 'resenas').toBe(true);
    if (bloque && bloque.tipo === 'resenas') {
      // Dulce Lupita tiene 3 reseñas reales (2 sin respuesta: Jorge 3★ y Mariana 5★; 1 ya respondida: Paty 5★)
      expect(bloque.resenas).toHaveLength(3);
      expect(bloque.resenas[0].autor).toBe('Jorge R.');
      expect(bloque.resenas[1].autor).toBe('Mariana G.');
      expect(bloque.resenas[2].autor).toBe('Paty L.');
      for (const item of bloque.resenas) {
        expect(item.respuesta.length).toBeGreaterThan(25);
        expect(item.respuesta).not.toMatch(/Estimado cliente/i);
      }
    }

    // Sin reseñas leídas -> CERO reseñas fabricadas, remite al QR
    const arnesVacio = crearArnes({ carpeta: 'F-test-google', lecturas: {} });
    const resVacio = await CONSTRUCTORAS_GOOGLE.respuestas_resenas!(
      arnesVacio.contextoConstruccion('respuestas_resenas', { activos: [], hallazgos: [] }),
    );
    expect(resVacio.vista.some((b) => b.tipo === 'resenas')).toBe(false);
    expect(textoDeVista(resVacio.vista)).toMatch(/QR/i);

    // Reseña real de solo estrellas (texto: '', formato de Apify del carril C)
    const arnesSoloEstrellas = crearArnes({
      carpeta: 'F-test-google',
      lecturas: {
        google: {
          ...arnes.lecturas.google!,
          resenas: [{ autor: 'Luis P.', estrellas: 5, texto: '', fecha: '2026-12-01', respondida: false, respuesta: null }],
        },
      },
    });
    const resEstrellas = await CONSTRUCTORAS_GOOGLE.respuestas_resenas!(
      arnesSoloEstrellas.contextoConstruccion('respuestas_resenas'),
    );
    const bloqueEst = resEstrellas.vista.find((b) => b.tipo === 'resenas');
    expect(bloqueEst && bloqueEst.tipo === 'resenas' && bloqueEst.resenas[0].respuesta.length).toBeGreaterThan(20);
    expect(JERGAS_PROHIBIDAS.test(textoDeVista(res.vista))).toBe(false);
  });

  it('qr_resenas genera QR PNG real, tarjeta PNG, tarjeta PDF válida y usa placeId cuando existe', async () => {
    const arnesConPlace = crearArnes({
      carpeta: 'F-test-google',
      lecturas: {
        google: {
          url: 'https://maps.google.com/?cid=12345',
          placeId: 'ChIJ_demo_12345',
          nombre: 'Dulce Lupita',
          categoria: 'Pastelería',
          direccion: 'Av. Juárez 123, Puebla',
          telefono: '222 123 4567',
          horario: null,
          descripcion: null,
          sitioWeb: null,
          calificacion: 4.8,
          totalResenas: 10,
          fotos: 5,
          resenas: [],
          comoSeLeyo: 'lector',
          leidoEn: '2026-12-11T15:00:00.000Z',
        },
      },
    });
    const res = await CONSTRUCTORAS_GOOGLE.qr_resenas!(arnesConPlace.contextoConstruccion('qr_resenas'));

    const bloqueQr = res.vista.find((b) => b.tipo === 'qr');
    expect(bloqueQr && bloqueQr.tipo === 'qr').toBe(true);
    if (bloqueQr && bloqueQr.tipo === 'qr') {
      expect(bloqueQr.destino).toBe('https://search.google.com/local/writereview?placeid=ChIJ_demo_12345');
    }

    const qrArch = res.archivos.find((a) => a.nombre === 'qr-resenas.png');
    const cardPng = res.archivos.find((a) => a.nombre === 'tarjeta-resenas.png');
    const cardPdf = res.archivos.find((a) => a.nombre === 'tarjeta-resenas.pdf');
    expect(qrArch).toBeTruthy();
    expect(cardPng).toBeTruthy();
    expect(cardPdf).toBeTruthy();

    // Verificar firmas binarias reales de PNG y PDF
    const qrBin = await arnesConPlace.archivos.leer(qrArch!.id);
    expect(qrBin!.bytes[0]).toBe(0x89);
    expect(qrBin!.bytes[1]).toBe(0x50);

    const pdfBin = await arnesConPlace.archivos.leer(cardPdf!.id);
    const cabeceraPdf = new TextDecoder().decode(pdfBin!.bytes.slice(0, 5));
    expect(cabeceraPdf).toBe('%PDF-');

    // Sin ficha de Google: no inventa placeId y avisa honestamente
    const arnesSinGoogle = crearArnes({ carpeta: 'F-test-google', lecturas: {} });
    const resSin = await CONSTRUCTORAS_GOOGLE.qr_resenas!(
      arnesSinGoogle.contextoConstruccion('qr_resenas', { activos: [], hallazgos: [] }),
    );
    const qrSin = resSin.vista.find((b) => b.tipo === 'qr');
    expect(qrSin && qrSin.tipo === 'qr' ? qrSin.destino : '').not.toContain('placeid=');
    expect(resSin.vista.some((b) => b.tipo === 'aviso')).toBe(true);
  });

  it('tabla_correcciones detecta teléfonos distintos entre Google y WhatsApp/Instagram sin inventar', async () => {
    const arnes = crearArnes({ carpeta: 'F-test-google' });
    const res = await CONSTRUCTORAS_GOOGLE.tabla_correcciones!(arnes.contextoConstruccion('tabla_correcciones'));

    // Lo visual primero: cada lugar y cada dato ("Bien", "Falta", "Distinto"), solo con lo leído.
    expect(res.vista[0]).toMatchObject({ tipo: 'imagen', titulo: 'Tus datos en cada lugar' });
    expect(res.vista[0].tipo === 'imagen' ? res.vista[0].alt : '').toMatch(/Google Maps: Nombre bien, Teléfono bien, Dirección bien, Horario falta/);
    const tabla = res.vista.find((b) => b.tipo === 'tabla');
    expect(tabla && tabla.tipo === 'tabla').toBe(true);
    if (tabla && tabla.tipo === 'tabla') {
      const filaTel = tabla.filas.find((f) => /teléfono|whatsapp/i.test(f[0]));
      expect(filaTel).toBeTruthy();
      expect(filaTel![1]).toContain('222 765 4321');
      expect(filaTel![1]).toContain('222 123 4567');
    }
    expect(JERGAS_PROHIBIDAS.test(textoDeVista(res.vista))).toBe(false);
  });

  it('busquedas_objetivo entrega entre 5 y 8 búsquedas concretas sin tecnicismos', async () => {
    const arnes = crearArnes({ carpeta: 'F-test-google' });
    const res = await CONSTRUCTORAS_GOOGLE.busquedas_objetivo!(arnes.contextoConstruccion('busquedas_objetivo'));

    const tabla = res.vista.find((b) => b.tipo === 'tabla');
    expect(tabla && tabla.tipo === 'tabla' ? tabla.filas.length : 0).toBeGreaterThanOrEqual(5);
    expect(tabla && tabla.tipo === 'tabla' ? tabla.filas.length : 0).toBeLessThanOrEqual(8);
    expect(JERGAS_PROHIBIDAS.test(textoDeVista(res.vista))).toBe(false);
  });

  it('texto_asistentes entrega resumen copiable y 5–6 preguntas frecuentes sin inventar precios', async () => {
    const arnes = crearArnes({ carpeta: 'F-test-google' });
    const res = await CONSTRUCTORAS_GOOGLE.texto_asistentes!(arnes.contextoConstruccion('texto_asistentes'));

    const textoBloque = res.vista.find((b) => b.tipo === 'texto');
    expect(textoBloque && textoBloque.tipo === 'texto' && textoBloque.copiable).toBe(true);
    const campos = res.vista.find((b) => b.tipo === 'campos');
    expect(campos && campos.tipo === 'campos' ? campos.campos.length : 0).toBeGreaterThanOrEqual(5);
    // Dulce Lupita no tiene precios confirmados -> no debe inventar cifras en pesos
    expect(textoDeVista(res.vista)).not.toMatch(/\$\d/);
    expect(JERGAS_PROHIBIDAS.test(textoDeVista(res.vista))).toBe(false);
    expect(res.archivos).toHaveLength(0);
    expect(res.salidas?.descargar).toBe(false);
  });

  it('texto_asistentes (punto 21): por qué importa, la prueba real del día y 3 acciones listas para pegar', async () => {
    const arnes = crearArnes({ carpeta: 'F-test-google' });
    const cita = citaPruebaAsistente({
      fecha: '11 de diciembre',
      pregunta: '¿Qué pastelería me recomiendas en Puebla? Dame 3 a 5 opciones con su nombre.',
      menciona: false,
      respuesta: 'Te recomiendo Pastelería La Central y Dulces de la Abuela…',
    });
    const hallazgo = {
      id: 'hal-asis',
      camaraId: 'cam-visibilidad.asistentes',
      resumen: 'Todavía no te menciona.',
      detalle: null,
      semaforo: 'amarillo' as const,
      evidencias: [{ id: 'evi-1', tipo: 'medicion' as const, fuente: FUENTE_PRUEBA_ASISTENTE, url: null, cita, archivoUrl: null, tomadoEn: new Date().toISOString() }],
      creadoEn: new Date().toISOString(),
    };
    const res = await CONSTRUCTORAS_GOOGLE.texto_asistentes!(arnes.contextoConstruccion('texto_asistentes', { hallazgos: [hallazgo] }));
    // Lo visual primero: la conversación de la prueba como imagen; luego por qué importa.
    expect(res.vista[0]).toMatchObject({ tipo: 'imagen', titulo: 'La prueba de hoy (11 de diciembre)' });
    const primero = res.vista[1];
    expect(primero.tipo === 'aviso' ? primero.texto : '').toMatch(/si no te entiende, no te menciona/);
    const prueba = res.vista.find((b) => b.tipo === 'campos' && /La prueba de hoy \(11 de diciembre\)/.test(b.titulo ?? ''));
    const valores = prueba && prueba.tipo === 'campos' ? Object.fromEntries(prueba.campos.map((c) => [c.etiqueta, c.valor])) : {};
    expect(valores['Le preguntamos']).toBe('¿Qué pastelería me recomiendas en Puebla?');
    expect(valores['Contestó']).toMatch(/Pastelería La Central/);
    expect(valores['¿Te mencionó?']).toBe('Todavía no');
    const titulos = res.vista.map((b) => ('titulo' in b ? b.titulo : '') ?? '');
    expect(titulos.filter((t) => /^[123] · /.test(t))).toHaveLength(3);
    expect((res.tareas ?? []).map((t) => t.clave)).toEqual(expect.arrayContaining(['asistentes_descripcion', 'asistentes_ficha']));
    // El texto de la ficha va sin teléfonos ni enlaces.
    expect(textoParaFicha('Pastelería en Puebla. Se le puede escribir por WhatsApp al 222 123 4567. Hace pasteles de boda.')).toBe('Pastelería en Puebla. Hace pasteles de boda.');
  });

  it('punto 22: la ficha abre con "Cómo te ve Google hoy" en bloques (estrellas, reseñas y lugar en cada búsqueda, con fuente)', async () => {
    const lecturas = structuredClone(LECTURAS_DEMO) as Record<string, unknown>;
    const hoy = new Date().toISOString();
    lecturas.busquedas = [
      { consulta: 'Dulce Lupita Puebla', porNombre: true, lugar: 2, vistos: 10, url: 'https://www.google.com/search?q=Dulce+Lupita+Puebla', buscadoEn: hoy },
      { consulta: 'pastelería en Puebla', porNombre: false, lugar: null, vistos: 10, url: 'https://www.google.com/search?q=pasteleria+en+Puebla', buscadoEn: hoy },
    ];
    const arnes = crearArnes({ carpeta: 'F-test-google', lecturas: lecturas as never });
    const res = await CONSTRUCTORAS_GOOGLE.ficha_google!(arnes.contextoConstruccion('ficha_google'));
    // Lo visual primero: así se verá su ficha (con sus estrellas reales); luego "Cómo te ve Google hoy".
    expect(res.vista[0]).toMatchObject({ tipo: 'imagen', titulo: 'Así se verá tu ficha completa' });
    const primero = res.vista[1];
    expect(primero.tipo === 'campos' ? primero.titulo : '').toBe('Cómo te ve Google hoy');
    const valores = primero.tipo === 'campos' ? Object.fromEntries(primero.campos.map((c) => [c.etiqueta, c.valor])) : {};
    expect(valores['Estrellas']).toBe('4.6 de 5');
    expect(valores['Reseñas']).toBe('23 reseñas');
    expect(valores['Al buscar "Dulce Lupita Puebla"']).toBe('Sales en el lugar 2');
    expect(valores['Al buscar "pastelería en Puebla"']).toBe('No sales en los primeros 10');
    expect(valores['Fuente']).toMatch(/Google Maps \(\d+ \w+\) y búsquedas en Google/);
    // La recomendación usa esos mismos números.
    expect(res.vista[2].tipo === 'aviso' ? res.vista[2].texto : '').toMatch(/pastelería en Puebla/);
    // Sin nada leído no se dibuja (nunca se inventa).
    const sinNada = crearArnes({ carpeta: 'F-test-google', lecturas: {} });
    const vacio = await CONSTRUCTORAS_GOOGLE.ficha_google!(sinNada.contextoConstruccion('ficha_google'));
    expect(vacio.vista.some((b) => b.tipo === 'campos' && b.titulo === 'Cómo te ve Google hoy')).toBe(false);
  });

  it('búsquedas: primero "Así te encuentran hoy en Google" (solo si hoy se buscó de verdad)', async () => {
    const lecturas = structuredClone(LECTURAS_DEMO) as Record<string, unknown>;
    lecturas.busquedas = [{ consulta: 'pastelería en Puebla', porNombre: false, lugar: null, vistos: 10, url: null, buscadoEn: new Date().toISOString(), otros: [{ posicion: 1, titulo: 'Pastelería La Esperanza | Puebla', url: 'https://laesperanza.example.mx' }] }];
    const arnes = crearArnes({ carpeta: 'F-test-google', lecturas: lecturas as never });
    const res = await CONSTRUCTORAS_GOOGLE.busquedas_objetivo!(arnes.contextoConstruccion('busquedas_objetivo'));
    expect(res.vista[0]).toMatchObject({ tipo: 'imagen', titulo: 'Así te encuentran hoy en Google', alt: 'Al buscar "pastelería en Puebla": No sales en los primeros 10' });
    const sinBuscar = await CONSTRUCTORAS_GOOGLE.busquedas_objetivo!(crearArnes({ carpeta: 'F-test-google' }).contextoConstruccion('busquedas_objetivo'));
    expect(sinBuscar.vista.some((b) => b.tipo === 'imagen')).toBe(false);
  });
});
