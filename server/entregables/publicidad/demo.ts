/**
 * Arnés de prueba para los entregables de Publicidad (Carril F, y CF desde la vuelta del dueño).
 * Publicidad vive en tres habitaciones: la de "dónde te conviene" es solo revisión; los anuncios listos salen en
 * `anuncios_meta` (Facebook e Instagram) y `anuncios_google` (búsquedas de Google).
 * Corre:
 *   npx tsx server/entregables/publicidad/demo.ts
 *   npx tsx --env-file=.env.local server/entregables/publicidad/demo.ts
 */
import { crearArnes } from '../../arnes';
import { CONSTRUCTORAS_PUBLICIDAD } from './index';

async function main() {
  const arnes = crearArnes({ carpeta: 'F' });
  console.log('=== Demo Publicidad (Dulce Lupita) ===');
  for (const tipo of ['anuncios_meta', 'anuncios_google'] as const) {
    const t0 = Date.now();
    const res = await CONSTRUCTORAS_PUBLICIDAD[tipo]!(arnes.contextoConstruccion(tipo));
    const ruta = await arnes.guardarVista(tipo, res);
    console.log(`  ${tipo} OK en ${Date.now() - t0} ms · ${res.archivos.length} archivo(s) · ${ruta}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
