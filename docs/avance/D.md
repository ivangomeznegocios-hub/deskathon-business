# Carril D · avance
Actualizado: 21:33 (D4, retoma después del reinicio de las 20:22)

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
- Pruebas del carril: `npx vitest run server/entregables/landing` → 55 de 55 en verde. Tipos:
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
- La página publicada se dibuja con los datos actuales del negocio (`sitioDe` del núcleo lee la fila al momento): por eso
  el nombre y el WhatsApp que el dueño da después se ven sin rehacerla.
