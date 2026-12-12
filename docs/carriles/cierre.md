# Vuelta de cierre · sábado 09:30

Seis carriles con Opus 5.5 trabajando a la vez en esta misma carpeta. El coordinador integra, hace los commits y
es el único que decide cuándo se publica. Lee primero `AGENTS.md`; aquí va lo que cambia en esta vuelta.

## Reglas de esta vuelta (se suman a `AGENTS.md`)

1. **Lo publicado no se toca.** Es de los jueces y solo el coordinador publica y prueba ahí. Desde las 10:06 vive
   en `https://hormigia.vercel.app` (la dirección anterior, `deskant.vercel.app`, solo reenvía). Prohibido: el
   comando `vercel`, publicar, y **cualquier** petición a esas dos direcciones (navegador, `curl`, scripts,
   recorridos, el panel compilado para producción), salvo encargo expreso del coordinador.
   **Todo se prueba en tu máquina, con tu puerto.**
2. **Nunca la base de datos de producción.** `.env.local` trae `DATABASE_URL` (la base publicada). Para usar la IA
   de verdad sin tocar esa base, arranca así (la variable de la línea gana sobre el archivo):
   `DATABASE_URL=local PUERTO_API=<tu puerto> npx tsx --env-file=.env.local server/dev.ts`
   El arnés (`server/arnes.ts`) no usa base de datos: ahí basta `--env-file=.env.local`.
3. **IA de verdad, con medida.** Es la misma llave que usa el producto publicado (los jueces): la plomería se
   prueba con la IA simulada; la IA de verdad solo para comprobar el resultado final, **una llamada a la vez**
   (nada en paralelo) y sin repetir recorridos completos.
4. **Memoria.** La máquina tiene 7.3 GB y somos seis. Un comando pesado a la vez; `npm run tipos:carril -- <carpetas>`
   (toma turno solo); `npx vitest run <tu carpeta> --maxWorkers=2`; cierra tus servidores y navegadores al acabar
   cada prueba. Hay un guardián que cierra procesos si la memoria se acaba: si te cierra algo, reintenta.
5. **No `npm run build:panel`**: escribe en `panel/`, que es la carpeta que el dueño envía a Deska. Tampoco
   `npm run build:vercel`. Si necesitas una compilación, pídela en `docs/pedidos.md`.
6. **Cambios chicos y probados.** Es la entrega: nada de reescrituras. Cada cambio se prueba de verdad (arnés o
   navegador en local) y deja tus pruebas en verde. Lo que no alcance se deja como estaba y se anota.
7. **Solo tus carpetas, nada de git para cambiar, nada de instalar, nada de abrir otros agentes** (`AGENTS.md` §3).
   Lo que necesites de otro carril: una línea al final de `docs/pedidos.md` (`- [X → Y] qué y por qué`).
8. **Bitácora** en `docs/avance/<carril>.md` en cada hito. Respuesta final en español llano: qué quedó
   funcionando, cómo probarlo, qué falta y qué decidiste. Sin dar por hecho lo que no probaste.

Navegador para capturas: Playwright ya está en `tmp/G/deska-panels-examples/node_modules` (canal `chrome`,
sin cabeza); hay ejemplos de uso en `scripts/panel/`. Tus archivos temporales, en `tmp/<carril>/`.

## Lo que dijo el dueño hoy (contexto de todos)

- Usó el producto tres veces con negocios distintos y sintió **"las mismas respuestas para todo"**: la página
  "sin fotos, sin estilo, sin personalidad", el logo igual. Quiere **más personalización**: que cada negocio se
  vea y se lea distinto.
- **"Hazlo de nuevo" le devolvía lo mismo** y no hacía caso de lo que pedía. Arreglo general ya hecho en
  `server/orquesta/index.ts` (`iaConPedido`): al rehacer, el pedido del dueño acompaña toda llamada de IA de esa
  construcción; `ctx.instruccion` trae el pedido, `ctx.anterior` la versión de antes, y `partesInstruccion()` en
  `server/entregables/marca/apoyo.ts` separa el pedido del dueño de las correcciones de calidad. Sin comentario,
  la instrucción es «Hazlo de nuevo con otra propuesta distinta.». Logo, paleta, fotos y estilo de la página ya
  obedecen; **falta comprobar y afinar lo demás**.
- La ficha ahora tiene **dos pasos** («Lo que encontré» / «Mi propuesta») con los botones al final. El trabajo
  personalizado nunca aparece "terminado".
- Ya no quiere pruebas contra lo publicado: de ahí la regla 1.

## Carriles

| Carril | Cuenta | Carpetas que puede editar | Puertos |
| --- | --- | --- | --- |
| **AH** Ahorro del servidor publicado | Claude Code | `web/src/estado/**` (menos `simulado.ts`), `server/rutas/**` (menos `publico.ts`), `server/app.ts` | api 8794 · web 5194 |
| **L** Probar en tu compu y respaldo | Claude Code | nuevos: `server/local.ts`, `scripts/local/**`, lanzadores `*.cmd` en la raíz, `respaldo/**`, `docs/probar-en-tu-compu.md`, `docs/respaldo.md` | 8795 · 5195 · copia del dueño 8800 |
| **D6** Página con personalidad | Equipo | `server/entregables/landing/**`, `server/rutas/publico.ts`, `recursos/landing/**` | api 8785 · web 5185 |
| **F6** Redes, Google y Publicidad | Equipo | `server/entregables/{redes,google,publicidad}/**` | api 8788 · web 5188 |
| **E4** Marca y motor de plantillas | Club | `server/render/**`, `server/entregables/marca/**`, `recursos/{fuentes,arte,wasm}/**` | api 8786 · web 5187 |
| **A6** Interfaz: recorrido en local y arreglos | Club | `web/src/App.tsx`, `web/src/{inicio,barra,dock,guia,trabajo,platica,resumen,ui,hormiguero}/**`, `web/src/estilos/**` (menos `tokens.css`), `web/src/estado/simulado.ts`, `shared/ejemplo.ts`, `docs/pruebas/cierre.md` | api 8791 · web 5191 |

---

### AH · Que lo publicado gaste lo mínimo

**Problema.** El medidor que se acaba es el tiempo de cómputo de las funciones. Cada pestaña abierta le pregunta
al servidor **cada 1.5 s para siempre**, haya o no algo pasando (`web/src/estado/index.ts`: `CADA_MS`, 8 s con la
ventana oculta, y una foto completa del estado cada 20 s con `FOTO_CADA_MS`). Una pestaña olvidada gasta sola.

**Meta.** Una pestaña donde no pasa nada cuesta casi nada; una donde las hormiguitas trabajan se siente igual de
viva que hoy. Sin cambiar lo que el dueño ve.

1. **Mide primero** contra tu servidor local: peticiones por minuto de una pestaña quieta, una trabajando y una
   oculta (guarda el guion en `tmp/AH/`). Repite al final y reporta antes → después.
2. **Ritmo según lo que pasa**: rápido solo mientras hay algo vivo (hormiguitas trabajando, cámaras revisando o
   construyendo, la Gerenta por contestar) y un rato después de cada acción del dueño; quieto → cada vez más
   espaciado; oculto → en pausa (ya se reanuda al volver, ver `alCambiarVisibilidad`). Toda acción del dueño
   pregunta de inmediato y regresa al ritmo rápido. Nada puede quedarse congelado: si el servidor sigue solo con
   el siguiente trabajo, la pantalla lo tiene que ver pronto.
3. **La foto completa**, solo cuando hace falta (al abrir, al volver, tras un fallo y muy de vez en cuando).
4. **Servidor**: que contestar `/eventos` sea lo más barato posible (revisa qué se hace en cada petición en
   `server/app.ts` y `server/rutas/`), y que lo que no cambia (archivos `/f/…`) lo pueda guardar la red de
   Vercel para no despertar a la función. Lo privado y los borradores siguen sin guardarse. Si hace falta tocar
   la página pública (`publico.ts`, `server/entregables/landing/seguridad.ts`), pídeselo a D6 en `docs/pedidos.md`.
5. El modo simulado (`ES_SIMULADO`) y el panel de Deska (`plataforma.visible()`) deben seguir funcionando igual.
6. Pruebas de la lógica del ritmo (función pura) junto a tu código.

---

### L · Probar en tu compu, y un respaldo para los jueces

**Primero (P0): «Probar en mi compu».** El dueño (no técnico, Windows 11) hace doble clic en UN archivo de la
carpeta del proyecto y se le abre el producto completo en su navegador, corriendo en su máquina: IA de verdad
(llaves de `.env.local`), **datos locales** (nunca la base publicada, nunca Vercel). Cerrar la ventana lo apaga.

- Un servidor de un solo puerto que sirva la interfaz compilada y todo lo demás (`/api`, `/f`, `/s`, `/l`,
  `/recursos`): `server/local.ts`, apoyado en `app` de `server/app.ts` (como `server/dev.ts`). No edites
  `server/app.ts` (es de AH) ni `server/db/**`.
- **Lo que corre el dueño es una copia congelada**, no los archivos que otros agentes están editando: un paso
  «preparar» (compila la interfaz y empaqueta el servidor, ver `scripts/construir-servidor.mjs`) que deja la copia
  en una carpeta fuera de git (`.datos/` y `tmp/` ya están ignoradas), y un paso «arrancar» que solo corre esa
  copia. El coordinador vuelve a «preparar» en cada integración. `recursos/` se lee en ejecución con `rutaRecurso()`.
- Datos en disco (`DATOS_LOCALES`), y que `DATABASE_URL` de `.env.local` **no** se use (fíltrala al arrancar).
- Escucha en `127.0.0.1:8800`; abre el navegador solo; la ventana dice en español llano qué está pasando y que
  esto **no gasta Vercel**. Opcional (P1): modo «desde mi celular en el mismo Wi‑Fi».
- Pruébalo de verdad: arranca desde el lanzador, abre con Playwright, crea un negocio (IA simulada) y avanza;
  con IA real comprueba el arranque y un turno de plática. Guía corta en `docs/probar-en-tu-compu.md`.

**Después (P0): el respaldo.** Si lo publicado dejara de abrir, los jueces necesitan otra liga.

- **Demostración estática**: la interfaz con el negocio de ejemplo (`VITE_SIMULADO=1`, sin servidor) compilada
  para funcionar desde una subcarpeta de cualquier hospedaje estático (GitHub Pages: `/deskathon-business/`).
  Déjala en `tmp/L/demo/`, comprobada sirviéndola desde una subcarpeta. No la publiques: eso lo hace el
  coordinador. No edites `vite.config.ts` ni `package.json` (usa opciones de línea o un guion propio).
- **Copia completa en otro servicio gratuito** (con IA de verdad): investiga en la documentación oficial qué
  servicio sirve HOY sin tarjeta ni pago. Candidatos: Hugging Face Spaces con Docker (más CPU y memoria; revisa
  los puertos de salida permitidos: si no deja llegar a Postgres, los datos viven dentro del contenedor),
  Render (servicio web gratuito: poca CPU, se duerme) y Koyeb. Criterios: sin tarjeta; que aguante dibujar
  imágenes (satori, resvg, pdf-lib) y hasta 3 trabajos a la vez; liga https fija; que el dueño lo deje andando
  en 10 minutos de clics; las llaves solo en los ajustes del servicio. Elige UNO, deja sus archivos en
  `respaldo/` y la guía paso a paso en `docs/respaldo.md` (nombres exactos de botones, qué pegar y dónde, cuánto
  tarda, cómo saber que quedó, cómo actualizar). **No crees cuentas ni publiques nada.** Di con claridad qué
  parte no pudiste probar.

---

### D6 · Página con personalidad

El dueño: *"la página web la veo igual, no tiene fotos, no tiene estilo, no tiene personalidad"*.

Hecho hoy, con prisa: fotos de uso libre para cualquier giro (`fotos-libres.ts`, rotuladas «Imágenes
ilustrativas» con crédito) y estilo a pedido (`estilo.ts`, `esquema.ts`, `dibujar.ts`, `constructora.ts`, commit
`2b802df`: tema oscuro y familia de composición con «más oscura», «más elegante», «más sencilla», «más cálida»,
«industrial»). **Lo del estilo lo dejó a medias otro agente y se integró sin revisión visual completa.**

1. **Comprueba lo de hoy de verdad**: `npx vitest run server/entregables/landing server/rutas --maxWorkers=2`;
   con el arnés y la IA real arma la página de tres negocios ficticios muy distintos, primera versión y rehechas
   con pedidos; captura en 390 × 844 y en escritorio y **mira las capturas**: contraste, texto legible, fotos con
   su crédito, nada roto en oscuro. Corrige lo que encuentres.
2. **Personalidad desde la primera versión**, sin que el dueño pida nada: tres negocios distintos deben dar tres
   páginas claramente distintas (familia de composición, colores y letras del kit de marca, portada con foto
   cuando la hay). Revisa que la página use de verdad la paleta y las letras del kit (`ctx.kit`).
3. **Rehacer sin comentario** entrega otra propuesta que se nota distinta; con comentario, lo que se pidió.
4. Intacto: nunca inventar datos; fotos ajenas solo de ambiente y rotuladas; contenido escapado; `seguridad.ts`
   (la página y su borrador no mandan `frame-ancestors`; el cotizador publicado sí `frame-ancestors *`); el tope
   de ~270 s. Atiende lo que AH pida sobre guardar la página pública en la red.

---

### F6 · Redes, Google y Publicidad

La misma queja aplicada a lo tuyo: semana 1 (calendario y 7 publicaciones con imagen, texto y hashtags),
perfiles, usuario, historias y guiones, ficha de Google, respuestas a reseñas, QR, búsquedas, datos iguales,
asistentes de IA y anuncios.

1. **Rehacer**: en cada constructora, con pedido cambia lo pedido (texto **e** imagen); sin pedido sale una
   propuesta que se nota distinta. Compruébalo con el arnés y la IA real en dos o tres negocios ficticios.
2. **Personalización de la primera versión**: las 7 imágenes no pueden ser la misma plantilla con otro texto para
   todos; que cambien composición y tratamiento según el kit (colores, letras, logo elegido) y el giro, y que los
   textos usen la voz de la marca. Revisa que el kit del dueño de verdad se use.
3. Texto legible en las imágenes, sin desbordes, con acentos.
4. Nunca inventar precios, promociones, teléfonos ni reseñas.
5. El motor de plantillas es de E4 (`server/render/**`): no lo edites; pídele lo que falte en `docs/pedidos.md`.

---

### E4 · Marca y motor de plantillas

1. **Comprueba lo de hoy**: logo a la medida (dibujo de la IA que el servidor limpia: solo geometría y los dos
   colores de la marca, sin texto, estilos ni enlaces; eso no se relaja) y paleta que parte del mundo del negocio
   y cambia al rehacer. `npx vitest run server/entregables/marca --maxWorkers=2` y tres negocios ficticios con IA real.
2. **Lo demás de marca**: textos (eslogan, descripciones, voz), manual de una página (PDF), plantillas,
   registro de marca. Rehacer obedece; la primera versión no se ve igual para todos (el manual usa la paleta, las
   letras y el logo elegidos; no una maqueta idéntica).
3. **Variedad en el motor de plantillas** para F6 (composiciones distintas), sin romper lo que ya llama.
   Atiende sus pedidos en `docs/pedidos.md`.

---

### A6 · Interfaz: recorrido completo en local y arreglos

1. Recorre el producto como dueño **en local**: primero simulado (`?simulado`), luego contra tu servidor local con
   IA real **un** recorrido completo con un negocio ficticio, en 390 × 844 y en 1100 × 720. A las cuentas reales
   que encuentre la Gerenta contesta «No, es otro»; no publiques la página de un negocio real.
2. Revisa lo de hoy en todos los tipos de ficha (opciones, paleta, página, textos, calendario, ficha de Google,
   anuncios, trabajo personalizado): dos pasos, lo pendiente a la vista («Ya casi: te falta una cosa aquí» →
   «Ver mi tarea ↓»), botones al final, «Hazlo de nuevo» con su caja y la versión nueva con «Versión N · con lo que
   pediste…». **Trabajo personalizado ya aprobado**: debe mostrar «¿Te hago otro trabajo?», la caja de pedido y
   «Trabajos anteriores», y su sala «+ Pídeme algo» (nadie lo ha visto todavía en pantalla: captúralo). Hormiguita
   delante de las miniaturas. Tarjetas de opción legibles.
3. Conocido: dentro del panel de Deska la página incrustada se dibuja encima de todo; al desplazar la ficha tapa
   el dock. Busca un arreglo seguro (por ejemplo, soltarla u ocultarla cuando su recuadro queda fuera de la zona
   visible de la ficha). No compiles el panel: revisa el camino de `plataforma.incrustar` y deja la prueba al
   coordinador.
4. Arregla lo que sea de tus carpetas. Lo del servidor va a `docs/pedidos.md` con `[A6 → carril]` y queda
   anotado en `docs/pruebas/cierre.md` con su captura.
