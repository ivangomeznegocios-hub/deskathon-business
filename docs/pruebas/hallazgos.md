# Hallazgos del carril H (pruebas de integración)

Cómo se probó: servidor real `PUERTO_API=8789 PAUSA_SIMULADA_MS=400 npx tsx server/dev.ts` (IA **simulada**: la
llave sigue vacía) + interfaz `PUERTO_WEB=5189`, abierta **sin** `?simulado`. El recorrido del dueño se hizo con el
navegador de Deska (la app dentro de un marco exacto de 390 × 844, porque el modo celular de la herramienta deja el
ancho en 980). Las capturas de evidencia salen de Chrome sin ventana a 390 × 844 (×2) y 1100 × 720, con el mismo
negocio abierto por `?n=<id>` (scripts en `tmp/H/cdp.mjs`, `tmp/H/foto.mjs` y `tmp/H/escaneo.mjs`, que abre cada
cámara y busca imágenes rotas, cosas fuera de pantalla, tecnicismos y botones chicos).

1.ª pasada (celular, 16:12–16:40): "Vendo pasteles para bodas, se llama Dulce Lupita". Ese negocio se perdió a las
16:40 porque mi servidor se apagó solo (límite de 30 min de los procesos en segundo plano; datos en memoria).

**Resumen: 2 GRAVES · 5 MEDIOS · 16 DETALLES** (16:45)

---

## GRAVES

### H-01 · [GRAVE] La ciudad se guarda tal cual la escribe el dueño y queda rota en el logo, el manual, la semana 1, los anuncios y la ficha de Google
- Dónde: plática con la Gerenta (celular) → todos los entregables.
- Pasos: 1. Empezar con "Vendo pasteles para bodas, se llama Dulce Lupita". 2. A "¿En qué ciudad está tu negocio?"
  contestar por escrito como lo haría un dueño: "Estamos en Puebla, en la colonia La Paz". 3. Seguir la plática.
- Esperaba: ciudad = "Puebla" (y quizá la colonia aparte).
- Pasó: `negocio.ciudad` = "Estamos en Puebla, en la colonia La Paz" y se cuela en **40 lugares**:
  - En el llamado: "Atiendes en **Estamos en Puebla, en la colonia La Paz**: que te encuentren en Google Maps…".
  - Petición de Visibilidad: "Busca en Google "pastelería para bodas y eventos en Estamos en Puebla, en la colonia La Paz"…".
  - **Dentro de las imágenes** (no se pueden corregir a mano): las 3 propuestas de logo dicen
    "PASTELERÍA · ESTAMOS EN PUEBLA, EN" (cortado), el manual de marca lo repite en el logo y en "Textos",
    la semana 1 ("…cuidamos cada detalle en Estamos en Puebla, en la colonia La Paz"), anuncios ("Atendemos en
    Estamos en Puebla, en la colonia La Paz"), la landing ("Estamos en Pue…" en la etiqueta de arriba).
  - En textos copiables: textos de marca (3), ficha de Google, búsquedas objetivo (9), texto para asistentes,
    perfiles de redes (8), historias, tabla de correcciones.
- Evidencia: `tmp/H/arch/propuesta-logo-a-dulce-lupita.png`, `propuesta-logo-b-…png`, `01-lunes.jpg`,
  `anuncio-01.jpg`, `manual-de-marca-dulce-lupita-vista.png`; datos completos en `tmp/H/estado1.json`.
- De quién es: **B** (guion de la Gerenta sin llave: guarda la respuesta libre completa como ciudad; ya existe la
  lista cerrada de ciudades para la frase, usarla también aquí y, si no hay ciudad reconocible, no guardarla).
  Con IA real hay que confirmar que `actualizarNegocio` reciba solo la ciudad. Las constructoras (E, F, D) podrían
  además no meter `ciudad` en imágenes si trae más de ~3 palabras, pero la raíz es B.

### H-09 · [GRAVE] La landing (sin llave) usa la frase cruda del dueño como titular: "Vendo pasteles para bodas, se llama Dulce Lupita"
- Dónde: ficha "Tu página" (vista previa) y la página publicada `/s/dulce-lupita`, 390 × 844.
- Pasos: recorrido normal con la frase "Vendo pasteles para bodas, se llama Dulce Lupita"; abrir la ficha de la página.
- Esperaba: titular y textos con el giro ("Pastelería para bodas y eventos") o lo que vende, escritos como negocio.
- Pasó: titular H1 **"Vendo pasteles para bodas, se llama Dulce Lupita"**; debajo "En Dulce Lupita te ayudamos con
  **vendo pasteles para bodas, se llama Dulce Lupita** en Estamos en Puebla…"; "Qué hacemos: …nos dedicamos a vendo
  pasteles para bodas, se llama Dulce Lupita"; en servicios igual. **8 veces** en el HTML. Es el entregable estrella:
  publicarlo así es publicar algo que el dueño no diría (y yo sí lo publiqué en la prueba: el botón no lo frena).
- Evidencia: `tmp/H/p8-landing-borrador-390.png`, `tmp/H/p9-publica-390-menu.png`. Código:
  `server/entregables/landing/constructora.ts:102` (`queVende = perfil.queVende || negocio.frase || …`): poner
  `negocio.giro` antes que la frase. Lo mismo en `liga-unica.ts:274`.
- De quién es: **D** (`[H → D]`, lo atiende D2).

## MEDIOS

### H-02 · [MEDIO] Ficha de Google (sin llave): "En Dulce Lupita nos dedicamos a vendo pasteles para bodas, se llama dulce lupita…"
- Dónde: ficha de Visibilidad → "Tu ficha de Google lista" (textos copiables).
- Pasos: recorrido normal con la frase de arriba (sin decir qué vende aparte).
- Esperaba: descripción con el giro ("pastelería para bodas y eventos") y servicios reales o ninguno.
- Pasó: descripción "En Dulce Lupita nos dedicamos a **vendo pasteles para bodas, se llama dulce lupita** en …" y
  "Servicios: **Vendo pasteles para bodas, se llama Dulce Lupita**". Es uno de los 4 imprescindibles y se copia tal cual.
- Evidencia: `tmp/H/estado1.json` (entregable `ficha_google`); código: `server/entregables/google/ficha.ts:40`
  (`queVende = perfil.queVende || negocio.frase`): usar `negocio.giro` antes que la frase, y sin servicios si no hay.
- De quién es: **F** (`[H → F]`, lo atiende F2).

### H-03 · [MEDIO] Al recargar durante la plática (celular) el cajón queda cerrado y no hay píldora: no se ve la conversación
- Dónde: plática con la Gerenta, 390 × 844.
- Pasos: 1. Empezar el negocio. 2. Con las tarjetas "¿es tu negocio?" sin contestar, recargar la página.
- Esperaba: volver al mismo punto (la plática abierta, con las tarjetas pendientes).
- Pasó: solo se ve el hormiguero en la superficie y la Gerenta en el dock con "?". Sin píldora guía ni plática; el
  texto visible es "Dulce Lupita --/100 Modo tranquilo Resumen ? Gerenta". Hay que adivinar que se toca la Gerenta.
- Evidencia: `tmp/H/p1-platica-390.png`.
- De quién es: **A2** (al retomar en etapa `platica`, abrir el cajón de la Gerenta o mostrar la píldora "Te estoy
  esperando en la plática [Seguir]").

### H-10 · [MEDIO] Mandas la captura (o una foto) que te pidieron, la hormiguita dice "Dame un momento" y nunca vuelve; la ficha la sigue pidiendo
- Dónde: ficha "Plantillas de publicación e historia" (Marca), 390 × 844; igual con una foto por el clip del mini-chat.
- Pasos: 1. Abrir una cámara en gris que pide captura. 2. "Subir captura" con una imagen. 3. Esperar 1 min.
- Esperaba: que la hormiguita conteste qué vio (o que no la pudo leer y qué hacer) y que la petición se cierre.
- Pasó: queda "Tú: Aquí va mi captura." → "Marca: ¡Gracias! Con eso ya puedo revisarlo. Dame un momento." y ya.
  La revisión corre (bitácora: "No se alcanzó a leer la captura") pero no deja mensaje; la cámara sigue gris con
  "Esta vez no alcancé a revisarlo a fondo" + "Si nos mandas una captura… [Subir captura]", y su etiqueta viva se
  queda pegada en **"Leyendo lo que tienes…"** aunque la revisión ya terminó (`actividad.marca = null`).
- Evidencia: `tmp/H/p6-plantillas-captura-390.png`, `tmp/H/p6-plantillas-chat-390.png`.
- De quién es: **Coordinador** (la etiqueta: en una segunda vuelta sobre una cámara que ya tiene solución,
  `cerrarCamara` en `server/orquesta/index.ts` solo limpia `etiqueta/progreso` si estaba en revisión, y el aviso
  "Leyendo lo que tienes…" de `server/hormigas/comun.ts:519` sí se la puso) + **C** (decir algo al cerrar la segunda
  vuelta: "Ya vi tu captura: …" o "No alcancé a leerla, ¿me mandas otra más clara?"). Sin llave nunca puede leerla;
  con IA real no lo pude probar.

### H-11 · [MEDIO] Fichas de Infraestructura en celular: la insignia "Esperando tu visto bueno" se sale de la pantalla
- Dónde: encabezado de las 5 fichas de Infraestructura (página, cotizador, WhatsApp, liga, dominio), 390 × 844.
- Pasó: el botón "‹ Infraestructura" ocupa media fila, el título se aprieta en 3 renglones y la insignia termina en
  x = 419 px (corta: "Esperando tu visto bue…"). En Visibilidad la insignia queda pegada al borde.
- Evidencia: `tmp/H/esc390b-20.png` (y `esc390-14.png` para Visibilidad).
- De quién es: **A2** (en celular, botón de regreso solo con flecha o insignias debajo del título a todo lo ancho).

### H-12 · [MEDIO] Resumen del negocio de ejemplo sin llave: competidores con fuente example.com, "Tú: hace 47 días" y un cierre que no cuadra
- Dónde: Resumen, 390 × 844, negocio "Dulce Lupita" con IA simulada.
- Pasó: "Cómo vas contra tu competencia" muestra La Casa del Pastel, Azúcar y Canela y Tartas Sofía con
  "Fuente: example.com/…" y botón "Ver su página" a example.com. En la comparación dice del dueño
  "Última publicación: **Hace 47 días**", dato que esta revisión **no** midió (la cámara de frecuencia quedó gris:
  "No pude ver cuándo publicaste por última vez"). El cierre dice "Empieza por publicar tu página y tu semana 1"
  cuando la página ya estaba publicada.
- Causa: `server/platica/resumen.ts:170` usa `COMPETIDORES_DEMO` y `CIERRE_RESUMEN_DEMO` de `shared/ejemplo.ts` cuando
  el negocio es el de ejemplo. Si la demostración se da sin llave con "Dulce Lupita", esto es lo que se verá.
- De quién es: **B** (sin llave: sin competidores inventados o marcados como "ejemplo", y cierre por reglas según el
  estado real).

## DETALLES

### H-04 · [DETALLE] El nombre del negocio se corta en la barra del celular ("Dulce Lup…")
- Dónde: barra superior, 390 × 844, con puntaje de 2 cifras. Evidencia: `tmp/H/p3-llamado-recarga-390.png`.
- Nota 16:40: en `esc390b-20.png` ya sale completo; confirmar en la siguiente pasada. De quién es: A2.

### H-05 · [DETALLE] Anuncio 1: recuadro rosa vacío en la mitad de abajo de la imagen
- Dónde: "Tus anuncios listos" → `anuncio-01.jpg`. Pasó: el marco donde iría la foto queda vacío (no hay fotos del
  dueño). Se ve sin terminar. Evidencia: `tmp/H/arch/anuncio-01.jpg`. De quién es: F.

### H-06 · [DETALLE] Semana 1, viernes: "3 detalles que marcan la diferencia" sin los 3 detalles en la imagen
- Dónde: `05-viernes.png`. La tarjeta promete 3 detalles; el resto queda en blanco. Evidencia: `tmp/H/arch/05-viernes.png`.
  De quién es: F.

### H-07 · [DETALLE] Logo: el renglón de abajo se corta a media palabra, sin puntos suspensivos
- "PASTELERÍA · ESTAMOS EN PUEBLA, EN". Aunque se arregle H-01, un giro o ciudad largos se cortarían igual.
  Evidencia: `tmp/H/arch/propuesta-logo-a-dulce-lupita.png`. De quién es: E (cortar por palabra o quitar el renglón).

### H-08 · [DETALLE] Tres preguntas de la Gerenta no traen "Después"
- "¿Tienes página web?", "¿Tu marca está registrada?", "¿Quién tiene las contraseñas de tus cuentas?" traen solo
  Sí/No/No sé; "¿A quién le vendes más?" sí trae "Después". "No sé" sirve de salida, pero es inconsistente. De quién es: B.

### H-13 · [DETALLE] "No encontramos alertas de riesgo" aunque Infraestructura vio que dulcelupita.com ya está ocupado
- Dónde: Resumen. El documento visual pone "dominio/usuario ocupado" como alerta. La consulta es real (RDAP) y cierta.
  De quién es: C (crear la alerta `dominio_ocupado` desde la revisión de Infraestructura).

### H-14 · [DETALLE] Tecnicismos en la ficha del logo
- "…como ícono (SVG y PNG)" y "Tus archivos SVG llevan las letras convertidas a trazos: se ven exactamente iguales en
  cualquier imprenta…". Sugerencia: "listos para imprenta y para redes". De quién es: E.

### H-15 · [DETALLE] Botones de menos de 44 px en celular
- Manija del cajón "Bajar el cajón y ver el hormiguero": 88 × 22. Chips "Sobre «Colores y tipografías»" del
  mini-chat: 30 px de alto. Enlace de la ficha "maps.google.com/…": 41 px. Evidencia: `tmp/H/esc390-reporte.txt`.
  De quién es: A2.

### H-16 · [DETALLE] Sin llave, "Hazlo de nuevo" con comentario saca una versión 2 idéntica y no lo dice
- Pedí "Que el eslogan hable de bodas y que no diga la colonia": versión 2 con el mismo texto. El dueño cree que no
  le hicieron caso. Con IA real no lo pude probar. De quién es: constructoras (E en este caso); o la pantalla podría
  avisar "sin cambios" (A2).

### H-17 · [DETALLE] Cotizador de la página: la fecha sale "2027-03-20"
- Mensaje armado: "- Fecha de tu evento: 2027-03-20". Mejor "20 de marzo de 2027". Evidencia: `tmp/H/p9-cotizador-390.png`.
  De quién es: D.

### H-18 · [DETALLE] La página pública no tiene ícono de pestaña (404 de `/favicon.ico` en consola)
- `/s/dulce-lupita` y el borrador. De quién es: D.

### H-19 · [DETALLE] Ficha ya publicada: "Falta" junto a "Publicado"
- Encabezado de "Tu página…" tras publicar: insignias "✕ Falta" y "Publicado". Confunde. De quién es: A2 (mostrar el
  semáforo como "Antes: Falta" o esconderlo cuando la cámara está lista).

### H-20 · [DETALLE] Sin red de seguridad: si algo falla al dibujarse, toda la app queda en blanco
- Lo vi a las 16:30 durante un cambio a medias de `App.tsx` (`vistaLista is not defined`): pantalla en blanco y React
  sugiere un "error boundary". En producción, un bloque raro de una constructora haría lo mismo. De quién es: A2
  (un límite de error por ficha con "Esto no se pudo mostrar; vuelve a abrirlo").

### H-21 · [DETALLE] En celular la ficha deja solo ~385 px para su contenido y la píldora repite lo que ya dice la ficha
- Barra + franja + encabezado de la ficha + píldora + dock. Con la ficha de "Colores" abierta, la píldora sigue diciendo
  "Marca necesita algo tuyo para Colores y tipografías". Evidencia: `tmp/H/p4-ficha-colores-390-a.png`. De quién es: A2.

### H-22 · [DETALLE] Propuesta "Moderno y limpio" del logo: se ve recortada arriba en su cuadro
- Evidencia: `tmp/H/p5-logo-390-b.png` (la flor toca el borde de arriba y sobra espacio abajo). De quién es: A2 (bloque
  `opciones`: `object-fit: contain` centrado).

### H-23 · [DETALLE] Enlace de Facebook partido a media palabra en la tarjeta "¿es tu negocio?"
- "facebook.com/dulcelupita.de / mo". Evidencia: `tmp/H/p2-platica-cajon-390.png`. De quién es: A2.

### H-24 · [DETALLE] "Activarla" (hormiguita que no entra) no da señal mientras se activa
- Al tocar "Activarla" en Publicidad la ficha siguió diciendo "Hoy no entra… [Activarla]" varios segundos antes de
  cambiar a "La activaste tú". Riesgo de doble toque. (Medido en el panel oculto de Deska; falta confirmarlo en
  ventana visible.) De quién es: A2.

---

## Lo que sí funcionó (visto con mis ojos, 1.ª pasada en celular)
- Inicio, plática (tarjetas sí/no, texto libre, botones, "Dejar para después"), llamado con motivos y "Hoy no entran"
  con su porqué y "Activarla", bajar al hormiguero, cámaras con globitos y píldora guía.
- Ficha de cámara: encabezado con semáforo de forma + color + texto, evidencia con fecha y cita ("Lo leímos en
  Instagram · 11 dic 2026"; "Tú nos lo dijiste…"), petición de captura con "Subir" y "Dejar para después".
- Logo: elegir 1 de 3, "Me gusta" (puntaje 17 → 34), "Descárgalo" baja `tu-logo-listo.zip` con 6 archivos reales
  (SVG y PNG en color, blanco e ícono). "Dejar para después" → "Retomar" vuelve a "Esperando tu visto bueno".
- Copiar: en el panel de Deska sin foco cae en su plan B ("Aquí no pude copiarlo solo. Selecciónalo y cópialo").
- Landing: vista previa dentro de la ficha, "Me gusta" (34 → 82), "Conéctate y lo publicamos" → confirmación en la
  ficha ("¿Lo publicamos ya?… Sí, publícalo / Todavía no"); "Todavía no" no publica; "Sí" publica `/s/dulce-lupita`
  (200). En celular: menú abre con 5 secciones, cotizador arma el mensaje y lo copia, sin botón de WhatsApp porque no
  dimos número (correcto: no inventa).
- Mini-chat: lo de cobrar va al asesor ("Eso lo ve mejor un asesor… ya te lo dejé anotado"); la foto llega con su archivo.
- Los 67 archivos de los 20 entregables bajan del servidor con su formato correcto. Dominio: consulta real y cierta.
- Resumen: antes 17 → ahora 82, desglose por hormiguita, orden de ataque con ✓ en lo resuelto.

## Falta probar (siguiente pasada)
- "Descargar todo mi paquete" (abrir el ZIP) y "Programar revisión mensual": el servidor se apagó justo ahí.
- "Esto lo ve un asesor" en el resumen con una nota ya anotada. Recarga al final. Modo tranquilo.
- Panel 1100 × 720 completo. Casos raros (frase de 3 palabras, "Solo uso WhatsApp", mensaje vacío, doble toque,
  todo "para después").
- IA real: sin llave.
