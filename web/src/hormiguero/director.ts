/**
 * DIRECTOR DE ESCENA · decide qué hace cada hormiguita y la mueve por los túneles.
 *
 *   - Compara cada foto nueva del estado con la anterior (no depende solo de los eventos: si una foto
 *     completa trae algo nuevo, también se anima).
 *   - La primera foto se dibuja directo, sin repetir animaciones (recarga con `vista.bajo`).
 *   - Los túneles que llegan antes de bajar se guardan y se excavan al bajar.
 *   - Modo tranquilo: sin recorridos ni bucles; cada quien en su lugar con una pose expresiva.
 */
import type { Camara, ClaveHormiga, ClaveRama, EstadoNegocio } from '../../../shared/contrato';
import { RAMAS } from '../../../shared/contrato';
import { esAlTerminar } from '../../../shared/catalogo';
import { tareasPendientes } from '../../../shared/reglas';
import type { Vista } from '../estado';
import { esquinas, halo, pintarCamara, pintarCielo, pintarPozo, pintarRama, rect, spriteHormiga, type Ctx } from './dibujo';
import type { CamaraUbicada, Mapa, RamaUbicada } from './escenario';
import { ACENTO, MUNDO } from './paleta';
import { CUADROS, type NombrePose } from './sprites';
import { registrarLlegadas, relojLlegadas } from '../ui/llegadas';

/** ¿Alguien necesita al dueño o tiene algo listo? (misma regla que la píldora de la guía). */
export function gerentaLlama(estado: EstadoNegocio | null): boolean {
  if (!estado || estado.negocio.etapa === 'platica') return false;
  return estado.hormigas.some((h) => h.clave !== 'gerenta' && h.activada === true && (h.estado === 'te_necesita' || h.estado === 'listo_para_ver'));
}

export type Accion =
  | 'aparecer'
  | 'caminar'
  | 'excavar'
  | 'trabajar'
  | 'esperar'
  | 'celebrar'
  | 'parado'
  | 'cafe'
  | 'saludar'
  | 'asentir'
  | 'anotar'
  | 'lupa'
  | 'silbato'
  | 'senalar'
  | 'trofeo'
  | 'bandera';

interface Punto {
  x: number;
  y: number;
}

interface Meta extends Punto {
  dir: 1 | -1;
  accion: Accion;
  globo: string | null;
  camaraId: string | null;
}

export interface Actor {
  clave: ClaveHormiga;
  x: number;
  y: number;
  dir: 1 | -1;
  giro: 0 | 1 | -1;
  ruta: Punto[];
  accion: Accion;
  /** Acción con duración (aparecer, celebrar, asentir…): termina en `hasta`. */
  especial: { accion: Accion; desde: number; hasta: number } | null;
  meta: Meta | null;
  fase: number;
  ultimaChispa: number;
  /** Ya hizo su gesto de presentación en la superficie. */
  saludo?: boolean;
}

interface Excavacion {
  fase: 'pendiente' | 'bajando' | 'excavando' | 'lista';
  desde: number;
  progreso: number;
}

interface Particula {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  vida: number;
  max: number;
  color: string;
  tam: number;
  tipo: 'cuadro' | 'estrella' | 'corazon' | 'onda' | 'destello' | 'humo' | 'bloque';
}

interface Pop {
  texto: 'fum' | 'pum' | 'listo';
  x: number;
  y: number;
  desde: number;
  /** Cuánto dura a la vista (ms). */
  dura: number;
}

export interface GloboVisible {
  clave: ClaveHormiga;
  x: number;
  y: number;
  texto: string;
  /** La frase viva de la Gerenta mientras trabaja ("Buscando tu negocio…"), no una pregunta. */
  viva?: boolean;
}

const HORIZONTAL = 26;
const VERTICAL = 90;

/** Globito de dos palabras según lo que espera (documento §4A.5). */
export function textoGlobo(c: Camara): string {
  // Vuelta del dueño §1.8: lo que está listo para ver siempre dice «¿Te gusta?» (antes, lo que no era creativo
  // decía «¡Listo!» y se confundía con «Terminada»).
  return c.necesita ? '¿Me ayudas?' : '¿Te gusta?';
}

export class Director {
  mapa: Mapa | null = null;
  estado: EstadoNegocio | null = null;
  vista: Vista | null = null;
  tranquilo = false;
  /** A4 · Hormiguita que se está presentando (saluda en su nido con "¡Hola!"). La pone Hormiguero.tsx. */
  presentando: ClaveRama | null = null;
  /** Hora del último cuadro: para que el trabajo vaya en bucle entre habitaciones. */
  private reloj = 0;
  actores = new Map<ClaveHormiga, Actor>();
  excavaciones = new Map<ClaveRama, Excavacion>();
  particulas: Particula[] = [];
  pops: Pop[] = [];
  pozoFondo = 0;
  private primera = true;
  private bajoDesde = 0;
  private ultimaBajada = 0;
  private camarasPrevias = new Map<string, Camara>();
  /** Llamadas que llegaron juntas en el sondeo y esperan su turno para el ¡fum! (clave → hora). */
  private porLlegar = new Map<ClaveHormiga, number>();
  private ultimoMensajeDueno = '';
  private ultimoT = 0;
  /** Avisa cuando cambian los globitos de texto (la capa HTML los dibuja). */
  alCambiarGlobos: (() => void) | null = null;
  private firmaGlobos = '';

  /* ───────────── Sincronía con el estado ───────────── */

  sincronizar(estado: EstadoNegocio | null, vista: Vista, mapa: Mapa, tranquilo: boolean, ahora: number): void {
    this.version++;
    const mapaPrevio = this.mapa;
    const cambioTamano = !mapaPrevio || mapaPrevio.escala !== mapa.escala || mapaPrevio.ancho !== mapa.ancho || mapaPrevio.altoVista !== mapa.altoVista;
    const bajoAntes = this.vista?.bajo ?? false;
    this.mapa = mapa;
    this.vista = vista;
    const entraTranquilo = tranquilo && !this.tranquilo;
    this.tranquilo = tranquilo;

    if (!estado) {
      // Escena 0: solo la Gerenta saludando.
      if (this.estado) this.reiniciar();
      this.estado = null;
      this.asegurarActor('gerenta', ahora, true);
      this.colocarEnMeta(this.actores.get('gerenta') as Actor);
      this.primera = false;
      this.revisarGlobos();
      return;
    }
    if (this.estado && this.estado.negocio.id !== estado.negocio.id) this.reiniciar();
    // Recarga: primero se vio la escena 0 y luego llegó el negocio ya avanzado (con `vista.bajo`).
    // Eso no es "nuevo": se dibuja directo, sin repetir ¡fum! ni excavaciones.
    if (!this.estado && vista.bajo) this.primera = true;
    const previo = this.estado;
    this.estado = estado;
    const primera = this.primera;

    // Túneles: nuevos → pendientes (o listos si ya habías bajado y es la primera foto).
    for (const r of mapa.ramas) {
      if (!this.excavaciones.has(r.clave)) {
        const directo = (primera && vista.bajo) || tranquilo;
        this.excavaciones.set(r.clave, { fase: directo ? 'lista' : 'pendiente', desde: ahora, progreso: directo ? 1 : 0 });
      }
    }
    if (tranquilo) for (const ex of this.excavaciones.values()) Object.assign(ex, { fase: 'lista', progreso: 1 });
    if (vista.bajo && !bajoAntes && !primera) this.bajoDesde = ahora;
    if (primera && vista.bajo) this.pozoFondo = mapa.pozo.fondo;

    // Hormiguitas activas. Si el sondeo trae a varias juntas, cada una llega en su turno (cada 0.55 s,
    // ver ui/llegadas.ts): la tarjeta del llamado y el dock usan los mismos turnos.
    // Los turnos vienen en el reloj del navegador; aquí se pasan al reloj del director (cuánto falta).
    const llegadas = registrarLlegadas(estado);
    const relojReal = relojLlegadas();
    for (const h of estado.hormigas) {
      const activa = h.clave === 'gerenta' || h.activada === true;
      if (activa && !this.actores.has(h.clave)) {
        const falta = (llegadas.get(h.clave) ?? 0) - relojReal;
        if (this.porLlegar.has(h.clave) && !tranquilo) continue;
        if (!primera && !tranquilo && h.clave !== 'gerenta' && falta > 0) {
          this.porLlegar.set(h.clave, ahora + falta);
          continue;
        }
        this.porLlegar.delete(h.clave);
        const nueva = this.asegurarActor(h.clave, ahora, primera || tranquilo);
        if (!primera && !tranquilo && h.clave !== 'gerenta') this.aparecer(nueva, ahora);
      } else if (!activa) {
        this.porLlegar.delete(h.clave);
        if (this.actores.has(h.clave)) this.actores.delete(h.clave);
      }
    }

    // La Gerenta asiente y anota cuando le contestas.
    const ultimoDueno = [...estado.mensajes].reverse().find((m) => m.hilo === 'gerenta' && m.autor === 'dueno');
    if (ultimoDueno && ultimoDueno.id !== this.ultimoMensajeDueno) {
      if (!primera && !tranquilo) {
        const g = this.actores.get('gerenta');
        if (g) g.especial = { accion: 'asentir', desde: ahora, hasta: ahora + 900 };
      }
      this.ultimoMensajeDueno = ultimoDueno.id;
    }

    // Cambios de cámara: celebrar al aprobarse, destello al quedar lista para ver.
    if (!primera && previo) {
      for (const c of estado.camaras) {
        const antes = this.camarasPrevias.get(c.id);
        if (!antes || antes.estado === c.estado) continue;
        const u = mapa.camaras.get(c.id);
        if (c.estado === 'listo' && u) {
          this.confeti(u.sala.x + u.sala.w / 2, u.sala.y + 8, ahora);
          const a = this.actores.get(c.hormiga);
          const ex = this.excavaciones.get(c.hormiga);
          if (a && ex?.fase === 'lista' && !tranquilo) a.especial = { accion: 'celebrar', desde: ahora, hasta: ahora + 1500 };
        }
        if (c.estado === 'esperando_visto_bueno' && u) {
          this.destellos(u.sala.x + u.sala.w / 2, u.sala.y + 10, '#F5B70A');
          // Levanta su avance como trofeo: "¡quedó!".
          const a = this.actores.get(c.hormiga);
          const ex = this.excavaciones.get(c.hormiga);
          if (a && ex?.fase === 'lista' && !tranquilo && !a.especial && !a.ruta.length) a.especial = { accion: 'trofeo', desde: ahora, hasta: ahora + 1300 };
        }
      }
    }
    if (!primera && previo) {
      for (const clave of RAMAS) {
        const suyas = estado.camaras.filter((c) => c.hormiga === clave && !esAlTerminar(c.clave));
        if (!suyas.length || !suyas.every((c) => c.estado === 'listo')) continue;
        if (suyas.every((c) => this.camarasPrevias.get(c.id)?.estado === 'listo')) continue;
        this.terminoTodo(clave, ahora);
      }
    }
    this.camarasPrevias = new Map(estado.camaras.map((c) => [c.id, c]));

    // Ubicar o reubicar a cada quien.
    const mapaNuevo = !!mapaPrevio && mapaPrevio !== mapa;
    for (const a of this.actores.values()) {
      if (primera || cambioTamano || entraTranquilo || tranquilo) this.colocarEnMeta(a);
      else if (mapaNuevo && !a.ruta.length && !a.especial && a.meta && Math.abs(a.x - a.meta.x) < 1 && Math.abs(a.y - a.meta.y) < 1) {
        // Se agregó un ramal y todo se recorrió unos pixeles: quien estaba quieto se queda en su lugar nuevo.
        const ex = a.clave === 'gerenta' ? null : this.excavaciones.get(a.clave as ClaveRama);
        if (!ex || ex.fase === 'lista' || ex.fase === 'pendiente') this.colocarEnMeta(a);
      }
    }
    this.primera = false;
    this.revisarGlobos();
  }

  private reiniciar(): void {
    this.actores.clear();
    this.excavaciones.clear();
    this.particulas = [];
    this.pops = [];
    this.pozoFondo = 0;
    this.primera = true;
    this.camarasPrevias.clear();
    this.porLlegar.clear();
    this.ultimoMensajeDueno = '';
  }

  private asegurarActor(clave: ClaveHormiga, _ahora: number, _directo: boolean): Actor {
    let a = this.actores.get(clave);
    if (!a) {
      a = { clave, x: 0, y: 0, dir: 1, giro: 0, ruta: [], accion: 'parado', especial: null, meta: null, fase: Math.random() * 10, ultimaChispa: 0 };
      this.actores.set(clave, a);
      this.colocarEnMeta(a);
    }
    return a;
  }

  /** ¡fum! junto a la entrada: nubecita, brinquito y la Gerenta silba. */
  private aparecer(nueva: Actor, ahora: number): void {
    const mapa = this.mapa as Mapa;
    nueva.x = mapa.superficie.entradaX + 2;
    nueva.y = mapa.superficie.ras;
    nueva.especial = { accion: 'aparecer', desde: ahora, hasta: ahora + 750 };
    this.pop('fum', nueva.x, nueva.y - 26, ahora);
    this.humo(nueva.x, nueva.y - 6);
    const g = this.actores.get('gerenta');
    if (g && !this.tranquilo) g.especial = { accion: 'silbato', desde: ahora, hasta: ahora + 900 };
  }

  private colocarEnMeta(a: Actor): void {
    const m = this.metaDe(a);
    a.meta = m;
    a.x = m.x;
    a.y = m.y;
    a.dir = m.dir;
    a.giro = 0;
    a.ruta = [];
    a.accion = m.accion;
  }

  /* ───────────── ¿Qué debería estar haciendo? ───────────── */

  private rama(clave: ClaveHormiga): RamaUbicada | undefined {
    return this.mapa?.ramas.find((r) => r.clave === clave);
  }

  private fiesta(): boolean {
    return !!this.estado && (this.estado.negocio.etapa === 'resumen' || !!this.vista?.resumenAbierto);
  }

  metaDe(a: Actor): Meta {
    const mapa = this.mapa as Mapa;
    const sup = mapa.superficie;
    const estado = this.estado;
    if (a.clave === 'gerenta') {
      let accion: Accion = 'parado';
      if (!estado) accion = 'saludar';
      else if (this.fiesta()) accion = 'celebrar';
      // A4 · Ondea su bandera cuando alguien te necesita o tiene algo listo (tocarla lleva ahí).
      else if (gerentaLlama(estado)) accion = 'bandera';
      else if (estado.actividad.gerenta) accion = 'lupa';
      else if (estado.negocio.etapa === 'platica') accion = 'anotar';
      else if (!this.vista?.bajo) accion = 'senalar';
      return { x: sup.gerenta.x, y: sup.ras, dir: 1, accion, globo: null, camaraId: null };
    }
    const clave = a.clave as ClaveRama;
    const ex = this.excavaciones.get(clave);
    const rama = this.rama(clave);
    const llegada = sup.llegadas[Math.min(sup.llegadas.length - 1, this.indiceLlegada(clave))];
    if (!rama || !ex || ex.fase === 'pendiente') return { x: llegada.x, y: llegada.y, dir: -1, accion: 'parado', globo: null, camaraId: null };
    if (ex.fase === 'bajando' || ex.fase === 'excavando') return { x: mapa.pozo.x1 + 5, y: rama.nidoPiso, dir: 1, accion: 'excavar', globo: null, camaraId: null };

    const nido = { x: rama.nido.x + rama.nido.w / 2 + 2, y: rama.nidoPiso, dir: 1 as const };
    if (!estado) return { ...nido, accion: 'parado', globo: null, camaraId: null };
    if (this.fiesta()) return { ...nido, accion: 'celebrar', globo: null, camaraId: null };
    if (this.presentando === clave) return { ...nido, accion: 'esperar', globo: '¡Hola!', camaraId: null };
    const suyas = estado.camaras.filter((c) => c.hormiga === clave).sort((x, y) => x.orden - y.orden);
    const en = (c: Camara, accion: Accion, globo: string | null): Meta => {
      const u = mapa.camaras.get(c.id) as CamaraUbicada;
      return { x: u.puesto.x, y: u.piso, dir: u.puesto.dir, accion, globo, camaraId: c.id };
    };
    // A4 · Si te necesita, eso va primero. Sin globito sobre la habitación: ya trae su "?" grande.
    const necesita = suyas.find((c) => c.necesita && c.estado !== 'omitido' && c.estado !== 'listo');
    if (necesita && mapa.camaras.has(necesita.id)) return en(necesita, 'esperar', null);
    const tarea = suyas.find((c) => c.estado !== 'esperando_visto_bueno' && c.estado !== 'construyendo' && tareasPendientes(c, estado.tareas ?? []).length > 0);
    if (tarea && mapa.camaras.has(tarea.id)) return en(tarea, 'esperar', null);
    // Te hizo una pregunta en su plática (p. ej. la de su presentación): te espera en su nido.
    if (estado.hormigas.find((x) => x.clave === clave)?.estado === 'te_necesita') return { ...nido, accion: 'esperar', globo: '¿Me ayudas?', camaraId: null };
    const trabajando = suyas.filter((c) => c.estado === 'revisando' || c.estado === 'construyendo');
    // A4 · Trabajo en bucle: si revisa o construye varias a la vez, camina de una a otra (nunca salta).
    const enMapa = trabajando.filter((c) => mapa.camaras.has(c.id));
    if (enMapa.length) return en(enMapa[Math.floor(this.reloj / 6500) % enMapa.length], 'trabajar', null);
    const espera = suyas.find((c) => c.estado === 'esperando_visto_bueno');
    // A4 · Sin globito: la habitación ya trae su marca grande ("¿Te gusta?" o "¡Listo!").
    if (espera && mapa.camaras.has(espera.id)) return en(espera, 'esperar', null);
    const h = estado.hormigas.find((x) => x.clave === clave);
    if (h?.estado === 'termino') return { ...nido, accion: 'cafe', globo: null, camaraId: null };
    return { ...nido, accion: 'parado', globo: null, camaraId: null };
  }

  private indiceLlegada(clave: ClaveRama): number {
    const h = this.estado?.hormigas.find((x) => x.clave === clave);
    return h?.orden ?? RAMAS.indexOf(clave);
  }

  /* ───────────── Rutas por los túneles ───────────── */

  private planear(a: Actor, destino: Punto): Punto[] {
    const mapa = this.mapa as Mapa;
    const ras = mapa.superficie.ras;
    const cx = mapa.pozo.cx;
    const enSuperficie = (p: Punto) => p.y <= ras + 3;
    const ruta: Punto[] = [];
    if (enSuperficie(a) && enSuperficie(destino)) return [{ x: destino.x, y: destino.y }];
    if (enSuperficie(a)) {
      ruta.push({ x: cx, y: ras }, { x: cx, y: destino.y }, destino);
      return ruta;
    }
    if (enSuperficie(destino)) {
      ruta.push({ x: cx, y: a.y }, { x: cx, y: ras }, destino);
      return ruta;
    }
    if (Math.abs(a.y - destino.y) < 1) return [destino];
    ruta.push({ x: cx, y: a.y }, { x: cx, y: destino.y }, destino);
    return ruta;
  }

  /* ───────────── Avance en el tiempo ───────────── */

  /** Mueve todo. Devuelve true si algo sigue animándose (hay que seguir pintando). */
  avanzar(ahora: number): boolean {
    this.reloj = ahora;
    const mapa = this.mapa;
    if (!mapa) return false;
    const dt = Math.min(0.1, Math.max(0, (ahora - (this.ultimoT || ahora)) / 1000));
    this.ultimoT = ahora;
    const vista = this.vista;

    // Bajada: el pozo se excava y cada hormiguita pendiente baja a su nivel, una tras otra.
    if (vista?.bajo) {
      const objetivo = Math.max(mapa.suelo + 8, ...mapa.ramas.filter((r) => this.excavaciones.get(r.clave)?.fase !== 'pendiente').map((r) => r.fondo + 2));
      // Escalonadas: cada hormiguita arranca 0.6 s después de la anterior.
      const pendientes = mapa.ramas.filter((r) => this.excavaciones.get(r.clave)?.fase === 'pendiente');
      if (pendientes.length && ahora - this.bajoDesde > 450 && ahora - this.ultimaBajada > 600) {
        const r = pendientes[0];
        const ex = this.excavaciones.get(r.clave) as Excavacion;
        ex.fase = 'bajando';
        ex.desde = ahora;
        this.ultimaBajada = ahora;
      }
      const meta = Math.max(objetivo, this.pozoFondoObjetivo());
      if (this.tranquilo) this.pozoFondo = meta;
      else if (this.pozoFondo < meta) this.pozoFondo = Math.min(meta, Math.max(this.pozoFondo, mapa.suelo) + 260 * dt);
      else this.pozoFondo = meta;
    }

    for (const [clave, ex] of this.excavaciones) {
      if (ex.fase === 'excavando') {
        ex.progreso = Math.min(1, (ahora - ex.desde) / 700);
        if (Math.random() < 0.6) this.tierra(clave, ahora);
        if (ex.progreso >= 1) {
          ex.fase = 'lista';
          const a = this.actores.get(clave);
          if (a) a.especial = null;
        }
      }
    }

    // Llegadas en su turno (varias hormiguitas que el sondeo trajo juntas).
    for (const [clave, turno] of [...this.porLlegar]) {
      if (turno > ahora) continue;
      this.porLlegar.delete(clave);
      if (this.actores.has(clave)) continue;
      const nueva = this.asegurarActor(clave, ahora, this.tranquilo);
      if (!this.tranquilo) this.aparecer(nueva, ahora);
    }

    let animando = this.particulas.length > 0 || this.pops.length > 0 || !this.tranquilo || this.porLlegar.size > 0;
    for (const a of this.actores.values()) {
      if (this.moverActor(a, ahora, dt)) animando = true;
    }
    this.avanzarParticulas(dt, ahora);
    this.revisarGlobos();
    return animando;
  }

  private pozoFondoObjetivo(): number {
    const mapa = this.mapa as Mapa;
    let fondo = 0;
    for (const r of mapa.ramas) {
      const f = this.excavaciones.get(r.clave)?.fase;
      if (f === 'bajando') fondo = Math.max(fondo, r.nidoPiso + 2);
      if (f === 'excavando' || f === 'lista') fondo = Math.max(fondo, r.fondo + 2);
    }
    return fondo;
  }

  private moverActor(a: Actor, ahora: number, dt: number): boolean {
    if (a.especial && ahora >= a.especial.hasta) a.especial = null;
    const meta = this.metaDe(a);
    const cambioMeta = !a.meta || Math.abs(a.meta.x - meta.x) > 0.5 || Math.abs(a.meta.y - meta.y) > 0.5;
    a.meta = meta;
    if (this.tranquilo) {
      a.x = meta.x;
      a.y = meta.y;
      a.dir = meta.dir;
      a.giro = 0;
      a.ruta = [];
      a.accion = meta.accion;
      return false;
    }
    if (a.especial?.accion === 'aparecer') return true;
    const lejos = Math.abs(a.x - meta.x) >= 0.5 || Math.abs(a.y - meta.y) >= 0.5;
    if (cambioMeta || (lejos && a.ruta.length === 0)) a.ruta = lejos ? this.planear(a, meta) : [];
    // A4 · Si quedó en su lugar sin terminar de caminar (la pantalla cambió de alto y se le colocó directo),
    // igual excava: antes se quedaba "bajando" para siempre y su ramal nunca aparecía.
    if (!lejos && !a.ruta.length && a.clave !== 'gerenta' && this.excavaciones.get(a.clave as ClaveRama)?.fase === 'bajando') this.alLlegar(a, ahora);

    if (a.ruta.length) {
      const sig = a.ruta[0];
      const dx = sig.x - a.x;
      const dy = sig.y - a.y;
      const dist = Math.hypot(dx, dy);
      const rapida = a.clave === 'redes' ? 1.25 : 1;
      const vertical = Math.abs(dy) > Math.abs(dx);
      // Viajes largos: nunca más de ~2.5 s en total.
      const restante = a.ruta.reduce((s, p, i) => s + Math.hypot(p.x - (i ? a.ruta[i - 1].x : a.x), p.y - (i ? a.ruta[i - 1].y : a.y)), 0);
      const bajando = this.excavaciones.get(a.clave as ClaveRama)?.fase === 'bajando';
      const vel = Math.max((vertical ? VERTICAL : HORIZONTAL) * rapida * (bajando ? 1.8 : 1), restante / (bajando ? 1.6 : 2.5));
      const paso = vel * dt;
      if (dist <= paso) {
        a.x = sig.x;
        a.y = sig.y;
        a.ruta.shift();
      } else {
        a.x += (dx / dist) * paso;
        a.y += (dy / dist) * paso;
      }
      a.giro = vertical ? (dy > 0 ? 1 : -1) : 0;
      if (!vertical && Math.abs(dx) > 0.01) a.dir = dx > 0 ? 1 : -1;
      a.accion = 'caminar';
      if (a.ruta.length === 0) {
        a.giro = 0;
        a.dir = meta.dir;
        this.alLlegar(a, ahora);
      }
      return true;
    }
    a.giro = 0;
    a.dir = meta.dir;
    a.accion = meta.accion;
    const visible = a.especial?.accion ?? a.accion;
    if (visible === 'trabajar' || visible === 'excavar' || visible === 'cafe' || visible === 'celebrar' || visible === 'lupa' || visible === 'silbato') this.efectosDeOficio(a, ahora);
    return true;
  }

  private alLlegar(a: Actor, ahora: number): void {
    if (a.clave === 'gerenta') return;
    const ex = this.excavaciones.get(a.clave as ClaveRama);
    // Recién llamada, ya en la superficie: hace su gesto de oficio un ratito (escena 2).
    if ((!ex || ex.fase === 'pendiente') && !this.vista?.bajo && !a.saludo) {
      a.saludo = true;
      a.especial = { accion: 'trabajar', desde: ahora, hasta: ahora + 1600 };
      return;
    }
    if (ex && ex.fase === 'bajando') {
      ex.fase = 'excavando';
      ex.desde = ahora;
      ex.progreso = 0;
      this.pop('pum', a.x + 16, a.y - 30, ahora);
    }
  }

  /** A4 · ¡fum! al desbloquear un túnel en la presentación: nubecita, letrero y confeti en su nido. */
  desbloquear(clave: ClaveRama, ahora: number): void {
    const rama = this.rama(clave);
    if (!rama) return;
    const x = rama.nido.x + rama.nido.w / 2;
    const y = rama.nido.y + rama.nido.h / 2;
    this.humo(x, y);
    this.pop('fum', x, rama.nido.y - 6, ahora);
    this.confeti(x, y, ahora);
  }

  /* ───────────── Partículas ───────────── */

  private pop(texto: Pop['texto'], x: number, y: number, ahora: number, dura = 900): void {
    if (this.tranquilo) return;
    this.pops.push({ texto, x, y, desde: ahora, dura });
  }

  /**
   * A4 · Una hormiguita terminó TODAS sus habitaciones (cada una con su estrella): confeti en cada habitación de
   * su túnel, "¡listo!" sobre su nido y ella festeja un rato. Se nota de lejos que ese departamento quedó.
   */
  private terminoTodo(clave: ClaveRama, ahora: number): void {
    const mapa = this.mapa;
    const rama = this.rama(clave);
    if (!mapa || !rama || this.tranquilo) return;
    for (const u of mapa.camaras.values()) {
      if (u.hormiga !== clave) continue;
      this.confeti(u.sala.x + u.sala.w / 2, u.sala.y + 6, ahora);
      this.destellos(u.sala.x + u.sala.w / 2, u.sala.y + u.sala.h / 2, '#F5B70A');
    }
    this.pop('listo', rama.nido.x + rama.nido.w / 2, rama.nido.y - 8, ahora, 2200);
    const a = this.actores.get(clave);
    const ex = this.excavaciones.get(clave);
    if (a && ex?.fase === 'lista') a.especial = { accion: 'celebrar', desde: ahora, hasta: ahora + 2600 };
  }

  private humo(x: number, y: number): void {
    if (this.tranquilo) return;
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2;
      this.particulas.push({ x, y, vx: Math.cos(ang) * 16, vy: Math.sin(ang) * 8 - 4, g: 0, vida: 0, max: 0.6, color: '#FFFFFF', tam: 3, tipo: 'humo' });
    }
  }

  private tierra(clave: ClaveRama, _ahora: number): void {
    const a = this.actores.get(clave);
    const mapa = this.mapa as Mapa;
    const rama = this.rama(clave);
    const ex = this.excavaciones.get(clave);
    if (!a || !rama || !ex) return;
    const maxLargo = Math.max(...rama.pasillos.map((p) => Math.abs(p.hasta - p.desde)), 1);
    const frente = mapa.pozo.x1 + ex.progreso * maxLargo;
    const color = MUNDO.tierraClara[Math.min(2, rama.estrato)];
    for (let i = 0; i < 2; i++) {
      this.particulas.push({ x: frente, y: rama.nidoPiso - 6 - Math.random() * 10, vx: -10 - Math.random() * 30, vy: -30 - Math.random() * 30, g: 140, vida: 0, max: 0.6, color, tam: 1 + Math.round(Math.random()), tipo: 'cuadro' });
    }
  }

  private confeti(x: number, y: number, _ahora: number): void {
    if (this.tranquilo) return;
    const colores = ['#F5B70A', '#EC4899', '#0EA5E9', '#10B981', '#8B5CF6', '#F97316'];
    for (let i = 0; i < 14; i++) {
      this.particulas.push({ x, y, vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 40, g: 90, vida: 0, max: 1.2, color: colores[i % colores.length], tam: 1, tipo: i % 3 === 0 ? 'estrella' : 'cuadro' });
    }
  }

  private destellos(x: number, y: number, color: string): void {
    if (this.tranquilo) return;
    for (let i = 0; i < 5; i++) {
      this.particulas.push({ x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 12, vx: 0, vy: -6, g: 0, vida: 0, max: 0.8, color, tam: 1, tipo: 'destello' });
    }
  }

  private efectosDeOficio(a: Actor, ahora: number): void {
    if (this.tranquilo) return;
    const accion = a.especial?.accion ?? a.accion;
    const cada = accion === 'cafe' ? 900 : accion === 'celebrar' ? 1200 : 420;
    if (ahora - a.ultimaChispa < cada) return;
    a.ultimaChispa = ahora;
    const frente = a.x + a.dir * 10;
    const alto = a.y - 14;
    const P = this.particulas;
    if (accion === 'cafe') {
      P.push({ x: a.x + a.dir * 6, y: a.y - 8, vx: 0, vy: -5, g: 0, vida: 0, max: 1.2, color: '#FFFFFFAA', tam: 1, tipo: 'humo' });
      return;
    }
    if (accion === 'celebrar') {
      this.confeti(a.x, a.y - 16, ahora);
      return;
    }
    if (accion === 'excavar') return;
    switch (a.clave) {
      case 'marca':
        for (const color of ['#EC4899', '#F5C518', '#5BA4E6']) P.push({ x: frente + 4 * a.dir + Math.random() * 6 * a.dir, y: alto - 4 + Math.random() * 8, vx: a.dir * (4 + Math.random() * 8), vy: -10 - Math.random() * 10, g: 0, vida: 0, max: 0.7, color, tam: 1, tipo: 'destello' });
        break;
      case 'redes':
        P.push({ x: frente + 2 * a.dir, y: alto - 2, vx: 0, vy: 0, g: 0, vida: 0, max: 0.25, color: '#FFFFFF', tam: 3, tipo: 'destello' });
        if (Math.random() < 0.5) P.push({ x: a.x, y: a.y - 26, vx: (Math.random() - 0.5) * 6, vy: -12, g: 0, vida: 0, max: 1, color: Math.random() < 0.5 ? '#EC4899' : '#F5B70A', tam: 1, tipo: Math.random() < 0.5 ? 'corazon' : 'estrella' });
        break;
      case 'visibilidad':
        P.push({ x: frente + 4 * a.dir, y: alto, vx: a.dir * 20, vy: 0, g: 0, vida: 0, max: 0.7, color: '#7DD3FC', tam: 2, tipo: 'onda' });
        if (Math.random() < 0.35) P.push({ x: frente + 14 * a.dir, y: alto - 6, vx: 0, vy: -6, g: 0, vida: 0, max: 0.9, color: '#F5B70A', tam: 1, tipo: 'estrella' });
        break;
      case 'publicidad':
        P.push({ x: frente + 8 * a.dir, y: alto + 1, vx: a.dir * 26, vy: 0, g: 0, vida: 0, max: 0.6, color: '#FDBA74', tam: 3, tipo: 'onda' });
        break;
      case 'infraestructura':
        P.push({ x: frente + 8 * a.dir, y: a.y - 30, vx: 0, vy: 30, g: 60, vida: 0, max: 0.55, color: '#B9502F', tam: 2, tipo: 'bloque' });
        if (Math.random() < 0.4) P.push({ x: frente + Math.random() * 8 * a.dir, y: alto + 6, vx: 0, vy: -4, g: 0, vida: 0, max: 0.5, color: '#6EE7B7', tam: 1, tipo: 'destello' });
        break;
      case 'gerenta':
        if (accion === 'silbato') P.push({ x: a.x + 10, y: a.y - 18, vx: 22, vy: -4, g: 0, vida: 0, max: 0.6, color: '#FCD34D', tam: 2, tipo: 'onda' });
        else P.push({ x: frente + 6, y: alto - 4, vx: 0, vy: -4, g: 0, vida: 0, max: 0.5, color: '#FFFFFF', tam: 1, tipo: 'destello' });
        break;
    }
  }

  private avanzarParticulas(dt: number, ahora: number): void {
    for (const p of this.particulas) {
      p.vida += dt;
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particulas = this.particulas.filter((p) => p.vida < p.max).slice(-160);
    this.pops = this.pops.filter((p) => ahora - p.desde < p.dura);
  }

  /* ───────────── Globitos (capa HTML) ───────────── */

  globos(): GloboVisible[] {
    const lista: GloboVisible[] = [];
    for (const a of this.actores.values()) {
      // A4 · La Gerenta trabaja en su escritorio con su frase viva (vuelta del dueño §1.2).
      if (a.clave === 'gerenta') {
        const frase = a.accion === 'lupa' && !a.ruta.length ? this.estado?.actividad.gerenta?.trim() : null;
        if (frase) lista.push({ clave: a.clave, x: a.x, y: a.y - 30, texto: frase, viva: true });
        continue;
      }
      if (a.accion !== 'esperar' || !a.meta?.globo || a.ruta.length) continue;
      lista.push({ clave: a.clave, x: a.x, y: a.y - 30, texto: a.meta.globo });
    }
    return lista;
  }

  /** Avisa a la capa HTML si cambió algo que ella dibuja: globitos, actores o ramales ya excavados. */
  private revisarGlobos(): void {
    const globos = this.globos()
      .map((g) => `${g.clave}:${Math.round(g.x)}:${Math.round(g.y)}:${g.texto}`)
      .join('|');
    const fases = [...this.excavaciones].map(([k, e]) => `${k}${e.fase === 'lista' ? 1 : 0}`).join('');
    const firma = `${globos}#${fases}#${[...this.actores.keys()].join(',')}`;
    if (firma !== this.firmaGlobos) {
      this.firmaGlobos = firma;
      this.alCambiarGlobos?.();
    }
  }

  /* ───────────── Pintar ───────────── */

  /**
   * Dos capas: la lenta (cielo, nubes, túneles, cámaras y globitos) se vuelve a pintar solo cuando algo
   * cambia o, si hay algo pulsando, unas 6 veces por segundo; la rápida (hormiguitas y partículas) va
   * encima en cada cuadro. Así el celular no repinta miles de pixeles 30 veces por segundo.
   */
  pintar(ctx: Ctx, fondo: HTMLCanvasElement, ahora: number, encima?: Ctx | null): void {
    const mapa = this.mapa;
    if (!mapa) return;
    if (!this.capa || this.capa.width !== mapa.ancho || this.capa.height !== mapa.alto) {
      this.capa = document.createElement('canvas');
      this.capa.width = mapa.ancho;
      this.capa.height = mapa.alto;
      this.llaveCapa = '';
    }
    const excavando = [...this.excavaciones.values()].map((e) => (e.fase === 'excavando' ? Math.round(e.progreso * 50) : e.fase[0])).join('');
    const pasoLento = this.tranquilo ? 0 : Math.floor(ahora / 160);
    const llave = `${this.version}|${Math.round(this.pozoFondo)}|${excavando}|${pasoLento}`;
    if (llave !== this.llaveCapa || fondo !== this.fondoCapa) {
      this.llaveCapa = llave;
      this.fondoCapa = fondo;
      const lenta = this.capa.getContext('2d') as Ctx;
      lenta.imageSmoothingEnabled = false;
      this.pintarCapaLenta(lenta, fondo, this.tranquilo ? 0 : pasoLento * 160);
    }
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, mapa.ancho, mapa.alto);
    ctx.drawImage(this.capa, 0, 0);

    // Con un segundo lienzo, lo vivo (hormiguitas, flechita, chispas) se pinta ahí: ese lienzo va ENCIMA de las
    // miniaturas enmarcadas de las habitaciones, para que la hormiguita nunca quede detrás de su cuadro.
    if (encima) {
      encima.imageSmoothingEnabled = false;
      encima.clearRect(0, 0, mapa.ancho, mapa.alto);
      ctx = encima;
    }

    // Hormiguitas (de atrás hacia adelante).
    const actores = [...this.actores.values()].sort((x, y) => x.y - y.y);
    for (const a of actores) this.pintarActor(ctx, a, ahora);

    // Flechita sobre la hormiguita elegida ("aquí estás tú").
    const elegida = this.vista?.hormiga ? this.actores.get(this.vista.hormiga) : undefined;
    if (elegida && this.estado) {
      const salto = this.tranquilo ? 0 : Math.round(Math.abs(Math.sin(ahora / 260)) * 2);
      const x = Math.round(elegida.x);
      const y = Math.round(elegida.giro ? elegida.y - 16 : elegida.y - 31) - salto;
      rect(ctx, x - 4, y - 1, 9, 1, '#231F20');
      rect(ctx, x - 5, y, 11, 2, '#231F20');
      rect(ctx, x - 4, y, 9, 1, '#FFFFFF');
      rect(ctx, x - 3, y + 1, 7, 1, '#FFFFFF');
      rect(ctx, x - 3, y + 2, 7, 1, '#231F20');
      rect(ctx, x - 2, y + 2, 5, 1, '#FFFFFF');
      rect(ctx, x - 2, y + 3, 5, 1, '#231F20');
      rect(ctx, x - 1, y + 3, 3, 1, '#FFFFFF');
      rect(ctx, x - 1, y + 4, 3, 1, '#231F20');
      rect(ctx, x, y + 4, 1, 1, '#FFFFFF');
      rect(ctx, x, y + 5, 1, 1, '#231F20');
    }

    // Partículas y onomatopeyas.
    for (const p of this.particulas) this.pintarParticula(ctx, p);
    for (const p of this.pops) this.pintarPop(ctx, p, ahora);
  }

  private capa: HTMLCanvasElement | null = null;
  private llaveCapa = '';
  private fondoCapa: HTMLCanvasElement | null = null;
  /** Sube con cada foto nueva del estado o de la vista (invalida la capa lenta). */
  private version = 0;

  private capaFija: HTMLCanvasElement | null = null;
  private fondoFija: HTMLCanvasElement | null = null;
  private llaveFija = '';
  private mapaPintado: Mapa | null = null;
  private salas = new Map<string, { lienzo: HTMLCanvasElement; llave: string; x0: number; y0: number }>();

  /** Fondo + pozo + pasillos + nidos: solo cambia al excavar, al bajar o al cambiar la disposición. */
  private pintarFija(fondo: HTMLCanvasElement, iluminado: number): HTMLCanvasElement {
    const mapa = this.mapa as Mapa;
    if (!this.capaFija || this.capaFija.width !== mapa.ancho || this.capaFija.height !== mapa.alto) {
      this.capaFija = document.createElement('canvas');
      this.capaFija.width = mapa.ancho;
      this.capaFija.height = mapa.alto;
      this.llaveFija = '';
    }
    const vista = this.vista;
    const digs = mapa.ramas.map((r) => {
      const ex = this.excavaciones.get(r.clave);
      return ex ? (ex.fase === 'excavando' ? Math.round(ex.progreso * 60) : ex.fase[0]) : '-';
    });
    const llave = `${vista?.bajo ? 1 : 0}|${Math.round(this.pozoFondo)}|${digs.join(',')}|${Math.round(iluminado * 10)}`;
    if (llave !== this.llaveFija || this.mapaPintado !== mapa || this.fondoFija !== fondo) {
      this.llaveFija = llave;
      this.fondoFija = fondo;
      const ctx = this.capaFija.getContext('2d') as Ctx;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, mapa.ancho, mapa.alto);
      ctx.drawImage(fondo, 0, 0);
      if (!vista?.bajo) {
        // Antes de bajar, la tierra se ve apagadita.
        ctx.fillStyle = 'rgba(30, 14, 4, 0.18)';
        ctx.fillRect(0, mapa.suelo, mapa.ancho, mapa.alto - mapa.suelo);
      } else {
        pintarPozo(ctx, mapa, this.pozoFondo);
        for (const rama of mapa.ramas) {
          const ex = this.excavaciones.get(rama.clave);
          if (!ex) continue;
          const progreso = ex.fase === 'lista' ? 1 : ex.fase === 'excavando' ? ex.progreso : 0;
          pintarRama(ctx, mapa, rama, progreso, iluminado);
        }
        // Al principio el hormiguero está en penumbra; se enciende conforme apruebas (documento §4B).
        const penumbra = 0.26 * (1 - iluminado);
        if (penumbra > 0.01) {
          ctx.fillStyle = `rgba(28, 12, 4, ${penumbra.toFixed(3)})`;
          ctx.fillRect(0, mapa.suelo, mapa.ancho, mapa.alto - mapa.suelo);
        }
      }
    }
    return this.capaFija;
  }

  private pintarCapaLenta(ctx: Ctx, fondo: HTMLCanvasElement, ahora: number): void {
    const mapa = this.mapa as Mapa;
    const estado = this.estado;
    const vista = this.vista;
    const fiesta = this.fiesta();
    if (this.mapaPintado !== mapa) this.salas.clear();
    const total = estado?.camaras.length ?? 0;
    const encendidas = estado ? estado.camaras.filter((c) => c.estado === 'listo').length : 0;
    const iluminado = fiesta ? 1 : total ? encendidas / total : 0;

    ctx.clearRect(0, 0, mapa.ancho, mapa.alto);
    pintarCielo(ctx, mapa, ahora);
    ctx.drawImage(this.pintarFija(fondo, iluminado), 0, 0);
    this.mapaPintado = mapa;
    if (!vista?.bajo) return;

    const camarasPorId = new Map((estado?.camaras ?? []).map((c) => [c.id, c]));
    const paso = Math.floor(ahora / 160);
    for (const rama of mapa.ramas) {
      const ex = this.excavaciones.get(rama.clave);
      if (!ex) continue;
      const progreso = ex.fase === 'lista' ? 1 : ex.fase === 'excavando' ? ex.progreso : 0;
      const maxLargo = Math.max(...rama.pasillos.map((p) => Math.abs(p.hasta - p.desde)), 1);
      for (const u of rama.camaras) {
        const c = camarasPorId.get(u.id);
        if (!c) continue;
        const aparicion = ex.fase === 'lista' ? 1 : Math.max(0, Math.min(1, (progreso * maxLargo - u.distancia + 6) / 10));
        if (aparicion <= 0) continue;
        this.pintarSala(ctx, u, c, aparicion, paso, fiesta, ACENTO[rama.clave].base);
        // A4 · El "?" y el "¿Te gusta?" de cada habitación ya van grandes en la capa de botones.
      }
      // Rama elegida: marquito alrededor del nido.
      if (vista.hormiga === rama.clave && !vista.camaraId && ex.fase === 'lista') {
        esquinas(ctx, rama.nido.x - 4, rama.nido.y - 5, rama.nido.w + 8, rama.nido.h + 7, '#FFFFFF', '#231F20');
      }
    }

    // Fiesta: farolitos en el túnel central.
    if (fiesta) {
      for (let y = mapa.suelo + 14; y < this.pozoFondo; y += 22) {
        const prende = this.tranquilo || Math.floor(ahora / 400 + y) % 3 !== 0;
        rect(ctx, mapa.pozo.x0 + 3, y, 3, 3, prende ? '#FFE7A3' : '#E9B949');
        rect(ctx, mapa.pozo.x1 - 6, y + 11, 3, 3, prende ? '#E9B949' : '#FFE7A3');
      }
    }
  }

  /** Cada cámara en su propio lienzito: solo se vuelve a pintar si cambia su estado o su pulso. */
  private pintarSala(ctx: Ctx, u: CamaraUbicada, c: Camara, aparicion: number, paso: number, fiesta: boolean, acento: string): void {
    const mapa = this.mapa as Mapa;
    const seleccionada = this.vista?.camaraId === u.id;
    // Bucles de luz cuantizados (pixel art): parpadeo al revisar (10 pasos), pulso al esperarte (13 pasos).
    const ciclo = this.tranquilo || fiesta ? 0 : c.estado === 'revisando' ? 10 : c.estado === 'esperando_visto_bueno' ? 13 : 0;
    const fase = ciclo ? (paso + Math.round(u.sala.x / 7)) % ciclo : 0;
    // Sin miniatura (p. ej. una solución que no trae imagen), la cámara lista enseña su mueble y no un marco vacío.
    const miniatura = c.estado !== 'listo' || !c.entregableId || !!this.estado?.entregables.find((e) => e.id === c.entregableId)?.miniaturaUrl;
    const llave = `${c.estado}|${c.semaforo}|${c.necesita ? 1 : 0}|${c.progreso == null ? '' : Math.round(c.progreso * 40)}|${Math.round(aparicion * 12)}|${seleccionada ? 1 : 0}|${fiesta ? 1 : 0}|${fase}|${this.tranquilo ? 1 : 0}|${c.clave}|${miniatura ? 1 : 0}`;
    const x0 = u.sala.x - 6;
    const y0 = u.sala.y - 6;
    let entrada = this.salas.get(u.id);
    if (!entrada || entrada.x0 !== x0 || entrada.y0 !== y0) {
      const lienzo = document.createElement('canvas');
      lienzo.width = u.sala.w + 12;
      lienzo.height = u.piso + 3 - y0;
      entrada = { lienzo, llave: '', x0, y0 };
      this.salas.set(u.id, entrada);
    }
    if (entrada.llave !== llave) {
      entrada.llave = llave;
      const g = entrada.lienzo.getContext('2d') as Ctx;
      g.imageSmoothingEnabled = false;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, entrada.lienzo.width, entrada.lienzo.height);
      g.translate(-x0, -y0);
      const t = c.estado === 'revisando' ? fase * 163 : c.estado === 'esperando_visto_bueno' ? fase * 160 : 0;
      pintarCamara(g, mapa, u, c, { t, acento, aparicion, seleccionada, tranquilo: this.tranquilo, fiesta, miniatura });
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    ctx.drawImage(entrada.lienzo, x0, y0);
  }

  private poseDe(a: Actor, ahora: number): { pose: NombrePose; cuadro: number } {
    const accion = a.especial?.accion ?? a.accion;
    const t = ahora / 1000 + a.fase;
    const q = (fps: number, n: number) => (this.tranquilo ? 0 : Math.floor(t * fps) % n);
    switch (accion) {
      case 'trofeo':
        return { pose: 'cargar', cuadro: 1 };
      case 'caminar': {
        // Si va a construir, carga su avance (ladrillo, foto, cartelito…) sobre la cabeza.
        const destino = a.meta?.camaraId ? this.estado?.camaras.find((c) => c.id === a.meta?.camaraId) : undefined;
        const carga = a.giro === 0 && a.clave !== 'gerenta' && destino?.estado === 'construyendo';
        return { pose: carga ? 'cargar' : 'caminar', cuadro: q(6, 4) };
      }
      case 'trabajar':
        return { pose: 'trabajar', cuadro: q(5, CUADROS.trabajar) };
      case 'esperar':
        return { pose: 'esperar', cuadro: q(4, 4) };
      case 'celebrar':
      case 'aparecer': {
        if (this.tranquilo) return { pose: 'saltar', cuadro: 3 };
        const desde = a.especial?.desde ?? 0;
        const n = Math.floor((ahora - desde) / 170);
        return { pose: 'saltar', cuadro: accion === 'aparecer' ? Math.min(3, n) : n % 4 };
      }
      case 'excavar':
        return { pose: 'excavar', cuadro: q(6, 2) };
      case 'cafe':
        return { pose: 'cafe', cuadro: q(1.5, 2) };
      case 'saludar':
        return { pose: 'saludar', cuadro: this.tranquilo ? 1 : q(3, 2) };
      case 'asentir':
        return { pose: 'asentir', cuadro: q(4, 2) };
      case 'anotar':
        return { pose: Math.floor(t / 3) % 3 === 2 ? 'asentir' : 'anotar', cuadro: q(3, 2) };
      case 'lupa':
        return { pose: 'lupa', cuadro: q(3, 2) };
      case 'silbato':
        return { pose: 'silbato', cuadro: q(5, 2) };
      case 'senalar':
        return { pose: 'senalar', cuadro: q(2, 2) };
      case 'bandera':
        return { pose: 'bandera', cuadro: q(4, 2) };
      default: {
        if (a.clave === 'gerenta' && this.vista?.bajo && !this.tranquilo) {
          // Revisa su portapapeles y de vez en cuando señala hacia los túneles.
          const fase = Math.floor(t / 2.6) % 5;
          if (fase === 2) return { pose: 'anotar', cuadro: q(3, 2) };
          if (fase === 4) return { pose: 'senalar', cuadro: q(2, 2) };
        }
        return { pose: 'parado', cuadro: q(2.5, 4) };
      }
    }
  }

  private pintarActor(ctx: Ctx, a: Actor, ahora: number): void {
    const mapa = this.mapa as Mapa;
    const { pose, cuadro } = this.poseDe(a, ahora);
    const sprite = spriteHormiga(a.clave, pose, cuadro, a.dir, a.giro);
    // Halo cálido solo en los túneles oscuros (en una sala encendida no hace falta).
    const bajoTierra = a.y > mapa.suelo + 2;
    const enSala = !a.ruta.length && !!a.meta?.camaraId && (a.especial?.accion ?? a.accion) !== 'caminar';
    if (bajoTierra && a.giro === 0 && !enSala) halo(ctx, mapa, Math.round(a.x), Math.round(a.y));
    let dx: number;
    let dy: number;
    if (a.giro !== 0) {
      dx = Math.round(a.x - 12);
      dy = Math.round(a.y - 12);
    } else {
      // La grilla mira a la derecha con las patitas en la fila 23 y el cuerpo centrado en x≈11.
      dx = Math.round(a.x - (a.dir === 1 ? 11 : 12));
      dy = Math.round(a.y - 23);
    }
    // Sombrita.
    if (a.giro === 0) {
      ctx.fillStyle = 'rgba(30, 15, 5, 0.25)';
      ctx.fillRect(Math.round(a.x - 8), Math.round(a.y), 16, 1);
    }
    ctx.drawImage(sprite, dx, dy);
  }

  private pintarParticula(ctx: Ctx, p: Particula): void {
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    const k = 1 - p.vida / p.max;
    switch (p.tipo) {
      case 'cuadro':
      case 'bloque':
        rect(ctx, x, y, p.tam, p.tam, p.color);
        if (p.tipo === 'bloque') rect(ctx, x, y, p.tam + 1, 1, '#7F3320');
        break;
      case 'estrella':
        rect(ctx, x, y - 1, 1, 3, p.color);
        rect(ctx, x - 1, y, 3, 1, p.color);
        break;
      case 'corazon':
        rect(ctx, x - 1, y, 1, 1, p.color);
        rect(ctx, x + 1, y, 1, 1, p.color);
        rect(ctx, x - 1, y + 1, 3, 1, p.color);
        rect(ctx, x, y + 2, 1, 1, p.color);
        break;
      case 'destello':
        rect(ctx, x, y, p.tam, p.tam, p.color);
        if (p.tam >= 3) {
          rect(ctx, x - 2, y + 1, p.tam + 4, 1, p.color);
          rect(ctx, x + 1, y - 2, 1, p.tam + 4, p.color);
        }
        break;
      case 'onda': {
        const r = Math.round(2 + (1 - k) * 6);
        const s = Math.sign(p.vx) || 1;
        for (let i = -r; i <= r; i++) {
          const ox = Math.round(Math.sqrt(Math.max(0, r * r - i * i)) * 0.5) * s;
          rect(ctx, x + ox, y + i, 1, 1, p.color);
        }
        break;
      }
      case 'humo': {
        const t = Math.max(1, Math.round(p.tam * (0.6 + k)));
        rect(ctx, x - 1, y - 1, t, t, p.color);
        break;
      }
    }
  }

  private pintarPop(ctx: Ctx, p: Pop, ahora: number): void {
    const t = (ahora - p.desde) / p.dura;
    const y = Math.round(p.y - t * 8);
    const filas = p.texto === 'fum' ? TEXTO_FUM : p.texto === 'listo' ? TEXTO_LISTO : TEXTO_PUM;
    const ancho = filas[0].length * 2;
    const x0 = Math.round(p.x - ancho / 2);
    // Contorno oscuro + relleno blanco, a 2× para que se lea.
    for (let fy = 0; fy < filas.length; fy++) {
      for (let fx = 0; fx < filas[fy].length; fx++) {
        if (filas[fy][fx] !== 'X') continue;
        rect(ctx, x0 + fx * 2 - 1, y + fy * 2 - 1, 4, 4, '#231F20');
      }
    }
    for (let fy = 0; fy < filas.length; fy++) {
      for (let fx = 0; fx < filas[fy].length; fx++) {
        if (filas[fy][fx] !== 'X') continue;
        rect(ctx, x0 + fx * 2, y + fy * 2, 2, 2, p.texto === 'fum' ? '#FFFFFF' : '#FFE08A');
      }
    }
  }

  /** Para la capa HTML: dónde está cada hormiguita (pixeles de arte). */
  posicion(clave: ClaveHormiga): { x: number; y: number; giro: number } | null {
    const a = this.actores.get(clave);
    return a ? { x: a.x, y: a.y, giro: a.giro } : null;
  }

  /** Para pruebas y depuración. */
  resumen(): Record<string, unknown> {
    return {
      actores: [...this.actores.values()].map((a) => ({ clave: a.clave, x: Math.round(a.x), y: Math.round(a.y), accion: a.especial?.accion ?? a.accion, meta: a.meta?.accion, ruta: a.ruta.length })),
      excavaciones: Object.fromEntries([...this.excavaciones].map(([k, v]) => [k, v.fase])),
      pozo: Math.round(this.pozoFondo),
    };
  }
}

// "¡FUM!" y "¡PUM!" en letras pixel (3×5).
const TEXTO_FUM = ['X.XXX.X.X.X...X.X', '..X...X.X.XX.XX.X', 'X.XX..X.X.X.X.X.X', 'X.X...X.X.X...X..', 'X.X...XXX.X...X.X'];
const TEXTO_PUM = ['X.XXX.X.X.X...X.X', '..X.X.X.X.XX.XX.X', 'X.XXX.X.X.X.X.X.X', 'X.X...X.X.X...X..', 'X.X...XXX.X...X.X'];
const TEXTO_LISTO = ['X.X...X.XXX.XXX.XXX.X', '..X...X.X....X..X.X.X', 'X.X...X.XXX..X..X.X.X', 'X.X...X...X..X..X.X..', 'X.XXX.X.XXX..X..XXX.X'];

