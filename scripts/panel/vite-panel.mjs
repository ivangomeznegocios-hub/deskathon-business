/**
 * Compilación del PANEL DE DESKA (`npm run build:panel` → `panel/`). Carril G.
 * `vite.config.ts` carga este archivo solo en modo panel, así que cambiarlo no reinicia el servidor de
 * desarrollo de nadie.
 *
 *  - HTML clásico: primero el SDK de Deska (`/__deska/sdk.js`, lo sirve Deska dentro de cada panel) y luego
 *    un solo `app.js` sin módulos ni `crossorigin`.
 *  - Sin `VITE_API`: modo DEMOSTRACIÓN (recorrido simulado dentro del panel, sin red).
 *  - Con `VITE_API=https://host`: ese host queda declarado en `network` (para hablar con el servidor) y en
 *    `embeds` (vista previa de la landing con `deska.embed`, pide `"sdk": 2`).
 *  - `panel.json` final = `web/panel-base/panel.json` + lo de arriba. Todo `web/panel-base/` se copia tal cual.
 */
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const SDK = '<script src="/__deska/sdk.js"></script>';

/** Host https con nombre (sin puerto ni IP), como lo exige Deska para `network` y `embeds`. */
export function hostDelPanel(api) {
  const texto = String(api ?? '').trim();
  if (!texto) return '';
  let u;
  try {
    u = new URL(texto);
  } catch {
    throw new Error(`[panel] VITE_API no es una dirección válida: "${texto}"`);
  }
  const esIp = /^[\d.]+$/.test(u.hostname) || u.hostname.startsWith('[');
  if (u.protocol !== 'https:' || u.port || u.username || u.password || esIp || !u.hostname.includes('.')) {
    throw new Error(
      `[panel] VITE_API debe ser https://nombre.dominio, sin puerto ni IP (recibí "${texto}"). ` +
        'Deska solo deja al panel hablar con hosts https declarados. Para probar sin servidor, compila sin VITE_API (modo demostración).',
    );
  }
  return u.hostname.toLowerCase();
}

/** Manifiesto final, con las llaves en el orden de la documentación de Deska. */
export function manifiestoFinal(base, host) {
  const orden = ['schema', 'id', 'name', 'version', 'description', 'author', 'icon', 'color', 'category', 'permissions', 'network', 'embeds', 'sdk', 'contributes'];
  const m = { ...base, network: host ? [host] : [] };
  if (host) {
    m.embeds = [host];
    m.sdk = Math.max(2, Number(base.sdk) || 1);
  } else {
    delete m.embeds;
    m.sdk = Number(base.sdk) || 1;
  }
  const final = {};
  for (const llave of orden) if (llave in m) final[llave] = m[llave];
  for (const llave of Object.keys(m)) if (!(llave in final)) final[llave] = m[llave];
  return final;
}

/** Deja el HTML como lo pide Deska: SDK primero, script clásico, nada de `crossorigin`. */
export function htmlDelPanel(html) {
  let conSdk = false;
  const salida = html
    .replace(/<script\b([^>]*)\bsrc="([^"]+)"([^>]*)><\/script>/g, (todo, antes, src, despues) => {
      if (!/\btype="module"/.test(`${antes} ${despues}`)) return todo;
      conSdk = true;
      return `${SDK}\n    <script defer src="${src}"></script>`;
    })
    .replace(/\s+crossorigin(="[^"]*")?(?=[\s>])/g, '');
  if (conSdk) return salida;
  // Sin script de la app no debería pasar; aun así, el SDK siempre va.
  return salida.replace(/<head>/, `<head>\n    ${SDK}`);
}

export function pluginPanel(raiz, env = {}) {
  const host = hostDelPanel(env.VITE_API);
  const salida = path.join(raiz, 'panel');
  return {
    name: 'deskant-panel',
    enforce: 'post',
    config() {
      // Sin servidor: la interfaz usa el servidor simulado que corre dentro de la página.
      return host ? {} : { define: { 'import.meta.env.VITE_SIMULADO': JSON.stringify('1') } };
    },
    transformIndexHtml: {
      order: 'post',
      handler: (html) => htmlDelPanel(html),
    },
    closeBundle() {
      if (!existsSync(path.join(salida, 'index.html'))) return; // la compilación no terminó
      const base = path.join(raiz, 'web', 'panel-base');
      if (existsSync(base)) cpSync(base, salida, { recursive: true });
      const archivo = path.join(salida, 'panel.json');
      if (!existsSync(archivo)) {
        console.warn('[panel] Falta web/panel-base/panel.json: el panel no tiene manifiesto.');
        return;
      }
      const manifiesto = manifiestoFinal(JSON.parse(readFileSync(archivo, 'utf8')), host);
      writeFileSync(archivo, `${JSON.stringify(manifiesto, null, 2)}\n`);
      const modo = host ? `servidor https://${host}` : 'DEMOSTRACIÓN (recorrido simulado, sin red)';
      console.log(`\n[panel] ${manifiesto.name} ${manifiesto.version} listo en panel/ · ${modo}`);
      console.log('[panel] Revísalo con: npm run validar:panel');
    },
  };
}
