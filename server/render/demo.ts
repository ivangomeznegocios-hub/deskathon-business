/**
 * Demo visual del motor de plantillas (carril E).
 * Tres negocios (pastelería con datos, taller de bicis sin nada en línea y maquila B2B): las 8
 * plantillas en cuadrado y una muestra de los otros formatos, con y sin foto. Deja todo en
 * `tmp/E/render/` con `galeria.html`.
 *
 *   npx tsx server/render/demo.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { KIT_DEMO } from '../arnes';
import type { FormatoImagen, KitMarca } from '../tipos';
import { LISTA_PLANTILLAS, motorPlantillas } from '.';

export const KIT_BICI: KitMarca = {
  nombre: 'Bici Clínica',
  eslogan: 'Tu bici, como nueva',
  colores: { primario: '#C8471B', secundario: '#16324A', acento: '#F2B33D', fondo: '#F5F3EF', texto: '#15202B' },
  tipografias: { titulos: 'Oswald', cuerpo: 'Inter' },
  logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
  voz: null,
  estiloVisual: 'taller de bicicletas',
  origen: 'propuesta',
};

export const KIT_ORDAZ: KitMarca = {
  nombre: 'Textiles Ordaz',
  eslogan: 'Maquila de playeras para marcas',
  colores: { primario: '#2E3A8C', secundario: '#161C3D', acento: '#E8794A', fondo: '#F6F4EF', texto: '#161A2E' },
  tipografias: { titulos: 'Montserrat', cuerpo: 'Inter' },
  logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
  voz: null,
  estiloVisual: 'maquila textil',
  origen: 'propuesta',
};

type Muestra = { titulo: string; texto: string; etiqueta: string; llamada: string };

const MUESTRAS: Record<string, Record<string, Muestra>> = {
  lupita: {
    foto_franja: { titulo: 'Pasteles que se vuelven recuerdo', texto: 'Hechos a mano en Puebla, con el sabor que tú elijas.', etiqueta: 'Bodas y XV años', llamada: 'Cotiza por WhatsApp' },
    foto_marco: { titulo: 'Cupcakes de vainilla con frutos rojos', texto: 'Perfectos para tu mesa de postres.', etiqueta: 'De lo más pedido', llamada: 'Pide los tuyos' },
    cita: { titulo: 'El pastel fue lo más comentado de la boda y llegó puntual al salón.', texto: 'Mariana G., en Google', etiqueta: 'Lo que dicen', llamada: '' },
    tip: { titulo: 'Cómo pedir tu pastel', texto: '1. Escríbenos con tu fecha 2. Elige sabor y decoración 3. Recógelo o te lo llevamos', etiqueta: 'Fácil', llamada: 'Escríbenos' },
    promocion: { titulo: 'Aparta tu fecha con calma', texto: 'Platiquemos tu idea y armamos juntos tu pastel.', etiqueta: 'Agenda abierta', llamada: 'Escríbenos' },
    antes_despues: { titulo: 'De tu idea a la mesa', texto: 'Nos cuentas cómo lo imaginas → Lo hacemos a mano para tu día', etiqueta: 'Así trabajamos', llamada: '' },
    fecha_horario: { titulo: 'Cuándo encontrarnos', texto: 'Lunes a viernes de 10:00 a 19:00 · Sábado de 10:00 a 15:00', etiqueta: 'Horario', llamada: 'Escríbenos' },
    tipografia: { titulo: 'Pasteles que cuentan tu historia', texto: 'Bodas, XV años y momentos en familia, en Puebla.', etiqueta: 'Dulce Lupita', llamada: 'Escríbenos hoy' },
  },
  bici: {
    foto_franja: { titulo: 'Tu bici lista para rodar otra vez', texto: 'Ajuste, frenos y cambios, con calma y bien hechos.', etiqueta: 'Servicio completo', llamada: 'Escríbenos' },
    foto_marco: { titulo: 'Afinación de frenos y cambios', texto: 'Te decimos qué necesita antes de tocarla.', etiqueta: 'Lo más pedido', llamada: 'Pregunta' },
    cita: { titulo: 'Me explicaron todo y mi bici quedó como nueva.', texto: 'Cliente de Bici Clínica', etiqueta: 'Lo que dicen', llamada: '' },
    tip: { titulo: 'Revisa esto antes de rodar', texto: '1. Presión de llantas 2. Frenos firmes 3. Cadena limpia y con aceite', etiqueta: 'Consejo útil', llamada: 'Pregúntanos' },
    promocion: { titulo: 'Trae tu bici esta semana', texto: 'La revisamos y te decimos qué necesita.', etiqueta: 'Esta semana', llamada: 'Escríbenos' },
    antes_despues: { titulo: 'Así trabajamos', texto: 'Nos cuentas qué le pasa a tu bici → Te la entregamos ajustada y probada', etiqueta: 'Proceso', llamada: '' },
    fecha_horario: { titulo: 'Te esperamos en el taller', texto: 'Escríbenos para acordar cuándo traer tu bici.', etiqueta: 'Visítanos', llamada: '' },
    tipografia: { titulo: 'Arreglamos bicis en Puebla', texto: 'Ajustes, frenos, cambios y llantas.', etiqueta: 'Bici Clínica', llamada: 'Escríbenos' },
  },
  ordaz: {
    foto_franja: { titulo: 'Maquila de playeras para tu marca', texto: 'Producción por lote, con muestra antes de arrancar.', etiqueta: 'Para marcas', llamada: 'Cotiza tu lote' },
    foto_marco: { titulo: 'Tu diseño, en playeras listas para vender', texto: 'Cortamos, cosemos y empacamos.', etiqueta: 'Maquila completa', llamada: 'Pide información' },
    cita: { titulo: 'Cumplieron el lote en tiempo y con la calidad de la muestra.', texto: 'Marca cliente', etiqueta: 'Lo que dicen', llamada: '' },
    tip: { titulo: 'Qué tener listo para cotizar', texto: '1. Cantidad por talla 2. Tipo de tela 3. Fecha de entrega', etiqueta: 'Para marcas', llamada: 'Cotiza' },
    promocion: { titulo: 'Agenda tu siguiente lote', texto: 'Platícanos tu proyecto y te decimos tiempos.', etiqueta: 'Agenda abierta', llamada: 'Escríbenos' },
    antes_despues: { titulo: 'De la muestra al lote', texto: 'Apruebas una muestra → Producimos todo tu lote igual', etiqueta: 'Proceso', llamada: '' },
    fecha_horario: { titulo: 'Atención a marcas', texto: 'Lunes a viernes de 9:00 a 18:00', etiqueta: 'Horario', llamada: 'Escríbenos' },
    tipografia: { titulo: 'Hacemos las playeras de tu marca', texto: 'Maquila textil para marcas mexicanas.', etiqueta: 'Textiles Ordaz', llamada: 'Cotiza' },
  },
};

const KITS: Record<string, KitMarca> = { lupita: KIT_DEMO, bici: KIT_BICI, ordaz: KIT_ORDAZ };

async function main() {
  const destino = path.resolve('tmp', 'E', 'render');
  mkdirSync(destino, { recursive: true });
  const tarjetas: { archivo: string; titulo: string; detalle: string }[] = [];
  const formatosExtra: FormatoImagen[] = ['vertical', 'historia', 'horizontal', 'portada'];
  let total = 0;
  let piezas = 0;

  for (const [clave, kit] of Object.entries(KITS)) {
    const arte = clave === 'lupita' ? await motorPlantillas.arteDe('pastelería', 1) : null;
    for (let i = 0; i < LISTA_PLANTILLAS.length; i++) {
      const pl = LISTA_PLANTILLAS[i];
      const m = MUESTRAS[clave][pl.nombre];
      const formatos: FormatoImagen[] = ['cuadrado', ...(i < 3 ? [formatosExtra[(i + Object.keys(KITS).indexOf(clave)) % 4]] : [])];
      for (const formato of formatos) {
        const t0 = Date.now();
        const res = await motorPlantillas.componer({ formato, plantilla: pl.nombre, kit, ...m, foto: arte?.bytes ?? null, fotoMime: arte?.mime, variante: i });
        total += Date.now() - t0;
        piezas++;
        const ext = res.mime === 'image/jpeg' ? 'jpg' : 'png';
        const nombre = `${clave}-${pl.nombre}-${formato}.${ext}`;
        writeFileSync(path.join(destino, nombre), res.bytes);
        tarjetas.push({ archivo: nombre, titulo: `${kit.nombre} · ${pl.nombre} · ${formato}`, detalle: `${res.ancho}×${res.alto} · ${Math.round(res.bytes.byteLength / 1024)} KB` });
      }
    }
  }

  const html = `<!doctype html><meta charset="utf-8"><title>Motor de plantillas · Carril E</title>
<body style="font-family:system-ui;background:#ece8e2;color:#231f20;max-width:1400px;margin:24px auto;padding:0 20px">
<h1>Motor de plantillas (${tarjetas.length} imágenes)</h1>
<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:18px">
${tarjetas.map((t) => `<figure style="margin:0;background:#fff;border-radius:12px;padding:10px"><img src="./${t.archivo}" style="width:100%;height:auto;border-radius:8px;display:block"/><figcaption style="margin-top:8px"><strong>${t.titulo}</strong><br><small style="color:#666">${t.detalle}</small></figcaption></figure>`).join('\n')}
</div></body>`;
  writeFileSync(path.join(destino, 'galeria.html'), html);
  console.log(`Listo: ${tarjetas.length} imágenes en ${destino} · ${Math.round(total / piezas)} ms por pieza en promedio`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
