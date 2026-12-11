/**
 * Implementación para el PANEL DE DESKA (marco aislado). Nombres del SDK según la referencia vigente:
 * https://deska.dev/docs/panel-sdk  ·  https://deska.dev/docs/panel-sandbox
 *
 * Reglas del marco que explican cada decisión de aquí:
 *  - Nada del puente funciona antes de `deska.ready()`; fuera de Deska nunca se resuelve (por eso los topes).
 *  - Todo llamado puede fallar con un `code` (`not_focused`, `declined`, `permission_denied`, …).
 *  - `openUrl`: solo https absoluto, con foco, uno por segundo; la primera vez por sitio Deska pregunta.
 *  - `clipboard.write`: hasta 64 KB, con foco. `files.save(blob, nombre)`: con foco, sin permiso.
 *  - `embed.attach`: solo hosts declarados en `embeds` (`"sdk": 2`); Deska la dibuja ENCIMA del panel.
 *  - Un enlace que navega dentro del marco desconecta el panel: aquí se intercepta.
 *  - `connect-src` bloquea `fetch('data:…')` y `fetch('blob:…')`: se resuelven en memoria (`lectura.ts`).
 */
import type { Plataforma } from './index';
import { blobLocal, instalarLecturaLocal } from './lectura';
import { abrirImagen, abrirPagina, avisar, esImagenLocal, esPaginaDelPaquete, mostrarPagina, ponerBotonAbrir } from './visor';

/** Lo que usamos de `window.deska`. Todo es opcional: una versión vieja de Deska puede no traerlo. */
export interface SdkDeska {
  ready?(): Promise<InicioDeska | undefined>;
  visible?: boolean;
  idle?: boolean;
  storage?: {
    get(clave: string): Promise<unknown>;
    set(clave: string, valor: unknown): Promise<unknown>;
    remove(clave: string): Promise<unknown>;
  };
  openUrl?(url: string): Promise<unknown>;
  clipboard?: { write(texto: string): Promise<unknown> };
  files?: { save(archivo: Blob, nombre?: string): Promise<boolean> };
  embed?: { attach(elemento: HTMLElement, url: string): Promise<{ remove(): unknown }> };
  setTitle?(titulo: string): Promise<unknown>;
  on?(evento: string, aviso: (datos: unknown) => void): () => void;
}

interface InicioDeska {
  panel?: { name?: string };
}

export function sdk(): SdkDeska | null {
  const d = (globalThis as { deska?: unknown }).deska;
  return d && typeof d === 'object' ? (d as SdkDeska) : null;
}

const codigo = (e: unknown): string => (e && typeof e === 'object' && 'code' in e ? String((e as { code: unknown }).code) : '');

function conTope<T>(promesa: Promise<T>, ms: number): Promise<T> {
  return new Promise((ok, mal) => {
    const reloj = setTimeout(() => mal(Object.assign(new Error('timeout'), { code: 'timeout' })), ms);
    promesa.then(
      (v) => {
        clearTimeout(reloj);
        ok(v);
      },
      (e) => {
        clearTimeout(reloj);
        mal(e);
      },
    );
  });
}

/* ───────────── Arranque ───────────── */

let listo: Promise<InicioDeska | null> | null = null;
let nombrePanel = '';

/** Le avisa a Deska que ya estamos (obligatorio) y guarda los datos de arranque. */
function prepararse(): Promise<InicioDeska | null> {
  if (!listo) {
    const d = sdk();
    listo = d?.ready
      ? d.ready().then(
          (inicio) => {
            nombrePanel = inicio?.panel?.name ?? '';
            return inicio ?? null;
          },
          () => null,
        )
      : Promise.resolve(null);
  }
  return listo;
}

/** El SDK ya respondió (con tope: fuera de Deska nunca responde). */
async function conDeska(ms = 5000): Promise<SdkDeska | null> {
  const d = sdk();
  if (!d) return null;
  try {
    await conTope(prepararse(), ms);
    return d;
  } catch {
    return null;
  }
}

/* ───────────── Enlaces ───────────── */

type Destino =
  | { tipo: 'web'; url: string }
  | { tipo: 'paquete'; url: string }
  | { tipo: 'imagen'; url: string }
  | { tipo: 'archivo'; url: string };

/** Qué hacer con una dirección: abrirla en el navegador, mostrarla aquí, guardarla, o nada. */
export function clasificarEnlace(url: string): Destino | null {
  const texto = String(url ?? '').trim();
  if (!texto) return null;
  if (esPaginaDelPaquete(texto)) return { tipo: 'paquete', url: texto };
  if (esImagenLocal(texto)) return { tipo: 'imagen', url: texto };
  if (/^data:/i.test(texto)) return { tipo: 'archivo', url: texto }; // un archivo que ya está en memoria
  let u: URL;
  try {
    u = new URL(texto);
  } catch {
    return null;
  }
  // Deska solo abre https; casi todo sitio con http también contesta en https.
  if (u.protocol === 'http:') u = new URL(`https:${u.href.slice('http:'.length)}`);
  if (u.protocol !== 'https:' || u.username || u.password || u.href.length > 2048) return null;
  return { tipo: 'web', url: u.href };
}

function avisoSinAbrir(url: string): void {
  const texto = String(url ?? '').trim();
  if (/^mailto:/i.test(texto)) avisar(`Escribe a ${decodeURIComponent(texto.slice(7).split('?')[0] ?? '')}`);
  else if (/^tel:/i.test(texto)) avisar(`Marca al ${decodeURIComponent(texto.slice(4))}`);
  else avisar('Este enlace no se puede abrir desde aquí.');
}

let marcaEnlace = 0;

/**
 * Red de seguridad: en el panel un `<a href>` que navega desconecta todo. Cualquier clic en un enlace se
 * detiene aquí; si la interfaz no lo abrió ella misma con `abrirEnlace`, lo abrimos nosotros.
 */
function instalarRedDeSeguridad(abrir: (url: string) => void): void {
  const enlaceDe = (ev: Event): Element | null => {
    for (const nodo of ev.composedPath()) {
      if (nodo instanceof HTMLAnchorElement && nodo.hasAttribute('href')) return nodo;
      if (nodo instanceof SVGAElement && (nodo.hasAttribute('href') || nodo.hasAttribute('xlink:href'))) return nodo;
    }
    return null;
  };
  window.addEventListener(
    'click',
    (ev) => {
      const a = enlaceDe(ev);
      if (!a) return;
      const href = (a.getAttribute('href') ?? a.getAttribute('xlink:href') ?? '').trim();
      if (href.length > 1 && href.startsWith('#')) return; // saltos dentro de la misma página
      ev.preventDefault();
      if (!href || href === '#' || a.hasAttribute('download')) return;
      const marca = performance.now();
      setTimeout(() => {
        if (marcaEnlace < marca) abrir(href);
      }, 0);
    },
    true,
  );
  window.addEventListener(
    'auxclick',
    (ev) => {
      if (enlaceDe(ev)) ev.preventDefault();
    },
    true,
  );
  // Ningún formulario navega en el panel (form-action 'none'); la interfaz maneja el envío ella misma.
  window.addEventListener('submit', (ev) => ev.preventDefault(), true);
}

/* ───────────── Guardar archivos ───────────── */

const EXTENSIONES: Record<string, string> = {
  'application/pdf': 'pdf',
  'text/plain': 'txt',
  'application/zip': 'zip',
  'text/csv': 'csv',
  'application/json': 'json',
};

function extensionDe(tipo: string): string {
  const base = tipo.split(';')[0].trim().toLowerCase();
  return EXTENSIONES[base] ?? (base.split('/')[1]?.replace(/[^a-z0-9]/g, '').slice(0, 5) || 'bin');
}

const NO_SE_GUARDO: Record<string, string> = {
  not_focused: 'Haz clic dentro de esta ventana y vuelve a intentarlo.',
  too_large: 'Este archivo pesa demasiado para guardarlo desde aquí.',
  declined: 'Ya tienes abierta una ventana para guardar. Ciérrala y vuelve a intentarlo.',
  storage_full: 'Tu equipo no tiene espacio para guardar este archivo.',
};

/* ───────────── Visibilidad ───────────── */

function estaVisible(): boolean {
  // Solo vale el aviso de Deska. Dentro de sus marcos `document.visibilityState` puede decir "hidden"
  // aunque el panel se esté viendo (pasa en su navegador de vista previa), y eso dejaría todo congelado.
  return sdk()?.visible !== false;
}

/* ───────────── El panel ───────────── */

let instalado = false;

function instalar(abrir: (url: string) => void): void {
  if (instalado || typeof document === 'undefined') return;
  instalado = true;
  void prepararse();
  // La CSP del marco bloquea `fetch` de `data:` y `blob:`; la interfaz los usa para bajar y guardar.
  instalarLecturaLocal();
  // La especificación visual es fija: que el tema oscuro de Deska no cambie controles ni barras.
  // Y cuando el panel no se ve, las animaciones se pausan.
  const estilo = document.createElement('style');
  estilo.textContent =
    'html{color-scheme:light!important}' +
    'html.deska-oculto *,html.deska-oculto *::before,html.deska-oculto *::after{animation-play-state:paused!important}';
  document.head.appendChild(estilo);
  const marcar = () => document.documentElement.classList.toggle('deska-oculto', !estaVisible());
  sdk()?.on?.('visibility', marcar);
  document.addEventListener('visibilitychange', marcar);
  void prepararse().then(marcar);
  instalarRedDeSeguridad(abrir);
}

const memoria = new Map<string, string>();

export function crearPanel(origenApi: string): Plataforma {
  const hostApi = (() => {
    try {
      return origenApi ? new URL(origenApi).host : '';
    } catch {
      return '';
    }
  })();

  let tituloPendiente: string | null = null;
  let relojTitulo: ReturnType<typeof setTimeout> | null = null;
  let ultimoTitulo = '';

  const panel: Plataforma = {
    nombre: 'deska',
    origenApi,

    abrirEnlace(url) {
      marcaEnlace = performance.now();
      const destino = clasificarEnlace(url);
      if (!destino) return avisoSinAbrir(url);
      if (destino.tipo === 'paquete') return abrirPagina(destino.url);
      if (destino.tipo === 'imagen' || destino.tipo === 'archivo') {
        // Lo que ya está en memoria: si es imagen se muestra aquí; si no (un PDF que subió el dueño), se guarda.
        const blob = blobLocal(destino.url);
        if (destino.tipo === 'imagen' && (!blob || !blob.type || /^image\//i.test(blob.type))) return abrirImagen(destino.url);
        if (!blob) return avisoSinAbrir(url);
        const nombre = (blob as Blob & { name?: string }).name || `archivo.${extensionDe(blob.type)}`;
        panel.guardarArchivo(blob, nombre).catch((e: unknown) => avisar(e instanceof Error ? e.message : 'No se pudo guardar el archivo.'));
        return;
      }
      const d = sdk();
      if (!d?.openUrl) return avisar('No pudimos abrir ese enlace.');
      d.openUrl(destino.url).catch((e: unknown) => {
        const c = codigo(e);
        if (c === 'declined' || c === 'rate_limited') return; // dijo que no, o doble clic: nada que decir
        if (c === 'not_focused') avisar('Haz clic dentro de esta ventana y vuelve a intentarlo.');
        else if (c === 'permission_denied') avisar('Deska no dejó abrir el enlace. Revisa los permisos de este panel.');
        else avisar('No pudimos abrir ese enlace.');
      });
    },

    async guardarArchivo(contenido, nombre) {
      const d = sdk();
      if (!d?.files?.save) throw new Error('Para guardar archivos desde aquí, actualiza tu app Deska.');
      try {
        await d.files.save(contenido, nombre.slice(0, 120)); // false = la persona canceló: está bien
      } catch (e) {
        throw new Error(NO_SE_GUARDO[codigo(e)] ?? 'No se pudo guardar el archivo. Vuelve a intentarlo.');
      }
    },

    async copiar(texto) {
      const d = sdk();
      if (!d?.clipboard?.write) return false;
      if (new Blob([texto]).size > 64 * 1024) return false; // Deska no copia más de 64 KB
      try {
        await conTope(d.clipboard.write(texto), 5000);
        return true;
      } catch {
        return false;
      }
    },

    async leer(clave) {
      const d = await conDeska();
      if (!d?.storage) return memoria.get(clave) ?? null;
      try {
        const valor = await conTope(d.storage.get(clave), 3000);
        if (valor == null) return null;
        const texto = typeof valor === 'string' ? valor : JSON.stringify(valor);
        memoria.set(clave, texto);
        return texto;
      } catch {
        return memoria.get(clave) ?? null;
      }
    },

    async guardar(clave, valor) {
      if (valor === null) memoria.delete(clave);
      else memoria.set(clave, valor);
      const d = await conDeska();
      if (!d?.storage) return;
      try {
        await conTope(valor === null ? d.storage.remove(clave) : d.storage.set(clave, valor), 3000);
      } catch {
        /* se queda en la memoria de esta sesión */
      }
    },

    incrustar(contenedor, url) {
      const destino = clasificarEnlace(url);
      if (!destino || destino.tipo === 'imagen' || destino.tipo === 'archivo') return null;
      if (destino.tipo === 'paquete') return mostrarPagina(contenedor, destino.url);
      const d = sdk();
      if (!d?.embed?.attach || !hostApi || new URL(destino.url).host !== hostApi) return null;
      let quitada = false;
      let manija: { remove(): unknown } | null = null;
      let respaldo: (() => void) | null = null;
      d.embed.attach(contenedor, destino.url).then(
        (m) => {
          if (quitada) void Promise.resolve(m.remove()).catch(() => undefined);
          else manija = m;
        },
        () => {
          if (!quitada) respaldo = ponerBotonAbrir(contenedor, () => panel.abrirEnlace(destino.url));
        },
      );
      return () => {
        quitada = true;
        try {
          void Promise.resolve(manija?.remove()).catch(() => undefined);
        } catch {
          /* ya no estaba */
        }
        respaldo?.();
      };
    },

    visible: estaVisible,

    alCambiarVisibilidad(aviso) {
      const oyente = () => aviso(estaVisible());
      const quitar = sdk()?.on?.('visibility', oyente);
      document.addEventListener('visibilitychange', oyente);
      return () => {
        quitar?.();
        document.removeEventListener('visibilitychange', oyente);
      };
    },

    ponerTitulo(texto) {
      const limpio = Array.from(String(texto ?? '').replace(/\s+/g, ' ').trim());
      const final = (limpio.length > 60 ? `${limpio.slice(0, 59).join('').trimEnd()}…` : limpio.join('')) || nombrePanel;
      if (!final || final === ultimoTitulo) return;
      tituloPendiente = final;
      if (relojTitulo) return;
      // Deska acepta a lo más 4 títulos por segundo: juntamos los cambios seguidos.
      relojTitulo = setTimeout(() => {
        relojTitulo = null;
        const t = tituloPendiente;
        tituloPendiente = null;
        if (!t || t === ultimoTitulo) return;
        ultimoTitulo = t;
        void sdk()?.setTitle?.(t).catch(() => undefined);
      }, 300);
    },
  };

  instalar((url) => panel.abrirEnlace(url));
  return panel;
}
