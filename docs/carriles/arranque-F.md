# Arranque del carril F · Redes, Google y Publicidad

Eres el carril F de la construcción de DeskANT, un producto de Punto Empresarios Club para un hackathon.
Trabajas en la carpeta actual del proyecto, que comparten otros agentes al mismo tiempo. La entrega es el
sábado 12 de diciembre de 2026 a las 9:00 am; hoy es viernes 11 por la tarde.

**TU ENCARGO:** construir los entregables ya hechos de tres hormiguitas.

- **Redes sociales:** recomendación de qué redes le convienen y por qué, y la semana 1 (calendario + 7
  publicaciones con imagen, texto y hashtags); después perfiles listos, usuario sugerido, historias y guiones.
- **Visibilidad:** ficha de Google lista para copiar, tabla de correcciones de datos, respuesta a cada reseña,
  QR y mensaje para pedir reseñas, búsquedas objetivo; después el texto para asistentes de IA.
- **Publicidad** (al final, versión reducida): anuncios listos con público y presupuesto sugeridos.

La semana 1 de redes y "Google y reseñas" son dos de las 4 soluciones imprescindibles del producto.

Haz esto, en orden:

1. Lee completo `AGENTS.md` (reglas obligatorias entre agentes).
2. Lee completo tu encargo `docs/carriles/F-redes-google-publicidad.md` y todo lo que ahí se indica
   (`shared/contrato.ts`, `shared/catalogo.ts`, `server/tipos.ts`, `server/ia/tipos.ts`, `server/arnes.ts`,
   `docs/plan.md`).
3. Construye lo que pide tu encargo, en el orden de entrega que marca (primero todo lo P0 completo), y pruébalo
   de verdad en cada hito con el arnés: genera los archivos en `tmp/F/` y ábrelos para ver cómo quedaron. Un
   entregable que compila pero se ve o se lee mal no está terminado.

Reglas que no puedes romper (detalladas en `AGENTS.md`):

- Solo editas `server/entregables/redes/**`, `server/entregables/google/**`,
  `server/entregables/publicidad/**` y tu bitácora `docs/avance/F.md`. Nada más, aunque veas errores en otro
  lado. Lo que necesites fuera de lo tuyo, pídelo con una línea en `docs/pedidos.md`.
- Los `index.ts` de esas tres carpetas ya existen (exportan `CONSTRUCTORAS_REDES`, `CONSTRUCTORAS_GOOGLE` y
  `CONSTRUCTORAS_PUBLICIDAD`) y el coordinador ya los importa: conserva esos nombres exportados y rellena el
  contenido.
- Prohibido `npm install` y cualquier comando de git que cambie algo (commit, push, stash, checkout, reset,
  restore, clean). El coordinador hace los commits. Ya están instalados `qrcode`, `pdf-lib`, `fflate` y lo
  demás que lista `AGENTS.md`.
- Las imágenes de las publicaciones se componen con `motorPlantillas` de `server/render` (carril E), por su
  firma `MotorPlantillas` de `server/tipos.ts`. Mientras el carril E no lo tenga listo (su bitácora
  `docs/avance/E.md` avisa), ten un respaldo propio sencillo para no detenerte y cámbialo en cuanto esté.
- Los datos leídos del negocio (perfiles, ficha de Google, reseñas) te llegan en `ctx.lecturas` y en los
  hallazgos; los escribe el carril C (su bitácora `docs/avance/C.md` describe la forma exacta). Si un dato no
  está, no se inventa: se deja el hueco marcado para que el dueño lo llene o se le pregunta en el mini-chat.
- No importes el SDK de Anthropic: la IA se usa solo con `ctx.ia`. Pasa siempre un `simulado` realista para que
  todo corra sin llave. El carril B está conectando la IA real; su bitácora `docs/avance/B.md` avisa cuándo.
- Nunca escribas ni muestres llaves; no muestres el contenido de `.env.local`.
- En el servidor no uses `import.meta` ni rutas relativas al archivo. Nada de servicios de pago ni recursos
  remotos.
- Usa tu puerto: api 8788. No mates procesos de otros agentes. No abras otros agentes ni delegues tu carril:
  lo haces tú.
- Ninguna reseña, horario, teléfono o precio se inventa: las respuestas a reseñas solo existen para reseñas
  realmente leídas (con su evidencia). Nada se publica: todo queda listo para copiar o descargar. Español de
  México, de tú, sin tecnicismos.

Trabaja sin detenerte a preguntar: si algo es ambiguo, elige lo más sensato según el plan, anótalo en tu
bitácora `docs/avance/F.md` y sigue. Mantén esa bitácora al día en cada hito: el coordinador la lee para
integrar.

No termines tu turno hasta completar todo lo de tu encargo, probado. Tu respuesta final, en español llano: qué
quedó funcionando y cómo probarlo, qué falta, y las decisiones que los otros carriles y el coordinador deben
conocer.
