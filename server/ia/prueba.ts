/**
 * Prueba de la IA real contra la API de Anthropic (cuesta unos centavos de dólar).
 *
 *   npx tsx --env-file=.env.local server/ia/prueba.ts            todo
 *   npx tsx --env-file=.env.local server/ia/prueba.ts agente     solo una parte (agente | estructurado | juicio)
 *
 * 1) Un agente con herramienta propia + búsqueda y lectura web (avisa cada fuente antes de usar la herramienta).
 * 2) Una salida estructurada validada con zod.
 * 3) Un juicio de la Inspectora con una imagen.
 * La llave jamás se imprime.
 */
import jpeg from 'jpeg-js';
import { z } from 'zod';
import { crearIAReal, gastoDelProceso } from './real';
import type { HerramientaIA, IA } from './tipos';

async function probarAgente(ia: IA) {
  console.log('\n— 1) Agente con herramienta propia y búsqueda web —');
  const anotados: { dato: string; valor: string; fuente: string }[] = [];
  const fuentes: string[] = [];
  const orden: string[] = [];
  const anotar: HerramientaIA = {
    nombre: 'anotar_dato',
    descripcion: 'Anota un dato público confirmado con la fuente (URL) donde lo leíste.',
    entrada: z.object({
      dato: z.string().describe('Qué dato es, por ejemplo "dirección"'),
      valor: z.string(),
      fuente: z.string().describe('URL exacta donde lo leíste'),
    }),
    ejecutar: async (e: { dato: string; valor: string; fuente: string }) => {
      orden.push('herramienta');
      if (!fuentes.includes(e.fuente)) {
        throw new Error('Esa fuente no la leíste en esta corrida. Usa una URL que sí hayas visto en la búsqueda o la lectura.');
      }
      anotados.push(e);
      return 'Anotado.';
    },
  };
  const r = await ia.correrAgente({
    rol: 'revisora',
    etiqueta: 'prueba:agente',
    sistema:
      'Eres una hormiguita revisora de DeskANT. Buscas datos públicos de negocios en internet y los anotas con su fuente. Nunca inventas: si no encuentras algo, lo dices.',
    entrada:
      'Busca la página oficial del Museo Frida Kahlo (Casa Azul) en la Ciudad de México. Anota su dirección con la herramienta anotar_dato y la URL exacta donde la leíste. Al final dime en una frase qué encontraste.',
    herramientas: [anotar],
    web: { buscar: 3, leer: 2 },
    maxPasos: 6,
    limite: Date.now() + 200_000,
    alFuente: (f) => {
      orden.push('fuente');
      fuentes.push(f.url);
    },
    alAvance: (a) => console.log(`   · ${a.tipo}: ${a.detalle.slice(0, 100)}`),
  });
  console.log(`   paro: ${r.paro} · fuentes: ${r.fuentes.length} · mensajes: ${r.mensajes.length}`);
  console.log(`   anotados: ${JSON.stringify(anotados)}`);
  console.log(`   texto: ${r.texto.slice(0, 300)}`);
  const ok = r.paro === 'fin' && anotados.length > 0 && orden.indexOf('fuente') < orden.indexOf('herramienta');
  console.log(ok ? '   ✔ agente bien' : '   ✘ revisar el agente');

  // Segundo turno sobre el mismo historial (pensamiento guardado + caché).
  const r2 = await ia.correrAgente({
    rol: 'revisora',
    etiqueta: 'prueba:agente-2',
    sistema:
      'Eres una hormiguita revisora de DeskANT. Buscas datos públicos de negocios en internet y los anotas con su fuente. Nunca inventas: si no encuentras algo, lo dices.',
    historial: r.mensajes,
    entrada: '¿Y en qué colonia está? Contesta en una línea, sin buscar de nuevo.',
    herramientas: [anotar],
    web: { buscar: 3, leer: 2 },
    maxPasos: 2,
  });
  console.log(`   2º turno: ${r2.paro} · caché leída ${r2.uso.cacheLectura} · ${r2.texto.slice(0, 200)}`);
  return ok;
}

async function probarEstructurado(ia: IA) {
  console.log('\n— 2) Salida estructurada —');
  const esquema = z.object({
    nombres: z.array(z.object({ nombre: z.string(), porque: z.string() })).min(3).max(3),
    colores: z.array(z.string().regex(/^#[0-9a-fA-F]{6}$/)).min(3).max(5),
  });
  const { dato, uso } = await ia.generarEstructurado({
    rol: 'constructora',
    etiqueta: 'prueba:estructurado',
    sistema: 'Eres la hormiguita de Marca de DeskANT. Escribes en español de México, de tú.',
    entrada: 'Para una pastelería casera en Puebla llamada "Dulce Lupita": propón 3 lemas cortos (en "nombre") con su porqué, y una paleta de 3 a 5 colores en hexadecimal.',
    esquema,
    esfuerzo: 'medium',
  });
  console.log(`   ${JSON.stringify(dato)}`);
  console.log(`   ${uso.modelo} · US$${uso.dolares} · ${(uso.ms / 1000).toFixed(1)} s`);
  return dato.nombres.length === 3;
}

function imagenDePrueba(): Uint8Array {
  // Un cuadro rojo con una franja blanca: sin texto, para ver que la Inspectora sí mira la imagen.
  const ancho = 320;
  const alto = 320;
  const datos = new Uint8Array(ancho * alto * 4);
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const i = (y * ancho + x) * 4;
      const franja = y > 140 && y < 180;
      datos[i] = franja ? 255 : 200;
      datos[i + 1] = franja ? 255 : 20;
      datos[i + 2] = franja ? 255 : 30;
      datos[i + 3] = 255;
    }
  }
  return new Uint8Array(jpeg.encode({ width: ancho, height: alto, data: datos }, 90).data);
}

async function probarJuicio(ia: IA) {
  console.log('\n— 3) Juicio de la Inspectora con imagen —');
  const v = await ia.juzgar({
    etiqueta: 'prueba:juicio',
    rubrica:
      'Es el logo de la pastelería "Dulce Lupita". Debe mostrar el nombre "Dulce Lupita" escrito y legible, y usar los colores de la marca: rosa y café.',
    material: [
      { tipo: 'texto', texto: 'Propuesta de logo (imagen abajo):' },
      { tipo: 'imagen', bytes: imagenDePrueba(), mime: 'image/jpeg' },
    ],
  });
  console.log(`   aprobado: ${v.aprobado} · calificación: ${v.calificacion}`);
  for (const c of v.correcciones) console.log(`   - ${c}`);
  console.log(`   ${v.uso.modelo} · US$${v.uso.dolares} · ${(v.uso.ms / 1000).toFixed(1)} s`);
  const ok = !v.aprobado && v.correcciones.length > 0;
  console.log(ok ? '   ✔ la Inspectora sí vio que la imagen no cumple' : '   ✘ revisar el juicio');
  return ok;
}

async function main() {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.log('Falta ANTHROPIC_API_KEY en .env.local. Corre: npx tsx --env-file=.env.local server/ia/prueba.ts');
    process.exitCode = 1;
    return;
  }
  const solo = process.argv[2];
  const ia = crearIAReal();
  const resultados: Record<string, boolean> = {};
  const partes: [string, (ia: IA) => Promise<boolean>][] = [
    ['agente', probarAgente],
    ['estructurado', probarEstructurado],
    ['juicio', probarJuicio],
  ];
  for (const [nombre, fn] of partes) {
    if (solo && solo !== nombre) continue;
    try {
      resultados[nombre] = await fn(ia);
    } catch (e) {
      console.log(`   ✘ ${nombre}: ${(e as Error).message}`);
      resultados[nombre] = false;
    }
  }
  const g = gastoDelProceso();
  console.log(`\nResultado: ${JSON.stringify(resultados)}`);
  console.log(`Gasto total: US$${g.dolares} en ${g.llamadas} corridas · ${g.busquedas} búsquedas · ${g.entrada} tokens de entrada · ${g.salida} de salida`);
  if (Object.values(resultados).some((v) => !v)) process.exitCode = 1;
}

void main();
