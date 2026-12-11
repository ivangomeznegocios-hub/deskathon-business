# Hallazgos del carril H (pruebas de integración)

Cómo se probó: servidor real `PUERTO_API=8789 PAUSA_SIMULADA_MS=400 npx tsx server/dev.ts` (IA **simulada**: la
llave sigue vacía) + interfaz `PUERTO_WEB=5189`, abierta **sin** `?simulado`. El recorrido del dueño se hizo con el
navegador de Deska (la app dentro de un marco exacto de 390 × 844, porque el modo celular de la herramienta deja el
ancho en 980). Las capturas de evidencia salen de Chrome sin ventana a 390 × 844 (×2) y 1100 × 720, con el mismo
negocio abierto por `?n=<id>` (scripts en `tmp/H/cdp.mjs` y `tmp/H/foto.mjs`).

Negocio de la 1.ª pasada: "Vendo pasteles para bodas, se llama Dulce Lupita" (`?n=9abwmdjshbgqmi9qvcti2gwj`).

---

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
    Estamos en Puebla, en la colonia La Paz").
  - En textos copiables: textos de marca (3), ficha de Google, búsquedas objetivo (9), texto para asistentes,
    perfiles de redes (8), historias, tabla de correcciones.
- Evidencia: `tmp/H/arch/propuesta-logo-a-dulce-lupita.png`, `propuesta-logo-b-…png`, `01-lunes.jpg`,
  `anuncio-01.jpg`, `manual-de-marca-dulce-lupita-vista.png`; datos completos en `tmp/H/estado1.json`.
- De quién es: **B** (guion de la Gerenta sin llave: guarda la respuesta libre completa como ciudad; ya existe la
  lista cerrada de ciudades para la frase, usarla también aquí y, si no hay ciudad reconocible, no guardarla).
  Con IA real hay que confirmar que `actualizarNegocio` reciba solo la ciudad. Las constructoras (E, F, D) podrían
  además no meter `ciudad` en imágenes si trae más de ~3 palabras, pero la raíz es B.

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

### H-04 · [DETALLE] El nombre del negocio se corta en la barra del celular ("Dulce Lup…")
- Dónde: barra superior, 390 × 844, en cuanto hay puntaje.
- Pasó: con puntaje, "Modo tranquilo" y "Resumen", el nombre "Dulce Lupita" (12 letras) ya no cabe.
- Evidencia: `tmp/H/p3-llamado-recarga-390.png`.
- De quién es: A2.

### H-05 · [DETALLE] Anuncio 1: recuadro rosa vacío en la mitad de abajo de la imagen
- Dónde: entregable "Tus anuncios listos" → `anuncio-01.jpg`.
- Pasó: el marco donde iría la foto queda vacío (el dueño no ha mandado fotos). Se ve sin terminar.
- Evidencia: `tmp/H/arch/anuncio-01.jpg`.
- De quién es: F (`[H → F]`): sin foto, otra composición (texto más grande o el logo) en lugar del marco vacío.

### H-06 · [DETALLE] Semana 1, viernes: "3 detalles que marcan la diferencia" sin los 3 detalles en la imagen
- Dónde: entregable "Tu semana 1 de redes" → `05-viernes.png`.
- Pasó: la tarjeta promete 3 detalles y solo dice "revisa estos puntos clave"; el resto de la tarjeta queda en blanco.
- Evidencia: `tmp/H/arch/05-viernes.png`.
- De quién es: F.

### H-07 · [DETALLE] Logo: el texto de abajo se corta a media palabra, sin puntos suspensivos
- Dónde: las 3 propuestas de logo y el manual.
- Pasó: "PASTELERÍA · ESTAMOS EN PUEBLA, EN". Aunque se arregle H-01, un giro o ciudad largos se cortarían igual.
- Evidencia: `tmp/H/arch/propuesta-logo-a-dulce-lupita.png`.
- De quién es: E (cortar por palabra completa o quitar el renglón si no cabe).

### H-08 · [DETALLE] Tres preguntas de la Gerenta no traen "Después"
- Dónde: plática. "¿Tienes página web?", "¿Tu marca está registrada?", "¿Quién tiene las contraseñas de tus cuentas?"
  traen solo Sí/No/No sé; "¿A quién le vendes más?" sí trae "Después".
- Pasó: "No sé" sirve de salida, pero no es lo mismo que "dejar para después" y es inconsistente.
- De quién es: B.
