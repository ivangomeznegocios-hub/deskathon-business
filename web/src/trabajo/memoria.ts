/**
 * Memoria de la vista entre recargas (carril A3).
 *
 * El servidor guarda TODO lo del negocio; lo único que vive solo en la pantalla es:
 *   - qué tenía abierto el dueño (hormiguita, ficha o resumen),
 *   - lo que tenía a medio escribir en cada plática,
 *   - las capturas que dejó "para después" en cámaras en gris (la petición la pone la interfaz, no el
 *     servidor, así que el servidor no tiene dónde anotarlo).
 * Eso se guarda aquí, por negocio, con la memoria chica de la plataforma (en la web el navegador, en el
 * panel la de Deska), para que al recargar o volver a entrar con su liga privada todo quede igual.
 */
import { useSyncExternalStore } from 'react';
import { esHormiga, type ClaveHormiga, type EstadoNegocio } from '../../../shared/contrato';
import { leerEstado, leerVista, vista, type Vista } from '../estado';
import { plataforma } from '../plataforma';

interface Recuerdo {
  negocio: string;
  hormiga: ClaveHormiga | null;
  camaraId: string | null;
  resumen: boolean;
  borradores: Partial<Record<ClaveHormiga, string>>;
  /** Cámaras en gris cuya captura el dueño dejó para después. */
  pospuestas: string[];
}

const CLAVE = 'vista';
const ESPERA_MS = 700;
const MAX_BORRADOR = 4000;

let reloj: ReturnType<typeof setTimeout> | null = null;
let ultimoGuardado = '';
/**
 * Hasta que termine de retomar y restaurar no se guarda nada: si no, la vista vacía del arranque pisaría
 * lo recordado (en el panel leer la memoria puede tardar).
 */
let lista = false;

/* ───────────── Capturas dejadas para después ───────────── */

let pospuestas: ReadonlySet<string> = new Set();
const oyentes = new Set<() => void>();

function ponerPospuestas(nuevas: ReadonlySet<string>): void {
  pospuestas = nuevas;
  oyentes.forEach((o) => o());
}

/** El dueño dejó para después la captura de esta cámara: ya no se le vuelve a pedir con insistencia. */
export function posponerCaptura(camaraId: string): void {
  if (pospuestas.has(camaraId)) return;
  ponerPospuestas(new Set([...pospuestas, camaraId]));
  const negocio = leerEstado()?.negocio.id ?? null;
  anotarVista(negocio, leerVista());
}

export function usePospuestas(): ReadonlySet<string> {
  return useSyncExternalStore(
    (o) => {
      oyentes.add(o);
      return () => {
        oyentes.delete(o);
      };
    },
    () => pospuestas,
  );
}

/* ───────────── Guardar ───────────── */

/** La aplicación ya retomó (o no había nada que retomar): desde aquí se anota cada cambio de vista. */
export function vistaLista(): void {
  lista = true;
}

function recuerdoDe(negocio: string, v: Vista): Recuerdo {
  const borradores: Partial<Record<ClaveHormiga, string>> = {};
  for (const [hilo, texto] of Object.entries(v.borradores)) {
    if (esHormiga(hilo) && texto && texto.trim()) borradores[hilo] = texto.slice(0, MAX_BORRADOR);
  }
  return { negocio, hormiga: v.hormiga, camaraId: v.camaraId, resumen: v.resumenAbierto, borradores, pospuestas: [...pospuestas].slice(-80) };
}

/** Anota la vista actual (con una pequeña espera para no escribir en cada tecla). */
export function anotarVista(negocio: string | null, v: Vista): void {
  if (!negocio || !lista) return;
  if (reloj) clearTimeout(reloj);
  reloj = setTimeout(() => {
    reloj = null;
    const texto = JSON.stringify(recuerdoDe(negocio, v));
    if (texto === ultimoGuardado) return;
    ultimoGuardado = texto;
    void plataforma.guardar(CLAVE, texto);
  }, ESPERA_MS);
}

/* ───────────── Restaurar ───────────── */

function leerRecuerdo(texto: string | null, negocio: string): Recuerdo | null {
  if (!texto) return null;
  try {
    const r = JSON.parse(texto) as Partial<Recuerdo>;
    if (!r || r.negocio !== negocio) return null;
    return {
      negocio,
      hormiga: typeof r.hormiga === 'string' && esHormiga(r.hormiga) ? r.hormiga : null,
      camaraId: typeof r.camaraId === 'string' ? r.camaraId : null,
      resumen: r.resumen === true,
      borradores: r.borradores && typeof r.borradores === 'object' ? r.borradores : {},
      pospuestas: Array.isArray(r.pospuestas) ? r.pospuestas.filter((x): x is string => typeof x === 'string') : [],
    };
  } catch {
    return null;
  }
}

/**
 * Después de retomar un negocio: vuelve a abrir lo que el dueño tenía abierto y repone sus borradores.
 * Si no hay nada recordado (otra computadora, otro navegador) y la Gerenta sigue platicando o llamando al
 * equipo, abre su plática: así nunca queda una pantalla sin saber qué sigue.
 */
export async function restaurarVista(): Promise<void> {
  const estado = leerEstado();
  if (!estado) return;
  const r = leerRecuerdo(await plataforma.leer(CLAVE).catch(() => null), estado.negocio.id);
  // Si mientras se leía el dueño ya abrió algo o empezó otro negocio, se respeta lo suyo.
  const ahora = leerEstado();
  if (!ahora || ahora.negocio.id !== estado.negocio.id) return;
  if (r) {
    if (r.pospuestas.length) ponerPospuestas(new Set([...pospuestas, ...r.pospuestas]));
    for (const [hilo, texto] of Object.entries(r.borradores)) {
      if (esHormiga(hilo) && typeof texto === 'string' && texto.trim() && !leerVista().borradores[hilo]) vista.escribirBorrador(hilo, texto);
    }
  }
  const v = leerVista();
  if (v.hormiga || v.camaraId || v.resumenAbierto) return;
  abrirLoRecordado(ahora, r);
}

function abrirLoRecordado(estado: EstadoNegocio, r: Recuerdo | null): void {
  const etapa = estado.negocio.etapa;
  const platicando = etapa === 'platica' || (etapa === 'llamado' && estado.camaras.length === 0);
  if (r?.resumen) {
    vista.abrirResumen();
    return;
  }
  if (r?.camaraId && estado.camaras.some((c) => c.id === r.camaraId)) {
    vista.abrirCamara(r.camaraId);
    return;
  }
  if (r?.hormiga && (r.hormiga === 'gerenta' || estado.hormigas.some((h) => h.clave === r.hormiga && h.activada !== null))) {
    vista.abrirHormiga(r.hormiga);
    return;
  }
  // Nada recordado, o tenía todo cerrado: mientras la Gerenta platica, su plática queda a la vista.
  if (platicando) vista.abrirHormiga('gerenta');
}
