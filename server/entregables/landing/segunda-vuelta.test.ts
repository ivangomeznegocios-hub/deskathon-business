/**
 * Pruebas de la segunda vuelta (carril D2): lo que se corrigió después de ver las páginas
 * de los tres negocios del encargo (Dulce Lupita, Bici Clínica y Textiles Ordaz).
 */
import { describe, expect, it } from 'vitest';
import { crearArnes } from '../../arnes';
import { kitNeutro } from '../../nucleo/kit';
import type { FilaNegocio } from '../../tipos';
import { CONSTRUCTORAS_LANDING, dibujarLanding, dibujarLigaUnica, type ContenidoLanding, type ContenidoLigaUnica } from '.';
import { fechaResena } from './dibujar';
import { aNosotros, avisoDelComentario, limpiarCiudad, limpiarFrase, pareceInventado, queVendeComoNombre, tituloCorto, usuarioDeEnlace } from './textos';

const BICI: Partial<FilaNegocio> = {
  slug: 'bici-clinica',
  nombre: 'Bici Clínica',
  frase: 'Arreglo bicicletas en Puebla, se llama Bici Clínica',
  giro: 'Taller de bicicletas',
  tipo: 'fisico',
  cliente: 'personas',
  ciudad: 'Puebla',
  whatsapp: null,
  perfil: {},
};

const ORDAZ: Partial<FilaNegocio> = {
  slug: 'textiles-ordaz',
  nombre: 'Textiles Ordaz',
  frase: 'Maquila de playeras para marcas, se llama Textiles Ordaz',
  giro: 'Maquila textil',
  tipo: 'fisico',
  cliente: 'empresas',
  ciudad: null,
  whatsapp: '33 2345 6789',
  perfil: {},
};

function contextoDe(negocio: Partial<FilaNegocio>, tipo: 'landing' | 'liga_unica' = 'landing') {
  const arnes = crearArnes({ carpeta: 'D-test', negocio, kit: kitNeutro(negocio.nombre ?? 'Negocio'), lecturas: {} });
  return arnes.contextoConstruccion(tipo, { activos: [] });
}

describe('Textos honestos a partir de la frase del dueño (H-09)', () => {
  it('quita "se llama…" y pasa la frase a primera persona del plural', () => {
    expect(aNosotros(limpiarFrase('Vendo pasteles para bodas, se llama Dulce Lupita'))).toBe('Vendemos pasteles para bodas');
    expect(aNosotros(limpiarFrase('Arreglo bicicletas en Puebla, se llama Bici Clínica'))).toBe('Arreglamos bicicletas en Puebla');
    expect(limpiarFrase('Maquila de playeras para marcas, se llama Textiles Ordaz')).toBe('Maquila de playeras para marcas');
    expect(aNosotros(limpiarFrase('Mi negocio se llama La Esquina, vendo tacos al pastor'))).toBe('vendemos tacos al pastor');
    expect(aNosotros(limpiarFrase('Hago uñas acrílicas a domicilio y mi negocio se llama Nails Vale'))).toBe('Hacemos uñas acrílicas a domicilio');
  });

  it('acorta titulares largos en una frontera natural, sin dejar palabras sueltas', () => {
    const corto = tituloCorto('Fabricación y reparación de piezas metálicas en torno y fresadora CNC para maquinaria industrial');
    expect(corto).toBe('Fabricación y reparación de piezas metálicas');
    expect(tituloCorto('Pasteles para bodas')).toBe('Pasteles para bodas');
  });

  it('limpia la ciudad (H-01): nunca pone una frase entera como ciudad', () => {
    expect(limpiarCiudad('Estamos en Puebla, en la colonia La Paz')).toBe('Puebla');
    expect(limpiarCiudad('en Monterrey N.L.')).toBe('Monterrey');
    expect(limpiarCiudad('Ciudad de México')).toBe('Ciudad de México');
    expect(limpiarCiudad('cerca del centro de Toluca por el mercado juárez y la central')).toBeNull();
    expect(limpiarCiudad(null)).toBeNull();
  });

  it('detecta promesas que el dueño no dio (gratis, años, montos) salvo que estén confirmadas', () => {
    expect(pareceInventado('Envío gratis a todo México', '', false)).toBe(true);
    expect(pareceInventado('Más de 10 años de experiencia', '', false)).toBe(true);
    expect(pareceInventado('Desde $500', '', false)).toBe(true);
    expect(pareceInventado('Pasteles de 1 a 4 pisos', 'pasteles de 1 a 4 pisos', false)).toBe(false);
  });

  it('si el dueño pidió cambios y no se pudieron reescribir los textos, se lo dice (H-16)', () => {
    expect(avisoDelComentario('más formal y quita la sección de preguntas', false)).toBe(
      'De tu comentario apliqué quitar las preguntas frecuentes. Si pediste algo más en los textos, pídemelo de nuevo en un rato.',
    );
    expect(avisoDelComentario('que el título hable de bodas', false)).toMatch(/quedó casi igual/);
    expect(avisoDelComentario('que el título hable de bodas', true)).toBeNull();
    expect(avisoDelComentario(null, false)).toBeNull();
  });

  it('muestra la fecha de una reseña en palabras', () => {
    expect(fechaResena('2026-11-20')).toBe('noviembre de 2026');
  });
});

describe('Bici Clínica: nada en línea, sin WhatsApp, marca neutra', () => {
  it('arma una página clara sin inventar productos ni dejar botones rotos', async () => {
    const ctx = contextoDe(BICI);
    const res = await CONSTRUCTORAS_LANDING.landing!(ctx);
    const contenido = res.contenido as ContenidoLanding;
    const html = dibujarLanding(contenido, ctx.kit, ctx.negocio, { borrador: false });

    // H-09: el titular nunca es la frase cruda del dueño
    expect(contenido.heroe.titular).not.toMatch(/se llama/i);
    expect(contenido.heroe.titular).toMatch(/^Arreglamos bicicletas/);
    // Sin productos confirmados no hay tarjetas de productos inventadas
    expect(contenido.oferta.items).toEqual([]);
    // Cotizador: cada pregunta trae su etiqueta corta para el mensaje y nada viene preseleccionado
    expect(contenido.cotizador.campos.length).toBeGreaterThanOrEqual(2);
    expect(contenido.cotizador.campos.every((c) => (c.etiquetaCorta ?? '').length >= 2)).toBe(true);
    expect(html).not.toMatch(/<button[^>]*aria-pressed="true"/);
    // Sin WhatsApp: ni un enlace a wa.me, y el botón copia la solicitud
    expect(html).not.toContain('wa.me');
    expect(html).toContain('Copiar mi solicitud');
    // H-18: ícono de pestaña propio (sin pedir /favicon.ico)
    expect(html).toContain('<link rel="icon" href="data:image/svg+xml');
    // H-17: las fechas del mensaje se escriben en palabras
    expect(html).toContain("toLocaleDateString('es-MX'");
    // Al dueño se le avisa que falta cómo recibir mensajes
    expect(res.vista.some((b) => b.tipo === 'aviso' && b.tono === 'riesgo' && /WhatsApp/.test(b.texto))).toBe(true);
    // La ciudad aparece y no se repite en la línea de prueba
    expect(html).toContain('Puebla');
  });

  it('si la IA falla, entrega la versión armada con datos confirmados y lo dice con calma', async () => {
    const ctxBase = contextoDe(BICI);
    const ctx = {
      ...ctxBase,
      ia: {
        ...ctxBase.ia,
        async generarEstructurado(): Promise<never> {
          throw new Error('se acabó el tiempo');
        },
      },
    };
    const res = await CONSTRUCTORAS_LANDING.landing!(ctx);
    const contenido = res.contenido as ContenidoLanding;
    expect(contenido.armadoSinIA).toBe(true);
    expect(contenido.heroe.titular).toMatch(/^Arreglamos bicicletas/);
    expect(res.vista.some((b) => b.tipo === 'aviso' && b.tono === 'info' && /datos confirmados/.test(b.texto))).toBe(true);
    expect(res.vista.some((b) => b.tipo === 'sitio')).toBe(true);
  });

  it('la liga única tampoco repite la frase cruda ni inventa enlaces', async () => {
    const ctx = contextoDe(BICI, 'liga_unica');
    const res = await CONSTRUCTORAS_LANDING.liga_unica!(ctx);
    const contenido = res.contenido as ContenidoLigaUnica;
    const html = dibujarLigaUnica(contenido, ctx.kit, ctx.negocio, { borrador: true });
    expect(contenido.subtitulo).not.toMatch(/se llama/i);
    expect(contenido.enlaces.some((e) => e.url.includes('wa.me'))).toBe(false);
    expect(html).toContain('<link rel="icon" href="data:image/svg+xml');
  });
});

describe('Hallazgos del carril de pruebas (H-09, H-26, H-35)', () => {
  it('el título de Google y de la pestaña no queda en primera persona (H-09)', async () => {
    expect(queVendeComoNombre('Vendo pasteles para bodas')).toBe('Pasteles para bodas');
    expect(queVendeComoNombre('Arreglo bicicletas en Puebla')).toBe('Arreglo de bicicletas en Puebla');
    expect(queVendeComoNombre('Maquila de playeras para marcas')).toBe('Maquila de playeras para marcas');
    const ctx = contextoDe({ ...BICI, giro: 'Negocio local' });
    const contenido = (await CONSTRUCTORAS_LANDING.landing!(ctx)).contenido as ContenidoLanding;
    expect(contenido.seo.titulo).not.toMatch(/·\s*Arreglo bicicletas/);
  });

  it('sin nombre nunca dice "Tu negocio": usa lo que vende y pide el nombre (H-26)', async () => {
    const negocio: Partial<FilaNegocio> = { slug: null, nombre: null, frase: 'Vendo tamales ricos', giro: null, ciudad: 'Toluca', whatsapp: null, perfil: {} };
    const arnes = crearArnes({ carpeta: 'D-test', negocio, kit: kitNeutro(null), lecturas: {} });
    const ctx = arnes.contextoConstruccion('landing', { activos: [] });
    const res = await CONSTRUCTORAS_LANDING.landing!(ctx);
    const contenido = res.contenido as ContenidoLanding;
    const html = dibujarLanding(contenido, ctx.kit, ctx.negocio, { borrador: false });
    expect(html).not.toMatch(/Tu negocio/);
    expect(contenido.nombre).toBe('Tamales ricos');
    expect(contenido.nombreProvisional).toBe(true);
    expect(res.archivos.some((a) => /tu-negocio/.test(a.nombre))).toBe(false);
    expect(res.preguntas?.some((p) => p.pide?.texto === 'El nombre de tu negocio')).toBe(true);

    const ctxLiga = arnes.contextoConstruccion('liga_unica', { activos: [] });
    const liga = await CONSTRUCTORAS_LANDING.liga_unica!(ctxLiga);
    const htmlLiga = dibujarLigaUnica(liga.contenido as ContenidoLigaUnica, ctxLiga.kit, ctxLiga.negocio, { borrador: true });
    expect(htmlLiga).not.toMatch(/Tu negocio/);
  });

  it('una sola entrada por red y sin "precios de la página" cuando no hay precios (H-35)', async () => {
    const negocio: Partial<FilaNegocio> = { ...BICI, slug: 'cocuyos-prueba', nombre: 'Tacos Prueba' };
    const arnes = crearArnes({ carpeta: 'D-test', negocio, kit: kitNeutro('Tacos Prueba'), lecturas: {} });
    const activo = (id: string, url: string) => ({ id, tipo: 'facebook' as const, url, origen: 'dueno' as const, confirmado: 'si' as const, titulo: null, descripcion: null, imagenUrl: null });
    const ctx = arnes.contextoConstruccion('landing', {
      activos: [activo('a1', 'https://www.facebook.com/tacosprueba/'), activo('a2', 'https://www.facebook.com/Taqueria-Prueba-1543322369260267/')] as never,
    });
    const contenido = (await CONSTRUCTORAS_LANDING.landing!(ctx)).contenido as ContenidoLanding;
    expect(contenido.contacto.redes.filter((r) => r.tipo === 'facebook')).toHaveLength(1);
    expect(contenido.contacto.redes[0].usuario).toBe('tacosprueba');
    const html = dibujarLanding(contenido, ctx.kit, ctx.negocio, { borrador: false });
    expect(html).not.toContain('precios de la página');
    expect(html).not.toContain('id="cotizador-estimado"');
    expect(usuarioDeEnlace('https://www.facebook.com/Taqueria-Prueba-1543322369260267/')).toBeNull();
  });
});

describe('Textiles Ordaz: maquila para marcas (a empresas)', () => {
  it('habla a empresas, pide datos de producción y manda el cotizador por WhatsApp', async () => {
    const ctx = contextoDe(ORDAZ);
    const res = await CONSTRUCTORAS_LANDING.landing!(ctx);
    const contenido = res.contenido as ContenidoLanding;
    const html = dibujarLanding(contenido, ctx.kit, ctx.negocio, { borrador: false });

    expect(contenido.cotizador.tipo).toBe('manufactura');
    expect(contenido.heroe.titular).toBe('Maquila de playeras para marcas');
    expect(contenido.heroe.ctaPrincipal).toBe('Cotiza tu producción');
    expect(contenido.oferta.items).toEqual([]);
    // El destino del cotizador va validado (solo existe porque el WhatsApp está confirmado)
    expect(html).toContain('"destino":"https://wa.me/523323456789"');
    expect(html).toContain('id="cotizador-enviar"');
    // Sin ciudad confirmada no se inventa una
    expect(html).not.toMatch(/"addressLocality"/);
    // La paleta del giro sustituye a la neutra (no es la misma página para todos)
    expect(html).not.toContain('--marca:#1F3A5F');
  });
});
