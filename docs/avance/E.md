# Carril E · avance
Actualizado: 23:19 (E3)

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
Actualizado: 20:45 · Todo lo de E2 compila y está en verde; el coordinador ya lo subió (4c14b46, 20:39). A medias: nada.

## Hecho de 17:40 a 20:45 (antes → después, y en qué archivo)
- **La paleta ya no regresa a la marca neutra con IA real.** Antes: dentro del producto, Bici Clínica terminaba con
  azul #1F3A5F y Plus Jakarta Sans en títulos y cuerpo: la Inspectora pedía "usa los colores que ya tiene confirmados
  la marca" (eran los neutros del sistema) y la vuelta de corrección obedecía. Lo reproduje 2 veces con IA real.
  Después: separo el pedido del dueño de las notas de calidad (`partesInstruccion` en `marca/apoyo.ts`); si la marca
  todavía no es del negocio, la paleta ignora notas que piden volver a esos colores o letras y conserva su primera
  propuesta (`sinRegresarAlKit` en `marca/paleta.ts`); títulos y cuerpo siempre con letras distintas. Verificado
  dentro del producto (18:00): Verde Clínica #1A7A5E, Azul Talache #1C3550, Naranja Parche #F07C2A, Oswald + Nunito,
  después de 6 notas de la Inspectora. Prueba en `marca/segunda-vuelta.test.ts`.
- **Logo: la revisión de calidad ya no cambia las 3 propuestas.** Antes: al elegir una, la vuelta de corrección podía
  inventar conceptos nuevos. Después: si el dueño ya eligió y no pidió nada distinto, se conservan las 3 y se dibuja
  la elegida (`marca/logo.ts`). Verificado en el producto: elegí la b → versión 2 en 14 s con la b y los mismos 3
  títulos; archivos a color, blanco e ícono en SVG y PNG, sin `<text>`.
- **H-37 ("Vendo tamales ricos" salía como tacos).** Nuevo giro `antojitos` en `render/giros.ts` (tamales, tortas,
  pozole, quesadillas, elotes, sopes, chilaquiles, enchiladas, flautas, barbacoa, mole, fonda, comida casera…);
  `taqueria` queda solo para tacos, birria, pastor, suadero y carnitas. Arte propio en `recursos/arte/antojitos/01–04.jpg`
  (tazón, patrón, campana con taza, tazón humeante: ningún taco). Voz que usa lo que vende (`marca/voz.ts`):
  "Tamales con sabor de barrio", "Para el antojo, unos tamales", "Preparamos tamales con sazón de casa…".
- **H-26, parte Marca (negocio sin nombre).** Paleta, textos y plantillas usan un nombre provisional con lo que vende
  («Tamales ricos») y avisan: "Todavía no le pones nombre a tu negocio, así que mientras usé «Tamales ricos». En cuanto
  me digas cómo se llama, toca "Hazlo de nuevo" y lo cambio en todo." El provisional nunca se guarda en el kit (sigue
  vacío para que la Gerenta lo pida). Logo: pide el nombre (ya estaba). Manual: "Tu manual, en cuanto tenga nombre",
  sin archivos. Registro: "Primero ponle nombre a tu negocio…" y `pasos-registro-impi.txt` sin "Tu negocio". Motor:
  si no hay nombre ni logo, no dibuja firma (antes ponía "Tu negocio" en la esquina de cada pieza: `render/lienzo.ts`).
- **Ficha de Google ajena (hallazgo grave del coordinador), parte Marca.** Si la ficha se encontró buscando y el dueño
  no la confirmó, no se usan su opinión, horario, dirección, categoría ni descripción en paleta, textos, plantillas ni
  en lo que se le manda a la IA; si la dirección, horario o teléfono del perfil son copia de esa ficha, también se
  ignoran (`fichaGoogleConfirmada` y `datoPropio` en `marca/apoyo.ts`). Prueba en `marca/segunda-vuelta.test.ts`.
- **Motor (lo usan D y F; mismas firmas).** `tipografia` v0: el dibujo de fondo se acomoda midiendo el texto y ya no
  lo toca (la Inspectora lo había marcado). `cita` horizontal: el aro del dibujo ya no se corta en la orilla. Cuerpo
  en blanco puro cuando el color primario da poco contraste. Tablero de paleta: nombres y usos se cortan sin partir
  palabras ("…nunca blanc" ya no pasa). Botón de muestra según el canal real: "Escríbenos hoy" solo con WhatsApp,
  "Visítanos" solo con dirección propia; si no, "Conócenos" (`marca/paleta.ts`, `render/plantillas.ts`, `render/lienzo.ts`).

## Ya funciona (antes → después, hasta las 17:40)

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
- `npx vitest run server/render server/entregables/marca` (32 pruebas en verde, incluye `segunda-vuelta.test.ts`
  en las dos carpetas: tamales sin nombre, ficha ajena y la paleta frente a la Inspectora) ·
  `npm run tipos:carril -- server/render server/entregables/marca` sin errores (20:45).
- Paleta frente a la Inspectora real (con llave, ~US$0.10): `npx tsx --env-file=.env.local tmp/E2/inspectora-paleta.ts`
  (arma la paleta de Bici Clínica, la revisa la Inspectora de verdad, corrige y compara las dos versiones).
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

**Dentro del producto (18:00, Bici Clínica, recorrido completo de 216 s sin caídas):** paleta 5.8 s + revisión de la
Inspectora 15 s + corrección 9.4 s; logo (3 propuestas) 3.4 s; logo elegido, versión 2, ~14 s (11 s son de la
Inspectora). Costo por entregable revisado: ~US$0.02 la paleta, ~US$0.05 la Inspectora, ~US$0.03 la corrección.
La Inspectora (carril B) es lo que más pesa en tiempo y costo, no Marca.

## Falta / pendiente
- **[coordinador]** `shared/catalogo.ts`: a `marca.textos` le falta `despuesDe: ['paleta']`. Si los textos terminan
  antes que la paleta, la tarjeta del eslogan sale con la marca neutra (pasó en el recorrido de las 18:00). Pedido 20:34.
- **[B2]** La Inspectora manda la marca neutra como "dato confirmado" (`server/platica/inspectora.ts:152`). De mi lado
  ya está blindado; conviene arreglarlo allá para las demás constructoras. Pedido 20:34.
- **[coordinador]** `pruebas/recorrido.ts` omite cámaras sin que el dueño lo pida (carrera del paso 1b) y con
  `--aprobar` aprueba el logo sin elegir opción. Por eso en mis recorridos el manual y las plantillas no se armaron
  dentro del producto; los revisé con el arnés y las pruebas. Pedido 20:34.
- Ver la ficha dentro de la interfaz en 390×844 y 1100×720: el panel de vista previa no da capturas; lo recorrí por el
  servidor (puerto 8786) y revisé los archivos que entrega. A las 20:45 la máquina tenía 0.8 GB libres, así que no
  levanté servidores para no provocar otro bloqueo. Si alguien con capturas lo recorre: el manual sin nombre debe salir
  como "Tu manual, en cuanto tenga nombre" con un aviso y sin botón de descargar (es a propósito).
- No tengo servidores prendidos (8786 y 5187 libres).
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
- (20:45) Giro nuevo `antojitos` en `server/render/giros.ts` (tamales, tortas, pozole, quesadillas…), con arte en
  `recursos/arte/antojitos`. `taqueria` ahora es solo tacos y su etiqueta cambió a "Taquería". Si algún carril compara
  por clave de giro, ya son dos claves distintas.
- (20:45) En `server/entregables/marca/apoyo.ts`: `nombreReal(ctx)` da el nombre que dio el dueño o `null`;
  `nombreNegocio(ctx)` da ese nombre o uno provisional con lo que vende («Tamales ricos»), solo para mostrar.
  El kit guardado nunca lleva el provisional. `avisoSinNombre(ctx)` es el aviso de Marca (mismo tono que Redes).
- (20:45) Motor: con `kit.nombre` vacío o "Tu negocio" y sin logo, las piezas salen sin firma (antes decían "Tu negocio").
- (20:45) Al rehacer, todo lo que viene después de "Correcciones de la revisión de calidad" en la instrucción se toma
  como notas de calidad, no como pedido del dueño (ese texto lo arma `server/orquesta/index.ts`). Si cambia, avísenme.
- (20:45) Manual sin nombre del negocio: `contenido: null` y sin archivos (espera al logo, que es quien pide el nombre).

---

# E3 (noche)
Actualizado: 23:19 · Todo compila (`tipos:carril` limpio) y las pruebas de mis carpetas están en verde (45: 27 de Marca y
18 del motor; se corren archivo por archivo porque la máquina anda con ~1 GB libre). A medias: nada.

## Ya funciona (antes → después)
- **H-38.** Antes: un negocio sin logo ni página recibía "Tu color de siempre · El color que tus clientes ya reconocen",
  "el tu color, profundo" y en el manual "Tu color de siempr". Causa: `coloresDetectados` contaba como "suyos" los colores
  de `perfil.marca` con origen `propuesta` (la columna guarda ahí lo que devuelve cualquier constructora de Marca).
  Después: solo cuentan los colores leídos de SU página confirmada (activo `sitio` con `confirmado: 'si'`) y una marca
  con origen `detectada`. Si sí hay color propio: "Tu color actual · El que ya usa tu página: lo conservamos" + "Tono
  profundo", y el porqué lo dice tal cual. A la IA se le dice "Colores actuales: NINGUNO leído" y se descartan nombres o
  usos que afirmen "de siempre", "ya reconocen"… (`apoyo.ts`, `paleta.ts`).
- **Manual sin cortes a media palabra.** Nombre del negocio, nombres de color, eslogan, tono y descripción se miden
  (PDF: se encoge hasta que cabe y, si no, corta entre palabras con "..."; vista PNG: sin `slice`). Las palabras de la
  voz ("con cariño") ya no se parten entre renglones (`manual.ts`).
- **H-44.** "Preséntate": si "Somos <nombre>" no cabe completo en el renglón de arriba (medido con la letra real), sale
  "MUCHO GUSTO" arriba y "Somos <nombre completo>" de título (`plantillasMarca.ts`, `cabeEnRenglonDeArriba`).
- **H-39.** Sello: el nombre en arco nunca pasa de 158° (las estrellitas van a 90°); nombre largo → se reparte entre el
  arco de arriba y el de abajo, sin dejar "DE" suelto; la línea de base de arriba bajó a r=212 para que los acentos de las
  mayúsculas no toquen el anillo. La línea de apoyo ya no repite el giro (ni la ciudad) que el nombre ya dice
  (`dibujoLogo.ts`, `logo.ts`: `nombreYaDice`, `sinRepetirNombre`, también al dibujar un logo ya elegido).
- **H-07 y H-22**: comprobados, siguen bien.
- **Detalles vistos en el repaso**: la publicación 3 sin opinión real ahora es "ASÍ SOMOS" + eslogan firmado con el nombre
  (antes la firmaba "— Hacemos cada pastel…", como si fuera un cliente); la historia de estreno dice "Somos los de siempre,
  con nueva cara"; el emblema ya no separa "Doña / Lupita" al partir el nombre; el color de texto ya no dice "Textos
  claros" (sonaba a "letras claras"): "Letras de tus textos: se leen fácil".
- **Motor (D y F lo usan; mismas firmas):** el botón prefiere un solo renglón (letra hasta 78 %) antes de partirse en dos;
  cuando un texto no cabe, se recorta quitando palabras completas y sin dejar "de", "y" o "para" colgando antes del "…".
- **Giros mal reconocidos (22:05).** Antes: "Consultoría para empresas" salía como **salud** (eslogan "Tu salud, en buenas
  manos", "Agenda tu cita", "cura garantizada" en las palabras a evitar), porque el patrón de salud tenía `consultori`;
  "Despacho contable" y "Espacio de coworking" salían como **estética** (`spa` dentro de "de**spa**cho"/"e**spa**cio");
  "Vacunas para perros" como estética (`unas`); "Medición de terrenos" como salud; "Clínica de celulares" como salud;
  "Seguros de auto" como mecánica; "Estética canina" y "Alimento para mascotas" sin mascotas; "Pizzería" y
  "Tortillería" sin giro; "Ferretería Ramón" como florería (`ramo`); "encanto" como música; un color "#3D5A80" como
  tecnología. Después: patrones con límites de palabra y una lista corta de frases compuestas que deciden antes que la
  tabla (`FRASES_QUE_DECIDEN` en `server/render/giros.ts`). Probado con 136 giros de ejemplo (`tmp/E3/cruces*.ts`); quedan
  3 dudosos a propósito ("Huaraches artesanales" → antojitos, "Hotel boutique" → ropa, "Agencia de viajes" → consultoría).
  Solo Marca y el motor usan esta tabla (la Gerenta tiene su propio `giroDeFrase`).
- **H-38 también en el logo.** La propuesta A decía "Respeta tus colores de siempre" a cualquier negocio con la cámara del
  logo en amarillo, aunque nadie hubiera leído sus colores. Ahora solo dice "Conserva los colores que ya usas" si
  `coloresDetectados` trae alguno; si no, "Tu nombre ordenado y claro, con … al lado". A la IA se le dice lo mismo y se
  descarta lo que afirme lo contrario; las propuestas ya guardadas con la frase vieja se corrigen al elegir
  (`AFIRMA_COLOR_PROPIO`, ahora compartida en `apoyo.ts`).
- **Línea de apoyo del logo**: si "Consultoría y servicios · Monterrey" no cabe, va "Consultoría · Monterrey" (antes se
  perdía la ciudad) y, si el nombre ya lo dice ("Grupo Arista Consultores"), solo "MONTERREY". Lo mismo cuando el nombre
  dice el giro que dio el dueño: "Despacho Contable Ruiz y Asociados" lleva "MÉRIDA" (antes "CONSULTORÍA · MÉRIDA").
- **"Preséntate" sin nombre**: el texto ya no es solo "Tamales ricos." bajo "Tamales con sabor de barrio"; con un "qué
  vende" de 2 o 3 palabras y sin ciudad va la frase de oficio ("Preparamos tamales con sazón de casa…").
- **Giro nuevo "Eventos y fiestas" (22:15).** Antes, un salón de fiestas caía en fotografía: "Capturamos tus momentos…",
  "Cuéntanos de tu sesión", paleta "Negro Lente/Papel Foto" y logo con cámara, como si tomara fotos. Ahora tiene su renglón
  (`eventos` en `giros.ts`: salón/jardín/quinta de eventos, fiestas infantiles, renta de mobiliario…), su voz en `voz.ts`
  ("Tu fiesta, como la imaginas", "Cuéntanos de tu evento") y un ícono nuevo de **globos** (`iconos.ts`, se lee a color y
  en blanco). Fotografía queda solo para foto y video ("Fotografía de eventos" sigue siendo fotografía). Sin carpeta de
  arte propia: usa la general, redibujada con sus íconos.
- **Invitación + canal** (`conCanal` en `textos.ts`): ya no sale "Ven a conocernos por mensaje" ni "Ven por tu café por
  WhatsApp" → "Ven a conocernos o mándanos mensaje", "Ven por tu café o escríbenos por WhatsApp"; y "Pregunta por tallas y
  modelos en WhatsApp" (sin "por… por").
- **Invitaciones que suponían algo (22:20)**: el restaurante ya no dice "Reserva tu mesa" (no sabemos si reserva) sino
  "Pregunta por el menú"; la escuela, "Pregunta por horarios" en vez de "por los grupos" (puede dar clases individuales).
  Revisados los textos sin IA de 19 giros más (`tmp/E3/textos-giros.ts`): sin otras frases raras.
- **Corazón liso (22:21)**: el corazón con línea de pulso parecía de clínica en el sello de la florería; ahora florería,
  fotografía y eventos usan `corazon_liso` y el de pulso se queda en salud, gimnasio, veterinaria y dentista (a la IA se
  le describen como "un corazón" y "un corazón con pulso").
- **Recortes sin palabra colgando (22:25)**: "…sin exagerar ni..." → "…sin exagerar ni prometer…": la lista de palabras
  que no pueden quedar antes del "…" ahora incluye ni, no, que, al, sin, como, lo, le, mi… y quita varias seguidas
  ("lo que no"). En el manual (PDF y vista) y en el motor (`ajustarTexto`).
- **IA real, 1 corrida (22:24, US$0.08, 3 llamadas)** sobre el caso H-38 (sin logo ni página, marca previa
  "propuesta"): paleta "Rosa Fiesta · Chocolate Abuela · Amarillo Talavera · Crema Tres Leches · Cacao Profundo" con un
  porqué que no supone nada suyo; textos "Tres leches para celebrar en grande"; logos sin hablar de sus colores. Ni un
  "de siempre", "ya reconocen" ni "tu color actual" en todo el kit. Manual y plantillas bien medidos.
- **IMPI, clase sugerida (22:28)**: `registro.ts` tenía sus propias palabras y los mismos tropiezos ("Despacho contable" →
  Clase 44 de belleza por la "spa" de "despacho"; "Clínica de celulares" → servicios médicos; gimnasio, escuela,
  mecánico, florería, bicis, tamales y eventos sin clase). Ahora sale de la misma tabla de giros (`CLASE_POR_GIRO`):
  despacho → 35; celulares → 9/37/42; tamales → 43; salón de fiestas → 41 o 43; gimnasio y escuela → 41; mecánico → 37;
  bicis → 12/37; florería → 31/44; inmobiliaria → 36/37; fotografía → 41; tienda → 35. Siempre como "orientación
  inicial" que se confirma en ClasNiza.
- **Firma de las plantillas sin la línea diminuta (22:38).** El logo solo aparece en las plantillas como firma chica, y
  ahí "ANTOJITOS · IZTAPALAPA, CDMX" quedaba de ~4 px: una raya ilegible. Ahora el emblema y el horizontal marcan esa
  línea (`<!--apoyo-->…<!--/apoyo-->`, `data-caja-sin-apoyo`, `<g data-sin-apoyo-dy>` en `dibujoLogo.ts`) y el motor la
  quita solo en la firma (`logoSinApoyo` en `server/render/lienzo.ts`, dentro de `prepararLogo`): queda ícono + nombre,
  bien encuadrado (en el horizontal, el nombre centrado con el cuadro). El sello no cambia. El SVG que guardan el kit, la
  página (D) y las redes (F) es el mismo de antes: las marcas son un comentario y dos atributos que no se dibujan.
- **Logo ligero: con nombre largo ya cabe en la página (22:41).** La página (D) acepta logos de hasta 45 000 caracteres
  (`sanitizarSvgLogo`) y si no, pone uno de respaldo. "Taller de Herrería y Soldadura Hermanos Martínez" pesaba 46 000 a
  52 000 y "Pastelería y Repostería Fina Doña Guadalupe Hernández" hasta 56 000: la página salía sin su logo. Ahora las
  letras se escriben compactas (`rutaCompacta` en `server/render/svg.ts`: coordenadas relativas con un decimal, sin ceros
  de sobra; el redondeo no se acumula): pesan 53 % de antes (esos dos: 29 600 y 31 800; un nombre normal, ~10 000). Se
  comprobó que la ruta, leída de vuelta, tiene los mismos comandos y se mueve 0.048 como máximo, y a la vista el logo es
  igual. Pruebas de la página (D) en verde con el cambio.
- **Clubes y comunidades de empresarios (22:55).** Antes: "Membresías, eventos y mentorías para empresarios", "Eventos
  para emprendedores" u "Organizamos eventos de networking" salían como **fiesta** (globos, "Tu fiesta, como la imaginas",
  paleta Uva Fiesta), y "Eventos corporativos" igual. Ahora hay renglón **"Comunidad de negocios"** (`comunidad` en
  `giros.ts`: club, comunidad, red, asociación o cámara de empresarios/emprendedores/negocios/comercio, networking, expos
  y bazares de emprendedores), con ícono nuevo de **personas** (`iconos.ts`), paleta Azul Confianza/Naranja Impulso, voz
  ("Negocios que crecen juntos", "Reunimos a dueños de negocio para conectar…", "Pregunta cómo sumarte"), clase IMPI 35
  y/o 41, y en las plantillas **"Cómo sumarte"** (escríbenos · cuéntanos de tu negocio · te contamos cómo participar) en
  vez de "Cómo cotizar con nosotros / Te mandamos tu cotización". Mentorías, coaching, aceleradoras e incubadoras van a
  consultoría; "Eventos corporativos/empresariales" ya no es fiesta (queda neutro).
- **Talleres, clases y salones (22:55).** Antes: "Taller de inglés", "de música", "de fotografía", "de robótica para
  niños", "Clases y talleres de baile" → **manufactura** (engranes, "Acero Azul"); "Clases de cocina" y "Escuela de
  cocina" → restaurante; "Escuela de belleza", "Academia de maquillaje" → estética; "Cursos de barbería" → barbería;
  "Clases de costura" → textil; "Taller de reparación de celulares/computadoras" → manufactura; "Salón para fiestas",
  "Renta de salón para eventos", "Salón social" → estética; "Salón para XV años" → pastelería; "Casa de té" →
  inmobiliaria. Ahora: clases, cursos, escuelas y academias → educación (solo cuando la frase empieza así: "Pastelería y
  clases de repostería" sigue siendo pastelería; música y deporte se quedan en su renglón); los talleres de oficio
  (herrería, tapicería, costura, hojalatería) no cambian; reparación de equipos → tecnología; salones de fiestas →
  eventos. Sondas de antes sin cambios (71/76 y 54/60, las diferencias son a propósito).
- **Apellidos que parecían giro (23:00, aviso de D4).** "Despacho Herrera, contadores…" salía como taller (herrería),
  "Abogados Flores y Asociados" y "Consultorio Dental Ramos" como florería, "Abogados Zapata" y "Despacho Calzada" (y
  cualquier dirección en "Calzada de…") como ropa, "Despacho Cabello" como estética, y "Cerrajero… apertura de autos"
  como mecánica. Ahora herrería/herrero, flores o ramos con contexto de flores ("Flores para toda ocasión", "venta de
  flores", "ramos buchones", o el nombre empieza con "Flores"), calzado/zapatos y cabello de verdad ("corte de
  cabello"); el cerrajero va a taller (oficio).
- **"Así de fácil" según el giro (23:08).** Antes todas las plantillas decían "Cómo pedir" y el paso 2 era la invitación
  de la voz: un dentista "pedía", una taquería quedaba "1. Escríbenos · 2. Ven con hambre · 3. Te confirmamos los
  detalles" y un gimnasio "2. Ven a conocernos · 3. Te confirmamos los detalles". Ahora `ASI_DE_FACIL` en
  `plantillasMarca.ts` usa las palabras de la semana 1 de redes: "Cómo agendar tu cita" (dentista, salud, estética),
  "Cómo apartar tu lugar" (barbería), "Cómo inscribirte" (escuela, gimnasio), "Cómo comprar" (tienda, ropa, joyería),
  "Cómo apartar tu fecha" (eventos), "Cómo empezar" (consultoría, inmobiliaria, tecnología, mascotas), "Cómo cotizar"
  (taller, maquila y todo lo que vende a empresas), "Cómo sumarte" (comunidad) y "Cómo pedir" (comida y florería). Pasos de
  28 letras o menos (caben en un renglón en la historia) y, si se parten, en renglones parejos ("Te contamos / cómo
  empezar", no "Te contamos cómo / empezar").
- **El dibujo de las plantillas sigue al giro, no al nombre (23:06).** "Clínica del Celular" salía con corazón con pulso
  y hoja (salud) en la tarjeta del eslogan y en "Así de fácil", porque el motor miraba primero el nombre. Ahora mira
  primero el estilo visual, que la paleta guarda con el giro al frente ("tecnología · …"); y "Clínica/Hospital del
  celular", "Doctor Celular" o "Dr. PC" ya se reconocen como tecnología. Y si el estilo empieza con la etiqueta del giro
  ("florería · elegante y de boutique"), esa manda aunque el resto traiga palabras de otro renglón (antes: ropa).
- **Mascotas sin aire de clínica (23:05)**: corazón liso y destellos en vez del corazón con pulso y la cruz (una estética
  canina o una tienda de alimento no son veterinaria).
- **Nombres raros en el logo (23:14).** Con un emoji en el nombre ("Tacos 🌮 El Primo") el logo dibujaba un cuadrito
  vacío; ahora se quita lo que la letra no sabe dibujar (`soloConGlifo` en `svg.ts`) y queda "Tacos El Primo". Probados
  también "Café & Pan", "D'Lupita", "100% Natural", `La "Güera"`, `Señor <Tacos>`, "Ñ" y un nombre de 32 letras en las
  tres formas: SVG válido, se dibuja, la firma sale y la página lo acepta. Las plantillas (satori) ya ignoraban los emojis.

## Cómo probar
- `npx tsx tmp/E3/kit.ts` → kit completo de 7 negocios (H-38 con marca previa "propuesta", tamales sin nombre, nombre
  largo, Bici Clínica, consultoría a empresas, Tamales Doña Mary, florería con página y color propio) en `tmp/E3/kit/<caso>/`
  (`index.html` y `textos.md` por negocio). `--caso=largo,bici --elegir=c` para elegir otro logo.
- `npx vitest run server/entregables/marca/tercera-vuelta.test.ts` (H-38 ×3, H-39 ×2, H-44, eventos e invitación, IMPI, 27 giros que antes
  caían en otro, 15 de clubes, talleres y salones y 9 de apellidos, club de empresarios, firma sin línea de apoyo y logo ligero
  con nombre muy largo). `npx tsx tmp/E3/kit.ts --caso=club` arma el kit de un club de empresarios.
