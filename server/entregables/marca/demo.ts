/**
 * Demo de punta a punta del kit de marca con el arnés (carril E).
 * Corre: paleta → textos_marca → logo (3 opciones → elegida) → manual_marca → pasos_registro → plantillas.
 * Deja todos los archivos y vistas HTML en `tmp/E/marca/`.
 *
 *   npx tsx server/entregables/marca/demo.ts
 *   npx tsx --env-file=.env.local server/entregables/marca/demo.ts
 */
import { crearArnes } from '../../arnes';
import { mezclarKit } from '../../nucleo/kit';
import type { KitMarca } from '../../tipos';
import { CONSTRUCTORAS_MARCA } from '.';

async function main() {
  const arnes = crearArnes({ carpeta: 'E/marca' });
  let kit: KitMarca = arnes.kit;

  console.log('\n1) Construyendo paleta y tipografías…');
  const resPaleta = await CONSTRUCTORAS_MARCA.paleta!(arnes.contextoConstruccion('paleta', { kit }));
  kit = mezclarKit(kit, resPaleta.kit);
  await arnes.guardarVista('01-paleta', resPaleta);

  console.log('\n2) Construyendo eslogan, descripciones y voz…');
  const resTextos = await CONSTRUCTORAS_MARCA.textos_marca!(arnes.contextoConstruccion('textos_marca', { kit }));
  kit = mezclarKit(kit, resTextos.kit);
  await arnes.guardarVista('02-textos-marca', resTextos);

  console.log('\n3a) Construyendo logo · versión 1 (3 propuestas)…');
  const resLogoV1 = await CONSTRUCTORAS_MARCA.logo!(arnes.contextoConstruccion('logo', { kit }));
  await arnes.guardarVista('03a-logo-opciones', resLogoV1);

  console.log('\n3b) Construyendo logo · versión 2 (opción "a" elegida: color, blanco e ícono)…');
  const resLogoFinal = await CONSTRUCTORAS_MARCA.logo!(
    arnes.contextoConstruccion('logo', {
      kit,
      version: 2,
      opcionElegida: 'a',
      anterior: { numero: 1, contenido: resLogoV1.contenido, comentarioDueno: null },
    }),
  );
  kit = mezclarKit(kit, resLogoFinal.kit);
  await arnes.guardarVista('03b-logo-elegido', resLogoFinal);

  console.log('\n4) Construyendo manual de marca de una página (PDF + vista PNG)…');
  const resManual = await CONSTRUCTORAS_MARCA.manual_marca!(
    arnes.contextoConstruccion('manual_marca', {
      kit,
      otros: [
        { tipo: 'paleta', estado: 'listo', contenido: resPaleta.contenido, publicadoUrl: null, archivos: resPaleta.archivos },
        { tipo: 'textos_marca', estado: 'listo', contenido: resTextos.contenido, publicadoUrl: null, archivos: resTextos.archivos },
        { tipo: 'logo', estado: 'listo', contenido: resLogoFinal.contenido, publicadoUrl: null, archivos: resLogoFinal.archivos },
      ],
    }),
  );
  await arnes.guardarVista('04-manual-marca', resManual);

  console.log('\n5) Construyendo pasos oficiales de registro de marca (IMPI)…');
  const resRegistro = await CONSTRUCTORAS_MARCA.pasos_registro!(arnes.contextoConstruccion('pasos_registro', { kit }));
  await arnes.guardarVista('05-pasos-registro', resRegistro);

  console.log('\n6) Construyendo plantillas de publicación e historia (P1)…');
  const resPlantillas = await CONSTRUCTORAS_MARCA.plantillas!(arnes.contextoConstruccion('plantillas', { kit }));
  await arnes.guardarVista('06-plantillas', resPlantillas);

  console.log(`\nListo: los 6 entregables de Marca quedaron en ${arnes.carpeta}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
