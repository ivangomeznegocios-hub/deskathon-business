/**
 * "Aquí te gana / aquí le ganas": se decide SOLO con lo que ya trae cada renglón de la comparación (lo que se
 * leyó de ellos y lo que sabemos de ti). Si no se puede saber con certeza, no se dice nada: nunca se inventa.
 * Funciones puras (competencia.test.ts).
 */
import type { Competidor } from '../../../shared/contrato';

/** ellos = aquí te gana · tu = aquí le ganas · pronto = ya está hecho y en cuanto lo apruebes le ganas · null = no se sabe. */
export type Ventaja = 'ellos' | 'tu' | 'pronto' | null;

const sinAcentos = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

/** Sí / No / En camino / sin dato, cuando el texto lo dice claramente. */
function tipoRespuesta(texto: string): 'si' | 'no' | 'camino' | 'sin' | null {
  const t = sinAcentos(texto);
  if (!t || /^(sin dato|sin datos|no sabemos|no se sabe|no se pudo|\?|-+)$/.test(t)) return 'sin';
  if (/^en camino\b/.test(t) || /^(ya )?(esta )?listo para (aprobar|publicar)/.test(t)) return 'camino';
  if (/^(no|no tiene|no hay|no cuenta|sin \w+|ninguno|ninguna|nada)\b/.test(t)) return 'no';
  if (/^(si|si tiene|tiene|cuenta con)\b/.test(t)) return 'si';
  return null;
}

/** "Hace 2 días" → { n: 2, unidad: 'dia' }. */
function haceCuanto(texto: string): { n: number; unidad: string } | null {
  const m = /hace\s+(\d+(?:[.,]\d+)?)\s+(dia|semana|mes|ano|hora)/.exec(sinAcentos(texto));
  if (!m) return null;
  return { n: Number(m[1]!.replace(',', '.')), unidad: m[2]! };
}

/** Primer número del texto: "4.4 ★ (180)" → 4.4 · "8,900" → 8900 · "1.2 mil" → 1200. */
function primerNumero(texto: string): number | null {
  const t = sinAcentos(texto);
  const m = /(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(mil|k)?\b/.exec(t);
  if (!m) return null;
  let n = Number(m[1]!.replace(/,/g, ''));
  if (m[2]) n *= 1000;
  return Number.isFinite(n) ? n : null;
}

/** Aspectos donde un número más alto no es mejor (precio, tiempo de entrega…): no se comparan. */
const NO_SE_COMPARA = /precio|costo|cuesta|tarifa|tiempo|tarda|entrega|distancia|horario|direccion|ubicacion|ano de/;

export function ventaja(fila: { aspecto: string; ellos: string; tu: string }): Ventaja {
  const aspecto = sinAcentos(fila.aspecto);
  const ellos = tipoRespuesta(fila.ellos);
  const tu = tipoRespuesta(fila.tu);
  if (ellos === 'sin' || tu === 'sin') return null;

  // Sí / No / En camino.
  if (ellos === 'si' && tu === 'no') return 'ellos';
  if (ellos === 'no' && tu === 'si') return 'tu';
  if (ellos === 'no' && tu === 'camino') return 'pronto';
  if (ellos === 'si' && tu === 'camino') return 'ellos';
  if (ellos === 'no' && tu === null && primerNumero(fila.tu) === null && !haceCuanto(fila.tu)) return 'tu';
  if (tu === 'no' && ellos === null && primerNumero(fila.ellos) === null && !haceCuanto(fila.ellos)) return 'ellos';
  if (ellos === 'camino' || tu === 'camino') return null;

  // "Hace N días": menos tiempo es mejor (publica más seguido), solo con la misma unidad.
  const a = haceCuanto(fila.ellos);
  const b = haceCuanto(fila.tu);
  if (a && b) {
    if (a.unidad !== b.unidad || a.n === b.n) return null;
    return a.n < b.n ? 'ellos' : 'tu';
  }
  if (a || b) return null;

  if (NO_SE_COMPARA.test(aspecto)) return null;
  const x = primerNumero(fila.ellos);
  const y = primerNumero(fila.tu);
  if (x === null || y === null || x === y) return null;
  return x > y ? 'ellos' : 'tu';
}

export interface Balance {
  teGana: string[];
  leGanas: string[];
  pronto: string[];
}

/** Aspectos en que te gana, en que le ganas y en que le ganarás en cuanto apruebes lo que ya está hecho. */
export function balance(c: Pick<Competidor, 'comparativa'>): Balance {
  const r: Balance = { teGana: [], leGanas: [], pronto: [] };
  for (const f of c.comparativa) {
    const v = ventaja(f);
    if (v === 'ellos') r.teGana.push(f.aspecto);
    else if (v === 'tu') r.leGanas.push(f.aspecto);
    else if (v === 'pronto') r.pronto.push(f.aspecto);
  }
  return r;
}

/** "En lo que pudimos comparar, te gana en 2 y le ganas en 1." · null si no hay nada que decir. */
export function fraseBalance(b: Balance): string | null {
  const partes: string[] = [];
  if (b.teGana.length) partes.push(`te gana en ${b.teGana.length}`);
  if (b.leGanas.length) partes.push(`le ganas en ${b.leGanas.length}`);
  let frase = partes.join(' y ');
  if (b.pronto.length) {
    const pronto = `${b.leGanas.length ? `en ${b.pronto.length} más le vas a ganar` : `le vas a ganar en ${b.pronto.length}`} en cuanto apruebes lo que ya está hecho`;
    frase = frase ? `${frase}; ${pronto}` : pronto;
  }
  return frase ? `En lo que pudimos comparar, ${frase}.` : null;
}

export const TEXTO_VENTAJA: Record<Exclude<Ventaja, null>, string> = {
  ellos: 'Aquí te gana',
  tu: 'Aquí le ganas',
  pronto: 'Le ganas en cuanto lo apruebes',
};
