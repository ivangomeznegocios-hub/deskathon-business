# Carril C · avance
Actualizado: 21:26 (C2)

## C2 · 21:26
Todo compila y pasa: `npm run tipos:carril -- server/hormigas server/herramientas` limpio y
`npx vitest run server/hormigas server/herramientas` 89/89. No hay nada a medias en el código. El coordinador
ya integró el arreglo de identidad y H-43 (commit 647bf52). Falta integrar: las fechas en hora de México, la
regla 9, la respuesta "¿es tuya?" y el arreglo de `clavesFicha` (ver abajo).

- **Respuesta del dueño a "¿es tuya esta ficha?"** (`respuestaSobreFicha` en `lecturas.ts`): "Sí, es mía" a una sola
  ficha de su ciudad → se toma como suya (`confirmadaPor: ['el dueño dijo que es suya']`); "No es mía" → rojo "no
  encontramos" con su respuesta, y la ficha va a `lecturas.fichasNegadas` para no volver a preguntar. "No sé" o
  cualquier otra cosa → se sigue preguntando. Hace falta que el mini-chat vuelva a revisar (pedido `[C2 → B]`).
- **Bug arreglado en `clavesFicha`**: la clave salía de la dirección sin lo de después del "?", y todas las fichas
  de Maps quedaban con la misma (`google.com/maps/search`). Con una sola descartada, ninguna otra se podía confirmar
  con el teléfono del perfil. Ahora la clave es su id (`place:`, `cid:`, `id:`).
- La pregunta "¿es tuya?" ya no repite la ciudad ("…, Centro Histórico de la Cdad. de México", sin ", la Ciudad de
  México" detrás); `lugares.ts` reconoce "Cdad. de México". Probado con la búsqueda real guardada de Los Cocuyos.

### Hecho desde las 20:41
- **GRAVE de identidad (coordinador 20:31, "Dulce Lupita", Puebla)**: una ficha de Maps que solo se parece por
  nombre ya no se da por suya. Archivos: `server/herramientas/apify.ts` (`fichaCoincide`: solo teléfono o página;
  `mismoSitio`; ficha con `ciudad`, `estado`, `codigoPostal`), `server/herramientas/lugares.ts` (nuevo: estado y
  ciudad de una ficha, sin usar la colonia), `server/hormigas/lecturas.ts` (`asegurarFicha`, `confirmarFicha`,
  `descartarFicha`, `completarPerfil` solo de fuentes confirmadas, `lecturaRedVigente`), `server/hormigas/visibilidad.ts`
  (`sinFicha`: otra ciudad → rojo diciendo dónde salió; misma ciudad → gris y una pregunta "¿es tuya?"),
  `marca.ts`, `infraestructura.ts`, `capturas.ts`. Pruebas: `server/hormigas/identidad.test.ts` (9, el caso exacto)
  y `server/herramientas/lugares.test.ts` (6). Demo sin gastar Apify (búsqueda real guardada en `tmp/C/apify`):
  `IA_SIMULADA=1 DESKANT_APIFY_GUARDADO=tmp/C/apify DESKANT_APIFY_SOLO_GUARDADO=1 npx tsx --env-file=.env.local server/hormigas/demo.ts visibilidad --nombre "Dulce Lupita" --giro "Pastelería" --ciudad "Puebla"`
  → las 4 cámaras de Google en rojo, sin lectura `google` y sin dirección ajena en el perfil.
- **H-43**: Marca ya no pide logo ni capturas cuando el dueño dijo que no tiene logo y que solo usa WhatsApp (o nada):
  Logo, Colores, Uso parejo y Plantillas en rojo firme con su respuesta como evidencia (`server/hormigas/marca.ts`,
  `loQueNoTiene`). Si subió su logo (`perfil.logoActualId`), Marca lo mira. Prueba "H-43" en `revisoras.test.ts`.
- **H-36, H-33, H-13** (los arregló el agente anterior; revisados y probados): contestados en `docs/pedidos.md`.
- **Fechas de las citas en hora de México** (`partesMx` en `server/herramientas/texto.ts`, que usan `fechaLarga` y
  `fechaCorta`): el servidor corre en UTC y de 18:00 a 24:00 las evidencias decían la fecha de mañana.
- **Regla 9 de identidad para la IA** (`REGLAS_COMUNES` en `comun.ts`) y el criterio de `infra.pagina`: lo encontrado
  buscando solo es suyo si coincide teléfono, WhatsApp, dirección o página.
- Probado con IA real (Visibilidad, Dulce Lupita, Maps guardado): 4 cámaras de Google en rojo, sin lectura ajena,
  asistentes amarillo con medición (`tmp/C/vis-real.log`).
- Contestado en `docs/pedidos.md`: GRAVE del coordinador, F5 (nombres de campos), H-36, H-43, H-10, H-26, y una
  línea nueva `[C2 → H]` para re-probar.

### Siguiente
- Releer hallazgos y pedidos cada 20–30 min.
- Idea sin hacer (necesita a B): botones "Sí, es mía" / "No es mía" para la ficha parecida de su misma ciudad, que
  confirmen el enlace como activo o lo descarten para siempre.

## C2 · 20:41 · estado al retomar
- Lo que dejó el agente anterior (18:08) compila y pasa: `npm run tipos:carril -- server/hormigas server/herramientas`
  limpio y `npx vitest run server/hormigas server/herramientas` 65/65. Cambios suyos sin publicar: H-33 (`haceCuanto`
  en `server/herramientas/texto.ts` y frecuencia en `redes.ts`), H-13 (alerta de dominio ocupado aunque haya otro
  libre, `infraestructura.ts`), H-36 (sin `countryCode` en la búsqueda de Maps, rescate de corridas vencidas y
  registro del error del lector en `apify.ts`).
- En curso (GRAVE, pedido del coordinador 20:31): una ficha de Google que solo se parece por nombre ya no se da por
  suya. Archivos: `server/herramientas/apify.ts` (`fichaCoincide`), `server/hormigas/lecturas.ts` (`asegurarFicha`,
  `completarPerfil`), `server/hormigas/visibilidad.ts`, `server/hormigas/marca.ts`.

## Ya funciona
- **Las 5 revisoras están registradas** en `server/hormigas/index.ts` (`REVISORAS`): `marca`, `redes`,
  `visibilidad`, `infraestructura` (P0) y `publicidad` (P1 reducida). Todas cierran **todas** sus cámaras,
  con evidencia en cada color, y mandan **un solo mensaje** con lo que necesitan del dueño.
  - Probar una sola con el negocio de ejemplo: `npx tsx server/hormigas/demo.ts redes` (o `marca`,
    `visibilidad`, `infraestructura`, `publicidad`).
  - Con un negocio real (lee su página y dominio de verdad):
    `npx tsx server/hormigas/demo.ts redes --sitio https://www.pasteleriaideal.com.mx --nombre "Pastelería Ideal" --giro Pastelería --ciudad "Ciudad de México" --instagram https://www.instagram.com/pasteleriaideal/`
    (banderas: `--sitio --instagram --facebook --tiktok --maps --youtube --linkedin --whatsapp --nombre --giro
    --ciudad --frase --tipo --cliente --registrada si|no|no_se --captura ruta.png`). Resultado en `tmp/C/<rama>.json`.
  - Con llaves: `npx tsx --env-file=.env.local server/hormigas/demo.ts redes …`.
- **Lectores** (`server/herramientas/`): página, velocidad (PageSpeed), dominio (.mx por WHOIS de NIC México;
  .com y demás por RDAP), usuario, Apify (Instagram, Facebook, TikTok, Google Maps con reseñas, búsqueda en
  Google y biblioteca de anuncios de Meta). Nunca lanzan; sin llave devuelven `null` con motivo.
- **Pruebas**: `npx vitest run server/hormigas server/herramientas` → 84 en verde (sin red ni llaves).
  Tipos: `npm run tipos:carril -- server/hormigas server/herramientas` limpio.
- **Flujo de captura** probado en prueba automática: perfil confirmado que no se puede leer → gris pidiendo
  captura → llega la captura (`ctx.capturas`) → se lee con visión → la cámara cierra con evidencia `captura`
  y se guarda la lectura con `comoSeLeyo: 'captura'`.

- **Recorrido completo del coordinador** contra mi servidor, con un negocio real (página en Wix):
  `npx tsx pruebas/recorrido.ts --base=http://127.0.0.1:8784 --aprobar --frase="Hago pasteles para eventos, se llama Pastelería Ideal" --enlaces=https://www.pasteleriaideal.com`
  → llega al resumen en ~1 min, 5 ramas cerradas, 9–10 hallazgos, **0 sin evidencia**, y sin contradicciones
  (sin Apify: lo de redes y Google queda en gris pidiendo captura; página, dominio, colores y textos sí se miden).

## En proceso
- (C2) Nada a medias. Ver la sección "C2 · 21:16" arriba.

## Falta / bloqueado
- Desde las 16:42 hay llaves en `.env.local`: los lectores de Apify ya corrieron de verdad (Maps, Instagram,
  Facebook, búsqueda en Google). Apify es la capa gratis: las respuestas reales se guardan en `tmp/C/apify` y se
  reusan con `DESKANT_APIFY_GUARDADO=tmp/C/apify DESKANT_APIFY_SOLO_GUARDADO=1`.
- **Si no hay Apify** (o falla): esas cámaras quedan en gris pidiendo captura o enlace (honesto, nunca inventado).
- **Sin `ANTHROPIC_API_KEY`**: el agente revisor corre simulado (acepta lo medido con código). Lo que
  necesita criterio o búsqueda web (nombre contra marcas conocidas, calidad de imágenes, logo) queda en gris
  "Esta vez no alcancé a revisarlo a fondo". `visibilidad.asistentes` solo corre con IA real.
- PageSpeed sin llave responde "cuota agotada": pedí `PAGESPEED_API_KEY` (gratuita) en `docs/pedidos.md`.
- Pedidos abiertos en `docs/pedidos.md`: al carril B (guardar respuestas de botones y volver a revisar) y al
  coordinador (validación del arnés). El escalonado de ramas con Apify ya lo hizo el coordinador (de 2 en 2).

## Decisiones (lo que otros carriles deben saber)

### Cómo trabaja cada revisora (`server/hormigas/comun.ts`)
1. Lee con código en paralelo (página, redes, Google, dominios), registra cada fuente con `ctx.fuenteLeida`,
   guarda lecturas y baja imágenes de perfiles **confirmados**.
2. Dictamina con código lo medible, con evidencia: "firme" se cierra de una vez (fechas de publicaciones,
   reseñas, dominio, búsqueda real, respuestas del dueño); "sugerido" lo revisa el agente.
3. Agente revisor (`ctx.ia.correrAgente`, rol `revisora`, con búsqueda/lectura web con topes) para lo que pide
   criterio. Herramientas: `guardar_hallazgo`, `cerrar_camara`, `aceptar_sugerencia`, `pedir_captura`,
   `crear_alerta`, `decir_avance`. No puede cerrar en color sin hallazgo con evidencia.
4. Red de seguridad: lo abierto se cierra con lo medido o en gris honesto.
5. Todos los pedidos de una rama salen en **un solo mensaje** (con `pide` del principal).
6. **Gris solo si de verdad no se pudo leer**. Si se buscó y no existe, es rojo con la búsqueda como
   evidencia (p. ej. "no encontramos tu ficha al buscar «X» en Google Maps"). Desde las 15:45 una cámara en
   gris también dispara su entregable (aviso del coordinador).

### Qué toma como "suyo"
- **Nunca por parecido de nombre** (C2, 21:00): ni fichas de Maps, ni resultados de Google, ni perfiles. Una ficha de
  Maps es suya solo si es activo confirmado o un enlace que pegó en la plática, si la enlaza su página, o si coincide
  por teléfono o por página con datos confirmados (WhatsApp, su página, sus perfiles confirmados, lo que dijo). Por
  qué es suya va en `lecturas.google.confirmadaPor` ('teléfono', 'página', 'su página la enlaza',
  'el enlace que pegaste', 'enlace del dueño' o 'tu captura'). Las demás con nombre parecido van a `dudosas`: no se
  guardan, no llenan el perfil, no califican nada como suyo. `lugarDeFicha(f, ciudad)` (`server/herramientas/lugares.ts`)
  dice dónde está una ficha y si es de otro estado o ciudad.
- Lecturas extra nuevas: `origenPerfil` (de dónde salió cada dato que llené: `{ telefono: 'ficha' | 'sitio' | 'facebook', … }`)
  y `fichasDescartadas` (claves `place:…`, `cid:…`, `url:…` de fichas que resultaron ajenas).
- Activos confirmados (`ctx.activos`).
- **Enlaces que el dueño pega en el chat de esa hormiguita** (perfiles y ficha de Maps): cuentan como suyos
  en la siguiente revisión (se citan como `dato_del_dueno`).
- **Los perfiles que enlaza su propia página** (la que confirmó como suya): si de esa red no hay uno
  confirmado, se leen como suyos (uno por red; si enlaza varios, el que más se parece a su nombre; nunca uno
  que el dueño dijo que no es suyo; nunca cuentas de plantilla como `facebook.com/wix`). En lo que se afirma
  se cita su página o el perfil leído. Así una página que enlaza su Instagram ya no da "no publicas en redes".

### Tiempos y fallas (para no afirmar de más)
- Cada lectura de red tiene tope; además la revisora completa tiene un tope de lectura (lo que quede menos
  ~75 s): si algo se cuelga, lo que falte se cierra en gris y se entrega a tiempo (nunca con datos a medias).
- **Una página "no abre" solo si contestó con un problema (404, 500…) o falló dos veces seguidas.** Si una
  rama ya la abrió hace un rato y ahora no contesta (por ejemplo, al volver a abrirla para medir la
  velocidad), se usa la lectura buena. Si su página no abrió, lo que depende de ella (cotizador, WhatsApp,
  liga, "en qué redes estás", textos) queda en gris, no en rojo.
- Infraestructura vuelve a abrir la página para medir la velocidad solo si la lectura fresca no la midió.

### Lo que se mide con código en la página y el logo (sin IA)
- **Colores de su página**: primero sus hojas de estilo propias (style.css, la del tema…), no las librerías
  (animaciones, carruseles, iconos). En Wix, la paleta del tema. Se nombran en palabras ("rojo, dorado y azul
  cielo"); el HEX va en la evidencia.
- **Su logo** (el de su página): tamaño en pixeles y colores, leídos del archivo (PNG, JPEG, SVG; GIF y WebP
  solo tamaño). `marca.colores` verde si su página repite los colores de su logo y no hay redes por ver;
  amarillo si hay redes sin comparar o si el logo y la página no coinciden. `marca.logo` amarillo si el
  logo de su página mide menos de 300 px (se ve borroso al agrandarlo); lo demás del logo lo ve el agente.
- **Etiquetas de anuncios** en su página: píxel de Meta y etiqueta de Google Ads (`senales.pixelMeta`,
  `senales.etiquetaGoogleAds`; el código comentado no cuenta). Publicidad las cita como evidencia y, si se
  anuncia pero su página no las tiene, le dice que así no sabe cuántos clientes le traen los anuncios.
- Cuentas de plantilla (`facebook.com/wix`, `instagram.com/wordpress`…) no cuentan como sus redes.

### Lecturas que guardo (`ctx.guardarLectura`) — formas exactas
Todas cumplen el tipo del contrato (`server/tipos.ts`) **y traen campos extra** (opcionales para ustedes).
Lo que no se pudo leer va en `null`. Si una lectura no existe, es que no se pudo leer o no hay activo.

- **`sitio`** → `LecturaPaginaAmplia` (`server/herramientas/pagina.ts`) = `LecturaPagina` +
  `urlFinal`, `estadoHttp`, `motivo` (por qué no abrió), `respuestaMs`, `nombreSitio`, `h1[]`, `logoUrl`,
  `imagenPrincipal` (og:image), `icono`, `temaColor`, `tipografias[]` (nombres limpios: "Futura", "Open Sans"),
  `plataforma` ("WordPress", "Wix.com Website Builder", "Shopify"…), `subdominioGratis`, `mapas[]` (ligas a
  Google Maps), `enlaceResenas`, `enlacesWhatsapp[]`, `formularios`,
  `senales: { cotiza, precios, tienda, agenda, enConstruccion, avisoPrivacidad, pixelMeta, etiquetaGoogleAds }`,
  `datosNegocio: { tipo, nombre, telefono, direccion, horario[] } | null` (schema.org de la página),
  `capturaId` (captura de la página en celular, de PageSpeed), `medicion` y `motivoVelocidad`.
  `telefonos` como "222 123 4567"; `whatsapp` como `https://wa.me/52XXXXXXXXXX`; `colores` en HEX mayúsculas,
  solo de marca (sin blancos, negros, grises, ni colores de la plataforma —azul de Wix— o de botones de
  Facebook/WhatsApp/Instagram). En Wix se usa la paleta del tema. El logo nunca es un icono genérico (.ico).
  La lectura con velocidad la hace Infraestructura; las demás ramas reusan la que esté fresca (6 h).
  `intentos: 2` si se reintentó y aun así no abrió.
- **`instagram` · `facebook` · `tiktok`** → `LecturaPerfilAmplia` (`server/herramientas/apify.ts`) =
  `LecturaPerfil` + `publicacionesLeidas` (**false = no se pudieron ver, no es lo mismo que "no tiene"**),
  `totalPublicaciones`, `siguiendo`, `fotoPerfilUrl`, `enlaces[]` (todas las ligas de la biografía),
  `categoria`, `esNegocio`, `verificada`, `privada`, `destacadas` (historias destacadas IG), `videos`,
  `telefono`, `correo`, `direccion`, `calificacion` (FB). Cada publicación trae además `imagenUrl` (caduca),
  `tipo` ('foto' | 'video' | 'carrusel'), `comentarios`, `fijada`. **Siempre se bajan las mismas imágenes
  en todas las ramas**: foto de perfil (`fotoPerfilId`) + `imagenId` de las 6 primeras publicaciones de
  Instagram y 3 de Facebook y TikTok. Fechas ISO completas. `ultimaPublicacion` ignora las fijadas.
  Si se leyó de una captura del dueño: `comoSeLeyo: 'captura'` y solo trae lo visible (sin publicaciones).
  Si hoy no se puede releer, se usa la lectura anterior de hasta 7 días (se dice de qué fecha es).
- **`google`** → `LecturaFichaAmplia` (`server/herramientas/apify.ts`) = `LecturaFichaGoogle` +
  `categorias[]`, `cerradoPermanente`, `cerradoTemporal`, `sinReclamar` (Google muestra "¿Es tu negocio?"),
  `cid`, `imagenUrl`, `distribucion` (reseñas por estrella), `busqueda` (si se encontró buscando), `ciudad`,
  `estado`, `codigoPostal`, `confirmadaPor` y `abiertaDesde` (el enlace con que se abrió).
  Reseñas: las 20 más recientes, `texto: ''` si solo dejó estrellas; `respondida`/`respuesta` del dueño.
  Solo guardo `google` si la ficha es la confirmada, la que enlaza su página, o coincide por teléfono o página
  (nunca solo por nombre). Una guardada que ya no se confirma se borra al volver a revisar.

### Perfil (`ctx.guardarPerfil`) — solo llena lo que falta, nunca pisa lo del dueño
Solo de fuentes confirmadas (ficha con `confirmadaPor`, su página si es activo, sus perfiles confirmados).
`telefono` (ficha → página → Facebook), `direccion`, `horario` ("lunes: 9–19; …"), `correo`,
`fotos` (ids de publicaciones de perfiles confirmados, máx. 12), `logoActualId` (logo de su página → foto
de perfil de Instagram → de Facebook) y `marca` (KitMarca `origen: 'detectada'` con los colores y
tipografías de su página; solo si no hay marca o es la neutra).

### Herramientas que otros usan
- `server/herramientas/colores.ts`: `nombreColor(hex)` ("dorado", "azul cielo"…), `nombresDeColores(hexes)`,
  `coloresDeImagen(bytes, mime)` (JPEG, PNG, SVG), `medidasDeImagen(bytes)` (PNG, JPEG, GIF, WebP). Puras, sin red:
  le pueden servir al carril E para la paleta y el manual.
- `revisarDominio(d)` (firma intacta) agrega opcionales: `como` ('rdap'|'whois'|'dns'), `registrador`,
  `titular`, `creado`, `vence`. En .mx `fuenteUrl` es `null` (WHOIS no tiene dirección web). ~1 s.
- `revisarUsuario(red, usuario)` (firma intacta): YouTube, X, LinkedIn y Pinterest sin llave; Instagram,
  TikTok y Facebook con Apify (10–30 s; **llámala en paralelo**), sin token → `no_pude_confirmar`.

### Actores de Apify (capa gratuita; memoria baja; si la capa está llena, espera y reintenta hasta 3 veces)
| Para | Actor | Pide | Precio aprox. |
| --- | --- | --- | --- |
| Instagram | `apify/instagram-profile-scraper` (512 MB) | 1 perfil (trae ~12 publicaciones) | US$0.0026 |
| Facebook | `apify/facebook-pages-scraper` + `apify/facebook-posts-scraper` | 1 página + 6 publicaciones | US$0.012 + 6×0.005 |
| TikTok | `clockworks/tiktok-profile-scraper` | 8 videos | 8×US$0.003 |
| Google Maps | `compass/crawler-google-places` (2 GB) | 1 ficha (2 si se busca por nombre) + 20 reseñas | centavos |
| Búsqueda en Google | `apify/google-search-scraper` | 1 página por búsqueda (2 búsquedas) | centavos |
| Anuncios | `apify/facebook-ads-scraper` | solo el total de anuncios activos de su página | US$0.0058 |

Tiempo máximo ~60–85 s por lectura; caché de 15 min dentro del mismo proceso.

### Criterios del semáforo (resumen)
- `redes.cuales`: tabla del plan §5 por tipo de negocio (1 a 4 redes). Verde si está en las 2 principales y le
  falta como mucho una; rojo si no está en ninguna de las que le sirven.
- `redes.frecuencia` (firme, por fechas reales): verde si la última fue hace ≤ 7 días y lleva ≥ 4 en 30 días;
  amarillo si ≤ 30 días (o si otra red suya lleva > 2 meses abandonada); rojo si > 30 días.
- `redes.contenido`: % de publicaciones que invitan a pedir/escribir (≥ 50 % verde); el agente mira las imágenes.
- `visibilidad.resenas` (firme): rojo si < 4.0 ★, < 5 reseñas o ≥ 2 bajas sin respuesta; amarillo si < 4.5 ★,
  < 20 reseñas, > 30 % sin respuesta o 1 baja sin respuesta. Alerta `resena_sin_responder`.
- `visibilidad.google` (firme, búsqueda real de hoy): nombre + ciudad y "giro en ciudad".
- `visibilidad.datos`: teléfono o dirección distintos → rojo + alerta `datos_distintos`; huecos → amarillo.
- `publicidad.anuncios`: biblioteca pública de Meta; si no se puede, se pregunta al dueño con botones
  (`anuncios_si|no|antes`); su respuesta se lee de `perfil.notas.anuncios`.
- `marca.registro`: `perfil.marcaRegistrada` (o `perfil.notas.marca_registrada`); si falta, pregunta con botones.
- Marca lee lo que contestó el dueño (H-43): `perfil.notas.logo === 'no'` → `marca.logo` rojo firme;
  `perfil.redesQueUsa` sin redes donde se publica (vacío o solo WhatsApp) y sin perfiles confirmados →
  `marca.plantillas` rojo firme; sin logo, ni página ni redes → `marca.colores` y `marca.manual` rojo firme.
