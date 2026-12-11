import { describe, expect, it } from 'vitest';
import { KIT_DEMO } from '../arnes';
import { hayRecurso } from '../nucleo/recursos';
import type { FormatoImagen, KitMarca } from '../tipos';
import {
  DIMENSIONES_FORMATO,
  FAMILIAS_CATALOGO,
  FUENTES,
  GIROS_ARTE,
  contraste,
  motorPlantillas,
  sanearColoresKit,
  textoSobre,
} from '.';

const ES_PNG = (b: Uint8Array) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
const ES_JPEG = (b: Uint8Array) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

describe('Motor de plantillas y recursos (carril E)', () => {
  it('incluye al menos 8 plantillas documentadas y 18 familias de fuentes empaquetadas', () => {
    const lista = motorPlantillas.plantillas();
    expect(lista.length).toBeGreaterThanOrEqual(8);
    for (const p of lista) {
      expect(p.nombre.length).toBeGreaterThan(2);
      expect(p.descripcion.length).toBeGreaterThan(10);
    }

    expect(FAMILIAS_CATALOGO.length).toBe(18);
    for (const fam of FAMILIAS_CATALOGO) {
      const info = FUENTES[fam];
      expect(info).toBeDefined();
      expect(hayRecurso(`fuentes/${info.woff[400]}`)).toBe(true);
      expect(hayRecurso(`fuentes/${info.woff[700]}`)).toBe(true);
      expect(hayRecurso(`fuentes/${info.woff2[400]}`)).toBe(true);
      expect(hayRecurso(`fuentes/${info.woff2[700]}`)).toBe(true);
    }
  });

  it('garantiza contraste WCAG al sanear colores y elegir texto sobre fondo', () => {
    const saneados = sanearColoresKit({
      primario: '#D9467A',
      secundario: '#5B1A3A',
      acento: '#C9973F',
      fondo: '#888888', // fondo intermedio malo
      texto: '#999999', // texto sin contraste
    });
    expect(contraste(saneados.texto, saneados.fondo)).toBeGreaterThanOrEqual(7.0);
    expect(contraste(textoSobre('#1F3A5F', ['#FFFFFF', '#111111']), '#1F3A5F')).toBeGreaterThanOrEqual(4.5);
  });

  it('convierte SVG a PNG nítido con resvg-wasm', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="#D9467A"/></svg>';
    const png = await motorPlantillas.svgAPng(svg, 400);
    expect(ES_PNG(png)).toBe(true);
    expect(png.byteLength).toBeGreaterThan(100);
  });

  it('sirve arte del paquete para giros comunes y cae a general (JPEG <= 150 KB)', async () => {
    for (const giro of GIROS_ARTE) {
      const arte = await motorPlantillas.arteDe(giro, 0);
      expect(arte).not.toBeNull();
      expect(arte!.mime).toBe('image/jpeg');
      expect(ES_JPEG(arte!.bytes)).toBe(true);
      expect(arte!.bytes.byteLength).toBeLessThanOrEqual(150 * 1024);
    }
    const empatado = await motorPlantillas.arteDe('Pastelería artesanal de bodas en Puebla', 3);
    expect(empatado).not.toBeNull();
    const respaldo = await motorPlantillas.arteDe('Giro totalmente desconocido xyz', -2);
    expect(respaldo).not.toBeNull();
  });

  it('compone imágenes en los 5 formatos y con foto entrega JPEG por defecto', async () => {
    const arte = await motorPlantillas.arteDe('pasteleria', 0);
    const formatos: FormatoImagen[] = ['cuadrado', 'vertical', 'historia', 'horizontal', 'portada'];

    for (let i = 0; i < formatos.length; i++) {
      const formato = formatos[i];
      const conFoto = i % 2 === 0;
      const res = await motorPlantillas.componer({
        formato,
        plantilla: 'auto',
        kit: KIT_DEMO,
        etiqueta: conFoto ? 'Bodas' : 'Tip',
        titulo: 'Pasteles de ensueño con ñ y acentos áéíóú',
        texto: 'Horneados a tu medida en Puebla con entrega puntual en tu salón.',
        llamada: 'Cotiza por WhatsApp',
        foto: conFoto ? arte?.bytes : null,
        variante: i,
      });
      expect(res.ancho).toBe(DIMENSIONES_FORMATO[formato].ancho);
      expect(res.alto).toBe(DIMENSIONES_FORMATO[formato].alto);
      if (conFoto) {
        expect(res.mime).toBe('image/jpeg');
        expect(ES_JPEG(res.bytes)).toBe(true);
      } else {
        expect(res.mime).toBe('image/png');
        expect(ES_PNG(res.bytes)).toBe(true);
      }
    }
  }, 90_000);

  it('compone las 8 plantillas nombradas incluyendo logo SVG incrustado y nombres largos', async () => {
    const logoSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="80" viewBox="0 0 240 80"><rect width="80" height="80" rx="16" fill="#1F3A5F"/><circle cx="40" cy="40" r="20" fill="#F59E0B"/></svg>';
    const kitConLogo: KitMarca = {
      ...KIT_DEMO,
      nombre: 'Taller de Manufactura y Diseño Industrial San José de Puebla',
      logo: { colorId: null, blancoId: null, iconoId: null, svg: logoSvg },
    };

    for (const p of motorPlantillas.plantillas()) {
      const res = await motorPlantillas.componer({
        formato: 'cuadrado',
        plantilla: p.nombre,
        kit: kitConLogo,
        titulo: 'Prueba completa de plantilla con texto extenso y acentos en español',
        texto: 'Antes del cambio | Después de ordenar toda tu identidad digital',
        etiqueta: 'Prueba',
        llamada: 'Escríbenos hoy',
        salida: 'png',
      });
      expect(res.plantilla).toBe(p.nombre);
      expect(ES_PNG(res.bytes)).toBe(true);
      expect(res.bytes.byteLength).toBeGreaterThan(2000);
    }
  }, 90_000);

  it('generarFoto devuelve null cuando IMAGENES_IA está apagado', async () => {
    const previo = process.env.IMAGENES_IA;
    delete process.env.IMAGENES_IA;
    try {
      const res = await motorPlantillas.generarFoto({ descripcion: 'mesa cálida de pastelería', formato: 'cuadrado' });
      expect(res).toBeNull();
    } finally {
      if (previo !== undefined) process.env.IMAGENES_IA = previo;
    }
  });
});
