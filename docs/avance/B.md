# Carril B · avance
Actualizado: 16:46

> **16:42 · Relevo:** el carril B2 (por encargo de Iván) tomó `server/ia/**` y `server/platica/**`. Desde
> aquí ya no edito esas carpetas. Lo que dejé a medias está en "En proceso" y en "Falta".

## Ya funciona
- **16:38 · Gerenta REAL con un negocio real: cumple el criterio de terminado.**
  `npx tsx --env-file=.env.local server/platica/demo.ts "Vendo pan dulce y pasteles en la colonia Roma de la CDMX, se llama Panadería Rosetta"`
  (bitácora completa en `tmp/B/gerenta-real.log`):
  - Primer turno: 1 búsqueda, encontró su página (panaderiarosetta.mx) y su ficha de Rappi, y las propuso en
    tarjetas con texto sin pregunta ("…Dime cuáles sí son tuyos."). 8.2 s, US$0.135.
  - Luego una pregunta por mensaje, con botones; cada turno de 1.6 a 4.1 s y US$0.013–0.019 (lee ~23–27k
    tokens de caché y escribe ~1k). Guardó nombre, giro, tipo físico, cliente personas, WhatsApp normalizado
    (522221234567), marca registrada y quién tiene las contraseñas.
  - Llamó al equipo con 5 motivos concretos de SU negocio (Publicidad SÍ, porque ya tiene página y Rappi).
  - Total: 8 turnos de la IA (uno se perdió por un error de mi dueño automático, ya corregido), 9 mensajes de
    la Gerenta, **26.1 s y US$0.24**. Sin errores de la API.
  - Cosas que vi y ajusté a las 16:39 en las instrucciones (SIN probar con la API todavía): hizo una sola
    búsqueda y no halló su Instagram → ahora pide al menos 2 (nombre+giro+ciudad y nombre+Instagram+Facebook);
    guardó la ciudad como "Ciudad de México (colonia Roma)" → `ciudad` ahora dice "sin colonia" y la colonia
    va en `direccion`; dijo "¡Qué bonita tu página!" sin revisarla → "no elogies ni critiques lo que no
    revisaste".
- **16:37 · `crearIAReal()` PROBADA CONTRA LA API DE VERDAD** (llave lista desde las 16:36):
  `npx tsx --env-file=.env.local server/ia/prueba.ts` → las 3 partes bien:
  - Agente (revisora, Sonnet 5.5, búsqueda web): 3 búsquedas, encontró el sitio oficial, usó su herramienta
    después de ver la fuente; 17.7 s, US$0.070. Segundo turno sobre el mismo historial: leyó 10.8k de caché,
    1.3 s, US$0.002.
  - Salida estructurada (constructora, Opus 5.5, esfuerzo medio): JSON válido a la primera; 4.5 s, US$0.010.
  - Juicio con imagen (Inspectora, Opus 5.5, esfuerzo alto): sí vio la imagen, reprobó (1/10) con 5
    correcciones concretas; 5.4 s, US$0.018.
  - Total US$0.099. La cuenta aceptó las funciones beta (respaldo de modelo y pensamiento ligado).
  **Carriles C, D, E y F: ya pueden probar con `--env-file=.env.local`.**
- **15:10 · `crearIAReal()` lista** (`server/ia/real.ts`): `correrAgente`, `generarEstructurado` y `juzgar`
  completos, con las firmas de `server/ia/tipos.ts` sin cambios. Probada con un cliente falso (ciclo de
  herramientas, búsqueda/lectura web, pausas, rechazos, reintentos, salidas estructuradas, juicio con imagen):
  `npx vitest run server/ia` → 33 pruebas en verde. Tipos limpios.
- **15:24 · Gerenta conectada** (`platica.turnoGerenta`, ya la toma `server/registro.ts`): apertura fija,
  búsqueda web real, tarjetas "¿es tu negocio?", preguntas de una en una con botones, guarda datos y llama
  al equipo con motivo para cada una de las 5. Sin llave corre un guion de reglas con las mismas
  herramientas (Dulce Lupita sale con sus 3 tarjetas de ejemplo; cualquier otro negocio, pregunta sus
  enlaces). Probado por HTTP contra el servidor (`PUERTO_API=8783`): de la frase al llamado en 8 turnos.
  `npx vitest run server/platica` → 6 pruebas en verde.
- **15:31 · Mini-chat, Inspectora y cierre del resumen listos** (los cuatro ya los toma `server/registro.ts`):
  - `turnoHormiga`: cada hormiguita con su propia memoria; ve las fotos y capturas que manda el dueño;
    guarda datos confirmados (productos con precio, horario, fotos, logo…), pide rehacer una solución
    (`orquesta.solicitarConstruccion(id, camaraId, { instruccion })`) o volver a revisar con la captura
    (`orquesta.solicitarRevision(id, rama, { camaras, capturas })`). Marca lleva el flujo del IMPI, omitible.
  - `inspeccionar`: rúbrica por cada uno de los 21 tipos de entregable + la de la constructora + los datos
    confirmados ("no hay teléfono: no debe aparecer ningún número"); ve hasta 4 imágenes de la vista previa.
  - `cerrarResumen`: 3 competidores reales con búsqueda y su fuente (solo con enlaces que sí salieron en la
    búsqueda; nunca el propio negocio) y las palabras de cierre con el contacto de `ASESOR_URL`/`ASESOR_TEXTO`.
    Si la IA falla, cierra con reglas (nunca se queda sin cierre).
  - Probado por HTTP contra el servidor (8783, IA simulada): frase → 3 tarjetas → 7 preguntas → llamado con
    5 motivos → mini-chat de Marca → resumen con 3 competidores, en 3.9 s.
  - `npx vitest run server/ia server/platica` → **47 pruebas en verde**. Tipos limpios.
- **15:35 · Gerenta sola, para probar con la llave** (sin servidor, núcleo en memoria; el script contesta
  como dueño y se detiene en el llamado; imprime mensajes, tiempos y gasto):
  `npx tsx --env-file=.env.local server/platica/demo.ts "Vendo tacos al pastor en Monterrey, se llama …"`
  (sin llave corre con la IA simulada). `DEMO_TARJETAS=no` contesta "No, es otro" a todas las tarjetas.
- **15:52 · Probado en la interfaz real** (vite en 5183 contra mi servidor 8783, IA simulada, 390 de ancho):
  frase → 3 tarjetas → 5 preguntas → llamado con motivos → hormiguitas trabajando → mini-chat de Marca
  (lo de cobrar va al asesor) → resumen con cierre, 3 competidores y notas del asesor. Arreglos que salieron
  de verla en pantalla:
  - El texto que acompaña las tarjetas ya no pregunta "¿es tu negocio?" (cada tarjeta de A2 ya lo pregunta).
  - "Dejar para después" de la interfaz manda "Lo dejo para después.": antes el guion lo habría guardado
    como la ciudad; ahora cuenta como omitir. El "Después" que se agrega solo lleva la clave de su pregunta
    (antes, tocarlo en "¿A quién le vendes más?" repetía la pregunta).
  - Las preguntas con petición (ciudad, enlace de la página, WhatsApp, logo) ya no traen botón "Después"
    propio: la pantalla ya pone "Dejar para después".
  - La ciudad se toma de la frase ("…en Puebla…") con una lista cerrada de ciudades y estados (sin adivinar).
  - Las notas para el asesor llevan tema ("Cuánto y cómo cobrar", "Facturación e impuestos"…).
  - `npx vitest run server/ia server/platica` → **52 pruebas en verde**. Tipos limpios.
- **15:57 · Candados extra**:
  - Tope duro de preguntas: si la IA ya hizo 10 preguntas sin llamar al equipo, ese turno no llama a la IA:
    las reglas guardan la última respuesta y llaman al equipo con sus motivos.
  - La Inspectora recibe cada imagen numerada y con lo que es ("Imagen 2 (logo-blanco.png): Logo en blanco…
    se muestra sobre fondo oscuro; si la ves vacía, es normal"), para que no repruebe el logo en blanco.
  - `npx vitest run server/ia server/platica` → **54 pruebas en verde**. Tipos limpios.
- **16:03 · La Gerenta real recibe sus pendientes al día**: lo que el dueño contesta con un botón de las
  preguntas (`cliente:personas`) o deja para después se guarda con reglas ANTES de llamar a la IA, y cada
  mensaje le llega con `contesta="<pregunta>"`. Si dejó para después sus enlaces, ya no se le pregunta por
  sus redes. Recorrido completo por HTTP repetido (Gerenta → llamado → mini-chat → resumen): bien.
  `npx vitest run server/ia server/platica` → **55 pruebas en verde**.

## En proceso (lo dejo a B2)
- **Volver a correr la Gerenta real con los ajustes de las 16:39** (mismo comando de arriba) y comparar:
  que haga 2 búsquedas, que encuentre sus redes y que la ciudad quede sin colonia. Mi segunda corrida
  (`tmp/B/gerenta-real2.log`) no llegó a la API: Node se cayó al cargar los módulos ("Fatal process out of
  memory: Zone", la máquina estaba muy cargada). No es un error del código.
- `server/platica/demo.ts` (16:40) ahora también prueba, después del llamado, el mini-chat y el resumen:
  `DEMO_MINICHAT="marca|Mis colores son rosa pastel y café" DEMO_RESUMEN=1 npx tsx --env-file=.env.local server/platica/demo.ts "…"`.
  Probado solo con la IA simulada (funciona); con la API real, NO lo corrí.

## Falta / bloqueado
- Con la API real ya probado: `server/ia/prueba.ts` (16:37) y la Gerenta completa (16:38).
  **Falta con la API real:** mini-chat, resumen (competidores con búsqueda) e `inspeccionar` sobre un
  entregable de verdad (el juicio con imagen sí se probó en `prueba.ts`).
- **Costo medido:** Gerenta completa US$0.24 (de la frase al llamado). `prueba.ts` US$0.10.
  **Estimado (sin medir):** resumen US$0.30–0.50 · mini-chat US$0.02–0.05 por mensaje · Inspectora
  US$0.08–0.12 por entregable (el juicio de prueba, con una imagen chica, costó US$0.018).

## Decisiones (lo que otros carriles deben saber)
- **Modelos por rol** (variable para cambiarlo sin tocar código):
  gerenta `claude-opus-5-5` esfuerzo low · revisora `claude-sonnet-5-5` medium · constructora `claude-opus-5-5`
  high · platica `claude-opus-5-5` low · inspectora `claude-opus-5-5` high · rapida `claude-haiku-5-5` low.
  Cambiar: `IA_MODELO_<ROL>`, `IA_ESFUERZO_<ROL>`, `IA_MAXTOKENS_<ROL>` (ej. `IA_MODELO_REVISORA=claude-opus-5-5`).
  Si una constructora tarda demasiado para los 270 s, pásale `esfuerzo: 'medium'` en la llamada.
- **`web: { buscar, leer, dominios }`**: el número es el tope de usos de esa corrida. Búsqueda $0.01 c/u.
  Revisoras y constructoras usan búsqueda/lectura con filtrado dinámico (`web_search_20260318`); la Gerenta y
  el mini-chat, la básica (contesta más rápido). `IA_WEB_BASICA=1` / `IA_WEB_DINAMICA=1` fuerzan una para todas.
- **`alFuente`** se llama una vez por URL (resultado de búsqueda o página leída) ANTES de ejecutar las
  herramientas propias de ese mismo paso. Las fuentes de una búsqueda cuentan como leídas.
- **`alAvance`**: `busqueda` (detalle = lo que busca), `lectura` (detalle = URL), `herramienta` (nombre),
  `texto` (primeras 280 letras). Llega en vivo (todo va por streaming). Para pantalla, conviértanlo en frase humana.
- **Historial (`mensajes`)**: se devuelve completo y sin editar (con pensamiento). Para continuar un hilo,
  pásalo tal cual en `historial` y **no cambies `sistema` ni la lista de herramientas (ni sus topes web)
  entre turnos** del mismo hilo; lo que cambia va en `entrada`.
- **Herramientas propias**: nombre en snake_case; la entrada se valida con zod antes de ejecutar; si no
  cumple, o si `ejecutar` lanza un `Error`, el mensaje vuelve al modelo como error de herramienta para que
  corrija (escribe mensajes de error claros en español). Se ejecutan una por una, en orden.
- **Paro**: `fin` · `detenido` (una herramienta devolvió `{detener:true}`) · `max_pasos` (default 12) ·
  `limite` (no empieza una llamada si quedan < 8 s para `limite`; corta 2.5 s antes) · `rechazo` · `max_tokens`.
  Si no pasas `limite`, se usan 240 s. Pásale siempre `ctx.limite - margen`.
- **Errores**: `ErrorIA` con mensaje claro en español (llave inválida, modelo inexistente, sin saldo,
  saturado tras reintentos). Reintenta solo 429/5xx/529/red con espera, sin pasarse de `limite`.
- **Rechazo por política**: se pide a la API respaldo automático de modelo (`fallbacks: 'default'`, beta).
  Si la cuenta no acepta alguna beta, se apagan solas y sigue sin ellas (`IA_SIN_BETAS=1` para forzarlo).
- **`generarEstructurado`**: usa salidas estructuradas de la API (esquema desde zod) y además valida con zod;
  si no cumple, una corrección con el error; luego `ErrorIA`. Restricciones como `.min()`/`.regex()` se
  validan de nuestro lado (la API solo garantiza la forma).
- **`juzgar`**: rol inspectora; aprueba solo con calificación ≥ 7 y sin datos inventados; si aprueba,
  `correcciones` llega vacío; si no, máximo 8 concretas.
- Imágenes: jpeg/png/gif/webp; JPEG de más de 3.6 MB se achica solo (lado máx. 1568 px); otros formatos
  pesados o raros llegan al modelo como nota "pide una captura".
- Cada corrida imprime una línea `[ia] etiqueta · modelo · tokens · búsquedas · US$ · s` (apágalo con
  `IA_SILENCIO=1`). `gastoDelProceso()` de `server/ia/real.ts` da el total del proceso.
- **Gerenta, datos que guarda**: `actualizarNegocio` (nombre, giro, tipo, cliente, ciudad, whatsapp con 52 +
  10 dígitos) y `guardarPerfil` (atiendeEnZona, marcaRegistrada, redesQueUsa, quienTieneContrasenas…).
  En `perfil.notas`: `pagina` (si/no/no_se), `logo` (no) y `omitido_<pregunta>` = "despues" para lo que el
  dueño dejó para después (no se vuelve a preguntar).
- **Botones de la Gerenta**: valor `clave:valor` (ej. `pagina:si`). Como el mensaje del dueño solo guarda el
  texto, el valor se recupera del último mensaje de la hormiguita. Si hay botones con clave y una pregunta,
  se agrega "Después" con la clave de esa pregunta (`cliente:despues`). Las preguntas con `pide` (ciudad,
  enlace de la página, WhatsApp, logo) no lo llevan: la pantalla ya pone "Dejar para después", que manda
  "Lo dejo para después." y cuenta como omitir.
- **Gerenta, cuándo no contesta**: si el turno llega sin mensajes nuevos y quedan tarjetas sin contestar,
  espera a que el dueño conteste todas (no responde a cada tarjeta).
- **Si la IA falla** en un turno de la Gerenta, contesta el guion de reglas (nunca deja al dueño esperando) y
  queda anotado en el historial; no se relanza el trabajo.
- Proponer un activo "encontrado" solo se permite con una URL que salió en sus búsquedas o en una página que
  abrió en ese turno (o con `vistoEn` = esa página). Lo que el dueño no confirme no se usa.
- **Inspectora**: rol `inspectora` (Opus 5.5, esfuerzo alto) con `limite = ctx.limite - 15 s`. Si las
  inspecciones tardan y la vuelta de corrección no alcanza (la columna pide > 110 s), bájala con
  `IA_ESFUERZO_INSPECTORA=medium`. Lo que la constructora mande en `inspeccion.rubrica` se suma a la rúbrica
  del tipo; `inspeccion.material` (texto o imágenes) reemplaza a la vista previa como material a juzgar.
- **Resumen**: corre con el modelo de la Gerenta, esfuerzo medio, hasta 5 búsquedas y 3 lecturas; guarda
  como máximo 3 competidores.
- **Mini-chat**: rol `platica` (Opus 5.5, esfuerzo bajo), hasta 6 pasos por turno. Lo que el dueño dice de
  ventas, cobros, facturación, atención, números, equipo o legal va a `anotarParaAsesor` sin opinar.
- No uso `eager_input_streaming` en las herramientas propias: sus entradas son cortas y así no hay JSON a
  medias que manejar.
- En el marco de vista previa de Deska la pestaña se reporta "oculta" y la interfaz pausa el sondeo (a
  propósito, `plataforma.visible()`): para probar ahí hay que forzar `document.visibilityState`. No es un
  problema del producto, solo de la herramienta de prueba.
