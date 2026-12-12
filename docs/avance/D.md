# Carril D · avance
Actualizado: 23:03 (D4, retoma después del reinicio de las 20:22)

## Ya funciona

- **Constructora `landing` (P0)** en `server/entregables/landing/constructora.ts` (`CONSTRUCTORAS_LANDING.landing`): resuelve
  `infra.pagina`, `infra.cotizador` e `infra.whatsapp`. La IA llena un esquema Zod fijo (`EsquemaLandingIA`); nunca escribe HTML.
  Si la IA falla o no alcanza el tiempo, sale la versión armada con código y datos confirmados (con aviso suave).
- **`dibujarLanding(contenido, kit, negocio, { borrador })`** (`dibujar.ts`): HTML único, primero celular, 6 composiciones por giro,
  cotizador que arma el mensaje de WhatsApp (o "Copiar mi solicitud" si no hay WhatsApp), preguntas frecuentes, aviso de privacidad,
  datos estructurados, ícono de pestaña propio (H-18) y sin recursos de otros sitios.
- **Rutas públicas** (`server/rutas/publico.ts`): `/s/borrador/:id`, `/s/:slug`, `/l/borrador/:id`, `/l/:slug`, `/recursos/fuentes/:archivo`.
- **P1:** `liga_unica` (`liga-unica.ts`) y `dominios` (`dominios.ts`).
- **Caso GRAVE de producción (dirección ajena en la página) — arreglado de mi lado (20:50, afinado 21:05).** Módulo `ubicacion.ts`:
  - La ficha de Google solo cuenta como suya si es un activo confirmado, una captura del dueño, la revisión ya la confirmó
    (`confirmadaPor` con enlace, página, teléfono o captura: el mismo criterio que usan C2 y F5), la enlaza su propia página, o
    coincide por teléfono o por página con lo que él dio. Un nombre parecido no basta. De una ficha ajena no se usa nada.
  - Del perfil no se usa lo que se copió de una ficha ajena, ni lo que la revisión anotó como copiado de una ficha
    (`lecturas.origenPerfil`) si hoy esa ficha no está confirmada como suya.
  - La dirección se revisa contra la ciudad que dio el dueño (código postal, estado al final, ciudades grandes; "Col. Puebla"
    no engaña). Si la contradice: sin dirección ni mapa, aviso en la ficha y pregunta en su mini-chat
    (`pide: La dirección de tu negocio`, botones "No atiendo en un local" / "Después").
  - Candado para los textos de la IA (página y liga): fuera cualquier texto que afirme otra ciudad/estado, una calle o colonia
    sin dirección confirmada, "Visítanos" sin dirección, un teléfono o un horario no confirmados.
  - Páginas ya guardadas o publicadas se corrigen solas al volver a dibujarse (`sanearUbicacionLanding` en `dibujarLanding`;
    la liga única quita "Cómo llegar" si contradice la ciudad).
  - Prueba: `npx vitest run server/entregables/landing/ubicacion.test.ts` (13 pruebas, incluye el caso exacto de producción).
- **Hallazgos cerrados de mi lado (20:54–20:56):** H-41 (la publicada dice "Aviso de privacidad" a secas; la nota para el dueño
  solo en su vista previa), H-42 (QR: "Funciona en cuanto esté publicada"), H-09 (título de pestaña/portada sin "Vendo…"),
  H-37 (tamales sin textos de tacos), H-35, H-17, H-18 y H-26 confirmados. Pruebas en `hallazgos-noche.test.ts`.
- **21:00 · Revisión en navegador** (demo `--servir`, medido dentro de marcos de 320, 390, 600 y 1100 px): ninguna de las 18
  páginas y ligas se sale de lo ancho; en 1100 × 720 los botones de la portada quedan arriba del doblez en todos los casos.
  Agrandé el enlace "Google Maps" de las reseñas (medía 19 px de alto; ahora ~31 px para el dedo).
- **21:05–21:14 · Con IA real (Opus), 7 negocios:** Dulce Lupita 27.8 s / US$0.10 · ficha ajena 21.8 s / US$0.05 ·
  Bici Clínica 28.7 s / US$0.07 · Textiles Ordaz 29.4 s / US$0.07 · Cuerdas del Sur (tienda en línea con precios)
  30.1 s / US$0.10 · Norte Consultores (servicios a empresas) 27.6 s / US$0.07 · tamales sin nombre 25.7 s / US$0.06;
  cada liga única ~1.5 s / US$0.002–0.006. 21:26: «Hazlo de nuevo» con IA real ("más formal y quita las preguntas") 21.8 s / US$0.08: habla de usted y quitó las preguntas. Total de la noche ≈ US$0.80. Todas muy por debajo de 90 s. Textos buenos y sin
  inventar; la ficha ajena salió sin nada de la CDMX; el horario confirmado de Norte Consultores sí pasó el candado.
  Registro en `tmp/D2/demo-ia.log` y `tmp/D2/demo-ia-2.log`.
- **Lo que salió de esa corrida (arreglado):**
  - La liga única repetía el eslogan (la IA lo pegaba al final del subtítulo): `separarEslogan` en `liga-unica.ts`, también
    para ligas ya guardadas.
  - La IA escribía rangos encimados ("Hasta 50 · 50 a 100") y el respaldo de pastelería dejaba huecos ("Hasta 30 · 40 a 70",
    pedido de B3): `rangosSinHuecos` en `textos.ts` para todo rango del cotizador.
  - Bitácora del servidor: si un texto de la IA no pasa un candado, se anota cuál y por qué ("Textos de la IA que no
    pasaron los candados").
- **WhatsApp que llega tarde:** si el dueño da su WhatsApp después de armar (o publicar) la página, la página y la liga lo
  toman al dibujarse, sin rehacerlas (igual que el nombre en H-26). `conWhatsappDelDueno` en `dibujar.ts`.
- **"Quita el mapa" ya no borra la dirección:** queda como renglón "Dirección" en Contacto, con su enlace para llegar. Sin
  WhatsApp pero con local, la nota del cotizador dice "Guárdala en tu celular y muéstrala cuando nos visites".
- **Dominios (21:20–21:25), probado con IA real:** los textos salían sin acentos ("facil", "telefono") porque la instrucción
  "sin acentos" era para los dominios: corregido. El consejo de registro ya no nombra dominios ni registradores (recomendaba
  el .com que estaba ocupado): `consejoSeguro`. Y ya trae miniatura para su cámara (pedido de A3):
  `generarMiniaturaDominios` en `recursos-visuales.ts`.
- **Textos de respaldo que prometían de más** (los marcó la Inspectora con IA real en los registros de B3): "Cada pedido se trabaja a mano" → solo lo que dijo el dueño ("Decorado a mano"); "te damos el precio exacto, sin compromiso" → "te respondemos con tu cotización". Regla 9 nueva para la IA: no prometer a nombre del dueño ("sin compromiso", "respuesta inmediata", "el mismo día"…); con IA real ya no lo escribe.
- **Red de seguridad en las rutas públicas** (`server/rutas/publico.ts`): si la base no contesta o una página guardada trae algo
  inesperado, el visitante ve "Esta página no se pudo mostrar ahorita · Vuelve a intentarlo en un momento" (503, sin caché), no
  un error del servidor. Queda anotado en el registro del servidor (`[publico] no se pudo mostrar …`).
- **21:41 · "Facebook · @people" en la liga (pedido del coordinador, visto en producción):** "people", "profile.php", un número
  o un nombre con guiones ya no salen como "@usuario" aunque la lectura los traiga así; va el nombre de la página
  ("Facebook · Dulce Lupita") o solo "Facebook". En la liga y en la página; las ya publicadas se corrigen solas al dibujarse.
  `usuarioVisible` y `nombreDePaginaEnEnlace` en `textos.ts`.
- **21:45 · Sin insistir:** al rehacer la página, la liga o los dominios, las preguntas que ya se le hicieron al dueño en su
  mini-chat (mismo texto o mismo dato pedido) no se repiten. `sinPreguntasRepetidas` en `preguntas.ts` (archivo nuevo).
- **21:50 · Datos en el comentario de «Hazlo de nuevo»:** si el dueño escribe ahí su dirección, WhatsApp, teléfono, horario o
  precios y no están guardados, la página no los puede usar (al dibujarse se quitarían). Antes se perdían en silencio; ahora
  la IA sabe que no debe escribirlos, la ficha dice "Tu dirección y tu horario todavía no están en tu página: escríbemelos en
  el chat para guardarlos y los agrego" y su mini-chat se los pide (la hormiguita del chat los guarda y la rehace). Lo que ya
  escribió en esa plática o ya está guardado no cuenta; si pide quitar algo, tampoco. Probado con IA real (25.6 s,
  US$0.08): no escribió dirección ni horario, salió más formal. La Inspectora recibe la nota de que faltan a propósito (para no
  gastar otra vuelta pidiendo agregarlos). `datosDelComentarioSinGuardar` en `ubicacion.ts`. En la liga
  única igual (su WhatsApp, teléfono o dirección: "Tu WhatsApp todavía no está en tu liga…").
- **22:00 · Detalles vistos al revisar las páginas en el navegador:** en la liga, "Cómo llegar (Google Maps)" mostraba el título
  del enlace ("Dulce Lupita Pastelería"); ahora lleva la dirección confirmada o "Ver ubicación y reseñas". En la página de
  respaldo, "Decorado a mano · Decorado a mano, con cuidado…" ya no repite el título ("Cuidamos cada detalle de la decoración.").
- **22:04 · Revisión en imagen (Edge sin ventana, dentro de un marco de 390 px: `tmp/D2/capturar.ps1`; sin marco, Edge dibuja
  con 492 px de ancho mínimo y la captura sale cortada).** Dulce Lupita completa a 390 px y a 1100 × 720, la liga, Norte
  Consultores, Textiles Ordaz y el caso sin WhatsApp ni redes: se ven bien. Único detalle: a 390 px el nombre largo se cortaba
  en el encabezado ("Norte Consulto…"); en celular (≤ 480 px) el botón de WhatsApp de arriba queda solo con su ícono (con
  nombre accesible "Escribir por WhatsApp") y el nombre cabe completo. En escritorio sigue diciendo "WhatsApp".
  Si una foto no carga (por ejemplo, el archivo descargado abierto sin internet), el arco de la portada ya no enseña un pedazo
  del texto alternativo ("…e Lupita"): queda del color de la marca. Con el servidor, la foto y las letras de la marca cargan
  bien (`tmp/D2/fotos-390-servidor.png`).
- **22:10 · Cotizador probado como cliente** (Edge sin ventana, eligiendo opciones y llenando campos; `tmp/D2/probar-cotizador.ps1`):
  pastelería → "Hola, Dulce Lupita. Me gustaría cotizar: • Producto: Mesa de postres • Personas: 31 a 70 • Fecha del evento:
  sábado, 20 de marzo de 2027 • Idea o sabor: …"; tienda con precios → 3 × $4,200 = "Precio de referencia: $12,600 MXN" y "El
  precio final se confirma contigo"; sin WhatsApp → sin botón de enviar, el mensaje queda listo para copiar.
- **22:29 · Giros mal leídos por pedazos de palabra** (lo mismo que E3 halló en Marca, aquí en la página; `esquema.ts`,
  `estilo.ts`, `textos.ts`, `dibujar.ts`; 32 casos en `giros.test.ts`). Antes: "entorno seguro" (guardería) y "retorno de
  inversión" (consultoría) salían como **fábrica** por "torno"; "atención personalizada" (despacho contable, gimnasio) y "para
  pedidos" (florería, ropa) como **hecho a pedido**, con la razón "A tu medida: lo hacemos según lo que nos pidas" que el
  dueño no dijo; "aplicación de inyecciones" (clínica) como fábrica; "despacho" y "espacio" tomaban la paleta de spa;
  "tacones" y "cocinas integrales" la de restaurante. En el cotizador de respaldo, una taquería ("te los llevamos hasta tu
  casa") preguntaba "¿Qué necesitas arreglar? Ej. una fuga o un contacto" y una psicóloga ("autoestima") "¿Qué le pasa a tu
  auto?". La razón "Primero te decimos qué necesita" ya solo sale para lo que se arregla (no con "servicios de fotografía" ni
  "reparto"), y los dominios ya no sugieren "consultoria" a un consultorio ni "studio" a un salón de fiestas. Todo con
  límites de palabra; lo que sí es a pedido, fábrica, estética u oficio se sigue reconociendo (probado).
- **22:43 · Barrido con 43 giros comunes** (`tmp/D2/barrido.ts`): "Maquillaje" salía como **maquila** (fábrica, "Cotiza tu
  producción") y "Despacho Herrera" como herrería; una nutrióloga con "planes de alimentación personalizados" como hecho a
  pedido; "Cursos de repostería" como pastelería y "Clases de guitarra" como tienda; una **abogada familiar** o un contador
  que atiende a personas recibían textos de empresa ("¿Platicamos de tu empresa?"), igual que una agencia de viajes; un
  cerrajero ("apertura de autos"), un autolavado y una escuela de manejo recibían "¿Qué le pasa a tu auto?". Ahora: si el
  dueño dijo que atiende a personas, los servicios profesionales no hablan de "tu empresa"; lo que se enseña ("cursos de…",
  "clases de…") no cuenta como lo que se vende y su cotizador pregunta "¿Qué te gustaría aprender?"; la óptica toma la
  paleta de salud. 114 pruebas en verde; los 14 casos de la demostración conservan su variante.
- 22:53 · Segundo barrido (30 negocios de productos, a pedido y de fábrica; `tmp/D2/barrido2.ts`): una costurera ("arreglos
  de ropa") y una reparación de calzado salían como **tienda en línea** (con preguntas de envío y código postal): quien
  arregla da un servicio, ya no es tienda; una tapicería de autos ya no recibe "¿Qué le pasa a tu auto?"; "Cocinas
  integrales" ya no toma los colores de restaurante aunque el giro diga solo "Cocinas".
- **23:00 · Textos sin IA cuando el dueño escribe en plural o habla de sí** (`textos.ts`, `constructora.ts`; 3 pruebas
  nuevas): la versión de respaldo armaba "En Despacho Ruiz ofrecemos somos un despacho contable…", "ofrecemos ofrecemos
  pintura…", "ofrecemos hacemos arreglos…" y "Somos abogada familiar". Ahora: si la frase ya empieza con un verbo en plural
  ("Somos", "Tenemos", "Hacemos", "Ofrecemos"…) no se le antepone nada ("En Despacho Ruiz somos un despacho contable…");
  "Soy abogada familiar: divorcios…" da el título "Abogada familiar: divorcios, pensiones alimenticias y custodia" y la
  introducción conserva su voz ("Soy abogada familiar…"); la invitación del final ("…, escríbenos para pedidos") ya no entra
  al título ni al nombre provisional; el nombre de Google y de la pestaña ya no empieza con "Un…" ("Gimnasio con
  entrenamiento personalizado"); y "arreglos florales" ya no recibe la razón de reparaciones. Con IA esto no pasaba.
- 23:01 · "Salón para XV años / bodas / eventos" ya no cuenta como estética (pista de uñas, paleta de salud, tipo de negocio
  para Google y dominio "studio"); "Salón de belleza" y "de uñas" siguen igual. Apellidos que E3 halló en Marca (Flores,
  Ramos, Zapata, Calzada, Cabello): la página no los usa para clasificar.
- 23:03 · En la versión sin IA, el cotizador de comida pregunta "¿Para cuándo lo quieres?" con "Hoy · Mañana · Este fin de
  semana · Otro día" (antes "Este mes" y "Sin prisa", que no van con un pedido de tamales).
- Accesibilidad: el botón de cada producto ("Cotizar esto" / "Lo quiero") ya dice a qué producto se refiere para lectores de
  pantalla ("Cotizar esto: Guitarra Acústica Clásica Cedro"), conservando el texto visible.
- 22:47 · `sanitizarSvgLogo` acepta logos de hasta 80 000 caracteres (antes 45 000): con nombres de ~50 letras el logo
  pesaba más y la página usaba el de respaldo (E3 ya lo compactó a ~32 000; esto deja margen).
- 22:49 · IA real con una **abogada familiar** que atiende a personas (Querétaro; 31.8 s, US$0.10): eligió la página general,
  escribió en primera persona como la dueña ("Cuéntame tu caso"), cotizador de asunto, etapa del caso, acuerdo e hijos
  menores, preguntas frecuentes honestas ("Depende de cada caso") y ninguna mención a "tu empresa" (`tmp/D2/abogada-390.png`).
  La tarjeta de la portada ("Para cotizarte solo necesitamos… Empezar mi cotización") también sigue el lenguaje de pedido
  cuando la página habla de pedidos. Gasto de IA de la noche ≈ US$1.20.
- **Comida de todos los días = comida**: tamales, tacos, tortas, antojitos, pizza, mariscos, café, paletas… ahora toman la
  composición y los colores de comida (antes solo pasteles, taquerías y restaurantes; "Vendo tamales ricos" salía azul y con
  "Servicios"). Y se habla de **pedido**, no de cotización: "Haz tu pedido", "Arma tu pedido en un minuto", "Hola, … Me
  gustaría hacer un pedido:", "¿Cómo hago mi pedido?", y en la página "Pedir", "Tu pedido", "Te confirmamos tu pedido",
  "Lo quiero" (los rótulos fijos siguen lo que dice el botón: si dice "cotiza", se queda "Cotizar"); la liga única lleva a
  la página con "Ver nuestra página y pedir". Los pasteles para evento
  se siguen cotizando. Probado con IA real (tamales, 23.8 s, US$0.08): siguió la instrucción, cotizador de sabores, cantidad
  "Hasta 12 · 13 a 30 · 31 a 60 · Más de 60" y preguntas frecuentes honestas (`tmp/D2/tamales-ia-390.png`).
- Pruebas del carril: `npx vitest run server/entregables/landing` → 120 de 120 en verde (6 archivos); demostración simulada 14 de 14. Tipos:
  `npm run tipos:carril -- server/entregables/landing server/rutas` sin errores.
- Probar a mano: `npx tsx server/entregables/landing/demo.ts` (deja `tmp/D/…html`) o `--servir` en `http://127.0.0.1:8785`.
  Caso nuevo en la demo: `ficha-ajena` (Dulce Lupita en Puebla con la ficha de una tienda de la CDMX colada en su perfil).
  Con `SOLO=caso1,caso2` el ejemplo principal ya no corre si no se pide (`SOLO=dulce-lupita,…`): ahorra IA.

## En proceso

- Revisar hallazgos y pedidos cada 20–30 min.

## Falta / bloqueado

- Nada bloqueado.
- Negocio sin ningún medio de contacto (ni WhatsApp, ni teléfono, ni correo, ni redes): la página sale y la ficha avisa en
  rojo y pide el WhatsApp, pero si el dueño la publica así, el cotizador solo puede "copiar la solicitud". En cuanto dé su
  WhatsApp, la página publicada lo toma sola.

## Decisiones

- `ubicacion.ts` exporta `revisarFichaGoogle`, `datoDelPerfil`, `revisarDireccion`, `estadoDeCiudad`, `problemaDeUbicacion` y
  `sanearUbicacionLanding`. Si otro carril los quiere usar, que lo pida (no cambio firmas).
- Se considera que una ficha "salió de una búsqueda" cuando la lectura trae `busqueda` (así la guarda el carril C).
- Si el dueño dice "CDMX" y la ficha está en Naucalpan (Estado de México), se trata como otro estado: no se muestra y se le pregunta.
- Forma del `contenido` guardado: sin cambios (`ContenidoLanding` versión 1).
- `preguntas.ts` (nuevo): `sinPreguntasRepetidas` (mismo texto o mismo `pide.texto` ya dicho por la hormiga en esa plática),
  `comentarioDelDueno` (la instrucción sin las "Correcciones de la revisión de calidad" que agrega la orquesta: si cambia
  ese encabezado en `server/orquesta/index.ts`, avísenme), `avisoDatosDelComentario` y `preguntaDatosDelComentario`.
- Un usuario de red se muestra con "@" solo si de verdad lo es (`usuarioVisible`): no "people", "profile.php", números ni
  nombres de página con su número al final; con guion sí ("@dulce-lupita" en YouTube).
- Variante de la página: `detectarVarianteYCotizador` (esquema.ts) es solo la sugerencia para la IA y la base del respaldo; la
  IA elige la final. Exporta además `HECHO_A_PEDIDO` y `sinTratoALaMedida` ("atención personalizada" no es hacer a pedido).
- La página publicada se dibuja con los datos actuales del negocio (`sitioDe` del núcleo lee la fila al momento): por eso
  el nombre y el WhatsApp que el dueño da después se ven sin rehacerla.
