/**
 * Cierre del resumen (trabajo `resumen`): tres competidores reales con su fuente y las palabras de
 * cierre de la Gerenta. Carril B.
 * Solo datos públicos que sí se leyeron; del lado del dueño, solo lo confirmado o leído en la revisión.
 */
import { z } from 'zod';
import type { EstadoNegocio } from '../../shared/contrato';
import { COMPETIDORES_DEMO, CIERRE_RESUMEN_DEMO, NEGOCIO_DEMO } from '../../shared/ejemplo';
import type { HerramientaIA } from '../ia/tipos';
import { normalizarUrl } from '../nucleo/evidencia';
import type { EntornoTrabajo, FilaNegocio, Lecturas, Trabajo } from '../tipos';
import { contactoAsesor, escapar, fraseDeAvance, limiteIA, sinEsperar, type Deps } from './comun';
import { revisarTexto } from './reglas';

export const SISTEMA_RESUMEN = `Eres la Gerenta de DeskANT, la hormiguita que dirige al equipo que le resolvió la presencia digital a un negocio en México. El equipo ya terminó lo principal; ahora cierras su resumen.

Tu trabajo en este turno:
1. Busca con web_search a 3 competidores REALES de este negocio: mismo giro y, si atiende en una zona, en su misma ciudad. Que sean negocios parecidos en tamaño (no cadenas gigantes si es un negocio pequeño). Si hace falta, abre con web_fetch su página o perfil para ver datos concretos.
2. Por cada uno, llama a guardar_competidor con: nombre, su enlace (si tiene), una descripción corta, la URL exacta donde leíste sus datos (fuenteUrl) y una comparación corta de 2 a 4 aspectos (página, reseñas en Google, actividad en redes, WhatsApp o cotizador…). En "ellos" pon SOLO lo que leíste (ej. "4.4 ★ (180 reseñas)", "Sí, con galería", "Publican cada semana"). En "tu" pon SOLO lo que te doy del dueño, o "En camino" si su solución ya está hecha, o "Sin dato". Nunca inventes cifras.
3. Al final llama a escribir_cierre con 2 o 3 frases cálidas para el dueño: qué ya tiene listo y por dónde empezar (lo número 1 del orden de ataque). Si ves algo que los competidores hacen bien y él aún no, menciónalo como oportunidad, sin regañar.
Si no encuentras 3 competidores con fuente, guarda los que sí encontraste (o ninguno) y cierra igual: nunca inventes un competidor.

Tono: español de México, de tú, cálido y breve, sin tecnicismos (nunca: scraping, prompt, pipeline, API, deploy, token, backend, render, bug, landing, SEO). No hables de ventas, cobros ni números del negocio: eso lo ve un asesor.`;

export const entradaCompetidor = z.object({
  nombre: z.string().min(2).max(80),
  url: z.string().max(500).nullish().describe('Su página o perfil principal, si tiene.'),
  descripcion: z.string().min(5).max(200).describe('Qué es, en una frase.'),
  comparativa: z
    .array(z.object({ aspecto: z.string().min(2).max(40), ellos: z.string().min(1).max(80), tu: z.string().min(1).max(80) }))
    .min(2)
    .max(4),
  fuenteUrl: z.string().min(8).max(500).describe('URL exacta donde leíste sus datos.'),
});

export const entradaCierre = z.object({
  texto: z.string().min(40).max(600).describe('2 o 3 frases cálidas: qué ya tiene listo y por dónde empezar.'),
});

function vista(url: string, fuentes: Set<string>): boolean {
  const n = normalizarUrl(url);
  if (!n) return false;
  for (const f of fuentes) if (f === n || (f.includes('/') && n.startsWith(`${f}/`))) return true;
  return false;
}

function delDueno(lecturas: Lecturas, estado: EstadoNegocio): string {
  const lineas: string[] = [];
  for (const red of ['instagram', 'facebook', 'tiktok', 'youtube', 'linkedin'] as const) {
    const l = lecturas[red];
    if (!l) continue;
    lineas.push(`${red}: ${l.seguidores !== null ? `${l.seguidores} seguidores` : 'seguidores sin dato'}${l.ultimaPublicacion ? ` · última publicación ${l.ultimaPublicacion}` : ''}`);
  }
  const g = lecturas.google;
  if (g) lineas.push(`ficha de Google: ${g.calificacion ?? '?'} ★ (${g.totalResenas ?? '?'} reseñas)`);
  const listos = estado.entregables.filter((e) => ['listo', 'aprobado', 'publicado'].includes(e.estado));
  if (listos.length) lineas.push(`soluciones ya hechas (en "tu" puedes poner "En camino" o "Listo"): ${listos.map((e) => e.titulo).join(', ')}`);
  return lineas.join('\n') || '(sin datos leídos)';
}

function ordenDeAtaque(estado: EstadoNegocio): string[] {
  return estado.camaras
    .filter((c) => c.ordenAtaque !== null)
    .sort((a, b) => (a.ordenAtaque ?? 99) - (b.ordenAtaque ?? 99))
    .slice(0, 3)
    .map((c) => c.titulo);
}

export function armarEntradaResumen(negocio: FilaNegocio, estado: EstadoNegocio, lecturas: Lecturas): string {
  const orden = ordenDeAtaque(estado);
  return `<negocio>
nombre: ${negocio.nombre ?? '(sin dato)'} · giro: ${negocio.giro ?? '(sin dato)'} · ciudad: ${negocio.ciudad ?? '(sin dato)'} · tipo: ${negocio.tipo ?? '(sin dato)'} · cliente: ${negocio.cliente ?? '(sin dato)'}
frase con la que llegó: "${escapar(negocio.frase)}"
sus perfiles confirmados: ${estado.activos.filter((a) => a.confirmado === 'si').map((a) => `${a.tipo} ${a.url}`).join(' · ') || '(ninguno)'}
</negocio>
<datos_del_dueno_para_comparar>
${delDueno(lecturas, estado)}
</datos_del_dueno_para_comparar>
<calificacion>antes: ${estado.puntaje.antes ?? '(sin dato)'} · ahora: ${estado.puntaje.ahora ?? '(sin dato)'}</calificacion>
<orden_de_ataque>${orden.length ? orden.map((t, i) => `${i + 1}. ${t}`).join(' · ') : '(sin orden todavía)'}</orden_de_ataque>
<alertas>${estado.alertas.map((a) => a.titulo).join(' · ') || '(ninguna)'}</alertas>
Busca a sus 3 competidores, guárdalos con su fuente y cierra con escribir_cierre.`;
}

/** Palabras de cierre por reglas (si la IA no alcanzó). */
export function cierrePorReglas(estado: EstadoNegocio): string {
  const listos = estado.entregables.filter((e) => ['listo', 'aprobado', 'publicado'].includes(e.estado)).length;
  const primero = ordenDeAtaque(estado)[0];
  const base = listos > 0 ? `Ya quedó lo principal: tienes ${listos} ${listos === 1 ? 'solución lista' : 'soluciones listas'} para usar.` : 'Ya quedó lo principal de tu revisión.';
  return `${base} ${primero ? `Empieza por "${primero}": es lo que más rápido se nota.` : 'Empieza por lo que marcamos con el número 1: es lo que más rápido se nota.'}`;
}

function esDemo(negocio: FilaNegocio): boolean {
  return negocio.id === NEGOCIO_DEMO.id || /dulce lupita/i.test(negocio.frase);
}

export async function cerrarResumen(deps: Deps, trabajo: Trabajo, entorno: EntornoTrabajo): Promise<void> {
  const { nucleo } = deps;
  const id = trabajo.negocioId;
  const negocio = await nucleo.leerNegocio(id);
  if (!negocio) return;
  const [estado, lecturas] = await Promise.all([nucleo.leerEstado(id), nucleo.leerLecturas(id).catch(() => ({}) as Lecturas)]);
  const contacto = contactoAsesor();
  const fuentes = new Set<string>();
  const propios = new Set(estado.activos.map((a) => normalizarUrl(a.url)).filter(Boolean) as string[]);
  let guardados = 0;
  let cerrado = false;
  const actividad = (texto: string | null) => sinEsperar(nucleo.actividad(id, 'gerenta', texto));
  actividad('Buscando a tu competencia…');

  const guardar: HerramientaIA = {
    nombre: 'guardar_competidor',
    descripcion: 'Guarda un competidor real con la fuente donde leíste sus datos y una comparación corta, aspecto por aspecto. Máximo 3.',
    entrada: entradaCompetidor,
    async ejecutar(e: z.infer<typeof entradaCompetidor>) {
      if (guardados >= 3) throw new Error('Ya guardaste 3 competidores: ahora escribe el cierre.');
      const modoReal = entorno.ia.modo !== 'simulada';
      if (modoReal && !vista(e.fuenteUrl, fuentes)) throw new Error('Esa fuente no salió en tus búsquedas ni en las páginas que abriste. Usa la URL exacta donde leíste sus datos.');
      if (e.url && propios.has(normalizarUrl(e.url) ?? '')) throw new Error('Ese enlace es del propio negocio, no de un competidor.');
      if (negocio.nombre && e.nombre.trim().toLowerCase() === negocio.nombre.trim().toLowerCase()) throw new Error('Ese es el propio negocio, no un competidor.');
      for (const c of e.comparativa) {
        const t = revisarTexto(`${c.aspecto} ${c.ellos} ${c.tu}`);
        if (t && !t.includes('UNA pregunta')) throw new Error(t);
      }
      await nucleo.guardarCompetidor(id, {
        nombre: e.nombre.trim(),
        url: e.url?.trim() || null,
        descripcion: e.descripcion.trim(),
        comparativa: e.comparativa.map((c) => ({ aspecto: c.aspecto.trim(), ellos: c.ellos.trim(), tu: c.tu.trim() })),
        fuenteUrl: e.fuenteUrl.trim(),
      });
      guardados++;
      return `Guardado (${guardados} de 3).`;
    },
  };

  const cerrar: HerramientaIA = {
    nombre: 'escribir_cierre',
    descripcion: 'Escribe las palabras de cierre del resumen (2 o 3 frases para el dueño). Termina tu turno.',
    entrada: entradaCierre,
    async ejecutar(e: z.infer<typeof entradaCierre>) {
      const t = revisarTexto(e.texto);
      if (t) throw new Error(t);
      await nucleo.cerrarResumen(id, { texto: e.texto.trim(), contactoAsesor: contacto });
      cerrado = true;
      return { contenido: 'Listo, el resumen quedó cerrado.', detener: true };
    },
  };

  try {
    const r = await entorno.ia.correrAgente({
      rol: 'gerenta',
      etiqueta: 'resumen',
      sistema: SISTEMA_RESUMEN,
      entrada: armarEntradaResumen(negocio, estado, lecturas),
      herramientas: [guardar, cerrar],
      web: { buscar: 5, leer: 3 },
      esfuerzo: 'medium',
      maxPasos: 8,
      limite: limiteIA(entorno.limite, 15_000),
      alFuente: (f) => {
        const n = normalizarUrl(f.url);
        if (n) fuentes.add(n);
      },
      alAvance: (a) => {
        const frase = a.tipo === 'busqueda' ? 'Buscando a tu competencia…' : fraseDeAvance(a, { guardar_competidor: 'Comparándote con ellos…', escribir_cierre: 'Escribiendo tu resumen…' });
        if (frase && a.tipo !== 'lectura') actividad(frase);
      },
      simulado: async (usar) => {
        if (esDemo(negocio)) {
          for (const c of COMPETIDORES_DEMO) {
            await usar('guardar_competidor', { nombre: c.nombre, url: c.url, descripcion: c.descripcion, comparativa: c.comparativa, fuenteUrl: c.fuenteUrl });
          }
        }
        const texto = esDemo(negocio) ? CIERRE_RESUMEN_DEMO : cierrePorReglas(estado);
        await usar('escribir_cierre', { texto });
        return texto;
      },
    });
    entorno.bitacora(`resumen: ${r.paro} · ${guardados} competidores · US$${r.uso.dolares} · ${Math.round(r.uso.ms / 1000)} s`);
  } catch (e) {
    entorno.bitacora('resumen: la IA falló; cierro con las reglas', { error: (e as Error).message });
  }
  if (!cerrado) await nucleo.cerrarResumen(id, { texto: cierrePorReglas(await nucleo.leerEstado(id)), contactoAsesor: contacto });
}
