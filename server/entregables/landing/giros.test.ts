/**
 * Giros mal leídos por pedazos de palabra (D4, 22:20): "entorno" no es un torno, "para pedidos" no es "a pedido",
 * "despacho" no es un spa, "vacunas" no son uñas, "hasta tu casa" no es un arreglo del hogar y "autoestima" no es
 * un auto. Lo mismo que E3 encontró en Marca, aquí en la página (variante, paleta, pistas del cotizador y puntos).
 */
import { describe, expect, it } from 'vitest';
import { crearArnes } from '../../arnes';
import { kitNeutro } from '../../nucleo/kit';
import type { FilaNegocio, KitMarca } from '../../tipos';
import { CONSTRUCTORAS_LANDING, dibujarLanding, type ContenidoLanding, type ContenidoLigaUnica } from '.';
import { detectarVarianteYCotizador } from './esquema';
import { kitParaPagina } from './estilo';
import { limpiarFrase, pistaGiro, puntosHonestos, type HechosNegocio } from './textos';

function negocio(giro: string, frase: string, cliente: FilaNegocio['cliente'] = 'personas'): FilaNegocio {
  return { giro, frase, cliente, tipo: 'local', perfil: {} } as unknown as FilaNegocio;
}

const KIT_NEUTRO = { origen: 'neutra', colores: {}, tipografias: {} } as unknown as KitMarca;
const letraDe = (pistas: string) => kitParaPagina(KIT_NEUTRO, pistas).tipografias.titulos;

describe('variante de la página', () => {
  const casos: [string, string, FilaNegocio['cliente'], string][] = [
    ['Gimnasio', 'Gimnasio con entrenamiento personalizado en Puebla', 'personas', 'general'],
    ['Despacho contable', 'Despacho contable con atención personalizada para pymes', 'empresas', 'servicios_b2b'],
    ['Consultoría', 'Mejoramos el retorno de inversión de tu empresa', 'empresas', 'servicios_b2b'],
    ['Guardería', 'Cuidamos a tus hijos en un entorno seguro y divertido', 'personas', 'general'],
    ['Florería', 'Arreglos florales, escríbenos para pedidos', 'personas', 'general'],
    ['Tienda de ropa', 'Ropa para dama, WhatsApp para pedidos', 'personas', 'tienda_online'],
    ['Desarrollo de software', 'Soluciones a la medida para empresas', 'empresas', 'servicios_b2b'],
    ['Clínica', 'Consultas, aplicación de inyecciones y sueros', 'personas', 'general'],
    ['Consultorio', 'Consultorio de medicina general', 'personas', 'general'],
    ['Maquillista', 'Maquillaje y peinado para novias', 'personas', 'general'],
    ['Nutrióloga', 'Planes de alimentación personalizados', 'personas', 'general'],
    ['Tazas', 'Servicio de tazas personalizadas', 'personas', 'a_pedido'],
    ['Cursos', 'Cursos de repostería en línea', 'personas', 'general'],
    ['Pastelería', 'Pastelería y cursos de repostería', 'personas', 'local_alimentos'],
    ['Escuela de música', 'Clases de guitarra y piano', 'personas', 'general'],
    ['Abogada', 'Abogada familiar: divorcios y pensiones', 'personas', 'general'],
    ['Abogados', 'Despacho de abogados corporativos', null, 'servicios_b2b'],
    ['Agencia de viajes', 'Paquetes de viaje a la playa', null, 'general'],
    ['Agencia de marketing', 'Agencia de marketing digital', null, 'servicios_b2b'],
    ['Costurera', 'Arreglos de ropa y costura', null, 'general'],
    ['Zapatería', 'Reparación de calzado', null, 'general'],
    ['Zapatería', 'Venta de calzado para dama', null, 'tienda_online'],
    ['Despacho Herrera', 'Despacho Herrera, contadores en Monterrey', null, 'servicios_b2b'],
    ['Herrería', 'Herrería y soldadura: portones y protecciones', 'personas', 'a_pedido'],
    // Lo que sí es a pedido o de fábrica se sigue reconociendo.
    ['Playeras', 'Playeras personalizadas para eventos', 'personas', 'a_pedido'],
    ['Carpintería', 'Muebles a la medida', 'personas', 'a_pedido'],
    ['Pasteles', 'Pasteles a pedido', 'personas', 'local_alimentos'],
    ['Regalos', 'Regalos hechos bajo pedido', 'personas', 'a_pedido'],
    ['Torno', 'Taller de torno y fresadora', 'empresas', 'manufactura'],
    ['Piezas', 'Piezas de inyección de plástico', 'empresas', 'manufactura'],
    ['Maquiladora', 'Maquila de ropa por mayoreo', 'empresas', 'manufactura'],
    // La comida de todos los días también es comida (antes solo pasteles, taquerías y restaurantes).
    ['', 'Vendo tamales ricos', 'personas', 'local_alimentos'],
    ['Tortillería', 'Tortillas de maíz', 'personas', 'local_alimentos'],
    ['Cafetería', 'Café de olla y pan dulce', 'personas', 'local_alimentos'],
    ['Marisquería', 'Mariscos frescos', 'personas', 'local_alimentos'],
    ['Paletería', 'Paletas y aguas frescas', 'personas', 'local_alimentos'],
    ['Zapatería', 'Zapatos color café', 'personas', 'general'],
    ['Mascotas', 'Comida para perros y gatos', 'personas', 'general'],
  ];
  it.each(casos)('%s → %s', (giro, frase, cliente, esperada) => {
    expect(detectarVarianteYCotizador(negocio(giro, frase, cliente)).variante).toBe(esperada);
  });
});

describe('paleta propia del giro (marca todavía neutra)', () => {
  it('"despacho" y "espacio" no toman la paleta de spa; "vacunas" no son uñas por accidente', () => {
    expect(letraDe('Despacho contable para pymes')).toBe('Libre Baskerville');
    expect(letraDe('Espacio de coworking en Monterrey')).not.toBe('Lora');
    expect(letraDe('Salón de fiestas infantiles')).not.toBe('Lora');
    expect(letraDe('Estética y uñas')).toBe('Lora');
    expect(letraDe('Salón de belleza')).toBe('Lora');
    expect(letraDe('Salón para XV años y bodas')).not.toBe('Lora');
  });
  it('"retorno", "entorno", "tacones" y "cocinas integrales" no cambian de familia', () => {
    expect(letraDe('Consultoría · mejoramos el retorno de inversión')).toBe('Libre Baskerville');
    expect(letraDe('Guardería en un entorno seguro')).not.toBe('Oswald');
    expect(letraDe('Zapatos de tacón para dama')).not.toBe('DM Serif Display');
    expect(letraDe('Fabricamos cocinas integrales')).not.toBe('DM Serif Display');
    expect(letraDe('Cocinas · Cocinas integrales y closets a la medida')).not.toBe('DM Serif Display');
    expect(letraDe('Cocina económica · Comida corrida')).toBe('DM Serif Display');
    expect(letraDe('Tacos al pastor')).toBe('DM Serif Display');
    expect(letraDe('Vendo tamales ricos')).toBe('DM Serif Display');
    expect(letraDe('Comida para perros')).not.toBe('DM Serif Display');
    expect(letraDe('Taller de torno')).toBe('Oswald');
    expect(letraDe('Maquillaje y peinado para novias')).not.toBe('Oswald');
    expect(letraDe('Despacho Herrera, contadores')).toBe('Libre Baskerville');
    expect(letraDe('Herrería y soldadura')).toBe('Oswald');
    expect(letraDe('Maquila de piezas metálicas')).toBe('Oswald');
  });
});

describe('pistas del cotizador', () => {
  const pregunta = (texto: string) => pistaGiro(texto).pregunta;
  it('a la comida no se le pregunta qué necesita arreglar', () => {
    expect(pregunta('Taquería · Tacos al pastor, te los llevamos hasta tu casa')).toBe('¿Qué se te antoja y cuánto quieres?');
    expect(pregunta('Pastelería · Pasteles hechos en casa')).toBe('¿Qué se te antoja y cuánto quieres?');
    expect(pregunta('Restaurante Casa Toño · Comida corrida')).toBe('¿Qué se te antoja y cuánto quieres?');
  });
  it('ni autos, ni uñas, ni bicis, ni equipos donde no los hay', () => {
    for (const texto of [
      'Psicóloga · Terapia para la autoestima y la ansiedad',
      'Consultoría · Automatización de procesos para empresas',
      'Veterinaria · Vacunas para perros y gatos',
      'Salón de fiestas · Salón de fiestas infantiles',
      'Salón para XV años y bodas',
      'Reciclaje · Compramos cartón y reciclamos plástico',
      'Escuela · Inscripciones abiertas para el ciclo escolar',
      'Decoración · Artículos de decoración para el hogar',
      'Call center · Atención telefónica para empresas',
    ]) {
      expect(pregunta(texto), texto).toBe('¿Qué necesitas?');
    }
  });
  it('escuelas y clases preguntan qué quiere aprender; cerrajeros, autolavados y refaccionarias no reciben la pista del mecánico', () => {
    expect(pregunta('Clases de pintura · Clases de pintura para niños')).toBe('¿Qué te gustaría aprender?');
    expect(pregunta('Escuela de manejo · Clases de manejo con auto propio')).toBe('¿Qué te gustaría aprender?');
    expect(pregunta('Cursos de repostería en línea')).toBe('¿Qué te gustaría aprender?');
    expect(pregunta('Cerrajería · Cerrajero a domicilio, apertura de autos y casas')).toBe('¿Qué necesitas?');
    expect(pregunta('Lavado de autos · Autolavado y detallado')).toBe('¿Qué necesitas?');
    expect(pregunta('Refaccionaria · Refacciones para autos')).toBe('¿Qué necesitas?');
    expect(pregunta('Hojalatería y pintura de autos')).toBe('¿Qué le pasa a tu auto?');
    expect(pregunta('Tapicería de muebles y autos')).toBe('¿Qué necesitas?');
  });
  it('los oficios de siempre conservan su pista', () => {
    expect(pregunta('Plomería · Plomero a domicilio, fugas y calentadores')).toBe('¿Qué necesitas arreglar?');
    expect(pregunta('Reparaciones en tu casa')).toBe('¿Qué necesitas arreglar?');
    expect(pregunta('Taller mecánico · Afinación y frenos')).toBe('¿Qué le pasa a tu auto?');
    expect(pregunta('Estética · Corte, tinte y uñas')).toBe('¿Qué servicio te interesa?');
    expect(pregunta('Bici Clínica · Reparación de bicicletas')).toBe('¿Qué le pasa a tu bici o qué servicio buscas?');
    expect(pregunta('Reparación de celulares y computadoras')).toBe('¿Qué equipo es y qué le pasa?');
  });
});

describe('comida: se hace un pedido, no se pide una cotización (respaldo sin IA)', () => {
  it('tamales: botón, título, mensaje y preguntas hablan de pedido', async () => {
    const negocio: Partial<FilaNegocio> = { slug: null, nombre: 'Tamales Doña Mary', frase: 'Vendo tamales ricos', giro: null, ciudad: 'Toluca', whatsapp: '7221234567', perfil: {} };
    const arnes = crearArnes({ carpeta: 'D-test', negocio, lecturas: {} });
    const ctx = arnes.contextoConstruccion('landing', { activos: [] });
    const c = (await CONSTRUCTORAS_LANDING.landing!(ctx)).contenido as ContenidoLanding;
    expect(c.variante).toBe('local_alimentos');
    expect(c.heroe.ctaPrincipal).toBe('Haz tu pedido');
    expect(c.heroe.subtitulo).toBe('Elige lo que se te antoja y mándanos tu pedido por WhatsApp en un minuto.');
    expect(c.cotizador.titulo).toBe('Arma tu pedido en un minuto');
    expect(c.cotizador.campos.find((f) => f.id === 'cuando')?.opciones.map((o) => o.etiqueta)).toEqual(['Hoy', 'Mañana', 'Este fin de semana', 'Otro día']);
    expect(c.cotizador.prefijoMensaje).toBe('Hola, Tamales Doña Mary. Me gustaría hacer un pedido:');
    expect(c.preguntasFrecuentes.items.map((f) => f.pregunta)).toContain('¿Cómo hago mi pedido?');
    // Lo que lee el cliente arriba y en las razones ya no habla de cotizaciones (el aviso de privacidad es aparte).
    const visibles = JSON.stringify({ seo: c.seo, heroe: c.heroe, queHacemos: c.queHacemos, oferta: c.oferta, contacto: c.contacto });
    expect(visibles).not.toMatch(/cotiza/i);

    // Los rótulos fijos de la página siguen al contenido: "Pedir", "Tu pedido", "Te confirmamos tu pedido".
    const html = dibujarLanding(c, ctx.kit, ctx.negocio, { borrador: false });
    expect(html).toContain('href="#cotizador">Pedir</a>');
    expect(html).toContain('<p class="ceja">Tu pedido</p>');
    expect(html).toContain('Te confirmamos tu pedido.');
    expect(html).not.toContain('Te contestamos con tu cotización.');

    // La liga única lleva a la página con el mismo lenguaje.
    const ctxLiga = arnes.contextoConstruccion('liga_unica', {
      activos: [],
      otros: [{ tipo: 'landing', estado: 'publicado', contenido: c, publicadoUrl: '/s/tamales-dona-mary', archivos: [] }],
    });
    const liga = (await CONSTRUCTORAS_LANDING.liga_unica!(ctxLiga)).contenido as ContenidoLigaUnica;
    const aLaPagina = liga.enlaces.find((e) => e.tipo === 'pagina');
    expect(aLaPagina?.etiqueta).toBe('Ver nuestra página y pedir');
    expect(aLaPagina?.descripcion).toBe('Tu pedido, información y contacto');
  });

  it('sin WhatsApp también: "Tu pedido en un minuto" y "Arma tu pedido en un minuto"', async () => {
    const negocio: Partial<FilaNegocio> = { slug: null, nombre: null, frase: 'Vendo tamales ricos', giro: null, ciudad: 'Toluca', whatsapp: null, perfil: {} };
    const arnes = crearArnes({ carpeta: 'D-test', negocio, kit: kitNeutro(null), lecturas: {} });
    const ctx = arnes.contextoConstruccion('landing', { activos: [] });
    const c = (await CONSTRUCTORAS_LANDING.landing!(ctx)).contenido as ContenidoLanding;
    expect(c.heroe.subtitulo).toBe('Arma tu pedido en un minuto.');
    expect(c.queHacemos.puntos.map((p) => p.titulo)).toContain('Tu pedido en un minuto');
    const visibles = JSON.stringify({ seo: c.seo, heroe: c.heroe, queHacemos: c.queHacemos, oferta: c.oferta, contacto: c.contacto });
    // La copia del mensaje sigue siendo "Copiar mi solicitud" (así concuerdan sus notas: "cópiala", "guárdala").
    expect(visibles).not.toMatch(/cotiza|solicitud/i);
  });

  it('una página de servicio sigue hablando de cotización', async () => {
    const negocio: Partial<FilaNegocio> = { slug: null, nombre: 'Plomería Ruiz', frase: 'Plomero a domicilio, fugas y calentadores', giro: 'Plomería', ciudad: 'Toluca', whatsapp: '7221234567', perfil: {} };
    const arnes = crearArnes({ carpeta: 'D-test', negocio, lecturas: {} });
    const ctx = arnes.contextoConstruccion('landing', { activos: [] });
    const c = (await CONSTRUCTORAS_LANDING.landing!(ctx)).contenido as ContenidoLanding;
    expect(c.heroe.ctaPrincipal).toBe('Pide tu cotización');
    const html = dibujarLanding(c, ctx.kit, ctx.negocio, { borrador: false });
    expect(html).toContain('<p class="ceja">Cotizador</p>');
    expect(html).toContain('Te contestamos con tu cotización.');
  });
});

describe('puntos de la página: "a tu medida" solo si de verdad hace cosas a pedido', () => {
  const hechos = (textoConfirmado: string): HechosNegocio =>
    ({ textoConfirmado, giro: '', canal: 'whatsapp', paraEmpresas: false, calificacion: null, totalResenas: null } as unknown as HechosNegocio);
  const titulos = (texto: string) => puntosHonestos(hechos(texto), 'general').map((p) => p.titulo);
  it('"atención personalizada" y "para pedidos" no prometen hacerlo según lo que pidas', () => {
    expect(titulos('Despacho contable con atención personalizada')).not.toContain('A tu medida');
    expect(titulos('Ropa para dama, WhatsApp para pedidos')).not.toContain('A tu medida');
    expect(titulos('Crecemos a medida que crecen nuestros clientes')).not.toContain('A tu medida');
  });
  it('"Primero te decimos qué necesita" solo para lo que se arregla', () => {
    expect(titulos('Servicios de fotografía para bodas')).not.toContain('Primero te decimos qué necesita');
    expect(titulos('Reparto de garrafones a domicilio')).not.toContain('Primero te decimos qué necesita');
    expect(titulos('Reparaciones generales para el hogar')).toContain('Primero te decimos qué necesita');
    expect(titulos('Servicio a tu bici y ajuste de frenos')).toContain('Primero te decimos qué necesita');
  });
  it('lo que sí es a pedido lo conserva', () => {
    expect(titulos('Playeras personalizadas')).toContain('A tu medida');
    expect(titulos('Muebles a la medida')).toContain('A tu medida');
    expect(titulos('Regalos bajo pedido')).toContain('A tu medida');
  });
});

describe('textos sin IA cuando el dueño escribe en plural o habla de sí (D4, 23:05)', () => {
  async function respaldo(nombre: string | null, frase: string) {
    const negocio: Partial<FilaNegocio> = { slug: null, nombre, frase, giro: null, cliente: 'personas', ciudad: 'Puebla', whatsapp: '2221234567', perfil: {} };
    const arnes = crearArnes({ carpeta: 'D-test', negocio, kit: kitNeutro(nombre), lecturas: {} });
    const ctx = arnes.contextoConstruccion('landing', { activos: [] });
    return (await CONSTRUCTORAS_LANDING.landing!(ctx)).contenido as ContenidoLanding;
  }

  it('no antepone "ofrecemos" a un verbo que ya está en plural', async () => {
    const despacho = await respaldo('Despacho Ruiz', 'Somos un despacho contable con atención personalizada para pymes');
    expect(despacho.queHacemos.introduccion).toMatch(/^En Despacho Ruiz somos un despacho contable/);
    expect(despacho.seo.titulo).toMatch(/^Despacho Ruiz · Despacho contable/);
    const pintura = await respaldo('Pinturas Max', 'Ofrecemos pintura de casas y oficinas');
    expect(pintura.queHacemos.introduccion).toMatch(/^En Pinturas Max ofrecemos pintura de casas/);
    expect(pintura.queHacemos.introduccion).not.toMatch(/ofrecemos ofrecemos/);
  });

  it('"Soy abogada familiar" no se vuelve "Somos abogada familiar"', async () => {
    const c = await respaldo('Lic. Andrea Solís', 'Soy abogada familiar: divorcios, pensiones alimenticias y custodia');
    expect(c.heroe.titular).toBe('Abogada familiar: divorcios, pensiones alimenticias y custodia');
    expect(c.queHacemos.introduccion).toMatch(/^Soy abogada familiar/);
    expect(JSON.stringify(c)).not.toMatch(/[Ss]omos abogada/);
    const sinNombre = await respaldo(null, 'Soy fotógrafa de bodas');
    expect(sinNombre.nombre).toBe('Fotógrafa de bodas');
  });

  it('la invitación del final ("escríbenos para pedidos") no entra al título; los arreglos florales no son reparaciones', async () => {
    const c = await respaldo('Flores Bety', 'Hacemos arreglos florales para toda ocasión, escríbenos para pedidos');
    expect(c.heroe.titular).toBe('Hacemos arreglos florales para toda ocasión');
    expect(c.queHacemos.puntos.map((p) => p.titulo)).not.toContain('Primero te decimos qué necesita');
    // Si la frase empieza con la invitación, se queda (no se borra todo).
    expect(limpiarFrase('Escríbenos para pedidos de pasteles')).toBe('Escríbenos para pedidos de pasteles');
  });
});
