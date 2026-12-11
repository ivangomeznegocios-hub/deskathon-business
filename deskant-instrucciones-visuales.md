# Instrucciones Visuales y de Experiencia (UX/UI) — DeskANT (Punto Empresarios Club)

Yo me encargo de definir la parte visual y de experiencia de este proyecto (**DeskANT**). Lo que quiero construir visualmente es exactamente esto; sigue estas instrucciones como especificación principal para diseñar e implementar toda la interfaz, el hormiguero, las hormiguitas, sus animaciones y el recorrido del usuario.

---

## 1. Concepto Visual: "Hormiguero Vivo en Pixel Art + Tarjetas Modernas Nítidas"

La interfaz combina **dos capas visuales que conviven en armonía**:

1. **Capa 1 — El Hormiguero Vivo (Pixel Art hecho 100% en código):**
   - Representa a los agentes como un **terrario / hormiguero en corte transversal** (vibra cálida, amigable y despejada tipo *SimAnt* / *Stardew Valley*).
   - Incluye la superficie (cielo, nubes lentas, pasto, entrada del hormiguero), los 3 estratos bajo tierra, el túnel central, los ramales, las cámaras con mini-mobiliario y las 6 hormiguitas animadas.
   - **Sin imágenes ni sprites externos:** todo generado en código (`<svg shape-rendering="crispEdges">` o `<canvas>` con `imageSmoothingEnabled = false`).
2. **Capa 2 — Espacio de Trabajo, Chat y Vistas Previas (UI Moderna de alta nitidez):**
   - El chat, las fichas de cada cámara, los botones de decisión y, sobre todo, **las vistas previas reales de los entregables** (logos en fondos claro/oscuro, carruseles de redes sociales, vista previa interactiva de la landing page o cotizador, QR, reseñas, comparativa con competidores y resumen `0–100`) se presentan en **tarjetas modernas, limpias, redondeadas y con tipografía ultra legible**.
   - **Por qué este híbrido:** el hormiguero en pixel art da personalidad, originalidad y hace facilísimo entender qué hacen varios agentes a la vez; las tarjetas modernas aseguran que el dueño vea sus entregables reales (su marca, sus publicaciones, su página web) con calidad profesional y cero ruido visual.

### Reglas de oro de experiencia (para dueños de negocio que NO saben programar)
- **Acompañamiento todo el tiempo:** el usuario nunca debe quedarse frente a una pantalla en blanco dudando qué sigue. La Gerenta siempre sugiere el siguiente paso más fácil.
- **Cero pantallas de carga técnicas ni tecnicismos:** nunca usar spinners genéricos ni palabras como *"scraping"*, *"prompt"*, *"pipeline"*, *"API"* o *"deploy"*. Todo progreso es una hormiguita trabajando físicamente + una frase corta y humana (*"Buscando tu Instagram…"*, *"Pintando tus propuestas de logo…"*, *"Armando tu página web…"*).
- **Español de México, de tú, amigable y cercano.**
- **Control total y sin presión:** nada se publica ni se conecta sin aprobación explícita del dueño. En pasos opcionales (como cambiar su logo actual o iniciar el trámite del IMPI) siempre debe haber un botón amable **"Dejar para después / Omitir"**.

---

## 2. Cómo Funciona la Web con Varios Agentes a la Vez (Multitarea Amigable)

El usuario debe poder **ver en qué está trabajando cada hormiguita en todo momento** y **avanzar con otras en paralelo** sin perder lo que estaba haciendo ni detener a las demás.

La pantalla tiene **4 elementos permanentes**:

1. **Barra Superior ("El pulso de tu negocio"):**
   - Nombre del negocio + puntaje vivo de salud digital (`0–100`, con animación sutil cada vez que sube al aprobar algo).
   - Botón visible **"Modo tranquilo"** (pausa animaciones continuas).
   - Botón **"Resumen"** (disponible en cualquier momento para ver calificación, prioridades y descargas).
2. **Lienzo del Hormiguero Vivo (Pixel Art):**
   - Muestra en vivo a todas las hormiguitas activas caminando, excavando, construyendo o levantando un globito cuando necesitan respuesta.
   - Cada cámara activa muestra una micro-etiqueta viva de 3–5 palabras indicando qué hace la hormiguita ahí.
3. **Dock / Barra de Hormiguitas Activas ("Tus agentes en vivo"):**
   - Muestra el mini-retrato pixel art de cada hormiguita activa con su estado en tiempo real:
     - **Trabajando:** micro-animación / engranaje en su color + mini progreso.
     - **Te necesita:** globito ámbar con `?` o `!` que pulsa suavemente.
     - **Listo para ver:** palomita verde `✓` / destello suave.
     - **Terminó todo:** estrellita dorada `★` (hormiguita descansando feliz).
   - **1 clic / 1 toque** te lleva directo al espacio de trabajo de esa hormiguita y desliza suavemente el hormiguero hacia su túnel.
4. **Espacio de Trabajo Moderno (Ficha + Vista Previa + Chat):**
   - Muestra la ficha moderna y el chat de la hormiguita o cámara seleccionada.
   - **Memoria independiente por hormiguita:** cambiar de una hormiguita a otra nunca borra borradores ni detiene el trabajo de fondo de las demás.

### Distribución Responsive (Mobile-First + Escritorio / Panel de Deska)

#### A. Escritorio y Panel de Deska (Vista dividida fija: 55% Hormiguero / 45% Trabajo)
```text
+-----------------------------------------------------------------------+
|  [DeskANT]  Pastelería Luna   |  Salud: 64/100 [====--]  | ⏸ | Resumen|
+------------------------------------+----------------------------------+
|  EL HORMIGUERO VIVO (55%, Pixel)   |  ESPACIO DE TRABAJO (45%, Modern)|
|  [Cielo, pasto, entrada + Gerenta] |  🐜 Marca · Propuesta de logo    |
|  ==============║================== |  ------------------------------  |
|   Marca    === [🎨 Listo!]  ◀─(tú) |  [Tarjeta moderna con vista      |
|   Redes    === [📸 Te espera ?]    |   previa real y nítida del logo  |
|   Visib.   === [📍 Revisando...]   |   en fondo claro / oscuro]       |
|   Infra.   === [🧱 Armando web 60%]|  [✓ Me gusta] [↻ Hazlo de nuevo] |
|  (Todas se animan en tiempo real)  |  [Descárgalo] [Dejar después]    |
|                                    |  ------------------------------  |
|  💡 Gerenta: "Redes ya tiene tu    |  💬 Plática directa con Marca:   |
|     semana 1 lista [Ver con Redes]"|  "¿Quieres probar otro color?"   |
+------------------------------------+----------------------------------+
| DOCK: [👷Gerenta] [🎨Marca ●] [📸Redes ?] [📍Visib. ⚙] [🧱Infra. ⚙]  |
+-----------------------------------------------------------------------+
```

#### B. Celular (Mobile-First: la profundidad es el scroll vertical)
```text
+-----------------------------------+
| Pastelería Luna · 64/100 [Resumen]|  <- Barra fija superior
+-----------------------------------+
|  ☀️  ☁️       🏡 Entrada + Gerenta |
|  ~~~~~~~~~~~~~~~║~~~~~~~~~~~~~~~~ |
|  Tierra clara   ║                 |  <- Scroll vertical = bajar más
|  [🎨 Marca] ────╬── [Cámara 1 ✓]  |     profundo por los túneles
|                 ║   [Cámara 2 !]  |
|  Tierra media   ║                 |
|  [📸 Redes] ────╬── [📸 Te espera]|  <- Globito animado en su túnel
|                 ║                 |
|  Tierra oscura  ║                 |
|  [🧱 Infra] ────╬── [🧱 60%...]   |  <- Construcción visible en vivo
+-----------------------------------+
| 💡 Gerenta: "Redes te espera" [Ir]|  <- Guía suave (1 toque)
| [👷] [🎨✓] [📸?] [📍⚙] [🧱⚙]      |  <- Dock fijo de hormiguitas
+-----------------------------------+
```
- Al tocar una hormiguita o cámara en celular, sube un **cajón moderno deslizable (Bottom Sheet)** al 78–85% de altura, dejando asomar arriba una **franja viva** del hormiguero o del dock para que siempre se note que las otras hormiguitas siguen avanzando.

### Reglas de avisos en paralelo (nunca interrumpir al usuario)
- Si estás revisando algo con *Marca* y *Redes* termina un entregable o necesita una respuesta:
  1. En el túnel de *Redes*, la hormiguita levanta un globito flotante (`"¿Te gusta?"` / `"¡Listo!"`).
  2. Su retrato en el **Dock** muestra un indicador ámbar o verde con pulso suave.
  3. La **píldora guía de la Gerenta** se actualiza suavemente: *"Mientras Infraestructura arma tu página, Redes ya tiene tu semana 1 lista. [Ver con Redes]"*.
- **Prohibido** abrir modales encima de lo que escribe el usuario o cambiarlo de hormiguita a la fuerza.

---

## 3. El Elenco: Personalidad, Accesorios y Animación de Cada Hormiguita

### Sprites modulares en código
- Construir **1 cuerpo base de hormiga** en grilla de **`20×20` o `24×24` píxeles** (claramente reconocible como hormiga: cabeza con 2 antenas expresivas, ojos, tórax, abdomen y 6 patitas alternadas al caminar).
- Montar encima la **capa de accesorio único + color de acento** de cada hormiguita. Así se distinguen al instante incluso en el dock móvil y mantienen coherencia visual con poco código.

| Hormiguita | Accesorio y color de acento | Personalidad y gestos | Animación trabajando (qué ves que hace) | Mobiliario pixel en sus cámaras |
| :--- | :--- | :--- | :--- | :--- |
| **1. Gerenta General** | Casco amarillo de obra + portapapeles.<br>Acento: **Ámbar `#F59E0B`** | Cálida, clara y organizadora. Mueve antenas al saludar, asiente cuando contestas y señala hacia los túneles. | Revisa su portapapeles, usa lupita sobre un mapa y lanza ondas pixel (seña/silbato) cuando llama al equipo. | Caseta en la superficie con banderín y tablero del puntaje `0–100`. |
| **2. Marca** | Boina de artista + pincel.<br>Acento: **Magenta coral `#EC4899`** | Creativa y detallista. Inclina la cabeza evaluando tonos y levanta el diseño como trofeo al terminar. | Pinta en un caballete chiquito (salen chispitas de 3 colores pixel), mezcla tonos y enrolla un mini manual PDF. | Caballete de pintura, frascos de color, sello de marca y pergamino opcional (IMPI). |
| **3. Redes Sociales** | Audífonos + cámara/celular pequeño.<br>Acento: **Violeta `#8B5CF6`** | Ágil, expresiva y optimista. Camina un poquito más rápido que las demás y manda estrellitas/corazones pixel. | Toma fotos con micro-flash blanco (2 frames), acomoda tarjetas en un calendario semanal y usa claqueta de video. | Aro de luz pixel, tablero de Semana 1 en la pared y cuadritos de fotos colgados. |
| **4. Visibilidad** | Sombrerito de exploradora + binoculares o pin rojo.<br>Acento: **Azul cielo `#0EA5E9`** | Curiosa y atenta al barrio. Mira de lado a lado con binoculares y pule estrellitas de reseñas. | Escanea con ondas suaves de radar, clava un pin en un minimapa y convierte burbujas grises en estrellas doradas. | Mapa desplegado, letrero de 5 estrellas pixel y código QR enmarcado. |
| **5. Publicidad** | Visera simpática + megáfono.<br>Acento: **Naranja `#F97316`** | Enérgica, práctica y directa. Levanta el megáfono con ondas cortas y celebra cuando da en el blanco. | Lanza ondas/flechas hacia una diana, dibuja anuncios en cartelitos y ajusta barritas de presupuesto. | Megáfono en pedestal, diana de público y cartelera iluminada. |
| **6. Infraestructura Digital** | Chaleco reflejante + llave inglesa / ladrillo.<br>Acento: **Esmeralda `#10B981`** | Resolutiva y "manos a la obra". Carga bloques sobre la cabeza y abre las puertas de tu página al terminar. | Apila bloques que forman literalmente una mini web/escaparate, conecta cablecitos brillantes y prueba el botón de WhatsApp. | Escaparate / mini sitio temático (ej. pastel o guitarra según giro), botón de WhatsApp y cartel de dominios. |

- **Hormiguitas que no aplican al negocio:** no se ocultan sin avisar. Se explica brevemente por qué hoy no entran (*"Hoy no llamamos a Visibilidad porque vendes 100% en línea"*) con una opción discreta para activarla si el dueño sí la quiere.

---

## 4. Sistema de Animaciones y Estados Visuales

### A. Los 6 estados animados de cada hormiguita (loops cortos a 4–6 fps pixel art)
1. **`aparecer` (¡fum!):** nubecita de polvo pixel (3 frames) + brinquito corto de aterrizaje.
2. **`caminar`:** 2–4 frames alternando sus 6 patitas, antenas con ligero rebote y giro horizontal según dirección (`scaleX(-1)`). Si lleva un avance (logo, foto, ladrillo), lo carga visiblemente.
3. **`excavar` (¡pum!):** al desplegar su ramal, saltan 4–5 píxeles de tierra mientras el túnel se abre en `0.5–0.7s`.
4. **`trabajar`:** bucle de su oficio dentro de la cámara + micro-etiqueta en español simple (*"Verificando @nombre…"*, *"Construyendo tu cotizador…"*).
5. **`esperar_usuario`:** deja su herramienta, mira al usuario, mueve una patita saludando y saca un globito flotante de 2 palabras (`"¿Me ayudas?"`, `"¿Te gusta?"`, `"¡Listo!"`).
6. **`celebrar`:** saltito alegre + 4–5 estrellitas/confeti pixel al aprobarse o completarse una cámara; luego camina sola a la siguiente cámara pendiente (o se sienta con un cafecito pixel al terminar su ramal).

### B. Estados visuales de cada cámara (siempre color + forma + ícono, nunca solo color)

| Estado de cámara | Cómo se ve en el túnel | Forma + Ícono | Qué significa |
| :--- | :--- | :--- | :--- |
| **Por revisar** | Cámara apagada en tierra oscura, contorno punteado. | `…` (gris cálido) | Aún no le toca turno. |
| **Revisando** | Luz tenue encendiéndose + hormiguita escaneando + frase viva. | 🔍 (azul suave) | Investigando enlaces o datos entregados. |
| **Semáforo: Bien** | Cámara cálida iluminada y ordenada. | **Círculo verde `✓`** | Esto ya está bien. |
| **Semáforo: Mejorable** | Cámara a medio amueblar, tono arena cálido. | **Triángulo ámbar `!`** | Existe pero está flojo; ya tiene mejora lista. |
| **Semáforo: Falta / Alerta** | Cámara vacía o con señal visible de riesgo. | **Octágono/escudo coral `✕`** | Falta algo clave o existe una alerta. |
| **Construyendo** | Hormiguita trabajando adentro + mini barra pixel de avance. | ⚙️ (color de la hormiga) | Fabricando el entregable en este momento. |
| **Esperando visto bueno** | Marco luminoso con pulso suave + globito flotante. | ✋ / ✨ (ámbar/verde) | Necesita respuesta o aprobación del dueño. |
| **Listo / Aprobado** | Cámara totalmente encendida mostrando en miniatura tu resultado real (mini logo, mini web, calendario). | **Círculo verde + estrella `★`** | Aprobado, descargado o conectado. |
| **Omitido por ti** | Tono neutro tranquilo, sin alertas ni presión. | `⏸` ("Después") | El dueño decidió saltarlo por ahora. |

> **Efecto visual de progreso:** al inicio el hormiguero está mayormente oscuro/apagado; conforme avanzas y apruebas entregables, **las cámaras se van encendiendo con luz cálida y llenando con miniaturas del negocio real**.

---

## 5. Recorrido Visual Escena por Escena

### Escena 0 — Superficie (Bienvenida cálida, cero fricción)
- **Escena pixel:** cielo claro con 2 nubes pixel moviéndose despacio, pasto con flores diminutas, montículo de entrada del hormiguero al centro y la **Gerenta** con casco saludando.
- **Título pixel:** `"Vamos a ver cómo está tu negocio hoy"`.
- **Subtítulo moderno limpio:** `"Cuéntame a qué te dedicas y pega los enlaces que tengas. Mi equipo de hormiguitas hace el resto."`
- **Tarjeta moderna de inicio:** campo natural para describir el negocio y pegar enlaces + **ejemplos clicables de 1 toque** (*"Vendo pasteles para bodas"*, *"Vendo guitarras en línea"*, *"Hago consultoría"*, *"Impresión 3D"*).

### Escena 1 — Plática en la superficie (Conversación guiada, NO formulario)
- La superficie pixel se compacta arriba y sigue viva: la Gerenta asiente, toma notas en su portapapeles y saca su lupita mientras busca en internet.
- **Chat en tarjeta moderna:** burbujas de tú + **botones grandes de respuesta rápida** (`Sí tengo`, `No tengo todavía`, `No sé`) además de texto libre y carga de enlaces/fotos.
- **Tarjetas de verificación visual:** cuando encuentra un perfil o sitio público, muestra una tarjeta moderna con foto, nombre y enlace y pregunta: *"Encontré esto en internet, ¿es tu negocio?"* → `[Sí, es el mío]` `[No, es otro]`.

### Escena 2 — El Llamado del Equipo
- La Gerenta junto a la entrada: *"¡Buenísimo! Ya entendí tu negocio. Voy a ir llamando solo a las hormiguitas que sí necesitas hoy."*
- Una por una (cada `0.5s`): texto `"Llamando a la hormiguita de [área]…"` → nubecita **¡fum!** → aparece junto a la entrada con su accesorio y gesto característico.
- Las hormiguitas que no aplican aparecen en una nota discreta explicando por qué (con opción para activarlas si el usuario quiere).
- Botón grande: **`Bajar al hormiguero ↓`** (o transición automática suave).

### Escena 3 — Descenso y Excavación
- Paneo vertical suave bajo tierra: el cielo sube y desaparece, entran los **3 estratos de tierra** y el túnel principal.
- Cada hormiguita corre a su nivel y excava su ramal lateral (**¡pum!** con chispitas de tierra), desplegando una cámara por cada elemento detectado para ese negocio.

### Escena 4 — El Hormiguero Vivo (Trabajo en paralelo)
- Todas las hormiguitas trabajan **al mismo tiempo** en sus ramales.
- Las cámaras cambian en tiempo real: *Por revisar* → *Revisando* → *Semáforo* → *Construyendo* → *Esperando visto bueno* → *Listo*.
- El usuario puede interactuar con cualquier hormiguita mientras las demás siguen avanzando, y brincar de una a otra en 1 toque usando el **Dock**, tocando un túnel o siguiendo la **píldora guía de la Gerenta**.

### Escena 5 — Ficha Moderna de Cámara + Plática con la Hormiguita
Al abrir cualquier cámara o hormiguita, la tarjeta moderna siempre sigue la misma estructura simple de 4 bloques:
1. **Encabezado:** retrato pixel de la hormiguita + nombre del elemento + insignia de semáforo (forma + color + texto).
2. **Qué encontramos (con evidencia):** 1–2 frases en español claro + enlace o captura de fuente.
3. **Tu solución ya hecha (vista previa moderna, nítida e interactiva):**
   - *Marca:* logo en fondo claro, oscuro e ícono; paleta copiable; vista previa del manual PDF.
   - *Redes:* carrusel navegable de publicaciones con imagen, texto y hashtags; calendario Semana 1; guiones de video corto.
   - *Visibilidad:* ficha de Google lista, respuestas redactadas para cada reseña, QR descargable.
   - *Publicidad:* vista previa limpia de anuncios por plataforma + público y presupuesto sugeridos.
   - *Infraestructura:* vista previa interactiva real de la landing / catálogo / cotizador (ej. selector de pisos y tamaño de pastel) y botón de WhatsApp.
4. **Acciones claras (botones táctiles amplios):**
   - Propuestas/creativos: **`Me gusta ✓`** | **`Hazlo de nuevo ↻`** *(con campo opcional "¿qué le cambiamos?")* | **`Dejar para después`**
   - Entregable aprobado: **`Descárgalo`** o **`Conéctate y lo publicamos`** *(con leyenda visible: "Nada se publica sin tu confirmación final")*.
   - **Mini-chat integrado con esa hormiguita** abajo para pedirle ajustes o subirle fotos/precios del negocio que mejoren el entregable.

### Escena 6 — El Hormiguero Iluminado (Resumen Final)
Accesible en cualquier momento desde la barra superior y sugerida al terminar lo principal:
- Vista panorámica del hormiguero iluminado con celebración de las hormiguitas.
- **Calificación de `0 a 100`** (mostrando progreso *Antes → Ahora*) con desglose claro por hormiguita.
- **Orden de ataque** (`1, 2, 3` — qué conviene resolver primero).
- **Comparativa visual con 3 competidores** en tarjetas modernas limpias.
- **Alertas de riesgo** en caja coral con escudo (marca parecida, dominio/usuario ocupado, reseñas sin responder, datos inconsistentes).
- **Bloque aparte: "Esto lo ve un asesor de Punto Empresarios"** (estética azul neutra amigable, sin semáforo rojo, dejando claro qué corresponde a asesoría humana).
- Botones finales: **`Descargar todo mi paquete`** y **`Programar revisión mensual`**.

---

## 6. Tokens Visuales, Tipografía y Accesibilidad

### Paleta corta y cálida
- **Mundo Pixel Art (Superficie y Tierra):**
  - Cielo: `#CFEFFF` | Nubes: `#FFFFFF`
  - Pasto: `#6BCB5B` | Sombra pasto: `#4DA344` | Montículo: `#C48B56`
  - Tierra estrato 1: `#B87D4B` (túnel `#7A4E2D`)
  - Tierra estrato 2: `#9A6338` (túnel `#633C20`)
  - Tierra estrato 3: `#7B4B2A` (túnel `#4E2D16`)
  - Cámara iluminada: `#FFF8EE` | Cámara apagada: `#5B3820`
- **Tarjetas Modernas, Chat y Vistas Previas:**
  - Fondo tarjeta/panel: `#FFFDF9`
  - Fondo secundario suave: `#F7F2EA`
  - Bordes suaves: `#E6D5C3`
  - Texto principal: `#231F20` (contraste > 12:1)
  - Texto secundario: `#5C534E`
- **Semáforo accesible (color + forma + ícono):**
  - Verde `#16A34A` + círculo `✓`
  - Ámbar `#D97706` + triángulo `!`
  - Coral-Rojo `#DC2626` + octágono/escudo `✕`
  - Gris cálido `#94A3B8` + contorno punteado `…`

### Tipografía (Google Fonts, soporte completo de acentos y `ñ`)
- **Títulos principales, badges, puntajes `0–100` y nombres de hormiguitas:** `Pixelify Sans` (alternativa: `Silkscreen`).
- **Chat, tarjetas modernas, botones, fichas y vistas previas:** `Plus Jakarta Sans` (alternativa: `Nunito`).
- **Tamaños mínimos:** cuerpo `15px–16px`, botones táctiles de al menos `44×44px` en móvil.

### Accesibilidad y confort visual
- Animaciones cortas y suaves (`200–400ms` en transiciones, `4–6 fps` en loops pixel art).
- Soporte automático para `@media (prefers-reduced-motion: reduce)` + **botón visible "Modo tranquilo"** que detiene los loops y conserva poses expresivas e insignias claras.
- Semáforo y estados siempre distinguibles sin depender solo del color (forma + ícono + etiqueta corta).

---

## 7. Checklist de Verificación Visual
- [ ] Las 6 hormiguitas son reconocibles como hormigas en pixel art hecho en código y cada una se distingue por accesorio y color incluso en el Dock móvil.
- [ ] Siempre se ve físicamente qué está haciendo cada hormiguita activa en su túnel, sin spinners genéricos ni tecnicismos.
- [ ] Se puede trabajar con una hormiguita mientras otras avanzan en paralelo y cambiar entre ellas en 1 toque sin perder borradores ni sufrir cambios forzados de pantalla.
- [ ] El hormiguero es pixel art sencillo, pero el chat, las fichas y las vistas previas de entregables son tarjetas modernas, nítidas y fáciles de entender.
- [ ] Funciona primero en celular (scroll vertical = profundidad + Bottom Sheet + Dock) y se adapta a escritorio / panel de Deska (vista dividida 55% / 45%).
- [ ] Incluye botón **"Modo tranquilo"** sin movimiento y semáforo accesible con color + forma + ícono.
