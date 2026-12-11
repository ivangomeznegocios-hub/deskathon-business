# Listo para producción · pruebas del carril P

Actualizado: 17:35 (11 de diciembre).

Hasta hoy todo se había probado en un solo proceso, en Windows, con PGlite dentro del proceso. En producción
(Vercel + Neon) cada petición y cada trabajo corre en su propia invocación, con Postgres de verdad por red, disco
de solo lectura y Linux. Aquí se reprodujo eso en local y se corrigió lo que falló.

## Cómo repetir cada prueba

| Prueba | Comando |
| --- | --- |
| Preparar Postgres de verdad (una sola vez) | `npm install --prefix tmp/P embedded-postgres@17.12.0-beta.19` |
| Prender Postgres (imprime la `DATABASE_URL`) | `node pruebas/frio/base.mjs iniciar` (también `vaciar`, `url`, `parar`) |
| 1 · Recorrido en un proceso contra Postgres | `DATABASE_URL="$(node pruebas/frio/base.mjs url)" PUERTO_API=8792 npx tsx server/dev.ts` y, en otra terminal, `npx tsx pruebas/recorrido.ts --base=http://127.0.0.1:8792 --aprobar` |
| 2 · **Modo frío de punta a punta** (un proceso nuevo por petición) | `node pruebas/frio/frio.mjs --limpia` |
| 4 · **Aguante**: dos negocios a la vez + un trabajo matado a la mitad | `node pruebas/frio/frio.mjs --limpia --aguante` (o `--modo=azar`: procesos que no comparten memoria pero no arrancan uno por petición) |
| Revisar la fila y los datos de la base | `node pruebas/frio/revisar-fila.mjs` |
| Pruebas de siempre (PGlite) | `npx vitest run pruebas shared` |

`frio.mjs` prende Postgres solo, arma la función, corre el recorrido del dueño (IA simulada, sin costo), revisa la
fila y sale con código 0 si todo cuadra. Bitácoras en `tmp/P/` (`frio.log`, `recorrido-*.log`).

El modo frío (`pruebas/frio/servidor.mjs`, puerto 8793) arma la función con el mismo empaquetador que
`npm run build:vercel` y la sirve como Vercel (`/api`, `/s`, `/l`, `/f` → `/api?__ruta=…`). Cada petición cae en
un proceso que nunca atendió otra y que muere al contestar (`pruebas/frio/trabajador.cjs`), con:
- disco de solo lectura (escribir fuera de la carpeta temporal del sistema truena con `EROFS` y se reporta);
- nombres de archivo que distinguen mayúsculas (como Linux) dentro de la función;
- sin `node_modules` (solo lo que trae el paquete);
- `waitUntil` y plazo de `@vercel/functions` como en Vercel, y tope de 300 s por invocación;
- las llamadas internas de la fila (`/api/interno/trabajos/correr`) llegan al mismo servidor (`URL_PUBLICA`) y
  también corren cada una en su proceso; si quien llama se va, la invocación sigue (Vercel no cancela).

La máquina de pruebas es compartida y anda sin memoria libre: el modo frío limita los procesos vivos (5, o
`--max-vivos=N`), deja siempre uno para lo que pide el dueño y mide aparte la espera por un proceso libre, que en
Vercel no existe.

Postgres local: versión 17, SSL obligatorio (`hostssl`), contraseña SCRAM; la conexión usa
`sslmode=verify-full` con nuestra propia autoridad (igual de estricto que `sslmode=require` con `pg` 8 contra
Neon). Datos en `tmp/P/pgdata`, puerto 5544.

## Resultados

| Prueba | Resultado |
| --- | --- |
| 1 · Un proceso + Postgres (antes de los arreglos) | Resumen en 53 s, 527 eventos, 43 trabajos hechos |
| 1 · Un proceso + Postgres (con todos los arreglos) | Resumen en 59 s, 520 eventos, 47 trabajos hechos, fila sin problemas |
| Archivos (BYTEA) | PNG de 66 B y PDF de 300 KB con todos los valores de byte: suben y bajan **idénticos**; 34 archivos generados bajan completos con su tipo; `/s/…` y `/l/…` contestan 200 |
| 2 · Frío, antes de los arreglos | **181 llamadas internas** para ~40 trabajos; el recorrido se atoró |
| 2 · Frío, con los arreglos | Resumen en 231 s, 603 eventos, 39 trabajos hechos, 160 peticiones **todas 200**, 79 llamadas internas |
| 4 · Aguante, un proceso por petición | Los dos negocios llegaron al resumen (371 s y 352 s); 72 trabajos hechos; el trabajo matado se rescató (intento 2); 1 respuesta 500 y 1 proceso caído, los dos por **falta de memoria de la máquina** (ver abajo) |
| 4 · Aguante, procesos al azar (con el último arreglo) | Los dos negocios llegaron al resumen (71 s y 125 s, el segundo esperó al vigilante); 80 trabajos hechos; trabajo matado rescatado; **cero 500**; lo que pide el dueño: 338 ms en promedio |

En todas las corridas en frío: **cero escrituras a disco, cero problemas de mayúsculas**, la función cargó completa
(9.8 MB, ~1 s por proceso, ~72 MB de memoria), ningún dato de un negocio apareció en el otro, ningún trabajo
quedó atorado ni corrió dos veces encimado, eventos sin huecos.

Sobre las dos fallas del aguante en modo "un proceso por petición": a las 17:14 la máquina compartida se quedó sin
memoria. El propio Postgres local contestó `out of memory` (código 53200) a una consulta (de ahí el 500) y un
proceso de la función abortó (código `0xC0000409`) mientras atendía un sondeo. El siguiente sondeo del dueño lo
cubrió y no hubo efecto en los datos. No se repitió en la corrida siguiente.

Una corrida tomó el código de la Gerenta a media edición del carril B2 (`SALTAR is not defined`): la Gerenta
siguió con su respaldo y el recorrido terminó. Ese código ya no existe. Ojo: el paquete de producción se arma con
lo que haya en la carpeta, y con un solo carril a medio cambio (una importación rota) **no compila nada**; en
desarrollo (`tsx`) solo se apaga esa pieza.

## Lo que falló y se corrigió (archivo y porqué)

| # | Archivo | Qué fallaba | Arreglo |
| --- | --- | --- | --- |
| 1 | `server/trabajos/index.ts` · `encolar` | PGlite corre una transacción a la vez; Postgres no. 6 encolados simultáneos del mismo carril dejaban **4 trabajos de Gerenta** (la Gerenta contestaba varias veces). Prueba: `tmp/P/carrera-encolar.ts` | Toma el renglón del negocio como candado antes de buscar el pendiente, igual que `tomar`. Después: 1 trabajo |
| 2 | `server/trabajos/index.ts` · `vigilar` | Corre en cada sondeo (cada 1.5 s) y su freno vivía en memoria: publicado, cada sondeo cae en otra invocación y mandaba hasta 5 llamadas internas de más | Solo re-despacha si la fila del negocio lleva 10 s quieta (`REDESPACHO_MS`) con algo listo para arrancar: justo el caso de una llamada perdida |
| 3 | `server/trabajos/index.ts` · `cuantosPuedenArrancar` | Contaba cada pendiente por separado contra el cupo: 1 lugar libre y 5 en espera → 5 llamadas, 4 vacías | Cuenta lo que cabe en el cupo libre (pesados y revisiones). Revisado contra `tomar`: nunca da cero si algo puede arrancar |
| 4 | `server/db/index.ts` · `aplicarEsquema` | Primer despliegue con la base vacía: **3 de 8 arranques simultáneos tronaron** (`duplicate key … pg_type_typname_nsp_index`). Y cada arranque en frío repetía 16 sentencias, con candados de tabla | Una sola consulta revisa si ya está todo; si falta algo, se aplica en una transacción con candado consultivo (sirve con el pooler de Neon). Después: 8 de 8 |
| 5 | `server/db/index.ts` · `attachDatabasePool` | Recomendación de Vercel para `pg`: sin esto, las conexiones inactivas quedan colgadas al congelarse la instancia | Atar el grupo a la invocación; fuera de Vercel no hace nada |
| 6 | `server/db/index.ts` · `tx()` | (a) Mientras una transacción tiene su conexión, `pg` no escucha si esta se cae: un corte de Neon a media transacción **tumba el proceso entero** (`Unhandled 'error' event`; en Fluid se lleva a las demás peticiones de la instancia). (b) Si la instancia se congela a media transacción (la plática lanza `actividad()` sin esperar), el renglón del negocio **queda con candado** y todo ese negocio se detiene hasta que despierte. Prueba: `tmp/P/congelada.cjs` | (a) escucha de `error` durante la transacción; (b) `SET LOCAL idle_in_transaction_session_timeout = '30s'` (en la prueba, con tope de 3 s, la base soltó el candado a los 3 s) y la transacción se registra con `waitUntil` para que termine antes de congelarse |

Después de cada cambio: `npx vitest run pruebas shared` 11 de 11 y `npm run tipos:carril -- server/db server/trabajos`
sin errores.

## Revisión del código de `server/**` (tarea 3)
- **Escrituras a disco:** solo en scripts de demostración (`*/demo*.ts`, `server/arnes.ts`,
  `server/render/generarArte.ts`), que no entran al paquete. Dentro del paquete solo aparecen en bibliotecas de
  Vercel (`@vercel/cli-config`, `@vercel/oidc`) que el servidor no usa. En frío: cero escrituras.
- **`import.meta` y rutas relativas al archivo:** ninguna en el paquete; los recursos se leen con `rutaRecurso()`
  y la función trae `recursos/` junto a ella (`RAIZ_RECURSOS`).
- **Mayúsculas en `recursos/**`:** los 172 archivos están en minúsculas y todo lo que pide el código existe con el
  nombre exacto (fuentes de `server/render/fuentes.ts`, `wasm/resvg.wasm`, `landing/privacidad-base.txt`,
  carpetas de arte). Prueba: `tmp/P/revisar-recursos.ts`. En frío: cero problemas de mayúsculas.
- **Llamadas de red con tiempo límite:** todas lo tienen (`traer` 15 s por omisión con `AbortSignal.timeout`,
  imágenes 15–20 s, WHOIS 8 s de inactividad, dominios 8 s, Apify ≤ 75 s, IA con `limite` del trabajo y tope por
  llamada).
- **270 s por trabajo:** la columna corta cada revisión/construcción con `quedaMs()` y la IA real no inicia una
  llamada si quedan menos de 8 s. Los carriles reciben y usan `ctx.limite`/`quedaMs`.
- **Dependencias de Windows:** ninguna (los `\r\n` son del protocolo WHOIS).
- **Respuestas grandes:** el paquete de descarga se arma en el navegador con enlaces `/f/…`; el archivo más
  pesado generado es de 293 KB y las subidas tienen tope de 4.4 MB, por debajo del límite de 4.5 MB de Vercel.
- Sin pedidos para otros carriles: no encontré nada que fallara publicado en sus carpetas.

## Observaciones (no fallan, pero cuestan)
- **Llamadas internas vacías.** Con procesos al azar (lo más parecido a Vercel con instancias tibias), 26 de 107
  llamadas internas (24 %) no encontraron trabajo: dos despachos al mismo tiempo cuentan los mismos pendientes.
  Cada una es una invocación corta (~1 s, casi sin CPU). Con un proceso por petición la cifra sube a 57 %, pero
  ahí cada llamada esperó ~40 s por un proceso libre en esta máquina y el vigilante la dio por perdida; en Vercel
  no se forman. Para bajarlo del todo haría falta marcar en la base qué trabajo ya tiene su llamada en camino
  (columna nueva); no lo hice para no mover la fila a un día de la entrega.
- **Construcciones repetidas.** En cada recorrido, de 6 a 14 trabajos `construir` encuentran su entregable ya
  hecho y salen sin hacer nada (el orquestador vuelve a planear). Cada uno es una invocación de pocos segundos.
- **Peso por negocio en la base:** ~3.5 MB que se quedan (2.5–3 MB de archivos en `archivo`, ~0.4 MB de eventos,
  ~0.1 MB de versiones; el estado vivo del negocio son ~28 KB). La tabla `negocio` llega a 1.6 MB por las
  versiones viejas del renglón (cada cambio reescribe el estado), pero Postgres las limpia y reutiliza ese lugar.
  Ver riesgos de Neon.

## Riesgos que no se pueden probar aquí (Vercel y Neon)
- **Duración.** La función pide `maxDuration: 300` y los trabajos usan 270 s. Con Fluid compute (lo normal en
  proyectos nuevos) 300 s es el valor por omisión y el máximo en Hobby; en Pro llega a 800 s
  ([límites de Vercel](https://vercel.com/docs/functions/limitations)). Si el proyecto tuviera Fluid apagado,
  revisar el límite del plan y, si hace falta, bajar `SEGUNDOS_TRABAJO`.
- **Llamadas internas.** Cada trabajo es una petición del servidor a sí mismo a
  `https://$VERCEL_PROJECT_PRODUCTION_URL` (o `URL_PUBLICA`). No debe pasar por la protección de despliegues ni
  por un reto anti-bots del firewall. En un despliegue de vista previa, los trabajos se despachan a **producción**.
- **Despacho que no alcanza a salir.** Quien despacha espera 900 ms (`ESPERA_DESPACHO_MS`); si la instancia se
  congela antes de que la llamada salga, el trabajo queda pendiente hasta que la interfaz vuelva a consultar (el
  vigilante lo empuja a los ~10 s de fila quieta). Si el dueño cierra la página, espera a que vuelva: no hay tarea
  programada (cron) que la empuje.
- **Neon:** usar la dirección del pooler (`-pooler` en el host). Todo lo que hace el servidor es compatible con el
  modo transacción (candados consultivos de transacción y `SET LOCAL`, sin `LISTEN`, sin `SET` de sesión).
  `pg` 8 trata `sslmode=require` como `verify-full` (bien con Neon; imprime un aviso una vez por proceso; se quita
  con `sslmode=verify-full`). `channel_binding=require` lo ignora `pg` (no truena). La primera petición tras un
  rato sin uso espera a que Neon despierte; el tope de conexión es 12 s.
- **Espacio y cómputo de Neon.** El plan gratuito da 1 GB por proyecto y 100 horas de cómputo al mes
  ([planes de Neon](https://neon.com/docs/introduction/plans)). A ~3.5 MB por negocio caben ~250–300 negocios;
  con el tope de 60 negocios al día se llenaría en menos de una semana si todos terminan el recorrido. No hay
  limpieza de negocios viejos. Mientras haya una página abierta, la interfaz consulta cada 1.5 s y Neon no se duerme.
- **Costo de `attachDatabasePool`:** cada invocación espera a soltar sus conexiones inactivas (hasta ~8 s). Con
  Fluid se cobra la CPU activa, así que casi no cuesta.
- No se probó con IA real ni con Apify (costo); la fila y los datos no cambian con ellos, pero sí los tiempos.
- No se probó con Neon ni con Vercel de verdad (no se puede publicar todavía).
