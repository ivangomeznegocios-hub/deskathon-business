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
Actualizado: 16:20

## En proceso
- Revisión visual completa hecha (motor, logo, paleta, manual, textos). Lo que no pasa: arte de respaldo
  abstracto (parece foto vacía), espacio muerto en plantillas, nombres cortados ("Taller Industrial San…"),
  iniciales "DL" en todo, logos genéricos (corona, flor de círculos, iniciales en círculo).
- Trabajando en: ajuste de texto medido con las fuentes reales, íconos por giro, arte ilustrado con los
  colores de la marca, rediseño de las 8 plantillas. Sin cambiar firmas ni nombres exportados.
