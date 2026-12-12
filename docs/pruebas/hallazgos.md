# Hallazgos del carril H (pruebas de integración)

Cómo se probó: servidor real en `PUERTO_API=8789` (IA **simulada**) + interfaz `PUERTO_WEB=5189`, abierta **sin**
`?simulado`. El recorrido del dueño se hizo con el navegador de Deska (la app dentro de un marco exacto de 390 × 844,
porque el modo celular de la herramienta deja el ancho en 980) y con Chrome sin ventana a 390 × 844 (×2) y
1100 × 720 para las capturas (scripts en `tmp/H/`: `cdp.mjs`, `foto.mjs`, `escaneo.mjs` —abre cada cámara y busca
imágenes rotas, cosas fuera de pantalla, tecnicismos y botones chicos— y `platicar.mjs`, que contesta la plática por
la API con un guion).

- 1.ª pasada (celular, 16:12–16:55): "Vendo pasteles para bodas, se llama Dulce Lupita". **Ojo:** mi servidor de esa
  pasada se arrancó a las 16:10 sin `watch`, así que corrió con el código de las 16:10.
- 2.ª pasada (panel 1100 × 720, 16:52–17:00): "Vendo tamales ricos" + casos raros (mismo servidor de las 16:10).
- Re-pruebas con el código de las 17:06 (servidor nuevo): "Vendo pasteles para bodas, se llama Pastelería Doña Chela"
  (sin la palabra "Dulce Lupita" para no caer en el modo de ejemplo) y "Vendo tamales ricos" sin nombre.
- 3.ª pasada con **IA real** (17:18–17:33, código de las 17:16): una taquería real y pública del Centro de la CDMX
  ("Tenemos una taquería en el Centro de la Ciudad de México, se llama Los Cocuyos"). **No se publicó nada.**
  Costo de IA de toda la pasada: **US$3.22** (71 llamadas). Lecturas reales: Instagram, Facebook y Google Maps.
- Re-pruebas con el código de las 17:40 (IA simulada, 17:41–17:46): negocio sin nombre, anuncios, paquete,
  recordatorio, orden de ataque y captura en una cámara gris.
- 4.ª pasada (IA simulada, 20:28–20:43, código de las 18:07; la máquina se reinició entre las 18:07 y las 20:26):
  "Tengo una pastelería en Puebla, se llama Pastelería Doña Chela. Hacemos pasteles de tres leches y para fiestas",
  plática tocando la pantalla en celular, escaneo de las 24 fichas en celular y en panel, las 47 imágenes y archivos
  revisados, página aprobada y publicada **en mi servidor local** (no en internet) y liga única.
- Re-pruebas (20:53–20:59, mismo servidor): anuncios de Publicidad, resumen de la pastelería, "Descargar todo mi paquete" (53 archivos, ninguno vacío; nombres con acento bien marcados) e imágenes que faltaban por ver.
- 5.ª pasada corta (IA simulada, 21:04–21:10, servidor nuevo con el código de las 21:04): la misma pastelería y la misma plática (página aprobada y publicada solo en mi servidor local, Publicidad activada a mano) y "Vendo tamales ricos" sin nombre, para re-probar todo lo abierto.

**Resumen (21:10): 0 GRAVES abiertos · 1 MEDIO abierto · 11 DETALLES abiertos · 32 arreglados**
(arreglados: H-01, H-02, H-03, H-04, H-05, H-06, H-07, H-08, H-09, H-10, H-11, H-12, H-14, H-17, H-18, H-19, H-20, H-22, H-23, H-24, H-25, H-26, H-28, H-29, H-30, H-32, H-36, H-37, H-38, H-40, H-41, H-42)
En total van 44 hallazgos (H-27 no se usó): 2 graves, 13 medios y 29 detalles. Abiertos: el medio H-43 y los detalles H-13, H-15, H-16, H-21, H-31, H-33, H-34, H-35, H-39, H-44 y H-45.

---

## GRAVES

### H-01 · [GRAVE] La ciudad se guarda tal cual la escribe el dueño y queda rota en el logo, el manual, la semana 1, los anuncios y la ficha de Google
**Arreglado 17:04.** Con el código de las 17:02, "Estamos en Puebla, en la colonia La Paz" queda como ciudad "Puebla"
y "Colonia La Paz, Puebla" pasa a la dirección de la ficha. Ninguna imagen ni texto trae la frase (`tmp/H/estado4.json`).
- Dónde: plática con la Gerenta (celular) → todos los entregables.
- Pasos: 1. Empezar con "Vendo pasteles para bodas, se llama Dulce Lupita". 2. A "¿En qué ciudad está tu negocio?"
  contestar por escrito: "Estamos en Puebla, en la colonia La Paz". 3. Seguir la plática.
- Pasó (código de las 16:10): `negocio.ciudad` = "Estamos en Puebla, en la colonia La Paz" en 40 lugares, también
  dentro de las imágenes (logo "PASTELERÍA · ESTAMOS EN PUEBLA, EN", manual, semana 1, anuncios, landing).
- Evidencia: `tmp/H/arch/propuesta-logo-a-dulce-lupita.png`, `tmp/H/estado1.json`. De quién es: B.

### H-09 · [GRAVE] La landing (sin llave) usa la frase cruda del dueño como titular
**Arreglado 17:04.** Con el código de las 17:02 el titular dice "Vendemos pasteles para bodas" y el texto "En
Pastelería Doña Chela vendemos pasteles para bodas. Estamos en Puebla." Queda un resto chico: el título de la pestaña
(`<title>`) dice "Pastelería Doña Chela · **Vendo** pasteles para bodas en Puebla" (primera persona, lo que sale en
Google y al compartir la liga). Evidencia: `tmp/H/landing3.html`. De quién es: D.
- Pasó (código de las 16:10): H1 "Vendo pasteles para bodas, se llama Dulce Lupita", 8 veces en el HTML.
  Evidencia: `tmp/H/p8-landing-borrador-390.png`, `tmp/H/p9-publica-390-menu.png`.

## MEDIOS

### H-43 · [MEDIO] Marca pide "Mándame tu logo" y capturas de perfiles aunque el dueño ya dijo que no tiene logo ni redes
**Arreglado 21:13.** Con el código de las 21:11 (servidor nuevo, misma plática de la pastelería): Logo, Colores, Manual y Plantillas salen en **rojo** con lo que dijo el dueño como evidencia ("Nos dijiste que todavía no tienes logo.", fuente "Tú nos lo dijiste"); ya no hay "Mándame tu logo" ni capturas en la plática de Marca, la guía ya no manda a Marca y "falta revisar" bajó de 11 a 7. Evidencia: `tmp/H/estado15.json`.
- Dónde: Marca → "Logo", "Colores y tipografías" y "Plantillas"; píldora guía y resumen. 4.ª pasada, celular, IA simulada.
- Pasos: 1. "Pastelería Doña Chela…". 2. A "¿Tienes algo en internet…?" tocar "Solo uso WhatsApp"; a "¿Tienes logo?" tocar
  "No tengo todavía". 3. Bajar al hormiguero y abrir esas fichas (también después de elegir uno de los logos nuevos).
- Esperaba: que no le pidan lo que ya dijo que no tiene: logo en rojo ("Falta") resuelto con los logos nuevos, y colores
  y plantillas sin pedir capturas de perfiles que no existen.
- Pasó: las tres quedan en gris "Falta tu captura" pidiendo **"Mándame tu logo: una foto o el archivo que tengas"**,
  "Mándame una captura de tu perfil o de tu página donde se vean tus colores" y "Mándame una captura de tus últimas
  publicaciones". La de Logo lo sigue pidiendo aun con "Tu logo elegido" abajo. La píldora repite "Marca necesita algo
  tuyo…" todo el tiempo y el resumen del negocio de ejemplo ("nada" en internet) dice "11 cosas no cuentan todavía
  porque nos falta tu captura". Va contra "sin insistir".
- Evidencia: `tmp/H/h14-logo.png` (Logo, con el logo ya elegido), `tmp/H/v4c-02.png`, `tmp/H/v4c-07.png`, `tmp/H/v4-10.png`
  (respuesta "No tengo todavía"), `tmp/H/h12-1.png` (resumen). Código: `server/hormigas/marca.ts:342-348` llama a
  `sinImagenes` (`:252`), que no mira lo que contestó el dueño (`logo: no`, "Solo uso WhatsApp" o "No tengo nada").
  Los criterios para la IA dicen "rojo si no tiene logo", pero también se le pide aceptar la sugerencia del código.
- Re-prueba 20:56 (resumen de la pastelería): "12 cosas no cuentan todavía porque nos falta tu captura" (5 de Marca: nombre, colores, logo, manual y plantillas) y la guía de abajo manda a "Ir con Marca" porque "Marca necesita algo tuyo para 'Colores y tipografías'". Mientras sigan en gris, esas 5 no cuentan en su calificación (Marca "17 → 17"). Evidencia: `tmp/H/res-02.png`, `tmp/H/estado10e.json`.
- Re-prueba 21:09 (código de las 21:04): sigue igual en la pastelería (`tmp/H/estado13.json`). En el negocio sin nombre se contradice: en la misma plática Marca pide "Mándame tu logo: una foto o el archivo que tengas" y luego "¿Cómo se llama tu negocio? Con eso te dibujo tus tres logos" (`tmp/H/estado14.json`).
- De quién es: **C** (revisora de Marca).

### H-38 · [MEDIO] La paleta y el manual dicen "Tu color de siempre: el color que tus clientes ya reconocen" en un negocio que no tiene logo ni redes
**Arreglado 21:07.** Con el código de las 21:04 (misma plática: "Solo uso WhatsApp", "No tengo todavía"), la paleta y el manual ya no dicen "Tu color de siempre": los colores salen con nombre propio ("Rosa Frambuesa", "Vino Ciruela"…) y ninguno se presenta como color del dueño. Evidencia: `tmp/H/arch13/paleta__paleta-y-tipografias.png`, `tmp/H/arch13/manual_marca__manual-de-marca-pasteleria-dona-chela-vista.png`.
- Dónde: Marca → "Colores y tipografías" y "Manual de marca". 4.ª pasada, celular, IA simulada.
- Pasos: 1. "Tengo una pastelería en Puebla, se llama Pastelería Doña Chela. Hacemos pasteles de tres leches y para
  fiestas". 2. "Solo uso WhatsApp", "En mi local", "A personas", "No sé", el número, "No tengo todavía" (logo).
  3. Abrir "Colores y tipografías" y "Manual de marca".
- Esperaba: que el color se presente como propuesta ("te proponemos este azul…"). La misma ficha dice "No encontré
  imágenes tuyas en lo que revisamos": el dueño no tiene ningún color "de siempre".
- Pasó: primario #1F3A5F **"Tu color de siempre · El color que tus clientes ya reconocen"** y secundario "Tu color,
  profundo" en la imagen de la paleta y en el manual (PDF). El texto "Por qué te queda bien" dice "Tu color principal le
  da carácter y **el tu color, profundo** lo hace serio…", y en el manual la etiqueta sale cortada: **"Tu color de siempr"**.
- Evidencia: `tmp/H/v4p-02.png` (en la misma ficha: "No encontré imágenes tuyas…" y abajo "Tu color de siempre"),
  `tmp/H/arch10/paleta__paleta-y-tipografias.png`, `tmp/H/arch10/manual_marca__manual-de-marca-pasteleria-dona-chela-vista.png`,
  `tmp/H/estado10.json`. Código: `server/entregables/marca/paleta.ts:113-118` usa `colorPropioDetectado`, y
  `coloresDetectados` (`server/entregables/marca/apoyo.ts:259`) cuenta como "detectados" los colores de `perfil.marca`
  aunque su origen sea `propuesta` (la propuesta de la misma Marca), no solo `detectada`.
- De quién es: **E** (E2).

### H-40 · [MEDIO] Semana 1 y anuncios: "Pasteles de tres leches y" (se come "para fiestas" y deja la "y" colgando)
**Arreglado 21:07.** Con el código de las 21:04: el martes dice "Pasteles de tres leches", el anuncio 1 "Pasteles de tres leches en Puebla" y la búsqueda sugerida "pasteles de tres leches en Puebla"; ningún texto termina en "y". Evidencia: `tmp/H/arch13/semana1__02-martes.png`, `tmp/H/arch13/anuncios-listos.txt`, `tmp/H/estado13c.json`. (El corte con "…" del anuncio de búsqueda queda aparte en H-45.)
- Dónde: Redes → "Contenido" (semana 1), imagen `02-martes.png`; también se ve en "Así se verá tu perfil".
- Pasos: los de H-38; abrir la semana 1.
- Esperaba: el título completo ("Pasteles de tres leches y para fiestas", con letra más chica) o uno más corto.
- Pasó: el título grande se corta a los 3 renglones sin aviso y queda terminando en **"y"**; se pierde "para fiestas".
  Es la imagen que el dueño va a publicar tal cual.
- Evidencia: `tmp/H/arch10/semana1__02-martes.png`, `tmp/H/arch10/semana1__asi-se-vera-tu-perfil.png`.
- Re-prueba 20:52 (Publicidad activada): lo mismo en los anuncios: público "Pasteles de tres leches y en Puebla", título
  "Pasteles de tres leches y en…" y búsqueda sugerida **"pasteles de tres leches y en Puebla"** (`tmp/H/estado10c.json`). En la imagen del anuncio 1 el titular grande dice **"Pasteles de tres leches y"** (`tmp/H/arch10b/anuncio-01.png`, vista a las 20:54); el anuncio 2 ("Cómo hacer tu pedido") está bien (`tmp/H/arch10b/anuncio-02.png`). A las 20:58, en el paquete: la historia 3 dice **"¿Buscas pasteles de tres leches y en Puebla?"** (`tmp/H/paquete10/Redes/Tus historias y guiones/historia-03.png` y `historias-y-guiones.txt`).
  Causa: `ofertaBreve` (`server/entregables/redes/negocio.ts:451`) corta en " para " y devuelve "Pasteles de tres leches y";
  la limpieza de la palabra suelta del final (`y|de|con|para…`) solo se aplica en el otro camino.
- De quién es: **F** (F3: `ofertaBreve`, semana 1 y anuncios).

### H-41 · [MEDIO] La página publicada les muestra a los clientes "Aviso de privacidad (borrador)" y "revísalo con tu asesor o abogado"
**Arreglado 21:06.** Con el código de las 21:04 (pastelería nueva, publicada solo en mi servidor local): la página publicada dice solo "Aviso de privacidad", sin "(borrador)" ni la nota del abogado; el borrador sí la conserva con "Solo tú ves esta nota". Evidencia: `tmp/H/publica13.html`, `tmp/H/landing13.html`.
- Dónde: página publicada `/s/pasteleria-dona-chela` (publicada en mi servidor local, no en internet), pie de página.
- Pasos: los de H-38; en "Tu página…" tocar "Me gusta", "Conéctate y lo publicamos" y "Sí, publícalo"; abrir la página.
- Esperaba: que la nota de borrador la vea solo el dueño (en la vista previa o en la ficha), o que el aviso no se publique
  hasta que él lo revise. Además, lo legal está fuera de alcance según las reglas del producto (solo se anota para el
  asesor).
- Pasó: el pie dice **"Aviso de privacidad (borrador)"** y al abrirlo: "Este texto es un borrador inicial generado como
  punto de partida. Antes de tomarlo como definitivo, **revísalo con tu asesor o abogado**…". Es una nota para el dueño
  que ven sus clientes. La ficha sí se lo avisa al dueño ("…y aviso de privacidad en borrador").
- Evidencia: `tmp/H/publica10.html`, `tmp/H/v4-pag-4.png`. Código: `server/entregables/landing/constructora.ts:323-331`.
- De quién es: **D** (D3) + **coordinador** (decidir si el aviso de privacidad entra, porque lo legal está fuera de alcance).

### H-25 · [MEDIO] Si el dueño deja para después "¿Dónde atiendes?", la Gerenta afirma "Vendes en línea" y Redes afirma lo contrario
**Arreglado 17:51.** Con el código de las 17:48, el motivo de Visibilidad dice "Vamos a ver que te encuentren cuando te
buscan en Google y en los asistentes de IA." y no queda ningún "Vendes en línea" ni "negocio local" (`tmp/H/estado8.json`).
- Dónde: llamado ("Tu equipo de hoy") y ficha "Las redes que te convienen". Visto en panel 1100 × 720 y re-probado con
  el código de las 17:06 (`tmp/H/estado6.json`).
- Pasos: 1. "Vendo tamales ricos". 2. "Solo uso WhatsApp". 3. "Después" a "¿Dónde atiendes?" y a "¿A quién le vendes?".
- Esperaba: que no afirme nada que el dueño no dijo ("Que te encuentren cuando te buscan en Google").
- Pasó: motivo de Visibilidad **"Vendes en línea: vamos a ver que aparezcas…"** y, en Redes, "te falta Instagram y
  Facebook, que a **un negocio local que le vende a personas** le ayuda mucho". Dos datos inventados y contradictorios.
- Evidencia: `tmp/H/p16-tras-despues-1100.png`, `tmp/H/pan-08.png`. Código: `server/platica/reglas.ts:544` (rama
  `else` cuando `tipo` es null) y `server/hormigas/redes.ts:65` (valor por defecto de `redesSugeridas`).
- De quién es: **B** (motivo sin afirmar el tipo) + **C** (texto de Redes sin afirmar el tipo cuando no se sabe).
- Re-prueba 17:41 (código de las 17:40): **lo de Redes ya quedó** ("…que a un negocio como el tuyo le ayuda mucho");
  el motivo de la Gerenta sigue diciendo "Vendes en línea" (`server/platica/reglas.ts:544`, sin cambios desde las 17:01).
- Re-prueba 17:51 (código de las 17:48): arreglado (ver arriba).

### H-26 · [MEDIO] Negocio sin nombre: todo sale a nombre de "Tu negocio" (logo, semana 1, página, registro, búsquedas)
**Arreglado 21:09.** Con el código de las 21:04 ("Vendo tamales ricos", "todavía no le he puesto nombre"): ya no sale "Tu negocio" como nombre en ningún entregable ni archivo. Textos, plantillas, página y liga usan "Tamales ricos" y lo avisan ("mientras usé «Tamales ricos»… toca 'Hazlo de nuevo' y lo cambio en todo"); logo y manual esperan al nombre ("Tu logo, en cuanto tenga nombre") y Marca lo pregunta; el registro dice "Primero ponle nombre a tu negocio". Evidencia: `tmp/H/estado14.json`, `tmp/H/arch14/plantillas__plantilla-publicacion-1-presentacion-tamales-ricos.png`.
- Dónde: todos los entregables. Re-probado con el código de las 17:06 (`tmp/H/estado6.json`).
- Pasos: 1. "Vendo tamales ricos". 2. A "¿Cómo se llama tu negocio?" contestar "todavía no le he puesto nombre" (o
  tocar "Todavía no tiene nombre"). 3. Seguir.
- Esperaba: que la Gerenta no usara un nombre que no existe: o pedirlo antes de dibujar el logo y la página, o usar
  "Tamales ricos" como nombre provisional diciéndolo claramente.
- Pasó: 23 textos y las imágenes usan "Tu negocio" como si fuera el nombre: 3 propuestas de logo
  `propuesta-logo-a-tu-negocio.png` ("¿Cuál dirección representa mejor a Tu negocio?"), semana 1 "¡Hola! Somos Tu
  negocio.", bio "En Tu negocio nos dedicamos a tamales ricos", registro de marca "Busca "Tu negocio" en el IMPI",
  "Escribe tu nombre siempre igual ("Tu negocio")", página `pagina-tu-negocio.html` (liga `/s/tu-negocio`), y la
  cámara de Google pide: **Busca en Google "tu negocio" y mándame una captura**.
- Evidencia: `tmp/H/pan-03.png` (logos), `tmp/H/pan-16.png` (liga `/s/tu-negocio`), `tmp/H/estado6.json`.
- De quién es: **Coordinador** (decidir qué nombre usan las constructoras cuando no hay) + **E** (logo, textos,
  manual), **F** (semana 1, historias, perfiles, asistentes), **D** (página), **C** (petición de Google y registro).
- Re-prueba 17:41 (código de las 17:40), `tmp/H/estado7.json`: **el logo ya no se dibuja** ("Tu logo lleva el nombre de
  tu negocio. En cuanto me lo digas, te dibujo tres propuestas") y Google ya pide buscar "tamales ricos". Siguen 33
  textos con "Tu negocio" y archivos `…-tu-negocio`: semana 1 ("¡Hola! Somos Tu negocio."), perfiles (6), búsquedas (4),
  registro (3), manual, plantillas, página (`pagina-tu-negocio.html`), liga única, los 2 anuncios (firmados "TU NEGOCIO",
  `tmp/H/arch7/anuncio-01.png`), el ZIP `mi-negocio-deskant.zip` y el recordatorio ("cómo va Tu negocio").
- Re-prueba 17:51 (código de las 17:48), `tmp/H/estado8.json`: igual que a las 17:41. "Tu negocio" en 26 textos (perfiles 6,
  semana 1 5, búsquedas 4, asistentes 2, historias 2, paleta 2, textos de marca, recomendación de redes, registro y
  manual); la página dice "¿Por qué Tu negocio? En Tu negocio ofrecemos tamales ricos." con iniciales "TN"
  (`tmp/H/landing8.html`) y la liga única "Tu negocio · Enlaces oficiales" con botón a `/s/tu-negocio`
  (`tmp/H/liga8.html`). Además el resumen dice "te dejamos 16 soluciones listas" contando el logo, que sin nombre es
  solo un aviso sin archivos. Entre las 17:50 y las 17:53 Redes, Página y Marca están cambiando justo esto
  (`nombreProvisional` en `server/entregables/redes/negocio.ts`): lo vuelvo a probar cuando terminen.
- Re-prueba 20:44 (código de las 18:07), `tmp/H/estado11.json`: **ya casi.** Página, liga única, semana 1, perfiles,
  búsquedas y dominios usan "Tamales ricos" y lo explican ("Tu negocio todavía no tiene nombre, así que la página dice
  «Tamales ricos». En cuanto me digas cómo se llama, la ajusto."). Solo falta **Marca (E)**: el manual sale con título
  y logo escrito "Tu negocio" (`tmp/H/arch11/manual_marca__manual-de-marca-tu-negocio-vista.png`), las plantillas y la
  tarjeta del eslogan firman "Tu negocio" (`tmp/H/arch11/`), el registro dice "Busca "Tu negocio" … en MARCia", y los
  archivos se llaman `manual-de-marca-tu-negocio.pdf`, `plantilla-…-tu-negocio.png`, `textos-de-marca-tu-negocio.txt`.
  Así el mismo negocio sale con dos nombres: "Tamales ricos" en Redes y Página, "Tu negocio" en Marca.

### H-36 · [MEDIO] Con IA real, la lectura de Google Maps falla y las 3 cámaras de Google quedan en gris
**Arreglado 20:48 (el lector).** C encontró la causa (con `countryCode` el lector barría todo el país hasta pasarse de
tiempo). Con el código de las 18:07 hice **una** lectura real de Maps (sin IA, `tmp/H/maps.ts`): en 13 s encontró "Los
Cocuyos", Simón Bolívar 59, Centro Histórico, 4.1 ★ y 14,367 reseñas. Ojo: desde las 18:07 una ficha encontrada por
nombre solo cuenta como del negocio si coincide su teléfono o su página con lo confirmado; si no, la cámara queda en gris
con "Encontré fichas parecidas (…), pero no pude confirmar que sean tuyas" y pide el enlace (honesto, pero es un paso más
para el dueño que no dio su teléfono). El recorrido completo con IA real no lo repetí (cuesta).
- Dónde: Visibilidad, taquería real (pasada con IA real, 17:19).
- Pasó: bitácora del servidor: "Google Maps: busqué "Los Cocuyos Ciudad de México" y El lector no pudo leer este
  perfil..". "Tu ficha de Google", "Reseñas" y "Pedir reseñas" quedan en gris ("Hoy no pude buscar tu ficha en Google
  Maps") y le piden captura al dueño. Para una taquería es la parte que más pesa (Google y reseñas es imprescindible).
  Instagram y Facebook sí se leyeron (970 y 6,626 seguidores). No repetí la lectura para no gastar Apify.
- Esperaba: la ficha y sus reseñas, o un motivo claro en la bitácora.
- Evidencia: `tmp/H/servidor5.log` línea 54; `tmp/H/estado-real1.json`. El mensaje sale de
  `server/herramientas/apify.ts:152`, que no guarda el estado ni el error del lector: conviene registrarlos para saber
  si fue la entrada (nombre + ciudad), el actor o la cuenta.
- De quién es: **C**.

### H-37 · [MEDIO · solo sin llave] Un negocio de tamales sale con eslogan y textos de tacos
**Arreglado 20:44.** Con el código de las 18:07 ya no queda ningún "taco": el eslogan es "Tamales con sabor de barrio",
el ícono es un tazón humeante y la semana 1 dice "Tamales ricos." (`tmp/H/estado11.json`, `tmp/H/arch11/`).
- Re-prueba 17:51 (código de las 17:48): sigue igual y ahora también sale en la liga única ("Tu negocio · “Tacos con
  sabor de barrio”", `tmp/H/liga8.html`): 9 textos con "tacos" en marca, tipografías, semana 1 y perfiles.
- Dónde: Marca → "Eslogan, descripciones y voz", tipografías, semana 1. Re-prueba 17:41, IA simulada, "Vendo tamales ricos".
- Esperaba: textos sobre tamales, o genéricos de comida.
- Pasó: eslogan **"Tacos con sabor de barrio"**, bio "Tacos con sabor de barrio. Tamales ricos.", descripción "Tamales ricos.
  **Preparamos tacos con sazón de casa** para tu comida…", y en la semana 1 "Tamales ricos. Tacos con sabor de barrio."
  Es decir, le atribuye al negocio algo que no vende.
- Causa: `server/render/giros.ts:110` mete en el grupo "taqueria" a tamal, torta, pozole, gordita, quesadilla, fonda,
  elote y birria, y `server/entregables/marca/voz.ts:70` le da a ese grupo esloganes y oficio solo de tacos. Pasa sin
  llave y, si con llave la IA no alcanza, cuando caiga a las reglas.
- Evidencia: `tmp/H/estado7.json` (entregables `textos_marca`, `paleta`, `semana1`). En los anuncios el ícono de fondo
  también es un taco (`tmp/H/arch7/anuncio-01.png`).
- De quién es: **E** (esloganes del grupo que hablen de "antojitos" o usen lo que vende).

### H-03 · [MEDIO] Al recargar durante la plática (celular) el cajón queda cerrado y no hay píldora: no se ve la conversación
**Arreglado 17:15.** Recargué en plena plática a 390 × 844 ("Hago pan de muerto en Toluca"): vuelve con el cajón abierto,
la pregunta y sus 3 botones (`tmp/H/p17-tras-recarga-390.png`).
- Dónde: plática con la Gerenta, 390 × 844 (código web de las 16:20).
- Pasos: 1. Empezar el negocio. 2. Con las tarjetas "¿es tu negocio?" sin contestar, recargar la página.
- Esperaba: volver al mismo punto (la plática abierta, con las tarjetas pendientes).
- Pasó: solo se ve el hormiguero en la superficie y la Gerenta en el dock con "?". Sin píldora guía ni plática.
- Evidencia: `tmp/H/p1-platica-390.png`. De quién es: **A2** (lo tomó A3).

### H-10 · [MEDIO] Mandas la captura (o una foto) que te pidieron, la hormiguita dice "Dame un momento" y nunca vuelve; la ficha la sigue pidiendo
**Arreglado 17:46** también sin llave: subí la misma imagen a "Colores y tipografías" y Marca contestó en 5 s "Recibí tu
captura, pero esta vez no alcancé a leer lo que necesitaba. Si puedes, inténtalo otra vez… Si hoy no puedes, no pasa
nada: lo dejamos para después."; la etiqueta ya no se queda pegada (`tmp/H/captura.mjs`).
- Dónde: ficha "Plantillas de publicación e historia" (Marca), 390 × 844; igual con una foto por el clip del mini-chat.
- Pasos: 1. Abrir una cámara en gris que pide captura. 2. "Subir captura" con una imagen. 3. Esperar 1 min.
- Esperaba: que la hormiguita conteste qué vio (o que no la pudo leer y qué hacer) y que la petición se cierre.
- Pasó: "Tú: Aquí va mi captura." → "Marca: ¡Gracias! Con eso ya puedo revisarlo. Dame un momento." y ya. La revisión
  corre (bitácora: "No se alcanzó a leer la captura") pero no deja mensaje; la cámara sigue gris pidiendo captura y su
  etiqueta viva se queda pegada en **"Leyendo lo que tienes…"** aunque la revisión ya terminó.
- Evidencia: `tmp/H/p6-plantillas-captura-390.png`, `tmp/H/p6-plantillas-chat-390.png`.
- De quién es: **Coordinador** (`cerrarCamara` en `server/orquesta/index.ts` solo limpia la etiqueta si la cámara
  estaba en revisión; "Leyendo lo que tienes…" sale de `server/hormigas/comun.ts:519`) + **C** (decir algo al cerrar
  la segunda vuelta). Sin llave nunca puede leerla.
- **Con IA real (17:26) sí funciona:** subí una imagen que no era la ficha a "Tu ficha de Google" y Visibilidad contestó
  en 9 s: "Creo que se adjuntó otra imagen: me llegó un fondo de colores y no se ve tu ficha de Google Maps. ¿Me mandas
  otra vez la captura de tu ficha, o mejor su enlace? Si hoy no puedes, no pasa nada…".

### H-11 · [MEDIO] Fichas de Infraestructura en celular: la insignia "Esperando tu visto bueno" se sale de la pantalla
**Arreglado 17:13.** El escaneo de las 24 cámaras a 390 × 844 ya no encuentra nada fuera de pantalla; el regreso es solo
"‹" y las insignias caben (`tmp/H/cel4-20.png`, `tmp/H/cel4-reporte.txt`).
- Dónde: encabezado de las 5 fichas de Infraestructura (página, cotizador, WhatsApp, liga, dominio), 390 × 844.
- Pasó: el botón "‹ Infraestructura" ocupa media fila, el título se aprieta en 3 renglones y la insignia termina en
  x = 419 px (cortada). En Visibilidad la insignia queda pegada al borde.
- Evidencia: `tmp/H/esc390b-20.png` (y `esc390-14.png`). De quién es: **A2** (lo tomó A3).

### H-12 · [MEDIO · solo sin llave] Resumen del negocio de ejemplo sin llave: competidores con fuente example.com, datos del dueño que no se midieron y un cierre que no cuadra
**Arreglado 18:00.** Con el código de las 17:55, sin llave y con "…se llama Dulce Lupita", el resumen ya no trae
competidores de ejemplo (la sección no aparece), ni example.com, ni cifras del dueño sin medir; el cierre sale por reglas:
"Ya quedó lo principal: te dejamos 20 soluciones listas. Empieza por publicar "Tu página"…" y termina con "No encontramos
alertas de riesgo", paquete, revisión mensual y "Revisar otro negocio" (`tmp/H/h12-1.png`, `tmp/H/h12-4.png`,
`tmp/H/resumen9.log`).
- Dónde: Resumen, 390 × 844. Se activa con **cualquier frase que contenga "dulce lupita"** (`esDemo` en
  `server/platica/resumen.ts:93` y `gerenta.ts`), o sea, si en la demostración alguien escribe el ejemplo.
- Pasó: "Cómo vas contra tu competencia" muestra La Casa del Pastel, Azúcar y Canela y Tartas Sofía con "Fuente:
  example.com/…" y botón "Ver su página" a example.com. En la columna "Tú" pone **1,240 seguidores en Instagram** y
  **"Hace 47 días"**, datos que esta revisión no midió (no dimos Instagram). El cierre dice "Empieza por publicar tu
  página y tu semana 1" con la página ya publicada.
- Evidencia: `tmp/H/p10-resumen-390-c.png`. Código: `server/platica/resumen.ts:170` (`COMPETIDORES_DEMO`,
  `CIERRE_RESUMEN_DEMO` de `shared/ejemplo.ts`).
- De quién es: **B** (sin llave: sin competidores de ejemplo, o marcados "ejemplo"; cierre por reglas según el estado).
- Nota 17:40: los competidores y el cierre de ejemplo están solo en la rama simulada (`server/platica/resumen.ts:260`);
  con la llave puesta el resumen busca de verdad. Además `tuSinInventar` (nuevo) cambia por "Sin dato" las cifras del
  dueño que no se midieron. Importa solo si la demostración se da sin llave.

### H-02 · [MEDIO] Ficha de Google (sin llave): "nos dedicamos a vendo pasteles para bodas, se llama dulce lupita"
**Arreglado 17:04.** Con el código de las 17:02: "Pastelería Doña Chela ofrece pasteles para bodas en Puebla…" y
"Servicio: Pasteles para bodas". Con el código de las 17:06 tampoco hay frase cruda en textos de marca ni en el texto
para asistentes (0 coincidencias en los 20 entregables). Riesgo que queda: `server/entregables/marca/textos.ts:43` y
`server/entregables/google/asistentes.ts:38` todavía usan `negocio.frase` si el giro queda vacío (así salió a las
17:04: "En Pastelería Doña Chela nos dedicamos a vendo pasteles para bodas, se llama…"). De quién es: F (y E).

## DETALLES

### H-46 · [DETALLE] Visibilidad le pregunta 5 veces seguidas por su ficha de Google a quien dijo "Solo uso WhatsApp"
- Visto a las 21:13 (código de las 21:11, pastelería con "Solo uso WhatsApp"). En la plática de Visibilidad quedan 5
  mensajes seguidos y 4 son la misma pregunta con otras palabras: "Pásame el enlace de tu ficha de Google Maps (o una
  captura)…", "Para dejar tu ficha de Google completa, ¿me pasas tu dirección y tu horario?", "Si ya tienes reseñas en
  Google y no las pude ver, mándame una captura…", "Cuando tengas tu ficha de Google, pégame aquí tu enlace…" y "Si ya
  tienes perfiles o ficha en Google, pégame aquí los enlaces…". Cada uno trae su "después", pero juntos se sienten
  insistentes. Esperaba una sola pregunta ("¿Ya tienes ficha en Google? Si no, te dejamos lista la tuya") y que las
  demás esperen a la respuesta. Evidencia: `tmp/H/estado15.json` (mensajes del hilo `visibilidad`). Código:
  `server/entregables/google/ficha.ts:304`, `resenas.ts`, `qr.ts`, `correcciones.ts` y `server/hormigas/comun.ts`.
  De quién es: F (y C por el primero).

### H-45 · [DETALLE] Anuncio de búsqueda en Google: el titular y el texto vienen cortados con "…" ("Escríbenos por WhatsApp y te…")
- Visto a las 21:07 (pastelería nueva, Publicidad activada a mano). En "Tus anuncios listos", el anuncio 3 dice
  **Titular: "Pasteles de tres leches…"** y **Texto: "Pasteles de tres leches y para fiestas en Puebla. Escríbenos por
  WhatsApp y te…"**. Es el texto que el dueño copia tal cual a Google: el anuncio saldría con los puntos suspensivos y una
  frase a medias. Esperaba frases que ya quepan (30 letras el titular, 90 el texto) sin "…", por ejemplo "Pasteles de
  tres leches" y "…Escríbenos por WhatsApp.". Evidencia: `tmp/H/arch13/anuncios-listos.txt`, `tmp/H/estado13c.json`.
  Código: `server/entregables/publicidad/anuncios.ts:92-93` usa `recortarFrase(…, 30)` y `recortarFrase(…, 90)`, que
  siempre agregan "…" (`server/entregables/redes/seguro.ts:93-99`). De quién es: F.

### H-44 · [DETALLE] Plantilla "Preséntate" de Marca: el renglón de arriba corta el nombre ("SOMOS PASTELERÍA DOÑA…")
- Visto a las 20:59 en el paquete de la pastelería. En la publicación 1 (la que presenta el negocio) el renglón pequeño de
  arriba dice **"— SOMOS PASTELERÍA DOÑA…"**: el nombre no cabe y se corta con puntos suspensivos justo en la pieza que
  sirve para presentarse. Con nombres largos convendría un renglón más chico, dos renglones o solo "Somos" + el nombre
  en el título. Evidencia: `tmp/H/paquete10/Marca/Tus publicaciones e historias de marca/plantilla-publicacion-1-presentacion-pasteleria-dona-chela.png`.
  Código: `server/entregables/marca/plantillasMarca.ts:74` (`etiqueta: \`Somos ${real}\``). De quién es: E.
- Re-prueba 21:09 (código de las 21:04): sigue igual (`tmp/H/arch13/plantillas__plantilla-publicacion-1-presentacion-pasteleria-dona-chela.png`). Con un nombre corto no pasa: "Tamales ricos" sale "MUCHO GUSTO".

### H-39 · [DETALLE] Logo C (sello redondo): las estrellitas doradas tapan la "P" y la última "A" del nombre
- Con un nombre largo ("PASTELERÍA DOÑA CHELA") el arco del nombre llega hasta los separadores ✦ y quedan encima de la
  primera y la última letra (versión grande, fondo claro). Además, en las tres propuestas el renglón de abajo repite el
  giro: "Pastelería Doña Chela / PASTELERÍA · PUEBLA". Evidencia: `tmp/H/arch10/logo__propuesta-logo-c-pasteleria-dona-chela.png`,
  acercamiento `tmp/H/zoom-logo-c.png`. De quién es: E.
- Re-prueba 21:09 (código de las 21:04, otra paleta): sigue igual, las estrellitas tapan la "P" y la última "A" y abajo repite "PASTELERÍA · PUEBLA" (`tmp/H/arch13/logo__propuesta-logo-c-pasteleria-dona-chela.png`).

### H-42 · [DETALLE] Ya publicada, la ficha de la página sigue diciendo "Cuando confirmes la publicación, este QR abrirá tu página"
**Arreglado 21:06.** Ya publicada, la ficha enseña la dirección publicada (`…/s/pasteleria-dona-chela`) y el QR dice "Este QR abre tu página. Funciona en cuanto esté publicada." Queda un resto chico: el aviso de la ficha sigue diciendo "…aviso de privacidad en borrador. Nada se publica sin tu confirmación final." ya publicada. Evidencia: `tmp/H/f13-pagina-1.png`, `tmp/H/estado13b.json`.
- Tras "Sí, publícalo" la ficha muestra "Publicado", pero el bloque de la página sigue con la dirección del borrador
  (`127.0.0.1:5189/s/borrador/ent-…`) y el QR dice "Cuando confirmes la publicación…". Evidencia: `tmp/H/v4-22-publicada.png`.
  De quién es: D (textos del bloque) y A3 (qué dirección enseña).

### H-28 · [DETALLE] Resumen en celular: las filas del "orden de ataque" miden 416 px en una pantalla de 390
**Arreglado 17:44:** las filas ya terminan en x = 376 dentro de la lista (sin desbordarse).
- `.ataque__fila` va de x = 14 a 430: se corta el borde derecho de cada tarjeta y la flechita (x = 401–419) no se ve.
  Evidencia: `tmp/H/p10-resumen-390-b.png`. De quién es: A2.

### H-29 · [DETALLE] Dock en celular con 6 hormiguitas: la sexta (Publicidad, con "?") queda entera fuera de la pantalla
**Arreglado 17:38:** con 6 hormiguitas las seis caben en 390 px (Publicidad en x = 327–387; `tmp/H/p19-recarga-resumen-390.png`).
- Tras activar Publicidad, su botón empieza en x = 390: no asoma nada que invite a deslizar y es justo la que "te
  necesita". Evidencia: `tmp/H/p11-dock-390.png`. De quién es: A2.

### H-30 · [DETALLE] "Descargar todo mi paquete" dice "Ahí viene todo lo que ya aprobaste", pero trae los 20 entregables
**Arreglado 17:44:** ahora dice "Ahí viene todo lo que te dejamos hecho, en una carpeta por hormiguita". (Sigue sin hoja
"Léeme" en la raíz del ZIP; queda como sugerencia.)
- El ZIP (`tmp/H/descargas2/dulce-lupita-deskant.zip`, 51 archivos, ninguno vacío) trae todo lo que tiene versión,
  aunque solo 2 estaban aprobados. Cambiar el texto ("todo lo que ya te dejamos listo") o filtrar. No trae una hoja
  "Léeme" que explique las carpetas: el modo demostración sí la pone (`web/src/estado/simulado.ts:373`), el servidor real no. De quién es: A2 (texto) o Coordinador (`server/rutas/api.ts:147`).

### H-31 · [DETALLE] El recordatorio de "Programar revisión mensual" no trae la liga para volver a tu negocio
**Atendido por A3 (17:33), sin verificar:** la liga `URL:` solo se pone en la web publicada con https
(`web/src/resumen/Resumen.tsx:349`); en mi prueba local (http) el `.ics` sale sin liga, como se espera. Falta verlo publicado.
- El `.ics` (válido: mensual, 12 veces, aviso 30 min antes) dice "Abre DeskANT y toca Resumen", sin liga `?n=…`. En
  otro celular el dueño no tiene cómo volver. Evidencia: `tmp/H/descargas3/revision-mensual-dulce-lupita.ics`.
  De quién es: A2.

### H-32 · [DETALLE] Al recargar con el resumen abierto sale un marco azul de foco alrededor de "Tu resumen"
**Arreglado 17:38:** el foco sigue en el encabezado pero ya sin marco (`tmp/H/p19-recarga-resumen-390.png`).
- En celular, sin haber usado teclado. Evidencia: `tmp/H/p12-recarga-0.png`. De quién es: A2.

### H-33 · [DETALLE] Frecuencia (IA real): "hace más de 44 meses" y "en Facebook no has publicado en más de dos meses"
- La última de Instagram es del 30 abr 2023 (son 43 meses y pico; mejor "hace más de 3 años y medio") y la de Facebook
  del 27 dic 2022 (casi 4 años, no "más de dos meses"). Los dos datos están bien leídos; lo que confunde es cómo se
  dicen. Evidencia: `tmp/H/r1-frecuencia-390.png`. De quién es: C.

### H-34 · [DETALLE] Cierre del resumen (IA real): "Ya tienes tu página, tu ficha de Google, tus perfiles…" sin nada aprobado
- Antes 29 → ahora 29: nada se aprobó ni publicó, pero el cierre dice "Ya tienes tu página…". Mejor "Ya te dejamos
  listos…; en cuanto los apruebes…". Evidencia: `tmp/H/r1-resumen-390.png`. De quién es: B.
- 18:00: sin llave ya dice "te dejamos N soluciones listas" y B ahora le pasa a la IA cuáles esperan visto bueno,
  cuáles aprobó y cuáles están en internet (`solucionesPorEstado` en `server/platica/resumen.ts`). Falta verlo con IA
  real (cuesta; no lo repetí).

### H-35 · [DETALLE] Página (IA real): Facebook repetido en Contacto y el cotizador habla de "precios de la página" que no hay
- En Contacto sale dos veces "Facebook @tacoscocuyos" (se confirmaron dos páginas de Facebook y la segunda se muestra
  con el mismo usuario). El cotizador dice "Referencia con los precios de la página" sin precios en la página, y
  "…a nuestro Instagram ." lleva un espacio antes del punto. Evidencia: `tmp/H/landing-real1.html`. De quién es: D.

### H-05 · [DETALLE] Anuncio 1: recuadro rosa vacío en la mitad de abajo de la imagen
**Arreglado 17:45:** sin fotos del dueño, el anuncio 1 sale completo, sin marco vacío (`tmp/H/arch7/anuncio-01.png`).
- `anuncio-01.jpg`: el marco donde iría la foto queda vacío (no hay fotos del dueño). Evidencia:
  `tmp/H/arch/anuncio-01.jpg`. De quién es: F.

### H-06 · [DETALLE] Semana 1, viernes: "3 detalles que marcan la diferencia" sin los 3 detalles en la imagen
**Arreglado 17:15** (el viernes ahora es "Haz tu pedido con tiempo", completo: `tmp/H/arch4/05-viernes.png`).
- Evidencia: `tmp/H/arch/05-viernes.png`. De quién es: F.

### H-07 · [DETALLE] Logo: el renglón de abajo se corta a media palabra, sin puntos suspensivos
**Arreglado 17:15** (no se reproduce: el renglón ahora es corto, "PASTELES · PUEBLA": `tmp/H/arch4/propuesta-logo-a-pasteleria-dona-chela.png`).
- "PASTELERÍA · ESTAMOS EN PUEBLA, EN". Ya no pasa con la ciudad (H-01), pero un giro largo se cortaría igual.
  Evidencia: `tmp/H/arch/propuesta-logo-a-dulce-lupita.png`. De quién es: E.

### H-13 · [DETALLE] "No encontramos alertas de riesgo" aunque Infraestructura vio que dulcelupita.com ya está ocupado
**Arreglado 21:14.** Con el código de las 21:11 ("Vendo pasteles para bodas, se llama Dulce Lupita", sin llave): Infraestructura ve "dulcelupita.com: ocupado" y el resumen ya trae la alerta **"dulcelupita.com ya tiene dueño"** ("Si no es tuyo, quien escriba tu nombre así llega a otro lado: asegura dulcelupita.com.mx cuanto antes. Si sí es tuyo, pásanos el enlace."). Evidencia: `tmp/H/estado16r.json`, `tmp/H/resumen16.log`.
- La consulta del dominio es real (RDAP) y cierta. De quién es: C.
- Re-prueba 17:57 (negocio de ejemplo): sigue. La ficha ya lo dice con tacto ("Notamos que dulcelupita.com ya aparece
  ocupado. Si ya es tuyo, avísanos…"), pero el resumen dice "No encontramos alertas de riesgo" (`tmp/H/estado9r.json`).

### H-14 · [DETALLE] Tecnicismos en la ficha del logo
**Arreglado 20:50:** con el logo ya elegido, la ficha no dice "SVG" ni "PNG" (`tmp/H/h14-logo.png`). Quedan "PNG y PDF" en
la tarjeta de reseñas y en el registro ("el archivo PNG de tu kit"), que se entienden.
- "…como ícono (SVG y PNG)", "Tus archivos SVG llevan las letras convertidas a trazos". En el escaneo de las 17:00
  siguen "SVG | PNG" en Logo y "PDF" en "Uso parejo". De quién es: E.

### H-15 · [DETALLE] Botones de menos de 44 px
- Celular: manija del cajón 88 × 22; chips "Sobre «…»" del mini-chat 30 px de alto; enlace "maps.google.com/…" 41 px.
  Panel: liga de la página "127.0.0.1:5189/s/…" 195 × 20 (`tmp/H/pan-reporte.txt`). De quién es: A2.

### H-16 · [DETALLE] Sin llave, "Hazlo de nuevo" con comentario saca una versión 2 idéntica y no lo dice
- Pedí "Que el eslogan hable de bodas y que no diga la colonia": versión 2 con el mismo texto. De quién es: E (o A2
  avisando "sin cambios"). **Con IA real sí cambia:** "Que suene más de barrio… y más corto" dio una versión 2 en
  20 s, más corta y con "Cáele", "aquí en el Centro". Solo pasa sin llave.
- Re-prueba 20:46 (sin llave, código de las 18:07): "Que el eslogan hable de tamales oaxaqueños y que sea más corto" →
  la versión 2 llegó en 5 s y **sí cambia** ("Tamales con sabor de barrio" → "Tamales como deben ser"), pero no hace lo
  pedido (no dice "oaxaqueños") y nada le avisa al dueño que sin IA no se pudo seguir su comentario. Queda a medias.
- Re-prueba 21:09 (código de las 21:04): igual. "Tamales con sabor de barrio" → "Tamales como deben ser" en 5 s, sin "oaxaqueños" y sin aviso al dueño (`tmp/H/estado14b.json`).

### H-17 · [DETALLE] Cotizador de la página: la fecha sale "2027-03-20"
**Arreglado 17:37:** ahora dice "Fecha del evento: sábado, 20 de marzo de 2027" (`tmp/H/landing3.html`).
- Mejor "20 de marzo de 2027". Evidencia: `tmp/H/p9-cotizador-390.png`. De quién es: D.

### H-18 · [DETALLE] La página pública no tiene ícono de pestaña (404 de `/favicon.ico`)
**Arreglado 17:36:** la página trae su ícono y al abrir el borrador real ya no hay pedidos fallidos.
- `/s/dulce-lupita` y el borrador. De quién es: D.

### H-19 · [DETALLE] Ficha ya publicada: "Falta" junto a "Publicado"
**Arreglado 20:40:** ahora dice "Antes: Falta" junto a "Publicado" (`tmp/H/v4-22-publicada.png`).
- Encabezado de "Tu página…" tras publicar. De quién es: A2.

### H-20 · [DETALLE] Sin red de seguridad: si algo falla al dibujarse, toda la app queda en blanco
**Arreglado 20:45.** Forcé una falla al dibujar la ficha "Eslogan, descripciones y voz" (le cambié al navegador la
función que escribe fechas para que fallara): la ficha mostró "No pudimos mostrar esta ficha. Lo demás sigue igual." con
"Intentar de nuevo", y el resto (barra, hormiguero, píldora, hormiguitas) siguió funcionando. Quité la falla, toqué
"Intentar de nuevo" y la ficha salió bien (`tmp/H/h20-1.png`, `tmp/H/h20-2.png`; `web/src/ui/Resguardo.tsx`, de A3).
- Visto a las 16:30 durante un cambio a medias de `App.tsx` (`vistaLista is not defined`). De quién es: A2.

### H-21 · [DETALLE] En celular la ficha deja solo ~385 px para su contenido y la píldora repite lo que ya dice la ficha
- Evidencia: `tmp/H/p4-ficha-colores-390-a.png`. De quién es: A2.

### H-22 · [DETALLE] Propuesta "Moderno y limpio" del logo: se ve recortada arriba en su cuadro
**Arreglado 17:39** (no se reproduce: las opciones del logo real se ven completas en su cuadro, `tmp/H/p20-logo-opciones-real-390.png`).
- Evidencia: `tmp/H/p5-logo-390-b.png`. De quién es: A2.

### H-23 · [DETALLE] Enlace de Facebook partido a media palabra en la tarjeta "¿es tu negocio?"
**Arreglado 17:39:** el enlace largo sale en una sola línea con "…" ("facebook.com/Taqueria-Los-…", `tmp/H/p20-tarjetas-real-390.png`).
- "facebook.com/dulcelupita.de / mo". Evidencia: `tmp/H/p2-platica-cajon-390.png`. De quién es: A2.

### H-24 · [DETALLE] "Activarla" (hormiguita que no entra) no da señal mientras se activa
**Arreglado 20:51.** En celular, al tocar "Activarla" (Publicidad) la señal es inmediata: a los 250 ms ya sale "¡FUM!" en la
escena, Publicidad aparece en el equipo y en el dock con su barrita de avance, y a los 2.5 s ya terminó
(`tmp/H/h24-1.png`, `tmp/H/h24-2.png`).
- Varios segundos sin cambio (medido en el panel oculto de Deska; falta confirmarlo en ventana visible). De quién es: A2.

### H-04 · [DETALLE] El nombre del negocio se corta en la barra del celular ("Dulce Lup…")
**Arreglado 16:49** (sale completo con 82/100 en `tmp/H/p12-recarga-0.png`). De quién es: A2.

### H-08 · [DETALLE] Preguntas de la Gerenta sin "Después"
**Arreglado 17:04**: "¿Tienes algo en internet…?", "¿Tu marca está registrada?" y las demás ya traen "Después".

---

## Lo que sí funcionó (visto con mis ojos)
- **Celular:** inicio; plática (tarjetas sí/no, texto libre, botones, "Dejar para después"); llamado con motivos y
  "Hoy no entran" con su porqué y "Activarla"; bajar al hormiguero; cámaras con globitos y píldora guía; ficha con
  semáforo (forma + color + texto), evidencia con fecha y cita, petición de captura con "Subir" y "Dejar para después".
- Logo: elegir 1 de 3, "Me gusta" (17 → 34), "Descárgalo" baja un ZIP con 6 archivos reales. "Dejar para después" →
  "Retomar" vuelve a "Esperando tu visto bueno". Copiar: en el panel de Deska sin foco cae en su plan B.
- Landing: vista previa, "Me gusta" (34 → 82), confirmación antes de publicar ("Todavía no" no publica), publica
  `/s/dulce-lupita`; en celular el menú abre, el cotizador arma y copia el mensaje, sin WhatsApp porque no hubo número.
- Mini-chat: lo de cobrar va al asesor; la foto llega con su archivo. Los 67 archivos de los 20 entregables bajan bien.
- **Resumen:** antes 17 → ahora 82, desglose, orden de ataque, bloque del asesor con la nota "Cuánto y cómo cobrar".
  "Descargar todo mi paquete": ZIP de 2.6 MB con 51 archivos en 20 carpetas por hormiguita, ninguno vacío.
  "Programar revisión mensual": baja un `.ics` válido.
- **Recarga al final:** vuelve al resumen abierto ~1 s después de cargar la página; no se repiten animaciones (solo
  quedan las de siempre: caminar y pulso).
- **Modo tranquilo:** detiene todas las animaciones (0 corriendo), no deja nada invisible, se conserva al recargar y se
  quita igual.
- **Panel 1100 × 720:** inicio, plática y llamado bien acomodados. Casos raros: "Empezar" vacío → "Escríbeme aunque
  sea una frase…" con el foco en el campo; doble toque en "Empezar" → el botón cambia a "Llamando a la Gerenta…" y se
  bloquea (un solo negocio); frase de 3 palabras ("Vendo tamales ricos") → sigue normal; "Solo uso WhatsApp" → luego
  pide el número; todo "Después" → llega al llamado sin insistir; mensaje vacío → botón "Mandar" apagado y Enter no
  manda nada. Respuestas escritas en vez de botón ("nada", "local", "personas", "no") también las entiende.

### Con IA real (taquería real, sin publicar)
- La Gerenta encontró en 12 s el Instagram y dos páginas de Facebook del negocio y los mostró como tarjetas "¿es tu
  negocio?"; después solo preguntó lo que faltaba (página, registro, WhatsApp, contraseñas) y llamó al equipo a los 28 s.
  Todas las hormiguitas terminaron en ~6.5 min.
- Los 22 hallazgos traen evidencia (enlace a la publicación, cita y fecha, o medición con fecha). Ningún teléfono,
  horario, precio o reseña inventados en los 20 entregables (lo único con "$" son presupuestos sugeridos de anuncios).
  "Aparecemos en la guía Michelin" de la página viene de una búsqueda real.
- Página con titular propio ("Tacos con luz propia en el Centro"), logos en 3 direcciones; en el mini-chat "más rojo
  como mi letrero" rehízo el logo en rojo (versión 2 en ~20 s) y "¿cuánto cobro?" se fue al asesor ("Precios").
- Escaneo de las 25 fichas de este negocio en celular y en panel: nada fuera de pantalla, sin imágenes rotas ni palabras
  prohibidas (`tmp/H/real390-reporte.txt`, `tmp/H/realpan-reporte.txt`). Borrador de la página: `tmp/H/r1-landing-borrador-390.png`.
- Resumen en ~90 s: mientras, "Buscando a tu competencia"; luego 3 taquerías vecinas con descripción, calificación en
  Google y su fuente, y la tabla cabe en el celular.

## Notas para el coordinador
- En un solo proceso (servidor local, como mi `server/dev.ts`), mientras las constructoras dibujan, el servidor dejó de
  contestar 20–60 s (la página se queda esperando). En Vercel cada trabajo va aparte; si la demostración se da con el
  servidor local, conviene saberlo.
- Las lecturas de Apify se guardan 15 min en la memoria del proceso (`server/herramientas/apify.ts:52`): en local Redes
  y Visibilidad comparten la lectura, pero en Vercel cada trabajo es otro proceso y leerían dos veces el mismo perfil
  (más gasto de la capa gratis). Para P.
- La máquina anda con ~450–700 MB libres y ~46 procesos de node; mis reinicios del servidor fallaron dos veces por
  falta de memoria antes de liberar el mío viejo.

## Falta probar
- Publicar con IA real: prohibido con un negocio real (sí se probó publicar sin llave con el negocio de ejemplo).
- H-31 (liga en el recordatorio): solo se ve en la web publicada con https.
- H-13 (alerta de dominio ocupado): en la pasada real el dominio estaba libre.
- El panel dentro de Deska de verdad: lo cubre el carril G con su recorrido; yo solo probé el tamaño 1100 × 720.
