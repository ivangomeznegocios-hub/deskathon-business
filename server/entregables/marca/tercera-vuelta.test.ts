/** Tercera vuelta de Marca (carril E3): hallazgos de H y detalles vistos en el repaso de calidad. */
import { describe, expect, it } from 'vitest';
import type { Activo } from '../../../shared/contrato';
import { crearArnes } from '../../arnes';
import { kitNeutro } from '../../nucleo/kit';
import { GIROS, giroDe } from '../../render/giros';
import type { ContextoConstruccion, FilaNegocio, KitMarca, Lecturas, ResultadoConstruccion } from '../../tipos';
import { CONSTRUCTORAS_MARCA } from '.';
import { AFIRMA_COLOR_PROPIO, coloresDetectados } from './apoyo';
import { dibujarLogo } from './dibujoLogo';
import type { ConceptoLogo } from './logo';
import { cabeEnRenglonDeArriba } from './plantillasMarca';

const COLORES = { primario: '#C93A6E', secundario: '#5B1A3A', acento: '#C9973F', fondo: '#FFF6EF', texto: '#341322' };

/** Ángulos (en grados) a los que quedó cada letra del sello. Las estrellitas van a ±90°. */
function angulosDeLetras(svg: string): number[] {
  return [...svg.matchAll(/transform="rotate\((-?[\d.]+)\)"/g)].map((m) => Number(m[1]));
}

function arnesDe(o: { negocio: Partial<FilaNegocio>; lecturas?: Lecturas; activos?: Activo[]; marcaPrevia?: KitMarca; carpeta: string }) {
  const arnes = crearArnes({ carpeta: o.carpeta, lecturas: o.lecturas ?? {}, kit: o.marcaPrevia ?? kitNeutro(o.negocio.nombre ?? null), negocio: o.negocio });
  arnes.activos.splice(0, arnes.activos.length, ...(o.activos ?? []).map((a) => ({ ...a, confirmado: 'si' as const })));
  if (o.marcaPrevia) arnes.negocio.perfil.marca = o.marcaPrevia;
  const ctx = (tipo: Parameters<typeof arnes.contextoConstruccion>[0], extra: Partial<ContextoConstruccion> = {}) => ({ ...arnes.contextoConstruccion(tipo, extra), hallazgos: [] });
  return { arnes, ctx };
}

const textoDe = (r: ResultadoConstruccion) => JSON.stringify(r.vista) + JSON.stringify(r.contenido);

const CHELA: Partial<FilaNegocio> = {
  id: 'test-chela',
  slug: 'pasteleria-dona-chela',
  nombre: 'Pastelería Doña Chela',
  frase: 'Tengo una pastelería en Puebla, se llama Pastelería Doña Chela. Hacemos pasteles de tres leches y para fiestas',
  giro: 'Pastelería',
  tipo: 'fisico',
  cliente: 'personas',
  ciudad: 'Puebla',
  whatsapp: '2221234567',
  perfil: { queVende: 'Pasteles de tres leches y para fiestas', redesQueUsa: [], notas: { logo: 'no', pagina: 'no' } },
};

describe('Marca · tercera vuelta (E3)', () => {
  it('H-38: sin logo, página ni redes, la marca que propusimos antes no se presenta como "tu color de siempre"', async () => {
    // La columna guarda en perfil.marca lo que devuelve cualquier constructora de Marca (origen "propuesta").
    const marcaPrevia: KitMarca = { ...kitNeutro('Pastelería Doña Chela'), origen: 'propuesta' };
    const { ctx } = arnesDe({ carpeta: 'E3/test-h38', negocio: CHELA, marcaPrevia });
    const c = ctx('paleta', { kit: marcaPrevia });
    expect(coloresDetectados(c)).toEqual([]);
    const r = await CONSTRUCTORAS_MARCA.paleta!(c);
    const t = textoDe(r);
    expect(t).not.toMatch(/de siempre|ya reconocen|el tu color|Tu color actual/i);
    expect(r.kit!.colores!.primario).not.toBe('#1F3A5F');
    // Tampoco una marca aprobada (el dueño dijo "Me gusta" a lo que propusimos) cuenta como color "suyo de siempre".
    const aprobada: KitMarca = { ...marcaPrevia, origen: 'aprobada' };
    expect(coloresDetectados(ctx('paleta', { kit: aprobada }))).toEqual([]);
  }, 60_000);

  it('H-38: con su página confirmada, conserva el color que ya usa y lo dice sin suponer de más', async () => {
    const activos: Activo[] = [{ id: 'act-sitio', tipo: 'sitio', url: 'https://florerialuna.example', origen: 'dueno', confirmado: 'si', titulo: null, descripcion: null, imagenUrl: null }];
    const sitio = { url: 'https://florerialuna.example', abre: true, https: true, titulo: 'Florería Luna', descripcion: null, vistaMovil: true, pesoKb: 300, velocidadMovil: null, segundosCarga: null, telefonos: [], whatsapp: null, correos: [], redes: [], colores: ['#7B2D8E', '#FFFFFF'], logoId: null, textoPrincipal: null, leidoEn: '2026-12-11T20:00:00.000Z' };
    const negocio: Partial<FilaNegocio> = { id: 'test-luna', slug: 'floreria-luna', nombre: 'Florería Luna', frase: 'Tenemos una florería en Querétaro', giro: 'Florería', tipo: 'fisico', cliente: 'personas', ciudad: 'Querétaro', whatsapp: null, perfil: {} };
    const conPagina = arnesDe({ carpeta: 'E3/test-luna', negocio, lecturas: { sitio }, activos });
    const r = await CONSTRUCTORAS_MARCA.paleta!(conPagina.ctx('paleta', { kit: kitNeutro('Florería Luna') }));
    expect(r.kit!.colores!.primario).toBe('#7B2D8E');
    const t = textoDe(r);
    expect(t).toMatch(/ya usa tu página/);
    expect(t).not.toMatch(/de siempre|ya reconocen|el tu color/i);
    // La misma lectura sin la página confirmada como suya no cuenta.
    const sinConfirmar = arnesDe({ carpeta: 'E3/test-luna-2', negocio, lecturas: { sitio } });
    expect(coloresDetectados(sinConfirmar.ctx('paleta', { kit: kitNeutro('Florería Luna') }))).toEqual([]);
  }, 60_000);
  it('H-39: en el sello, el nombre (corto o largo) nunca llega a las estrellitas de los lados', () => {
    for (const nombre of ['Bici Clínica', 'Pastelería Doña Chela', 'Pastelería Doña Lupita de Puebla', 'Grupo Arista Consultores', 'Tamales Doña Mary']) {
      for (const fuenteNombre of ['Josefin Sans', 'Oswald', 'Playfair Display', 'Montserrat']) {
        const s = dibujarLogo({ nombre, subtitulo: 'Puebla', disposicion: 'sello', icono: 'rebanada', fuenteNombre, fuenteApoyo: 'Nunito', mayusculas: true, colores: COLORES });
        const angulos = angulosDeLetras(s.color);
        expect(angulos.length).toBeGreaterThan(5);
        // Centro de cada letra a 77° o menos (las orillas llegan a ~79°; las estrellitas empiezan en ~87°).
        for (const a of angulos) expect(Math.abs(a)).toBeLessThanOrEqual(77);
        expect(s.color).not.toMatch(/<text/);
      }
    }
  });

  it('H-39: la línea de abajo del logo no repite el giro que el nombre ya dice', async () => {
    const { ctx } = arnesDe({ carpeta: 'E3/test-h39', negocio: CHELA });
    const r = await CONSTRUCTORAS_MARCA.logo!(ctx('logo', { kit: kitNeutro('Pastelería Doña Chela') }));
    const conceptos = (r.contenido as { conceptos: ConceptoLogo[] }).conceptos;
    for (const c of conceptos) expect(c.subtitulo ?? '').not.toMatch(/pasteler/i);
    expect(conceptos.some((c) => /Puebla/.test(c.subtitulo ?? ''))).toBe(true);
  }, 60_000);

  it('H-38: las propuestas de logo no dicen "tus colores de siempre" si nadie leyó sus colores', async () => {
    const { ctx } = arnesDe({ carpeta: 'E3/test-h38-logo', negocio: CHELA });
    const r = await CONSTRUCTORAS_MARCA.logo!(ctx('logo', { kit: kitNeutro('Pastelería Doña Chela') }));
    const conceptos = (r.contenido as { conceptos: ConceptoLogo[] }).conceptos;
    expect(conceptos.length).toBe(3);
    for (const c of conceptos) expect(`${c.titulo} ${c.descripcion}`).not.toMatch(AFIRMA_COLOR_PROPIO);
    expect(AFIRMA_COLOR_PROPIO.test('Respeta tus colores de siempre y suma un pastel.')).toBe(true);
  }, 60_000);

  it('H-44: "Somos <nombre>" va arriba solo si cabe completo; si no, el nombre va en el título', () => {
    const kit = { ...kitNeutro('x'), tipografias: { titulos: 'Playfair Display', cuerpo: 'Nunito' } };
    expect(cabeEnRenglonDeArriba('Somos Dulce Lupita', kit)).toBe(true);
    expect(cabeEnRenglonDeArriba('Somos Bici Clínica', kit)).toBe(true);
    expect(cabeEnRenglonDeArriba('Somos Pastelería Doña Chela', kit)).toBe(false);
    expect(cabeEnRenglonDeArriba('Somos Pastelería Doña Lupita de Puebla', kit)).toBe(false);
  });

  it('Giros: una palabra suelta ya no se lleva el giro de otro (consultoría no es salud, despacho no es spa)', () => {
    const casos: [string, string][] = [
      ['Consultoría para empresas', 'consultoria'],
      ['Consultoría y servicios', 'consultoria'],
      ['Despacho contable', 'consultoria'],
      ['Despacho jurídico', 'consultoria'],
      ['Seguros de auto', 'consultoria'],
      ['Agencia de marketing digital', 'consultoria'],
      ['Consultorio médico', 'salud'],
      ['Medición de terrenos', 'inmobiliaria'],
      ['Espacio de coworking', 'general'],
      ['Salón de fiestas infantiles', 'fotografia'],
      ['Salón de belleza', 'estetica'],
      ['Uñas acrílicas', 'estetica'],
      ['Hago uñas a domicilio', 'estetica'],
      ['Spa y masajes', 'estetica'],
      ['Estética canina', 'mascotas'],
      ['Alimento para mascotas', 'mascotas'],
      ['Vacunas para perros y gatos', 'mascotas'],
      ['Clínica de celulares', 'tecnologia'],
      ['Clínica de fisioterapia', 'salud'],
      ['Tortillería La Güera', 'antojitos'],
      ['Pizzería', 'restaurante'],
      ['Cocinas integrales', 'taller'],
      ['Ferretería Ramón', 'tienda'],
      ['Tamales', 'antojitos'],
      ['Bicicletas y refacciones', 'bicicletas'],
    ];
    for (const [texto, clave] of casos) expect(giroDe(texto).clave, texto).toBe(clave);
    // Cada etiqueta de la tabla se reconoce a sí misma (las plantillas eligen su dibujo con ella).
    for (const g of GIROS) expect(giroDe(g.etiqueta).clave, g.etiqueta).toBe(g.clave);
  });
});
