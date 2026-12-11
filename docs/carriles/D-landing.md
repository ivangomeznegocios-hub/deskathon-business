# Carril D · La landing del negocio (y sus sitios públicos)

**Tu misión.** Que el dueño reciba **su página ya hecha y publicada**: una landing rápida y bonita en
celular, con cotizador, botón de WhatsApp, mapa, redes, preguntas frecuentes y aviso de privacidad en
borrador. Es una de las 4 soluciones imprescindibles y la más vistosa: se publica de verdad en
`/s/<negocio>` cuando el dueño da su confirmación final.

**Tus carpetas:** `server/entregables/landing/**`, `server/rutas/publico.ts`, `recursos/landing/**` ·
bitácora `docs/avance/D.md` · puertos api **8785**, web **5185**.

## Qué exportas

`server/entregables/landing/index.ts` → `CONSTRUCTORAS_LANDING` con:

| Tipo | Prioridad | Qué entrega |
| --- | --- | --- |
| `landing` | **P0** | La página completa. Resuelve tres cámaras a la vez: `infra.pagina`, `infra.cotizador` e `infra.whatsapp` (`ctx.camaras` trae las tres). |
| `liga_unica` | P1 | Página mínima con todos los enlaces del negocio (para la biografía de sus redes). |
| `dominios` | P1 | Tres dominios que parecen libres, con `revisarDominio` de `server/herramientas/dominio.ts` (carril C; la firma ya existe). Nunca digas "libre" con certeza. |

Una `Constructora` recibe `ContextoConstruccion` y devuelve `ResultadoConstruccion` (`server/tipos.ts`,
léelo completo). `server/rutas/publico.ts` → `rutasPublicas` (Hono), montado en la raíz por la app.

## Cómo se arma la landing

**Plantillas por código + contenido escapado. El modelo NUNCA escribe HTML.**

1. **Contenido** con `ctx.ia.generarEstructurado` (rol `constructora`, esquema zod fijo): titular,
   subtítulo, bloques "qué hacemos", productos o servicios, preguntas frecuentes, textos de botones,
   configuración del cotizador. **Solo con datos confirmados**: `ctx.negocio` (nombre, giro, ciudad,
   WhatsApp), `ctx.negocio.perfil` (qué vende, productos con su fuente, dirección, horario, fotos),
   `ctx.lecturas` (ficha de Google, perfiles), `ctx.hallazgos`, `ctx.hilo` (lo que el dueño le dijo a
   Infraestructura) y `ctx.kit` (colores, tipografías, logo, voz). Si hay textos de marca en `ctx.otros`
   (`textos_marca`), úsalos.
2. **Nunca inventar:** sin lista de precios confirmada, el cotizador **no muestra montos**: arma una
   solicitud de cotización que se manda por WhatsApp. Sin teléfono confirmado no hay botón de WhatsApp
   (pregúntalo en `preguntas`). Sin dirección no hay mapa. Sin horario no se pone horario. Nada de
   testimonios inventados: solo reseñas reales de `ctx.lecturas.google` (con autor y fuente).
3. **Cotizador según el giro** (se decide con el contenido): pastelería → pisos, tamaño, sabor, fecha;
   producto en línea → producto, cantidad; servicio a empresas → tipo de proyecto, tamaño, plazo;
   manufactura → pieza, volumen, material; hecho a pedido → qué necesita, medidas, cantidad. Siempre
   termina en un mensaje listo de WhatsApp (`https://wa.me/<número>?text=…`) con lo elegido.
4. **Página:** un solo HTML con CSS en línea y un JavaScript mínimo propio (cotizador y menú). Primero
   celular, pesa poco (< 150 KB sin fotos), contraste correcto, botones de 44 px, `lang="es-MX"`, título y
   descripción para Google, datos estructurados de negocio local (`schema.org`) cuando haya dirección,
   etiquetas para compartir. Fuentes de marca desde `/recursos/fuentes/…` (carril E las deja ahí en
   `.woff2`; mientras, usa fuentes del sistema). Imágenes desde `/f/<id>/…`. Pie: "Hecho con DeskANT ·
   Punto Empresarios Club". Aviso de privacidad **en borrador** (texto base claro que diga que debe
   revisarlo su asesor) y preguntas frecuentes.
5. **Seguridad:** escapa todo texto y atributo; valida direcciones (solo `https:`, `tel:`, `mailto:` y
   `wa.me`); cabecera `Content-Security-Policy` estricta en las respuestas; los borradores van con
   `X-Robots-Tag: noindex` y una cinta "Vista previa: aún no publicada".

## Qué devuelve la constructora `landing`

```ts
{
  contenido,                         // tu JSON (con él se vuelve a dibujar la página)
  vista: [
    { tipo: 'sitio', titulo: 'Tu página', url: `/s/borrador/${ctx.entregableId}`, alto: 620 },
    { tipo: 'aviso', tono: 'info', texto: 'Trae cotizador, botón de WhatsApp… Nada se publica sin tu confirmación final.' },
  ],
  archivos: [paginaHtml, qrPng],     // el HTML autocontenido para llevárselo + QR a su dirección pública
  miniatura,                         // imagen chica de la portada (ver abajo)
  salidas: { descargar: true, conectar: 'publicar' },
  preguntas: [...],                  // lo que la mejoraría: "¿Me pasas tu lista de precios?", "Súbeme 3 fotos"
}
```

- **Nunca te detengas a esperar al dueño:** entrega una primera versión con lo confirmado y pregunta lo que
  la mejoraría (`preguntas`). Cuando conteste, la columna te vuelve a llamar con `ctx.instruccion`,
  `ctx.anterior` y el `ctx.hilo` actualizado.
- "Hazlo de nuevo" con `ctx.instruccion` ("más formal", "quita la sección de preguntas"): respétala.
- Miniatura y QR: `motorPlantillas` de `server/render` (carril E) trae `componer` y `svgAPng`; el QR sale
  con `qrcode` (ya instalado). Si el motor aún no está, entrega sin miniatura y anótalo en tu bitácora.
- La dirección pública para el QR: `ctx.urlPublica('/s/' + ctx.negocio.slug)`.

## Rutas públicas (`server/rutas/publico.ts`)

```
GET /s/borrador/:entregableId     borrador (versión vigente o ?v=n)   → nucleo.leerBorrador(id, v)
GET /s/:slug                      publicada                           → nucleo.leerPublicado(slug, 'landing')
GET /l/borrador/:entregableId     borrador de la liga única
GET /l/:slug                      liga única publicada                → nucleo.leerPublicado(slug, 'liga_unica')
```

`nucleo` (`server/nucleo`, firmas `Nucleo` y `SitioGuardado` en `server/tipos.ts`) lo escribe el
coordinador y llega alrededor de las 16:15. `leerPublicado` solo devuelve algo si el dueño ya dio su
confirmación final: **tú no publicas nada**; solo dibujas lo que el núcleo te entrega. Si no existe, una
página 404 amable en español. La página se dibuja con una función pura
`dibujarLanding(contenido, kit, negocio, { borrador })` que usan igual la ruta y el archivo descargable.

Mientras llega el núcleo: escribe `dibujarLanding` y la constructora con el arnés, y deja en `demo.ts` un
servidor mínimo en tu puerto que sirva el borrador para verlo en el navegador.

## Cómo probar

```bash
npx tsx server/entregables/landing/demo.ts                    # arnés: deja tmp/D/landing.html
npx tsx --env-file=.env.local server/entregables/landing/demo.ts
```

Ábrela con las herramientas `preview_*` de Deska en 390 × 844 y en escritorio. Prueba varios giros
cambiando `crearArnes({ carpeta: 'D', negocio: {...} })`: pastelería con local, guitarras en línea,
consultoría a empresas, impresión 3D. Prueba también el caso pobre: sin WhatsApp, sin fotos, sin dirección.

## Orden de entrega

1. **(17:30)** `dibujarLanding` + constructora `landing` en el arnés, con cotizador y WhatsApp funcionando.
2. Rutas públicas contra el núcleo; borrador incrustable; miniatura y QR; "Hazlo de nuevo".
3. Variantes por giro, datos estructurados, pulido visual, peso y accesibilidad.
4. P1: `liga_unica` y `dominios`.

## Criterio de terminado

- La landing de un negocio real abre en `/s/<slug>` **solo después** de la confirmación del dueño; el
  botón de WhatsApp y el cotizador funcionan en celular.
- Ningún dato inventado; todo texto escapado; sin recursos de terceros.
- `npm run tipos:carril -- server/entregables/landing server/rutas/publico.ts` sin errores y pruebas en verde
  (incluye una prueba de escape: un nombre con `<script>` no se ejecuta).
