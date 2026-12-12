/**
 * "Descargar mi resumen": UNA sola página (un archivo .html) que abre en cualquier navegador, se ve bien en
 * celular y en computadora y trae su botón "Imprimir o guardar como PDF". Se arma en el navegador con lo que la
 * interfaz ya tiene; no se conecta a nada nuestro salvo las imágenes (direcciones completas a nuestros archivos).
 *
 * Seguridad: TODO lo que viene del estado (lo leído de internet incluido) se escapa: es dato, nunca código. Los
 * enlaces solo se ponen si son http(s). El único código es el del botón de imprimir, fijo y permitido por su
 * huella en la política de contenido (CSP) de la propia página.
 *
 * Función pura (pagina.test.ts).
 */
import {
  ELENCO,
  RAMAS,
  TEXTO_ESTADO_CAMARA,
  TEXTO_ESTADO_TAREA,
  TEXTO_SEMAFORO,
  type Camara,
  type ClaveHormiga,
  type ClaveRama,
  type Entregable,
  type EstadoNegocio,
  type Semaforo,
  type Tarea,
} from '../../../shared/contrato';
import { ordenDeAtaque } from '../../../shared/reductor';
import { balance, fraseBalance, ventaja, TEXTO_VENTAJA } from './competencia';
import { fechaLarga } from './seguimiento';

/** El único código de la página. Si cambia, cambia su huella (la prueba lo cuida). */
export const SCRIPT_IMPRIMIR = "document.getElementById('imprimir').addEventListener('click',function(){window.print()});";
export const HUELLA_SCRIPT = 'sha256-IcLpzmlTwKLTG1cpXxCHxGyx20mhnG5N6xlSbMZT3Gg=';

export interface DatosPagina {
  estado: EstadoNegocio;
  generadoEn: Date;
  /** Liga privada para volver a este negocio (o null si aquí no hay una que sirva). */
  liga: string | null;
  /** "2026-12-18" o null. */
  proximaRevision: string | null;
  /** SVG de cada retrato, dibujado por nuestros propios componentes. */
  retratos: Partial<Record<ClaveHormiga, string>>;
  /** Ruta propia ("/f/…") → dirección completa http(s); null si no hay. */
  url: (ruta: string | null | undefined) => string | null;
}

/* ───────────── Utilidades ───────────── */

export function esc(texto: unknown): string {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Solo http(s); cualquier otra cosa (javascript:, data:, rutas sueltas) se descarta. */
export function enlaceSeguro(url: string | null | undefined): string | null {
  if (!url) return null;
  const u = url.trim();
  if (!/^https?:\/\/[^\s"'<>]+$/i.test(u)) return null;
  return u;
}

/** Para <img>: http(s) o una imagen ya incrustada (data:image/…). En una imagen nunca corre código. */
export function imagenSegura(url: string | null | undefined): string | null {
  if (!url) return null;
  const u = url.trim();
  if (/^data:image\/(png|jpeg|webp|gif|svg\+xml)[;,]/i.test(u) && u.length < 400_000) return u;
  return enlaceSeguro(u);
}

const color = (hex: string) => (/^#[0-9a-f]{3,8}$/i.test(hex) ? hex : '#6b7280');

/** Un retrato solo entra si es un SVG limpio (sin código ni enlaces). */
function retratoSeguro(svg: string | undefined): string {
  if (!svg) return '';
  const s = svg.trim();
  if (!/^<svg[\s>]/i.test(s) || !/<\/svg>$/i.test(s)) return '';
  if (/<script|<foreignObject|\son\w+\s*=|javascript:|href\s*=|<image|<use/i.test(s)) return '';
  return s.replace(/\saria-label="[^"]*"/g, '').replace(/\srole="img"/g, '');
}

const FECHA = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });

const ESTADO_ENTREGABLE: Record<Entregable['estado'], string> = {
  pendiente: 'En preparación',
  construyendo: 'En preparación',
  en_revision: 'En preparación',
  listo: 'Listo: espera tu visto bueno',
  aprobado: 'Aprobado por ti',
  publicado: 'Publicado',
  descartado: '',
};

const TONO: Record<Semaforo, string> = { verde: '#15803d', amarillo: '#b45309', rojo: '#b91c1c', gris: '#6b7280' };

function chipSemaforo(s: Semaforo | null): string {
  if (!s) return '';
  return `<span class="chip" style="--c:${TONO[s]}">${esc(TEXTO_SEMAFORO[s])}</span>`;
}

function conQuien(h: ClaveRama | 'gerenta' | 'asesor'): string {
  if (h === 'asesor') return '<span class="con">Con una persona de Punto Empresarios</span>';
  const e = ELENCO[h];
  return `<span class="con" style="--h:${color(e.color)}">Pídeselo a ${esc(e.nombre)}</span>`;
}

/* ───────────── Secciones ───────────── */

function cabeza(d: DatosPagina, negocio: string): string {
  return `
<header class="cabeza">
  <p class="marca">DeskANT · Punto Empresarios</p>
  <h1>Resumen de ${esc(negocio)}</h1>
  <p class="fecha">Hecho el ${esc(FECHA.format(d.generadoEn))}</p>
  <p class="intro">Esto es lo que tu equipo de hormiguitas revisó y te dejó hecho. No es el final: siguen disponibles para pedirles más, mejorar lo que ya está o empezar algo nuevo.</p>
  <div class="acciones no-imprimir">
    <button type="button" id="imprimir" class="boton boton--principal">Imprimir o guardar como PDF</button>
    ${d.liga ? `<a class="boton" href="${esc(d.liga)}" rel="noopener">Volver con mis hormiguitas</a>` : ''}
  </div>
</header>`;
}

function calificacion(e: EstadoNegocio): string {
  const { antes, ahora, desglose, faltaRevisar } = e.puntaje;
  const subio = antes !== null && ahora !== null ? ahora - antes : null;
  const frase =
    ahora === null
      ? 'Todavía estamos revisando: tu calificación aparece cuando tus hormiguitas terminen.'
      : subio !== null && subio > 0
        ? `Subiste ${subio} ${subio === 1 ? 'punto' : 'puntos'} con lo que ya aprobaste, descargaste o publicaste.`
        : 'Cada solución que apruebes, descargues o publiques te sube puntos.';
  const ramas = desglose.filter((r) => e.hormigas.find((h) => h.clave === r.hormiga)?.activada !== false);
  const filas = ramas
    .map((r) => {
      const h = ELENCO[r.hormiga];
      return `<li style="--h:${color(h.color)}"><span class="desglose__nombre">${esc(h.nombre)}</span><span class="barra"><span class="barra__antes" style="width:${Math.max(0, Math.min(100, r.antes ?? 0))}%"></span><span class="barra__ahora" style="width:${Math.max(0, Math.min(100, r.ahora ?? 0))}%"></span></span><span class="desglose__num">${esc(r.antes ?? '--')} → <strong>${esc(r.ahora ?? '--')}</strong></span></li>`;
    })
    .join('');
  return `
<section class="seccion">
  <h2>Tu calificación</h2>
  <div class="nota">
    <div class="nota__caja"><span>Antes</span><strong class="nota__antes">${esc(antes ?? '--')}</strong></div>
    <span class="nota__flecha" aria-hidden="true">→</span>
    <div class="nota__caja nota__caja--ahora"><span>Ahora</span><strong>${esc(ahora ?? '--')}</strong><span>de 100</span></div>
  </div>
  <p class="centrado"><strong>${esc(frase)}</strong></p>
  ${faltaRevisar > 0 ? `<p class="suave centrado">${esc(faltaRevisar === 1 ? 'Una cosa no cuenta todavía' : `${faltaRevisar} cosas no cuentan todavía`)} porque nos falta tu captura.</p>` : ''}
  ${filas ? `<ul class="desglose">${filas}</ul>` : ''}
</section>`;
}

function palabras(e: EstadoNegocio): string {
  if (!e.cierre?.texto) return '';
  return `
<section class="seccion gerenta">
  <div class="gerenta__retrato">${retratoSeguroCache.get('gerenta') ?? ''}</div>
  <div><p class="gerenta__autor">La Gerenta</p><p>${esc(e.cierre.texto)}</p></div>
</section>`;
}

function primero(e: EstadoNegocio): string {
  const todas = ordenDeAtaque(e);
  if (todas.length === 0) return '';
  // Lo primero es lo que falta; lo que ya quedó no ocupa lugar arriba.
  const pendientes = todas.filter((c) => c.estado !== 'listo' && c.estado !== 'omitido');
  const lista = (pendientes.length ? pendientes : todas).slice(0, PRIMEROS);
  const resto = (pendientes.length ? pendientes : todas).length - lista.length;
  const filas = lista
    .map((c) => {
      const hecho = c.estado === 'listo';
      return `<li class="${hecho ? 'hecho' : ''}"><span class="num">${hecho ? '✓' : esc(c.ordenAtaque)}</span><div><strong>${esc(c.titulo)}</strong><p class="suave">${esc(hecho ? 'Ya quedó' : TEXTO_ESTADO_CAMARA[c.estado])}${c.porque ? ` · ${esc(c.porque)}` : ''}</p>${conQuien(c.hormiga)}</div></li>`;
    })
    .join('');
  return `
<section class="seccion">
  <h2>Lo que conviene hacer primero</h2>
  <ol class="ataque">${filas}</ol>
  ${resto > 0 ? `<p class="suave">Y ${esc(resto)} ${resto === 1 ? 'cosa más' : 'cosas más'}: las ves abajo, con cada hormiguita.</p>` : ''}
</section>`;
}

const PRIMEROS = 6;

/** Tareas del dueño (acuerdo D). Los estados guardados antes no las traen. */
function tareasDe(e: EstadoNegocio, camaraId: string): Tarea[] {
  return (e.tareas ?? []).filter((t) => t.camaraId === camaraId);
}

function camaraHtml(d: DatosPagina, c: Camara, entregables: Entregable[]): string {
  const ent = c.entregableId ? entregables.find((x) => x.id === c.entregableId && x.estado !== 'descartado') : undefined;
  const mini = ent ? imagenSegura(d.url(ent.miniaturaUrl)) : null;
  const publicada = ent ? enlaceSeguro(d.url(ent.publicadoUrl)) : null;
  const tareas = tareasDe(d.estado, c.id);
  return `<li class="camara">
    ${mini ? `<img class="mini" src="${esc(mini)}" alt="${esc(ent?.titulo ?? c.titulo)}">` : ''}
    <div class="camara__texto">
      <p class="camara__titulo"><strong>${esc(c.titulo)}</strong> ${chipSemaforo(c.semaforo)}</p>
      ${c.porque ? `<p class="suave">${esc(c.porque)}</p>` : ''}
      ${ent ? `<p class="entregable">Te dejó hecho: <strong>${esc(ent.titulo)}</strong> · ${esc(ESTADO_ENTREGABLE[ent.estado])}${publicada ? ` · <a href="${esc(publicada)}" rel="noopener">Verla publicada</a>` : ''}</p>` : `<p class="suave">${esc(TEXTO_ESTADO_CAMARA[c.estado])}</p>`}
      ${tareas.length ? `<ul class="tareas">${tareas.map((t) => `<li>${esc(t.titulo)} · <em>${esc(TEXTO_ESTADO_TAREA[t.estado] ?? '')}</em></li>`).join('')}</ul>` : ''}
    </div>
  </li>`;
}

function equipo(d: DatosPagina): string {
  const e = d.estado;
  const bloques = RAMAS.filter((r) => e.hormigas.find((h) => h.clave === r)?.activada)
    .map((r) => {
      const h = ELENCO[r];
      const camaras = e.camaras.filter((c) => c.hormiga === r).sort((a, b) => a.orden - b.orden);
      const listas = camaras.filter((c) => c.estado === 'listo').length;
      const p = e.puntaje.desglose.find((x) => x.hormiga === r);
      return `
  <article class="hormiga" style="--h:${color(h.color)}">
    <header class="hormiga__cabeza">
      <span class="retrato">${retratoSeguroCache.get(r) ?? ''}</span>
      <div><h3>${esc(h.nombre)}</h3><p class="suave">${h.area !== h.nombre ? `${esc(h.area)} · ` : ''}${esc(listas)} de ${esc(camaras.length)} ${camaras.length === 1 ? 'cosa terminada' : 'cosas terminadas'}${p && p.ahora !== null ? ` · ${esc(p.ahora)} de 100` : ''}</p></div>
    </header>
    ${camaras.length ? `<ul class="camaras">${camaras.map((c) => camaraHtml(d, c, e.entregables)).join('')}</ul>` : '<p class="suave">Todavía no empieza a revisar.</p>'}
    <p class="volver">¿Quieres más o algo distinto? Vuelve con <strong>${esc(h.nombre)}</strong>${d.liga ? ': abre tu liga y tócala.' : ' en DeskANT y tócala.'}</p>
  </article>`;
    })
    .join('');
  if (!bloques) return '';
  return `
<section class="seccion">
  <h2>Lo que hizo cada hormiguita</h2>
  ${bloques}
</section>`;
}

function alertas(e: EstadoNegocio): string {
  if (e.alertas.length === 0) return `<section class="seccion"><p class="bien">No encontramos alertas de riesgo.</p></section>`;
  const filas = e.alertas
    .map((a) => {
      const cam = a.camaraId ? e.camaras.find((c) => c.id === a.camaraId) : null;
      const fuente = enlaceSeguro(a.fuenteUrl);
      return `<li><strong>${esc(a.titulo)}</strong><p>${esc(a.texto)}</p>${fuente ? `<p class="suave">Fuente: <a href="${esc(fuente)}" rel="noopener">${esc(corta(fuente))}</a></p>` : ''}${cam ? conQuien(cam.hormiga) : ''}</li>`;
    })
    .join('');
  return `
<section class="seccion riesgo">
  <h2>Alertas de riesgo</h2>
  <ul class="lista">${filas}</ul>
</section>`;
}

function corta(url: string): string {
  const u = url.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/[?#].*$/s, '').replace(/\/+$/, '');
  return u.length > 48 ? `${u.slice(0, 47)}…` : u;
}

function competencia(e: EstadoNegocio): string {
  if (e.competidores.length === 0) return '';
  const tarjetas = e.competidores
    .slice(0, 3)
    .map((c) => {
      const frase = fraseBalance(balance(c));

      const sitio = enlaceSeguro(c.url);
      const fuente = enlaceSeguro(c.fuenteUrl);
      const filas = c.comparativa
        .map((f) => {
          const v = ventaja(f);
          return `<tr class="${v ? `v-${v}` : ''}"><th scope="row">${esc(f.aspecto)}${v ? `<span class="ventaja">${esc(TEXTO_VENTAJA[v])}</span>` : ''}</th><td>${esc(f.ellos)}</td><td class="tu">${esc(f.tu)}</td></tr>`;
        })
        .join('');
      return `<article class="rival">
    <h3>${esc(c.nombre)}</h3>
    <p class="suave">${esc(c.descripcion)}</p>
    ${frase ? `<p class="balance">${esc(frase)}</p>` : ''}
    ${filas ? `<table><thead><tr><th scope="col"></th><th scope="col">Ellos</th><th scope="col">Tú</th></tr></thead><tbody>${filas}</tbody></table>` : ''}
    <p class="suave">${sitio ? `<a href="${esc(sitio)}" rel="noopener">Su página</a> · ` : ''}${fuente ? `Fuente: <a href="${esc(fuente)}" rel="noopener">${esc(corta(fuente))}</a>` : ''}</p>
  </article>`;
    })
    .join('');
  return `
<section class="seccion">
  <h2>Cómo vas contra tu competencia</h2>
  <p class="suave">Solo con lo que ellos muestran en público, con su fuente. ${conQuien('visibilidad')}</p>
  <div class="rivales">${tarjetas}</div>
</section>`;
}

function asesor(e: EstadoNegocio): string {
  const contacto = e.cierre?.contactoAsesor ?? null;
  const url = enlaceSeguro(contacto?.url);
  if (e.asesor.length === 0 && !url) return '';
  return `
<section class="seccion asesor">
  <h2>Esto lo ve un asesor de Punto Empresarios</h2>
  <p>Son temas que se resuelven mejor platicando con una persona. Aquí te los dejamos anotados.</p>
  ${e.asesor.length ? `<ul class="lista">${e.asesor.map((a) => `<li><strong>${esc(a.tema)}</strong><p>${esc(a.nota)}</p></li>`).join('')}</ul>` : ''}
  ${url ? `<p><a class="boton boton--asesor" href="${esc(url)}" rel="noopener">${esc(contacto!.texto)}</a></p>` : ''}
</section>`;
}

function queSigue(d: DatosPagina): string {
  const e = d.estado;
  const contacto = enlaceSeguro(e.cierre?.contactoAsesor?.url);
  const activas = RAMAS.filter((r) => e.hormigas.find((h) => h.clave === r)?.activada);
  return `
<section class="seccion sigue">
  <h2>¿Qué sigue?</h2>
  <ul class="pasos">
    <li><strong>Seguir trabajando con tus hormiguitas.</strong> ${
      d.liga
        ? `Abre tu liga privada y toca a la que quieras: <a href="${esc(d.liga)}" rel="noopener">${esc(d.liga)}</a> <span class="suave">(no la compartas: quien la tiene, entra).</span>`
        : 'Abre DeskANT en el mismo lugar donde lo usaste y toca a la que quieras.'
    } ${activas.length ? `Siguen disponibles: ${esc(activas.map((r) => ELENCO[r].nombre).join(', '))}.` : ''}</li>
    ${contacto ? `<li><strong>Hablar con una persona de Punto Empresarios.</strong> <a href="${esc(contacto)}" rel="noopener">${esc(e.cierre!.contactoAsesor!.texto)}</a></li>` : ''}
    <li><strong>Tu próxima revisión.</strong> ${
      d.proximaRevision
        ? `La programaste para el ${esc(fechaLarga(d.proximaRevision))}. No te mandamos recordatorios: la fecha queda en DeskANT y en tu calendario si la agregaste.`
        : 'Cuando quieras, prográmala desde tu resumen en DeskANT (en 7 días, 15 días o un mes).'
    }</li>
  </ul>
</section>`;
}

/* ───────────── Estilos (sin fuentes ni recursos de otros sitios) ───────────── */

const CSS = `
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:#f7f2ea;color:#231f20;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
main{max-width:880px;margin:0 auto;padding:20px 16px 48px}
h1,h2,h3{line-height:1.2;margin:0}
h1{font-size:28px;font-weight:800}
h2{font-size:21px;font-weight:800;margin-bottom:12px}
h3{font-size:18px;font-weight:800}
p{margin:0}
a{color:#1d4ed8}
.suave{color:#5c534e;font-size:15px}
.centrado{text-align:center}
.cabeza{background:#fffdf9;border:1px solid #e6d5c3;border-radius:18px;padding:20px;display:grid;gap:8px}
.marca{font-weight:800;color:#b45309;letter-spacing:.02em}
.fecha{color:#5c534e}
.intro{font-size:17px}
.acciones{display:flex;flex-wrap:wrap;gap:10px;margin-top:6px}
.boton{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:10px 18px;border-radius:14px;border:1.5px solid #231f20;background:#fff;color:#231f20;font:inherit;font-weight:800;text-decoration:none;cursor:pointer}
.boton--principal{background:#231f20;color:#fff}
.boton--asesor{background:#3b6ea8;border-color:#3b6ea8;color:#fff}
.seccion{margin-top:18px;background:#fffdf9;border:1px solid #e6d5c3;border-radius:18px;padding:18px}
.nota{display:flex;align-items:center;justify-content:center;gap:16px;padding:12px 0}
.nota__caja{display:flex;flex-direction:column;align-items:center;font-weight:700;color:#5c534e}
.nota__caja strong{font-size:52px;line-height:1;color:#231f20}
.nota__caja .nota__antes{font-size:38px;color:#5c534e}
.nota__caja--ahora strong{color:#15803d}
.nota__flecha{font-size:30px;color:#5c534e}
.desglose{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:8px}
.desglose li{display:grid;grid-template-columns:minmax(90px,auto) 1fr auto;gap:10px;align-items:center}
.desglose__nombre{font-weight:800}
.barra{position:relative;height:12px;border-radius:99px;background:#efe7dc;overflow:hidden}
.barra span{position:absolute;inset:0 auto 0 0;border-radius:99px}
.barra__antes{background:color-mix(in srgb,var(--h) 30%,white);z-index:1}
.barra__ahora{background:var(--h)}
.desglose__num{white-space:nowrap;color:#5c534e}
.desglose__num strong{color:#231f20}
.gerenta{display:flex;gap:14px;align-items:flex-start;background:#fff8e8;border-color:#f6d79a}
.gerenta__retrato svg,.retrato svg{width:52px;height:52px;display:block}
.gerenta__autor{font-weight:800;color:#92400e}
.ataque{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.ataque li{display:flex;gap:12px;align-items:flex-start;padding:10px;border:1px solid #e6d5c3;border-radius:14px;background:#fff}
.ataque .num{flex:none;display:grid;place-items:center;width:34px;height:34px;border-radius:10px;background:#231f20;color:#fff;font-weight:800}
.ataque .hecho .num{background:#15803d}
.con{display:inline-block;justify-self:start;width:fit-content;margin-top:6px;padding:2px 10px;border-radius:99px;font-size:14px;font-weight:700;background:color-mix(in srgb,var(--h,#3b6ea8) 14%,white);color:#231f20;border:1px solid color-mix(in srgb,var(--h,#3b6ea8) 45%,white)}
.hormiga{border:1.5px solid color-mix(in srgb,var(--h) 40%,white);border-radius:16px;padding:14px;margin-top:12px;background:#fff}
.hormiga__cabeza{display:flex;gap:12px;align-items:center;margin-bottom:10px}
.camaras{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.camara{display:flex;gap:12px;align-items:flex-start;padding:10px;border-radius:12px;background:#faf6f0}
.mini{flex:none;width:96px;height:96px;object-fit:cover;border-radius:10px;border:1px solid #e6d5c3;background:#fff}
.camara__texto{display:grid;gap:4px;min-width:0}
.camara__titulo{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.chip{display:inline-block;padding:1px 9px;border-radius:99px;font-size:13px;font-weight:800;color:var(--c);border:1.5px solid var(--c);background:#fff}
.entregable{font-size:15px}
.tareas{margin:2px 0 0;padding-left:18px;font-size:15px}
.volver{margin-top:12px;padding:10px 12px;border-radius:12px;background:color-mix(in srgb,var(--h) 12%,white)}
.lista{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.lista li{padding:10px 12px;border-radius:12px;background:#fff;border:1px solid #e6d5c3;display:grid;gap:4px}
.riesgo{background:#fff1f0;border-color:#f7b4ae}
.riesgo h2{color:#991b1b}
.bien{font-weight:700;color:#14532d}
.rivales{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));margin-top:10px}
.rival{border:1px solid #e6d5c3;border-radius:14px;padding:12px;background:#fff;display:grid;gap:8px;align-content:start}
.balance{font-weight:700}
table{width:100%;border-collapse:collapse;font-size:15px}
th,td{padding:6px;border-bottom:1px solid #eee3d6;text-align:left;vertical-align:top}
thead th{color:#5c534e;font-size:13px}
td.tu{font-weight:700}
.ventaja{display:block;font-size:12px;font-weight:800;margin-top:2px}
.v-ellos .ventaja{color:#b91c1c}
.v-tu .ventaja,.v-pronto .ventaja{color:#15803d}
.asesor{background:#eef3f9;border-color:#a9c1dd}
.asesor h2{color:#1e3a5f}
.sigue{border:2px solid #231f20}
.pasos{margin:0;padding-left:20px;display:grid;gap:10px}
.pasos a{word-break:break-all}
.pie{margin-top:20px;text-align:center;color:#5c534e;font-size:14px}
@media (max-width:560px){
  h1{font-size:24px}
  .nota__caja strong{font-size:44px}
  .mini{width:72px;height:72px}
  .desglose li{grid-template-columns:1fr auto}
  .desglose .barra{grid-column:1/-1;grid-row:2}
}
@media print{
  @page{margin:14mm}
  body{background:#fff;font-size:12pt}
  main{max-width:none;padding:0}
  .no-imprimir{display:none!important}
  .seccion,.cabeza{border-color:#ccc;break-inside:auto}
  .rival,.camara,.ataque li,.lista li,.nota,.hormiga__cabeza,.volver{break-inside:avoid}
  h2,h3{break-after:avoid}
  *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  a{color:#1d4ed8}
}
`;

/* Los retratos se pasan una sola vez por llamada; se guardan aquí ya revisados. */
let retratoSeguroCache = new Map<ClaveHormiga, string>();

export function armarPaginaResumen(d: DatosPagina): string {
  retratoSeguroCache = new Map();
  for (const [k, v] of Object.entries(d.retratos) as [ClaveHormiga, string][]) {
    const s = retratoSeguro(v);
    if (s) retratoSeguroCache.set(k, s);
  }
  const negocio = d.estado.negocio.nombre?.trim() || 'tu negocio';
  const csp = `default-src 'none'; img-src https: http: data:; style-src 'unsafe-inline'; script-src '${HUELLA_SCRIPT}'; base-uri 'none'; form-action 'none'`;
  const cuerpo = [
    cabeza(d, negocio),
    calificacion(d.estado),
    palabras(d.estado),
    queSigue(d),
    competencia(d.estado),
    primero(d.estado),
    equipo(d),
    alertas(d.estado),
    asesor(d.estado),
  ].join('\n');
  return `<!doctype html>
<html lang="es-MX">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${esc(csp)}">
<meta name="referrer" content="no-referrer">
<title>${esc(`Resumen de ${negocio} · DeskANT`)}</title>
<style>${CSS}</style>
</head>
<body>
<main>
${cuerpo}
<p class="pie">Hecho con DeskANT de Punto Empresarios. Solo usamos información pública o que tú nos diste.</p>
</main>
<script>${SCRIPT_IMPRIMIR}</script>
</body>
</html>
`;
}
