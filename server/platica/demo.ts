/**
 * Demo de la Gerenta SOLA (sin servidor ni base de datos): núcleo y columna en memoria.
 * Hace de dueño: confirma las tarjetas que le parecen suyas, toca el primer botón y contesta el WhatsApp.
 * Al llamar al equipo se detiene (aquí no corren revisiones ni construcciones: no gastan).
 *
 *   npx tsx server/platica/demo.ts                                         IA simulada
 *   npx tsx --env-file=.env.local server/platica/demo.ts "Vendo tacos al pastor en Monterrey, se llama El Trompo Feliz"
 *   … demo.ts "frase" https://instagram.com/mi-negocio                      con enlaces del dueño
 *
 * Variables: DEMO_TARJETAS=no (el dueño dice "No, es otro" a todo) · DEMO_WHATSAPP="222 123 4567"
 *   DEMO_MINICHAT="marca|Mis colores son rosa pastel y café"  después del llamado, un mensaje al mini-chat de esa hormiguita
 *   DEMO_RESUMEN=1                                             después, el cierre del resumen (3 competidores con fuente)
 */
import { obtenerIA } from '../ia';
import { gastoDelProceso } from '../ia/real';
import type { ClaveRama } from '../../shared/contrato';
import type { EntornoTrabajo, Trabajo } from '../tipos';
import { turnoGerenta } from './gerenta';
import { turnoHormiga } from './hormiga';
import { crearMemoria } from './memoria';
import { cerrarResumen } from './resumen';

async function main() {
  const frase = process.argv[2] ?? 'Vendo pasteles para bodas, se llama Dulce Lupita';
  const enlaces = process.argv.slice(3);
  const ia = obtenerIA();
  const m = crearMemoria();
  const id = m.crear(frase, enlaces);
  const t0 = Date.now();
  console.log(`IA: ${ia.modo} · negocio: "${frase}"${enlaces.length ? ` · enlaces: ${enlaces.join(' ')}` : ''}\n`);

  const entorno = (): EntornoTrabajo => {
    const limite = Date.now() + 250_000;
    return { ia, limite, quedaMs: () => limite - Date.now(), bitacora: (x, d) => console.log(`   · ${x}${d ? ` ${JSON.stringify(d)}` : ''}`) };
  };
  const trabajo = (tipo: Trabajo['tipo'], hormiga: Trabajo['hormiga'] = null): Trabajo => ({ id: `t${Date.now()}`, negocioId: id, tipo, hormiga, objetivoId: null, datos: {}, intentos: 1 });
  const turno = async () => {
    const inicio = Date.now();
    await turnoGerenta(m, trabajo('gerenta'), entorno());
    return (Date.now() - inicio) / 1000;
  };
  let vistos = 0;
  const mostrar = () => {
    for (const x of m.hilo(id, 'gerenta').slice(vistos)) {
      const extra = [
        x.botones.length ? `[${x.botones.map((b) => b.texto).join(' | ')}]` : '',
        // Con petición, la pantalla pone su botón y "Dejar para después".
        x.pide ? `{pide ${x.pide.tipo}: ${x.pide.texto} · Dejar para después}` : '',
        x.tarjetas.length ? `\n${x.tarjetas.map((t) => `      ▸ ${t.tipo}: ${t.titulo} — ${t.url}${t.descripcion ? ` (${t.descripcion})` : ''}`).join('\n')}` : '',
      ].join(' ');
      console.log(`${x.autor === 'dueno' ? '   DUEÑO' : 'GERENTA'}: ${x.texto} ${extra}`);
    }
    vistos = m.hilo(id, 'gerenta').length;
  };

  let segundos = await turno();
  mostrar();
  console.log(`   (${segundos.toFixed(1)} s)`);
  // DEMO_RESPUESTAS="No tengo nada|A domicilio en Puebla|…": el dueño contesta escribiendo, en ese orden.
  const respuestas = (process.env.DEMO_RESPUESTAS ?? '').split('|').map((x) => x.trim()).filter(Boolean);
  for (let i = 0; i < 12; i++) {
    const negocio = await m.nucleo.leerNegocio(id);
    if (negocio?.etapa !== 'platica') break;
    const ultimo = m.hilo(id, 'gerenta').at(-1)!;
    if (!ultimo.tarjetas.length && respuestas.length) {
      m.dueno(id, 'gerenta', respuestas.shift()!);
    } else if (ultimo.tarjetas.length) {
      const respuesta = process.env.DEMO_TARJETAS === 'no' ? 'no' : 'si';
      for (const t of ultimo.tarjetas) m.confirmar(id, t.activoId, respuesta);
      console.log(`   DUEÑO: (${respuesta === 'si' ? 'Sí, es el mío' : 'No, es otro'} en ${ultimo.tarjetas.length} tarjeta(s))`);
    } else if (/whatsapp/i.test(ultimo.texto.slice(ultimo.texto.lastIndexOf('¿'))) && !/nada|solo uso/i.test(ultimo.texto)) {
      // Solo si la pregunta (lo que va desde el último "¿") es la del WhatsApp.
      m.dueno(id, 'gerenta', process.env.DEMO_WHATSAPP ?? 'Es el 222 123 4567');
    } else if (ultimo.botones.length) {
      m.dueno(id, 'gerenta', ultimo.botones[0].texto);
    } else {
      // Como la interfaz con "Dejar para después" de una petición.
      m.dueno(id, 'gerenta', 'Lo dejo para después.');
    }
    segundos = await turno();
    mostrar();
    console.log(`   (${segundos.toFixed(1)} s)`);
  }

  const negocio = await m.nucleo.leerNegocio(id);
  console.log(`\nEtapa: ${negocio?.etapa} · nombre: ${negocio?.nombre} · giro: ${negocio?.giro} · tipo: ${negocio?.tipo} · cliente: ${negocio?.cliente} · ciudad: ${negocio?.ciudad} · WhatsApp: ${negocio?.whatsapp}`);
  console.log(`Perfil: ${JSON.stringify(m.perfil(id))}`);
  console.log(`Activos: ${(await m.nucleo.leerActivos(id)).map((a) => `${a.tipo}(${a.confirmado}) ${a.url}`).join(' · ') || 'ninguno'}`);
  for (const d of m.decisiones ?? []) console.log(`   ${d.hormiga}: ${d.activar ? 'SÍ' : 'no'} · ${d.motivo}`);
  const gerenta = m.hilo(id, 'gerenta').filter((x) => x.autor === 'hormiga').length;
  const g = gastoDelProceso();
  console.log(`\nMensajes de la Gerenta: ${gerenta} · tiempo: ${((Date.now() - t0) / 1000).toFixed(1)} s · gasto: US$${g.dolares} (${g.llamadas} corridas, ${g.busquedas} búsquedas)`);

  if (process.env.DEMO_MINICHAT) {
    const [rama, ...resto] = process.env.DEMO_MINICHAT.split('|');
    const texto = resto.join('|') || '¿Qué me vas a entregar?';
    m.abrirTunel(id, rama as ClaveRama);
    m.dueno(id, rama as ClaveRama, texto);
    console.log(`\n— Mini-chat de ${rama} —\n   DUEÑO: ${texto}`);
    const inicio = Date.now();
    await turnoHormiga(m, trabajo('platica', rama as ClaveRama), entorno());
    for (const x of m.hilo(id, rama as ClaveRama).filter((y) => y.autor === 'hormiga')) console.log(`${rama.toUpperCase()}: ${x.texto}`);
    for (const l of m.llamadas.filter((y) => y.metodo !== 'activarHormigas')) console.log(`   → columna.${l.metodo}(${JSON.stringify(l.args.slice(1))})`);
    console.log(`   perfil: ${JSON.stringify(m.perfil(id))}`);
    console.log(`   (${((Date.now() - inicio) / 1000).toFixed(1)} s)`);
  }

  if (process.env.DEMO_RESUMEN) {
    console.log('\n— Cierre del resumen —');
    const inicio = Date.now();
    await cerrarResumen(m, trabajo('resumen'), entorno());
    const estado = await m.nucleo.leerEstado(id);
    for (const c of estado.competidores) {
      console.log(`   ${c.nombre} — ${c.descripcion} (fuente: ${c.fuenteUrl})`);
      for (const a of c.comparativa) console.log(`      ${a.aspecto}: ellos ${a.ellos} · tú ${a.tu}`);
    }
    console.log(`   CIERRE: ${estado.cierre?.texto}`);
    console.log(`   (${((Date.now() - inicio) / 1000).toFixed(1)} s)`);
  }
  if (process.env.DEMO_MINICHAT || process.env.DEMO_RESUMEN) {
    const total = gastoDelProceso();
    console.log(`\nGasto total del proceso: US$${total.dolares} (${total.llamadas} corridas, ${total.busquedas} búsquedas)`);
  }
}

void main();
