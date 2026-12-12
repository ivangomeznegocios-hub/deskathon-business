#!/usr/bin/env node
/**
 * ARRANCAR · corre la copia congelada de «Probar en mi compu» (y la prepara si todavía no hay ninguna).
 * Lo llaman los lanzadores de la raíz («Probar en mi compu.cmd», «Probar desde mi celular.cmd»).
 *
 *   node scripts/local/arrancar.mjs              en esta compu: http://127.0.0.1:8800 y abre el navegador
 *   node scripts/local/arrancar.mjs --celular    además, desde el celular en el mismo Wi‑Fi
 *   node scripts/local/arrancar.mjs --nube       en un servicio de la nube (respaldo, ver docs/respaldo.md):
 *                                                0.0.0.0, puerto de PORT, llaves del ambiente, sin navegador
 *
 * Usa las llaves de .env.local (IA de verdad), pero NUNCA su DATABASE_URL: los datos van a
 * .datos/mi-compu/datos (en disco, PGlite). Nada de Vercel.
 *
 * Para pruebas (cualquiera se puede poner antes de abrir el lanzador):
 *   DESKANT_SIN_NAVEGADOR=1   no abre el navegador
 *   DATOS_LOCALES=<carpeta>   otra carpeta de datos (para no ensuciar la del dueño)
 *   IA_SIMULADA=1             IA de práctica aunque haya llave
 *   LOCAL_PUERTO=<n>          otro puerto
 *
 * Carril L.
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { CASA, RAIZ, copiaActual, preparar } from './preparar.mjs';

const decir = (t = '') => process.stdout.write(`${t}\n`);
const celular = process.argv.includes('--celular');
const nube = process.argv.includes('--nube');

if (nube) decir('DeskANT · respaldo: arrancando la copia (sin Vercel)…');
else {
  decir('');
  decir('  DeskANT · Probar en mi compu');
  decir('  ────────────────────────────');
  decir('  Esto corre en tu computadora: no gasta nada de Vercel.');
  decir('');
}

let copia = copiaActual();
if (!copia) {
  decir('  Es la primera vez: preparo tu copia. Tarda uno o dos minutos…');
  try {
    copia = await preparar({ decir: (t) => decir(`    ${t}`) });
  } catch (e) {
    decir('');
    decir('  No pude preparar tu copia. Avísale al equipo y mándales esta ventana.');
    decir(`  (${e instanceof Error ? e.message : String(e)})`);
    process.exit(1);
  }
}

if (!nube) decir('  Abriendo… (unos segundos)');

const ambiente = process.env;
ambiente.DATOS_LOCALES ??= path.join(CASA, 'datos');
ambiente.RAIZ_RECURSOS = path.join(copia, 'recursos');
ambiente.LOCAL_WEB = path.join(copia, 'web');
if (nube) {
  // Las llaves vienen de los ajustes del servicio (nunca de un archivo); los mensajes, a sus registros.
  ambiente.LOCAL_MODO = 'nube';
  ambiente.LOCAL_HOST ??= '0.0.0.0';
  if (!ambiente.LOCAL_PUERTO && !ambiente.PORT) ambiente.LOCAL_PUERTO = '10000';
} else {
  ambiente.LOCAL_MODO = celular ? 'celular' : 'compu';
  ambiente.LOCAL_HOST ??= celular ? '0.0.0.0' : '127.0.0.1';
  ambiente.LOCAL_PUERTO ??= '8800';
  ambiente.LOCAL_ARCHIVO_LLAVES ??= path.join(RAIZ, '.env.local');
  ambiente.LOCAL_REGISTRO ??= path.join(CASA, 'registro.txt');
  if (ambiente.DESKANT_SIN_NAVEGADOR !== '1') ambiente.LOCAL_ABRIR = '1';
}
try {
  ambiente.LOCAL_COPIA_FECHA = JSON.parse((await import('node:fs')).readFileSync(path.join(copia, 'copia.json'), 'utf8')).preparada ?? '';
} catch {
  /* sin fecha */
}
// Cualquier archivo que el servidor escriba con ruta relativa queda dentro de .datos/mi-compu, no en el proyecto.
process.chdir(CASA);

createRequire(import.meta.url)(path.join(copia, 'servidor.cjs'));
