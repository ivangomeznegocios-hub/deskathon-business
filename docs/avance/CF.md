# Carril CF · avance
Actualizado: 00:12

Revisoras (antes C) y soluciones de Redes, Google y Publicidad (antes F). Encargo: `docs/carriles/vuelta-dueno.md` §3 "CF".
Carpetas: `server/hormigas/**`, `server/herramientas/**`, `server/entregables/{redes,google,publicidad}/**`.
Lo de antes (decisiones, nombres, formas de las lecturas) sigue en `docs/avance/C.md` y `docs/avance/F.md`.

## Ya funciona
- **Lectura completa de su página** (para B3): `leerContacto(url)` en `server/herramientas/pagina.ts` lee la portada y
  su página de contacto (si la enlaza) y devuelve WhatsApp, teléfonos (con si son de WhatsApp o para llamar), correos,
  redes, dirección, horario y mapas. `leerPagina` también lee la página de contacto y deja todo en
  `lecturas.sitio.contacto` (y suma teléfonos, correos y redes a los de siempre). Las páginas de contacto leídas se
  registran como fuente (se pueden citar). Prueba: `npx vitest run server/herramientas/lectores.test.ts`.
- **Dos teléfonos se preguntan, nunca se corrigen (punto 11).** Visibilidad · "Datos iguales": con más de un número
  queda amarillo, sin alerta, con `necesita: { tipo: 'dato' }` y la pregunta con botones (`telefonos_ambos`,
  `telefonos_viejo_<10 dígitos>`, `despues`). "Sí, los dos son míos" → verde; "El X ya no es mío" → rojo con alerta
  "Un teléfono que ya no usas sigue en …"; "Después" → no se vuelve a preguntar. La tabla de correcciones y la ficha
  de Google dicen lo mismo (nunca "unifícalos"). Lectura de la respuesta: `respuestaTelefonos` en
  `server/hormigas/respuestas.ts` (botón, texto libre o `notas.telefonos`). Prueba: `npx vitest run server/hormigas`.
- **Nada se descarga como nota.** `sinNotas` (dentro de `conDatosSeguros`, `server/entregables/redes/negocio.ts`)
  quita los .txt de Redes, Google y Publicidad; `descargar` queda en true solo si hay imagen o PDF.
- **Las redes que te convienen (punto 14).** Tabla `Red · Cómo vas hoy · Para qué te sirve · Qué hacer hoy` (se
  apila en tarjetas). "Cómo vas hoy" = calificación de 0 a 100 hecha solo con lo leído (`presenciaDe` en
  `server/entregables/redes/recomendacion.ts`): publicó en el último mes 35, seguidores 20, descripción 15, enlace 15,
  publicaciones 15; lo que no se pudo ver no suma y no se reclama; sin lectura dice "sin datos". Tareas (máx. 6):
  "Abre tu cuenta de TikTok" (`pide: 'enlace'`), "Vuelve a publicar en Instagram" (con sus días reales), "Pon tu
  WhatsApp en tu perfil de …". `descargar: false`. Ver: `npx tsx tmp/CF/ver-rec.ts`.
- **Contenido y semana 1 (punto 15).** Las publicaciones que citan Contenido y Frecuencia llevan su miniatura
  guardada con nosotros (evidencia `enlace` + `archivoId` → `archivoUrl`), hasta 3. Semana 1: textos de 2 a 4 frases
  (máx. 350; se aceptan hasta 450), 3 a 5 hashtags, sin nota de texto, una línea con sus números reales ("Llevas 47 días
  sin publicar en Instagram. Aprovecha tus 1,240 seguidores…") y la tarea "Publica tu semana 1".
- **Mismo usuario (punto 16).** Con usuarios distintos: "Por qué importa" (2 líneas) + "Tus usuarios hoy" (red →
  @usuario) + bloque `opciones` "Así las dejo" (`dejar`) · "Quiero unificarlas" (`unificar`); no propone ni revisa nada
  hasta que elige. "Así las dejo" se respeta sin insistir. Al unificar: usuario + alternativas, "Cómo está" en cada red
  ("Ya es tuyo", "Parece libre", "Lo tiene otra cuenta", "No pude confirmarlo"), el aviso de que nada es 100% seguro y
  tareas "Cambia tu usuario de X a @…". Si ya usa el mismo en todas, solo se lo confirma. Sin cuentas: propone directo.
- **Historias y video (punto 17).** 3 historias + 2 guiones (máximo), "Cómo grabarlos" (formato, duración, dónde
  subirlos según sus redes), la pregunta "¿Quieres salir a cuadro?" (`a_cuadro` · `sin_cara`; sin cara, ninguna
  escena lo pone a cuadro) y el aviso "Muy pronto vas a poder grabarte aquí mismo…". Sin nota de texto.
- **Asistentes de IA (punto 21).** Abre con por qué importa (una línea), "La prueba de hoy (fecha)" con lo que le
  preguntamos al asistente, lo que contestó, si te mencionó y la fuente (sale de la evidencia de la revisión:
  `citaPruebaAsistente` / `leerPruebaAsistente` en `server/hormigas/respuestas.ts`), y 3 acciones listas para pegar:
  preguntas frecuentes para la página, descripción corta para perfiles (≤150) y texto para la ficha (sin teléfonos ni
  enlaces). Tareas de esas 3 acciones. Sin archivo.
- **Google en bloques (punto 22).** `comoTeVeGoogleHoy` (`server/entregables/google/hoy.ts`) abre la ficha de Google,
  las búsquedas y las reseñas: estrellas, reseñas, sin responder, fotos y "Al buscar «…» → Sales en el lugar N / No
  sales en los primeros 10", con la fuente y la fecha; debajo, a lo más 2 recomendaciones con esos números. La revisión
  guarda las posiciones en `lecturas.busquedas` (`BusquedaGuardada`); la tabla de búsquedas objetivo usa el lugar real
  cuando es la misma búsqueda. La ficha de Google ya no pregunta "¿cuál teléfono quieres?" (lo pregunta la revisión).
- `Revision.preguntar(...)` en `server/hormigas/comun.ts`: una revisora puede cerrar con color y dejar una pregunta
  con botones en su hilo (un solo mensaje por hormiguita, "Después" siempre).

## En proceso (en este orden)
9. Una sola alerta de marca parecida. 10. Textos fijos de anuncios ("Lánzalo directo…", tope diario).
11. Habitaciones nuevas: Publicidad en tres, `visibilidad.seo`, `visibilidad.competencia` (constructoras primero;
    K registra los tipos).

## Falta / bloqueado
- La rúbrica de la Inspectora para `usuario_sugerido` (`server/platica/inspectora.ts`, de B3) habla de proponer usuario;
  mi rúbrica propia ya dice que en modo pregunta NO se propone. Pedido a B3.
- Una opción sin elegir (usuario, salir a cuadro) deja "Me gusta" apagado hasta que el dueño elige (así lo dibuja A7).
- Tipos de solución nuevos (`anuncios_meta`, `anuncios_google`, `seo_pagina`, `comparativa_competencia`) los agrega K.

## Decisiones
- `ContactoPagina` (forma exacta en `server/herramientas/pagina.ts`): `{ url, abre, motivo, paginas, whatsapp,
  telefonos: { numero, whatsapp, llamadas }[], correos, redes: { red, url }[], direccion, horario, mapas, leidoEn }`.
- Teléfono "conocido" = el que dio el dueño o el de su página; si no hay, el de Google. Los demás se preguntan.
- La foto de perfil no entra en la calificación de redes: el lector no la trae y no se reclama lo que no se vio.
- `contenido` de `recomendacion_redes`: `redes` (solo las recomendadas, las usa la semana 1) y `tarjetas` (todas).
- Elecciones que se recuerdan al rehacer: `usuario_sugerido.contenido.eleccion` y `historias_guiones.contenido.salirACuadro`
  (se leen de `ctx.anterior` si esta vez no llega `opcionElegida`).
- `lecturas.busquedas`: `{ consulta, porNombre, lugar, vistos, url, buscadoEn }[]` (lo escribe Visibilidad).
