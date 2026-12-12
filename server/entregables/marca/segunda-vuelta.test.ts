/** Segunda vuelta de Marca (carril E2): tres negocios distintos, sin datos inventados y con logos de verdad distintos. */
import { describe, expect, it } from 'vitest';
import { crearArnes } from '../../arnes';
import { kitNeutro, mezclarKit } from '../../nucleo/kit';
import { contraste } from '../../render';
import type { ContextoConstruccion, KitMarca, ResultadoConstruccion } from '../../tipos';
import { giroDe } from '../../render/giros';
import { CONSTRUCTORAS_MARCA } from '.';
import { partesInstruccion, resumenNegocioConfirmado } from './apoyo';
import type { ConceptoLogo } from './logo';

function arnesBici() {
  const arnes = crearArnes({
    carpeta: 'E2/test-bici',
    lecturas: {},
    kit: kitNeutro('Bici Clínica'),
    negocio: {
      id: 'test-bici',
      slug: 'bici-clinica',
      nombre: 'Bici Clínica',
      frase: 'Arreglo bicicletas en Puebla, se llama Bici Clínica',
      giro: 'Taller de bicicletas',
      tipo: 'fisico',
      cliente: 'personas',
      ciudad: 'Puebla',
      whatsapp: null,
      perfil: { atiendeEnZona: true },
    },
  });
  const ctx = (tipo: Parameters<typeof arnes.contextoConstruccion>[0], extra: Partial<ContextoConstruccion> = {}) => ({ ...arnes.contextoConstruccion(tipo, extra), hallazgos: [] });
  return { arnes, ctx };
}

const textoDe = (r: ResultadoConstruccion) => JSON.stringify(r.vista) + JSON.stringify(r.contenido);

describe('Marca · segunda vuelta (E2)', () => {
  it('Bici Clínica: paleta con carácter de taller de bicis (no el azul con gris de siempre) y contraste real', async () => {
    const { ctx } = arnesBici();
    const r = await CONSTRUCTORAS_MARCA.paleta!(ctx('paleta', { kit: kitNeutro('Bici Clínica') }));
    const c = r.kit!.colores!;
    expect(c.primario).not.toBe('#1F3A5F');
    expect(contraste(c.texto, c.fondo)).toBeGreaterThanOrEqual(7);
    expect(r.kit!.tipografias!.titulos).not.toBe(r.kit!.tipografias!.cuerpo);
    // El estilo visual lleva el giro para que las plantillas sepan qué dibujar con solo el kit.
    expect(r.kit!.estiloVisual?.toLowerCase()).toMatch(/bici/);
  }, 60_000);

  it('Bici Clínica: los textos no mencionan WhatsApp (no tiene) ni usan la frase cruda del dueño', async () => {
    const { ctx } = arnesBici();
    const r = await CONSTRUCTORAS_MARCA.textos_marca!(ctx('textos_marca', { kit: kitNeutro('Bici Clínica') }));
    const t = textoDe(r);
    expect(t).not.toMatch(/whats/i);
    expect(t).not.toMatch(/se llama|Arreglo bicicletas en Puebla, se/);
    expect((r.contenido as { descripcionCorta: string }).descripcionCorta.length).toBeLessThanOrEqual(150);
  }, 60_000);

  it('Logo: tres formas, tres dibujos y tres letras distintas; sin nombre no dibuja "Tu negocio"', async () => {
    const { ctx } = arnesBici();
    let kit: KitMarca = kitNeutro('Bici Clínica');
    const pal = await CONSTRUCTORAS_MARCA.paleta!(ctx('paleta', { kit }));
    kit = mezclarKit(kit, pal.kit);
    const r = await CONSTRUCTORAS_MARCA.logo!(ctx('logo', { kit }));
    const conceptos = (r.contenido as { conceptos: ConceptoLogo[] }).conceptos;
    expect(conceptos.map((c) => c.disposicion)).toEqual(['emblema', 'horizontal', 'sello']);
    expect(new Set(conceptos.map((c) => c.simbolo)).size).toBe(3);
    expect(new Set(conceptos.map((c) => c.fuente)).size).toBe(3);
    expect(r.archivos.length).toBe(3);

    const sinNombre = crearArnes({ carpeta: 'E2/test-sin-nombre', lecturas: {}, kit: kitNeutro(null), negocio: { nombre: null, giro: 'Tamales', frase: 'Vendo tamales ricos', whatsapp: null } });
    const rs = await CONSTRUCTORAS_MARCA.logo!({ ...sinNombre.contextoConstruccion('logo', { kit: kitNeutro(null) }), hallazgos: [] });
    expect(rs.archivos.length).toBe(0);
    expect(rs.preguntas?.length).toBe(1);
    expect(textoDe(rs)).not.toContain('Tu negocio');
  }, 60_000);

  it('Plantillas: usan una reseña real cuando existe y nunca un canal que no existe', async () => {
    const dulce = crearArnes({ carpeta: 'E2/test-dulce' });
    const rd = await CONSTRUCTORAS_MARCA.plantillas!(dulce.contextoConstruccion('plantillas'));
    expect(rd.archivos.some((a) => a.nombre.includes('opinion'))).toBe(true);

    const { ctx } = arnesBici();
    const rb = await CONSTRUCTORAS_MARCA.plantillas!(ctx('plantillas', { kit: kitNeutro('Bici Clínica') }));
    expect(rb.archivos.length).toBe(5);
    expect(rb.archivos.some((a) => a.nombre.includes('opinion'))).toBe(false);
    expect(JSON.stringify(rb.inspeccion)).not.toMatch(/whatsapp/i);
  }, 90_000);

  it('Paleta: la vuelta de corrección no regresa a la marca neutra aunque la revisión lo pida; lo que pide el dueño sí manda', async () => {
    expect(partesInstruccion('Más alegre\n\nCorrecciones de la revisión de calidad (aplícalas todas):\n- Usa los colores de la marca')).toEqual({
      delDueno: 'Más alegre',
      deCalidad: '- Usa los colores de la marca',
    });
    expect(partesInstruccion('Quiero azul marino')).toEqual({ delDueno: 'Quiero azul marino', deCalidad: null });

    const { ctx } = arnesBici();
    const neutra = kitNeutro('Bici Clínica');
    const primera = await CONSTRUCTORAS_MARCA.paleta!(ctx('paleta', { kit: neutra }));
    // Una IA que obedece a la revisión y regresa a la marca neutra (lo que pasó en el recorrido real).
    const color = (hex: string) => ({ nombre: 'Color de la marca', hex, uso: 'Lo pidió la revisión' });
    const regresa = {
      primario: color(neutra.colores.primario),
      secundario: color(neutra.colores.secundario),
      acento: color(neutra.colores.acento),
      fondo: color(neutra.colores.fondo),
      texto: color(neutra.colores.texto),
      tipografias: { titulos: 'Plus Jakarta Sans', cuerpo: 'Plus Jakarta Sans', muestraTitulo: 'Tu bici, en buenas manos', muestraCuerpo: 'Así se ve tu marca en el celular.' },
      estiloVisual: 'confiable y cercano',
      porque: 'Son los colores que ya tiene la marca.',
    };
    const base = ctx('paleta', { kit: neutra });
    const iaQueRegresa = { ...base.ia, generarEstructurado: async () => ({ dato: regresa, uso: { modelo: 'prueba', entrada: 0, salida: 0, cacheLectura: 0, cacheEscritura: 0, busquedas: 0, dolares: 0, ms: 0 } }) } as unknown as ContextoConstruccion['ia'];
    const anterior = { numero: 1, contenido: primera.contenido, comentarioDueno: null };
    const correccion = 'Correcciones de la revisión de calidad (aplícalas todas):\n- Usa los colores confirmados de la marca: primario #1F3A5F y letra Plus Jakarta Sans.';
    const corregida = await CONSTRUCTORAS_MARCA.paleta!({ ...base, ia: iaQueRegresa, anterior, instruccion: correccion });
    expect(corregida.kit!.colores!.primario).toBe(primera.kit!.colores!.primario);
    expect(corregida.kit!.tipografias!.titulos).toBe(primera.kit!.tipografias!.titulos);
    expect(corregida.kit!.tipografias!.titulos).not.toBe(corregida.kit!.tipografias!.cuerpo);

    // Si es el dueño quien lo pide, se respeta (y aun así, dos letras distintas).
    const delDueno = await CONSTRUCTORAS_MARCA.paleta!({ ...base, ia: iaQueRegresa, anterior, instruccion: 'Quiero el azul marino de antes' });
    expect(delDueno.kit!.colores!.primario).toBe(neutra.colores.primario);
    expect(delDueno.kit!.tipografias!.titulos).not.toBe(delDueno.kit!.tipografias!.cuerpo);
  }, 60_000);

  it('Paleta: «Hazlo de nuevo» sin pedido no repite el color principal ni las dos letras; si pide conservar, se respeta', async () => {
    const { ctx } = arnesBici();
    const neutra = kitNeutro('Bici Clínica');
    const base = ctx('paleta', { kit: neutra });
    const primera = await CONSTRUCTORAS_MARCA.paleta!(base);
    const anterior = { numero: 1, contenido: primera.contenido, comentarioDueno: null };
    // Sin IA de verdad la propuesta sale de la tabla del giro: aun así, al rehacer no puede salir lo mismo.
    const segunda = await CONSTRUCTORAS_MARCA.paleta!({ ...base, version: 2, anterior, instruccion: 'Hazlo de nuevo con otra propuesta distinta.' });
    expect(segunda.kit!.colores!.primario).not.toBe(primera.kit!.colores!.primario);
    const mismasLetras =
      segunda.kit!.tipografias!.titulos === primera.kit!.tipografias!.titulos && segunda.kit!.tipografias!.cuerpo === primera.kit!.tipografias!.cuerpo;
    expect(mismasLetras).toBe(false);
    expect(segunda.kit!.tipografias!.titulos).not.toBe(segunda.kit!.tipografias!.cuerpo);
    // Y la tercera tampoco repite la segunda.
    const tercera = await CONSTRUCTORAS_MARCA.paleta!({ ...base, version: 3, anterior: { numero: 2, contenido: segunda.contenido, comentarioDueno: null }, instruccion: 'Hazlo de nuevo con otra propuesta distinta.' });
    expect(tercera.kit!.colores!.primario).not.toBe(segunda.kit!.colores!.primario);
    // Si pide un color, ese manda; si pide conservar, se queda.
    const cafes = await CONSTRUCTORAS_MARCA.paleta!({ ...base, version: 2, anterior, instruccion: 'en cafés, más medieval' });
    expect(cafes.kit!.colores!.primario.toUpperCase()).toBe('#7A4A2B');
    const conserva = await CONSTRUCTORAS_MARCA.paleta!({ ...base, version: 2, anterior, instruccion: 'Conserva los colores, solo cambia la letra' });
    expect(conserva.kit!.colores!.primario).toBe(primera.kit!.colores!.primario);
  }, 60_000);

  it('H-37 y H-26: "Vendo tamales ricos" sin nombre: textos de tamales (no de tacos) y nunca "Tu negocio"', async () => {
    expect(giroDe('Tamales').clave).toBe('antojitos');
    expect(giroDe('Tacos al pastor').clave).toBe('taqueria');
    expect(giroDe('Vendo tortas ahogadas').clave).toBe('antojitos');

    const tamales = crearArnes({
      carpeta: 'E2/test-tamales',
      lecturas: {},
      kit: kitNeutro(null),
      negocio: { id: 'test-tamales', slug: 'tamales', nombre: null, giro: 'Tamales', frase: 'Vendo tamales ricos', ciudad: null, whatsapp: null, perfil: { queVende: 'tamales ricos' } },
    });
    const ctx = (tipo: Parameters<typeof tamales.contextoConstruccion>[0], kit: KitMarca) => ({ ...tamales.contextoConstruccion(tipo, { kit }), hallazgos: [] });
    let kit: KitMarca = kitNeutro(null);
    const pal = await CONSTRUCTORAS_MARCA.paleta!(ctx('paleta', kit));
    kit = mezclarKit(kit, pal.kit);
    expect(kit.nombre).toBe('Tu negocio'); // el nombre provisional nunca se guarda en la marca
    const tex = await CONSTRUCTORAS_MARCA.textos_marca!(ctx('textos_marca', kit));
    kit = mezclarKit(kit, tex.kit);
    expect(kit.eslogan ?? '').toMatch(/tamal/i);
    expect(textoDe(tex)).not.toMatch(/\btacos?\b/i);
    const man = await CONSTRUCTORAS_MARCA.manual_marca!(ctx('manual_marca', kit));
    const reg = await CONSTRUCTORAS_MARCA.pasos_registro!(ctx('pasos_registro', kit));
    const pla = await CONSTRUCTORAS_MARCA.plantillas!(ctx('plantillas', kit));
    expect(man.archivos.length).toBe(0);
    expect(reg.archivos[0].nombre).toBe('pasos-registro-impi.txt');
    for (const r of [pal, tex, man, reg, pla]) {
      expect(textoDe(r)).not.toContain('Tu negocio');
      expect(r.archivos.map((a) => a.nombre).join(' ')).not.toContain('tu-negocio');
    }
    for (const r of [pal, tex, pla]) expect(textoDe(r)).toContain('«Tamales ricos»');
  }, 90_000);

  it('Ficha de Google ajena (hallada por parecido de nombre): ni su reseña, ni su horario, ni su dirección', async () => {
    const ajena = {
      url: 'https://maps.google.com/?cid=999',
      placeId: 'otro-lugar',
      nombre: 'dulce lupita',
      categoria: 'Tienda de alimentación',
      direccion: 'C. 77 #34, Col. Puebla, Venustiano Carranza, 15020, CDMX',
      telefono: '55 5555 0000',
      horario: ['Lunes a sábado de 9:00 a 20:00'],
      descripcion: null,
      sitioWeb: null,
      calificacion: 4.8,
      totalResenas: 12,
      fotos: 3,
      resenas: [{ autor: 'Alguien', estrellas: 5, texto: 'La mejor tienda de la colonia, todo muy rico.', fecha: null, respondida: false, respuesta: null }],
      comoSeLeyo: 'lector' as const,
      leidoEn: '2026-12-11T20:00:00.000Z',
      busqueda: 'Dulce Lupita Puebla',
    };
    const arnes = crearArnes({
      carpeta: 'E2/test-ficha-ajena',
      lecturas: { google: ajena },
      kit: kitNeutro('Dulce Lupita'),
      negocio: {
        id: 'test-ajena', slug: 'dulce-lupita', nombre: 'Dulce Lupita', giro: 'Pastelería', frase: 'Hago pasteles en Puebla, se llama Dulce Lupita',
        ciudad: 'Puebla', whatsapp: null,
        perfil: { atiendeEnZona: true, direccion: ajena.direccion, horario: ajena.horario.join(' ') },
      },
    });
    const ctx = (tipo: Parameters<typeof arnes.contextoConstruccion>[0]) => ({ ...arnes.contextoConstruccion(tipo, { kit: kitNeutro('Dulce Lupita') }), activos: [], hallazgos: [] });
    const pla = await CONSTRUCTORAS_MARCA.plantillas!(ctx('plantillas'));
    expect(pla.archivos.some((a) => a.nombre.includes('opinion'))).toBe(false);
    expect(pla.archivos.some((a) => a.nombre.includes('horario'))).toBe(false);
    const tex = await CONSTRUCTORAS_MARCA.textos_marca!(ctx('textos_marca'));
    expect(textoDe(tex)).not.toMatch(/CDMX|C\. 77|Venustiano/);
    expect(resumenNegocioConfirmado(ctx('textos_marca'))).not.toMatch(/CDMX|Tienda de alimentaci|Horario confirmado/);
  }, 60_000);
});

