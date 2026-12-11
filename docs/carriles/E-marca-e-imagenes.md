# Carril E · Marca e imágenes

**Tu misión.** Dos cosas: (1) el **motor de plantillas** que convierte datos en imágenes de marca (lo usan
también los carriles D y F para publicaciones, anuncios y miniaturas), y (2) el **kit de marca** del
negocio: paleta, logo, textos, manual en PDF. El kit de marca es una de las 4 soluciones imprescindibles.

**Tus carpetas:** `server/render/**`, `server/entregables/marca/**`, `recursos/fuentes/**`,
`recursos/arte/**`, `recursos/wasm/**` · bitácora `docs/avance/E.md` · puerto api **8786**.

## 1. Motor de plantillas — LO PRIMERO (meta: funcionando en la primera hora)

`server/render/index.ts` → `motorPlantillas: MotorPlantillas` (firmas en `server/tipos.ts`; no las cambies:
D y F ya programan contra ellas). En cuanto `componer` funcione, **anótalo en `docs/avance/E.md`** con la
hora y un ejemplo de uso.

- **`componer(p: PeticionPlantilla)`** → PNG o JPEG. Formatos: `cuadrado` 1080×1080, `vertical`
  1080×1350, `historia` 1080×1920, `horizontal` 1200×628, `portada` 1640×624. Técnica: `satori` (JSX o
  objetos → SVG) + `@resvg/resvg-wasm` (SVG → PNG) + `jpeg-js` si piden JPEG (las fotos en PNG pesan
  demasiado: con foto, por defecto JPEG de buena calidad). Todo JavaScript puro: **sin dependencias
  nativas**.
- Al menos **8 plantillas** con oficio de diseñador, todas dirigidas por `kit` (colores, tipografías,
  logo): foto a sangre con franja de texto, foto con marco, cita o testimonio, consejo ("Tip"), promoción,
  antes y después, anuncio de fecha u horario, solo tipografía sobre color. `plantilla: 'auto'` elige según
  lo que venga (con foto o sin foto, largo del texto) y `variante` cambia la composición sin perder la
  marca. Cuida: contraste real del texto (calcúlalo), márgenes seguros, que el texto largo se ajuste y no
  se desborde, acentos y ñ.
- **`svgAPng(svg, ancho)`**, **`plantillas()`**.
- **Fuentes:** arma el catálogo en `recursos/fuentes/` copiando de `node_modules/@fontsource/*/files/`
  (ya instaladas: playfair-display, poppins, montserrat, lora, nunito, bebas-neue, dm-serif-display, inter,
  pacifico, quicksand, raleway, oswald, fraunces, caveat, libre-baskerville, josefin-sans,
  plus-jakarta-sans, pixelify-sans). Para satori usa `.woff` (no acepta `.woff2`), subconjunto `latin`,
  pesos 400 y 700. Copia también el `.woff2` de cada una: la landing (carril D) las sirve desde
  `/recursos/fuentes/<archivo>`. Exporta `FUENTES` (familia → archivos, estilo, para qué giro va bien) y
  usa nombres de archivo simples (`playfair-display-700.woff`). `KitMarca.tipografias` siempre usa familias
  de este catálogo.
- **Archivos del servidor:** se leen con `rutaRecurso()` / `leerRecurso()` de `server/nucleo/recursos.ts`
  (no uses `import.meta` ni rutas relativas al archivo: en Vercel no existen). Copia el wasm de resvg a
  `recursos/wasm/resvg.wasm` e inícialo una sola vez por proceso.
- **`arteDe(giro, variante)`**: paquete de arte en `recursos/arte/<giro>/NN.jpg` para negocios sin fotos.
  Si tu entorno puede generar imágenes, genera fondos y fotos ilustrativas (sin texto, sin marcas, sin
  personas reconocibles) para unos 10 giros comunes en México (pastelería, restaurante, cafetería,
  estética y barbería, tienda de ropa, consultoría y oficina, taller y manufactura, música e instrumentos,
  impresión 3D y tecnología, salud y bienestar) + uno `general`; 4 por giro, 1080×1350, JPEG ≤ 150 KB. Si
  no puedes generarlas, haz arte por código (patrones, formas, degradados de marca), que también luce.
  `arteDe` empata el giro por palabras clave y cae a `general`.
- **`generarFoto`**: interruptor `IMAGENES_IA` (`off` por defecto · `gratis` = generador gratuito sin
  llave · `gemini` = con `GEMINI_API_KEY`). Tiempo máximo 20 s; ante cualquier falla devuelve `null` (quien
  llama sigue con plantilla, foto real o arte). **Nunca se usa para fingir fotos del producto real del
  negocio**: solo ambientación, y quien la use lo avisa al dueño.

## 2. Kit de marca — `server/entregables/marca/index.ts` → `CONSTRUCTORAS_MARCA`

Una `Constructora` recibe `ContextoConstruccion` y devuelve `ResultadoConstruccion` (`server/tipos.ts`).
Los entregables de marca devuelven además `kit` (parche de `KitMarca`): la columna lo guarda y **todas las
demás constructoras lo reciben en `ctx.kit`**.

| Tipo | Prioridad | Qué entrega |
| --- | --- | --- |
| `paleta` | **P0** | 4–5 colores con nombre, hex y uso + 2 tipografías del catálogo. Parte de lo que ya usa (`ctx.lecturas`, marca detectada en `ctx.negocio.perfil.marca`, logo actual) y del giro; si no hay nada, propone. Verifica el contraste por código. Vista: `paleta` + `tipografias` + una muestra compuesta. Archivos: PNG de la paleta. Devuelve `kit.colores` y `kit.tipografias`. |
| `logo` | **P0** | **Versión 1:** 3 conceptos distintos (bloque `opciones`, cada uno con imagen) para que el dueño elija. **Con `ctx.opcionElegida`:** el logo final en color, en blanco y como ícono, en SVG y PNG (vista `galeria` con fondo claro, oscuro y cuadros). El SVG lleva el texto **convertido a trazos** con `opentype.js` (se ve igual en cualquier equipo). Logos tipográficos con un símbolo geométrico sencillo, limpios y legibles en chico; sin imitar marcas existentes. Si el dueño ya tiene logo y la cámara salió amarilla, incluye un concepto que sea "tu logo, afinado". Devuelve `kit.logo`. |
| `textos_marca` | **P0** | Eslogan, descripción corta (≤ 150 caracteres) y larga, y voz de marca (tono, palabras que sí, palabras que no). Vista `campos` copiables. Devuelve `kit.eslogan` y `kit.voz`. |
| `manual_marca` | **P0** | Manual de **una página** en PDF (`pdf-lib` + `@pdf-lib/fontkit`): logo, colores con códigos, tipografías, voz y usos correctos. Vista: imagen de la página + bloque `archivo`. Se construye después de paleta, logo y textos (`ctx.kit` ya los trae). |
| `pasos_registro` | **P0** | Pasos y enlaces **oficiales** para registrar la marca en el IMPI (verifica los enlaces vigentes con una búsqueda; nada de montos inventados: remite a la tarifa oficial). Aviso de que es opcional y se puede dejar para después. Sin IA si no hace falta. |
| `plantillas` | P1 | 3 plantillas de publicación y 2 de historia con la marca, listas para rellenar (PNG). |

Reglas:

- Contenido con `ctx.ia.generarEstructurado` (rol `constructora`, esquema zod). El modelo propone nombres
  de colores, conceptos, textos; **el dibujo lo hace tu código** con plantillas.
- Solo datos confirmados. Nada de premios, años de experiencia ni cifras que nadie dijo.
- "Hazlo de nuevo": respeta `ctx.instruccion` ("más rosa", "más serio", "otra letra") y parte de
  `ctx.anterior`.
- Devuelve `miniatura` (≈ 192×144) en cada entregable: es lo que se ve dentro de la cámara encendida.
- Pasa siempre un `simulado` realista para que corra sin llave. Cada constructora debe terminar en ~90 s.

## Cómo probar

```bash
npx tsx server/render/demo.ts              # una imagen por plantilla y formato en tmp/E/
npx tsx server/entregables/marca/demo.ts   # arnés: paleta → logo (3 opciones → elegida) → textos → manual
npx tsx --env-file=.env.local server/entregables/marca/demo.ts
```

`crearArnes({ carpeta: 'E' })` (`server/arnes.ts`) te da los contextos y `guardarVista`. **Mira tus
imágenes** (herramientas `preview_*` de Deska sobre el HTML que deja el arnés, o léelas como imagen): que
compile no significa que se vea bien. Prueba con nombres largos, con acentos, y con kits claros y oscuros.

## Orden de entrega

1. **Motor: `componer` + fuentes + `svgAPng`** (anótalo en la bitácora al momento).
2. **(17:30)** `paleta` y `textos_marca` en el arnés.
3. `logo` (3 conceptos → elegido) y `manual_marca`. Paquete de arte.
4. `pasos_registro`, `generarFoto`, P1 `plantillas`. Pulido de las plantillas.

## Criterio de terminado

- D y F componen imágenes de marca sin tocar tu código.
- El kit completo de un negocio real se ve profesional: logo legible en chico y en ambos fondos, paleta con
  contraste, manual de una página presentable.
- Todo corre sin dependencias nativas y sin leer archivos fuera de `recursos/`.
- `npm run tipos:carril -- server/render server/entregables/marca` sin errores y pruebas en verde.
