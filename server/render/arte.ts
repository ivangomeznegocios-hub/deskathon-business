/**
 * Paquete de arte empaquetado en `recursos/arte/<giro>/NN.jpg` (carril E).
 * Sirve fondos y composiciones editoriales para negocios que aún no tienen fotos propias.
 * Todo se lee mediante `server/nucleo/recursos.ts` para funcionar empaquetado en Vercel.
 */
import { hayRecurso, leerRecurso, listarRecursos } from '../nucleo/recursos';

export const GIROS_ARTE = [
  'pasteleria',
  'restaurante',
  'cafeteria',
  'estetica',
  'ropa',
  'consultoria',
  'taller',
  'musica',
  'tecnologia',
  'salud',
  'general',
] as const;

export type GiroArte = (typeof GIROS_ARTE)[number];

const REGLAS_GIRO: { giro: GiroArte; patron: RegExp }[] = [
  { giro: 'pasteleria', patron: /pastel|repost|panad|postre|dulce|boda|cupcake|gallet|helad/ },
  { giro: 'cafeteria', patron: /cafe|tostad|espresso|bistro|te\b|chocolat/ },
  { giro: 'restaurante', patron: /restaur|taco|cocin|comida|marisc|pizza|hamburg|fonda|antojit|alimento|catering/ },
  { giro: 'estetica', patron: /estet|barber|salon|bellez|unas|spa|maquill|cabello|peluqu|cejas|pestanas/ },
  { giro: 'ropa', patron: /ropa|moda|boutiq|calzad|zapat|joyer|bolso|accesor|vestid|textil/ },
  { giro: 'consultoria', patron: /consult|oficin|despach|contab|abog|legal|inmobil|arquit|agenc|finanz|segur|b2b/ },
  { giro: 'taller', patron: /taller|manuf|maquil|mecanic|carpint|herrer|industr|metal|soldad|plomer|electr.*auto|construc/ },
  { giro: 'musica', patron: /music|guitarr|instrum|audio|sonido|estudio|bateria|piano|dj|banda/ },
  { giro: 'tecnologia', patron: /3d|impresion|tecnol|softw|comput|digit|robot|electr|app|sist|gadget/ },
  { giro: 'salud', patron: /salud|bienest|dental|dentist|medic|clinic|nutric|psicol|fisio|veterin|yoga|gimn|pilates|farmac/ },
];

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Empata cualquier descripción de giro con una carpeta de `recursos/arte/` (cae a `general`). */
export function resolverGiroArte(giro: string | null | undefined): GiroArte {
  const n = normalizar(giro ?? '');
  if (!n) return 'general';
  if ((GIROS_ARTE as readonly string[]).includes(n)) return n as GiroArte;
  for (const regla of REGLAS_GIRO) {
    if (regla.patron.test(n)) return regla.giro;
  }
  return 'general';
}

export async function obtenerArteDe(
  giro: string,
  variante = 0,
): Promise<{ bytes: Uint8Array; mime: string } | null> {
  const carpetaElegida = resolverGiroArte(giro);
  const candidatas: GiroArte[] = carpetaElegida === 'general' ? ['general'] : [carpetaElegida, 'general'];

  for (const carpeta of candidatas) {
    const archivos = listarRecursos(`arte/${carpeta}`).filter((f) => /\.(jpe?g|png)$/i.test(f));
    if (archivos.length === 0) continue;
    const indice = ((Math.trunc(variante) % archivos.length) + archivos.length) % archivos.length;
    const elegido = archivos[indice];
    const ruta = `arte/${carpeta}/${elegido}`;
    if (!hayRecurso(ruta)) continue;
    const bytes = leerRecurso(ruta);
    const mime = /\.png$/i.test(elegido) ? 'image/png' : 'image/jpeg';
    return { bytes, mime };
  }

  return null;
}
