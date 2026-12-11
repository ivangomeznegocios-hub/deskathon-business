/**
 * Servidor en tu máquina.
 *
 *   npm run dev:api                                   IA simulada, datos en memoria
 *   PUERTO_API=8783 npx tsx --env-file=.env.local server/dev.ts     con tus llaves
 *
 * Sin DATABASE_URL los datos viven en memoria (se pierden al reiniciar). Con DATOS_LOCALES=.datos/pg se
 * guardan en disco. Dueño: coordinador.
 */
import { serve } from '@hono/node-server';
import { app } from './app';
import { db } from './db';
import { iaEsSimulada } from './ia';
import { estadoDelRegistro, prepararRegistro } from './registro';

const puerto = Number(process.env.PUERTO_API ?? 8787);

const base = await db();
await prepararRegistro();
serve({ fetch: app.fetch, port: puerto, hostname: '127.0.0.1' }, () => {
  const piezas = estadoDelRegistro();
  console.log(`DeskANT · servidor en http://127.0.0.1:${puerto}`);
  console.log(`  IA: ${iaEsSimulada() ? 'simulada (sin llave)' : 'real'} · datos: ${base.tipo === 'local' ? 'en memoria' : 'Postgres'}`);
  console.log(`  Revisoras listas: ${piezas.revisoras.join(', ') || 'ninguna (provisional)'}`);
  console.log(`  Constructoras listas: ${piezas.constructoras.length} de 21 · Plática: ${piezas.platica.join(', ') || 'provisional'}`);
  if (piezas.sinCargar.length) console.log(`  OJO, no cargaron: ${piezas.sinCargar.join(', ')} (entran provisionales)`);
});
