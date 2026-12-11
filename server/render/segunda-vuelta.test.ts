/** Pruebas de la segunda vuelta del motor (carril E2): texto que cabe, piezas que se separan, giros, arte y logos. */
import { describe, expect, it } from 'vitest';
import { reconocerArte, obtenerArteDe } from './arte';
import { giroDe, giroSeguroDe } from './giros';
import { ICONOS, NOMBRES_ICONOS, iconoSvg } from './iconos';
import { logoAMono, separarAntesDespues, separarHorario, separarPasos } from './lienzo';
import { ajustarTexto, medirTexto } from './texto';
import { motorPlantillas } from '.';
import { KIT_DEMO } from '../arnes';
import { dibujarLogo } from '../entregables/marca/dibujoLogo';

describe('Texto que siempre cabe', () => {
  it('ajusta títulos largos sin pasarse del ancho ni del alto', () => {
    const casos = [
      'Pasteles de boda, XV años y eventos con decoración a mano en Puebla y alrededores',
      'Arreglamos tu bici',
      'Maquila de playeras para marcas que necesitan cumplir con sus clientes a tiempo',
      'Supercalifragilísticoespialidoso',
    ];
    for (const familia of ['Playfair Display', 'Oswald', 'Montserrat', 'Bebas Neue']) {
      for (const t of casos) {
        const aj = ajustarTexto(t, { familia, peso: 700, anchoMax: 600, altoMax: 320, tamMax: 120, tamMin: 30, interlineado: 1.08, maxLineas: 5 });
        expect(aj.ancho).toBeLessThanOrEqual(600 + 0.5);
        expect(aj.alto).toBeLessThanOrEqual(320 + 0.5);
        for (const linea of aj.lineas) expect(medirTexto(linea, familia, 700, aj.tamano)).toBeLessThanOrEqual(600 + 0.5);
      }
    }
  });

  it('no deja una palabrita sola en el último renglón si se puede evitar', () => {
    const aj = ajustarTexto('Te esperamos', { familia: 'Playfair Display', peso: 700, anchoMax: 420, altoMax: 400, tamMax: 140, tamMin: 40, interlineado: 1.05, maxLineas: 4 });
    expect(aj.lineas.length).toBe(1);
  });
});

describe('Piezas que se separan solas', () => {
  it('separa pasos numerados en renglones', () => {
    expect(separarPasos('1. Escríbenos 2. Elige 3. Recoge')).toEqual(['Escríbenos', 'Elige', 'Recoge']);
    expect(separarPasos('1. Mándanos mensaje\n2. Cuéntanos qué le pasa a tu bici\n3. Te confirmamos los detalles')?.length).toBe(3);
    expect(separarPasos('Un párrafo normal sin pasos.')).toBeNull();
  });

  it('separa antes y después con flecha o barra', () => {
    expect(separarAntesDespues('Llega tu idea → Sale tu pedido')).toEqual(['Llega tu idea', 'Sale tu pedido']);
    expect(separarAntesDespues('Antes del cambio | Después de ordenar')).toEqual(['Antes del cambio', 'Después de ordenar']);
  });

  it('lee horarios de verdad y no confunde una dirección con un horario', () => {
    expect(separarHorario('Lunes a viernes de 9:00 a 19:00 · Sábado de 10:00 a 14:00')).toEqual([
      ['Lunes a viernes', '9:00 a 19:00'],
      ['Sábado', '10:00 a 14:00'],
    ]);
    expect(separarHorario('Lunes a viernes 9:00 a 19:00 · Domingo cerrado').at(-1)).toEqual(['Domingo', 'Cerrado']);
    const direccion = separarHorario('Av. Juárez 123, Centro, Puebla, Pue.');
    expect(direccion.length).toBe(1);
    expect(direccion[0][1]).toBe('');
  });
});

describe('Giros, íconos y arte', () => {
  it('reconoce el giro de los tres negocios de prueba', () => {
    expect(giroDe('Pastelería para bodas y eventos').clave).toBe('pasteleria');
    expect(giroDe('Arreglo bicicletas en Puebla, se llama Bici Clínica').clave).toBe('bicicletas');
    expect(giroDe('Maquila de playeras para marcas').clave).toBe('textil');
    expect(giroSeguroDe('algo que no existe xyz')).toBeNull();
  });

  it('todos los íconos se dibujan y sus cortes son reales', () => {
    expect(NOMBRES_ICONOS.length).toBeGreaterThanOrEqual(40);
    for (const n of NOMBRES_ICONOS) {
      const svg = iconoSvg(n, { a: '#C8471B', b: '#F2B33D' });
      expect(svg).toContain('<');
      expect(svg).not.toContain('{A}');
      expect(svg).not.toContain('{B}');
      expect(ICONOS[n].dibujo.length).toBeGreaterThan(10);
    }
  });

  it('el arte del paquete se reconoce para redibujarlo con los colores de la marca', async () => {
    const arte = await obtenerArteDe('bicicletas', 1);
    expect(arte).not.toBeNull();
    const conocido = reconocerArte(arte!.bytes);
    expect(conocido?.giro).toBe('bicicletas');
    expect(reconocerArte(new Uint8Array([1, 2, 3]))).toBeNull();
  });
});

describe('Logos', () => {
  const colores = { primario: '#C8471B', secundario: '#16324A', acento: '#F2B33D', fondo: '#F5F3EF', texto: '#15202B' };
  it('dibuja las tres formas con letras a trazos, marca de logo y versión en blanco', () => {
    for (const disposicion of ['emblema', 'horizontal', 'sello'] as const) {
      const s = dibujarLogo({ nombre: 'Bici Clínica', subtitulo: 'Bicicletas · Puebla', disposicion, icono: 'bici', fuenteNombre: 'Oswald', fuenteApoyo: 'Inter', mayusculas: false, colores });
      for (const v of [s.color, s.blanco, s.icono]) {
        expect(v.startsWith('<svg')).toBe(true);
        expect(v).not.toContain('<text');
      }
      expect(s.color).toContain('data-deskant="logo"');
      expect(s.blanco).toContain('#FFFFFF');
      expect(s.blanco).not.toContain(colores.primario);
    }
  });

  it('pasa un logo a una sola tinta respetando los huecos', () => {
    const s = dibujarLogo({ nombre: 'Textiles Ordaz', subtitulo: null, disposicion: 'horizontal', icono: 'playera', fuenteNombre: 'Montserrat', fuenteApoyo: 'Inter', mayusculas: false, colores });
    const mono = logoAMono(s.color, '#FFFFFF', '#16324A');
    expect(mono).toContain('#16324A');
    expect(mono).not.toContain(colores.primario);
  });

  it('el motor dibuja la firma con el logo nuevo en todas las plantillas', async () => {
    const s = dibujarLogo({ nombre: 'Dulce Lupita', subtitulo: 'Pastelería · Puebla', disposicion: 'emblema', icono: 'pastel_pisos', fuenteNombre: 'Playfair Display', fuenteApoyo: 'Nunito', mayusculas: false, colores: KIT_DEMO.colores });
    const kit = { ...KIT_DEMO, logo: { ...KIT_DEMO.logo, svg: s.color } };
    for (const p of motorPlantillas.plantillas()) {
      const r = await motorPlantillas.componer({ formato: 'vertical', plantilla: p.nombre, kit, titulo: 'Pasteles que cuentan tu historia', texto: '1. Escríbenos 2. Elige 3. Recoge', etiqueta: 'Prueba', llamada: 'Escríbenos', variante: 1, salida: 'png' });
      expect(r.ancho).toBe(1080);
      expect(r.alto).toBe(1350);
    }
  }, 90_000);
});
