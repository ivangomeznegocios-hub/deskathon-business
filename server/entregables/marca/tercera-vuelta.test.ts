/** Tercera vuelta de Marca (carril E3): hallazgos de H y detalles vistos en el repaso de calidad. */
import { describe, expect, it } from 'vitest';
import type { Activo } from '../../../shared/contrato';
import { crearArnes } from '../../arnes';
import { kitNeutro } from '../../nucleo/kit';
import { GIROS, giroDe } from '../../render/giros';
import { logoSinApoyo } from '../../render/lienzo';
import { rutaCompacta, textoATrazos } from '../../render/svg';
import type { ContextoConstruccion, FilaNegocio, KitMarca, Lecturas, ResultadoConstruccion } from '../../tipos';
import { CONSTRUCTORAS_MARCA } from '.';
import { AFIRMA_COLOR_PROPIO, coloresDetectados } from './apoyo';
import { dibujarLogo } from './dibujoLogo';
import type { ConceptoLogo } from './logo';
import { asiDeFacil, cabeEnRenglonDeArriba } from './plantillasMarca';
import { conCanal } from './textos';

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
      ['Salón de fiestas infantiles', 'eventos'],
      ['Renta de sillas y mesas', 'eventos'],
      ['Fotografía de eventos', 'fotografia'],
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
      // Negocios para empresarios: ni fiesta con globos ni consultoría si es un club.
      ['Club de empresarios', 'comunidad'],
      ['Membresías, eventos y mentorías para empresarios', 'comunidad'],
      ['Organizamos eventos de networking', 'comunidad'],
      ['Eventos corporativos', 'general'],
      ['Mentorías para dueños de negocio', 'consultoria'],
      // Un taller que enseña no es manufactura; uno que repara, sí es su oficio.
      ['Taller de inglés', 'educacion'],
      ['Taller de robótica para niños', 'educacion'],
      ['Clases de cocina', 'educacion'],
      ['Escuela de belleza', 'educacion'],
      ['Clases de guitarra', 'musica'],
      ['Pastelería y clases de repostería', 'pasteleria'],
      ['Taller de herrería', 'taller'],
      ['Taller de reparación de celulares', 'tecnologia'],
      ['Salón para fiestas', 'eventos'],
      ['Salón para XV años', 'eventos'],
      // Apellidos que parecían giro (D4 22:56): Herrera no es herrería, Flores y Ramos no son florería.
      ['Despacho Herrera, contadores en Monterrey', 'consultoria'],
      ['Abogados Flores y Asociados', 'consultoria'],
      ['Consultorio Dental Ramos', 'dental'],
      ['Abogados Zapata', 'consultoria'],
      ['Cerrajero a domicilio, apertura de autos', 'taller'],
      ['Herrería y soldadura', 'taller'],
      ['Flores para toda ocasión', 'floreria'],
      ['Ramos buchones', 'floreria'],
      ['Corte de cabello', 'estetica'],
    ];
    for (const [texto, clave] of casos) expect(giroDe(texto).clave, texto).toBe(clave);
    // Cada etiqueta de la tabla se reconoce a sí misma (las plantillas eligen su dibujo con ella).
    for (const g of GIROS) expect(giroDe(g.etiqueta).clave, g.etiqueta).toBe(g.clave);
    // El estilo que guarda la paleta lleva el giro al frente y ese manda ("florería · … de boutique" no es ropa).
    for (const g of GIROS) expect(giroDe(`${g.etiqueta.toLowerCase()} · industrial, digital y de boutique`).clave, g.etiqueta).toBe(g.clave);
  });

  it('Un salón de fiestas no habla como fotógrafo y la invitación no dice "Ven a conocernos por WhatsApp"', async () => {
    const LOS_ARCOS: Partial<FilaNegocio> = {
      id: 'e3-arcos',
      slug: 'los-arcos',
      nombre: 'Los Arcos',
      frase: 'Rentamos un salón de fiestas en Monterrey, se llama Los Arcos',
      giro: 'Salón de fiestas',
      tipo: 'fisico',
      cliente: 'personas',
      ciudad: 'Monterrey',
      whatsapp: '8187654321',
      perfil: { queVende: 'Renta de salón para fiestas infantiles, XV años y bodas' },
    };
    const { ctx } = arnesDe({ carpeta: 'E3/test-eventos', negocio: LOS_ARCOS });
    const r = await CONSTRUCTORAS_MARCA.textos_marca!(ctx('textos_marca', { kit: kitNeutro('Los Arcos') }));
    const todo = JSON.stringify(r.vista);
    expect(todo).not.toMatch(/sesi[oó]n|Capturamos|tus momentos/i);
    expect(todo).toMatch(/Cuéntanos de tu evento por WhatsApp/);
    expect(conCanal('Ven a conocernos', 'WhatsApp')).toBe('Ven a conocernos o escríbenos por WhatsApp.');
    expect(conCanal('Pregunta por tallas y modelos', 'WhatsApp')).toBe('Pregunta por tallas y modelos en WhatsApp.');
    expect(conCanal('Agenda tu cita', null)).toBe('Agenda tu cita por mensaje.');
  }, 60_000);

  it('Un club de empresarios habla como comunidad: "Cómo sumarte", sin fiestas ni cotizaciones', async () => {
    const CLUB: Partial<FilaNegocio> = {
      id: 'test-club',
      slug: 'circulo-empresarial-del-bajio',
      nombre: 'Círculo Empresarial del Bajío',
      frase: 'Somos una comunidad de dueños de negocio en León: organizamos encuentros, mentorías y networking',
      giro: 'Club de empresarios',
      tipo: 'mixto',
      cliente: 'empresas',
      ciudad: 'León',
      whatsapp: '4771234567',
      perfil: { queVende: 'Membresías, eventos de networking y mentorías para dueños de negocio' },
    };
    const { ctx } = arnesDe({ carpeta: 'E3/test-club', negocio: CLUB });
    const kit = kitNeutro('Círculo Empresarial del Bajío');
    const textos = textoDe(await CONSTRUCTORAS_MARCA.textos_marca!(ctx('textos_marca', { kit })));
    expect(textos).toMatch(/Pregunta cómo sumarte/);
    expect(textos).not.toMatch(/fiesta|celebra|cotiz/i);
    const plantillas = textoDe(await CONSTRUCTORAS_MARCA.plantillas!(ctx('plantillas', { kit })));
    expect(plantillas).toMatch(/Cómo sumarte/);
    expect(plantillas).not.toMatch(/fiesta|celebra|cotiz/i);
  }, 60_000);

  it('"Así de fácil" habla como el giro: un dentista agenda, un gimnasio inscribe, una taquería no dice "Ven con hambre" de paso', () => {
    const casos: [Partial<FilaNegocio>, string, RegExp | null][] = [
      [{ nombre: 'Consultorio Dental Sonríe', giro: 'Dentista', cliente: 'personas' }, 'Cómo agendar tu cita', null],
      [{ nombre: 'Tacos El Primo', giro: 'Taquería', cliente: 'personas' }, 'Cómo pedir', /hambre/],
      [{ nombre: 'Gimnasio Titán', giro: 'Gimnasio', cliente: 'personas' }, 'Cómo inscribirte', null],
      [{ nombre: 'Boutique Luna', giro: 'Ropa', cliente: 'personas' }, 'Cómo comprar', null],
      [{ nombre: 'Playeras Norte', giro: 'Maquila de playeras', cliente: 'empresas' }, 'Cómo cotizar', null],
      [{ nombre: 'Grupo Arista', giro: 'Consultoría', cliente: 'empresas' }, 'Cómo empezar', /cotiza/],
      [{ nombre: 'Círculo Empresarial', giro: 'Club de empresarios', cliente: 'empresas' }, 'Cómo sumarte', /cotiza/],
    ];
    for (const [negocio, titulo, nunca] of casos) {
      const { ctx } = arnesDe({ carpeta: 'E3/test-asi', negocio: { id: 'e3-asi', slug: null, tipo: 'fisico', ciudad: 'Puebla', whatsapp: '2221234567', ...negocio } });
      const asi = asiDeFacil(ctx('plantillas', { kit: kitNeutro(negocio.nombre ?? null) }));
      expect(asi.titulo, negocio.nombre ?? '').toBe(titulo);
      if (nunca) expect(asi.pasos.join(' · '), negocio.nombre ?? '').not.toMatch(nunca);
    }
  });

  it('IMPI: la clase sugerida sale del mismo giro (un despacho contable no es belleza ni un taller de celulares es médico)', async () => {
    const casos: [Partial<FilaNegocio>, RegExp, RegExp][] = [
      [{ nombre: 'Despacho Contable Ruiz', giro: 'Despacho contable', perfil: { queVende: 'Contabilidad e impuestos' } }, /Clase 35/, /Clase 44/],
      [{ nombre: 'Clínica del Celular', giro: 'Reparación de celulares', perfil: { queVende: 'Reparación de celulares' } }, /Clase 37/, /médicos/],
      [{ nombre: 'Los Arcos', giro: 'Salón de fiestas', perfil: { queVende: 'Renta de salón para fiestas' } }, /Clase 41/, /belleza/],
    ];
    for (const [negocio, si, no] of casos) {
      const { ctx } = arnesDe({ carpeta: 'E3/test-impi', negocio: { id: 'e3-impi', slug: null, tipo: 'fisico', cliente: 'personas', ciudad: 'Puebla', whatsapp: null, ...negocio } });
      const r = await CONSTRUCTORAS_MARCA.pasos_registro!(ctx('pasos_registro', { kit: kitNeutro(negocio.nombre ?? null) }));
      const texto = JSON.stringify(r.vista);
      expect(texto, negocio.nombre ?? '').toMatch(si);
      expect(texto, negocio.nombre ?? '').not.toMatch(no);
    }
  }, 60_000);

  it('Firma: en las plantillas el logo va sin la línea de apoyo (en chico no se lee) y bien encuadrado', () => {
    const base = { nombre: 'Tamales Doña Mary', subtitulo: 'Antojitos · Iztapalapa, CDMX', icono: 'tazon' as const, fuenteNombre: 'Fraunces', fuenteApoyo: 'Montserrat', mayusculas: false, colores: COLORES };
    const viewBox = (svg: string) => /viewBox="([^"]+)"/.exec(svg)?.[1]?.split(' ').map(Number) ?? [];
    for (const disposicion of ['emblema', 'horizontal'] as const) {
      const completo = dibujarLogo({ ...base, disposicion }).color;
      const reducido = logoSinApoyo(completo);
      expect(completo, disposicion).toContain('<!--apoyo-->');
      expect(reducido, disposicion).not.toContain('<!--apoyo-->');
      expect(reducido.length, disposicion).toBeLessThan(completo.length);
      const [, , w0, h0] = viewBox(completo);
      const [, , w1, h1] = viewBox(reducido);
      expect(w1 * h1, disposicion).toBeLessThan(w0 * h0);
      if (disposicion === 'horizontal') expect(reducido).toMatch(/<g transform="translate\(0 [\d.]+\)">/);
    }
    // El sello no se recorta, y un logo que no dibujó Marca se queda igual.
    const sello = dibujarLogo({ ...base, disposicion: 'sello' }).color;
    expect(logoSinApoyo(sello)).toBe(sello);
    const ajeno = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';
    expect(logoSinApoyo(ajeno)).toBe(ajeno);
  });

  it('Logo ligero: un nombre muy largo cabe en la página (acepta hasta 45 000 caracteres) y la ruta compacta es exacta', () => {
    for (const disposicion of ['emblema', 'horizontal', 'sello'] as const) {
      for (const mayusculas of [false, true]) {
        const s = dibujarLogo({ nombre: 'Pastelería y Repostería Fina Doña Guadalupe Hernández', subtitulo: 'Pastelería · San Luis Potosí, SLP', disposicion, icono: 'rebanada', fuenteNombre: 'Playfair Display', fuenteApoyo: 'Montserrat', mayusculas, colores: COLORES });
        expect(s.color.length, `${disposicion} ${mayusculas}`).toBeLessThan(40_000);
        expect(s.blanco.length, `${disposicion} ${mayusculas}`).toBeLessThan(40_000);
      }
    }
    const comandos = [
      { type: 'M', x: 10, y: 10 },
      { type: 'L', x: 20, y: 10 },
      { type: 'L', x: 20, y: 20 },
      { type: 'L', x: 20.01, y: 20 },
      { type: 'Z' },
      { type: 'M', x: 0.5, y: -0.25 },
      { type: 'C', x1: 1, y1: 1, x2: 2, y2: 2, x: 3, y: 0 },
      { type: 'Q', x1: 3.5, y1: 0.8, x: 3, y: -0.2 },
      { type: 'Z' },
    ];
    expect(rutaCompacta(comandos)).toBe('m10 10h10v10zm-9.5-10.2c.5 1.2 1.5 2.2 2.5 .2q.5 .8 0-.2z');
    // Un emoji en el nombre no deja un cuadrito vacío en el logo: se quita, igual que el espacio que sobra.
    expect(textoATrazos('Tacos 🌮 El Primo', 'Fraunces', 700, 80).d).toBe(textoATrazos('Tacos El Primo', 'Fraunces', 700, 80).d);
  });
});
