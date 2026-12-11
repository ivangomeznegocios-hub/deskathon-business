#!/usr/bin/env node
/**
 * Revisa en la base (Postgres de verdad) cómo quedó cada negocio después de un recorrido:
 *   - trabajos atorados (pendientes o corriendo al final), fallidos o reintentados;
 *   - dos trabajos del mismo carril corriendo a la vez (no debe pasar nunca);
 *   - eventos con huecos o una foto (estado) que no coincide con su último evento;
 *   - datos cruzados entre negocios (archivos, publicaciones, nombres de otro negocio en la foto);
 *   - versiones de más (una solución construida dos veces sin que el dueño lo pidiera).
 *
 *   node pruebas/frio/revisar-fila.mjs [DATABASE_URL] [id …]
 * Lo usa pruebas/frio/frio.mjs. Sale con 1 si encontró algo grave.
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export async function revisarFila(url, ids = null) {
  const { Client } = createRequire(path.join(RAIZ, 'package.json'))('pg');
  const c = new Client({ connectionString: url });
  await c.connect();
  const graves = [];
  const avisos = [];
  const lineas = [];
  try {
    const negocios = (await c.query("SELECT id, slug, estado, (estado->>'ultimoEvento')::int AS ultimo FROM negocio ORDER BY creado")).rows.filter((n) => !ids || ids.includes(n.id));
    const nombres = new Map(negocios.map((n) => [n.id, n.estado.negocio.nombre]));
    for (const n of negocios) {
      const e = n.estado;
      const nombre = e.negocio.nombre ?? '(sin nombre)';
      const t = (await c.query('SELECT * FROM trabajo WHERE negocio_id = $1 ORDER BY creado', [n.id])).rows;
      const porEstado = {};
      for (const x of t) porEstado[x.estado] = (porEstado[x.estado] ?? 0) + 1;
      lineas.push(`· ${nombre} (${n.id}) · etapa ${e.negocio.etapa} · resumen ${e.cierre ? 'sí' : 'no'} · ${t.length} trabajos ${JSON.stringify(porEstado)}`);

      const vivos = t.filter((x) => x.estado === 'pendiente' || x.estado === 'corriendo');
      if (vivos.length) graves.push(`${nombre}: ${vivos.length} trabajo(s) atorado(s): ${vivos.map((x) => `${x.carril} ${x.estado}`).join(', ')}`);
      for (const x of t.filter((x) => x.estado === 'fallo')) graves.push(`${nombre}: trabajo fallido ${x.carril}: ${String(x.error).slice(0, 160)}`);
      const reintentos = t.filter((x) => Number(x.intentos) > 1);
      if (reintentos.length) lineas.push(`    reintentados: ${reintentos.map((x) => `${x.carril} (intentos ${x.intentos}, último error: ${String(x.error ?? '—').slice(0, 60)})`).join('; ')}`);
      const aMedias = t.filter((x) => /a medias/i.test(String(x.error ?? '')) || Number(x.intentos) > 1);
      if (aMedias.length) lineas.push(`    rescatados por el vigilante o reintentados: ${aMedias.length}`);

      for (let i = 0; i < t.length; i++) {
        for (let k = i + 1; k < t.length; k++) {
          const a = t[i];
          const b = t[k];
          if (a.carril !== b.carril || a.tomado == null || b.tomado == null) continue;
          if (a.tomado < (b.terminado ?? Infinity) && b.tomado < (a.terminado ?? Infinity)) graves.push(`${nombre}: dos trabajos del carril ${a.carril} corrieron a la vez (${a.id}, ${b.id})`);
        }
      }

      const ev = (await c.query('SELECT count(*)::int AS n, max(id) AS m, min(id) AS p FROM evento WHERE negocio_id = $1', [n.id])).rows[0];
      if (ev.n !== Number(ev.m) || Number(ev.p) !== 1 || Number(ev.m) !== Number(n.ultimo)) graves.push(`${nombre}: eventos con huecos o desfasados (n ${ev.n}, del ${ev.p} al ${ev.m}, foto en ${n.ultimo})`);

      // Archivos que la foto menciona: deben ser de este negocio.
      const ids = new Set();
      const juntar = (v) => {
        if (typeof v === 'string') for (const m of v.matchAll(/\/f\/([a-z0-9]{8,})\//g)) ids.add(m[1]);
        else if (v && typeof v === 'object') for (const x of Object.values(v)) juntar(x);
      };
      juntar(e);
      if (ids.size) {
        const ajenos = (await c.query('SELECT id, negocio_id FROM archivo WHERE id = ANY($1::text[]) AND negocio_id <> $2', [[...ids], n.id])).rows;
        for (const a of ajenos) graves.push(`${nombre}: muestra el archivo ${a.id}, que es de otro negocio (${a.negocio_id})`);
        const faltan = [...ids].length - (await c.query('SELECT count(*)::int AS n FROM archivo WHERE id = ANY($1::text[])', [[...ids]])).rows[0].n;
        if (faltan > 0) graves.push(`${nombre}: ${faltan} archivo(s) mencionados que no existen en la base`);
      }
      // Nombres de los otros negocios dentro de esta foto.
      const texto = JSON.stringify(e).toLowerCase();
      for (const [otro, suNombre] of nombres) {
        if (otro === n.id || !suNombre || suNombre.length < 5) continue;
        if (texto.includes(suNombre.toLowerCase()) && !(nombre ?? '').toLowerCase().includes(suNombre.toLowerCase())) graves.push(`${nombre}: su foto menciona a otro negocio ("${suNombre}")`);
      }
      // Publicaciones: cada liga apunta a este negocio.
      const pubs = (await c.query('SELECT slug, tipo, negocio_id FROM publicado WHERE negocio_id = $1 OR slug = $2', [n.id, n.slug ?? '—'])).rows;
      for (const p of pubs) if (p.negocio_id !== n.id || (n.slug && p.slug !== n.slug)) graves.push(`${nombre}: publicación cruzada ${p.tipo} /${p.slug} → ${p.negocio_id}`);
      // Versiones: sin "hazlo de nuevo", cada solución debe tener una sola.
      const versiones = (await c.query('SELECT tipo, count(*)::int AS n FROM version WHERE negocio_id = $1 GROUP BY tipo HAVING count(*) > 1', [n.id])).rows;
      const rehechas = new Set((await c.query("SELECT DISTINCT entregable_id FROM aprobacion WHERE negocio_id = $1 AND accion IN ('hazlo_de_nuevo', 'elegir')", [n.id])).rows.map((r) => r.entregable_id));
      for (const v of versiones) {
        const ent = e.entregables.find((x) => x.tipo === v.tipo);
        if (!ent || !rehechas.has(ent.id)) avisos.push(`${nombre}: "${v.tipo}" quedó con ${v.n} versiones sin que el dueño pidiera rehacerla`);
      }
      const vacias = t.filter((x) => x.tipo === 'construir' && x.estado === 'hecho').length - e.entregables.filter((x) => x.version > 0).length;
      if (vacias > 0) lineas.push(`    construcciones que no hicieron nada (ya estaba hecha): ${vacias}`);
      const atoradas = e.camaras.filter((x) => x.estado === 'revisando' || x.estado === 'construyendo' || x.estado === 'por_revisar');
      if (atoradas.length) graves.push(`${nombre}: cámaras a medias al final: ${atoradas.map((x) => `${x.clave}=${x.estado}`).join(', ')}`);
    }
  } finally {
    await c.end();
  }
  return { graves, avisos, lineas };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { urlDeBase } = await import(pathToFileURL(path.join(RAIZ, 'pruebas', 'frio', 'base.mjs')).href);
  const url = process.argv[2]?.startsWith('postgres') ? process.argv[2] : process.env.DATABASE_URL || urlDeBase();
  const ids = process.argv.slice(2).filter((a) => !a.startsWith('postgres'));
  const r = await revisarFila(url, ids.length ? ids : null);
  for (const l of r.lineas) console.log(l);
  for (const a of r.avisos) console.log(`  aviso: ${a}`);
  for (const g of r.graves) console.log(`  GRAVE: ${g}`);
  console.log(r.graves.length ? `\n${r.graves.length} problema(s) grave(s).` : '\nSin problemas graves en la fila ni en los datos.');
  process.exit(r.graves.length ? 1 : 0);
}
