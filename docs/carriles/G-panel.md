# Carril G · Panel de Deska

**Puerto web: 5186 · Temporales: `tmp/G/` · Bitácora: `docs/avance/G.md`**

## Qué construyes

La misma interfaz de DeskANT cargando **como panel dentro de la app Deska** (la carpeta `panel/`), validada con
el validador oficial, y el adaptador `web/src/plataforma` funcionando de verdad dentro del marco aislado del
panel. Es obligatorio para la entrega y vale el bono de la rúbrica del hackathon (+10 por panel de la comunidad
de Deska). El criterio del dueño: **"basta con que cargue en Deska como carpeta"** y que el recorrido se pueda
hacer ahí.

## Carpetas y archivos que SÍ puedes editar

- `web/panel-base/**` (manifiesto `panel.json`, ícono, capturas: lo que se copia tal cual a `panel/`).
- `web/src/plataforma/**`. **No cambies la interfaz `Plataforma`** (nombres ni firmas): el carril A2 y
  `web/src/estado` ya la usan. Puedes agregar cosas opcionales y corregir la implementación.
- `scripts/validar-panel.mjs` y `scripts/panel/**`.
- En `vite.config.ts`, **solo** la función `panelDeDeska` y las opciones de compilación que aplican cuando
  `esPanel` es verdadero. No toques lo demás (los otros carriles tienen su servidor de desarrollo corriendo
  con ese archivo; cada cambio se los reinicia: haz pocos cambios y bien probados).
- `docs/panel.md` (instrucciones para el dueño), `docs/avance/G.md`, `tmp/G/`.

Todo lo demás se pide en `docs/pedidos.md`. En particular `web/src/estado/**`, `web/index.html` y
`package.json` son del coordinador, y el resto de `web/src/**` es de A1 y A2.

## Lo que ya existe

- `npm run build:panel` (`vite build --mode panel`) ya genera `panel/`: un solo `app.js` clásico (IIFE, sin
  `type="module"` ni `crossorigin`), un `app.css` con las fuentes dentro como datos, y copia `web/panel-base/`
  (hoy vacía) a `panel/`. `panel/` está fuera de git por ahora (es resultado de compilar).
- `web/src/plataforma/index.ts`: adaptador con dos implementaciones, `web` y `deska`. La de Deska está escrita
  **a ciegas** (los nombres de métodos del SDK son supuestos). Tu trabajo es dejarla correcta.
- `__ES_PANEL__` (constante de compilación) dice si es la salida de panel. `VITE_API` es el origen del
  servidor (vacío en la web, dirección completa en el panel). `VITE_SIMULADO=1` (o `?simulado`) hace que la
  interfaz use el servidor simulado dentro del navegador, sin red: sirve para probar el panel completo sin
  servidor.
- `package.json` ya tiene `"validar:panel": "node scripts/validar-panel.mjs"` y `verificar` lo llama.

## Lo que creemos saber del panel de Deska (verifícalo todo en la documentación real)

- Un panel es una carpeta estática con `panel.json`, cargada en un marco aislado. El SDK se carga desde
  `/__deska/sdk.js` y expone `window.deska`.
- **No existen**: CDNs ni fuentes remotas, `localStorage`/`sessionStorage`/`indexedDB`/cookies, `eval`,
  WebAssembly, service workers, `<iframe>` propio (se usa algo como `deska.embed.attach`), navegación
  (se usa algo como `deska.openUrl`), `<a download>` (algo como `deska.files.save`), `alert/confirm/prompt`,
  `window.open`.
- Red: solo a hosts `https` declarados en el manifiesto, y el servidor debe contestar con
  `Access-Control-Allow-Origin: *`. Un panel que declara red no puede declarar agente.
- Deska rechaza nombres que se leen como "Deska". Plan: nombre **DeskANT** si el validador lo acepta; si no,
  **HormigIA** con id `hormigia`. Tamaño inicial 1100 × 720. Permisos mínimos necesarios: abrir enlaces,
  portapapeles, guardar archivos.
- Repo público de ejemplos: `https://github.com/0xPasho/deska-panels-examples` (carpeta `starter/`, validador
  `npm run validate`, vista previa `npm run preview`).

## Entregas, en orden

1. **Documentación real primero.** Clona el repo de ejemplos dentro de `tmp/G/` (un `git clone` ahí sí está
   permitido: no toca nuestro repo) y lee el README, `starter/`, el esquema del manifiesto, el SDK (nombres
   exactos para abrir enlaces, guardar archivos, portapapeles, memoria local, incrustar una página,
   visibilidad, tamaño) y cómo funcionan su validador y su vista previa. Si necesitas instalar sus
   dependencias, hazlo **dentro de `tmp/G/<repo>`**, jamás en la raíz del proyecto. Anota en tu bitácora lo
   que resultó distinto a lo de arriba.
2. **Manifiesto e ícono**: `web/panel-base/panel.json` e `icon.svg` (una hormiguita en pixel art hecha por
   código, color `#F59E0B`; sin recursos externos). Descripción en español llano: qué hace DeskANT para el
   dueño de un negocio.
3. **Compilación correcta**: `npm run build:panel` produce un `panel/` válido: HTML clásico con el script del
   SDK como lo pide la documentación, JS y CSS locales, fuentes dentro, cero peticiones a otros sitios. El host
   del servidor sale de `VITE_API` y debe quedar declarado en el manifiesto al compilar (genera `panel.json`
   final en el paso de compilación a partir del de `web/panel-base/`). Sin `VITE_API`, el panel se compila en
   modo demostración (recorrido simulado, sin red) para poder cargarlo hoy mismo.
4. **`npm run validar:panel`** (`scripts/validar-panel.mjs`): corre el validador oficial sobre `panel/` y además
   revisa con código propio lo prohibido: `localStorage`, `sessionStorage`, `indexedDB`, `document.cookie`,
   `eval(`, `new Function`, `WebAssembly`, `serviceWorker`, `window.open`, `<iframe`, `type="module"`,
   direcciones `http(s)://` que no sean el host declarado, `@import` remoto. Sale con código distinto de cero
   si algo falla y dice qué archivo y por qué.
5. **Adaptador de verdad**: corrige la mitad de Deska de `web/src/plataforma/index.ts` con los nombres reales
   del SDK: `abrirEnlace`, `guardarArchivo` (descargas sueltas y el ZIP de "Descargar todo"), `copiar` (con
   respaldo a `false` para que la interfaz muestre texto seleccionable), `leer`/`guardar` (memoria del panel si
   existe; si no, memoria en RAM), `incrustar` (la vista previa de la landing; si el SDK no lo permite,
   devuelve `null` y la interfaz ya muestra imagen + "Abrir vista previa"), `visible` y
   `alCambiarVisibilidad` (el sondeo y las animaciones se pausan cuando el panel se oculta).
6. **Prueba del recorrido** dentro de la vista previa del repo de ejemplos (o como indique la documentación):
   compila con `VITE_SIMULADO=1` y recorre del inicio al resumen a 1100 × 720 y en angosto (< 760 px debe
   cambiar sola a la vista de celular). Si tu sesión tiene herramientas de Deska para paneles
   (`panels_connected`, `panel_action`), úsalas para comprobar un panel cargado.
7. **`docs/panel.md`**: instrucciones para Iván (el dueño del proyecto, no es técnico) en 3 o 4 pasos para
   cargar la carpeta `panel/` en su app Deska, y qué debe ver.
8. **Barrido de usos prohibidos** en todo `web/src/**`: lo que encuentres en código de otros carriles **no lo
   edites**; repórtalo en `docs/pedidos.md` con archivo, línea y el reemplazo exacto con `plataforma.*`.
   Repite el barrido cada vez que termines una entrega: los carriles A1 y A2 siguen escribiendo.

## Criterio de terminado

- `npm run build:panel && npm run validar:panel` en verde.
- El panel compilado en modo demostración se recorre completo sin errores en la consola y sin ninguna petición
  bloqueada.
- Con `VITE_API=https://…` el manifiesto declara ese host y la interfaz le habla al servidor real.
- `docs/panel.md` permite a alguien no técnico cargarlo.
- Bitácora al día con lo que el coordinador debe saber (nombre final del panel, permisos, cómo compilar para
  producción).
