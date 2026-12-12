/**
 * REGISTRO · aquí se juntan las piezas de todos los carriles con la columna.
 *
 * Cada carril se carga por separado y con red de protección: si el archivo de un carril truena al cargar,
 * el servidor sigue de pie y esa pieza entra en su versión provisional (server/provisional.ts). Qué cargó y
 * qué no se ve en GET /api/salud.
 *
 *   PIEZAS=provisionales   no carga ningún carril (para probar la columna sola)
 *
 * Dueño: coordinador.
 */
import type { Activo, BotonRapido, ClaveRama, PeticionDueno, TipoEntregable } from '../shared/contrato';
import { ganchos } from './nucleo';
import { FALLAS, conectar, manejarConstruir, manejarRevisar } from './orquesta';
import { constructoraProvisional, platicaProvisional, revisoraProvisional } from './provisional';
import type { Constructora, FilaNegocio, ManejadorTrabajo, Platica, Revisora } from './tipos';
import { registrarFallas, registrarManejadores } from './trabajos';

type Mapa = Partial<Record<TipoEntregable, Constructora>>;
type Presentador = (rama: ClaveRama, negocio: FilaNegocio, activos: Activo[]) => { texto: string; botones?: BotonRapido[]; pide?: PeticionDueno | null } | null;

const piezas: { revisoras: Partial<Record<ClaveRama, Revisora>>; constructoras: Mapa[]; platica: Partial<Platica>; presentacionDe: Presentador | null; sinCargar: string[] } = {
  revisoras: {},
  constructoras: [],
  platica: {},
  presentacionDe: null,
  sinCargar: [],
};

async function traer<T>(nombre: string, importar: () => Promise<T>): Promise<T | null> {
  try {
    return await importar();
  } catch (e) {
    piezas.sinCargar.push(nombre);
    console.error(`[registro] no cargó el carril "${nombre}":`, e);
    return null;
  }
}

async function cargar(): Promise<void> {
  if (process.env.PIEZAS === 'provisionales') return;
  const [hormigas, platica, presentacion, encargo, marca, redes, google, landing, publicidad] = await Promise.all([
    traer('hormigas', () => import('./hormigas')),
    traer('platica', () => import('./platica')),
    traer('presentacion', () => import('./platica/presentacion')),
    traer('encargo', () => import('./platica/encargo')),
    traer('marca', () => import('./entregables/marca')),
    traer('redes', () => import('./entregables/redes')),
    traer('google', () => import('./entregables/google')),
    traer('landing', () => import('./entregables/landing')),
    traer('publicidad', () => import('./entregables/publicidad')),
  ]);
  piezas.revisoras = hormigas?.REVISORAS ?? {};
  piezas.platica = platica?.platica ?? {};
  const presentador = (presentacion as { presentacionDe?: unknown } | null)?.presentacionDe;
  piezas.presentacionDe = typeof presentador === 'function' ? (presentador as Presentador) : null;
  // El trabajo personalizado (`encargo`) lo construye la plática (carril B3).
  const deLaPlatica = (encargo as { CONSTRUCTORAS_PLATICA?: Mapa } | null)?.CONSTRUCTORAS_PLATICA;
  piezas.constructoras = [marca?.CONSTRUCTORAS_MARCA, redes?.CONSTRUCTORAS_REDES, google?.CONSTRUCTORAS_GOOGLE, landing?.CONSTRUCTORAS_LANDING, publicidad?.CONSTRUCTORAS_PUBLICIDAD, deLaPlatica].filter(
    (m): m is Mapa => !!m,
  );
}

let carga: Promise<void> | null = null;

/** Carga (una sola vez) las piezas de los carriles. La app la espera en cada petición y antes de cada trabajo. */
export function prepararRegistro(): Promise<void> {
  return (carga ??= cargar());
}

export function constructoraDe(tipo: TipoEntregable): Constructora | null {
  for (const grupo of piezas.constructoras) {
    const c = grupo[tipo];
    if (c) return c;
  }
  return constructoraProvisional(tipo);
}

export function revisoraDe(hormiga: ClaveRama): Revisora {
  return piezas.revisoras[hormiga] ?? revisoraProvisional;
}

export function platicaVigente(): Platica {
  const p = piezas.platica;
  return {
    turnoGerenta: p.turnoGerenta ?? platicaProvisional.turnoGerenta,
    turnoHormiga: p.turnoHormiga ?? platicaProvisional.turnoHormiga,
    cerrarResumen: p.cerrarResumen ?? platicaProvisional.cerrarResumen,
    inspeccionar: p.inspeccionar ?? platicaProvisional.inspeccionar,
  };
}

/** Qué piezas son de verdad y cuáles provisionales (para /api/salud y para la bitácora). */
export function estadoDelRegistro() {
  const tipos: TipoEntregable[] = [
    'logo', 'paleta', 'manual_marca', 'textos_marca', 'pasos_registro', 'plantillas',
    'recomendacion_redes', 'semana1', 'perfiles_redes', 'usuario_sugerido', 'historias_guiones',
    'ficha_google', 'tabla_correcciones', 'respuestas_resenas', 'qr_resenas', 'busquedas_objetivo', 'texto_asistentes',
    'landing', 'liga_unica', 'dominios', 'anuncios',
    'anuncios_meta', 'anuncios_google', 'seo_pagina', 'comparativa_competencia', 'encargo',
  ];
  const ramas: ClaveRama[] = ['marca', 'redes', 'visibilidad', 'publicidad', 'infraestructura'];
  return {
    revisoras: ramas.filter((r) => !!piezas.revisoras[r]),
    constructoras: tipos.filter((t) => piezas.constructoras.some((g) => !!g[t])),
    sinConstructora: tipos.filter((t) => !piezas.constructoras.some((g) => !!g[t])),
    platica: (['turnoGerenta', 'turnoHormiga', 'cerrarResumen', 'inspeccionar'] as const).filter((k) => !!piezas.platica[k]),
    sinCargar: [...piezas.sinCargar],
  };
}

conectar({
  revisoraDe,
  constructoraDe,
  inspeccionar: (e) => platicaVigente().inspeccionar(e),
  presentacionDe: (rama, negocio, activos) => piezas.presentacionDe?.(rama, negocio, activos) ?? null,
});

// El trabajo personalizado solo se abre si hay quién lo construya (con IA real no hay constructoras de respaldo).
ganchos.puedeConstruir = (tipo) => !!constructoraDe(tipo);

/** Todo trabajo espera a que las piezas estén cargadas (en Vercel cada trabajo puede caer en un proceso nuevo). */
const listo =
  (manejador: (...a: Parameters<ManejadorTrabajo>) => ReturnType<ManejadorTrabajo>): ManejadorTrabajo =>
  async (t, e) => {
    await prepararRegistro();
    return manejador(t, e);
  };

registrarManejadores({
  gerenta: listo((t, e) => platicaVigente().turnoGerenta(t, e)),
  platica: listo((t, e) => platicaVigente().turnoHormiga(t, e)),
  resumen: listo((t, e) => platicaVigente().cerrarResumen(t, e)),
  revisar: listo(manejarRevisar),
  construir: listo(manejarConstruir),
});

registrarFallas(FALLAS);
