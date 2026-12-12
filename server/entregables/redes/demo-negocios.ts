/**
 * Arnés del carril F con TRES negocios (segunda vuelta):
 *   dulce     → Dulce Lupita, pastelería con muchos datos (Instagram, Facebook, Google con reseñas y fotos)
 *   bici      → Bici Clínica: solo nombre y frase, sin nada en internet, sin logo, fotos ni WhatsApp
 *   textiles  → Textiles Ordaz: maquila que le vende a empresas, con Facebook y ficha de Google sin reseñas
 *
 *   npx tsx server/entregables/redes/demo-negocios.ts                       (todo, IA simulada)
 *   npx tsx server/entregables/redes/demo-negocios.ts --negocio=bici --tipos=semana1,ficha_google
 *   npx tsx --env-file=.env.local server/entregables/redes/demo-negocios.ts  (IA real, si hay llave)
 *
 * Deja todo en tmp/F2/<negocio>/ y una página `index.html` que dibuja los bloques de cada entregable.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Activo, ArchivoRef, BloqueVista, Camara, Semaforo, TipoEntregable } from '../../../shared/contrato';
import { crearArnes } from '../../arnes';
import { leerRecurso } from '../../nucleo/recursos';
import type { ContextoConstruccion, KitMarca, Lecturas, ResultadoConstruccion } from '../../tipos';
import { CONSTRUCTORAS_GOOGLE } from '../google';
import { CONSTRUCTORAS_PUBLICIDAD } from '../publicidad';
import { CONSTRUCTORAS_REDES } from './index';

const ORDEN: TipoEntregable[] = [
  'recomendacion_redes',
  'semana1',
  'perfiles_redes',
  'usuario_sugerido',
  'historias_guiones',
  'ficha_google',
  'respuestas_resenas',
  'qr_resenas',
  'tabla_correcciones',
  'busquedas_objetivo',
  'texto_asistentes',
  'seo_pagina',
  'comparativa_competencia',
  // Publicidad en tres (punto 24): `publicidad.anuncios` es solo revisión; los anuncios van en estas dos.
  'anuncios_meta',
  'anuncios_google',
];

const TODAS = { ...CONSTRUCTORAS_REDES, ...CONSTRUCTORAS_GOOGLE, ...CONSTRUCTORAS_PUBLICIDAD };

const KIT_NEUTRO = (nombre: string): KitMarca => ({
  nombre,
  eslogan: null,
  colores: { primario: '#1F3A5F', secundario: '#F3EDE4', acento: '#D97706', fondo: '#FFFDF9', texto: '#231F20' },
  tipografias: { titulos: 'Plus Jakarta Sans', cuerpo: 'Plus Jakarta Sans' },
  logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
  voz: null,
  estiloVisual: null,
  origen: 'neutra',
});

interface CasoNegocio {
  clave: 'dulce' | 'bici' | 'textiles' | 'tamales';
  titulo: string;
  opciones: Parameters<typeof crearArnes>[0];
  /** Semáforo de cada cámara (por clave). Lo que no esté queda como en el ejemplo. */
  semaforos?: Record<string, Semaforo>;
  sinActivos?: boolean;
  /** Activos confirmados propios (si no, se usan los de Dulce Lupita del arnés). */
  activos?: Activo[];
  sinHallazgos?: boolean;
  /** Fotos de prueba (del paquete de arte) que hacen de fotos leídas de Instagram. */
  fotosDePrueba?: string[];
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

const CASOS: CasoNegocio[] = [
  {
    clave: 'dulce',
    titulo: 'Dulce Lupita (muchos datos)',
    opciones: { carpeta: 'F2/dulce' },
    fotosDePrueba: ['arte/pasteleria/01.jpg', 'arte/pasteleria/02.jpg', 'arte/pasteleria/03.jpg'],
  },
  {
    clave: 'bici',
    titulo: 'Bici Clínica (nada en internet)',
    opciones: {
      carpeta: 'F2/bici',
      lecturas: {},
      kit: KIT_NEUTRO('Bici Clínica'),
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
    semaforos: {
      'redes.cuales': 'rojo', 'redes.contenido': 'rojo', 'redes.frecuencia': 'rojo', 'redes.perfiles': 'rojo', 'redes.usuario': 'gris', 'redes.historias': 'rojo',
      'visibilidad.ficha': 'rojo', 'visibilidad.resenas': 'gris', 'visibilidad.pedir_resenas': 'rojo', 'visibilidad.datos': 'gris', 'visibilidad.google': 'rojo', 'visibilidad.asistentes': 'rojo',
      'publicidad.anuncios': 'rojo',
    },
    sinActivos: true,
    sinHallazgos: true,
  },
  {
    clave: 'textiles',
    titulo: 'Textiles Ordaz (le vende a empresas)',
    opciones: {
      carpeta: 'F2/textiles',
      lecturas: LECTURAS_TEXTILES,
      kit: {
        nombre: 'Textiles Ordaz',
        eslogan: 'Tu marca, bien hecha desde la primera pieza',
        colores: { primario: '#1D3557', secundario: '#0B132B', acento: '#E4572E', fondo: '#F4F6F8', texto: '#0B132B' },
        tipografias: { titulos: 'Oswald', cuerpo: 'Inter' },
        logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
        voz: { tono: 'Profesional, claro y confiable', palabrasSi: ['a tiempo', 'por volumen', 'tu marca'], palabrasNo: ['barato', 'chafa'] },
        estiloVisual: 'industrial limpio',
        origen: 'propuesta',
      },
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
    semaforos: {
      'redes.cuales': 'amarillo', 'redes.contenido': 'rojo', 'redes.frecuencia': 'rojo', 'redes.perfiles': 'amarillo', 'redes.usuario': 'amarillo', 'redes.historias': 'rojo',
      'visibilidad.ficha': 'amarillo', 'visibilidad.resenas': 'rojo', 'visibilidad.pedir_resenas': 'rojo', 'visibilidad.datos': 'amarillo', 'visibilidad.google': 'gris', 'visibilidad.asistentes': 'rojo',
      'publicidad.anuncios': 'rojo',
    },
    activos: [
      { id: 'act-fb-to', tipo: 'facebook', url: 'https://www.facebook.com/textilesordaz.demo', origen: 'dueno', confirmado: 'si', titulo: 'Textiles Ordaz Maquila', descripcion: 'Maquila de playeras para marcas · 312 seguidores', imagenUrl: null },
      { id: 'act-maps-to', tipo: 'google_maps', url: 'https://maps.google.com/?cid=111111111111demo', origen: 'encontrado', confirmado: 'si', titulo: 'Textiles Ordaz', descripcion: 'Fabricante de ropa · León, Gto.', imagenUrl: null },
    ],
    sinHallazgos: true,
  },
  {
    // H-26: el dueño todavía no le pone nombre (así llega del servidor: sin nombre y marca "Tu negocio").
    clave: 'tamales',
    titulo: 'Tamales sin nombre (H-26)',
    opciones: {
      carpeta: 'F2/tamales',
      lecturas: {},
      kit: KIT_NEUTRO('Tu negocio'),
      negocio: {
        id: 'demo-tamales',
        slug: 'tamales',
        nombre: null,
        frase: 'Vendo tamales ricos',
        giro: null,
        tipo: null,
        cliente: null,
        ciudad: null,
        whatsapp: null,
        perfil: { queVende: 'Tamales ricos' },
      },
    },
    sinActivos: true,
    sinHallazgos: true,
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
      return `<div class="b"><h4>${esc(b.titulo ?? '')}${b.copiable ? ' <small>📋</small>' : ''}</h4><p class="pre">${esc(b.texto)}</p></div>`;
    case 'aviso':
      return `<div class="b aviso ${b.tono}">${esc(b.texto)}</div>`;
    case 'imagen':
      return `<div class="b"><h4>${esc(b.titulo ?? '')}</h4>${img(b.url, b.alt, 'max-height:420px')}</div>`;
    case 'galeria':
      return `<div class="b"><h4>${esc(b.titulo ?? '')}</h4><div class="grid">${b.imagenes.map((i) => `<figure>${img(i.url, i.alt)}<figcaption>${esc(i.pie ?? '')}</figcaption></figure>`).join('')}</div></div>`;
    case 'calendario':
      return `<div class="b"><h4>${esc(b.titulo ?? '')}</h4><table>${b.dias.map((d) => `<tr><td><b>${esc(d.dia)}</b> ${esc(d.fecha ?? '')}</td><td>${esc(d.hora ?? '')}</td><td>${esc(d.red)}</td><td>${esc(d.titulo)}</td></tr>`).join('')}</table></div>`;
    case 'publicaciones':
      return `<div class="b"><h4>${esc(b.titulo ?? '')}</h4><div class="grid">${b.publicaciones
        .map((p) => `<div class="pub">${p.imagenUrl ? img(p.imagenUrl, p.dia) : ''}<div class="meta">${esc(p.dia)} · ${esc(p.hora ?? '')} · ${esc(p.red)}</div><p class="pre">${esc(p.texto)}</p><p class="tags">${esc(p.hashtags.join(' '))}</p></div>`)
        .join('')}</div></div>`;
    case 'guion':
      return `<div class="b"><h4>🎬 ${esc(b.titulo)} <small>${esc(b.duracion ?? '')}</small></h4><table>${b.escenas.map((e) => `<tr><td><b>${esc(e.momento)}</b></td><td>${esc(e.seVe)}</td><td><i>"${esc(e.seDice)}"</i></td></tr>`).join('')}</table></div>`;
    case 'tabla':
      return `<div class="b"><h4>${esc(b.titulo ?? '')}</h4><table><tr>${b.columnas.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>${b.filas.map((f) => `<tr>${f.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>`;
    case 'pasos':
      return `<div class="b"><h4>${esc(b.titulo ?? '')}</h4><ol>${b.pasos.map((p) => `<li><b>${esc(p.titulo)}</b>${p.detalle ? `<br>${esc(p.detalle)}` : ''}${p.enlace ? `<br><a href="${esc(p.enlace.url)}">${esc(p.enlace.texto)}</a>` : ''}</li>`).join('')}</ol></div>`;
    case 'campos':
      return `<div class="b"><h4>${esc(b.titulo ?? '')}</h4>${b.campos.map((c) => `<div class="campo"><div class="et">${esc(c.etiqueta)}${c.copiable ? ' 📋' : ''}</div><div class="pre ${c.copiable ? '' : 'pend'}">${esc(c.valor)}</div></div>`).join('')}</div>`;
    case 'resenas':
      return `<div class="b"><h4>${esc(b.titulo ?? '')}</h4>${b.resenas.map((r) => `<div class="resena"><b>${esc(r.autor)}</b> ${'★'.repeat(r.estrellas ?? 0)} <small>${esc(r.fecha ?? '')}</small><p><i>${esc(r.texto)}</i></p><div class="resp">↳ ${esc(r.respuesta)}</div></div>`).join('')}</div>`;
    case 'qr':
      return `<div class="b"><h4>${esc(b.titulo ?? '')}</h4>${img(b.imagenUrl, 'QR', 'width:180px')}<p><small>${esc(b.destino)}</small></p><p class="pre">${esc(b.mensaje ?? '')}</p></div>`;
    case 'anuncio':
      return `<div class="b anuncio"><div class="meta">${esc(b.plataforma)}</div>${b.imagenUrl ? img(b.imagenUrl, b.titular, 'max-width:300px') : ''}<h4>${esc(b.titular)}</h4><p>${esc(b.texto)}</p><p><button>${esc(b.boton ?? '')}</button></p><p><small>Público: ${esc(b.publico ?? '')}<br>Presupuesto: ${esc(b.presupuesto ?? '')}</small></p></div>`;
    case 'archivo':
      return `<div class="b"><h4>${esc(b.titulo ?? '')}</h4>📄 <a href="${esc(local(b.archivo.url))}">${esc(b.archivo.nombre)}</a> (${Math.round(b.archivo.peso / 1024)} KB)</div>`;
    case 'enlace':
      return `<div class="b"><a href="${esc(b.url)}">${esc(b.texto)}</a></div>`;
    default:
      return `<div class="b"><pre>${esc(JSON.stringify(b, null, 2))}</pre></div>`;
  }
}

async function correrCaso(caso: CasoNegocio, tipos: TipoEntregable[]) {
  const arnes = crearArnes({ ...caso.opciones, minutos: 4.5 });
  const carpeta = arnes.carpeta;
  mkdirSync(carpeta, { recursive: true });
  const otros: ContextoConstruccion['otros'] = [];

  if (caso.fotosDePrueba && arnes.lecturas.instagram) {
    const pubs = arnes.lecturas.instagram.publicaciones;
    for (let i = 0; i < caso.fotosDePrueba.length && i < pubs.length; i++) {
      const bytes = leerRecurso(caso.fotosDePrueba[i]);
      const ref = await arnes.archivos.guardar({ nombre: `foto-ig-${i + 1}.jpg`, mime: 'image/jpeg', bytes, origen: 'leido' });
      pubs[i].imagenId = ref.id;
    }
  }

  const secciones: string[] = [];
  const tiempos: string[] = [];
  for (const tipo of tipos) {
    const fn = TODAS[tipo];
    if (!fn) continue;
    const extra: Partial<ContextoConstruccion> = { otros: [...otros] };
    if (caso.sinActivos) extra.activos = [];
    if (caso.activos) extra.activos = caso.activos;
    if (caso.sinHallazgos) extra.hallazgos = [];
    const ctx = arnes.contextoConstruccion(tipo, extra);
    if (caso.semaforos) {
      const conColor = (c: Camara): Camara => ({ ...c, estado: 'semaforo', semaforo: caso.semaforos?.[c.clave] ?? c.semaforo, porque: c.porque });
      ctx.camaras = ctx.camaras.map(conColor);
      ctx.camara = conColor(ctx.camara);
    }
    const t0 = Date.now();
    let res: ResultadoConstruccion;
    try {
      res = await fn(ctx);
    } catch (e) {
      console.error(`  ✖ ${caso.clave}/${tipo}:`, e);
      secciones.push(`<section><h2>✖ ${esc(tipo)}</h2><pre>${esc(String(e instanceof Error ? e.stack : e))}</pre></section>`);
      continue;
    }
    const ms = Date.now() - t0;
    tiempos.push(`${tipo}: ${(ms / 1000).toFixed(1)} s`);
    console.log(`  ✔ ${caso.clave}/${tipo} en ${(ms / 1000).toFixed(1)} s · ${res.archivos.length} archivo(s)`);
    await arnes.guardarVista(tipo, res);
    otros.push({ tipo, estado: 'listo', contenido: res.contenido, publicadoUrl: null, archivos: res.archivos });

    const local = (u: string) => {
      const m = /^\/f\/([^/]+)\/(.+)$/.exec(u);
      return m ? `./${m[1]}-${decodeURIComponent(m[2])}` : u;
    };
    const archivos = res.archivos.map((a: ArchivoRef) => `<a href="${esc(local(a.url))}">${esc(a.nombre)}</a>`).join(' · ');
    const preguntas = (res.preguntas ?? []).map((p) => `<li>${esc(p.texto)}</li>`).join('');
    secciones.push(`<section id="${tipo}"><h2>${esc(res.titulo ?? tipo)} <small>(${tipo} · ${(ms / 1000).toFixed(1)} s)</small></h2>
      ${res.miniatura ? `<img src="${esc(local(res.miniatura.url))}" style="width:192px;border-radius:8px;float:right">` : ''}
      <p class="arch">Archivos: ${archivos}</p>${preguntas ? `<p>Preguntas al dueño:</p><ul>${preguntas}</ul>` : ''}
      <div class="ficha">${res.vista.map((b) => dibujarBloque(b, local)).join('')}</div></section>`);
  }

  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(caso.titulo)}</title>
<style>
body{font-family:system-ui,sans-serif;background:#f4efe7;color:#231f20;margin:0;padding:16px;max-width:980px;margin:auto}
section{background:#fffdf9;border:1px solid #e6d5c3;border-radius:16px;padding:16px;margin:18px 0;overflow:hidden}
h2{font-size:20px;margin:0 0 8px} h4{margin:0 0 8px;font-size:15px} small{color:#7a6a5a;font-weight:400}
.b{border-top:1px dashed #e6d5c3;padding:12px 0} .pre{white-space:pre-wrap} .aviso{padding:10px 12px;border-radius:10px;background:#eef6ff}
.aviso.riesgo{background:#fff1e6} .aviso.bien{background:#ecfbef} table{border-collapse:collapse;width:100%;font-size:13px}
td,th{border:1px solid #eadccc;padding:6px;vertical-align:top;text-align:left} .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}
.pub{border:1px solid #eadccc;border-radius:12px;padding:8px;font-size:13px} .meta{font-size:12px;color:#7a6a5a;margin:6px 0}
.tags{color:#2563eb} .campo{margin:8px 0} .et{font-size:12px;color:#7a6a5a} .pend{color:#a16207;font-style:italic}
.resena{border-left:3px solid #e6d5c3;padding-left:10px;margin:10px 0} .resp{background:#f6f1ea;border-radius:8px;padding:8px}
.arch{font-size:12px} figure{margin:0} figcaption{font-size:12px;color:#7a6a5a}
</style><h1>${esc(caso.titulo)}</h1><p>${tiempos.map(esc).join(' · ')}</p>${secciones.join('\n')}`;
  writeFileSync(path.join(carpeta, 'index.html'), html);
  console.log(`  → ${path.join(carpeta, 'index.html')}`);
}

async function main() {
  const quien = argumento('negocio') ?? 'todos';
  const tipos = (argumento('tipos')?.split(',').filter(Boolean) as TipoEntregable[] | undefined) ?? ORDEN;
  const casos = CASOS.filter((c) => quien === 'todos' || quien.split(',').includes(c.clave));
  for (const caso of casos) {
    console.log(`\n=== ${caso.titulo} ===`);
    await correrCaso(caso, tipos);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
