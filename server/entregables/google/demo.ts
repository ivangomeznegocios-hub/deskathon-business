/**
 * Arnés de prueba para los entregables de Visibilidad / Google (Carril F).
 * Corre:
 *   npx tsx server/entregables/google/demo.ts
 *   npx tsx --env-file=.env.local server/entregables/google/demo.ts
 */
import type { TipoEntregable } from '../../../shared/contrato';
import { crearArnes } from '../../arnes';
import { CONSTRUCTORAS_GOOGLE } from './index';

async function main() {
  const arnes = crearArnes({ carpeta: 'F' });
  const tipos: TipoEntregable[] = [
    'ficha_google',
    'respuestas_resenas',
    'qr_resenas',
    'tabla_correcciones',
    'busquedas_objetivo',
    'texto_asistentes',
  ];

  console.log('=== Demo Google / Visibilidad (Dulce Lupita) ===');
  for (const tipo of tipos) {
    const fn = CONSTRUCTORAS_GOOGLE[tipo];
    if (!fn) continue;
    console.log(`\n▶ Construyendo ${tipo}...`);
    const t0 = Date.now();
    const res = await fn(arnes.contextoConstruccion(tipo));
    const ruta = await arnes.guardarVista(tipo, res);
    console.log(`  OK en ${Date.now() - t0} ms · ${res.archivos.length} archivo(s) · ${ruta}`);
  }

  console.log('\n=== Demo Google sin reseñas ni lecturas ===');
  const arnesVacio = crearArnes({
    carpeta: 'F-vacio',
    lecturas: {},
    kit: {
      nombre: 'Café Nube',
      eslogan: 'Café de grano mexicano recién tostado',
      colores: { primario: '#4A2C2A', secundario: '#2B1917', acento: '#C68B59', fondo: '#FAF5EF', texto: '#231917' },
      tipografias: { titulos: 'Fraunces', cuerpo: 'Plus Jakarta Sans' },
      logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
      voz: { tono: 'Cálida y tranquila', palabrasSi: ['recién molido', 'grano mexicano'], palabrasNo: ['barato'] },
      estiloVisual: 'editorial cálido',
      origen: 'propuesta',
    },
    negocio: {
      nombre: 'Café Nube',
      giro: 'Cafetería de especialidad',
      tipo: 'fisico',
      cliente: 'personas',
      ciudad: 'Guadalajara',
      whatsapp: null,
      perfil: {
        atiendeEnZona: true,
        queVende: 'Café de grano mexicano y pan dulce artesanal',
      },
    },
  });

  for (const tipo of ['ficha_google', 'respuestas_resenas', 'qr_resenas', 'tabla_correcciones', 'busquedas_objetivo'] as TipoEntregable[]) {
    const fn = CONSTRUCTORAS_GOOGLE[tipo];
    if (!fn) continue;
    const res = await fn(arnesVacio.contextoConstruccion(tipo, { activos: [], hallazgos: [] }));
    await arnesVacio.guardarVista(`${tipo}-vacio`, res);
    console.log(`  OK vacío ${tipo} · ${res.archivos.length} archivo(s)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
