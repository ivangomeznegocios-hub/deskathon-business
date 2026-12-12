# HormigIA en tu Deska

DeskANT también vive dentro de tu app Deska, como un panel. En Deska se llama **HormigIA** (Deska no deja
usar nombres que se parezcan al suyo, y "DeskANT" se parece). Por dentro es lo mismo: tus hormiguitas.

## Cómo cargarlo (4 pasos)

1. **Ten a la mano la carpeta `panel`.** Está dentro de la carpeta del proyecto:
   `C:\Users\ivang\Downloads\Deskathon\panel`. Si no la ves, pídele al equipo que la prepare (ver abajo).
2. **Abre la biblioteca de paneles de Deska** con **Ctrl + Shift + E**.
3. Entra a **Community** (Comunidad) → **Build a panel** (Construir un panel) → **Load a folder**
   (Cargar una carpeta), y elige la carpeta **`panel`** (la que tiene adentro el archivo `panel.json`).
4. Deska la revisa y pone **HormigIA** en tu escritorio, con su hormiguita naranja.

## Qué debes ver

- Un panel grande con el cielo, el pasto y el hormiguero a la izquierda, y a la derecha:
  **"Vamos a ver cómo está tu negocio hoy"**.
- Escribe a qué te dedicas (o toca un ejemplo, como *"Vendo pasteles para bodas"*) y toca **Empezar**.
  La Gerenta te saluda y tu equipo se pone a trabajar.
- Si haces el panel angosto, se acomoda solo como en el celular.
- La primera vez que abras un enlace (por ejemplo, el Instagram de una fuente), Deska te pregunta si lo
  abre en tu navegador. Di que sí.
- Al descargar algo, Deska te pregunta dónde guardarlo.

**Modo demostración.** Mientras el equipo no conecte el servidor, el panel muestra el recorrido completo con
un negocio de ejemplo (*Dulce Lupita, pastelería en Puebla*), sin internet y sin costo. Cuando lo conecten,
el mismo panel trabaja con tu negocio real.

**Si algo se ve raro:** cierra el panel y vuelve a cargar la carpeta. Si Deska dice *"This package needs a
newer Deska"*, actualiza tu app Deska. Cada vez que el equipo vuelva a preparar la carpeta, Deska recarga el
panel solo.

---

## Para el equipo

### Compilar

```bash
npm run build:panel                                   # modo demostración: recorrido simulado, sin red
VITE_API=https://<host> npm run build:panel           # producción: habla con el servidor
npm run validar:panel                                 # reglas de Deska + lo prohibido en el marco aislado
```

- Sin `VITE_API`: `"sdk": 1`, `network: []`, la interfaz usa el servidor simulado dentro de la página.
- Con `VITE_API=https://host` (https con nombre, sin puerto ni IP; si no, la compilación se detiene):
  `network` y `embeds` = `[host]`, `"sdk": 2` (para `deska.embed`). El servidor debe contestar
  `Access-Control-Allow-Origin: *` en `/api/**` y `/f/**` (el panel tiene origen `null`).
- `panel.json` final = `web/panel-base/panel.json` + lo de arriba. Todo `web/panel-base/` se copia tal cual.
  La lógica de compilación vive en `scripts/panel/vite-panel.mjs` (vite.config.ts solo la carga en modo
  panel, así que cambiarla no reinicia los servidores de desarrollo).

### Probar como en Deska

```bash
node scripts/panel/vista-previa/server.mjs            # http://127.0.0.1:5186/?panel=hormigia&theme=dark
node scripts/panel/recorrido.mjs                      # recorrido automático con Chrome sin ventana
node scripts/panel/barrido.mjs                        # usos prohibidos en web/src con su reemplazo
```

- La **vista previa** es la del repo oficial de ejemplos (MIT) con la misma CSP y el mismo marco aislado
  que Deska, más lo que la referencia vigente agrega (`files.save`, `embed`). Parámetros: `theme=dark|light`,
  `ancho=390&alto=844`, `velocidad=6&auto` (recorrido simulado rápido), `abrir=1` (abre de verdad los
  enlaces), `guardar=1` (descarga de verdad), `agente=1` + `foco=libre` (ayudante de prueba que se maneja
  con `__preview.frame('texto' | 'elementos' | 'clic', …)` desde la página de afuera).
- El **recorrido** hace inicio → plática → hormiguero → fichas → «Copiar» → «Me gusta» → «Descárgalo» (revisa
  que el ZIP traiga sus imágenes) → resumen → «Descargar todo mi paquete», más enlaces, tema claro/oscuro,
  ocultar y vista de celular; falla si hay errores de consola, bloqueos de la CSP o pedidos fallidos.
  Necesita Playwright, que no es dependencia del proyecto: clónalo e instálalo aparte,
  `git clone https://github.com/0xPasho/deska-panels-examples tmp/G/deska-panels-examples` y
  `npm install` dentro de esa carpeta. Usa el Chrome instalado. Capturas en `tmp/G/recorrido/`.
- La prueba de verdad es cargar la carpeta en Deska (pasos de arriba).

### Reglas para quien escribe interfaz (web/src)

Dentro del panel **no existen**: `localStorage`/`sessionStorage`/`indexedDB`/cookies, `window.open`,
`<a download>`, `<iframe>`, `alert`/`confirm`/`prompt`, `navigator.clipboard`, navegar (`location.href = …`),
`eval`, WebAssembly, workers, ni nada de otros sitios (fuentes, scripts, imágenes que no sean del servidor).
Todo pasa por `web/src/plataforma`:

| En vez de | Usa |
| --- | --- |
| `window.open(url)`, `<a href target="_blank">` | `plataforma.abrirEnlace(url)` (solo https; http se pasa a https) |
| `<a download>` | `plataforma.guardarArchivo(blob, nombre)` (Deska pide dónde guardar) |
| `navigator.clipboard.writeText` | `plataforma.copiar(texto)` → `false` si no se pudo: muestra el texto seleccionable |
| `localStorage` | `plataforma.leer(clave)` / `plataforma.guardar(clave, valor)` |
| `<iframe src>` | `plataforma.incrustar(contenedor, url)` → `null` si no se puede: imagen + "Abrir vista previa" |
| `document.visibilityState` | `plataforma.visible()` / `plataforma.alCambiarVisibilidad(aviso)` |

- En Deska, la página incrustada (`deska.embed`) se dibuja **encima** del panel en el lugar del contenedor:
  no pongas nada encima mientras está y llama a la función que devuelve `incrustar` al cerrar la ficha.
- Deska enmarca esa página en un marco suyo y pide que el sitio no lo deje fuera (ni `X-Frame-Options` ni un
  `frame-ancestors` que lo excluya). Por eso la página y su borrador **no mandan `frame-ancestors`**
  (`server/entregables/landing/seguridad.ts`). Antes, la página ya publicada mandaba `frame-ancestors 'self'` y
  en el panel se veía un recuadro gris. Probado el sábado 08:20 con `panel/` de producción en la vista previa:
  la página publicada se ve dentro de la ficha, 49 llamadas al servidor, todas bien.
- Un enlace que navega dentro del marco **desconecta el panel**. El adaptador intercepta cualquier clic en
  `<a href>` y lo manda a `deska.openUrl`, pero lo correcto es usar `plataforma.abrirEnlace`.
- `deska.openUrl`, `clipboard.write` y `files.save` necesitan que el panel tenga el foco: llámalos desde el
  clic (no desde un temporizador).
- En la demostración, la landing (`./demo/landing.html`) se muestra dentro del panel sin marcos.
- `fetch('data:…')` y `fetch('blob:…')` los bloquea la CSP del marco, pero **sí funcionan en el panel**: el
  adaptador los contesta en memoria (`web/src/plataforma/lectura.ts`), así que bajar y guardar imágenes de
  la demostración o archivos que subió el dueño funciona igual que en la web. Lo demás va por la red normal.

### Archivos del carril G

`web/panel-base/` (manifiesto e ícono) · `web/src/plataforma/` (adaptador: `index.ts`, `deska.ts`,
`web.ts`, `visor.ts`, `lectura.ts`, pruebas) · `scripts/validar-panel.mjs` · `scripts/panel/` (compilación, reglas de
Deska, reglas de lo prohibido, ícono, vista previa, recorrido, barrido).

### Publicarlo en la comunidad de Deska

Reglas vigentes (https://deska.dev/docs/panel-publishing, consultadas el 12 dic 2026): cualquier cuenta con
sesión en Deska puede enviar un panel, sin invitación. Deska revisa cada versión antes de hacerla pública (los
paneles con `embeds`, como este, siempre pasan por revisión) y no dice cuánto tarda.

1. Carga la carpeta `panel/` en **Build a panel → Load a folder** y revisa que se vea bien en tema claro y oscuro.
2. La carpeta ya trae de 1 a 5 capturas en `screenshots/` (png/jpg/webp, de 320 a 4,096 px por lado, máx. 2 MB
   cada una; se muestran en orden de nombre). Viven en `web/panel-base/screenshots/` y la compilación las copia.
3. En **Loaded folders**, toca **Submit…** (o **Submit for review** en la página de la carpeta), escribe qué
   cambió (hasta 1,000 caracteres), revisa versión, autor, permisos, sitios y capturas, y confirma.
4. La respuesta aparece en **Your panels**. Una versión enviada ya no se puede cambiar: para corregir algo hay
   que subir `version` en `web/panel-base/panel.json` (una versión rechazada también cuenta como usada).

Para volver a tomar las capturas con la interfaz de hoy: `npm run build:panel` (demostración) y un recorrido con
Playwright sobre `scripts/panel/vista-previa`; después hay que volver a compilar con `VITE_API`. Dentro de
Deska la barra dice **HormigIA** (en la web, DeskANT): Deska no admite nombres que se lean como el suyo.
