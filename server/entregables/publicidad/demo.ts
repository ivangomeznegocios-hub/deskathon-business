/**
 * Arnés de prueba para los entregables de Publicidad (Carril F).
 * Corre:
 *   npx tsx server/entregables/publicidad/demo.ts
 *   npx tsx --env-file=.env.local server/entregables/publicidad/demo.ts
 */
import { crearArnes } from '../../arnes';
import { CONSTRUCTORAS_PUBLICIDAD } from './index';

async function main() {
  const arnes = crearArnes({ carpeta: 'F' });
  console.log('=== Demo Publicidad (Dulce Lupita) ===');
  const t0 = Date.now();
  const res = await CONSTRUCTORAS_PUBLICIDAD.anuncios!(arnes.contextoConstruccion('anuncios'));
  const ruta = await arnes.guardarVista('anuncios', res);
  console.log(`  OK en ${Date.now() - t0} ms · ${res.archivos.length} archivo(s) · ${ruta}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
