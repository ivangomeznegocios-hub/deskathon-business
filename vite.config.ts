import { cpSync, existsSync } from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

/**
 * Una sola interfaz, dos salidas:
 *   npm run build        → web/dist   (sitio público)
 *   npm run build:panel  → panel/     (panel de Deska: todo local, sin módulos ni recursos remotos)
 */
export default defineConfig(({ mode }) => {
  const esPanel = mode === 'panel';
  const raiz = process.cwd();
  const env = loadEnv(mode, raiz, '');
  const puertoApi = Number(process.env.PUERTO_API || env.PUERTO_API || 8787);
  const puertoWeb = Number(process.env.PUERTO_WEB || env.PUERTO_WEB || 5173);
  const api = `http://127.0.0.1:${puertoApi}`;

  return {
    root: 'web',
    envDir: raiz,
    base: esPanel ? './' : '/',
    plugins: [react(), ...(esPanel ? [panelDeDeska(raiz)] : [])],
    define: {
      __ES_PANEL__: JSON.stringify(esPanel),
    },
    build: {
      outDir: esPanel ? '../panel' : 'dist',
      emptyOutDir: true,
      target: 'es2022',
      sourcemap: false,
      modulePreload: false,
      // En el panel las fuentes viajan dentro del CSS: el marco aislado no puede pedirlas aparte.
      assetsInlineLimit: esPanel ? 400_000 : 4096,
      cssCodeSplit: false,
      rollupOptions: esPanel
        ? { output: { format: 'iife', inlineDynamicImports: true, entryFileNames: 'app.js', assetFileNames: 'app.[ext]' } }
        : {},
    },
    server: {
      host: '127.0.0.1',
      port: puertoWeb,
      strictPort: false,
      proxy: {
        '^/(api|f|s|l|recursos)/': { target: api, changeOrigin: false },
      },
    },
    preview: { host: '127.0.0.1', port: puertoWeb },
  };
});

/** Deja el panel como página clásica (sin type="module") y copia panel.json, ícono y capturas. */
function panelDeDeska(raiz: string): Plugin {
  return {
    name: 'deskant-panel',
    enforce: 'post',
    transformIndexHtml(html) {
      return html
        .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/g, '<script defer src="$1"></script>')
        .replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/g, '<link rel="stylesheet" href="$1">');
    },
    closeBundle() {
      const base = path.join(raiz, 'web', 'panel-base');
      if (existsSync(base)) cpSync(base, path.join(raiz, 'panel'), { recursive: true });
    },
  };
}
