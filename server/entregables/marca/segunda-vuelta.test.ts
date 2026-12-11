/** Segunda vuelta de Marca (carril E2): tres negocios distintos, sin datos inventados y con logos de verdad distintos. */
import { describe, expect, it } from 'vitest';
import { crearArnes } from '../../arnes';
import { kitNeutro, mezclarKit } from '../../nucleo/kit';
import { contraste } from '../../render';
import type { ContextoConstruccion, KitMarca, ResultadoConstruccion } from '../../tipos';
import { CONSTRUCTORAS_MARCA } from '.';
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
});
