# Plan DeskANT · Fase 1 para el sábado 12 de diciembre, 9:00 am

## 0. Contexto

**Qué es.** DeskANT, de Punto Empresarios Club: un dueño de negocio que ya opera y no sabe de tecnología
da una frase y sus enlaces; un equipo de agentes (hormiguitas) mapea su presencia digital con semáforo y
**resuelve** lo que falta con entregables hechos. Se vive como un hormiguero en pixel art.

**Por qué este plan.** El repo está vacío y la entrega es **mañana sábado 9:00 am** (hoy viernes, ~14:00:
quedan ~19 horas, ~16 de construcción). Hay que construir de cero, en paralelo y con línea de corte clara.

**La parte visual ya la definiste tú.** `deskant-instrucciones-visuales.md` (en la carpeta del proyecto) es
la especificación de la interfaz. Este plan no la redefine: se centra en todo lo demás y en lo que el
servidor debe entregarle a esa interfaz (§6).

**Decisiones que ya tomaste**

| Tema | Decisión |
| --- | --- |
| Entrega | Sábado 12 dic, 9:00 am. Web **y** panel de Deska obligatorios. |
| Panel | Basta con que cargue en Deska como carpeta. Nombre: **DeskANT** si pasa el validador; si no, **HormigIA**. |
| Soluciones imprescindibles | Landing publicada · Semana 1 de redes · Kit de marca · Google y reseñas. |
| IA | API de Anthropic. Calidad por encima del costo. Opus 5.5 al frente y como juez; Sonnet 5.5 para leer. |
| Cómo corren los agentes | Lo decido yo: lo más efectivo y que funcione sin ti. |
| Imágenes | Plantillas + fotos reales + fotos con IA. |
| Costos | Lo único de pago es la API de Claude. Todo lo demás, gratis. |
| Construcción | Al arrancar, 5 o más carriles en paralelo. |
| Pruebas y video | Tú pasas los negocios, tú pruebas y tú grabas el video. |

**Lo que encontré y condiciona el diseño**

- **Panel de Deska** = página estática en un marco aislado: sin CDNs ni Google Fonts remotas, sin
  `localStorage`/`indexedDB`/cookies, sin iframes propios, sin `eval` ni WebAssembly; enlaces solo con
  `deska.openUrl`, descargas solo con `deska.files.save`, red solo a hosts declarados en `network` (https,
  con `Access-Control-Allow-Origin: *`). Un panel con `network` no puede declarar `agent`. Deska rechaza
  nombres que se lean como "Deska".
- **Fotos con IA y Antigravity:** Antigravity genera imágenes dentro de tus sesiones de desarrollo, pero la
  web publicada no puede llamarlo cuando un dueño la usa. Gemini por API no tiene capa gratuita de imágenes.
  Solución en §1 (paquete de arte + generador gratuito + interruptor).
- **Planes previos:** T-1 (conectar la carpeta al repo `deskathon-business`, público) queda absorbido aquí.
- **Entorno:** Node 20, git y despliegue en Vercel.

**Aviso honesto.** El alcance es muy grande para ~16 horas. Se logra solo con carriles paralelos, contrato
congelado y recorte por prioridad. Si a las 21:30 no hay revisión real de punta a punta, recorto todo P1.

**Lo que agregaste al aprobar por chat (viernes 14:05)**

- Abrir **mínimo 5 agentes** en paralelo, todos con **Opus 5.5 a esfuerzo máximo**, cada uno en una
  **cuenta distinta**, para gastar de todas tus cuentas (detalle en §7).
- Tu documento visual va dentro del repo y en el encargo de cada carril de interfaz.
- Todo se sube y se organiza en `github.com/ivangomeznegocios-hub/deskathon-business`.

---

## 1. Arquitectura recomendada (con alternativas)

```
Celular / navegador ─┐                                  ┌─ Gerenta (Opus 5.5)
                     ├─ una sola interfaz estática ─────┤─ Hormiguitas que revisan (Sonnet 5.5)
Panel de Deska ──────┘  (React + adaptador web/Deska)   │─ Constructoras (Opus 5.5) + Inspectora (Opus 5.5)
        │ HTTPS + CORS *, sondeo de eventos             │─ Herramientas: búsqueda y lectura web, Apify,
        ▼                                               │   PageSpeed, RDAP/DNS, visión de capturas,
  API en Vercel (funciones ≤ 300 s) ────────────────────┤   render PNG / PDF / SVG / QR
        │                                               └─ Postgres (Neon): datos, archivos y eventos
        └─ Públicos:  /s/<negocio> landing   /l/<negocio> liga única   /f/<id> archivos
```

| Capa | Recomendado | Por qué | Alternativa |
| --- | --- | --- | --- |
| Interfaz | React 19 + Vite + TypeScript, según tu documento visual. Dos salidas del mismo código: `web/dist` y `panel/`. | Estático, sin `eval`, cabe en el panel; todos los agentes lo dominan. | Preact (más ligero); Canvas puro (menos accesible). |
| Adaptador | `web/src/plataforma/`: guardar estado, abrir enlace, guardar archivo, copiar, incrustar landing, visibilidad. | Una sola base para web y Deska; el resto del código no sabe dónde corre. | Dos apps separadas (doble trabajo). |
| Servidor | Funciones de Vercel (Hono, Node), `maxDuration` 300 s. Cada trabajo es una invocación que arranca **en el servidor**. | Gratis, ya lo usas, sitios siempre despiertos. Sigue aunque el dueño cierre el navegador. | Servidor Node siempre encendido (Railway/Fly, ~US$5/mes) si los 300 s estorban. |
| Tiempo real | Sondeo cada 1–2 s de `/eventos?desde=n`. | Lo más robusto dentro del marco aislado de Deska. | SSE / WebSocket (no garantizados en el panel). |
| Agentes | Ciclo propio con la API de mensajes de Claude: SDK oficial `@anthropic-ai/sdk`, *tool runner*, `web_search` y `web_fetch` de Anthropic, salidas estructuradas. Todo detrás de `server/ia/`. | Menos piezas nuevas en 16 h; el servidor existe de todos modos (landing, renders, panel). | **Managed Agents** (ver nota). |
| Datos | Postgres en Neon (integración de Vercel, gratis). Archivos en tabla `archivo` servidos por `/f/…` con caché larga. | Un solo recurso que crear y **un solo host** para `network` del panel. | Vercel Blob o R2 para archivos; Supabase. |
| Lectura de redes y Maps | Apify (capa gratis: US$5/mes, sin tarjeta) + captura del dueño leída con visión. | Único camino gratis para leer seguidores, fechas y reseñas con sus respuestas. | Google Places (pide tarjeta: descartado). |
| Imágenes | 1) Plantillas de marca por código (satori + resvg) con fotos reales. 2) Ilustraciones vectoriales de Claude. 3) Paquete de arte generado con Antigravity durante la construcción. 4) Fotos con IA en vivo con generador gratuito, detrás del interruptor `IMAGENES_IA`. | Cumple "solo se paga Claude" y siempre hay respaldo. | `IMAGENES_IA=gemini` si un día activas facturación (centavos por imagen). |
| Documentos | PDF con `pdf-lib`; logo SVG con texto convertido a trazos (`opentype.js`); QR con `qrcode`; ZIP en el navegador (`fflate`). | Todo JavaScript puro, corre en Vercel y en el panel. | Chromium sin cabeza (pesado). |

**Nota sobre Managed Agents.** Es la opción en que Anthropic hospeda el ciclo del agente y el contenedor
donde corren sus herramientas. Está en beta, cobra tiempo de sesión además de los tokens y guarda el
historial de cada sesión hasta que se borra. Trae programación por calendario, memoria y bóvedas de
credenciales, justo lo que piden la revisión mensual y "Conéctate". No lo uso en Fase 1 porque obliga a
puentear sesiones largas con funciones de 300 s y un navegador, y eso es riesgo puro a 16 horas. Queda como
Fase 3; las instrucciones y herramientas de las hormiguitas se reutilizan tal cual.

**Modelos por rol** (configurables en `server/ia/modelos.ts`)

| Rol | Modelo | Ajuste |
| --- | --- | --- |
| Gerenta (plática y decisiones) | `claude-opus-5-5` | Esfuerzo bajo-medio y modo rápido para que conteste ágil. |
| Hormiguitas que revisan (leer web) | `claude-sonnet-5-5` | Esfuerzo medio, tope de pasos y de búsquedas. |
| Constructoras y mini-chat de cada hormiguita | `claude-opus-5-5` | Esfuerzo alto al construir, bajo al platicar. Salida estructurada. |
| Inspectora (decide si quedó bien) | `claude-opus-5-5` | Esfuerzo alto, rúbrica por entregable, una vuelta de corrección. |
| Frases de avance y clasificaciones chicas | `claude-haiku-5-5` | — |

Costo estimado grueso: US$4 a US$8 por negocio completo. Se mide en la primera corrida real.

**Candados de seguridad y costo**

- Ningún agente tiene herramienta para publicar o conectar: eso solo lo dispara el botón del dueño.
- `guardar_hallazgo` rechaza cualquier hallazgo sin evidencia (enlace o archivo del dueño).
- Lo leído en páginas web es dato, nunca instrucción.
- La landing se arma con plantillas y contenido escapado, no con HTML libre del modelo.
- Tope de pasos y búsquedas por trabajo, tope diario de negocios nuevos y límite de gasto en la consola.
- Sin cookies: cada negocio se abre con su liga privada (id secreto).

---

## 2. Modelo de datos (Postgres)

| Tabla | Campos clave | Notas |
| --- | --- | --- |
| `negocio` | id, token, nombre, frase, giro, tipo (`fisico`/`en_linea`/`mixto`), cliente (`personas`/`empresas`/`ambos`), ciudad, whatsapp, perfil (json), etapa, **puntaje_antes**, **puntaje_ahora**, desglose (json), guia (json) | `guia` = texto y destino de la píldora de la Gerenta. |
| `activo` | id, negocio_id, tipo (sitio, instagram, facebook, tiktok, google_maps, marketplace…), url, origen (`dueno`/`encontrado`), **confirmado** (`pendiente`/`si`/`no`), datos (json), fuente_url, leido_en | Solo se revisa lo confirmado como suyo. |
| `mensaje` | id, negocio_id, **hilo** (`gerenta` o clave de hormiga), rol, contenido (bloques de la API **sin editar**), visible (texto, botones, tarjetas) | Un hilo por hormiguita: memoria independiente. |
| `hormiga` | id, negocio_id, clave, activada, motivo, estado (`trabajando`/`te_necesita`/`listo_para_ver`/`termino`), progreso | Alimenta el dock. El dueño puede activar a mano una descartada. |
| `elemento` (cámara) | id, negocio_id, hormiga, clave del catálogo, estado, **semaforo**, porque, etiqueta, progreso, peso, orden_ataque | `etiqueta` = frase viva de 3 a 5 palabras. |
| `hallazgo` | id, elemento_id, resumen, detalle (json), semaforo | Uno o varios por elemento. |
| `evidencia` | id, hallazgo_id, tipo (`enlace`/`captura`/`dato_del_dueno`/`medicion`), url, cita, archivo_id, tomado_en | Obligatoria. |
| `entregable` | id, elemento_id, tipo, estado, version_actual, miniatura_id, salidas (`descargar`, `conectar`) | Estados: `pendiente`, `construyendo`, `en_revision`, `listo`, `aprobado`, `publicado`, `descartado`. |
| `entregable_version` | id, entregable_id, numero, contenido (json), archivos, nota_inspectora (json), comentario_dueno | "Hazlo de nuevo" crea otra versión. |
| `archivo` | id, negocio_id, nombre, mime, bytes, origen (`dueno`/`generado`/`leido`), fuente_url | Capturas, fotos, PNG, PDF, SVG. |
| `conexion` | id, negocio_id, plataforma, estado, alcance, referencia | Fase 1: solo `hosting_deskant`. Tokens de redes, en Fase 2. |
| `aprobacion` | id, negocio_id, entregable_version_id, accion (`me_gusta`/`hazlo_de_nuevo`/`publicar`/`conectar`/`omitir`/`despues`), comentario | Registro inmutable. Sin fila `publicar` no se publica. |
| `alerta` | id, negocio_id, tipo (marca_parecida, usuario_ocupado, dominio_ocupado, cuenta_ajena, resena_sin_responder, datos_distintos), texto, evidencia_id | — |
| `competidor` | id, negocio_id, nombre, url, datos (json), fuente_url | Tres por negocio. |
| `asesor_item` | id, negocio_id, tema, nota | Lista "Esto lo ve un asesor". |
| `trabajo` | id, negocio_id, tipo, hormiga, objetivo_id, estado, intentos, error, uso (tokens y costo) | Cola y reintentos. |
| `evento` | id (serial), negocio_id, tipo, datos (json) | Alimenta toda la interfaz. |

**Estados de cámara** (los de tu documento): `por_revisar` → `revisando` → `semaforo` → `construyendo` →
`esperando_visto_bueno` → `listo`, más `omitido`.

**Semáforo:** `verde` (bien) · `amarillo` (existe pero flojo) · `rojo` (falta o hay riesgo) · `gris` ("no
pude leerlo: necesito tu captura"). La forma y el ícono de cada uno los define tu documento.

---

## 3. Diseño de cada agente

**Reglas comunes (van en todas las instrucciones).** Español de México, de tú, sin tecnicismos. Solo
información pública o entregada por el dueño. Nunca inventar: sin fuente no hay hallazgo; se marca gris y se
pide captura. Cada hallazgo lleva evidencia y enlace. Nada se publica ni se conecta. Todo paso se puede
omitir o dejar para después, sin insistir. Mientras trabajan, dicen frases de 3 a 5 palabras.

**Herramientas compartidas**

| Herramienta | Qué hace |
| --- | --- |
| `web_search`, `web_fetch` | Búsqueda y lectura web (corren en Anthropic). |
| `leer_perfil` | Perfil público de Instagram, Facebook o TikTok por Apify: seguidores, publicaciones, fechas. |
| `leer_ficha_google` | Ficha de Maps y reseñas con sus respuestas, por Apify. |
| `ver_archivo` | Le pasa al modelo una captura o foto del dueño (visión). |
| `pedir_captura` | Pide al dueño una captura concreta y deja la cámara en gris. |
| `medir_pagina` | PageSpeed en celular más revisión propia (https, vista móvil, peso). |
| `revisar_dominio` | RDAP/DNS: ocupado o "parece libre", con fecha. |
| `revisar_usuario` | Mejor esfuerzo: `ocupado`, `parece_libre` o `no_pude_confirmar`. |
| `guardar_hallazgo`, `crear_alerta`, `decir_avance` | Semáforo con porqué y evidencias; alertas; etiqueta viva de la cámara. |

| Agente | Revisa (entradas) | Entrega (salidas) | Herramientas propias | Límites |
| --- | --- | --- | --- | --- |
| **1. Gerenta** | Frase, enlaces, respuestas y archivos del dueño. | Perfil del negocio, activos confirmados, qué hormiguitas y elementos, 3 competidores, alertas, lista con asesor, calificación 0–100 con desglose, orden de ataque, resumen. | `decirle_al_dueno` (mensaje, botones, tarjetas), `proponer_activo`, `guardar_dato`, `activar_hormiguitas`, `anotar_para_asesor`, `registrar_competidor` | Una pregunta por turno, máximo ~8. No revisa ramas. No promete lo fuera de alcance. |
| **2. Marca** | Nombre contra marcas conocidas, logo (visión), colores y tipografías, uso parejo entre plataformas, registro (pregunta). | 3 conceptos de logo y el elegido en color, blanco e ícono (SVG y PNG); paleta y tipografías; eslogan y descripciones; voz de marca; manual de una página en PDF; plantillas. | `componer_logo`, `componer_plantilla` | No confirma el IMPI: deja pasos y enlace, omitible. |
| **3. Redes** | Qué redes tiene, seguidores, frecuencia, última publicación, calidad, usuario parejo. Decide cuáles le convienen y por qué. | Perfiles listos (descripción, foto, portada, enlace), usuario sugerido, calendario de la semana 1, 7 publicaciones con imagen, texto y hashtags, historias y guiones. | `componer_plantilla`, `generar_imagen` | No abre cuentas. Publicar y programar: Fase 2. |
| **4. Visibilidad** | Ficha de Google, datos iguales en todos lados, reseñas, si aparece en Google y en asistentes de IA (prueba real del día). | Ficha lista para copiar, respuesta a cada reseña, QR para pedir reseñas, búsquedas objetivo. | `leer_ficha_google`, `hacer_qr` | No verifica la ficha. |
| **5. Publicidad** | Anuncios activos (bibliotecas públicas de anuncios; si no se leen, pregunta) y plataformas que convienen. | Anuncios con imagen y texto por plataforma, público y presupuesto sugeridos. Código de medición: Fase 2. | Reutiliza `componer_plantilla` | **P1, versión reducida.** No paga ni lanza. |
| **6. Infraestructura** | Página y cómo carga en celular, dominio, dónde vende, qué sistemas usa. | Landing publicada con cotizador, WhatsApp, mapa, redes, preguntas frecuentes y aviso de privacidad en borrador; liga única; QR; 3 dominios libres. | `medir_pagina`, `revisar_dominio`, `armar_landing` | ERP, integraciones, bot de WhatsApp y software a medida van con asesor. |
| **Inspectora** (interna, sin túnel) | Cada entregable y su vista previa (visión). | Aprobado o lista de correcciones según la rúbrica; una vuelta de corrección. | — | No habla con el dueño. |

**Mini-chat de cada hormiguita.** Cada una tiene su propio hilo en la ficha. Sirve para tres cosas: hacer
sus preguntas de construcción, recibir fotos o precios, y aplicar ajustes ("pruébalo en otro color"). Un
ajuste genera una nueva versión del entregable; las demás hormiguitas no se detienen.

**Cómo se construye un entregable.** Esquema fijo → Opus llena el contenido solo con datos confirmados →
render por código → Inspectora → `esperando_visto_bueno` → el dueño decide. Un precio nunca se inventa: si
el dueño no dio lista de precios, el cotizador arma una solicitud de cotización por WhatsApp, sin monto.

---

## 4. Guion de la plática de la Gerenta

**Apertura** (la tarjeta de inicio de tu documento ya trae frase y enlaces)

1. Dueño, en la tarjeta de inicio: "Vendo pasteles para bodas, se llama Dulce Lupita" + enlaces.
2. Gerenta: "¡Perfecto, buenísimo! Dame un momento, voy a buscarte en internet." Trabaja con frases reales:
   "Buscando 'Dulce Lupita pasteles'…".
3. Si no vinieron enlaces: "¿Tienes algo en internet que me puedas pasar? Redes, página, Google Maps, lo que
   sea." Botones: *No tengo nada todavía* · *Solo uso WhatsApp*.
4. Por cada cosa encontrada, tarjeta "Encontré esto en internet, ¿es tu negocio?" con foto, nombre y enlace.
   Botones: *Sí, es el mío* · *No, es otro*. Lo no confirmado no se usa.
5. Preguntas de lo que falte, una por turno y con botones.
6. Cierre: "¡Buenísimo! Ya entendí tu negocio. Voy a ir llamando solo a las hormiguitas que sí necesitas hoy."

**Lógica de preguntas.** Lista de datos por llenar, en este orden. Solo pregunta lo que no encontró sola y
que algún elemento necesita. "No sé" y "Después" siempre valen.

| Dato | Pregunta si… | Botones |
| --- | --- | --- |
| Dónde atiende y ciudad | no hay Maps confirmado | Local · A domicilio · Solo en línea |
| A quién le vende | no queda claro por el giro | Personas · Empresas · Ambos |
| Redes que usa | faltan enlaces de redes típicas de su giro | Por red: Sí tengo · No tengo todavía |
| Página | no se encontró | Sí tengo · No tengo todavía |
| Logo | no se encontró uno nítido | Subir logo · No tengo todavía |
| Marca registrada | siempre | Sí · No · No sé |
| WhatsApp de contacto | va a haber landing | Escribe el número |
| Quién tiene las contraseñas | hay cuentas confirmadas | Yo · Otra persona · No sé |

**Preguntas de construcción.** No van en la apertura: cada hormiguita las hace en su mini-chat.
Infraestructura pide lista de precios, fotos y qué tipos de producto hace antes de armar el cotizador.
Redes pregunta cómo imagina su marca (realista, ilustración, fotografía).

**Flujo IMPI (omitible, lo lleva Marca).** "¿Vendes más de $20,000 al mes?" Si sí: "¿Podrías destinar unos
$5,000 a registrar tu marca?" Si sí: "¿Te dejo los pasos ya o lo vemos después?" Si no: "Perfecto. Cuando tu
marca crezca conviene registrarla; aquí quedan los pasos y el enlace por si regresas." Y sigue.

**Píldora guía.** La calcula el servidor con reglas, sin IA, en cada cambio de estado: primero quien te
necesita, luego lo que ya está listo para ver, al final "Vamos a tu resumen".

**Tono.** Cálido y breve, sin regaños ni tecnicismos. Nunca más de una pregunta por mensaje. Si el dueño
menciona ventas, cobros o legal, lo anota para el asesor y no opina.

---

## 5. Cómo decide qué hormiguitas y qué elementos activar

**Paso 1, clasificar:** giro, tipo (físico, en línea, mixto), cliente (personas, empresas), qué tan visual
es lo que vende, y dónde vende hoy.

**Paso 2, hormiguitas.** La Gerenta decide y explica cada sí y cada no. El dueño puede activar a mano una
que no entró. Guía:

| Negocio | Redes recomendadas | Visibilidad | Infraestructura |
| --- | --- | --- | --- |
| Local a personas (pastelería, estética) | Instagram, Facebook, TikTok, WhatsApp Business | Completa | Landing con cotizador o menú y mapa |
| Producto en línea (guitarras) | Instagram, TikTok, YouTube, Facebook | Reducida: solo "apareces en Google e IA" | Landing con catálogo y compra directa |
| Servicio a empresas (consultoría) | LinkedIn, YouTube, WhatsApp Business | Solo si atiende una zona | Landing con casos y agenda |
| Maquila o manufactura | LinkedIn, Facebook, WhatsApp Business | Sí, si tiene planta | Landing de capacidades y cotizador por volumen |
| Hecho a pedido (impresión 3D) | Instagram, TikTok, Pinterest | Según tenga local | Landing con cotizador |
| Medio o noticias | X, Facebook, YouTube | No | Página |

Marca entra siempre. Redes: de 1 a 4, con el porqué; nunca "todas por crearlas". Publicidad entra solo si ya
hay dónde recibir clientes (página o red activa); si no, se explica "primero los cimientos".

**Paso 3, elementos (catálogo en `shared/catalogo.ts`).** Cada elemento declara cuándo aplica, cómo se
revisa, qué solución le toca, peso, impacto y esfuerzo. Si no se puede revisar ni resolver, no existe.

| Hormiga | Elemento (cámara) | Solución hecha | Prioridad |
| --- | --- | --- | --- |
| Marca | Nombre contra marcas conocidas | Alerta con explicación y enlace | P0 |
| Marca | Logo | Logo en 3 versiones | P0 |
| Marca | Colores y tipografías | Paleta y tipografías | P0 |
| Marca | Uso parejo en todos lados | Manual de una página (PDF) | P0 |
| Marca | Eslogan, descripciones y voz | Textos listos | P0 |
| Marca | Registro de marca | Pasos y enlace (omitible) | P0 |
| Marca | Plantillas de publicación e historia | Plantillas PNG | P1 |
| Redes | Redes que te convienen | Recomendación con porqué | P0 |
| Redes | Qué tan seguido publicas | Calendario de la semana 1 | P0 |
| Redes | Contenido | 7 publicaciones: imagen, texto, hashtags | P0 |
| Redes | Perfiles completos | Descripción, foto, portada y enlace | P1 |
| Redes | Mismo usuario en todas | Usuario sugerido y disponibilidad | P1 |
| Redes | Historias y video corto | 3 historias y 2 guiones | P1 |
| Visibilidad | Ficha de Google | Ficha lista para copiar | P0 |
| Visibilidad | Datos iguales en todos lados | Tabla de correcciones | P0 |
| Visibilidad | Reseñas | Respuesta a cada reseña | P0 |
| Visibilidad | Pedir reseñas | QR y mensaje | P0 |
| Visibilidad | Apareces en Google | Búsquedas objetivo | P0 |
| Visibilidad | Apareces en asistentes de IA | Texto y preguntas frecuentes para la landing | P1 |
| Infraestructura | Página y cómo carga en celular | Landing publicada | P0 |
| Infraestructura | Cotizador | Cotizador dentro de la landing | P0 |
| Infraestructura | Botón de WhatsApp | Integrado en landing | P0 |
| Infraestructura | Liga única para perfiles | Liga única | P1 |
| Infraestructura | Dominio | 3 dominios libres sugeridos | P1 |
| Publicidad | Anuncios activos y dónde conviene anunciarte | Anuncios listos con público y presupuesto | P1 |
| Infraestructura | Chat con IA, catálogo con QR, hojas de clientes | — | P2 |
| Publicidad | Medición | Código listo para pegar | P2 |

**Calificación (`server/puntaje.ts`, determinista).** Suma de peso × valor (verde 1, amarillo 0.5, rojo 0)
entre los elementos que aplican; los grises no cuentan y se listan como "falta revisar". **Antes** = al
terminar la revisión. **Ahora** = sube cada vez que el dueño aprueba, descarga o publica una solución.
**Orden de ataque:** alertas de riesgo primero, luego impacto entre esfuerzo.

---

## 6. Interfaz: tu documento manda

`deskant-instrucciones-visuales.md` es la especificación de la interfaz, tal cual: concepto, cuatro elementos
permanentes, elenco, animaciones, estados, escenas 0 a 6, paleta, tipografía y accesibilidad. Su checklist
(§7 de tu documento) es el criterio de aceptación de los carriles de interfaz. Aquí solo va lo que la hace
funcionar por dentro.

**Ajustes técnicos obligatorios (no cambian cómo se ve)**

| Tu documento pide | Cómo se cumple en web y en el panel |
| --- | --- |
| Pixelify Sans y Plus Jakarta Sans de Google Fonts | Las mismas fuentes, como archivos `.woff2` dentro del proyecto. El panel no puede cargarlas de Google. |
| Vista previa interactiva de la landing en la ficha | Web: marco con el borrador privado. Panel: `deska.embed.attach` (se prueba en Fase 0); respaldo: imagen + "Abrir vista previa". |
| Paleta copiable | Web: portapapeles del navegador. Panel: permiso `clipboard-write`; respaldo: texto seleccionable. |
| "Descárgalo" y "Descargar todo mi paquete" | Web: descarga normal. Panel: `deska.files.save`. El ZIP se arma en el navegador. |
| Enlaces a fuentes, WhatsApp, landing | Web: pestaña nueva. Panel: `deska.openUrl` (permiso `open-url`). |
| Vista dividida 55 % / 45 % en el panel | Tamaño inicial del panel 1100 × 720; por debajo de ~760 px de ancho cambia sola a la vista de celular. |
| Memoria independiente por hormiguita | Un hilo por hormiguita en el servidor; borradores locales con `deska.storage` o `localStorage`. |
| Modo tranquilo | Además, en Deska la animación y el sondeo se pausan cuando el panel se oculta. |

**Qué le entrega el servidor a cada pieza de tu interfaz**

| Pieza de tu documento | Dato o evento del contrato |
| --- | --- |
| Barra superior: nombre y puntaje vivo | `negocio.nombre`, `puntaje.actualizado` (antes, ahora, desglose) |
| Dock: estado de cada hormiguita | `hormiga.estado` (`trabajando`, `te_necesita`, `listo_para_ver`, `termino`) y `progreso` |
| Píldora guía de la Gerenta | `guia.actualizada` (texto, hormiga destino) |
| ¡fum! del llamado y nota de las que no entran | `hormiga.llamada`, `hormiga.descartada` (con motivo) y acción `activar` |
| ¡pum! de cada ramal y sus cámaras | `tunel.creado` (hormiga, lista de elementos) |
| Estados de cámara y micro-etiqueta | `camara.estado` (estado, semáforo, etiqueta, progreso) |
| Globito "¿Te gusta?" / "¡Listo!" | `camara.estado = esperando_visto_bueno`, `entregable.listo` |
| Miniatura real en la cámara encendida | `entregable.miniatura` (logo, mini web, calendario) |
| Ficha: qué encontramos y su fuente | `hallazgo` + `evidencia` |
| Ficha: vista previa y botones | `entregable_version` + acciones `me_gusta`, `hazlo_de_nuevo`, `despues`, `publicar` |
| Mini-chat con la hormiguita | Mensajes del hilo de esa hormiga |
| Resumen | `resumen.listo`: antes → ahora, orden de ataque, competidores, alertas, lista con asesor |

Los carriles de interfaz arrancan con **datos simulados** (un negocio de ejemplo grabado con estos mismos
eventos), así no esperan al servidor.

---

## 7. Plan por fases

### Fase 0 · Cimientos (hoy, ~1 hora desde que apruebes)

Primer commit con tu documento visual, esqueleto, contrato v1 y firmas de `server/ia/` con datos simulados.
**En cuanto el contrato está subido, abro los 7 carriles.** Las dos pruebas de riesgo ("hola" en Vercel y
"hola panel" cargado en Deska con su validador) las hago yo mientras ellos ya construyen. Las horas de abajo
se recorren si esto empieza tarde.

### Fase 1 · Entrega del sábado (15:30 → 06:30, ~15 h de reloj, ~75 h-agente)

| Carril | Qué construye | Cuenta (Opus 5.5 al máximo en todas) | h-agente |
| --- | --- | --- | --- |
| A1 Hormiguero pixel | Escena, sprites, animaciones y estados de tu documento (§1, §3, §4, escenas 0–4) | agente 1 | 11 |
| A2 Espacio de trabajo | Barra superior, dock, píldora guía, chat, fichas, vistas previas, resumen, disposición celular y dividida | agente 2 | 11 |
| B Gerenta y orquestación | `server/ia/`, plática, confirmación de identidad, activación, hilos por hormiga, trabajos, eventos, guía, calificación, resumen | agente 3 | 11 |
| C Revisión y lectores | Hormiguitas que revisan (Marca, Redes, Visibilidad, Infraestructura) y sus herramientas | agente 4 | 10 |
| D Landing | Bloques, cotizador, borrador privado, publicación con aprobación, liga única, QR, dominios | agente 5 | 9 |
| E Marca e imágenes | Logo, kit, manual PDF, motor de plantillas, paquete de arte, interruptor de IA | agente 6 | 10 |
| F Redes, Google y Publicidad | Semana 1, historias, guiones; ficha, respuestas a reseñas, QR, búsquedas; anuncios (P1) | agente 7 | 10 |
| G Panel y pruebas (yo) | Adaptador de plataforma, `panel.json`, validación, pruebas de punta a punta | coordinador | 3 |
| Coordinación (yo) | Contrato, integración, despliegues, revisión, corridas reales | coordinador | continuo |

Reglas: cada carril trabaja en su carpeta; `shared/contrato.ts` solo lo edito yo; solo B toca el SDK de
Anthropic y los demás llaman a `server/ia/`. Las tareas hijas comparten esta misma carpeta, así que **no
instalan dependencias ni hacen commits**: me piden lo que necesitan y yo integro, pruebo y subo a GitHub.

**Modelo y cuentas (tu indicación al aprobar).** Las 7 tareas hijas corren con `claude-opus-5-5` a esfuerzo
máximo, una por cuenta, para repartir el trabajo entre todas las cuentas disponibles. Un agente coordina.

- Si una cuenta de Antigravity no ofrece Opus 5.5, ese carril corre con el modelo más fuerte que tenga y te
  lo digo.
- Si una cuenta se queda sin sesión, muevo el carril a la que más plan tenga.
- Cuando un carril termina, su cuenta toma lo siguiente: pruebas, pulido o P1.

**Aprobar este plan autoriza usar esas cuentas y subir el código al repo público.**

**Puntos de control**

| Hora | Hito | Si no se cumple |
| --- | --- | --- |
| 17:30 | H1: plática real con la Gerenta en producción, hormiguero con datos simulados, panel cargando | Todos los carriles se detienen a integrar |
| 21:30 | H2: revisión real con semáforos y fuentes; landing publicada de verdad. **Ya puedes probar desde tu celular.** | Se recorta todo P1 |
| 01:30 | H3: las 4 soluciones imprescindibles con aprobar, rehacer y descargar | Se congela el alcance: solo P0 |
| 04:30 | H4: resumen completo, "Descargar todo", panel con el recorrido entero | Panel con recorrido mínimo |
| 06:30 | H5: congelado. Corridas con tus negocios, pulido, README | — |
| 06:30–09:00 | Tú pruebas, grabas y entregas; yo solo corrijo bloqueos | — |

**Línea de corte**

- **P0 (sin esto no hay entrega):** recorrido 0–6 en web y panel; Gerenta real; revisión con fuentes en 4
  ramas; los entregables P0 de §5; mini-chat por hormiguita; aprobar, rehacer y dejar para después;
  "Descárgalo" y "Descargar todo"; landing publicada con aprobación; calificación antes → ahora, orden de
  ataque y lista con asesor.
- **P1:** Publicidad reducida, 3 competidores, alertas completas, liga única, dominios, perfiles, historias
  y guiones, plantillas, recordatorio mensual (.ics), fotos con IA en vivo.
- **P2:** chat con IA en la landing, catálogo con QR, hojas de clientes, código de medición, enviar el panel
  a revisión del Marketplace.

**Riesgos**

| Riesgo | Mitigación |
| --- | --- |
| No alcanza el tiempo | Carriles paralelos, contrato congelado, puntos de control, línea de corte |
| Redes y Maps bloquean la lectura | Apify gratis, captura con visión, y semáforo gris antes que inventar |
| Tope de 300 s por función | Trabajos chicos y encadenados, tope de pasos, reintento por elemento |
| Cuenta nueva de Anthropic con límites bajos | Revisar límites en Fase 0, cargar saldo, máximo 2–3 trabajos a la vez, reintentos |
| El panel rechaza nombre, permiso o vista previa | "Hola panel" validado en la primera hora; nombre HormigIA y respaldos de §6 |
| Entregables flojos | Plantillas por código, Inspectora con rúbrica, "Hazlo de nuevo" |
| Abuso de la web pública (gasta tu saldo) | Tope diario de negocios, tope por trabajo, límite de gasto en la consola |
| Publicar algo de un tercero | Confirmación "¿es tu negocio?" y aprobación antes de publicar |
| Generador gratuito de imágenes falla | Respaldo automático a plantillas, fotos reales y paquete de arte |
| Agentes se pisan | Carpeta por carril; el contrato solo lo edita el coordinador |
| Vercel gratis es de uso no comercial | Vale para el hackathon; al lanzar, plan Pro u otro servidor |

**Criterio de terminado de la Fase 1**

1. Desde un celular, con un negocio real, se llega de la escena 0 al resumen sin ayuda y sin errores.
2. El mismo recorrido funciona como panel cargado en Deska.
3. Todo hallazgo abre su fuente; ninguno existe sin evidencia.
4. Los 4 entregables imprescindibles se generan, se previsualizan, se aprueban o rehacen, y se descargan.
5. La landing queda viva en `/s/<negocio>` solo después de aprobar, con WhatsApp y cotizador funcionando.
6. La calificación sube al aprobar, y el orden de ataque y la lista con asesor aparecen.
7. Se cumple el checklist de verificación de tu documento visual.
8. `npm run verificar` pasa, incluido el validador de paneles de Deska.

### Fase 2 · Producto usable (semana del 14 dic, ~50 h-agente)

Publicidad completa con medición · "Conéctate" real con Meta y Google (requiere revisión de sus apps) ·
programar publicaciones · revisión mensual automática con comparación de calificación · acceso con liga al
correo · dominio propio para landings · chat con IA, catálogo y hojas · panel publicado en el Marketplace.

### Fase 3 · Escala

Migrar las hormiguitas a Managed Agents (calendario, memoria, bóvedas) · tablero para asesores de Punto
Empresarios · planes y cobro · analítica.

---

## 8. Tareas para empezar hoy (en orden)

**Tú (unos 40 minutos)**

1. Aprobar este plan.
2. Anthropic: entrar a console.anthropic.com, cargar saldo (sugiero US$100), poner un límite de gasto y
   crear una llave de API. No me la mandes por chat.
3. Vercel: importar el repo `deskathon-business` (te aviso en cuanto suba el primer commit), agregar la
   base de datos Neon desde *Storage*, y guardar `ANTHROPIC_API_KEY` y `APIFY_TOKEN` como variables.
4. Apify: crear cuenta gratis y copiar el token.
5. Confirmar en el navegador el inicio de sesión de Vercel cuando yo lo lance (trae las variables a tu máquina).
6. Pasarme 2 o 3 negocios reales (nombre, frase, enlaces, permiso para publicar su landing de prueba) y el
   WhatsApp o enlace del asesor.
7. Tener la app de Deska actualizada para cargar la carpeta del panel.

**Yo**

1. Carpeta conectada al repo: **hecho**. Sigue `.gitignore` que bloquea llaves y el primer commit con tu
   documento visual, subido a `main`.
2. Esqueleto y contrato: web y panel (Vite + React), API (Hono en Vercel), `shared/contrato.ts`,
   `shared/catalogo.ts`, `server/db/esquema.sql`, firmas de `server/ia/` con simulador, un negocio de
   ejemplo grabado como datos simulados, `AGENTS.md` (reglas entre carriles) y `docs/plan.md` (este plan).
3. Abrir los carriles A1–F como tareas hijas: Opus 5.5 al máximo, una por cuenta, cada una con encargo,
   carpeta propia y criterio de terminado. Los de interfaz llevan tu documento visual como especificación.
4. Riesgo primero, mientras ellos construyen: "hola" en Vercel y "hola panel" en Deska. En el panel pruebo
   nombre, llamada a la API, subir archivo, `deska.files.save`, `deska.openUrl`, `deska.embed` y fuentes
   empaquetadas.
5. Con el carril B, primera llamada real a Claude (con búsqueda web) en cuanto la llave esté en Vercel, y
   prueba del generador gratuito de imágenes.
6. Integrar, probar, desplegar y subir a GitHub en cada punto de control.

---

## 9. Lo que no se va a hacer

- Rediseñar lo visual: se implementa tu documento.
- El video: lo grabas tú.
- Publicar o programar en las redes del dueño. "Conéctate" a redes se ve como "muy pronto"; en Fase 1 solo
  se publica la landing en nuestro hosting.
- Abrir cuentas a nombre del dueño, verificar la ficha de Google, registrar la marca, pagar o lanzar anuncios.
- Ventas, canales de venta, cobros, facturación, atención, recompra, números, equipo y legal: solo la lista
  "Esto lo ve un asesor".
- ERP, integraciones, bot de WhatsApp activo y software a medida.
- Cuentas de usuario, pagos y varios usuarios por negocio.
- Servicios de pago distintos a la API de Claude.
- Leer datos privados, saltar bloqueos o entrar con sesión ajena.
- Recursos gráficos externos en la interfaz.
- Managed Agents, dominio propio, editor visual de landing, otros países o idiomas (fases siguientes).

---

## 10. Archivos críticos

```
deskathon-business/
├─ deskant-instrucciones-visuales.md   tu especificación de interfaz
├─ package.json · vercel.json · .gitignore · .env.example · README.md
├─ shared/
│   ├─ contrato.ts          tipos de datos, eventos y API (única fuente)
│   └─ catalogo.ts          elementos (cámaras) y reglas de activación
├─ web/
│   ├─ index.html
│   ├─ public/fonts/        Pixelify Sans y Plus Jakarta Sans en .woff2
│   └─ src/
│       ├─ plataforma/      adaptador web / Deska
│       ├─ hormiguero/      escena, túneles, cámaras, sprites, animaciones
│       ├─ barra/ · dock/ · guia/   los elementos permanentes
│       ├─ trabajo/         ficha, vista previa, mini-chat, hoja deslizable
│       ├─ platica/         chat de la Gerenta, botones rápidos, tarjetas de verificación
│       ├─ resumen/         calificación, orden de ataque, competidores, asesor
│       └─ estado/          cliente de la API, sondeo, datos simulados
├─ panel/                   panel.json, icon.svg, screenshots/ y la compilación
├─ api/[[...ruta]].ts       entrada de las funciones de Vercel
├─ server/
│   ├─ rutas/               negocios, mensajes, eventos, archivos, entregables, sitios públicos
│   ├─ ia/                  cliente, modelos por rol, correrAgente, generarEstructurado, juzgar
│   ├─ hormigas/            gerenta, marca, redes, visibilidad, publicidad, infraestructura, inspectora
│   ├─ herramientas/        apify, pagespeed, dominio, usuario, capturas, qr
│   ├─ entregables/         landing/, marca/, redes/, google/, publicidad/ (esquema, instrucciones, render, rúbrica)
│   ├─ render/              imagen (satori + resvg), pdf, logo, imagenIA
│   ├─ trabajos/            cola, arranque, reintentos, topes
│   ├─ guia.ts · puntaje.ts píldora guía; calificación y orden de ataque
│   └─ db/esquema.sql
└─ pruebas/                 recorrido de punta a punta, casos de negocio, validación del panel
```

**Qué se reutiliza.** El repo solo tiene tu documento visual, así que no hay código propio que reusar. Se
aprovecha: los pasos de T-1 para git; el repo `0xPasho/deska-panels-examples` (carpeta `starter/`,
`npm run validate`, `npm run preview`); y la skill `claude-api`, que el carril B debe cargar antes de
escribir código de la API.

---

## 11. Verificación

- **Automática:** `npm run verificar` = tipos + pruebas unitarias (calificación, catálogo, guía, rechazo de
  hallazgos sin evidencia) + compilación de web y panel + validador de Deska sobre `panel/`.
- **Recorrido simulado:** prueba de punta a punta con el negocio de ejemplo grabado, en 390 × 844 y en
  escritorio. Rápida y sin costo; corre en cada integración.
- **Recorrido real en producción:** con cada negocio que me pases, desde la URL pública. Reviso que cada
  cámara llegue a semáforo, que cada fuente abra, que los 4 entregables se generen, aprueben y descarguen,
  y que la landing responda en `/s/<negocio>` con WhatsApp y cotizador.
- **Panel:** cargar `panel/` en Deska y repetir el recorrido; revisar vista dividida y angosta, ocultar y
  mostrar, guardar archivo, abrir enlace y vista previa de la landing.
- **Interfaz:** los 6 puntos del checklist de tu documento visual, uno por uno.
- **Auditoría de verdad:** muestreo de 10 hallazgos contra su fuente; cero datos sin evidencia.
- **Costo:** el registro de `trabajo.uso` da tokens y dólares por negocio.
- **Tu prueba:** desde H2 (21:30) tienes URL para probar en tu celular; de 06:30 a 09:00, prueba final y video.
