/**
 * IA simulada: sin llave y sin costo. Sirve para probar el flujo completo.
 * - generarEstructurado: devuelve `simulado` si viene; si no, inventa un valor con la forma del esquema.
 * - correrAgente: corre tu guion `simulado` (puede usar tus herramientas de verdad).
 * - juzgar: aprueba, salvo que pases otro veredicto en `simulado`.
 */
import { z } from 'zod';
import { USO_CERO, type IA, type MensajeIA, type OpcionesAgente, type ParteIA, type ResultadoAgente } from './tipos';

type Json = Record<string, any>;

function fingir(esquema: Json | undefined, raiz: Json, pista: string, hondo = 0): unknown {
  if (!esquema || typeof esquema !== 'object' || hondo > 8) return null;
  if (typeof esquema.$ref === 'string') {
    const nombre = esquema.$ref.split('/').pop() as string;
    return fingir(raiz.$defs?.[nombre] ?? raiz.definitions?.[nombre], raiz, pista, hondo + 1);
  }
  if (esquema.default !== undefined) return esquema.default;
  if (esquema.const !== undefined) return esquema.const;
  if (Array.isArray(esquema.enum)) return esquema.enum[0];
  const variantes: Json[] | undefined = esquema.anyOf ?? esquema.oneOf;
  if (variantes) {
    const util = variantes.find((v) => v.type !== 'null') ?? variantes[0];
    return fingir(util, raiz, pista, hondo + 1);
  }
  const tipo = Array.isArray(esquema.type) ? esquema.type.find((t: string) => t !== 'null') : esquema.type;
  switch (tipo) {
    case 'object': {
      const salida: Json = {};
      for (const [clave, sub] of Object.entries<Json>(esquema.properties ?? {})) salida[clave] = fingir(sub, raiz, clave, hondo + 1);
      return salida;
    }
    case 'array': {
      const n = Math.max(Number(esquema.minItems ?? 0), Math.min(Number(esquema.maxItems ?? 2), 2)) || 2;
      return Array.from({ length: n }, (_, i) => fingir(esquema.items, raiz, `${pista} ${i + 1}`, hondo + 1));
    }
    case 'string':
      if (/color|hex/i.test(pista)) return '#EC4899';
      if (/url|enlace|liga/i.test(pista)) return 'https://example.com';
      return `Ejemplo de ${pista}`;
    case 'integer':
    case 'number':
      return Number(esquema.minimum ?? 1);
    case 'boolean':
      return true;
    default:
      return null;
  }
}

function comoTexto(entrada: string | ParteIA[]): string {
  if (typeof entrada === 'string') return entrada;
  return entrada.map((p) => (p.tipo === 'texto' ? p.texto : `[${p.tipo}]`)).join('\n');
}

async function correrAgente(o: OpcionesAgente): Promise<ResultadoAgente> {
  const porNombre = new Map((o.herramientas ?? []).map((h) => [h.nombre, h]));
  let detenido = false;
  const usar = async (nombre: string, entrada: unknown) => {
    const h = porNombre.get(nombre);
    if (!h) throw new Error(`El guion simulado pidió la herramienta "${nombre}", que no existe en esta corrida.`);
    o.alAvance?.({ tipo: 'herramienta', detalle: nombre });
    const salida = await h.ejecutar(h.entrada.parse(entrada));
    if (salida && typeof salida === 'object' && !Array.isArray(salida) && salida.detener) detenido = true;
    return salida;
  };
  const textoFinal = o.simulado ? await o.simulado(usar) : '(IA simulada) Listo. Aquí iría la respuesta del modelo.';
  const mensajes: MensajeIA[] = [
    ...(o.historial ?? []),
    { role: 'user', content: [{ type: 'text', text: comoTexto(o.entrada) }] },
    { role: 'assistant', content: [{ type: 'text', text: textoFinal }] },
  ];
  return { texto: textoFinal, mensajes, paro: detenido ? 'detenido' : 'fin', fuentes: [], uso: { ...USO_CERO } };
}

export const iaSimulada: IA = {
  modo: 'simulada',
  correrAgente,
  async generarEstructurado(o) {
    let dato: unknown;
    if (o.simulado !== undefined) {
      dato = typeof o.simulado === 'function' ? await (o.simulado as () => unknown)() : o.simulado;
    } else {
      const json = z.toJSONSchema(o.esquema) as Json;
      dato = fingir(json, json, 'dato');
    }
    const revisado = o.esquema.safeParse(dato);
    return { dato: (revisado.success ? revisado.data : dato) as never, uso: { ...USO_CERO } };
  },
  async juzgar(o) {
    return { aprobado: true, calificacion: 9, correcciones: [], ...(o.simulado ?? {}), uso: { ...USO_CERO } };
  },
};
