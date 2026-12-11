/**
 * Corre una revisora sola con el arnés (sin base de datos). Carril C.
 *
 *   npx tsx server/hormigas/demo.ts marca                         negocio de ejemplo (lecturas de ejemplo)
 *   npx tsx server/hormigas/demo.ts infraestructura --sitio https://www.elglobo.com.mx --nombre "El Globo" --giro "Pastelería" --ciudad "Ciudad de México"
 *   npx tsx --env-file=.env.local server/hormigas/demo.ts redes --instagram https://www.instagram.com/usuario/ --nombre "…"
 *
 * Banderas: --sitio --instagram --facebook --tiktok --maps --whatsapp --nombre --giro --ciudad --frase
 *           --registrada si|no|no_se   --tipo fisico|en_linea|mixto   --cliente personas|empresas|ambos
 *           --captura ruta.png (puede repetirse)
 * Deja el resultado en tmp/C/<rama>.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Activo, ArchivoRef, ClaveRama, TipoActivo } from '../../shared/contrato';
import { esRama } from '../../shared/contrato';
import { crearArnes, LECTURAS_DEMO } from '../arnes';
import type { Lecturas } from '../tipos';
import { REVISORAS } from '.';

const args = process.argv.slice(2);
const rama = args[0];
if (!rama || !esRama(rama)) {
  console.error('Uso: npx tsx server/hormigas/demo.ts <marca|redes|visibilidad|infraestructura|publicidad> [banderas]');
  process.exit(2);
}
const bandera = (k: string): string | undefined => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const todas = (k: string): string[] => args.flatMap((a, i) => (a === `--${k}` && args[i + 1] ? [args[i + 1]] : []));

const TIPOS: [string, TipoActivo][] = [['sitio', 'sitio'], ['instagram', 'instagram'], ['facebook', 'facebook'], ['tiktok', 'tiktok'], ['maps', 'google_maps'], ['youtube', 'youtube'], ['linkedin', 'linkedin']];
const activosReales: Activo[] = TIPOS.flatMap(([k, tipo]) => {
  const url = bandera(k);
  return url ? [{ id: `act-${k}`, tipo, url, origen: 'dueno' as const, confirmado: 'si' as const, titulo: null, descripcion: null, imagenUrl: null }] : [];
});
const real = activosReales.length > 0 || !!bandera('nombre');

function lecturasDemoFrescas(): Lecturas {
  const l = structuredClone(LECTURAS_DEMO);
  const ahora = new Date().toISOString();
  for (const v of Object.values(l)) if (v && typeof v === 'object' && 'leidoEn' in v) (v as { leidoEn: string }).leidoEn = ahora;
  return l;
}

const arnes = crearArnes({
  carpeta: 'C',
  minutos: 4,
  lecturas: real ? {} : lecturasDemoFrescas(),
  negocio: real
    ? {
        id: 'prueba-c',
        slug: null,
        nombre: bandera('nombre') ?? null,
        frase: bandera('frase') ?? `${bandera('giro') ?? 'Negocio'} ${bandera('nombre') ?? ''}`.trim(),
        giro: bandera('giro') ?? null,
        tipo: (bandera('tipo') as 'fisico' | 'en_linea' | 'mixto' | undefined) ?? 'fisico',
        cliente: (bandera('cliente') as 'personas' | 'empresas' | 'ambos' | undefined) ?? 'personas',
        ciudad: bandera('ciudad') ?? null,
        whatsapp: bandera('whatsapp') ?? null,
        perfil: { ...(bandera('registrada') ? { marcaRegistrada: bandera('registrada') as 'si' | 'no' | 'no_se' } : {}), atiendeEnZona: true },
      }
    : undefined,
});

// El arnés valida las evidencias contra su propia lista de activos: con un negocio real se cambia por los reales.
if (real) arnes.activos.splice(0, arnes.activos.length, ...activosReales.map((a) => ({ ...a, confirmado: 'si' as const })));

const capturas: ArchivoRef[] = [];
for (const ruta of todas('captura')) {
  const bytes = new Uint8Array(readFileSync(ruta));
  const mime = /\.png$/i.test(ruta) ? 'image/png' : /\.webp$/i.test(ruta) ? 'image/webp' : 'image/jpeg';
  capturas.push(await arnes.archivos.guardar({ nombre: path.basename(ruta), mime, bytes, origen: 'dueno' }));
}

const { ctx, hallazgos, cierres, alertas, mensajes, sinCerrar } = arnes.contextoRevision(rama as ClaveRama, {
  ...(real ? { activos: activosReales } : {}),
  capturas,
});
const revisora = REVISORAS[rama as ClaveRama];
if (!revisora) {
  console.error(`Todavía no hay revisora para "${rama}".`);
  process.exit(1);
}
console.log(`\n▶ Revisando ${rama} de "${ctx.negocio.nombre}" (IA ${ctx.ia.modo}${process.env.APIFY_TOKEN ? ', con Apify' : ', sin Apify'})…\n`);
const inicio = Date.now();
await revisora(ctx);
const segundos = Math.round((Date.now() - inicio) / 100) / 10;

console.log(`\n═════ Resultado de ${rama} en ${segundos} s ═════`);
for (const c of ctx.camaras) {
  const v = cierres.get(c.clave);
  const hs = hallazgos.filter((h) => h.camaraId === `cam-${c.clave}`);
  console.log(`\n● ${c.clave} → ${v ? v.semaforo.toUpperCase() : 'SIN CERRAR'}: ${v?.porque ?? ''}${v?.necesita ? `\n   pide (${v.necesita.tipo}): ${v.necesita.texto}` : ''}`);
  for (const h of hs) {
    console.log(`   ✔ [${h.semaforo}] ${h.resumen}${h.detalle ? `\n     ${h.detalle}` : ''}`);
    for (const e of h.evidencias) console.log(`     · ${e.tipo} · ${e.fuente}${e.url ? ` · ${e.url}` : ''}${e.cita ? ` · "${e.cita}"` : ''}${e.archivoUrl ? ` · ${e.archivoUrl}` : ''}`);
  }
}
if (alertas.length) console.log(`\nAlertas:\n${alertas.map((a) => `  ⚠ [${a.tipo}] ${a.titulo}: ${a.texto}${a.fuenteUrl ? ` (${a.fuenteUrl})` : ''}`).join('\n')}`);
if (mensajes.length) console.log(`\nMensajes al dueño:\n${mensajes.map((m) => `  💬 ${m}`).join('\n')}`);
console.log(`\nLecturas guardadas: ${Object.keys(arnes.lecturas).join(', ') || '(ninguna)'}`);
console.log(`Perfil: ${JSON.stringify(Object.keys(ctx.negocio.perfil))}`);
const faltan = sinCerrar();
console.log(faltan.length ? `\n✖ Sin cerrar: ${faltan.join(', ')}` : '\n✓ Todas las cámaras quedaron cerradas.');
writeFileSync(
  path.join(arnes.carpeta, `${rama}.json`),
  JSON.stringify({ rama, segundos, cierres: Object.fromEntries(cierres), hallazgos, alertas, mensajes, lecturas: arnes.lecturas, perfil: ctx.negocio.perfil }, (_k, v) => (v instanceof Uint8Array ? `[${v.byteLength} bytes]` : v), 2),
);
console.log(`Detalle en ${path.join(arnes.carpeta, `${rama}.json`)}`);
