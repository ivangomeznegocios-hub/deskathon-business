#!/usr/bin/env node
// Vista previa del panel, igual que lo corre Deska: marco aislado, la misma CSP y el SDK en /__deska/sdk.js.
//
//   node scripts/panel/vista-previa/server.mjs                 sirve panel/ en http://127.0.0.1:5186/
//   node scripts/panel/vista-previa/server.mjs otra --port 5190
//
// Base: tools/preview/server.mjs de https://github.com/0xPasho/deska-panels-examples
// (MIT License, Copyright (c) 2026 Pasho). Cambios del carril G:
//   - reglas de paquete al día con deska.dev (../reglas-deska.mjs) y `worker-src blob:` como la CSP vigente;
//   - por omisión sirve `panel/` en el puerto 5186 (el panel queda en 5187);
//   - con `?agente=1` inyecta /__preview/agente.js en las páginas del panel: un ayudante SOLO de prueba que
//     recibe órdenes del anfitrión (clic, escribir, leer) y anota errores y bloqueos. Nunca va en el panel.
//
// Es un sustituto para probar rápido. La prueba final es cargar la carpeta en Deska.

import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { join, resolve, extname, dirname, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkPanelFolder } from '../reglas-deska.mjs'

const here = dirname(fileURLToPath(import.meta.url))

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
}

/** The policy Deska builds from a manifest (https://deska.dev/docs/panel-sandbox). */
export function buildPanelCsp(network, origin) {
  const hosts = network.map((h) => `https://${h}`)
  const withHosts = (base) => [...base, ...hosts].join(' ')
  return [
    "default-src 'none'",
    `script-src ${origin} 'unsafe-inline'`,
    `style-src ${origin} 'unsafe-inline'`,
    `img-src ${withHosts([origin, 'data:', 'blob:'])}`,
    `font-src ${withHosts([origin, 'data:'])}`,
    `media-src ${withHosts([origin, 'blob:'])}`,
    `connect-src ${withHosts([origin])}`,
    "form-action 'none'",
    "frame-src 'none'",
    'worker-src blob:',
    "object-src 'none'",
    "base-uri 'none'",
    'sandbox allow-scripts allow-forms',
  ].join('; ')
}

function parseArgs(argv) {
  const out = { port: 5186, dirs: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--port') out.port = Number(argv[++i])
    else out.dirs.push(a)
  }
  if (out.dirs.length === 0) out.dirs.push('panel')
  return out
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Cache-Control': 'no-store', ...headers })
  res.end(body)
}

async function servePanel(panel, req, res) {
  const url = new URL(req.url, 'http://x')
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Only GET and HEAD')
  let path = decodeURIComponent(url.pathname)
  const scriptHeaders = { 'Content-Type': TYPES['.js'], 'Content-Security-Policy': panel.csp, 'Access-Control-Allow-Origin': '*' }
  if (path === '/__deska/sdk.js') return send(res, 200, await readFile(join(here, 'sdk.js')), scriptHeaders)
  if (path === '/__preview/agente.js') return send(res, 200, await readFile(join(here, 'agente.js')), scriptHeaders)
  if (path.endsWith('/')) path += 'index.html'
  const rel = normalize(path).replace(/^[/\\]+/, '')
  const file = join(panel.dir, rel)
  const type = TYPES[extname(file).toLowerCase()]
  if (!type || !file.startsWith(panel.dir + sep) || rel.split(sep).some((s) => s.startsWith('.'))) {
    return send(res, 404, 'Not found')
  }
  try {
    let body = await readFile(file)
    if (extname(file).toLowerCase() === '.html' && url.searchParams.get('agente') === '1') {
      body = Buffer.from(String(body).replace(/<head>/i, '<head>\n    <script src="/__preview/agente.js"></script>'))
    }
    send(res, 200, req.method === 'HEAD' ? '' : body, {
      'Content-Type': type,
      'Content-Security-Policy': panel.csp,
      'X-Content-Type-Options': 'nosniff',
      'Access-Control-Allow-Origin': '*',
    })
  } catch {
    send(res, 404, 'Not found')
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const dirs = args.dirs.map((d) => resolve(d))
  const panels = []
  let port = args.port + 1
  for (const dir of dirs) {
    const check = await checkPanelFolder(dir)
    if (!check.ok) {
      console.error(`\n${dir}\n  ${check.errors.join('\n  ')}`)
      continue
    }
    for (const w of check.warnings) console.warn(`${check.manifest.id}: ${w}`)
    const origin = `http://127.0.0.1:${port}`
    const panel = { dir, port, origin, manifest: check.manifest, csp: buildPanelCsp(check.manifest.network, origin) }
    panels.push(panel)
    createServer((req, res) => servePanel(panel, req, res).catch(() => send(res, 500, 'Error'))).listen(port, '127.0.0.1')
    port++
  }
  if (panels.length === 0) {
    console.error('Ningún panel pasó las reglas. Compila primero: npm run build:panel')
    process.exit(1)
  }

  const hostFiles = { '/': 'host.html', '/host.js': 'host.js', '/host.css': 'host.css', '/themes.json': 'themes.json' }
  createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x')
    if (url.pathname === '/panels.json') {
      const list = panels.map((p) => ({ id: p.manifest.id, origin: p.origin, manifest: p.manifest }))
      return send(res, 200, JSON.stringify(list), { 'Content-Type': TYPES['.json'] })
    }
    const name = hostFiles[url.pathname]
    if (!name) return send(res, 404, 'Not found')
    send(res, 200, await readFile(join(here, name)), { 'Content-Type': TYPES[extname(name)] })
  }).listen(args.port, '127.0.0.1', () => {
    console.log(`Vista previa del panel: http://127.0.0.1:${args.port}/`)
    for (const p of panels) console.log(`  ${p.manifest.id.padEnd(22)} http://127.0.0.1:${args.port}/?panel=${p.manifest.id}&theme=light`)
  })
}

main()
