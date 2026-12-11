# Carril E · avance
Actualizado: 15:31

## Ya funciona

### 1. Motor de plantillas y recursos (`server/render/index.ts` → `motorPlantillas`, listo para carriles D y F)
- `componer(p: PeticionPlantilla)` funcionando con `satori` + `@resvg/resvg-wasm` + `jpeg-js` (JavaScript puro, sin dependencias nativas).
- Formatos (`FormatoImagen`): `cuadrado` (1080×1080), `vertical` (1080×1350), `historia` (1080×1920 con zonas seguras arriba y abajo), `horizontal` (1200×628), `portada` (1640×624).
- 8 plantillas (`motorPlantillas.plantillas()`): `foto_franja`, `foto_marco`, `cita`, `tip`, `promocion`, `antes_despues`, `fecha_horario`, `tipografia`, más `plantilla: 'auto'` (elige según foto, etiqueta, texto y `variante`).
- Con `foto` entrega `image/jpeg` ligero por defecto; sin foto, `image/png` (o lo que pida `salida: 'png' | 'jpeg'`).
- Contraste WCAG calculado y saneado por código (`color.ts`), recorte nativo `cover` (`xMidYMid slice`) sin cortes en `portada`, acentos y `ñ` probados en las 18 familias.
- `svgAPng(svg, ancho)` usando `recursos/wasm/resvg.wasm` (inicializado una sola vez por proceso vía `leerRecurso`).
- Catálogo de 18 fuentes (`FUENTES` exportado desde `server/render/index.ts` y `server/render/fuentes.ts`) empaquetado en `recursos/fuentes/` (`.woff` para satori/opentype/pdf y `.woff2` para el carril D en `/recursos/fuentes/<archivo>`).
- `arteDe(giro, variante)`: 44 fondos editoriales JPEG (1080×1350, ≤ 68 KB, sin texto ni marcas ni rostros) en `recursos/arte/<giro>/01.jpg..04.jpg` para 10 giros (`pasteleria`, `restaurante`, `cafeteria`, `estetica`, `ropa`, `consultoria`, `taller`, `musica`, `tecnologia`, `salud`) + `general`.
- `generarFoto({ descripcion, formato })`: interruptor `IMAGENES_IA` (`off` por defecto · `gratis` · `gemini`), tope 20 s, respaldo `null` ante cualquier falla.
- Prueba: `npx tsx server/render/demo.ts` (deja 13 imágenes + galería en `tmp/E/render/galeria.html`) y `npx vitest run server/render`.

Ejemplo de uso para D y F:
```ts
import { motorPlantillas, FUENTES } from '../../render';

const foto = await motorPlantillas.arteDe(ctx.negocio.giro ?? 'general', 0);
const img = await motorPlantillas.componer({
  formato: 'cuadrado',
  plantilla: 'auto', // o 'foto_franja' | 'foto_marco' | 'cita' | 'tip' | 'promocion' | 'antes_despues' | 'fecha_horario' | 'tipografia'
  kit: ctx.kit,
  etiqueta: 'Tip',
  titulo: 'Cómo elegir el pastel ideal para tu boda',
  texto: 'Guía rápida según el número de invitados.',
  llamada: 'Cotiza por WhatsApp',
  foto: foto?.bytes,
  variante: 0,
});
```

### 2. Kit de marca completo (`server/entregables/marca/index.ts` → `CONSTRUCTORAS_MARCA`)
Todos los P0 y el P1 funcionando, probados con el arnés y revisados visualmente (PNG, SVG y PDF):
- **`paleta` (P0)**: 5 colores con contraste WCAG verificado (`texto/fondo >= 7:1`) + 2 tipografías del catálogo `FUENTES`, tablero `paleta-y-tipografias.png` + `muestra-de-marca.png`, `miniatura`, actualiza `kit.colores` y `kit.tipografias`. Respeta `ctx.instruccion` al rehacer.
- **`textos_marca` (P0)**: eslogan, descripción corta (≤ 150 caracteres garantizado), bio para redes, descripción larga y voz de marca (solo datos confirmados), vista `campos` copiables, `tarjeta-eslogan.png`, `.txt` descargable, `miniatura`, actualiza `kit.eslogan` y `kit.voz`.
- **`logo` (P0)**:
  - Versión 1 (sin `ctx.opcionElegida`): 3 conceptos distintos en bloque `opciones` (si la cámara salió amarilla o ya tiene logo, el concepto `a` es "Tu logo, afinado"). Deja `kit.logo` provisional de la opción `a` para que `manual_marca` nunca quede vacío.
  - Con `ctx.opcionElegida`: entrega 6 archivos finales en color, blanco e ícono (SVG con todo el texto convertido a trazos `<path>` con `opentype.js`, cero `<text>`, + PNG en alta resolución), vista `galeria` con fondos `claro`, `oscuro` y `cuadros`, y actualiza `kit.logo`.
- **`manual_marca` (P0)**: PDF real de **una sola página** (`pdf-lib` + `@pdf-lib/fontkit`, fuentes reales del catálogo descomprimidas WOFF→TTF sin ligaduras rotas) con las 3 versiones de logo, paleta con HEX y RGB, tipografías reales, voz y reglas rápidas + vista previa PNG de la página completa + bloque `archivo` + `miniatura`.
- **`pasos_registro` (P0)**: pasos claros y enlaces oficiales del IMPI verificados en vivo con HTTP 200 (`marcia.impi.gob.mx/marcas/search/quick`, `clasniza.impi.gob.mx`, `eservicios.impi.gob.mx`, `www.gob.mx/impi`), pista orientativa de Clase Niza por giro, sin montos inventados, aviso de que es opcional y omitible, sin llamada a IA.
- **`plantillas` (P1)**: 3 plantillas de publicación (2 cuadradas + 1 vertical) y 2 de historia (1080×1920) con la marca del dueño, listas en PNG + galería + `miniatura`.
- Prueba: `npx tsx server/entregables/marca/demo.ts` (deja todos los archivos, vistas HTML y el PDF en `tmp/E/marca/`) y `npx vitest run server/entregables/marca`.

## En proceso

- Ninguno; todo el alcance P0 y P1 del carril E quedó completo, revisado visualmente y en verde.

## Falta / bloqueado

- Corrida con IA real (`npx tsx --env-file=.env.local server/entregables/marca/demo.ts`): pendiente hasta que se cargue `ANTHROPIC_API_KEY` en `.env.local` (carril B reportó que sigue vacía). En modo simulado corre completo y las llamadas a `ctx.ia.generarEstructurado` ya reservan margen de 15 s respecto a `ctx.limite` y validan/recortan la salida de Claude con seguridad.

## Decisiones

- Todas las fuentes del catálogo (`FUENTES`) viven en `recursos/fuentes/` con nombres simples (`<slug>-400.woff`, `<slug>-700.woff`, `<slug>-400.woff2`, `<slug>-700.woff2`). Para familias de un solo peso (`Bebas Neue`, `DM Serif Display`, `Pacifico`), el peso 700 apunta al archivo `-400` para evitar errores en satori/pdf-lib.
- En `pdf-lib`, las fuentes se incrustan con `{ subset: true, features: { liga: false, clig: false } }` para evitar saltos en ligaduras `fi`/`fl` ausentes en el subconjunto latin de Fontsource.
- En `satori`, las fotos con recorte `cover` usan `preserveAspectRatio="xMidYMid slice"` sobre la caja exacta para evitar un bug de `@resvg/resvg-wasm` con coordenadas `y` negativas en formatos panorámicos (`portada`).
- Los logos en `kit.logo.svg` se rasterizan a PNG con caché en memoria antes de incrustarlos en plantillas satori para asegurar nitidez en `@resvg/resvg-wasm`.
- Cuando un color primario de marca es vibrante pero queda por debajo de 4.5:1 con texto blanco (p. ej. `#D9467A`), las plantillas de fondo sólido, el sello y el ícono lo oscurecen suavemente hasta lograr ≥ 4.6:1 con blanco.
- El paquete de arte (`recursos/arte/`) se generó por código como composiciones editoriales vectoriales rasterizadas a JPEG (≤ 68 KB, 1080×1350, sin texto, marcas ni rostros).
- `logo` en versión 1 guarda un `kit.logo` provisional del concepto `a` y lo reemplaza al instante con los 6 archivos definitivos cuando llega `ctx.opcionElegida`; así `manual_marca` y la landing nunca se quedan sin logo si se construyen antes de la elección.

---

# Segunda vuelta (E2)
Actualizado: 17:40

## Ya funciona (antes → después)

**Motor de plantillas (`server/render`, lo usan D y F; mismas firmas y nombres)**
- Texto medido con las fuentes reales (opentype): títulos y cuerpo se ajustan por tamaño y renglones, nunca se
  salen ni se cortan; si no cabe, primero se recorta el cuerpo (frase completa → primera oración → 2 renglones) y
  al final el título. Sin palabritas solas en el último renglón ("Te / esperamos" ya no pasa).
- Las 8 plantillas rediseñadas, con variantes de tono (claro, primario, oscuro, suave) y medidas por formato
  (cuadrado, vertical, historia con zonas seguras 250/300 px, horizontal y portada con zonas de recorte del celular).
  Antes: espacio muerto, iniciales "DL" en todo, letras chicas en formatos anchos, sellos encima del título.
- Sin foto ya no hay recuadros vacíos ni iniciales: se dibuja arte del giro con los colores de la marca
  (26 giros, 50 íconos propios). El arte del paquete (`arteDe`) se reconoce y se redibuja en los colores del kit.
- `tip` dibuja `1. … 2. … 3. …` como lista numerada (pedido [F2 → E2]); `fecha_horario` arma renglones
  día/hora solo con horarios de verdad (una dirección ya no se confunde con horario); `antes_despues` con flecha.
- Firma: el logo del dueño (pasado a blanco en fondos oscuros si es de los nuestros; plaquita clara si es ajeno);
  sin logo, el nombre en la letra de títulos. Un logo apilado (emblema, sello) sale más alto que uno horizontal.
- Sin sombras con desenfoque (hacían tardar 4 s una pieza): hoy 0.2–0.8 s por pieza PNG, ~1–2 s con foto (JPEG).
- Paquete de arte regenerado: 104 ilustraciones (26 giros × 4 composiciones), 6 MB, `npx tsx server/render/generarArte.ts --hoja`.

**Logo (`server/entregables/marca/logo.ts` + `dibujoLogo.ts`)**
- Antes: corona/flor de círculos/iniciales en círculo, las 3 con la misma letra. Después: 3 formas de verdad
  distintas — emblema (dibujo arriba, nombre abajo), insignia (cuadro de color con el dibujo calado y el nombre al
  lado) y sello redondo (nombre en arco, giro y ciudad abajo) — cada una con su dibujo del giro y su propia letra.
- Letras a trazos (cero `<text>`), versión en blanco con huecos reales, ícono 1024 legible a 32 px.
- Cada tarjeta de opción (960×600, 16:10 como el cuadro de la interfaz) enseña el logo a color, en blanco sobre
  oscuro y como foto de perfil (círculo).
- Sin nombre del negocio (H-26) no se dibuja "Tu negocio": aviso amable + pregunta del nombre, sin archivos.
- La IA solo escoge dibujo, letra y palabras (esfuerzo bajo, ~4 s); el dibujo lo hace el código. Si la IA falla,
  se arma igual con la tabla de giros y un aviso suave.

**Paleta, textos, manual y plantillas de marca**
- Paleta: antes Bici Clínica y Textiles Ordaz salían idénticas (azul acero + gris + cobre). Después: tabla de
  giros con paleta y letras propias como referencia para la IA y como respaldo; contraste comprobado; si el negocio
  ya usa un color (detectado), se respeta. El tablero dice "Se lee claro en celular" (antes "Contraste 15.6:1").
- Textos: voz por giro (sin "calidad pensada para ti", sin "nos dedicamos a vendo…", sin WhatsApp si no tiene).
  Si la IA falla: respaldo campo por campo + aviso suave. Corrige el riesgo de H-02 (frase cruda del dueño).
- Manual: caja de voz completa ("cómo habla tu marca"), "Usa siempre los mismos 5 colores" (antes "códigos HEX"),
  pie sin tecnicismos, título del archivo "Tu manual, listo para imprimir o mandar" (H-14).
- Plantillas de marca: antes traían instrucciones dentro de la imagen ("Pon aquí la frase…", "Cambia la foto…").
  Después: 5 piezas ya llenas — preséntate, cómo pedir, opinión real de Google (solo si existe; si no, el eslogan),
  "¡Estrenamos imagen!" y horario confirmado (o cómo pedir si no hay horario). Solo canales que existen.

**Cómo probar**
- `npx tsx server/entregables/marca/demo.ts` (3 negocios: Dulce Lupita, Bici Clínica, Textiles Ordaz) →
  `tmp/E2/marca/<negocio>/index.html`. Con IA real: `npx tsx --env-file=.env.local server/entregables/marca/demo.ts`.
- `npx vitest run server/render server/entregables/marca` (29 pruebas en verde, incluye `segunda-vuelta.test.ts`
  en las dos carpetas) · `npm run tipos:carril -- server/render server/entregables/marca` sin errores.
- Hojas de contacto del motor: `npx tsx tmp/E2/matriz.ts <lupita|bici|ordaz> <plantilla|todas> --v=0,1,2 [--foto|--real] [--logo=archivo.svg]`.

## IA real (medido 17:35, Opus 5.5)
| Constructora | Tiempo | Costo |
| --- | --- | --- |
| paleta | 9–20 s (esfuerzo medio) | US$0.012–0.033 |
| textos_marca | 6–11 s (esfuerzo medio) | US$0.011–0.033 |
| logo (3 propuestas) | 4–5 s (esfuerzo bajo) | US$0.023–0.025 |
| logo elegido, manual, registro, plantillas | 0.1–5 s (sin IA) | 0 |
Por negocio, todo Marca: ~45 s y ~US$0.09. Topes: cada llamada termina a más tardar en 75–90 s y deja 60 s de
margen antes de `ctx.limite`; si la IA no llega, se entrega la versión hecha con código y un aviso suave.

## Falta / pendiente
- Ver la ficha dentro del producto en 390×844 y 1100×720: el panel de vista previa no da capturas en este momento;
  lo recorrí por el servidor (puerto 8786) y revisé los archivos que entrega.
- El PDF del manual lo reviso por su vista PNG (mismo diseño); no hay programa para pasar PDF a imagen aquí.

## Decisiones (para D2, F2, A2 y coordinador)
- `kit.estiloVisual` ahora empieza con el giro cuando hace falta ("bicicletas · deportivo, directo…"): así el motor
  sabe qué dibujar aunque solo reciba el kit. No lo uses como texto para el dueño.
- Los logos nuestros traen `data-deskant="logo"` y marcas `<!--hueco-->`: el motor los pasa a blanco solo. `kit.logo.svg`
  es la versión a color; para fondos oscuros usen `kit.logo.blancoId`.
- `foto_marco` y `foto_franja` sin foto ya dibujan arte del giro con los colores de la marca (sin iniciales): F2 los
  puede volver a usar sin foto. `arteDe()` sigue devolviendo JPEG; si se lo pasan como `foto`, el motor lo reconoce y
  lo redibuja al tamaño exacto con los colores del kit.
- Variantes por tono: `tipografia` 0 primario · 1 claro · 2 oscuro · 3 suave · 4 oscuro; `cita` 0 claro · 1 primario ·
  2 oscuro; `tip` 0 claro · 1 primario · 2 oscuro · 3 suave; `promocion` 0 primario · 1 oscuro · 2 claro.
- `parTipograficoPorGiro` (misma firma) ahora sale de la tabla de giros (`server/render/giros.ts`).
- Contenido guardado del logo: misma forma `{ pregunta, conceptos, elegida }`; `simbolo` ahora es un dibujo de
  `server/render/iconos.ts` (los símbolos viejos se traducen solos al rehacer).
