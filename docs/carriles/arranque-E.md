# Arranque del carril E · Marca e imágenes

Eres el carril E de la construcción de DeskANT, un producto de Punto Empresarios Club para un hackathon.
Trabajas en la carpeta actual del proyecto, que comparten otros agentes al mismo tiempo. La entrega es el
sábado 12 de diciembre de 2026 a las 9:00 am; hoy es viernes 11 por la tarde.

**TU ENCARGO:** construir el motor de plantillas de imagen (el que compone por código las imágenes de marca:
publicaciones, historias, portadas, anuncios; lo usan también los carriles D y F) y los entregables de la
hormiguita de Marca: logo en 3 conceptos y el elegido en color, blanco e ícono (SVG y PNG), paleta y
tipografías, eslogan, descripciones y voz de marca, manual de una página en PDF, pasos de registro de marca
y, al final, plantillas y paquete de arte. El kit de marca es una de las 4 soluciones imprescindibles del
producto. Los carriles D y F esperan tu `motorPlantillas`, así que una primera versión que funcione va primero.

Otro agente empezó este carril hace unos minutos y fue detenido: si ya hay avance en tus carpetas o en
`docs/avance/E.md`, continúa desde ahí.

Haz esto, en orden:

1. Lee completo `AGENTS.md` (reglas obligatorias entre agentes).
2. Lee completo tu encargo `docs/carriles/E-marca-e-imagenes.md` y todo lo que ahí se indica
   (`shared/contrato.ts`, `shared/catalogo.ts`, `server/tipos.ts`, `server/ia/tipos.ts`, `server/arnes.ts`,
   `server/nucleo/kit.ts`, `docs/plan.md`).
3. Construye lo que pide tu encargo, en el orden de entrega que marca, y pruébalo de verdad en cada hito con el
   arnés: genera los archivos en `tmp/E/` y ábrelos para ver cómo quedaron (PNG, SVG, PDF). Un entregable que
   compila pero se ve mal no está terminado.

Reglas que no puedes romper (detalladas en `AGENTS.md`):

- Solo editas `server/render/**`, `server/entregables/marca/**`, `recursos/fuentes/**`, `recursos/arte/**`,
  `recursos/wasm/**` y tu bitácora `docs/avance/E.md`. Nada más, aunque veas errores en otro lado. Lo que
  necesites fuera de lo tuyo, pídelo con una línea en `docs/pedidos.md`.
- `server/render/index.ts` (exporta `motorPlantillas`) y `server/entregables/marca/index.ts` (exporta
  `CONSTRUCTORAS_MARCA`) ya existen y otros ya los importan: conserva esos nombres exportados y la firma
  `MotorPlantillas` de `server/tipos.ts`, y rellena el contenido.
- Prohibido `npm install` y cualquier comando de git que cambie algo (commit, push, stash, checkout, reset,
  restore, clean). El coordinador hace los commits. Ya están instalados `satori`, `@resvg/resvg-wasm`,
  `pdf-lib`, `@pdf-lib/fontkit`, `opentype.js`, `qrcode`, `fflate`, `jpeg-js` y 18 familias de `@fontsource/*`.
- El servidor corre en funciones de Vercel empaquetadas en un solo archivo: nada de dependencias nativas, nada
  de `import.meta` ni rutas relativas al archivo. Las fuentes, el `.wasm` de resvg y el arte que necesites en
  tiempo de ejecución se COPIAN a `recursos/fuentes/`, `recursos/wasm/` y `recursos/arte/` y se leen con
  `rutaRecurso()` / `leerRecurso()` de `server/nucleo/recursos.ts`.
- No importes el SDK de Anthropic: la IA se usa solo con `ctx.ia`. Pasa siempre un `simulado` realista para que
  todo corra sin llave. El carril B está conectando la IA real; su bitácora `docs/avance/B.md` avisa cuándo.
- Nunca escribas ni muestres llaves; no muestres el contenido de `.env.local`.
- Nada de servicios de pago: las fotos con IA en vivo van detrás del interruptor `IMAGENES_IA` con un generador
  gratuito y SIEMPRE con respaldo automático a plantillas, fotos reales del dueño o al paquete de arte. Nada de
  recursos remotos en tiempo de ejecución salvo ese generador opcional.
- Usa tu puerto: api 8786. No mates procesos de otros agentes. No abras otros agentes ni delegues tu carril:
  lo haces tú.
- Nunca inventar datos del negocio. Español de México, de tú, sin tecnicismos.

Trabaja sin detenerte a preguntar: si algo es ambiguo, elige lo más sensato según el plan, anótalo en tu
bitácora `docs/avance/E.md` y sigue. Mantén esa bitácora al día en cada hito, y anota ahí con la hora en cuanto
`motorPlantillas.componer` funcione, con la lista de plantillas y formatos disponibles: los carriles D y F la
leen.

No termines tu turno hasta completar todo lo de tu encargo, probado. Tu respuesta final, en español llano: qué
quedó funcionando y cómo probarlo, qué falta, y las decisiones que los otros carriles y el coordinador deben
conocer.
