/**
 * Arnés de la vuelta de cierre (F6): primera versión y "Hazlo de nuevo" (sin pedido y con pedido) de cuatro negocios
 * muy distintos, con hoja de contacto de cada versión para MIRAR las imágenes.
 *
 *   npx tsx server/entregables/redes/demo-f6.ts                                   (IA simulada, todo)
 *   npx tsx server/entregables/redes/demo-f6.ts --negocio=huellitas --tipo=semana1
 *   npx tsx --env-file=.env.local server/entregables/redes/demo-f6.ts --negocio=dulce   (IA real; una a la vez)
 *
 * Deja tmp/F6/<negocio>/<tipo>-v<N>.json|html y tmp/F6/hojas/<negocio>-<tipo>-v<N>.png.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import jpeg from 'jpeg-js';
import type { TipoEntregable } from '../../../shared/contrato';
import { crearArnes } from '../../arnes';
import type { IA, ParteIA } from '../../ia/tipos';
import type { ContextoConstruccion, KitMarca, ResultadoConstruccion } from '../../tipos';
import { CONSTRUCTORAS_GOOGLE } from '../google';
import { CONSTRUCTORAS_PUBLICIDAD } from '../publicidad';
import { dibujarPng } from './imagenes';
import { CONSTRUCTORAS_REDES } from './index';

const TODAS = { ...CONSTRUCTORAS_REDES, ...CONSTRUCTORAS_GOOGLE, ...CONSTRUCTORAS_PUBLICIDAD };
const SIN_COMENTARIO = 'Hazlo de nuevo con otra propuesta distinta.';

/** Igual que `iaConPedido` de la orquesta (no se exporta): el pedido del dueño acompaña toda llamada a la IA. */
function iaConPedido(ia: IA, pedido: string, hayAnterior: boolean): IA {
  const nota = [
    '',
    '═══ LO QUE PIDIÓ EL DUEÑO AL REHACER (manda sobre la costumbre del giro y sobre tu propuesta de antes) ═══',
    `«${pedido}»`,
    hayAnterior
      ? 'Ya vio la versión anterior y no le convenció: NO la repitas. Esta versión debe verse claramente distinta y cumplir lo que pide.'
      : 'Cumple lo que pide.',
    'Sigue sin inventar datos (precios, teléfonos, horarios, reseñas) y sin salirte de las reglas de arriba.',
  ].join('\n');
  const conNota = (entrada: string | ParteIA[]): string | ParteIA[] => (typeof entrada === 'string' ? `${entrada}\n${nota}` : [...entrada, { tipo: 'texto', texto: nota }]);
  return {
    ...ia,
    correrAgente: (o) => ia.correrAgente({ ...o, entrada: conNota(o.entrada) }),
    generarEstructurado: (o) => ia.generarEstructurado({ ...o, entrada: conNota(o.entrada) }),
  };
}

const kit = (k: Partial<KitMarca> & Pick<KitMarca, 'nombre' | 'colores' | 'tipografias'>): KitMarca => ({
  eslogan: null,
  logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
  voz: null,
  estiloVisual: null,
  origen: 'aprobada',
  ...k,
});

const LOGO_HUELLA = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#0E7C7B"/><ellipse cx="50" cy="62" rx="17" ry="14" fill="#FF8C61"/><circle cx="30" cy="40" r="7" fill="#FF8C61"/><circle cx="43" cy="30" r="7" fill="#FF8C61"/><circle cx="57" cy="30" r="7" fill="#FF8C61"/><circle cx="70" cy="40" r="7" fill="#FF8C61"/></svg>`;

interface Caso {
  clave: string;
  /** Pedidos para las versiones 2 en adelante (null = sin comentario). */
  pedidos: (string | null)[];
  opciones: Parameters<typeof crearArnes>[0];
  fotosDeArte?: string;
}

const CASOS: Caso[] = [
  {
    clave: 'dulce',
    pedidos: [null, 'Más divertido y en tonos cafés'],
    opciones: {},
  },
  {
    clave: 'huellitas',
    pedidos: [null, 'Más elegante y más oscuro'],
    opciones: {
      lecturas: {},
      kit: kit({
        nombre: 'Huellitas Spa',
        eslogan: 'Baño, corte y apapacho para tu peludo',
        colores: { primario: '#0E7C7B', secundario: '#0B3B3A', acento: '#FF8C61', fondo: '#F4FBFA', texto: '#17312F' },
        tipografias: { titulos: 'Quicksand', cuerpo: 'Nunito' },
        logo: { colorId: null, blancoId: null, iconoId: null, svg: LOGO_HUELLA },
        voz: { tono: 'Cariñosa y juguetona', palabrasSi: ['peludo', 'apapacho'], palabrasNo: ['mascota barata'] },
        estiloVisual: 'ilustración amigable',
      }),
      negocio: {
        nombre: 'Huellitas Spa',
        frase: 'Tengo una estética canina en Guadalajara: baño, corte y uñas',
        giro: 'Estética canina',
        tipo: 'fisico',
        cliente: 'personas',
        ciudad: 'Guadalajara',
        whatsapp: '3312345678',
        perfil: { atiendeEnZona: false, queVende: 'Baño, corte de pelo y corte de uñas para perros' },
      },
    },
  },
  {
    clave: 'barberia',
    pedidos: [null, 'Sin fotos, solo ilustración, y sin el rojo'],
    fotosDeArte: 'barberia',
    opciones: {
      lecturas: {},
      kit: kit({
        nombre: 'Barbería El Güero',
        eslogan: null,
        colores: { primario: '#B3261E', secundario: '#111111', acento: '#E9B949', fondo: '#F5F1EA', texto: '#141414' },
        tipografias: { titulos: 'Oswald', cuerpo: 'Inter' },
        voz: { tono: 'Directa, de barrio y con carácter', palabrasSi: ['carnal', 'corte fino'], palabrasNo: ['caballeros distinguidos'] },
        estiloVisual: 'urbano clásico',
      }),
      negocio: {
        nombre: 'Barbería El Güero',
        frase: 'Barbería en Monterrey: corte, barba y afeitado con navaja',
        giro: 'Barbería',
        tipo: 'fisico',
        cliente: 'personas',
        ciudad: 'Monterrey',
        whatsapp: '8112345678',
        perfil: { atiendeEnZona: false, queVende: 'Corte de cabello, arreglo de barba y afeitado con navaja' },
      },
    },
  },
  {
    clave: 'contadores',
    pedidos: [null, 'Más moderno y en tonos verdes'],
    opciones: {
      lecturas: {},
      kit: kit({
        nombre: 'Ríos Contadores',
        eslogan: 'Tus impuestos en orden, sin sustos',
        colores: { primario: '#1B2A4A', secundario: '#0E1626', acento: '#C9A227', fondo: '#F7F7F4', texto: '#1B2A4A' },
        tipografias: { titulos: 'Libre Baskerville', cuerpo: 'Inter' },
        voz: { tono: 'Seria, clara y tranquila', palabrasSi: ['en orden', 'a tiempo'], palabrasNo: ['trámite engorroso'] },
        estiloVisual: 'sobrio profesional',
      }),
      negocio: {
        nombre: 'Ríos Contadores',
        frase: 'Despacho contable en la Ciudad de México para pequeñas empresas',
        giro: 'Despacho contable',
        tipo: 'mixto',
        cliente: 'empresas',
        ciudad: 'Ciudad de México',
        whatsapp: '5512345678',
        perfil: { atiendeEnZona: true, queVende: 'Contabilidad mensual, declaraciones e impuestos para pequeñas empresas' },
      },
    },
  },
];

function argumento(nombre: string): string | null {
  const a = process.argv.find((x) => x.startsWith(`--${nombre}=`));
  return a ? a.slice(nombre.length + 3) : null;
}

/** Fotos "del dueño" para probar el estilo con fotos: arte del paquete vuelto a codificar (así el motor no lo reconoce). */
async function fotosDe(carpeta: string, guardar: (b: Uint8Array) => Promise<string>): Promise<string[]> {
  const ids: string[] = [];
  for (const n of ['01', '02', '03', '04']) {
    try {
      const crudo = readFileSync(path.resolve('recursos', 'arte', carpeta, `${n}.jpg`));
      const img = jpeg.decode(crudo, { useTArray: true });
      const otra = jpeg.encode({ data: img.data, width: img.width, height: img.height }, 83);
      ids.push(await guardar(new Uint8Array(otra.data)));
    } catch {
      /* sin esa foto */
    }
  }
  return ids;
}

async function hojaDeContacto(destino: string, imagenes: { bytes: Uint8Array; mime: string }[], titulo: string): Promise<void> {
  const lado = 300;
  const cols = 4;
  const filas = Math.ceil(imagenes.length / cols);
  const W = cols * lado + (cols + 1) * 12;
  const H = filas * lado + (filas + 1) * 12 + 44;
  const celdas = imagenes.map((im) => ({
    type: 'img',
    props: { src: `data:${im.mime};base64,${Buffer.from(im.bytes).toString('base64')}`, width: lado, height: lado, style: { width: lado, height: lado, margin: 6, borderRadius: 8 } },
  }));
  const arbol = {
    type: 'div',
    props: {
      style: { display: 'flex', flexDirection: 'column', width: W, height: H, backgroundColor: '#E9E4DC', padding: 6 },
      children: [
        { type: 'div', props: { style: { display: 'flex', fontSize: 22, fontWeight: 700, color: '#222', padding: '6px 8px', height: 40 }, children: titulo } },
        { type: 'div', props: { style: { display: 'flex', flexWrap: 'wrap', width: W - 12 }, children: celdas } },
      ],
    },
  };
  const png = await dibujarPng(arbol as never, W, H);
  writeFileSync(destino, png);
}

async function correr(caso: Caso, tipo: TipoEntregable): Promise<void> {
  const carpeta = `F6/${caso.clave}`;
  const arnes = crearArnes({ ...caso.opciones, carpeta });
  const hojas = path.resolve('tmp', 'F6', 'hojas');
  mkdirSync(hojas, { recursive: true });
  if (caso.fotosDeArte) {
    const ids = await fotosDe(caso.fotosDeArte, async (b) => (await arnes.archivos.guardar({ nombre: 'foto-dueno.jpg', mime: 'image/jpeg', bytes: b, origen: 'dueno' })).id);
    arnes.negocio.perfil.fotos = ids;
  }
  const fn = TODAS[tipo];
  if (!fn) throw new Error(`No hay constructora para ${tipo}`);
  let anterior: ContextoConstruccion['anterior'] = null;
  // --pedidos="null|Más cortas y más cálidas" cambia los pedidos de las versiones 2 en adelante (null = sin comentario).
  const pedidosArg = argumento('pedidos');
  const pedidos = pedidosArg != null ? pedidosArg.split('|').map((p) => (p.trim() === 'null' ? null : p.trim())) : caso.pedidos;
  const versiones = [null as string | null | undefined, ...pedidos];
  for (let v = 1; v <= versiones.length; v++) {
    const pedido = v === 1 ? null : (versiones[v - 1] ?? SIN_COMENTARIO);
    const ctx0 = arnes.contextoConstruccion(tipo, { version: v, anterior: anterior ? { ...anterior, comentarioDueno: pedido } : null, instruccion: pedido });
    const ctx: ContextoConstruccion = pedido ? { ...ctx0, ia: iaConPedido(ctx0.ia, pedido, !!anterior) } : ctx0;
    const t0 = Date.now();
    const res: ResultadoConstruccion = await fn(ctx);
    const ms = Date.now() - t0;
    await arnes.guardarVista(`${tipo}-v${v}`, res);
    const imagenes: { bytes: Uint8Array; mime: string }[] = [];
    for (const a of res.archivos) {
      if (!/\.(png|jpe?g)$/i.test(a.nombre)) continue;
      const leido = await arnes.archivos.leer(a.id);
      if (leido) imagenes.push({ bytes: leido.bytes, mime: leido.mime });
    }
    const c = res.contenido as { estilo?: string; direccion?: { familia?: string; tono?: string | null }; composicion?: { plantilla: string; variante: number }[]; deIA?: boolean } | null;
    const resumen = `${caso.clave} · ${tipo} · v${v}${pedido ? ` · «${pedido}»` : ''} · ${c?.estilo ?? ''} · ${c?.direccion?.familia ?? ''}`;
    if (imagenes.length > 0) await hojaDeContacto(path.join(hojas, `${caso.clave}-${tipo}-v${v}.png`), imagenes.slice(0, 8), resumen);
    console.log(`${resumen} · ${ms} ms · IA ${c?.deIA ? 'sí' : 'no'} · ${(c?.composicion ?? []).map((d) => `${d.plantilla}${d.variante}`).join(' ')}`);
    const avisos = res.vista.filter((b) => b.tipo === 'aviso').map((b) => (b as { texto: string }).texto);
    if (avisos.length) console.log(`   avisos: ${avisos.join(' | ')}`);
    anterior = { numero: v, contenido: res.contenido, comentarioDueno: null };
  }
}

async function main() {
  const soloNegocio = argumento('negocio');
  const tipos = (argumento('tipo') ?? 'semana1').split(',') as TipoEntregable[];
  for (const caso of CASOS.filter((c) => !soloNegocio || soloNegocio.split(',').includes(c.clave))) {
    for (const tipo of tipos) await correr(caso, tipo);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
