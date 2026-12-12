# Carril F · avance
Actualizado: 21:33 (F5)

## F5 · 21:33 · nada cortado con "…"
- **Perfiles e historias con IA real** (Dulce Lupita): 6 s y 21 s, bien escritos y sin datos inventados; la portada
  ya dice "Pasteles de boda y eventos en Puebla" (no repite el nombre). El consejo para grabar se metía a hablar de
  teléfonos distintos y salía cortado con "…": ahora solo habla de cómo grabar (instrucción + filtro). `historias.ts`.
- **Ningún texto de F se corta con "…"** (se veía roto en lo que el dueño copia y en las imágenes): `recortarFrase`
  ahora se queda con frases completas y, si no, corta en palabra sin dejar nada colgando; el "…" solo queda para
  citar una reseña o un horario largo (`recortarConPuntos`). También en búsquedas y la tarjeta del QR.
  El nombre del negocio nunca se corta ("Somos Pastelería y Repostería Fina Doña Chela de Puebla" sale entero: la
  plantilla achica la letra) y un producto largo se corta en un punto natural ("Pastel de tres leches con fresas
  naturales…" → "Pastel de tres leches", `cortarNatural` en `negocio.ts`). Si la IA se pasa en lo grande de la
  imagen, va el armado por código en vez de cortarlo.
- Prueba nueva: las 12 constructoras con un negocio de nombre y descripción muy largos, sin ningún "…"
  (`segunda-vuelta.test.ts`). Tipos limpios y 30/30 pruebas en verde.

## F5 · 21:25 · corrida con IA real
- **Semana 1, ficha, reseñas, QR, búsquedas y anuncios con IA real** en Dulce Lupita (muchos datos) y Bici Clínica
  (nada en internet). Todas por debajo de 90 s: semana 1 56 s y 35 s; las demás de 3 a 12 s. Costo de las dos
  corridas ≈ US$0.45. Registro: `tmp/F2/ia-dulce.log`, `tmp/F2/ia-bici.log`; vistas en `tmp/F2/<negocio>/*.json`.
- Revisé cada texto contra los datos: todo lo que cita la IA está en los datos (XV años, "por docena", el pastel de
  Ana y Luis y los cupcakes de vainilla salen de sus publicaciones de Instagram). Sin ficha (Bici): ficha "lista para
  crear" con pendientes, respuestas modelo dichas como modelo, sin QR, y el anuncio de Google avisa que falta a dónde
  llegará la gente. Las imágenes de las dos semanas se ven bien.
- Lo único raro: la IA escribió "la clienta" (QR) y "tranquilo" (semana 1). Agregué a `REGLAS_COMUNES_F`
  (`comun.ts`) la regla de hablar de sus clientes sin marcar género.
- Contestado en pedidos el aviso de C2 de las 21:24 (`confirmadaPor` "el dueño dijo que es suya" ya pasa el filtro).
- Tipos limpios y 29/29 pruebas en verde con todo lo de arriba.

## F5 · 21:19
**Hecho desde las 20:58** (tipos limpios; 5 archivos de prueba, 29/29 en verde antes del último cambio de
`ficha.ts`, y Google 13/13 después):
- **Revisé con mis ojos** las imágenes de Bici Clínica, Dulce Lupita y Tamales (semana 1, "Así se verá tu perfil",
  historias, anuncios, portada, foto de perfil, QR y tarjeta). Se ven bien y con la marca. Lo que no estaba bien:
  - La **portada** repetía el nombre (la plantilla de E ya lo pone arriba). Ahora el título dice qué hace y dónde
    ("Arreglo de bicicletas en Puebla"); sin nombre invita a pedir ("Haz tu pedido por mensaje"). `perfiles.ts`.
  - Sin nombre, la bio de "Así se verá tu perfil" decía solo "Mándanos mensaje": ahora "Haz tu pedido por mensaje"
    (`invitacionCorta` en `negocio.ts`).
  - "Arreglo de bicicletas" salía **"arreglo de de bicicletas"** (el sustantivo se tomaba como verbo; igual "Diseño
    de…"): `unirPrefijo` en `negocio.ts`.
- **H-45** (anuncio de Google cortado con "…"): frases que caben tal cual (30/90); nunca "…" en anuncios
  (`ajustarSinCorte`, `primeraQueQuepa` en `seguro.ts`; `publicidad/anuncios.ts`).
- **Notas de B3 (Inspectora real):** el domingo ya no promete contenido a nombre del dueño; hashtags naturales
  (`#PastelesDeBoda`, no `#PastelesBodaEventos`: `hashtagNatural`); ficha de Google: el nombre es el que dio el
  dueño (si su ficha dice otro, se le dice cuál dejar), teléfono marcado como WhatsApp, con otro número en su ficha
  va principal + adicional y se le pregunta cuál quiere (ya no se da por malo), y el paso de pegar nombra nombre y
  teléfono. `google/ficha.ts`.
- Contestados en `docs/pedidos.md`: H-26, H-45 y las dos notas de B3.
- Pruebas nuevas en `server/entregables/redes/segunda-vuelta.test.ts` (portada, hashtags, H-45, "arreglo de de").

**Sigue:** corrida con IA real de las imprescindibles en 2 negocios (semana 1, ficha, reseñas, QR, búsquedas,
anuncios) y afinar instrucciones; volver a leer hallazgos y pedidos hacia las 21:45.

## F5 · 20:58
**Al retomar:** lo que dejó F4 compilaba y pasaba (tipos limpios, 20/20 pruebas). Ya estaba en el commit 4c14b46.

**Hecho:**
- **GRAVE · ficha de Google ajena** (`[coordinador → F] 20:31`). Filtro nuevo `server/entregables/redes/fichaPropia.ts`,
  aplicado a las 12 constructoras con `conDatosSeguros` (en `negocio.ts`; los 3 `index.ts` lo usan, mismos nombres
  exportados). La ficha leída solo cuenta como suya si: es captura del dueño · coincide con un activo `google_maps`
  confirmado o con un enlace de Maps que el dueño escribió · se leyó por enlace (sin `busqueda`) · trae
  `confirmadaPor` (C2) con teléfono/página/enlace · o coincide por teléfono (WhatsApp, lo que él escribió, su página o
  sus redes; **`perfil.telefono` no cuenta**: pudo copiarse de esa misma ficha) o por página. Si no, la constructora
  trabaja sin `lecturas.google`, sin la dirección, teléfono y horario que la revisión copió de ella al perfil, y sin
  los hallazgos que la citan; la ficha queda en `lecturas.googleSinConfirmar` solo para preguntarle al dueño.
  - `qr_resenas` sin ficha confirmada: **no hay QR** (ni a la ficha parecida ni a una búsqueda de su nombre). Sale
    "Tu mensaje para pedir reseñas": mensaje con el marcador `[tu enlace para pedir reseñas]`, pasos para sacar su
    enlace de "Pedir opiniones" y pregunta para que lo pegue; con su enlace (en su plática) el QR sale solo.
  - `ficha_google`: "Tu ficha de Google, lista para crear" (nunca "reclámala" ni "tu ficha existe" sin confirmar);
    menciona la ficha parecida (nombre y zona, nunca su calle) y pregunta si es suya.
  - `respuestas_resenas`: sin reseñas de su ficha confirmada → "Respuestas modelo para tus reseñas", dicho así.
  - Prueba: `npx vitest run server/entregables/google/ficha-ajena.test.ts` (6 casos; comprobé que sin el filtro sí
    salen el lugar ajeno, el "reclámala" y la calle ajena).
- **H-40** (`ofertaBreve` dejaba "Pasteles de tres leches y"): `sinPalabraColgante` en `seguro.ts`, usado por
  `ofertaBreve` y `recortarFrase` (semana 1, anuncios, perfiles).
- **H-33 (lo de F):** `haceCuantoTiempo` en `comun.ts`: "más de 3 años y medio" en vez de "más de un año" o "44 meses".
- **H-02:** confirmado arreglado (la frase cruda ya no sale ni sin giro).

**Pendiente (en este orden):** revisar H-26 y H-37 con el código de hoy en los 3 negocios del arnés; mirar con mis
ojos las imágenes de semana 1, anuncios y tarjeta QR; corrida con IA real de las constructoras imprescindibles.

## Segunda vuelta (F2) · en curso
- Lo que quedó a medias (`tieneNombre` en `DatosBase`) ya compila; tipos sin errores y 18/18 pruebas en verde.
- **H-26 (negocio sin nombre):** las 12 constructoras van envueltas con `conNombreSeguro` en los `index.ts`
  (mismos nombres exportados). Sin nombre trabajan con el provisional (lo que vende, p. ej. «Tamales ricos») y
  nunca dicen "Tu negocio" ni "Somos Tu negocio". La semana 1 dice "Mucho gusto", la ficha de Google deja el
  nombre como pendiente (no copiable) y lo pide, búsquedas no propone buscar el nombre, correcciones no compara un
  nombre que no existe, a la IA se le dice "todavía no tiene nombre" (`construirResumenDatos`). Aviso suave en
  semana 1, perfiles, usuario, historias, QR, asistentes y anuncios.
- `usuario_sugerido` ya no truena si la IA falla (usa `generarConRespaldo`).
- Semana 1, martes sin foto: `foto_marco` (arte del giro de E2) en vez de `fecha_horario` vacío.
- Categoría de Google para tamales, heladería, pizzería, mariscos, antojitos.
- Arnés: `npx tsx server/entregables/redes/demo-negocios.ts --negocio=tamales` (nuevo caso sin nombre).

## Ya funciona

Las **12 constructoras** del carril F están terminadas, probadas e integradas (7 P0 + 5 P1), exportadas con sus nombres exactos y conectadas al motor real de plantillas del carril E (`motorPlantillas` de `server/render`) y a las firmas/lecturas ampliadas del carril C (`revisarUsuario`, `LecturaFichaAmplia`, `LecturaPerfilAmplia`, `LecturaPaginaAmplia`):

### Redes sociales (`server/entregables/redes/index.ts` → `CONSTRUCTORAS_REDES`)
- **`recomendacion_redes` (P0):** recomienda de 1 a 4 redes según giro, tipo de negocio y cliente (`docs/plan.md` §5), explica qué hacer con las redes que ya tiene y cuáles dejar fuera. Vista `tabla` + `texto`, `recomendacion-redes.txt` y miniatura PNG.
- **`semana1` (P0, imprescindible):** calendario de 7 días arrancando siempre el lunes siguiente + 7 publicaciones listas (imagen de marca 1080×1080, texto en español de México de tú, 3–6 hashtags CamelCase locales/de giro, llamado claro). Resuelve `redes.contenido` y `redes.frecuencia`. Prioriza fotos reales del dueño (`perfil.fotos` / publicaciones leídas), luego `motorPlantillas.arteDe(giro)` (con `aviso` de ambientación), luego plantilla tipográfica. Mapea cada enfoque a la plantilla de E (`foto_franja`, `foto_marco`, `cita`, `tip`, `promocion`, `tipografia`). Incluye 7 imágenes + `semana-1-textos.txt` + miniatura, `salidas.conectar: 'pronto'` y pregunta no bloqueante para subir fotos reales. Solo cita reseñas reales cuando existen en `ctx.lecturas.google.resenas`.
- **`perfiles_redes` (P1):** biografías dentro del límite real de cada red (Instagram ≤ 150, TikTok ≤ 80, Facebook/WhatsApp/LinkedIn ≤ 255), nombre visible, categoría, enlace confirmado, foto de perfil cuadrada (reutiliza `kit.logo.iconoId`/`colorId` si Marca ya generó logo) y portada horizontal 1640×624.
- **`usuario_sugerido` (P1):** propone 1 usuario principal parejo + 2–3 alternativas limpias (sin puntos para compatibilidad entre redes) y consulta `revisarUsuario` (`server/herramientas/usuario.ts`, carril C) en paralelo con tope de 35 s para Apify. Nunca asegura "libre" con certeza.
- **`historias_guiones` (P1):** 3 historias verticales 1080×1920 con marca y sticker sugerido + 2 guiones de video corto (bloques `guion`) fáciles de grabar con celular + `historias-y-guiones.txt`.

### Visibilidad / Google (`server/entregables/google/index.ts` → `CONSTRUCTORAS_GOOGLE`)
- **`ficha_google` (P0, imprescindible):** nombre real sin relleno, categoría principal y secundarias, descripción estrictamente ≤ 750 caracteres, servicios confirmados y atributos. Teléfono, dirección y horario **solo si están confirmados** (si faltan, quedan pendientes con `copiable: false` y se piden en `preguntas`; si hay conflicto de teléfonos entre Google y WhatsApp o si la ficha aparece `sinReclamar`, se avisa). Pasos adaptados a si ya tiene ficha o la creará desde cero. `salidas.conectar: 'pronto'`.
- **`respuestas_resenas` (P0, imprescindible):** responde a **cada reseña real** de `ctx.lecturas.google.resenas` (incluidas reseñas de solo estrellas `texto: ''` de Apify), ordenando primero las no respondidas y priorizando las de menor calificación. Tono cálido y concreto; en malas reseñas agradece, asume sin pelear y ofrece seguimiento sin inventar descuentos. Sin reseñas leídas jamás inventa: explica cómo conseguir las primeras 5 y remite al QR.
- **`qr_resenas` (P0, imprescindible):** genera código QR real (`qrcode`, alto contraste) apuntando a `https://search.google.com/local/writereview?placeid=…` si hay `placeId` (o `sitio.enlaceResenas` del carril C, o ficha confirmada de Maps; sin ficha usa enlace temporal de búsqueda con aviso honesto sin inventar `placeId`), mensaje listo para WhatsApp, **tarjeta imprimible con marca en PNG (1080×1350)** y **PDF tamaño carta listo para imprimir con guías de corte (`pdf-lib`)**.
- **`tabla_correcciones` (P0):** compara datos reales leídos entre Google Maps, perfiles de redes (incluidos `telefono`/`direccion` de `LecturaPerfilAmplia`), página web (incluido `datosNegocio` de `LecturaPaginaAmplia`) y perfil del negocio. Detecta conflictos reales sin inventar datos; con `lecturas: {}` entrega una hoja base oficial.
- **`busquedas_objetivo` (P0):** 5–8 búsquedas realistas en español de México, estado basado solo en hallazgos (sin posiciones ni cifras inventadas), qué texto usar y dónde, cero tecnicismos.
- **`texto_asistentes` (P1):** resumen "Quién eres" copiable + 5–6 preguntas frecuentes reales basadas únicamente en datos confirmados (sin inventar precios ni horarios).

### Publicidad (`server/entregables/publicidad/index.ts` → `CONSTRUCTORAS_PUBLICIDAD`)
- **`anuncios` (P1, versión reducida):** 2–3 anuncios listos por plataforma con imagen de marca, titular, texto, botón, público en español llano y presupuesto modesto sugerido en MXN, con `aviso` explícito de que nada se paga ni se lanza solo.

### Verificación completada
- **Tipos:** `npm run tipos:carril -- server/entregables/redes server/entregables/google server/entregables/publicidad` → **0 errores**.
- **Pruebas unitarias:** `npx vitest run server/entregables/redes server/entregables/google server/entregables/publicidad` → **3 archivos, 18/18 pruebas en verde** (cubre P0 + P1, negocio vacío sin lecturas ni reseñas, fotos reales del dueño, reseñas de solo estrellas, `placeId`, firmas binarias PNG/PDF, límites de biografía/descripción, cero tecnicismos y "Hazlo de nuevo").
- **Arnés + inspección visual:** corridos `redes/demo.ts`, `google/demo.ts` y `publicidad/demo.ts` (Dulce Lupita + negocios vacíos Café Nube y Taller Bravo en `tmp/F/` y `tmp/F-vacio/`). Inspeccionadas todas las imágenes clave (publicaciones, cita de reseña, foto de perfil, portada, historia vertical, anuncio, tarjeta QR PNG y PDF de Dulce Lupita y Café Nube, miniaturas) y abiertas `semana1.html` y `qr_resenas.html` en el navegador de Deska (`preview_open` / `preview_snapshot` en puerto 8788, 200 OK y 0 errores de consola).

### Cómo probar en una línea
- Demos del arnés: `npx tsx server/entregables/redes/demo.ts`, `npx tsx server/entregables/google/demo.ts`, `npx tsx server/entregables/publicidad/demo.ts`
- Pruebas unitarias: `npx vitest run server/entregables/redes server/entregables/google server/entregables/publicidad`
- Revisión de tipos: `npm run tipos:carril -- server/entregables/redes server/entregables/google server/entregables/publicidad`

## En proceso
- Ninguno: P0 y P1 completos y verificados en modo simulado.

## Falta / bloqueado
- **Corrida con IA real (`--env-file=.env.local`):** `ANTHROPIC_API_KEY` sigue vacía en `.env.local`. En cuanto se cargue la llave, las 12 constructoras corren con Claude Opus 5.5 (`rol: 'constructora'`) sin tocar código: solo correr los 3 `demo.ts` con `--env-file=.env.local`.

## Decisiones
- **Integración con `server/render` (carril E) + respaldo + cola sin bloqueo:** `server/entregables/redes/imagenes.ts` usa `motorPlantillas` (`componer`, `arteDe`, `generarFoto`, `svgAPng`) con respaldo automático en `satori + @resvg/resvg-wasm` y serializa los renders WASM con un `setTimeout(0)` entre imágenes para no bloquear el ciclo de eventos de Node/Vitest/HTTP.
- **Formato de salida de imágenes:** `jpeg` cuando lleva foto/arte de ambientación (más ligero para el ZIP) y `png` en composiciones tipográficas, QR, tarjeta imprimible y miniaturas.
- **Reutilización entre entregables (`ctx.otros`):**
  - `semana1`, `perfiles_redes`, `historias_guiones` y `usuario_sugerido` reutilizan las redes elegidas en `recomendacion_redes` si ya existe en `ctx.otros`.
  - `ficha_google`, `perfiles_redes`, `tabla_correcciones`, `texto_asistentes` y `anuncios` toman `publicadoUrl` de `landing` o `liga_unica` si ya existen.
  - `perfiles_redes` reutiliza `kit.logo.iconoId` o `colorId` como foto de perfil cuando Marca ya generó el logo.
- **Campos ampliados del carril C:** `qr_resenas` aprovecha `sitio.enlaceResenas` y `sitio.mapas`; `ficha_google` detecta `google.sinReclamar`; `respuestas_resenas` maneja reseñas de solo estrellas (`texto: ''`); `tabla_correcciones` compara `telefono`/`direccion` de `LecturaPerfilAmplia` y `sitio.datosNegocio`.
- **Utilidades compartidas del carril F:** viven en `server/entregables/redes/comun.ts` y `server/entregables/redes/imagenes.ts`, importadas por `google/` y `publicidad/`.
