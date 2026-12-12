# Carril CF · avance
Actualizado: 03:33 (relevo: otro agente siguió desde aquí a las 00:29)

Revisoras (antes C) y soluciones de Redes, Google y Publicidad (antes F). Encargo: `docs/carriles/vuelta-dueno.md` §3 "CF".
Carpetas: `server/hormigas/**`, `server/herramientas/**`, `server/entregables/{redes,google,publicidad}/**`.
Lo de antes (decisiones, nombres, formas de las lecturas) sigue en `docs/avance/C.md` y `docs/avance/F.md`.

**La lista §3 de CF está completa** (puntos 1 a 10). Desde las 01:00: recorrido como dueño y mejoras (abajo).
Cómo probar todo: `npx vitest run server/hormigas`, `server/herramientas`, `server/entregables/google`,
`server/entregables/redes`, `server/entregables/publicidad` (una carpeta a la vez); y para ver cada solución,
los guiones `tmp/CF/ver-*.ts` (IA simulada) y `tmp/CF/real-*.ts` (con `--env-file=.env.local`, gastan poquito).

## Ya funciona (lista §3)
- **Dos teléfonos se preguntan, nunca se corrigen (punto 11).** Visibilidad · "Datos iguales": con más de un número
  queda amarillo, sin alerta, con la pregunta con botones (`telefonos_ambos`, `telefonos_viejo_<10 dígitos>`, `despues`).
  "Sí, los dos son míos" → verde; "El X ya no es mío" → rojo con alerta; "Después" → no se vuelve a preguntar. La tabla
  de correcciones y la ficha de Google dicen lo mismo (nunca "unifícalos"). `respuestaTelefonos` en `server/hormigas/respuestas.ts`.
- **Lectura completa de su página** (para B3): `leerContacto(url)` en `server/herramientas/pagina.ts` (portada + su
  página de contacto: WhatsApp, teléfonos, correos, redes, dirección, horario, mapas); también en `lecturas.sitio.contacto`.
- **Nada se descarga como nota.** `sinNotas` (dentro de `conDatosSeguros`) quita los .txt de Redes, Google y Publicidad.
- **Las redes que te convienen (punto 14).** Imagen "Tus redes hoy" (barra de 0 a 100 por red hecha solo con lo leído:
  publicó en el último mes 35, seguidores 20, descripción 15, enlace 15, publicaciones 15; "Aún no la tienes", "Sin
  datos"), tabla `Red · Cómo vas hoy · Para qué te sirve · Qué hacer hoy` y hasta 6 tareas ("Abre tu cuenta de
  TikTok" con `pide: 'enlace'`, "Vuelve a publicar en Instagram" con sus días reales…). Ver: `npx tsx tmp/CF/ver-rec.ts`.
- **Contenido y semana 1 (punto 15).** Miniaturas de sus publicaciones reales como evidencia; textos de 2 a 4 frases, 3 a
  5 hashtags, una línea con sus números ("Llevas 47 días sin publicar en Instagram. Aprovecha tus 1,240 seguidores…").
- **Mismo usuario (punto 16).** Primero pregunta ("Así las dejo" · "Quiero unificarlas"); solo si quiere, propone con
  "Parece libre" / "No pude confirmarlo" y el aviso de que nada es 100 % seguro.
- **Historias y video (punto 17).** 3 historias + 2 guiones, "Cómo grabarlos", "¿Quieres salir a cuadro?" y "Muy pronto
  vas a poder grabarte aquí mismo…".
- **Asistentes de IA (punto 21).** Abre con la imagen "La prueba de hoy" (pregunta → lo que contestó de verdad → "Todavía
  no te menciona" → los 3 textos que lo cambian), por qué importa en una línea y 3 acciones listas para pegar, con tareas.
  Una respuesta del asistente del tipo "no pude buscar… se agotó el límite" ya NO cuenta como prueba (3 búsquedas, no 2).
- **Google en bloques (punto 22).** "Cómo te ve Google hoy" (`server/entregables/google/hoy.ts`): estrellas, reseñas, sin
  responder, fotos y "Al buscar «…» → lugar N", con fuente y fecha, y hasta 2 recomendaciones (también si sale pero abajo).
  "Tu ficha de Google" abre con "Así se verá tu ficha" (tarjeta tipo Google Maps con sus estrellas reales y "Falta: …");
  "Dónde te conviene aparecer" con "Así te encuentran hoy" (búsquedas reales); "Qué corregir y dónde" con "Tus datos en
  cada lugar" (lugar × dato: Sí · No · Otro). Dibujos en `server/entregables/google/dibujos.ts`.
- **Una sola alerta de marca parecida (punto 9).** `marca_parecida` solo la da Marca, una vez (`Revision.alerta`).
- **Publicidad en tres (punto 24).** `publicidad.anuncios` (solo revisión), `anuncios_meta` y `anuncios_google`
  (`server/entregables/publicidad/anuncios.ts`), "Muy pronto: conecta tu cuenta de anuncios…", tareas de probar, "Cuando
  tú decidas…". Una sola pregunta de anuncios para las tres.
- **Que tu página salga en Google (`visibilidad.seo`).** `analizarSeo` (`server/herramientas/seo.ts`): título,
  descripción, frase grande y foto al compartir → puntos de 0 a 100 ("pastelería" cuenta como "pasteles"; ciudad solo si
  atiende en una zona). Revisión `dictamenSeo` (verde ≥85, amarillo ≥55; sin página, liga de Linktree/Beacons o página en
  construcción: gris sin pedir nada). Solución `seo_pagina` (`server/entregables/google/seo.ts`): imagen "Hoy / Con tus
  textos nuevos", título ≤60, descripción ≤155, frase de portada (IA con reglas y respaldo), preguntas frecuentes, "Cómo
  cambiarlo" (WordPress, Wix, Shopify), "Muy pronto vas a poder conectar tu página…", tareas. Probado en páginas reales.
- **Tu competencia (`visibilidad.competencia`).** `server/herramientas/competencia.ts`: `consultaCompetencia` ("<giro>
  <ciudad>"), `armarCompetencia` (3 de su mismo giro en Google Maps, sin él ni sus sucursales ni otro estado, ordenados),
  `puntosDe` con LA MISMA regla para todos (estrellas 30, reseñas 25, fotos 15, página 20, horario 10; en línea: su
  página), `comparar` ("te gana / le ganas" con números). La revisión busca DESPUÉS de lo suyo (tope de 5 lecturas al
  mismo tiempo en Apify) y reusa la búsqueda de <6 h; si no alcanzó, la solución busca. Solución
  `comparativa_competencia`: marcador en imagen, "Aquí te gana · aquí le ganas", tabla lado a lado, enlaces, tareas con
  QUIÉN tiene lo que te falta; en línea con IA real busca 3 páginas y las lee con código; sin datos de su ficha "Tú"
  sale "sin datos" (nunca "0 de 100"); sin nada, no inventa y pregunta. Probado con Google Maps de verdad.
- **Opciones de estilo (§5).** `server/entregables/redes/estilo.ts`: "¿Cómo prefieres tus imágenes?" (Con fotos reales ·
  Con ilustraciones · Solo mis colores) con vista previa de cada una y `elegida` marcada (no apaga "Me gusta"); `elegir`
  rehace en ese estilo; también "Hazlo de nuevo con dibujitos / con fotos reales / solo mis colores". Primera vez: sus
  fotos o, si no hay, ilustraciones de su giro. En semana 1 y anuncios de Facebook e Instagram; historias y portada de
  perfiles respetan el estilo ya elegido (`notas.estilo_imagenes`, lo guarda la orquesta).

## Mejoras del recorrido como dueño (01:00 → )
- Lo visual primero en 7 fichas, con letra grande (A4: en el celular las imágenes se ven a ~30 %): títulos 56–64 px y
  texto 30–44 px sobre 1080 de ancho, menos palabras.
- Menos texto en "Tu ficha de Google" (sin avisos que repiten la tarjeta ni el "También vi el 222…").
- **Una petición a la vez en la plática** (`enviarPedidos`): una sola (la de botones primero); no se repite lo que ya se
  le pidió (con el llamado temprano la revisión corre dos veces) y, si ya tiene una petición abierta, solo se suma una
  pregunta nueva con botones (y ni esa si su presentación dejó una pregunta con botones sin contestar). Lo demás espera
  en su habitación con su "?". **En la apertura (etapa `platica`) las
  revisoras no escriben nada** (B3 02:25: el primer mensaje de cada hormiguita es su presentación); IMPI y anuncios ya van
  por la misma cola (`Revision.preguntar`). Pedido a K: que la rama con una pregunta de botones guardada se vuelva a
  revisar al cerrar la apertura.
- Dominio "Ya es mío" (`notas.dominio_propio`): es su dominio, verde con su respuesta, sin alerta `dominio_ocupado`.
- "Sale primero" en búsquedas no muestra directorios ("Las 10 mejores…", Tripadvisor…).
- Probado de punta a punta: `pruebas/recorrido.ts --aprobar` contra mi servidor (8784, IA simulada) llega al resumen en
  ~40 s con mis 16 soluciones; Visibilidad completa con IA y lector reales (60 s).
- **"Tu competencia" con los que nombró el dueño (03:02).** Si al pedirlo ("compárame con DaMonts y Sweet Delight") o
  al contestar "¿Quiénes sientes que son tu competencia?" en su plática nombra negocios, van ELLOS primero (antes se
  quedaban los de siempre): se buscan en Google Maps de su ciudad en UNA sola corrida (`buscarVariasFichas`), cada uno
  con la ficha que trae su nombre (si salen dos, la de su giro; nunca otro en su lugar) y se dice a quién no encontró.
  Sus páginas también van primero (sin redes sociales ni la suya). Con IA real, la IA rápida saca los nombres de lo que
  escribió (solo se quedan nombres que de verdad escribió); sin IA, por frases ("compárame con…", "mi competencia
  es…"). Si dijo "Después" o ya nos dijo quiénes, no se le vuelve a preguntar. Probado con Google Maps y la IA de
  verdad: "la neta los que más me pegan son los de DaMonts y una que se llama Sweet Delight, ah y también Petit choux"
  → los 3, en 28 s (US$0.0001 la IA). `tmp/CF/real-competencia-nombres.ts`. Si la lectura se cae, dice "hoy no pude
  buscarlos" (nunca "no los encontré"); si vende en línea, sus nombres se buscan en internet (con IA real) y, si no
  salen, "Hoy no pude encontrar las páginas de «X» ni de «Y». Si me pasas sus páginas…". La habitación, si el lector
  no respondió, dice "La vuelvo a buscar al preparar tu comparación".
- **"Ese no es mi competencia" (03:36).** Si al rehacer pide quitar a alguien ("quita a X", "X no es mi competencia",
  "no me compares con X"), se quita de la comparación, se le dice ("Quité a «X» de tu comparación, como me pediste") y
  sigue quitado en las siguientes versiones (`contenido.quitados`); si después lo nombra para compararse, vuelve. Con IA
  real lo entiende la IA rápida (probado: "La neta Petit choux no es mi competencia, ellos hacen puro postre francés"
  → quitado, 3 s); sin IA, por frases.
- Anuncios: "Muy pronto: conecta tu cuenta de anuncios…" ahora también dice "si quieres ayuda para lanzarlos, pídemela
  aquí". `demo-negocios.ts` ya arma SEO, competencia y los anuncios en dos (Meta y Google).
- Lo visual primero también en perfiles (foto y portada), historias, QR de reseñas (QR y tarjeta) y anuncios de Meta y de
  Google (los anuncios arriba; "Nada se paga ni se publica sin ti" justo abajo). Los avisos van después de la imagen.
- **La ronda de correcciones de la Inspectora ya no se toma como elección del dueño (03:15).** La orquesta la pega
  abajo de la instrucción ("Correcciones de la revisión de calidad…"); antes un "cambia…" suyo volvía "Quiero
  unificarlas" en usuarios, un "usa fotos reales" cambiaba el estilo elegido, y en competencia sus palabras podían leerse
  como nombres o páginas del dueño. Ahora `pedidoDelDueno` / `correccionesDeCalidad` (`redes/comun.ts`) las separan:
  estilo, salir a cuadro, usuarios, competencia y SEO solo leen lo del dueño; la IA recibe las correcciones con su propio
  título (no como "petición del dueño"). En competencia, esa ronda reusa la comparación de la versión anterior sin
  volver a buscar (los datos no cambian).

## En proceso
- Seguir recorriendo mis soluciones como dueño y mejorarlas. Nada a medias.

## Falta / bloqueado / avisos
- **Lector (Apify): tope de 5 corridas al mismo tiempo en la cuenta.** En el llamado temprano revisan varias hormiguitas
  a la vez y algunas lecturas esperan o se caen (`correrActor` reintenta). Avisado al coordinador (02:10).
- Una opción sin elegir (usuario, salir a cuadro) deja "Me gusta" apagado hasta que el dueño elige (así lo dibuja A4).

## Decisiones
- `ContactoPagina`: `{ url, abre, motivo, paginas, whatsapp, telefonos: { numero, whatsapp, llamadas }[], correos,
  redes: { red, url }[], direccion, horario, mapas, leidoEn }`.
- Teléfono "conocido" = el que dio el dueño o el de su página; si no hay, el de Google. Los demás se preguntan.
- `lecturas.busquedas`: `{ consulta, porNombre, lugar, vistos, url, buscadoEn, titulo?, descripcion?, otros? }[]`.
- `lecturas.competencia`: `CompetenciaLeida` (`{ modo, consulta, buscadoEn, fuenteUrl, competidores: { nombre, url,
  sitioWeb, senales, puntos }[], tu: { senales, puntos | null, fuente } }`); B3 y R pueden usarla para el resumen.
- Estilos: ids `estilo_fotos | estilo_ilustraciones | estilo_colores` (o `fotos | ilustraciones | colores`); se guarda
  en `contenido.estilo`.
- Elecciones que se recuerdan al rehacer: `usuario_sugerido.contenido.eleccion`, `historias_guiones.contenido.salirACuadro`,
  `semana1/anuncios.contenido.estilo`.
- Dibujos propios: `nodo`, `dibujarPng(arbol, ancho, alto, familias)` en `server/entregables/redes/imagenes.ts`.
- `correrActor(..., { memoriaMb })` y `buscarFichas(..., { memoriaMb })`: lecturas secundarias con menos memoria.
- `buscarVariasFichas(busquedas[], { porBusqueda })`: varias búsquedas de Google Maps en una sola corrida del lector.
- `PREGUNTA_COMPETENCIA` (exportada en `server/entregables/google/competencia.ts`): el texto exacto de "¿Quiénes sientes
  que son tu competencia?…"; la constructora lee la respuesta del dueño en su hilo, o la instrucción al rehacer.
- `CompetenciaLeida.consulta` = "los negocios que me diste" / "las páginas que me diste" cuando son los que él nombró.
  `contenido` de "Tu competencia": `{ competencia, nombrados, faltan, sinLector }` (`ContenidoCompetencia`).
- Dependo del texto "Correcciones de la revisión de calidad" con que la orquesta empieza la ronda de la Inspectora
  (`server/orquesta/index.ts:718`) para separarla de lo que pidió el dueño.
