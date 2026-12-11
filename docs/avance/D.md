# Carril D · avance
Actualizado: 15:18

## Ya funciona

- **Constructora `landing` (P0)** en `server/entregables/landing/constructora.ts` (exportada en `CONSTRUCTORAS_LANDING.landing`):
  - Resuelve juntas `infra.pagina`, `infra.cotizador` e `infra.whatsapp`.
  - Usa `ctx.ia.generarEstructurado` con el esquema Zod fijo `EsquemaLandingIA` (`server/entregables/landing/esquema.ts`); el modelo jamás escribe HTML.
  - 6 variantes y cotizadores por giro (`pasteleria`, `producto_online`, `servicio_empresas`, `manufactura`, `hecho_a_pedido`, `general`).
  - Candados anti-invención en código: sin lista de precios confirmada el cotizador nunca muestra montos y arma una solicitud lista para WhatsApp; sin WhatsApp no muestra botón `wa.me` y ofrece "Copiar mi solicitud" + pregunta el número en `preguntas`; sin dirección no hay mapa; sin horario no hay horario; reseñas únicamente reales de `ctx.lecturas.google` con fuente.
  - Respeta "Hazlo de nuevo" (`ctx.anterior` + `ctx.instruccion`, ej. tono más formal o quitar preguntas frecuentes/mapa/cotizador/reseñas).
  - Genera y guarda: HTML autocontenido descargable (`pagina-<slug>.html`, ~34–53 KB), QR PNG (`qr-pagina-<slug>.png`, 600×600 con `qrcode`) y **miniatura real** usando `motorPlantillas.componer` del carril E (con respaldo geométrico en `svgAPng` y respaldo a `null`).
  - Probar en una línea: `npx tsx server/entregables/landing/demo.ts` (deja `tmp/D/landing.html` y variantes de 5 giros + caso pobre) o `npx tsx server/entregables/landing/demo.ts --servir` en `http://127.0.0.1:8785`.

- **Función pura `dibujarLanding(contenido, kit, negocio, { borrador })`** en `server/entregables/landing/dibujar.ts`:
  - HTML único (< 55 KB sin fotos), mobile-first, `lang="es-MX"`, contraste WCAG AA automático a partir de `kit.colores`, botones táctiles ≥ 44 px, cero recursos de terceros.
  - Carga tipografías locales `.woff2` desde `/recursos/fuentes/…` detectadas dinámicamente con `listarRecursos('fuentes')` (ya integradas con las 18 familias del carril E), con respaldo a pilas del sistema.
  - Datos estructurados `schema.org` (`LocalBusiness`/subtipo + `FAQPage`) escapados con `escaparJsonLd`, etiquetas Open Graph / Twitter, tarjeta de mapa propia en SVG (cero `<iframe>`), aviso de privacidad en borrador leído desde `recursos/landing/privacidad-base.txt` (`leerRecurso`), y pie "Hecho con DeskANT · Punto Empresarios Club".
  - En `{ borrador: true }`: cinta superior "Vista previa: aún no publicada".

- **Rutas públicas (`server/rutas/publico.ts` → `rutasPublicas`)**:
  - Conectadas directamente a `nucleo` (`server/nucleo/index.ts`) con `leerBorrador` y `leerPublicado`. También exporta `crearRutasPublicas(obtenerNucleo)` y `registrarNucleoPublico(nucleo)`.
  - `GET /s/borrador/:entregableId` (acepta `?v=n`), `GET /s/:slug`, `GET /l/borrador/:entregableId` (acepta `?v=n`), `GET /l/:slug`, y `GET /recursos/fuentes/:archivo` (para `.woff2`/`.woff` locales con bloqueo de path traversal).
  - Doble candado: en `/s/:slug` y `/l/:slug` devuelve 404 amable en español si `sitio` es `null` o `sitio.publicado !== true`.
  - Cabeceras estrictas: `Content-Security-Policy` (sin `unsafe-eval`, sin orígenes externos; los borradores permiten `frame-ancestors` para vista previa en web y Deska), `X-Robots-Tag: noindex, nofollow, noarchive` en borradores, `X-Content-Type-Options: nosniff`.

- **P1: `liga_unica`** (`server/entregables/landing/liga-unica.ts` → `CONSTRUCTORAS_LANDING.liga_unica` y `dibujarLigaUnica`):
  - Página mínima (~9.5 KB) con los enlaces confirmados del negocio (landing, WhatsApp, redes confirmadas, Maps, teléfono/correo), HTML descargable, QR PNG y miniatura real.

- **P1: `dominios`** (`server/entregables/landing/dominios.ts` → `CONSTRUCTORAS_LANDING.dominios`):
  - Propone candidatos y los consulta en paralelo con `revisarDominio` de `server/herramientas/dominio.ts` (carril C).
  - Devuelve 3 sugerencias sin jamás decir "libre" con certeza ("Parece libre" o "No se pudo confirmar ahora"), pasos para registrar a nombre del dueño y resumen descargable `.txt`.

- **Pruebas y verificación**:
  - `npx vitest run server/entregables/landing/landing.test.ts` → 14/14 en verde (incluye XSS con `<script>`, `onerror`, `</script>` en JSON-LD, SVGs maliciosos, candado anti-invención de precios, caso pobre, "Hazlo de nuevo", contraste WCAG AA, rutas `/s`, `/l`, `/recursos/fuentes`, `liga_unica` y `dominios`).
  - `npm run tipos:carril -- server/entregables/landing server/rutas/publico.ts` → sin errores.
  - Verificado en navegador real (`deska_runtime` sobre `http://127.0.0.1:8785`): Dulce Lupita borrador y publicada, Cuerdas del Sur (estimado en vivo `$4,200 × 2 = $8,400 MXN`), Servicios El Roble (caso pobre), Liga única Dulce Lupita, página 404, menú móvil, fuentes `.woff2` 200 OK y cero errores de consola.

## En proceso

- Ninguno; tanto P0 como P1 del carril D están terminados y probados en modo simulado e integrados con `server/nucleo`, `server/render` (carril E) y `server/herramientas/dominio.ts` (carril C).

## Falta / bloqueado

- Corrida de prueba con IA real (`npx tsx --env-file=.env.local server/entregables/landing/demo.ts`): pendiente hasta que se cargue `ANTHROPIC_API_KEY` en `.env.local` (según `docs/avance/B.md`, sigue vacía). Todo el esquema Zod (`EsquemaLandingIA`, `EsquemaLigaUnicaIA`, `EsquemaDominiosIA`) y las llamadas a `ctx.ia.generarEstructurado` están listos para correr con IA real sin cambios.

## Decisiones

- **Integración con `server/app.ts` (coordinador):** `server/rutas/publico.ts` ya importa `nucleo` desde `../nucleo` directamente, así que basta montar `app.route('/', rutasPublicas)`. Además sirve `/recursos/fuentes/:archivo` con caché inmutable para `.woff2`/`.woff` de `recursos/fuentes/` (si `server/app.ts` lo monta antes, prevalece el de `app.ts`).
- **CSP en borradores:** `frame-ancestors 'self' https: http://127.0.0.1:* http://localhost:*` para que `/s/borrador/:id` y `/l/borrador/:id` puedan incrustarse en la vista previa web y en el panel de Deska; las páginas publicadas usan `frame-ancestors 'self'`.
- **Forma de `contenido` guardado en `entregable_version`:** `ContenidoLanding` (`versionEsquema: 1`), `ContenidoLigaUnica` (`versionEsquema: 1`) y `ContenidoDominios` (`versionEsquema: 1`), exportados desde `server/entregables/landing/index.ts`.
- **Reseñas en portada:** si `ctx.lecturas.google.resenas` trae reseñas de 4–5 estrellas reales, se muestran primero esas (máximo 3, siempre con autor y enlace a Google Maps) junto con el promedio real completo; si no hubiera ≥ 4★, muestra las reales disponibles sin alterar nada.
- **Sin recursos externos:** el mapa es una tarjeta visual SVG propia + enlace seguro `"Abrir en Google Maps"` (cero `<iframe>`), íconos SVG inline y fuentes solo desde `/recursos/fuentes/`.
