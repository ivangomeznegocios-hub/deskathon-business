/**
 * Demo de la vuelta de cierre (carril E4): tres negocios ficticios MUY distintos, primera versión y rehechos con
 * pedidos concretos del dueño, tal como los manda la columna al rehacer (el pedido acompaña toda llamada a la IA,
 * igual que `iaConPedido` en server/orquesta/index.ts).
 *
 *   npx tsx server/entregables/marca/demo-cierre.ts --negocio=imperia --pasos=paleta,paleta2,logo,logo2
 *   npx tsx --env-file=.env.local server/entregables/marca/demo-cierre.ts --negocio=donchuy --pasos=logo
 *
 * Pasos: paleta · paleta2 (rehecha con pedido) · logo (3 propuestas) · logo2 (rehecho con pedido) · logo3 (rehecho
 * sin comentario) · elegir (elige la «a» del último logo) · textos · textos2 · manual · plantillas · registro.
 * El estado (kit y contenidos) se guarda en tmp/E4/<negocio>/estado.json para correr un paso a la vez.
 * Cada imagen sale con nombre claro en tmp/E4/<negocio>/<paso>-<archivo>.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { ArchivoRef } from '../../../shared/contrato';
import { crearArnes } from '../../arnes';
import type { IA, ParteIA } from '../../ia/tipos';
import { kitNeutro, mezclarKit } from '../../nucleo/kit';
import type { ContextoConstruccion, FilaNegocio, KitMarca, ResultadoConstruccion } from '../../tipos';
import { CONSTRUCTORAS_MARCA } from '.';

interface Caso {
  clave: string;
  negocio: Partial<FilaNegocio>;
  pedidos: Partial<Record<'paleta' | 'logo' | 'textos', string>>;
}

const CASOS: Caso[] = [
  {
    clave: 'imperia',
    negocio: {
      id: 'demo-imperia',
      slug: 'imperia',
      nombre: 'Imperia',
      frase: 'Tengo un salón de fiestas infantiles en Querétaro, se llama Imperia',
      giro: 'Salón de fiestas infantiles',
      tipo: 'fisico',
      cliente: 'personas',
      ciudad: 'Querétaro',
      whatsapp: null,
      perfil: { atiendeEnZona: true, queVende: 'Renta del salón para fiestas infantiles con brincolines y show' },
    },
    pedidos: {
      paleta: 'más alegre, con morado y turquesa',
      logo: 'quiero un castillo con forma de I',
      textos: 'más divertido, que se note que es para niños',
    },
  },
  {
    clave: 'donchuy',
    negocio: {
      id: 'demo-donchuy',
      slug: 'tacos-don-chuy',
      nombre: 'Tacos Don Chuy',
      frase: 'Vendo tacos de trompo al pastor en Monterrey, se llama Tacos Don Chuy',
      giro: 'Taquería',
      tipo: 'fisico',
      cliente: 'personas',
      ciudad: 'Monterrey',
      whatsapp: null,
      perfil: { atiendeEnZona: true, queVende: 'Tacos al pastor de trompo, gringas y aguas frescas' },
    },
    pedidos: {
      paleta: 'más oscura y elegante',
      logo: 'que salga un trompo de pastor, en rojo y amarillo',
      textos: 'más norteño, más directo',
    },
  },
  {
    clave: 'mieles',
    negocio: {
      id: 'demo-mieles',
      slug: 'mieles-la-reina',
      nombre: 'Mieles La Reina',
      frase: 'Vendo miel de abeja de mis colmenas en Oaxaca, se llama Mieles La Reina',
      giro: 'Venta de miel de abeja',
      tipo: 'fisico',
      cliente: 'personas',
      ciudad: 'Oaxaca',
      whatsapp: null,
      perfil: { atiendeEnZona: true, queVende: 'Miel de abeja pura de colmenas propias, en frascos' },
    },
    pedidos: {
      paleta: 'nada de amarillo chillón, algo más natural y elegante',
      logo: 'más sencillo, solo una abeja con corona',
      textos: 'más elegante',
    },
  },
];

function argumento(nombre: string): string | null {
  const a = process.argv.find((x) => x.startsWith(`--${nombre}=`));
  return a ? a.slice(nombre.length + 3) : null;
}

/** Igual que `iaConPedido` de la columna: al rehacer, el pedido va en TODA llamada a la IA. */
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

interface Estado {
  kit: KitMarca;
  contenidos: Record<string, { numero: number; contenido: unknown; archivos: ArchivoRef[] }>;
}

async function correrCaso(caso: Caso, pasos: string[]): Promise<void> {
  const carpeta = `E4/${caso.clave}`;
  const arnes = crearArnes({ carpeta, minutos: 4.5, lecturas: {}, kit: kitNeutro(caso.negocio.nombre ?? 'Tu negocio'), negocio: caso.negocio });
  const archivoEstado = path.join(arnes.carpeta, 'estado.json');
  const estado: Estado = existsSync(archivoEstado) ? JSON.parse(readFileSync(archivoEstado, 'utf8')) : { kit: arnes.kit, contenidos: {} };
  const sinHallazgos = (ctx: ContextoConstruccion): ContextoConstruccion => {
    const camara = { ...ctx.camara, estado: 'semaforo' as const, semaforo: 'rojo' as const, porque: 'No hay nada publicado todavía.' };
    return { ...ctx, hallazgos: [], camara, camaras: ctx.camaras.map((c) => (c.clave === camara.clave ? camara : c)) };
  };
  const otros = (): ContextoConstruccion['otros'] =>
    (['paleta', 'textos_marca', 'logo'] as const)
      .filter((t) => estado.contenidos[t])
      .map((t) => ({ tipo: t, estado: 'listo' as const, contenido: estado.contenidos[t].contenido, publicadoUrl: null, archivos: estado.contenidos[t].archivos }));

  const guardarConNombre = async (paso: string, r: ResultadoConstruccion) => {
    const ids = new Set<string>();
    JSON.stringify(r, (_k, v) => {
      if (typeof v === 'string') {
        const m = /^\/f\/([^/]+)\//.exec(v);
        if (m) ids.add(m[1]);
      }
      return v;
    });
    for (const a of r.archivos) ids.add(a.id);
    if (r.miniatura) ids.add(r.miniatura.id);
    for (const id of ids) {
      const g = await arnes.archivos.leer(id);
      if (g) writeFileSync(path.join(arnes.carpeta, `${paso}-${g.nombre}`), g.bytes);
    }
    writeFileSync(path.join(arnes.carpeta, `${paso}.json`), JSON.stringify({ titulo: r.titulo, contenido: r.contenido, kit: r.kit, vista: r.vista }, null, 2));
  };

  const construir = async (paso: string, tipo: 'paleta' | 'logo' | 'textos_marca' | 'manual_marca' | 'plantillas' | 'pasos_registro', instruccion: string | null, opcion: string | null = null) => {
    const previo = estado.contenidos[tipo] ?? null;
    let ctx = sinHallazgos(
      arnes.contextoConstruccion(tipo, {
        kit: estado.kit,
        otros: otros(),
        version: previo ? previo.numero + 1 : 1,
        anterior: previo && (instruccion || opcion) ? { numero: previo.numero, contenido: previo.contenido, comentarioDueno: instruccion } : null,
        instruccion,
        opcionElegida: opcion,
      }),
    );
    if (instruccion) ctx = { ...ctx, ia: iaConPedido(ctx.ia, instruccion, !!previo) };
    console.log(`\n── ${caso.clave} · ${paso}${instruccion ? ` · «${instruccion}»` : ''}`);
    const t0 = Date.now();
    const r = await CONSTRUCTORAS_MARCA[tipo]!(ctx);
    console.log(`  ⏱ ${((Date.now() - t0) / 1000).toFixed(1)} s · ${r.titulo ?? ''}`);
    estado.kit = mezclarKit(estado.kit, r.kit);
    estado.contenidos[tipo] = { numero: ctx.version, contenido: r.contenido, archivos: r.archivos };
    await guardarConNombre(paso, r);
    writeFileSync(archivoEstado, JSON.stringify(estado, null, 2));
    return r;
  };

  for (const paso of pasos) {
    if (paso === 'paleta') await construir('paleta', 'paleta', null);
    else if (paso === 'paleta2') await construir('paleta2', 'paleta', caso.pedidos.paleta ?? 'Hazlo de nuevo con otra propuesta distinta.');
    else if (paso === 'paleta3') await construir('paleta3', 'paleta', 'Hazlo de nuevo con otra propuesta distinta.');
    else if (paso === 'logo') await construir('logo', 'logo', null);
    else if (paso === 'logo2') await construir('logo2', 'logo', caso.pedidos.logo ?? 'Hazlo de nuevo con otra propuesta distinta.');
    else if (paso === 'logo3') await construir('logo3', 'logo', 'Hazlo de nuevo con otra propuesta distinta.');
    else if (paso === 'elegir') await construir('elegido', 'logo', null, argumento('elegir') ?? 'a');
    else if (paso === 'textos') await construir('textos', 'textos_marca', null);
    else if (paso === 'textos2') await construir('textos2', 'textos_marca', caso.pedidos.textos ?? 'Hazlo de nuevo con otra propuesta distinta.');
    else if (paso === 'textos3') await construir('textos3', 'textos_marca', 'Hazlo de nuevo con otra propuesta distinta.');
    else if (paso === 'manual') await construir('manual', 'manual_marca', null);
    else if (paso === 'plantillas') await construir('plantillas', 'plantillas', null);
    else if (paso === 'registro') await construir('registro', 'pasos_registro', null);
    else console.log(`Paso desconocido: ${paso}`);
  }
  console.log(`\nKit: ${JSON.stringify({ colores: estado.kit.colores, tipografias: estado.kit.tipografias, eslogan: estado.kit.eslogan })}`);
}

async function main() {
  const cual = argumento('negocio');
  const pasos = (argumento('pasos') ?? 'paleta,logo').split(',').map((p) => p.trim()).filter(Boolean);
  for (const caso of CASOS.filter((c) => !cual || c.clave === cual)) await correrCaso(caso, pasos);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
