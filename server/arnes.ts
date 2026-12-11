/**
 * ARNÉS DE PRUEBAS · corre tu revisora o tu constructora SOLA, sin base de datos ni servidor.
 * Usa el negocio de ejemplo (shared/ejemplo.ts) y guarda todo en tmp/<carpeta>/.
 *
 *   // server/entregables/landing/demo.ts
 *   import { crearArnes } from '../../arnes';
 *   import { CONSTRUCTORAS_LANDING } from '.';
 *   const arnes = crearArnes({ carpeta: 'landing' });
 *   const resultado = await CONSTRUCTORAS_LANDING.landing!(arnes.contextoConstruccion('landing'));
 *   await arnes.guardarVista('landing', resultado);     // tmp/landing/landing.html para verla en el navegador
 *
 *   npx tsx server/entregables/landing/demo.ts                 (IA simulada)
 *   npx tsx --env-file=.env.local server/entregables/landing/demo.ts   (IA real, si ya hay llave)
 *
 * Dueño: coordinador.
 */
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { CATALOGO, RAMA_DE_ENTREGABLE, elementoDe } from '../shared/catalogo';
import type { Alerta, ArchivoRef, Camara, ClaveRama, Hallazgo, MensajeVisible, PeticionDueno, Semaforo, TipoEntregable } from '../shared/contrato';
import * as D from '../shared/ejemplo';
import { obtenerIA } from './ia';
import { validarHallazgo } from './nucleo/evidencia';
import type {
  Archivos,
  ContextoBase,
  ContextoConstruccion,
  ContextoRevision,
  FilaNegocio,
  KitMarca,
  Lecturas,
  ResultadoConstruccion,
} from './tipos';

export const KIT_DEMO: KitMarca = {
  nombre: 'Dulce Lupita',
  eslogan: 'Pasteles que cuentan tu historia',
  colores: { primario: '#D9467A', secundario: '#5B1A3A', acento: '#C9973F', fondo: '#FFF4EC', texto: '#3A1226' },
  tipografias: { titulos: 'Playfair Display', cuerpo: 'Nunito' },
  logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
  voz: { tono: 'Cercana, dulce y confiable', palabrasSi: ['a tu medida', 'hecho a mano', 'tu día'], palabrasNo: ['barato', 'oferta'] },
  estiloVisual: 'fotografía cálida',
  origen: 'propuesta',
};

export const LECTURAS_DEMO: Lecturas = {
  instagram: {
    red: 'instagram', url: 'https://www.instagram.com/dulcelupita.demo/', usuario: 'dulcelupita.demo', nombre: 'Dulce Lupita',
    descripcion: 'Pasteles personalizados en Puebla 🎂 Precios por mensaje directo. WhatsApp 222 123 4567', seguidores: 1240, enlace: null, fotoPerfilId: null,
    publicaciones: [
      { fecha: '2026-10-25', texto: 'Pastel de tres pisos para la boda de Ana y Luis 💍', url: 'https://www.instagram.com/dulcelupita.demo/p/demo1/', imagenId: null, meGusta: 84 },
      { fecha: '2026-10-11', texto: 'Mesa de postres para XV años', url: 'https://www.instagram.com/dulcelupita.demo/p/demo2/', imagenId: null, meGusta: 61 },
      { fecha: '2026-09-30', texto: 'Cupcakes de vainilla con frutos rojos', url: 'https://www.instagram.com/dulcelupita.demo/p/demo3/', imagenId: null, meGusta: 47 },
    ],
    ultimaPublicacion: '2026-10-25', comoSeLeyo: 'lector', leidoEn: D.HOY_DEMO,
  },
  facebook: {
    red: 'facebook', url: 'https://www.facebook.com/dulcelupita.demo', usuario: 'dulcelupita.demo', nombre: 'Dulce Lupita Pasteles',
    descripcion: 'Repostería fina para toda ocasión', seguidores: 860, enlace: null, fotoPerfilId: null, publicaciones: [], ultimaPublicacion: '2026-07-02',
    comoSeLeyo: 'lector', leidoEn: D.HOY_DEMO,
  },
  google: {
    url: 'https://maps.google.com/?cid=000000000000demo', placeId: null, nombre: 'Dulce Lupita Pastelería', categoria: 'Pastelería',
    direccion: 'Av. Juárez 123, Centro, Puebla, Pue.', telefono: '222 765 4321', horario: null, descripcion: null, sitioWeb: null,
    calificacion: 4.6, totalResenas: 23, fotos: 4,
    resenas: [
      { autor: 'Mariana G.', estrellas: 5, texto: 'El pastel de nuestra boda quedó precioso y riquísimo.', fecha: '2026-11-20', respondida: false, respuesta: null },
      { autor: 'Jorge R.', estrellas: 3, texto: 'Muy rico, pero llegó 40 minutos tarde al salón.', fecha: '2026-10-05', respondida: false, respuesta: null },
      { autor: 'Paty L.', estrellas: 5, texto: 'Siempre les pido para los cumpleaños de mis hijos.', fecha: '2026-08-14', respondida: true, respuesta: '¡Gracias, Paty!' },
    ],
    comoSeLeyo: 'lector', leidoEn: D.HOY_DEMO,
  },
};

export interface OpcionesArnes {
  /** Subcarpeta dentro de tmp/. Usa el nombre de tu carril para no pisar a otro. */
  carpeta?: string;
  negocio?: Partial<FilaNegocio>;
  kit?: KitMarca;
  lecturas?: Lecturas;
  /** Minutos de límite para la corrida. Por defecto 4. */
  minutos?: number;
}

export function crearArnes(o: OpcionesArnes = {}) {
  const carpeta = path.resolve('tmp', o.carpeta ?? 'arnes');
  mkdirSync(carpeta, { recursive: true });

  const guardados = new Map<string, { nombre: string; mime: string; bytes: Uint8Array }>();
  const archivos: Archivos = {
    async guardar(a) {
      const id = randomUUID().replace(/-/g, '').slice(0, 14);
      guardados.set(id, { nombre: a.nombre, mime: a.mime, bytes: a.bytes });
      writeFileSync(path.join(carpeta, `${id}-${a.nombre}`), a.bytes);
      return { id, nombre: a.nombre, mime: a.mime, peso: a.bytes.byteLength, url: `/f/${id}/${encodeURIComponent(a.nombre)}` };
    },
    async leer(id) {
      return guardados.get(id) ?? null;
    },
    async traer(url, nombre) {
      try {
        const r = await fetch(url, { signal: AbortSignal.timeout(15_000) });
        if (!r.ok) return null;
        const bytes = new Uint8Array(await r.arrayBuffer());
        const mime = r.headers.get('content-type')?.split(';')[0] ?? 'application/octet-stream';
        return await archivos.guardar({ nombre: nombre ?? (new URL(url).pathname.split('/').pop() || 'archivo'), mime, bytes, origen: 'leido', fuenteUrl: url });
      } catch {
        return null;
      }
    },
  };

  const negocio: FilaNegocio = {
    id: D.NEGOCIO_DEMO.id,
    slug: D.NEGOCIO_DEMO.slug,
    nombre: D.NEGOCIO_DEMO.nombre,
    frase: D.NEGOCIO_DEMO.frase,
    giro: D.NEGOCIO_DEMO.giro,
    tipo: D.NEGOCIO_DEMO.tipo,
    cliente: D.NEGOCIO_DEMO.cliente,
    ciudad: D.NEGOCIO_DEMO.ciudad,
    whatsapp: D.NEGOCIO_DEMO.whatsapp,
    etapa: 'trabajando',
    creadoEn: D.HOY_DEMO,
    perfil: {
      atiendeEnZona: true,
      queVende: 'Pasteles de boda y de eventos hechos a la medida',
      publico: 'Novias y familias de Puebla que organizan una boda o un evento',
      direccion: 'Av. Juárez 123, Centro, Puebla, Pue.',
      marcaRegistrada: 'no',
      productos: [
        { nombre: 'Pastel de boda', descripcion: 'De 1 a 4 pisos, decorado a mano', fuente: 'Instagram' },
        { nombre: 'Mesa de postres', descripcion: 'Para bodas y XV años', fuente: 'Instagram' },
        { nombre: 'Cupcakes', descripcion: 'Por docena', fuente: 'Instagram' },
      ],
      redesQueUsa: ['instagram', 'facebook'],
    },
    ...o.negocio,
  };
  const activos = D.ACTIVOS_DEMO.map((a) => ({ ...a, confirmado: 'si' as const }));
  const lecturas: Lecturas = o.lecturas ?? structuredClone(LECTURAS_DEMO);
  const kit = o.kit ?? KIT_DEMO;
  const limite = Date.now() + (o.minutos ?? 4) * 60_000;

  const base = (): ContextoBase => ({
    negocio,
    activos,
    ia: obtenerIA(),
    archivos,
    limite,
    quedaMs: () => Math.max(0, limite - Date.now()),
    async avance(texto, progreso) {
      console.log(`  · ${texto}${progreso != null ? ` (${Math.round(progreso * 100)} %)` : ''}`);
    },
    async guardarPerfil(parche) {
      Object.assign(negocio.perfil, parche);
    },
    lecturas,
    urlPublica: (ruta) => `http://127.0.0.1:8787${ruta}`,
    bitacora(mensaje, datos) {
      console.log(`  [bitácora] ${mensaje}`, datos ?? '');
    },
  });

  const conSemaforo = (c: Camara): Camara => {
    const r = D.REVISION_DEMO[c.clave];
    return r ? { ...c, estado: 'semaforo', semaforo: r.semaforo, porque: r.porque } : c;
  };

  function contextoRevision(hormiga: ClaveRama, extra: Partial<ContextoRevision> = {}) {
    const fuentes = new Set<string>();
    const hallazgos: Hallazgo[] = [];
    const cierres = new Map<string, { semaforo: Semaforo; porque: string; necesita?: PeticionDueno | null }>();
    const alertas: Alerta[] = [];
    const mensajes: string[] = [];
    const camaras = D.camarasDemo(hormiga);
    const ctx: ContextoRevision = {
      ...base(),
      hormiga,
      camaras,
      capturas: [],
      hilo: [],
      fuenteLeida(url) {
        fuentes.add(url);
      },
      async guardarLectura(nombre, datos) {
        (lecturas as Record<string, unknown>)[nombre] = datos;
      },
      async camaraEnTurno(camara, etiqueta) {
        console.log(`  ▸ ${camara}: ${etiqueta}`);
      },
      async guardarHallazgo(h) {
        if (!camaras.some((c) => c.clave === h.camara)) throw new Error(`La cámara "${h.camara}" no es de esta revisión. Usa: ${camaras.map((c) => c.clave).join(', ')}`);
        await validarHallazgo(h, { fuentesLeidas: fuentes, activos: ctx.activos.map((a) => a.url), archivoExiste: (id) => guardados.has(id) });
        const hallazgo: Hallazgo = {
          id: `hal-${hallazgos.length + 1}`,
          camaraId: `cam-${h.camara}`,
          resumen: h.resumen,
          detalle: h.detalle ?? null,
          semaforo: h.semaforo,
          evidencias: h.evidencias.map((e, i) => ({ id: `evi-${hallazgos.length + 1}-${i}`, tipo: e.tipo, fuente: e.fuente, url: e.url ?? null, cita: e.cita ?? null, archivoUrl: e.archivoId ? `/f/${e.archivoId}/captura` : null, tomadoEn: new Date().toISOString() })),
          creadoEn: new Date().toISOString(),
        };
        hallazgos.push(hallazgo);
        console.log(`  ✔ hallazgo [${h.semaforo}] ${h.camara}: ${h.resumen}`);
        return hallazgo;
      },
      async cerrarCamara(camara, v) {
        cierres.set(camara, v);
        console.log(`  ● ${camara} → ${v.semaforo}: ${v.porque}`);
      },
      async crearAlerta(a) {
        const alerta: Alerta = { id: `ale-${alertas.length + 1}`, tipo: a.tipo, titulo: a.titulo, texto: a.texto, fuenteUrl: a.fuenteUrl ?? null, camaraId: a.camara ? `cam-${a.camara}` : null };
        alertas.push(alerta);
        return alerta;
      },
      async decir(textoMensaje) {
        mensajes.push(textoMensaje);
        console.log(`  💬 ${textoMensaje}`);
      },
      ...extra,
    };
    return { ctx, hallazgos, cierres, alertas, mensajes, fuentes, sinCerrar: () => camaras.filter((c) => !cierres.has(c.clave)).map((c) => c.clave) };
  }

  function contextoConstruccion(tipo: TipoEntregable, extra: Partial<ContextoConstruccion> = {}): ContextoConstruccion {
    const principal = CATALOGO.find((e) => e.solucion === tipo && !e.principal);
    if (!principal) throw new Error(`No hay elemento del catálogo cuya solución sea "${tipo}".`);
    const hormiga = RAMA_DE_ENTREGABLE[tipo];
    const todas = D.camarasDemo(hormiga).map(conSemaforo);
    const camaras = todas.filter((c) => c.clave === principal.clave || elementoDe(c.clave)?.principal === principal.clave);
    const hilo: MensajeVisible[] = [];
    return {
      ...base(),
      tipo,
      hormiga,
      camara: camaras.find((c) => c.clave === principal.clave) as Camara,
      camaras,
      entregableId: `ent-${tipo}`,
      version: 1,
      hallazgos: camaras.map((c) => D.hallazgoDemo(c.clave)),
      kit,
      anterior: null,
      instruccion: null,
      opcionElegida: null,
      hilo,
      otros: [],
      ...extra,
    };
  }

  /** Deja tmp/<carpeta>/<nombre>.json y <nombre>.html para ver el resultado en el navegador. */
  async function guardarVista(nombre: string, resultado: ResultadoConstruccion): Promise<string> {
    const local = (url: string) => {
      const m = /^\/f\/([^/]+)\//.exec(url);
      const guardado = m ? guardados.get(m[1]) : null;
      return m && guardado ? `./${m[1]}-${guardado.nombre}` : url;
    };
    const conRutasLocales = JSON.parse(JSON.stringify(resultado.vista), (_k, v) => (typeof v === 'string' ? local(v) : v));
    writeFileSync(path.join(carpeta, `${nombre}.json`), JSON.stringify(resultado, (_k, v) => (v instanceof Uint8Array ? `[${v.byteLength} bytes]` : v), 2));
    const imagenes: string[] = [];
    JSON.stringify(conRutasLocales, (_k, v) => {
      if (typeof v === 'string' && /\.(png|jpe?g|svg|webp|gif)$/i.test(v)) imagenes.push(v);
      return v;
    });
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const html = `<!doctype html><meta charset="utf-8"><title>${esc(nombre)}</title>
<body style="font-family:system-ui;max-width:900px;margin:24px auto;padding:0 16px;background:#f7f2ea;color:#231f20">
<h1>${esc(resultado.titulo ?? nombre)}</h1>
<p>${resultado.archivos.length} archivo(s) descargable(s): ${resultado.archivos.map((a: ArchivoRef) => `<a href="${local(a.url)}">${esc(a.nombre)}</a>`).join(' · ')}</p>
<div style="display:flex;flex-wrap:wrap;gap:12px">${imagenes.map((u) => `<a href="${u}"><img src="${u}" style="max-width:280px;max-height:280px;border:1px solid #e6d5c3;border-radius:12px;background:#fff"></a>`).join('')}</div>
<h2>Bloques de la vista previa</h2>
<pre style="white-space:pre-wrap;background:#fffdf9;border:1px solid #e6d5c3;border-radius:12px;padding:16px">${esc(JSON.stringify(conRutasLocales, null, 2))}</pre>`;
    const destino = path.join(carpeta, `${nombre}.html`);
    writeFileSync(destino, html);
    console.log(`  Vista guardada en ${destino}`);
    return destino;
  }

  return { carpeta, archivos, negocio, activos, lecturas, kit, contextoRevision, contextoConstruccion, guardarVista };
}
