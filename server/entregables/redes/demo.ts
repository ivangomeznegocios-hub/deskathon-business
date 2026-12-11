/**
 * Arnés de prueba para los entregables de Redes (Carril F).
 * Corre:
 *   npx tsx server/entregables/redes/demo.ts
 *   npx tsx --env-file=.env.local server/entregables/redes/demo.ts
 */
import type { TipoEntregable } from '../../../shared/contrato';
import { crearArnes } from '../../arnes';
import { CONSTRUCTORAS_REDES } from './index';

async function main() {
  const arnes = crearArnes({ carpeta: 'F' });
  const tipos: TipoEntregable[] = [
    'recomendacion_redes',
    'semana1',
    'perfiles_redes',
    'usuario_sugerido',
    'historias_guiones',
  ];

  console.log('=== Demo Redes (Dulce Lupita) ===');
  for (const tipo of tipos) {
    const fn = CONSTRUCTORAS_REDES[tipo];
    if (!fn) continue;
    console.log(`\n▶ Construyendo ${tipo}...`);
    const t0 = Date.now();
    const res = await fn(arnes.contextoConstruccion(tipo));
    const ruta = await arnes.guardarVista(tipo, res);
    console.log(`  OK en ${Date.now() - t0} ms · ${res.archivos.length} archivo(s) · ${ruta}`);
  }

  console.log('\n=== Demo Redes sin lecturas (negocio nuevo) ===');
  const arnesVacio = crearArnes({
    carpeta: 'F-vacio',
    lecturas: {},
    kit: {
      nombre: 'Taller Bravo',
      eslogan: 'Tus ideas en 3D, pieza por pieza',
      colores: { primario: '#1E3A8A', secundario: '#0F172A', acento: '#F59E0B', fondo: '#F8FAFC', texto: '#0F172A' },
      tipografias: { titulos: 'Montserrat', cuerpo: 'Inter' },
      logo: { colorId: null, blancoId: null, iconoId: null, svg: null },
      voz: { tono: 'Directa y práctica', palabrasSi: ['a pedido', 'a la medida'], palabrasNo: ['complicado'] },
      estiloVisual: 'moderno limpio',
      origen: 'propuesta',
    },
    negocio: {
      nombre: 'Taller Bravo',
      giro: 'Impresión 3D y piezas personalizadas',
      tipo: 'mixto',
      cliente: 'ambos',
      ciudad: 'Monterrey',
      whatsapp: null,
      perfil: {
        atiendeEnZona: true,
        queVende: 'Piezas y prototipos en impresión 3D hechos a pedido',
      },
    },
  });
  const resVacio = await CONSTRUCTORAS_REDES.semana1!(
    arnesVacio.contextoConstruccion('semana1', { activos: [], hallazgos: [] }),
  );
  await arnesVacio.guardarVista('semana1-vacio', resVacio);
  console.log(`  OK negocio vacío · ${resVacio.archivos.length} archivo(s)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
