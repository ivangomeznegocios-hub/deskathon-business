/**
 * Demo de punta a punta del kit de marca con el arnés (carril E, segunda vuelta) con TRES negocios:
 *   dulce     → Dulce Lupita: pastelería con muchos datos (Instagram, Facebook y Google)
 *   bici      → Bici Clínica: solo nombre y frase; nada en internet, sin logo, fotos ni WhatsApp
 *   textiles  → Textiles Ordaz: maquila de playeras que le vende a empresas
 * Corre: paleta → textos_marca → logo (3 opciones → elegida) → manual_marca → pasos_registro → plantillas.
 * Deja archivos, tiempos y una página por negocio en `tmp/E2/marca/<negocio>/index.html`.
 *
 *   npx tsx server/entregables/marca/demo.ts                                (IA simulada)
 *   npx tsx server/entregables/marca/demo.ts --negocio=bici --elegir=c
 *   npx tsx --env-file=.env.local server/entregables/marca/demo.ts          (IA real, si hay llave)
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import type { ArchivoRef, BloqueVista } from '../../../shared/contrato';
import { crearArnes } from '../../arnes';
import { kitNeutro, mezclarKit } from '../../nucleo/kit';
import type { KitMarca, Lecturas, ResultadoConstruccion } from '../../tipos';
import { CONSTRUCTORAS_MARCA } from '.';

interface Caso {
  clave: 'dulce' | 'bici' | 'textiles';
  titulo: string;
  opciones: Parameters<typeof crearArnes>[0];
  /** Sin hallazgos de revisión (el arnés trae los de Dulce Lupita) y con la cámara del logo en rojo. */
  sinHallazgos?: boolean;
}

const LECTURAS_TEXTILES: Lecturas = {
  facebook: {
    red: 'facebook',
    url: 'https://www.facebook.com/textilesordaz.demo',
    usuario: 'textilesordaz.demo',
    nombre: 'Textiles Ordaz Maquila',
    descripcion: 'Maquila de playeras para marcas. Pedidos desde 100 piezas. Tel. 477 555 0101',
    seguidores: 312,
    enlace: null,
    fotoPerfilId: null,
    publicaciones: [
      { fecha: '2026-08-19', texto: 'Lote de 400 playeras cuello redondo listo para entrega.', url: 'https://www.facebook.com/textilesordaz.demo/posts/1', imagenId: null, meGusta: 9 },
    ],
    ultimaPublicacion: '2026-08-19',
    comoSeLeyo: 'lector',
    leidoEn: '2026-12-11T15:00:00.000Z',
  },
  google: {
    url: 'https://maps.google.com/?cid=111111111111demo',
    placeId: null,
    nombre: 'Textiles Ordaz',
    categoria: 'Fabricante de ropa',
    direccion: 'Blvd. Hidalgo 2210, León, Gto.',
    telefono: '477 555 0199',
    horario: null,
    descripcion: null,
    sitioWeb: null,
    calificacion: null,
    totalResenas: 0,
    fotos: 1,
    resenas: [],
    comoSeLeyo: 'lector',
    leidoEn: '2026-12-11T15:00:00.000Z',
  },
};

const CASOS: Caso[] = [
  { clave: 'dulce', titulo: 'Dulce Lupita (muchos datos)', opciones: { carpeta: 'E2/marca/dulce' } },
  {
    clave: 'bici',
    titulo: 'Bici Clínica (nada en internet)',
    sinHallazgos: true,
    opciones: {
      carpeta: 'E2/marca/bici',
      lecturas: {},
      kit: kitNeutro('Bici Clínica'),
      negocio: {
        id: 'demo-bici-clinica',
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
    },
  },
  {
    clave: 'textiles',
    titulo: 'Textiles Ordaz (le vende a empresas)',
    sinHallazgos: true,
    opciones: {
      carpeta: 'E2/marca/textiles',
      lecturas: LECTURAS_TEXTILES,
      kit: kitNeutro('Textiles Ordaz'),
      negocio: {
        id: 'demo-textiles-ordaz',
        slug: 'textiles-ordaz',
        nombre: 'Textiles Ordaz',
        frase: 'Maquila de playeras para marcas, se llama Textiles Ordaz',
        giro: 'Maquila de playeras',
        tipo: 'fisico',
        cliente: 'empresas',
        ciudad: null,
        whatsapp: null,
        perfil: { atiendeEnZona: true, queVende: 'Maquila de playeras para marcas' },
      },
    },
  },
];

function argumento(nombre: string): string | null {
  const a = process.argv.find((x) => x.startsWith(`--${nombre}=`));
  return a ? a.slice(nombre.length + 3) : null;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function dibujarBloque(b: BloqueVista, local: (u: string) => string): string {
  const img = (u: string, alt: string, extra = '') => `<img src="${esc(local(u))}" alt="${esc(alt)}" style="max-width:100%;border-radius:10px;${extra}">`;
  switch (b.tipo) {
    case 'texto':
      return `<div class="b"><h4>${esc(b.titulo ?? '')}${b.copiable ? ' <small>(copiable)</small>' : ''}</h4><p class="pre">${esc(b.texto)}</p></div>`;
    case 'aviso':
      return `<div class="b aviso ${b.tono}">${esc(b.texto)}</div>`;
    case 'imagen':
      return `<div class="b"><h4>${esc(b.titulo ?? '')}</h4>${img(b.url, b.alt, 'max-height:520px')}</div>`;
    case 'galeria':
      return `<div class="b"><h4>${esc(b.titulo ?? '')}</h4><div class="grid">${b.imagenes.map((i) => `<figure class="${i.fondo ?? ''}">${img(i.url, i.alt)}<figcaption>${esc(i.pie ?? '')}</figcaption></figure>`).join('')}</div></div>`;
    case 'opciones':
      return `<div class="b"><h4>${esc(b.pregunta)}</h4><div class="grid">${b.opciones
        .map((o) => `<figure class="${b.elegida === o.id ? 'elegida' : ''}">${o.imagenUrl ? img(o.imagenUrl, o.titulo, 'aspect-ratio:16/10;object-fit:contain;background:#fff') : ''}<figcaption><b>${esc(o.titulo)}</b><br>${esc(o.descripcion ?? '')}</figcaption></figure>`)
        .join('')}</div></div>`;
    case 'paleta':
      return `<div class="b"><h4>${esc(b.titulo ?? 'Paleta')}</h4><div class="grid">${b.colores
        .map((c) => `<figure><div style="height:70px;border-radius:10px;background:${esc(c.hex)}"></div><figcaption><b>${esc(c.nombre)}</b> ${esc(c.hex)}<br>${esc(c.uso ?? '')}</figcaption></figure>`)
        .join('')}</div></div>`;
    default:
      return `<div class="b"><h4>${esc(b.tipo)}</h4><pre>${esc(JSON.stringify(b, null, 2)).slice(0, 4000)}</pre></div>`;
  }
}

async function correrCaso(caso: Caso, elegir: 'a' | 'b' | 'c'): Promise<void> {
  const base = crearArnes({ ...caso.opciones, minutos: 4.5 });
  const arnes = {
    ...base,
    contextoConstruccion: (tipo: Parameters<typeof base.contextoConstruccion>[0], extra: Parameters<typeof base.contextoConstruccion>[1] = {}) => {
      const ctx = base.contextoConstruccion(tipo, extra);
      if (!caso.sinHallazgos) return ctx;
      const camara = { ...ctx.camara, estado: 'semaforo' as const, semaforo: 'rojo' as const, porque: 'No hay nada publicado todavía.' };
      return { ...ctx, hallazgos: [], camara, camaras: ctx.camaras.map((c) => (c.clave === camara.clave ? camara : c)) };
    },
  };
  let kit: KitMarca = arnes.kit;
  const secciones: string[] = [];
  const tiempos: string[] = [];
  const local = (url: string) => {
    const m = /^\/f\/([^/]+)\/(.+)$/.exec(url);
    return m ? `./${m[1]}-${decodeURIComponent(m[2])}` : url;
  };
  const anotar = (titulo: string, r: ResultadoConstruccion, ms: number) => {
    tiempos.push(`${titulo}: ${(ms / 1000).toFixed(1)} s`);
    console.log(`  ⏱  ${titulo}: ${(ms / 1000).toFixed(1)} s`);
    secciones.push(
      `<section><h2>${esc(titulo)} · ${esc(r.titulo ?? '')} <small>${(ms / 1000).toFixed(1)} s</small></h2>` +
        `<p class="arch">${r.archivos.map((a: ArchivoRef) => `<a href="${esc(local(a.url))}">${esc(a.nombre)}</a>`).join(' · ')}</p>` +
        r.vista.map((b) => dibujarBloque(b, local)).join('') +
        `</section>`,
    );
  };
  const correr = async (titulo: string, f: () => Promise<ResultadoConstruccion>) => {
    const t0 = Date.now();
    const r = await f();
    anotar(titulo, r, Date.now() - t0);
    return r;
  };

  console.log(`\n══ ${caso.titulo} ══`);
  const resPaleta = await correr('Paleta', () => CONSTRUCTORAS_MARCA.paleta!(arnes.contextoConstruccion('paleta', { kit })));
  kit = mezclarKit(kit, resPaleta.kit);
  const resTextos = await correr('Textos de marca', () => CONSTRUCTORAS_MARCA.textos_marca!(arnes.contextoConstruccion('textos_marca', { kit })));
  kit = mezclarKit(kit, resTextos.kit);
  const resLogoV1 = await correr('Logo · 3 propuestas', () => CONSTRUCTORAS_MARCA.logo!(arnes.contextoConstruccion('logo', { kit })));
  kit = mezclarKit(kit, resLogoV1.kit);
  const resLogo = await correr(`Logo · elegido "${elegir}"`, () =>
    CONSTRUCTORAS_MARCA.logo!(
      arnes.contextoConstruccion('logo', {
        kit,
        version: 2,
        opcionElegida: elegir,
        anterior: { numero: 1, contenido: resLogoV1.contenido, comentarioDueno: null },
      }),
    ),
  );
  kit = mezclarKit(kit, resLogo.kit);
  const otros = [
    { tipo: 'paleta' as const, estado: 'listo' as const, contenido: resPaleta.contenido, publicadoUrl: null, archivos: resPaleta.archivos },
    { tipo: 'textos_marca' as const, estado: 'listo' as const, contenido: resTextos.contenido, publicadoUrl: null, archivos: resTextos.archivos },
    { tipo: 'logo' as const, estado: 'listo' as const, contenido: resLogo.contenido, publicadoUrl: null, archivos: resLogo.archivos },
  ];
  await correr('Manual de marca', () => CONSTRUCTORAS_MARCA.manual_marca!(arnes.contextoConstruccion('manual_marca', { kit, otros })));
  await correr('Registro de marca', () => CONSTRUCTORAS_MARCA.pasos_registro!(arnes.contextoConstruccion('pasos_registro', { kit })));
  await correr('Plantillas', () => CONSTRUCTORAS_MARCA.plantillas!(arnes.contextoConstruccion('plantillas', { kit, otros })));

  const html = `<!doctype html><meta charset="utf-8"><title>${esc(caso.titulo)}</title>
<style>body{font-family:system-ui;max-width:1100px;margin:24px auto;padding:0 16px;background:#f7f2ea;color:#231f20}
section{background:#fffdf9;border:1px solid #e6d5c3;border-radius:14px;padding:16px;margin:18px 0}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}figure{margin:0}figcaption{font-size:14px;color:#555;margin-top:6px}
figure.oscuro img{background:#222}figure.cuadros img{background:repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/20px 20px}
figure.elegida{outline:3px solid #15803d;border-radius:10px}.pre{white-space:pre-wrap}.aviso{padding:10px;border-radius:10px;background:#eef6ff}.aviso.bien{background:#ecfdf3}
.arch{font-size:13px}</style>
<h1>${esc(caso.titulo)}</h1><p>${tiempos.map(esc).join(' · ')}</p>${secciones.join('')}`;
  writeFileSync(path.join(arnes.carpeta, 'index.html'), html);
  console.log(`  Página: ${path.join(arnes.carpeta, 'index.html')}`);
}

async function main() {
  const cual = argumento('negocio');
  const elegir = (argumento('elegir') ?? 'a') as 'a' | 'b' | 'c';
  for (const caso of CASOS.filter((c) => !cual || c.clave === cual)) await correrCaso(caso, elegir);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
