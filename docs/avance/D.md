# Carril D · avance
Actualizado: 21:08 (D4, retoma después del reinicio de las 20:22)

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
- Pruebas del carril: `npx vitest run server/entregables/landing` → 45 de 45 en verde. Tipos:
  `npm run tipos:carril -- server/entregables/landing server/rutas` sin errores.
- Probar a mano: `npx tsx server/entregables/landing/demo.ts` (deja `tmp/D/…html`) o `--servir` en `http://127.0.0.1:8785`.
  Caso nuevo en la demo: `ficha-ajena` (Dulce Lupita en Puebla con la ficha de una tienda de la CDMX colada en su perfil).

## En proceso

- 21:05 · Corrida con IA real (Opus) de Dulce Lupita, la ficha ajena, Bici Clínica y Textiles Ordaz (`SOLO=…`), registro en
  `tmp/D2/demo-ia.log`. Reviso textos, tiempos y costo, y que el candado de ubicación no tire textos buenos.

## Falta / bloqueado

- Nada bloqueado.

## Decisiones

- `ubicacion.ts` exporta `revisarFichaGoogle`, `datoDelPerfil`, `revisarDireccion`, `estadoDeCiudad`, `problemaDeUbicacion` y
  `sanearUbicacionLanding`. Si otro carril los quiere usar, que lo pida (no cambio firmas).
- Se considera que una ficha "salió de una búsqueda" cuando la lectura trae `busqueda` (así la guarda el carril C).
- Si el dueño dice "CDMX" y la ficha está en Naucalpan (Estado de México), se trata como otro estado: no se muestra y se le pregunta.
- Forma del `contenido` guardado: sin cambios (`ContenidoLanding` versión 1).
