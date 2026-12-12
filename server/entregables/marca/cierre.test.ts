/** Vuelta de cierre de Marca (carril E4): lo que se rehace cambia, cada negocio arranca distinto y nada se mezcla. */
import { describe, expect, it } from 'vitest';
import { crearArnes } from '../../arnes';
import { kitNeutro } from '../../nucleo/kit';
import { COMPOSICIONES, TEXTURAS, disenoVariado, motorPlantillas, semillaDeTexto, varianteCon } from '../../render';
import { svgAPng } from '../../render/svg';
import type { ContextoConstruccion, FilaNegocio, KitMarca } from '../../tipos';
import { CONSTRUCTORAS_MARCA } from '.';
import { semillaDiseno } from './apoyo';
import { renderizarSvgsLogo, type ConceptoLogo } from './logo';
import { estiloManual, obtenerPngsLogo } from './manual';

const USO = { modelo: 'prueba', entrada: 0, salida: 0, cacheLectura: 0, cacheEscritura: 0, busquedas: 0, dolares: 0, ms: 0 };

function arnesDe(negocio: Partial<FilaNegocio>) {
  const arnes = crearArnes({ carpeta: 'E4/test', lecturas: {}, kit: kitNeutro(negocio.nombre ?? 'Tu negocio'), negocio });
  const ctx = (tipo: Parameters<typeof arnes.contextoConstruccion>[0], extra: Partial<ContextoConstruccion> = {}) => ({ ...arnes.contextoConstruccion(tipo, extra), hallazgos: [] });
  return { arnes, ctx };
}

const TAQUERIA: Partial<FilaNegocio> = {
  id: 'test-don-chuy',
  slug: 'tacos-don-chuy',
  nombre: 'Tacos Don Chuy',
  frase: 'Vendo tacos de trompo al pastor en Monterrey, se llama Tacos Don Chuy',
  giro: 'Taquería',
  tipo: 'fisico',
  cliente: 'personas',
  ciudad: 'Monterrey',
  whatsapp: null,
  perfil: { atiendeEnZona: true },
};

const MIEL: Partial<FilaNegocio> = {
  id: 'test-mieles',
  slug: 'mieles-la-reina',
  nombre: 'Mieles La Reina',
  frase: 'Vendo miel de abeja de mis colmenas en Oaxaca',
  giro: 'Venta de miel de abeja',
  tipo: 'fisico',
  cliente: 'personas',
  ciudad: 'Oaxaca',
  whatsapp: null,
  perfil: { atiendeEnZona: true },
};

const opcion = (simbolo: string, titulo: string, descripcion: string, dibujoPropio = '') => ({
  titulo,
  descripcion,
  simbolo,
  fuente: 'Poppins',
  mayusculas: false,
  dibujoPropio,
  cortesPropios: '',
});

describe('Marca · vuelta de cierre (E4)', () => {
  it('Logo: si se cambia el dibujo que eligió la IA, el texto habla del dibujo que se ve (no de otro)', async () => {
    const { ctx } = arnesDe(TAQUERIA);
    const base = ctx('logo');
    // La IA repite «taco» en dos propuestas: la segunda cambia de dibujo y no puede seguir diciendo «Un taco…».
    const dato = {
      pregunta: '¿Cuál va más con tu taquería?',
      colorPrincipal: '',
      colorDetalle: '',
      lineaDeApoyo: 'Taquería · Monterrey',
      emblema: opcion('taco', 'Taco al frente', 'Un taco grande arriba de tu nombre, para el letrero.'),
      insignia: opcion('taco', 'Taco en cuadro', 'Un taco en blanco dentro de un cuadro de color para tus bolsas.'),
      sello: opcion('gorro_chef', 'Sello de la casa', 'Gorro de chef al centro con tu nombre en arco.'),
    };
    const ia = { ...base.ia, generarEstructurado: async () => ({ dato, uso: USO }) } as unknown as ContextoConstruccion['ia'];
    const r = await CONSTRUCTORAS_MARCA.logo!({ ...base, ia });
    const [a, b] = (r.contenido as { conceptos: ConceptoLogo[] }).conceptos;
    expect(a.simbolo).toBe('taco');
    expect(b.simbolo).not.toBe('taco');
    expect(`${b.titulo} ${b.descripcion}`).not.toMatch(/taco/i);
  }, 60_000);

  it('Logo: un dibujo a la medida no le quita su dibujo del catálogo a las otras propuestas', async () => {
    const { ctx } = arnesDe(TAQUERIA);
    const base = ctx('logo');
    const trompo = '<rect x="40" y="20" width="40" height="70" fill="{A}"/><circle cx="60" cy="16" r="10" fill="{B}"/><rect x="56" y="90" width="8" height="20" fill="{A}"/>';
    const dato = {
      pregunta: '¿Cuál va más con tu taquería?',
      colorPrincipal: '',
      colorDetalle: '',
      lineaDeApoyo: 'Taquería · Monterrey',
      emblema: opcion('taco', 'Trompo al frente', 'Dibujé tu trompo al pastor con su piña arriba.', trompo),
      insignia: opcion('taco', 'Taco en cuadro', 'Un taco en blanco dentro de un cuadro de color para tus bolsas.'),
      sello: opcion('gorro_chef', 'Sello de la casa', 'Gorro de chef al centro con tu nombre en arco.'),
    };
    const ia = { ...base.ia, generarEstructurado: async () => ({ dato, uso: USO }) } as unknown as ContextoConstruccion['ia'];
    const r = await CONSTRUCTORAS_MARCA.logo!({ ...base, ia });
    const [a, b] = (r.contenido as { conceptos: ConceptoLogo[] }).conceptos;
    expect(a.dibujoPropio).toBeTruthy();
    expect(b.simbolo).toBe('taco');
    expect(b.descripcion).toMatch(/taco/i);
  }, 60_000);

  it('Logo: «Hazlo de nuevo» sin comentario pide dibujos a la medida nuevos y conserva los colores que ya había pedido', async () => {
    const { ctx } = arnesDe(TAQUERIA);
    const base = ctx('logo');
    const trompo = '<rect x="40" y="20" width="40" height="70" fill="{A}"/><circle cx="60" cy="16" r="10" fill="{B}"/>';
    const vistos: ConceptoLogo[] = (['a', 'b', 'c'] as const).map((id, i) => ({
      id,
      titulo: `Trompo ${i + 1}`,
      descripcion: 'Un trompo de pastor.',
      disposicion: (['emblema', 'horizontal', 'sello'] as const)[i],
      simbolo: 'taco',
      fuente: ['Pacifico', 'Oswald', 'Fraunces'][i],
      mayusculas: false,
      incluirSubtitulo: false,
      colorPrincipal: '#B71C1C',
      colorAcento: '#F5B700',
      dibujoPropio: trompo,
      cortesPropios: null,
    }));
    let sistema = '';
    const dato = {
      pregunta: '¿Cuál va más con tu taquería?',
      colorPrincipal: '',
      colorDetalle: '',
      lineaDeApoyo: 'Taquería · Monterrey',
      emblema: opcion('gorro_chef', 'Sombrero norteño', 'Dibujé un sombrero norteño.', trompo),
      insignia: opcion('vaso_cafe', 'Vitrolero', 'Dibujé un vitrolero de agua fresca.', trompo),
      sello: opcion('taco', 'Sello taquero', 'Un taco al centro del círculo.'),
    };
    const ia = {
      ...base.ia,
      generarEstructurado: async (o: { sistema: string }) => {
        sistema = o.sistema;
        return { dato, uso: USO };
      },
    } as unknown as ContextoConstruccion['ia'];
    const r = await CONSTRUCTORAS_MARCA.logo!({
      ...base,
      ia,
      version: 3,
      anterior: { numero: 2, contenido: { pregunta: '¿Cuál?', conceptos: vistos, elegida: null }, comentarioDueno: null },
      instruccion: 'Hazlo de nuevo con otra propuesta distinta.',
    });
    expect(sistema).toContain('DALE PERSONALIDAD');
    expect(sistema).toContain('AL MENOS DOS');
    expect(sistema).not.toContain('EL DUEÑO PIDIÓ CAMBIOS');
    const conceptos = (r.contenido as { conceptos: ConceptoLogo[] }).conceptos;
    expect(conceptos.every((c) => c.colorPrincipal === '#B71C1C')).toBe(true);
  }, 60_000);

  it('Semilla de diseño: distinta de un negocio a otro y avanza una vez por versión', () => {
    const { ctx: t } = arnesDe(TAQUERIA);
    const { ctx: m } = arnesDe(MIEL);
    expect(semillaDiseno(t('plantillas'))).not.toBe(semillaDiseno(m('plantillas')));
    expect(semillaDiseno(t('plantillas', { version: 2 }))).toBe(semillaDiseno(t('plantillas')) + 1);
  });

  it('Manual: el encabezado cambia al rehacer y obedece «más oscuro» y «más sencillo»', () => {
    const { ctx } = arnesDe(MIEL);
    const estilos = new Set([1, 2, 3].map((version) => estiloManual(ctx('manual_marca', { version }))));
    expect(estilos.size).toBe(3);
    expect(estiloManual(ctx('manual_marca', { version: 2, instruccion: 'Hazlo más oscuro y elegante' }))).toBe('banda');
    expect(estiloManual(ctx('manual_marca', { version: 2, instruccion: 'Más sencillo, por favor' }))).toBe('claro');
  });

  it('Manual: si no se pueden leer los archivos del logo, las tres versiones salen del MISMO logo elegido', async () => {
    const { ctx } = arnesDe(MIEL);
    const kit: KitMarca = { ...kitNeutro('Mieles La Reina'), logo: { colorId: 'no-existe-1', blancoId: 'no-existe-2', iconoId: 'no-existe-3', svg: null } };
    const elegido: ConceptoLogo = {
      id: 'b',
      titulo: 'Panal',
      descripcion: 'Un panal',
      disposicion: 'horizontal',
      simbolo: 'estrella',
      fuente: 'Poppins',
      mayusculas: false,
      incluirSubtitulo: false,
    };
    const otro: ConceptoLogo = { ...elegido, id: 'a', disposicion: 'emblema', simbolo: 'corazon' };
    const c = ctx('manual_marca', {
      kit,
      otros: [{ tipo: 'logo', estado: 'listo', contenido: { pregunta: '', conceptos: [otro, elegido], elegida: 'b' }, publicadoUrl: null, archivos: [] }],
    });
    const logos = await obtenerPngsLogo(c, 'Mieles La Reina', kit);
    const svgs = renderizarSvgsLogo('Mieles La Reina', elegido, kit);
    expect(Buffer.from(logos.icono).equals(Buffer.from(await svgAPng(svgs.icono, 512)))).toBe(true);
    expect(Buffer.from(logos.blanco).equals(Buffer.from(await svgAPng(svgs.blanco, 960)))).toBe(true);
    expect(Buffer.from(logos.color).equals(Buffer.from(await svgAPng(svgs.color, 960)))).toBe(true);
  }, 60_000);

  it('Textos: al rehacer, la IA ve el eslogan que ya vio y, si lo repite, no se le devuelve igual', async () => {
    const { ctx } = arnesDe(TAQUERIA);
    const base = ctx('textos_marca');
    const primera = await CONSTRUCTORAS_MARCA.textos_marca!(base);
    const visto = (primera.contenido as { eslogan: string }).eslogan;
    let entrada = '';
    const repite = { ...(primera.contenido as object), eslogan: visto, voz: { ...(primera.contenido as { voz: object }).voz, comoHabla: 'Habla de tú, directo y con sabor norteño.' } };
    const ia = {
      ...base.ia,
      generarEstructurado: async (o: { entrada: string }) => {
        entrada = o.entrada;
        return { dato: repite, uso: USO };
      },
    } as unknown as ContextoConstruccion['ia'];
    const segunda = await CONSTRUCTORAS_MARCA.textos_marca!({
      ...base,
      ia,
      version: 2,
      anterior: { numero: 1, contenido: primera.contenido, comentarioDueno: null },
      instruccion: 'Hazlo de nuevo con otra propuesta distinta.',
    });
    expect(entrada).toContain(visto);
    expect((segunda.contenido as { eslogan: string }).eslogan).not.toBe(visto);
  }, 60_000);

  it('Motor: varianteCon da la composición y la textura pedidas; de 0 a 9 no hay textura (lo de antes no cambia)', () => {
    for (const [plantilla, n] of Object.entries(COMPOSICIONES)) {
      for (let comp = 0; comp < n; comp++) {
        for (let t = 0; t < TEXTURAS; t++) {
          const v = varianteCon(plantilla, comp, t);
          expect(v % n).toBe(comp);
          expect(Math.floor(v / 10) % TEXTURAS).toBe(t);
        }
      }
    }
    expect(Math.floor(9 / 10) % TEXTURAS).toBe(0);
    // Dos negocios distintos no arrancan con el mismo diseño de su primera publicación.
    const a = disenoVariado('tip', semillaDeTexto('test-don-chuy'));
    const b = disenoVariado('tip', semillaDeTexto('test-mieles'));
    expect(a).not.toBe(b);
    // En una serie, dos piezas seguidas con la misma plantilla no comparten composición.
    const s = semillaDeTexto('cualquiera');
    expect(disenoVariado('tip', s, 0) % 4).not.toBe(disenoVariado('tip', s, 1) % 4);
  });

  it('Motor: las cuatro texturas dibujan sin fallar, en claro y en oscuro, con letra manuscrita', async () => {
    const kit: KitMarca = {
      ...kitNeutro('Imperia'),
      colores: { primario: '#7B2FF7', secundario: '#0E4A55', acento: '#1FD1C1', fondo: '#FBF7FF', texto: '#1C1626' },
      tipografias: { titulos: 'Pacifico', cuerpo: 'Nunito' },
    };
    for (let t = 0; t < TEXTURAS; t++) {
      for (const plantilla of ['tipografia', 'cita']) {
        const img = await motorPlantillas.componer({
          formato: 'cuadrado',
          plantilla,
          kit,
          etiqueta: 'Tu nueva imagen',
          titulo: '¡En Imperia la fiesta es en grande!',
          texto: 'Brincolines, show y un salón listo para tu peque.',
          llamada: 'Conócenos',
          variante: varianteCon(plantilla, t, t),
          salida: 'png',
        });
        expect(img.mime).toBe('image/png');
        expect(img.bytes.byteLength).toBeGreaterThan(10_000);
      }
    }
  }, 60_000);
});
