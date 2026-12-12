# Carril AH · avance
Actualizado: 10:05 (sábado 12 de diciembre). Tipos limpios (`web/src/estado server/rutas server/app.ts`);
`npx vitest run web/src/estado server/rutas pruebas --maxWorkers=2`: 9 archivos, 56 pruebas en verde.
Mis servidores (8794, 5194) y navegadores, apagados.

## Ya funciona

**1. El sondeo pregunta según lo que pasa** (`web/src/estado/ritmo.ts`, funciones puras; lo usa `web/src/estado/index.ts`).
- Algo vivo → cada 1.5 s, igual que antes. Cuenta como vivo: una habitación revisando o construyendo, una
  solución en manos de la Inspectora, alguien con su frase viva («Pensando…»), el equipo entrando (`llamado`) o
  el último mensaje de una plática es del dueño y tiene menos de 5 min (por contestar). `Hormiga.estado ===
  'trabajando'` NO sirve para esto: también vale mientras una habitación espera turno.
- Acción del dueño (mensaje, lista, tareas, botones de ficha y de habitación, revisión, subir archivo, marcar
  descargado) → se pregunta al terminar, de inmediato, y vuelve el ritmo rápido.
- Quieto → 1.5 s los primeros 20 s después de la última acción o novedad; luego 3 s, 6 s (desde 1 min), 15 s
  (desde 3 min), 30 s (desde 8 min) y 60 s (desde 15 min). Algo «vivo» que lleva 5 min sin una sola novedad
  deja de contar como vivo (no se queda rápido para siempre).
- Oculto → en pausa. Al volver pregunta de inmediato y trae la foto completa.
- Por si el navegador avisa mal que está oculto: si el dueño toca la pantalla (dedo, ratón, teclado, rueda)
  cuenta como vista 60 s, y si llevaba más de 10 s sin preguntar, pregunta ya.
- Foto completa solo al abrir, al volver, tras un fallo y cada 5 min de red de seguridad (antes cada 20 s).
- Ya no se pueden juntar dos sondeos a la vez (antes, volver a la pestaña con una pregunta en camino arrancaba
  un segundo ciclo que duraba para siempre).
- Simulado (`?simulado`): igual que antes (cada 300 ms, foto cada 20 s, oculto sin preguntar).
- Panel de Deska: igual, por `plataforma.visible()` y `plataforma.alCambiarVisibilidad`.
- Pruebas: `npx vitest run web/src/estado --maxWorkers=2` (12).

**2. El servidor contesta el sondeo más barato** (`server/app.ts`).
- `GET /api/negocios/:id`, `GET /api/negocios/:id/eventos`, `GET /f/…` y `GET /recursos/…` ya no esperan a
  `prepararRegistro()`: una función recién despierta que solo recibe sondeos no carga las piezas de los
  carriles (IA, dibujo de imágenes, PDF). Los trabajos las cargan solos (`listo` en `server/registro.ts`), y lo
  que cambia algo (o `/api/salud`, `/paquete`) sigue cargándolas.

**3. La red de Vercel puede guardar los archivos** (`server/rutas/archivos.ts`).
- La documentación de Vercel dice que la respuesta de una función solo se guarda en su red con `s-maxage` (con
  `max-age` solo la guarda el navegador). Antes `/f/…` mandaba `public, max-age=31536000, immutable`: cada
  imagen despertaba a la función. Ahora `/f/…` lleva `s-maxage=31536000` y `/recursos/…` `s-maxage=86400`.
  Los 404 no se guardan; la API sigue `no-store`.
- Pruebas: `npx vitest run server/rutas --maxWorkers=2` (`ahorro.test.ts`, 5).

## Medido (guion `tmp/AH/medir.mjs`, servidor local 8794 con IA simulada, Chrome sin cabeza a 1100 × 720)

Peticiones de UNA pestaña (`tmp/AH/medida-antes*.json` y `medida-despues.json`):

| Situación | Antes | Después |
| --- | --- | --- |
| Quieta, minuto 1 / 2 / 3 | 39 / 40 / — por minuto (3 eran foto completa) | 24 / 10 / 10 |
| Quieta, una hora (calculado con `ritmo.ts`, prueba) | ~2,400 | ~125, y luego 60 por hora |
| Trabajando (Marca y Redes revisan y construyen) | 16.5 por minuto | 18.2 por minuto (igual de viva) |
| Oculta, un minuto | 6 (4 sondeos y 2 fotos) | 0 |
| Al volver a la pestaña | pregunta a los 235 ms (solo lo nuevo) | pregunta a los 35 ms (foto completa) |

«Trabajando» sale menos de 40 por minuto en los dos casos porque mi servidor local se bloquea mientras dibuja
imágenes y cada pregunta espera su turno; lo que importa es que antes y después dan lo mismo.
`?simulado` revisado en el navegador: sin errores, cero peticiones al servidor (`tmp/AH/revisar.mjs`).
**Sin comprobar en el navegador:** que una acción del dueño haga preguntar al instante (no encontré la caja de
mensaje con el guion). Está en el código (`trasAccion` en cada acción) pero no lo vi pasar.

## Falta / bloqueado

- La página pública y sus letras (`seguridad.ts`, `publico.ts`) tampoco las guarda la red: pedido a D6 en
  `docs/pedidos.md` (una línea cada una, con el detalle).
- Que la red de verdad guarda los archivos (`x-vercel-cache: HIT`) solo se puede ver ya publicado.
- No toqué `server/nucleo` ni `server/trabajos` (son del coordinador). Idea para después: `leerEventos` lee
  `estado->>'ultimoEvento'`, y eso obliga a Postgres a abrir el estado completo en cada sondeo; con
  `SELECT max(id) FROM evento WHERE negocio_id = $1` (usa la llave primaria) saldría casi gratis.

## Decisiones

- Nada cambió en lo que exporta `web/src/estado/index.ts`. `ritmo.ts` es nuevo y solo lo usa `index.ts`.
- Escalones y ventanas en constantes al principio de `ritmo.ts`, para afinarlos sin tocar la lógica.

## AH2 · oculto ya no congela (12 dic, cierre)

**Por qué.** Con la pausa total, si el navegador de Deska o el panel (`sdk().visible`) dicen «oculto» mientras el
dueño sí mira, la pantalla se congelaba. Ahora (`web/src/estado/ritmo.ts`, `esperaSiguiente`):
- Oculto + algo vivo → cada **8 s**. Oculto + quieto → la misma escalera, pero nunca más seguido que **30 s**
  (60 s pasado el cuarto de hora). Oculto + quieto más de **30 min** → pausa (una pestaña olvidada no pregunta
  para siempre). Constantes `OCULTO_VIVO_MS`, `OCULTO_MINIMO_MS`, `OCULTO_PAUSA_MS`.
- Visible y simulado: sin cambios.
- `latido` (`index.ts`) ya no decide con `visible`: si el reloj sonó, pregunta (salvo simulado oculto, como
  antes). Siguen `enCamino`/`otraVez`, foto pedida y fallos. Al tocar la pantalla estando en pausa, trae foto
  completa.
- Pruebas: `npx vitest run web/src/estado --maxWorkers=2` (15). Una hora oculta y quieta: ~45 preguntas y pausa.

**Medido** (`tmp/AH2/medir.mjs` y `medir2.mjs`, servidor local 8794 con IA simulada, Chrome sin cabeza;
detalle en `tmp/AH2/medida*.json`):
- (a) Visible con trabajo vivo: cada 1.5 s (25 en el minuto; el trabajo con IA simulada duró ~40 s, luego 3 s).
- (b) Oculta con trabajo vivo (5 hormiguitas activadas ya oculta): preguntas a 8.1 s y 8.2 s mientras hubo
  trabajo. La primera tardó 30 s porque la pestaña ya estaba oculta y quieta cuando arrancó el trabajo (por eso
  4 preguntas en ese minuto).
- (c) Oculta y quieta: cada 30.0 s (3 en 2 min).
- Al volver: foto completa a los 297 ms.
- Acción del dueño (mensaje a la Gerenta, clic por código sin ratón ni teclado, para que no cuente como
  toque): pregunta a los **88 ms** de terminar el envío (la siguiente programada tocaba 1.2 s después),
  luego 1.5 s. Lo que AH no alcanzó a ver, ya visto.
- **No probado:** la pausa a los 30 min en el navegador (solo en pruebas), el panel de Deska real y «Después»
  en una ficha (es el mismo `trasAccion`).
