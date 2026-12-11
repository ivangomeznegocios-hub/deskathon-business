/**
 * Demo visual del motor de plantillas (carril E).
 * Genera una imagen por cada plantilla y formato en `tmp/E/render/` + `galeria.html`.
 *
 *   npx tsx server/render/demo.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { KIT_DEMO } from '../arnes';
import type { FormatoImagen, KitMarca } from '../tipos';
import { LISTA_PLANTILLAS, motorPlantillas } from '.';

const KIT_OSCURO: KitMarca = {
  nombre: 'Taller Industrial San José y Hermanos',
  eslogan: 'Precisión en acero y manufactura a la medida',
  colores: { primario: '#1E293B', secundario: '#0F172A', acento: '#F59E0B', fondo: '#F8FAFC', texto: '#0F172A' },
  tipografias: { titulos: 'Oswald', cuerpo: 'Inter' },
  logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
  voz: { tono: 'Firme y claro', palabrasSi: ['precisión', 'garantía'], palabrasNo: ['barato'] },
  estiloVisual: 'industrial',
  origen: 'propuesta',
};

async function main() {
  const destino = path.resolve('tmp', 'E', 'render');
  mkdirSync(destino, { recursive: true });

  const artePastel = await motorPlantillas.arteDe('pastelería de bodas', 0);
  const arteTaller = await motorPlantillas.arteDe('taller de manufactura', 1);

  const tarjetas: { archivo: string; titulo: string; detalle: string }[] = [];

  // 1) Todas las 8 plantillas en cuadrado (1080x1080)
  const muestras: Record<string, { titulo: string; texto: string; etiqueta: string; llamada: string; foto?: Uint8Array | null }> = {
    foto_franja: {
      titulo: 'Pasteles de boda que se recuerdan toda la vida',
      texto: 'Horneados a tu medida en Puebla con decoración a mano e ingredientes naturales.',
      etiqueta: 'Bodas 2026',
      llamada: 'Cotiza por WhatsApp',
      foto: artePastel?.bytes,
    },
    foto_marco: {
      titulo: 'Decoración artesanal en cada detalle',
      texto: 'Flores naturales, sabores de temporada y entrega directa en tu salón.',
      etiqueta: 'Hecho a mano',
      llamada: 'Ver catálogo',
      foto: artePastel?.bytes,
    },
    cita: {
      titulo: 'El pastel fue lo más comentado de la boda y llegó puntualísimo al salón.',
      texto: 'Mariana G. · Boda en Puebla',
      etiqueta: 'Testimonio',
      llamada: '',
    },
    tip: {
      titulo: '¿Cuántos pisos necesitas según tus invitados?',
      texto: 'Para 50 invitados recomendamos 2 pisos; para 100 invitados, 3 pisos con mesa de postres para que nadie se quede sin probar.',
      etiqueta: 'Tip de boda',
      llamada: 'Pide tu guía',
    },
    promocion: {
      titulo: 'Aparta tu fecha de primavera hoy mismo',
      texto: 'Tenemos pocos lugares para febrero y marzo. Agenda tu degustación sin compromiso.',
      etiqueta: 'Agenda abierta',
      llamada: 'Apartar por WhatsApp',
      foto: artePastel?.bytes,
    },
    antes_despues: {
      titulo: 'De tu idea a la mesa principal',
      texto: 'Un boceto sencillo con tus colores favoritos | Un pastel de tres pisos que roba miradas en tu evento',
      etiqueta: 'Antes y después',
      llamada: 'Cuéntanos tu idea',
      foto: artePastel?.bytes,
    },
    fecha_horario: {
      titulo: 'Degustaciones todos los sábados de 11:00 a 16:00',
      texto: 'Visítanos en Av. Juárez 123, Centro, Puebla. Confirma tu lugar por WhatsApp.',
      etiqueta: 'Horarios',
      llamada: 'Agendar visita',
    },
    tipografia: {
      titulo: 'Cada celebración merece un sabor inolvidable',
      texto: 'Pasteles personalizados para bodas, XV años y momentos en familia en Puebla.',
      etiqueta: 'Dulce Lupita',
      llamada: 'Escríbenos hoy',
    },
  };

  for (let i = 0; i < LISTA_PLANTILLAS.length; i++) {
    const pl = LISTA_PLANTILLAS[i];
    const m = muestras[pl.nombre];
    const res = await motorPlantillas.componer({
      formato: 'cuadrado',
      plantilla: pl.nombre,
      kit: KIT_DEMO,
      titulo: m.titulo,
      texto: m.texto,
      etiqueta: m.etiqueta,
      llamada: m.llamada,
      foto: m.foto,
      variante: i,
    });
    const ext = res.mime === 'image/jpeg' ? 'jpg' : 'png';
    const nombre = `01-plantilla-${pl.nombre}.${ext}`;
    writeFileSync(path.join(destino, nombre), res.bytes);
    tarjetas.push({
      archivo: nombre,
      titulo: `Plantilla: ${pl.nombre}`,
      detalle: `${res.ancho}×${res.alto} · ${Math.round(res.bytes.byteLength / 1024)} KB · ${res.mime}`,
    });
  }

  // 2) Todos los 5 formatos + prueba con kit oscuro y nombre largo con acentos y ñ
  const formatos: FormatoImagen[] = ['cuadrado', 'vertical', 'historia', 'horizontal', 'portada'];
  for (let i = 0; i < formatos.length; i++) {
    const formato = formatos[i];
    const esOscuro = i % 2 === 1;
    const res = await motorPlantillas.componer({
      formato,
      plantilla: 'auto',
      kit: esOscuro ? KIT_OSCURO : KIT_DEMO,
      titulo: esOscuro
        ? 'Diseño y maquila de piezas de precisión para tu negocio en México'
        : 'Pasteles de ensueño para bodas y quinceañeras en Puebla',
      texto: esOscuro
        ? 'Entregas puntuales con acabado profesional en acero, aluminio y corte láser.'
        : 'Pide tu cotización sin costo y elige tus sabores favoritos con asesoría personal.',
      etiqueta: esOscuro ? 'Manufactura' : 'Nuevo menú',
      llamada: 'Cotiza por WhatsApp',
      foto: esOscuro ? arteTaller?.bytes : artePastel?.bytes,
      variante: i + 1,
    });
    const ext = res.mime === 'image/jpeg' ? 'jpg' : 'png';
    const nombre = `02-formato-${formato}.${ext}`;
    writeFileSync(path.join(destino, nombre), res.bytes);
    tarjetas.push({
      archivo: nombre,
      titulo: `Formato: ${formato} (${res.plantilla})`,
      detalle: `${res.ancho}×${res.alto} · ${Math.round(res.bytes.byteLength / 1024)} KB · ${esOscuro ? 'Kit oscuro' : 'Kit claro'}`,
    });
  }

  const html = `<!doctype html><meta charset="utf-8"><title>Demo motor de plantillas · Carril E</title>
<body style="font-family:system-ui;background:#f5efe6;color:#231f20;max-width:1280px;margin:24px auto;padding:0 20px">
<h1>Motor de plantillas · Demo (${tarjetas.length} imágenes)</h1>
<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:20px">
${tarjetas
  .map(
    (t) => `<figure style="margin:0;background:#fff;border-radius:14px;padding:12px;border:1px solid #e6d5c3">
  <img src="./${t.archivo}" style="width:100%;height:auto;border-radius:10px;display:block;background:#eee"/>
  <figcaption style="margin-top:10px"><strong>${t.titulo}</strong><br><small style="color:#666">${t.detalle}</small></figcaption>
</figure>`,
  )
  .join('\n')}
</div></body>`;

  const htmlPath = path.join(destino, 'galeria.html');
  writeFileSync(htmlPath, html);
  console.log(`Listo: ${tarjetas.length} imágenes en ${destino}`);
  console.log(`Galería: ${htmlPath}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
