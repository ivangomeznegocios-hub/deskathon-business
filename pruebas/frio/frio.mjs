#!/usr/bin/env node
/**
 * PRUEBA EN FRÍO DE PUNTA A PUNTA · un solo comando.
 *
 *   node pruebas/frio/frio.mjs                 recorrido completo (con --aprobar) contra la función empaquetada,
 *                                              cada petición en un proceso nuevo, con Postgres de verdad
 *   node pruebas/frio/frio.mjs --aguante       dos negocios a la vez + un trabajo matado a la mitad (vigilante)
 *   Opciones: --limpia (vacía la base antes) · --sin-armar (reusa tmp/P/funcion) · --modo=azar (procesos
 *             que no comparten memoria, repartidos al azar, más ligero) · --minutos=25
 *
 * Necesita Postgres local (pruebas/frio/base.mjs; los binarios van SOLO en tmp/P:
 * `npm install --prefix tmp/P embedded-postgres@17.12.0-beta.19`). IA simulada: sin costo.
 * Bitácoras: tmp/P/frio.log (servidor frío) y tmp/P/recorrido-*.log. Sale con 0 si todo salió bien.
 */
import { fork, spawn, spawnSync } from 'node:child_process';
import { createWriteStream, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const AQUI = path.join(RAIZ, 'pruebas', 'frio');
const bandera = (n) => process.argv.includes(`--${n}`);
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const AGUANTE = bandera('aguante');
const PUERTO = Number(arg('puerto', 8793));
const BASE_HTTP = `http://127.0.0.1:${PUERTO}`;
const MINUTOS = Number(arg('minutos', AGUANTE ? 30 : 25));
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const inicio = Date.now();
const decir = (t) => console.log(`${String(Math.round((Date.now() - inicio) / 1000)).padStart(4)}s  ${t}`);
mkdirSync(path.join(RAIZ, 'tmp', 'P'), { recursive: true });

const { urlDeBase } = await import(pathToFileURL(path.join(AQUI, 'base.mjs')).href);
const { revisarFila } = await import(pathToFileURL(path.join(AQUI, 'revisar-fila.mjs')).href);

// 1) Postgres de verdad
const b = spawnSync(process.execPath, [path.join(AQUI, 'base.mjs'), 'iniciar'], { encoding: 'utf8' });
if (b.status !== 0) {
  console.error(b.stdout, b.stderr);
  process.exit(1);
}
if (bandera('limpia')) spawnSync(process.execPath, [path.join(AQUI, 'base.mjs'), 'vaciar'], { stdio: 'inherit' });
const DATABASE_URL = urlDeBase();
decir('Postgres listo (127.0.0.1:5544, SSL y SCRAM).');

// 2) Servidor frío
const entornoServidor = {
  ...process.env,
  DATABASE_URL,
  // En la prueba de aguante el vigilante debe actuar pronto: trabajos de 40 s → "muerto" a los 100 s.
  ...(AGUANTE ? { SEGUNDOS_TRABAJO: '40' } : {}),
};
delete entornoServidor.ANTHROPIC_API_KEY; // IA simulada siempre: sin costo
const servidor = fork(path.join(AQUI, 'servidor.mjs'), [`--puerto=${PUERTO}`, ...(bandera('sin-armar') ? ['--sin-armar'] : []), `--modo=${arg('modo', 'nuevo')}`, ...(arg('max-vivos') ? [`--max-vivos=${arg('max-vivos')}`] : [])], { env: entornoServidor, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
servidor.stdout.on('data', (d) => process.stdout.write(`      [frío] ${d}`));
servidor.stderr.on('data', (d) => process.stdout.write(`      [frío!] ${d}`));
let servidorVivo = true;
servidor.on('exit', (c) => {
  servidorVivo = false;
  if (c) decir(`el servidor frío terminó con código ${c}`);
});
const cerrarServidor = () => {
  if (servidorVivo) servidor.send('cerrar');
};
process.on('SIGINT', () => {
  cerrarServidor();
  process.exit(130);
});

async function pedir(ruta, cuerpo) {
  const r = await fetch(`${BASE_HTTP}${ruta}`, cuerpo === undefined ? undefined : { method: 'POST', body: JSON.stringify(cuerpo), headers: { 'content-type': 'text/plain' } });
  return r.json();
}
for (let i = 0; ; i++) {
  try {
    const s = await pedir('/api/salud');
    if (s.ok) {
      decir(`Función en frío lista · IA ${s.ia} · datos ${s.datos}${s.piezas?.sinCargar?.length ? ` · NO CARGARON: ${s.piezas.sinCargar.join(', ')}` : ''}`);
      break;
    }
  } catch {
    /* todavía armando */
  }
  if (!servidorVivo || i > 400) {
    console.error('El servidor frío no arrancó (ver tmp/P/frio.log).');
    process.exit(1);
  }
  await esperar(1000);
}

// 3) Recorridos
function recorrido(nombre, extra) {
  const log = path.join(RAIZ, 'tmp', 'P', `recorrido-${nombre}.log`);
  const salida = createWriteStream(log);
  const hijo = spawn(process.execPath, [path.join(RAIZ, 'node_modules', 'tsx', 'dist', 'cli.mjs'), path.join(RAIZ, 'pruebas', 'recorrido.ts'), `--base=${BASE_HTTP}`, '--aprobar', `--minutos=${MINUTOS}`, ...extra], { cwd: RAIZ, stdio: ['ignore', 'pipe', 'pipe'] });
  let id = null;
  let texto = '';
  const leer = (d) => {
    salida.write(d);
    texto += d;
    id ??= /\?n=([a-z0-9]{20,})/.exec(texto)?.[1] ?? null;
  };
  hijo.stdout.on('data', leer);
  hijo.stderr.on('data', leer);
  return new Promise((r) =>
    hijo.on('exit', (codigo) => {
      salida.end();
      const cierre = texto.slice(texto.lastIndexOf('────────── Cierre')).trim();
      r({ nombre, codigo, id, cierre, log });
    }),
  );
}

const corridas = [recorrido(AGUANTE ? 'aguante-a' : 'frio', [])];
if (AGUANTE) {
  corridas.push(recorrido('aguante-b', ['--frase=Tengo un taller mecánico en Monterrey, se llama Taller Ruiz Hermanos']));
  // El vigilante: se mata a propósito el proceso de una revisión cuando empieza a trabajar.
  await esperar(3000);
  await pedir(`/__frio/matar-trabajo?patron=${encodeURIComponent('[revisar:infraestructura]')}`, {});
  decir('Armado: el primer proceso que empiece a revisar la infraestructura muere a la mitad.');
}
decir(`Corriendo ${corridas.length} recorrido(s) en frío… (bitácoras en tmp/P/recorrido-*.log)`);
const resultados = await Promise.all(corridas);

// 4) Revisión
const estado = await pedir('/__frio/estado').catch(() => null);
cerrarServidor();
console.log('\n═════════ Resultado en frío ═════════');
let mal = 0;
for (const r of resultados) {
  console.log(`\n[${r.nombre}] ${r.codigo === 0 ? 'LLEGÓ al resumen' : 'NO llegó al resumen'} · ${r.log}`);
  console.log(r.cierre.split('\n').map((l) => `   ${l}`).join('\n'));
  if (r.codigo !== 0) mal++;
}
const ids = resultados.map((r) => r.id).filter(Boolean);
const fila = await revisarFila(DATABASE_URL, ids);
console.log('\nFila de trabajos y datos en la base:');
for (const l of fila.lineas) console.log(`   ${l}`);
for (const a of fila.avisos) console.log(`   aviso: ${a}`);
for (const g of fila.graves) console.log(`   GRAVE: ${g}`);
mal += fila.graves.length;
if (estado) {
  console.log(`\nServidor frío: ${estado.procesos} procesos para ${estado.peticiones} peticiones (${estado.internas} llamadas internas, ${estado.internasVacias ?? 0} sin trabajo que correr) · hasta ${estado.maxVivos} vivos a la vez · carga ${estado.cargaMsPromedio} ms y ${estado.memoriaMBPromedio} MB por proceso`);
  console.log(`   lo que pide el dueño: ${estado.duenoMsPromedio ?? '?'} ms en promedio, ${estado.duenoMsP95 ?? '?'} ms el 95 % · espera por un proceso libre (solo de esta máquina): ${estado.esperaMsPromedio ?? '?'} ms en promedio`);
  console.log(`   respuestas: ${JSON.stringify(estado.porEstado)} · se acabó el tiempo: ${estado.agotados} · matados a propósito: ${estado.matados} · sin poder crear proceso: ${estado.sinCrear}`);
  const choques = [...estado.escrituras.map((x) => `ESCRITURA EN DISCO: ${x}`), ...estado.mayusculas.map((x) => `MAYÚSCULAS: ${x}`), ...estado.noCargo.map((x) => `NO CARGÓ: ${x}`), ...estado.tronaron.map((x) => `TRONÓ: ${x}`)];
  for (const x of choques.slice(0, 20)) console.log(`   ${x.slice(0, 400)}`);
  mal += choques.length;
  if ((estado.porEstado['500'] ?? 0) > 0) {
    console.log(`   OJO: ${estado.porEstado['500']} respuesta(s) 500 (ver tmp/P/frio.log)`);
    mal++;
  }
  if (AGUANTE && estado.matados === 0) console.log('   OJO: no se alcanzó a matar ningún trabajo a la mitad (el vigilante no se probó en esta corrida).');
}
console.log(`\n${mal ? `✘ ${mal} problema(s).` : '✔ Todo en orden.'} Tardó ${Math.round((Date.now() - inicio) / 1000)} s.`);
await esperar(500);
process.exit(mal ? 1 : 0);
