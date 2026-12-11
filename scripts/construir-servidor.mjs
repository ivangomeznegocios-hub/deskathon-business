#!/usr/bin/env node
/**
 * Empaqueta el servidor en UN solo archivo (dist-servidor/api.cjs), listo para una función de Vercel.
 *   npm run build:servidor
 * Lo usa también scripts/construir-vercel.mjs. Si el código de algún carril no compila, aquí truena.
 */
import { mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Empaqueta server/vercel.ts en `salida` (un .cjs). Devuelve el peso en bytes. */
export async function empaquetarServidor(salida) {
  mkdirSync(path.dirname(salida), { recursive: true });
  await build({
    absWorkingDir: RAIZ,
    entryPoints: ['server/vercel.ts'],
    outfile: salida,
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'cjs',
    // pg-native y pg-cloudflare son opcionales de `pg`; PGlite solo se usa en tu máquina (sin DATABASE_URL).
    external: ['pg-native', 'pg-cloudflare', '@electric-sql/pglite'],
    // Algunas bibliotecas preguntan por import.meta.url; en un .cjs se les da la ruta del propio archivo.
    define: { 'import.meta.url': '__urlDelArchivo' },
    banner: {
      js: [
        "const __urlDelArchivo = require('node:url').pathToFileURL(__filename).href;",
        // Los archivos de apoyo (fuentes, arte, wasm) viajan junto a este archivo, en ./recursos.
        "process.env.RAIZ_RECURSOS = process.env.RAIZ_RECURSOS || require('node:path').join(__dirname, 'recursos');",
      ].join('\n'),
    },
    legalComments: 'none',
    minify: false,
    sourcemap: false,
    logLevel: 'warning',
    logOverride: { 'empty-import-meta': 'silent' },
  });
  return statSync(salida).size;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const salida = path.join(RAIZ, 'dist-servidor', 'api.cjs');
  const peso = await empaquetarServidor(salida);
  console.log(`Servidor empaquetado: dist-servidor/api.cjs (${(peso / 1024 / 1024).toFixed(1)} MB)`);
}
