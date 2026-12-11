/**
 * Lo que no existe o se bloquea dentro del panel de Deska (https://deska.dev/docs/panel-sandbox).
 * Lo usan `scripts/validar-panel.mjs` (sobre el panel compilado) y `scripts/panel/barrido.mjs` (sobre web/src).
 *
 * Cada regla: `patron` (se busca línea por línea en el código fuente y en todo el archivo compilado),
 * `nivel` ('error' frena la validación; 'aviso' solo informa), `motivo`, `cambio` (el reemplazo con
 * `plataforma.*`) y `soloFuente` (solo tiene sentido en web/src, no en el compilado).
 */

export const REGLAS = [
  {
    id: 'almacenamiento',
    patron: /\b(localStorage|sessionStorage)\b/g,
    nivel: 'error',
    motivo: 'localStorage/sessionStorage no existen en el panel (truena al tocarlos)',
    cambio: 'plataforma.leer(clave) / plataforma.guardar(clave, valor)',
  },
  {
    id: 'indexeddb',
    patron: /\bindexedDB\b/g,
    nivel: 'error',
    motivo: 'indexedDB no existe en el panel',
    cambio: 'plataforma.leer / plataforma.guardar',
  },
  {
    id: 'cookies',
    patron: /\bdocument\.cookie\b/g,
    nivel: 'error',
    motivo: 'las cookies no existen en el panel',
    cambio: 'plataforma.leer / plataforma.guardar',
  },
  {
    id: 'eval',
    patron: /(^|[^.\w$])eval\s*\(|\bnew\s+Function\s*\(|(^|[^.\w$])Function\s*\(\s*["'`]|\bset(Timeout|Interval)\s*\(\s*["'`]/g,
    nivel: 'error',
    motivo: 'eval, new Function y los temporizadores con texto están bloqueados (sin unsafe-eval)',
    cambio: 'código normal compilado',
  },
  {
    id: 'webassembly',
    patron: /\bWebAssembly\b/g,
    nivel: 'error',
    motivo: 'WebAssembly no está disponible en el panel',
    cambio: 'hacerlo en el servidor',
  },
  {
    id: 'service-worker',
    patron: /\bserviceWorker\b/g,
    nivel: 'error',
    motivo: 'los service workers no existen en el panel',
    cambio: 'quitarlo',
  },
  {
    id: 'workers',
    patron: /\bnew\s+(Shared)?Worker\s*\(|\bimportScripts\s*\(/g,
    nivel: 'error',
    motivo: 'los workers no están disponibles en el panel',
    cambio: 'hacerlo en el hilo principal o en el servidor',
  },
  {
    id: 'ventanas',
    patron: /\bwindow\.open\s*\(/g,
    nivel: 'error',
    motivo: 'window.open está bloqueado en el panel',
    cambio: 'plataforma.abrirEnlace(url)',
  },
  {
    id: 'dialogos',
    patron: /\bwindow\.(alert|confirm|prompt)\s*\(|(^|[^.\w$'"`])(alert|confirm)\s*\(/g,
    nivel: 'error',
    motivo: 'alert/confirm/prompt no existen en el panel',
    cambio: 'un mensaje o botón dentro de la interfaz',
  },
  {
    id: 'marcos',
    patron: /createElement\(\s*["'`](iframe|frame|object|embed)["'`]\s*\)|<(iframe|frame|object|embed)\b/gi,
    nivel: 'error',
    motivo: 'el panel no puede tener marcos propios (frame-src none)',
    cambio: 'plataforma.incrustar(contenedor, url)',
  },
  {
    id: 'portapapeles',
    patron: /\bnavigator\.clipboard\b|\bexecCommand\s*\(\s*["'`]copy/g,
    nivel: 'error',
    motivo: 'Deska rechaza navigator.clipboard dentro del panel',
    cambio: 'plataforma.copiar(texto) (devuelve false si no se pudo)',
  },
  {
    id: 'navegacion',
    patron: /\blocation\.(assign|replace)\s*\(|\blocation\.href\s*=(?!=)|\b(window|document)\.location\s*=(?!=)/g,
    nivel: 'error',
    motivo: 'navegar dentro del marco desconecta el panel',
    cambio: 'plataforma.abrirEnlace(url) o cambiar la vista con el estado',
  },
  {
    id: 'modulo-remoto',
    patron: /\bimport\s*\(\s*["'`](https?:)?\/\//g,
    nivel: 'error',
    motivo: 'no se cargan scripts de otros sitios',
    cambio: 'incluirlo en el paquete',
  },
  {
    id: 'fuentes-remotas',
    patron: /fonts\.(googleapis|gstatic)\.com/g,
    nivel: 'error',
    motivo: 'Deska rechaza Google Fonts (las fuentes van dentro del paquete)',
    cambio: 'archivo .woff2 dentro del proyecto',
  },
  {
    id: 'pestana-nueva',
    patron: /\btarget\s*[:=]\s*\{?\s*["'`]_blank/g,
    nivel: 'aviso',
    motivo: 'un enlace con target _blank no abre nada en el panel (la red de seguridad del adaptador lo rescata)',
    cambio: '<button onClick={() => plataforma.abrirEnlace(url)}>',
  },
  {
    id: 'descarga',
    patron: /\.download\s*=(?!=)|\bdownload=\{|<a\b[^>]*\sdownload\b/g,
    nivel: 'aviso',
    motivo: '<a download> no funciona en el panel (sin permiso de descargas)',
    cambio: 'plataforma.guardarArchivo(blob, nombre) o acciones.descargarEntregable(e)',
  },
  {
    id: 'visibilidad',
    patron: /\bvisibilitychange\b|\bdocument\.(visibilityState|hidden)\b/g,
    nivel: 'aviso',
    soloFuente: true,
    motivo: 'en Deska un panel fuera de la vista sigue "visible" para el navegador',
    cambio: 'plataforma.visible() / plataforma.alCambiarVisibilidad(aviso)',
  },
];

/** Hosts que aparecen en el código pero no son pedidos de red (espacios de nombres XML, enlaces de ayuda). */
export const HOSTS_SIN_RED = new Set(['www.w3.org', 'react.dev', 'reactjs.org']);

/** Busca todas las reglas en un texto. Devuelve [{ regla, indice, fragmento }]. */
export function buscar(texto, reglas = REGLAS) {
  const hallazgos = [];
  for (const regla of reglas) {
    regla.patron.lastIndex = 0;
    let m;
    while ((m = regla.patron.exec(texto))) {
      const inicio = Math.max(0, m.index - 40);
      hallazgos.push({ regla, indice: m.index, fragmento: texto.slice(inicio, m.index + m[0].length + 40).replace(/\s+/g, ' ').trim() });
      if (m[0].length === 0) regla.patron.lastIndex++;
    }
  }
  return hallazgos;
}
