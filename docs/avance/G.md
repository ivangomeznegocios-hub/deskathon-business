# Carril G · avance
Actualizado: 16:05

## Tareas hijas abiertas a petición del coordinador (en segundo plano, no las sigo)
- 15:01 · E · Marca e imágenes = **T-11** (Antigravity · jigv · gemini-4-neon-xhigh)
  - 16:05 · T-11 avisó que terminó (su detalle está en `docs/avance/E.md`). No lo revisé: no es de mi carril.
- 15:01 · F · Redes, Google y Publicidad = **T-12** (Antigravity · Igmx · gemini-4-neon-xhigh)
  - 16:05 · T-12 avisó que terminó (su detalle está en `docs/avance/F.md`). No lo revisé: no es de mi carril.
- (yo soy T-10)

## Ya funciona
- **Compilación del panel**: `npm run build:panel` → `panel/` = `index.html` (SDK `/__deska/sdk.js` primero,
  un solo `app.js` clásico, sin `crossorigin`), `app.css` (fuentes dentro), `icon.svg`, `panel.json`,
  `demo/landing.html`. Sin `VITE_API` = **modo demostración** (simulado, sin red, `"sdk": 1`). Con
  `VITE_API=https://host` = producción: `network` y `embeds` = [host], `"sdk": 2`. Un `VITE_API` que no
  sea https con nombre detiene la compilación con un mensaje claro. Probado en los dos modos.
- **Validación**: `npm run validar:panel` en verde en los dos modos. Probado con una copia rota a propósito
  (detecta 14 problemas y sale con 1). El validador oficial del repo de ejemplos, sin cambios, también acepta
  el `panel/` de demostración.
- **Adaptador** `web/src/plataforma` con los nombres reales del SDK: `deska.openUrl`, `deska.files.save`,
  `deska.clipboard.write` (respaldo `false`), `deska.storage` (respaldo en memoria, con topes de tiempo),
  `deska.embed.attach` (solo el host del servidor; si no, `null`), `deska.visible` + evento `visibility`,
  `deska.ready()` al cargar, `deska.setTitle` (opcional `ponerTitulo`). **Nuevo (15:45):** en el panel,
  `fetch('data:…')` y `fetch('blob:…')` (que la CSP bloquea) se contestan en memoria (`lectura.ts`), así que
  bajar y guardar imágenes de la demostración o archivos que subió el dueño funciona sin tocar la interfaz.
  23 pruebas en verde (`npx vitest run web/src/plataforma`), tipos en verde.
- **Recorrido en vista previa idéntica a Deska** (marco aislado + CSP real), `node scripts/panel/recorrido.mjs`:
  inicio → plática (auto) → hormiguero → fichas de Marca/Redes/Visibilidad/Infraestructura →
  **«Copiar»** (sale por `clipboard.write`) → **«Me gusta» → «Descárgalo»** (sale por `files.save`; el ZIP del
  logo trae su texto y sus imágenes SVG) → resumen → **«Descargar todo mi paquete»** (ZIP con `LEEME.txt`
  completo), a 1100 × 720 con tema oscuro y claro de Deska; enlaces por `openUrl`; landing de
  demostración dentro del panel (con lo de atrás inerte); vista de celular a 390 y 740 px; pausa al
  ocultarse. **Cero errores de consola, cero bloqueos de la CSP, cero pedidos fallidos** (16:02). Capturas en `tmp/G/recorrido/`.
- **Barrido** (`node scripts/panel/barrido.mjs`): ahora sigue las importaciones desde `web/src/main.tsx`
  (74 archivos, incluye `shared/`) y separa lo que entra al panel de los bancos de prueba de desarrollo.
  15:51: **0 usos prohibidos en lo que entra al panel.** El `<iframe>` de
  `web/src/hormiguero/prueba-main.tsx` (banco de pruebas de A1) no entra al panel: no hace falta cambiarlo.
- **Capturas para publicar**: `PUBLICAR=web/panel-base/screenshots node scripts/panel/recorrido.mjs` deja
  5 capturas del panel solo (1098 × 719 y 388 × 843, ~60–120 KB). Probado en `tmp/G/publicar/`; no las
  metí al paquete todavía porque la interfaz sigue cambiando.
- **`docs/panel.md`**: 4 pasos para que Iván cargue la carpeta + sección técnica para el equipo.
- **Archivos propios en memoria** (16:02): una foto `blob:` se abre dentro del panel; un archivo que no es
  imagen (`blob:` o `data:`, p. ej. un PDF que subió el dueño) se guarda con `files.save` y su nombre, en vez de
  mostrarse roto. Probado en el recorrido y en pruebas (23 en verde).
- **Título del panel**: A2 ya llama `plataforma.ponerTitulo?.(…)` desde `web/src/barra/Barra.tsx`; en la
  vista previa se ve «HormigIA: Dulce Lupita · 38/100».

## En proceso
- Repetir barrido y recorrido conforme A1/A2 avanzan (los dos comandos de arriba; tardan ~2 min).

## Falta / bloqueado
- **Prueba dentro de la app Deska real**: no la puedo hacer yo (cargar una carpeta lo hace la persona;
  `panels_connected` solo ve paneles con permiso `agent`, y el nuestro no lo tiene). Pasos en `docs/panel.md`.
- Panel de producción: falta el host final del servidor (pedido en `docs/pedidos.md`).
- Capturas para publicar en la comunidad (`screenshots/`): generarlas con el comando de arriba cuando se
  congele la interfaz (06:30), y recompilar.
- Demostración: la foto que el dueño manda en la plática no sale en su mensaje (el simulado ignora los
  adjuntos; pedido con el cambio exacto). El recorrido lo marca como «·» y se pondrá en ✓ solo cuando lo arreglen.
- Pedidos abiertos al coordinador: `Access-Control-Allow-Origin: *` también en `/f/**` y que `/s/**` se
  deje incrustar; host final. (El de `bajar()` con `data:` ya no hace falta: lo resuelve el adaptador.)

## Decisiones
- **Nombre final del panel: HormigIA, id `hormigia`.** "DeskANT" y el id `deskant` no pasan: el validador
  oficial rechaza ids que empiezan con `deska` y nombres que "se leen como Deska"; deska.dev lo aplica al
  publicar. Para poder publicarlo (bono), HormigIA. Autor: Punto Empresarios Club. Categoría productivity.
- **Permisos: `open-url` y `clipboard-write`** (guardar archivos no pide permiso). Tamaño 1100 × 720.
- **Cómo compilar para producción:** `VITE_API=https://<host> npm run build:panel && npm run validar:panel`.
- `vite.config.ts`: un solo cambio (la función `panelDeDeska` carga `scripts/panel/vite-panel.mjs` solo en
  modo panel). Así, mis ajustes de compilación ya no reinician los servidores de desarrollo de nadie.
- La interfaz `Plataforma` no cambió; solo agregué `ponerTitulo?(texto)` opcional.
- Red de seguridad en el panel: todo clic en `<a href>` se detiene; si la interfaz no lo abrió con
  `abrirEnlace`, el adaptador lo abre con `deska.openUrl` (navegar dentro del marco desconecta el panel).
  Los envíos de formulario se detienen (`form-action 'none'`); la interfaz los maneja.
- Páginas del propio paquete (`./demo/landing.html`) e imágenes `data:`/`blob:`: se muestran dentro del
  panel (sombra de DOM, sin `<iframe>`, sin scripts de la página). Por eso en la demostración
  "Abrir vista previa" y la vista previa de la ficha sí muestran la landing.
- El tema oscuro de Deska no toca nuestros colores: el adaptador fija `color-scheme: light`.
- La capa de vista previa del adaptador (landing o imagen) es un diálogo modal: mientras está abierta, lo de
  atrás queda `inert` (el teclado no se escapa); Escape o «Cerrar» la quitan y el foco vuelve a donde estaba.
- Al ocultarse el panel, el adaptador agrega la clase `deska-oculto` a `<html>` (pausa animaciones CSS) y
  `plataforma.visible()` da `false` (el sondeo y el lienzo de A1 se pausan). `idle` (Deska sin foco) NO
  pausa: el dueño puede mirar a sus hormiguitas desde otra ventana.
- Lectura local en el panel: el adaptador envuelve `fetch` (solo `data:` y los `blob:` que creó la misma
  página, solo GET) y `URL.createObjectURL`/`revokeObjectURL` para recordar esos blobs. Todo lo demás pasa
  directo al `fetch` original. En la web no se instala.
- Vista previa local (`scripts/panel/vista-previa/`) = la del repo oficial (MIT) + `files.save` y `embed`
  de la referencia vigente; puerto 5186 (y 5187 para el panel). Playwright vive solo en `tmp/G/`.

## Lo que la documentación real dice distinto a lo que suponíamos (deska.dev/docs, 11 dic)
- El repo de ejemplos está **atrasado** respecto a deska.dev: su SDK de vista previa no trae
  `deska.files` ni `deska.embed`. La referencia vigente sí: **`files.save(blob, nombre)`** (sin permiso,
  con foco, abre el diálogo de guardar, devuelve true/false, 32 MB) y **`embed.attach(elemento, url)`**
  (host en `embeds`, `"sdk": 2`, https sin puerto; Deska la dibuja ENCIMA del panel).
- Permisos que existen: `notify`, `open-url`, `clipboard-write`, `account`, `agent` (+ `rooms`, `sync`).
- `openUrl`: solo `https` absoluto, ≤ 2048 caracteres, con foco, uno por segundo; la primera vez por sitio
  Deska le pregunta a la persona. `clipboard.write`: ≤ 64 KB, con foco; `navigator.clipboard` no sirve.
- `storage`: valores JSON, clave 1–256 caracteres, compartido por todas las copias del panel en el equipo.
- `type="module"` **sí** está permitido en Deska. Nosotros seguimos con un `app.js` clásico (más robusto).
- Un `<a href>` que navega dentro del marco **desconecta el panel** ("Disconnected" hasta recargar).
- El SDK pinta el tema de Deska (`--deska-*`) y pone `color-scheme` en `<html>`.
- CSP real: `connect-src` = paquete + hosts de `network`; **no** incluye `data:` ni `blob:` (comprobado:
  `fetch('data:…')` y `fetch('blob:…')` se bloquean). `img-src` sí permite `data:` y `blob:`.
  `frame-src 'none'`; `sandbox allow-scripts allow-forms` (sin descargas, ventanas ni mismo origen).
- Nombres y ids "que se leen como Deska" se revisan al publicar, no al cargar una carpeta.
