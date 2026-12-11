import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { crearArnes } from '../../arnes';
import { mezclarKit } from '../../nucleo/kit';
import { FUENTES, contraste } from '../../render';
import type { ResultadoConstruccion } from '../../tipos';
import { CONSTRUCTORAS_MARCA } from '.';

describe('Kit de marca · Constructoras (carril E)', () => {
  const arnes = crearArnes({ carpeta: 'E/test-marca' });
  let kit = arnes.kit;
  let resPaleta: ResultadoConstruccion;
  let resTextos: ResultadoConstruccion;
  let resLogoV1: ResultadoConstruccion;
  let resLogoV2: ResultadoConstruccion;

  it('exporta las 6 constructoras esperadas de Marca', () => {
    expect(typeof CONSTRUCTORAS_MARCA.paleta).toBe('function');
    expect(typeof CONSTRUCTORAS_MARCA.textos_marca).toBe('function');
    expect(typeof CONSTRUCTORAS_MARCA.logo).toBe('function');
    expect(typeof CONSTRUCTORAS_MARCA.manual_marca).toBe('function');
    expect(typeof CONSTRUCTORAS_MARCA.pasos_registro).toBe('function');
    expect(typeof CONSTRUCTORAS_MARCA.plantillas).toBe('function');
  });

  it('paleta genera 5 colores con contraste WCAG, tipografías del catálogo y respeta instrucciones al rehacer', async () => {
    resPaleta = await CONSTRUCTORAS_MARCA.paleta!(arnes.contextoConstruccion('paleta', { kit }));
    expect(resPaleta.kit?.colores).toBeDefined();
    expect(resPaleta.kit?.tipografias).toBeDefined();
    expect(FUENTES[resPaleta.kit!.tipografias!.titulos]).toBeDefined();
    expect(FUENTES[resPaleta.kit!.tipografias!.cuerpo]).toBeDefined();
    expect(contraste(resPaleta.kit!.colores!.texto, resPaleta.kit!.colores!.fondo)).toBeGreaterThanOrEqual(7.0);
    expect(resPaleta.archivos.length).toBeGreaterThanOrEqual(1);
    expect(resPaleta.miniatura).toBeTruthy();
    expect(resPaleta.vista.some((b) => b.tipo === 'paleta')).toBe(true);
    expect(resPaleta.vista.some((b) => b.tipo === 'tipografias')).toBe(true);
    kit = mezclarKit(kit, resPaleta.kit);

    const resPaletaAzul = await CONSTRUCTORAS_MARCA.paleta!(
      arnes.contextoConstruccion('paleta', {
        kit,
        version: 2,
        instruccion: 'Quiero un tono más azul y serio',
        anterior: { numero: 1, contenido: resPaleta.contenido, comentarioDueno: 'más azul' },
      }),
    );
    expect(resPaletaAzul.kit?.colores?.primario).not.toBe(resPaleta.kit?.colores?.primario);
  }, 60_000);

  it('textos_marca entrega eslogan, descripción corta <= 150 caracteres, voz y campos copiables', async () => {
    resTextos = await CONSTRUCTORAS_MARCA.textos_marca!(arnes.contextoConstruccion('textos_marca', { kit }));
    expect(resTextos.kit?.eslogan).toBeTruthy();
    expect(resTextos.kit?.voz?.tono).toBeTruthy();
    const contenidoTextos = resTextos.contenido as { descripcionCorta: string };
    expect(contenidoTextos.descripcionCorta.length).toBeLessThanOrEqual(150);
    expect(resTextos.vista.some((b) => b.tipo === 'campos')).toBe(true);
    expect(resTextos.miniatura).toBeTruthy();
    kit = mezclarKit(kit, resTextos.kit);
  }, 60_000);

  it('logo v1 ofrece 3 conceptos (el primero respeta su logo actual) y v2 entrega color, blanco e ícono en SVG a trazos y PNG', async () => {
    resLogoV1 = await CONSTRUCTORAS_MARCA.logo!(arnes.contextoConstruccion('logo', { kit }));
    const bloqueOpciones = resLogoV1.vista.find((b) => b.tipo === 'opciones');
    expect(bloqueOpciones).toBeDefined();
    if (bloqueOpciones?.tipo === 'opciones') {
      expect(bloqueOpciones.opciones.length).toBe(3);
      expect(bloqueOpciones.elegida).toBeNull();
      // La cámara del logo del ejemplo está en amarillo: la primera propuesta respeta lo que ya tiene.
      expect(bloqueOpciones.opciones[0].titulo.toLowerCase()).toMatch(/afinado|m[aá]s limpio/);
    }

    resLogoV2 = await CONSTRUCTORAS_MARCA.logo!(
      arnes.contextoConstruccion('logo', {
        kit,
        version: 2,
        opcionElegida: 'b',
        anterior: { numero: 1, contenido: resLogoV1.contenido, comentarioDueno: null },
      }),
    );
    expect(resLogoV2.archivos.length).toBe(6);
    expect(resLogoV2.kit?.logo?.colorId).toBeTruthy();
    expect(resLogoV2.kit?.logo?.blancoId).toBeTruthy();
    expect(resLogoV2.kit?.logo?.iconoId).toBeTruthy();
    expect(resLogoV2.kit?.logo?.svg).toContain('<path');
    expect(resLogoV2.kit?.logo?.svg).not.toContain('<text');
    for (const ref of resLogoV2.archivos.filter((a) => a.mime === 'image/svg+xml')) {
      const leido = await arnes.archivos.leer(ref.id);
      const txt = new TextDecoder().decode(leido!.bytes);
      expect(txt).toContain('<svg');
      expect(txt).not.toContain('<text');
      if (!ref.nombre.includes('icono')) {
        expect(txt).toContain('<path');
      }
    }
    const galeriaLogo = resLogoV2.vista.find((b) => b.tipo === 'galeria');
    expect(galeriaLogo?.tipo).toBe('galeria');
    if (galeriaLogo?.tipo === 'galeria') {
      expect(galeriaLogo.imagenes.map((i) => i.fondo)).toEqual(['claro', 'oscuro', 'cuadros']);
    }
    kit = mezclarKit(kit, resLogoV2.kit);
  }, 60_000);

  it('manual_marca genera un PDF real de una sola página con vista previa PNG', async () => {
    const resManual = await CONSTRUCTORAS_MARCA.manual_marca!(
      arnes.contextoConstruccion('manual_marca', {
        kit,
        otros: [
          ...(resPaleta ? [{ tipo: 'paleta' as const, estado: 'listo' as const, contenido: resPaleta.contenido, publicadoUrl: null, archivos: resPaleta.archivos }] : []),
          ...(resTextos ? [{ tipo: 'textos_marca' as const, estado: 'listo' as const, contenido: resTextos.contenido, publicadoUrl: null, archivos: resTextos.archivos }] : []),
        ],
      }),
    );
    const pdfRef = resManual.archivos.find((a) => a.mime === 'application/pdf');
    expect(pdfRef).toBeDefined();
    const pdfGuardado = await arnes.archivos.leer(pdfRef!.id);
    expect(pdfGuardado).not.toBeNull();
    const doc = await PDFDocument.load(pdfGuardado!.bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(resManual.vista.some((b) => b.tipo === 'imagen')).toBe(true);
    expect(resManual.vista.some((b) => b.tipo === 'archivo')).toBe(true);
    expect(resManual.miniatura).toBeTruthy();
  }, 60_000);

  it('pasos_registro incluye enlaces oficiales del IMPI, aviso opcional y cero precios inventados', async () => {
    const resRegistro = await CONSTRUCTORAS_MARCA.pasos_registro!(arnes.contextoConstruccion('pasos_registro', { kit }));
    const pasosBloque = resRegistro.vista.find((b) => b.tipo === 'pasos');
    expect(resRegistro.vista.some((b) => b.tipo === 'aviso')).toBe(true);
    expect(pasosBloque?.tipo).toBe('pasos');
    if (pasosBloque?.tipo === 'pasos') {
      const enlaces = pasosBloque.pasos.map((p) => p.enlace?.url).filter(Boolean) as string[];
      expect(enlaces.length).toBeGreaterThanOrEqual(3);
      for (const u of enlaces) {
        expect(u).toMatch(/^https:\/\/(.*\.impi\.gob\.mx|www\.gob\.mx)\//);
      }
      expect(JSON.stringify(pasosBloque)).not.toMatch(/\$\s*\d/);
    }
    expect(resRegistro.miniatura).toBeTruthy();
  }, 60_000);

  it('plantillas (P1) genera 3 publicaciones y 2 historias en PNG con la marca', async () => {
    const resPlantillas = await CONSTRUCTORAS_MARCA.plantillas!(arnes.contextoConstruccion('plantillas', { kit }));
    expect(resPlantillas.archivos.length).toBe(5);
    expect(resPlantillas.vista.some((b) => b.tipo === 'galeria')).toBe(true);
    expect(resPlantillas.miniatura).toBeTruthy();
  }, 60_000);
});
