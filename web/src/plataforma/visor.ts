/**
 * Lo que el panel de Deska muestra por su cuenta, sin marcos ni ventanas nuevas (el marco aislado no los
 * permite):
 *   - páginas del propio paquete (la landing de demostración), dentro de un contenedor o en una capa encima;
 *   - imágenes locales (`data:`, `blob:`) en una capa encima;
 *   - un aviso corto abajo cuando algo no se pudo hacer.
 * Solo lo usa la implementación del panel (`deska.ts`).
 */

const ENCIMA = 2147483000;
/** La región de avisos (la prueba del recorrido la busca por este id). */
const AVISO_ID = 'deska-aviso';

/** Ruta relativa a una página .html del paquete (p. ej. `./demo/landing.html`). */
export function esPaginaDelPaquete(url: string): boolean {
  if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('//')) return false;
  return /\.html?$/i.test(url.split(/[?#]/)[0] ?? '');
}

/** Imagen que ya vive en la página (no hay que pedirla a nadie). */
export function esImagenLocal(url: string): boolean {
  return /^data:image\//i.test(url) || /^blob:/i.test(url);
}

/* ───────────── Página del paquete dentro de un contenedor ───────────── */

const QUITAR = 'script,iframe,frame,frameset,object,embed,link,meta,base,noscript,template,portal';

const parrafo = (texto: string) => {
  const p = document.createElement('p');
  p.textContent = texto;
  p.style.cssText = 'margin:0;padding:16px;font:15px/1.4 system-ui,sans-serif;color:#5c534e';
  return p;
};

/** `html` y `body` no existen dentro de la sombra: sus reglas pasan a la envoltura `.pagina`. */
function adaptarCss(css: string): string {
  return css.replace(/@import[^;]*;/g, '').replace(/(^|[\s,{};>+~(])(html|body)(?=[\s,{.:#[>+~)]|$)/gm, '$1.pagina');
}

function pintar(sombra: ShadowRoot, html: string, base: string): void {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const css = Array.from(doc.querySelectorAll('style'), (s) => s.textContent ?? '').join('\n');
  doc.querySelectorAll(`style,${QUITAR}`).forEach((n) => n.remove());
  doc.querySelectorAll('*').forEach((el) => {
    for (const { name, value } of Array.from(el.attributes)) {
      if (/^on/i.test(name) || /^\s*(javascript|vbscript):/i.test(value) || name === 'srcdoc' || name === 'formaction') el.removeAttribute(name);
    }
  });
  doc.querySelectorAll('img[src]').forEach((img) => {
    try {
      img.setAttribute('src', new URL(img.getAttribute('src') ?? '', base).href);
    } catch {
      /* se queda como venía */
    }
  });
  const estilo = document.createElement('style');
  estilo.textContent = `:host{all:initial;display:block;min-height:100%}.pagina{min-height:100%}\n${adaptarCss(css)}`;
  const pagina = document.createElement('div');
  pagina.className = `pagina ${doc.body.className}`.trim();
  const estiloCuerpo = doc.body.getAttribute('style');
  if (estiloCuerpo) pagina.setAttribute('style', estiloCuerpo);
  pagina.append(...Array.from(doc.body.childNodes, (n) => document.importNode(n, true)));
  sombra.replaceChildren(estilo, pagina);
}

/** Muestra una página del paquete dentro de `contenedor`. Devuelve cómo quitarla. */
export function mostrarPagina(contenedor: HTMLElement, url: string): () => void {
  const anfitrion = document.createElement('div');
  anfitrion.style.cssText = 'width:100%;height:100%;overflow:auto;background:#fff';
  const sombra = anfitrion.attachShadow({ mode: 'open' });
  sombra.append(parrafo('Abriendo tu página…'));
  // En el panel ningún formulario navega: la vista previa tampoco.
  sombra.addEventListener('submit', (ev) => ev.preventDefault());
  contenedor.appendChild(anfitrion);
  let viva = true;
  let base = url;
  try {
    base = new URL(url, document.baseURI).href;
  } catch {
    /* se usa tal cual */
  }
  fetch(url)
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error('sin página'))))
    .then((html) => {
      if (viva) pintar(sombra, html, base);
    })
    .catch(() => {
      if (viva) sombra.replaceChildren(parrafo('No pudimos abrir la vista previa.'));
    });
  return () => {
    viva = false;
    anfitrion.remove();
  };
}

/* ───────────── Capa encima de todo ───────────── */

let cerrarCapa: (() => void) | null = null;

function abrirCapa(etiqueta: string, llenar: (cuerpo: HTMLElement) => (() => void) | void): void {
  cerrarCapa?.();
  const previo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const capa = document.createElement('div');
  capa.setAttribute('role', 'dialog');
  capa.setAttribute('aria-modal', 'true');
  capa.setAttribute('aria-label', etiqueta);
  capa.style.cssText = `position:fixed;inset:0;z-index:${ENCIMA};display:flex;flex-direction:column;gap:8px;padding:12px;background:rgba(35,31,32,.62);font-family:var(--fuente,system-ui,sans-serif)`;

  const barra = document.createElement('div');
  barra.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;color:#fff';
  const titulo = document.createElement('strong');
  titulo.textContent = etiqueta;
  titulo.style.cssText = 'font-size:16px';
  const cerrar = document.createElement('button');
  cerrar.type = 'button';
  cerrar.textContent = 'Cerrar';
  cerrar.style.cssText =
    'min-height:44px;padding:0 20px;border:0;border-radius:999px;background:var(--tarjeta,#fffdf9);color:var(--texto,#231f20);font:inherit;font-size:15px;font-weight:700;cursor:pointer';
  barra.append(titulo, cerrar);

  const cuerpo = document.createElement('div');
  cuerpo.style.cssText = 'flex:1;min-height:0;border-radius:var(--radio,16px);overflow:hidden;background:#fff;box-shadow:0 6px 24px rgba(35,31,32,.25)';
  capa.append(barra, cuerpo);
  document.body.appendChild(capa);
  // Mientras está abierta, lo de atrás no recibe foco ni clics (el aviso sigue hablando).
  const apagados: HTMLElement[] = [];
  for (const hijo of Array.from(document.body.children)) {
    if (hijo === capa || !(hijo instanceof HTMLElement) || hijo.id === AVISO_ID || hijo.inert) continue;
    hijo.inert = true;
    apagados.push(hijo);
  }
  const limpiar = llenar(cuerpo);

  const tecla = (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape') return;
    ev.stopPropagation();
    quitar();
  };
  function quitar() {
    limpiar?.();
    capa.remove();
    for (const hijo of apagados) hijo.inert = false;
    document.removeEventListener('keydown', tecla, true);
    if (cerrarCapa === quitar) cerrarCapa = null;
    previo?.focus();
  }
  cerrar.addEventListener('click', quitar);
  capa.addEventListener('click', (ev) => {
    if (ev.target === capa) quitar();
  });
  document.addEventListener('keydown', tecla, true);
  cerrarCapa = quitar;
  cerrar.focus();
}

export function abrirPagina(url: string): void {
  abrirCapa('Vista previa de tu página', (cuerpo) => mostrarPagina(cuerpo, url));
}

export function abrirImagen(url: string): void {
  abrirCapa('Tu archivo', (cuerpo) => {
    cuerpo.style.display = 'grid';
    cuerpo.style.placeItems = 'center';
    cuerpo.style.background = 'var(--fondo-suave,#f7f2ea)';
    const img = document.createElement('img');
    img.alt = 'Tu archivo';
    img.style.cssText = 'max-width:100%;max-height:100%;object-fit:contain;display:block';
    img.addEventListener('error', () => cuerpo.replaceChildren(parrafo('No pudimos mostrar este archivo aquí.')));
    img.src = url;
    cuerpo.appendChild(img);
  });
}

/* ───────────── Botón de respaldo dentro de un contenedor ───────────── */

export function ponerBotonAbrir(contenedor: HTMLElement, abrir: () => void): () => void {
  const caja = document.createElement('div');
  caja.style.cssText = 'width:100%;height:100%;display:grid;place-items:center;background:var(--fondo-suave,#f7f2ea)';
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.textContent = 'Abrir vista previa';
  boton.style.cssText =
    'min-height:44px;padding:0 20px;border:0;border-radius:999px;background:var(--texto,#231f20);color:#fff;font:inherit;font-weight:700;cursor:pointer';
  boton.addEventListener('click', abrir);
  caja.appendChild(boton);
  contenedor.appendChild(caja);
  return () => caja.remove();
}

/* ───────────── Aviso corto ───────────── */

let region: HTMLElement | null = null;
let relojAviso: ReturnType<typeof setTimeout> | null = null;

/** Aviso amable abajo de la pantalla, unos segundos. Nunca bloquea. */
export function avisar(texto: string): void {
  if (!document.body) return;
  if (!region || !region.isConnected) {
    region = document.createElement('div');
    region.id = AVISO_ID;
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    region.style.cssText = `position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:${ENCIMA + 1};max-width:min(92vw,520px);padding:12px 18px;border-radius:999px;background:var(--texto,#231f20);color:#fff;font:600 15px/1.35 var(--fuente,system-ui,sans-serif);box-shadow:0 6px 24px rgba(35,31,32,.25);text-align:center;pointer-events:none;opacity:0;transition:opacity .2s ease`;
    document.body.appendChild(region);
  }
  region.textContent = texto;
  region.style.opacity = '1';
  if (relojAviso) clearTimeout(relojAviso);
  relojAviso = setTimeout(() => {
    if (region) region.style.opacity = '0';
  }, 6000);
}
