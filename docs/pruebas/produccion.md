# Listo para producción · pruebas del carril P

Actualizado: 17:10 (en curso: recorrido en frío con todos los arreglos y prueba de aguante).

Hasta hoy todo se había probado en un solo proceso, en Windows, con PGlite dentro del proceso. En producción
(Vercel + Neon) cada petición y cada trabajo corre en su propia invocación, con Postgres de verdad por red, disco
de solo lectura y Linux. Aquí se reprodujo eso en local y se corrigió lo que falló.

## Cómo repetir cada prueba

| Prueba | Comando |
| --- | --- |
| Postgres de verdad (una vez: `npm install --prefix tmp/P embedded-postgres@17.12.0-beta.19`) | `node pruebas/frio/base.mjs iniciar` (imprime la `DATABASE_URL`) |
| Recorrido en un proceso contra Postgres | `DATABASE_URL="$(node pruebas/frio/base.mjs url)" PUERTO_API=8792 npx tsx server/dev.ts` y `npx tsx pruebas/recorrido.ts --base=http://127.0.0.1:8792 --aprobar` |
| **Modo frío de punta a punta** (un proceso nuevo por petición) | `node pruebas/frio/frio.mjs --limpia` |
| **Aguante**: dos negocios a la vez + un trabajo matado a la mitad | `node pruebas/frio/frio.mjs --limpia --aguante` |
| Revisar la fila y los datos de la base | `node pruebas/frio/revisar-fila.mjs` |
| Pruebas de siempre (PGlite) | `npx vitest run pruebas shared` |

El modo frío (`pruebas/frio/servidor.mjs`, puerto 8793) arma la función con el mismo empaquetador que
`npm run build:vercel` y la sirve como Vercel (`/api`, `/s`, `/l`, `/f` → `/api?__ruta=…`). Cada petición cae en
un proceso que nunca atendió otra y muere al contestar (`pruebas/frio/trabajador.cjs`), con:
- disco de solo lectura (escribir fuera de la carpeta temporal del sistema truena con `EROFS` y se reporta);
- nombres de archivo que distinguen mayúsculas (como Linux) dentro de la función;
- sin `node_modules` (solo lo que trae el paquete);
- `waitUntil` y plazo de `@vercel/functions` como en Vercel, y tope de 300 s por invocación;
- las llamadas internas de la fila (`/api/interno/trabajos/correr`) llegan al mismo servidor (`URL_PUBLICA`) y
  también corren cada una en su proceso; si quien llama se va, la invocación sigue (Vercel no cancela).

Postgres local: versión 17, SSL obligatorio (`hostssl`), contraseña SCRAM; la conexión usa
`sslmode=verify-full` con nuestra propia autoridad (igual de estricto que `sslmode=require` con `pg` 8 contra
Neon). Datos en `tmp/P/pgdata`, puerto 5544.

## Qué se probó y qué salió

### 1. Postgres de verdad, un proceso
- Recorrido completo con `--aprobar`: **llegó al resumen en 53 s**, 527 eventos sin huecos, 43 trabajos todos
  `hecho`, ninguno encimado, ninguno reintentado. 16 soluciones aprobadas, landing y liga publicadas.
- Archivos (BYTEA con `pg` llegan como `Buffer`, con PGlite como `Uint8Array`): subir un PNG y un PDF de 300 KB
  con todos los valores de byte y volver a bajarlos da **exactamente los mismos bytes**; los 21 archivos generados
  (PNG, PDF, texto) bajan completos y con su tipo. `/s/<slug>` y `/l/<slug>` publicados contestan 200.
- Números, conteos (`::int`), fechas (texto ISO / `DOUBLE PRECISION`) y JSON (`$n::text::jsonb`): sin diferencias.

### 2. Diferencias entre `pg` y PGlite que sí fallaban (corregidas)
- **Trabajos repetidos al encolar a la vez.** PGlite corre una transacción a la vez; Postgres no. Seis
  encolados simultáneos del mismo carril dejaban **4 trabajos de Gerenta pendientes** (debe quedar 1, con sus
  datos juntos); en la plática eso es la Gerenta contestando dos o más veces. Prueba: `tmp/P/carrera-encolar.ts`.
  → Arreglo en `server/trabajos/index.ts` (`encolar`): toma el renglón del negocio como candado, como `tomar`.
  Después del arreglo: 1 en Postgres y 1 en PGlite.
- **Primer despliegue con la base vacía.** Ocho arranques en frío a la vez aplicando el esquema: **3 tronaron**
  con `duplicate key value violates unique constraint "pg_type_typname_nsp_index"` (dos sesiones creando la
  misma tabla). Además, cada arranque en frío repetía las 16 sentencias del esquema y cada `CREATE INDEX`, aunque
  ya exista, toma un candado SHARE de su tabla que choca con las escrituras en curso.
  → Arreglo en `server/db/index.ts` (`aplicarEsquema`): primero una sola consulta revisa si ya están todas las
  tablas, índices y columnas; solo si falta algo se aplica, dentro de una transacción con candado consultivo
  (sirve con el pooler de Neon). Después: 8 de 8 arranques bien, con base vacía y con base ya creada.

### 3. Modo frío (cada petición en su proceso)
- La función empaquetada carga en ~0.8–2 s por proceso (la máquina estaba muy cargada) y ocupa ~70 MB.
  Todas las piezas de los 7 carriles cargaron (`sinCargar: []`).
- **Tormenta de llamadas internas.** Primera corrida: **181 llamadas internas para ~40 trabajos**; las
  peticiones del dueño quedaban formadas detrás. Dos causas, las dos solo existen publicadas (en local la fila
  corre en el mismo proceso y no hace llamadas):
  1. `vigilar` corre en cada sondeo de la interfaz (cada 1.5 s) y su freno vivía en un `Map` en memoria; en
     Vercel cada sondeo puede caer en otra invocación, así que cada uno despachaba hasta 5 llamadas mientras
     hubiera algo pendiente. → Ahora solo vuelve a despachar si la fila del negocio lleva 10 s quieta
     (`REDESPACHO_MS`) con algo listo para arrancar, que es justo el caso de una llamada perdida.
  2. El conteo de "cuántos pueden arrancar" medía cada pendiente por separado contra el cupo: con 1 lugar libre y
     5 en espera mandaba 5 llamadas y 4 no encontraban nada. → Ahora cuenta lo que cabe en el cupo libre (pesados
     y revisiones). Revisado contra las reglas de `tomar`: nunca da cero si algo sí puede arrancar.
  Con solo el arreglo 1, la fase de plática quedó exacta (7 llamadas = 7 trabajos) pero la de revisión seguía en
  117 llamadas para 30 trabajos; de ahí el arreglo 2. (Resultado final: ver abajo cuando termine la corrida.)
- Disco de solo lectura, mayúsculas de Linux y falta de `node_modules`: sin choques en las corridas.

### 4. Revisión leyendo el código de `server/**`
- **Escrituras a disco:** solo en scripts de demostración (`*/demo*.ts`, `server/arnes.ts`,
  `server/render/generarArte.ts`), que no entran al paquete. Dentro del paquete solo aparecen en bibliotecas de
  Vercel (`@vercel/cli-config`, `@vercel/oidc`) que el servidor no usa.
- **`import.meta` y rutas relativas al archivo:** ninguna en el paquete (0 apariciones); los recursos se leen con
  `rutaRecurso()` y la función trae `recursos/` junto a ella (`RAIZ_RECURSOS`).
- **Mayúsculas en `recursos/**`:** los 172 archivos están en minúsculas y todo lo que pide el código existe con
  el nombre exacto (fuentes del catálogo de `server/render/fuentes.ts`, `wasm/resvg.wasm`,
  `landing/privacidad-base.txt`, carpetas de arte). Prueba: `tmp/P/revisar-recursos.ts`.
- **Llamadas de red con tiempo límite:** todas lo tienen (`traer` 15 s por omisión con `AbortSignal.timeout`,
  imágenes 15–20 s, WHOIS 8 s de inactividad, Apify ≤ 75 s, IA con `limite` del trabajo y tope por llamada).
- **270 s por trabajo:** la columna corta cada revisión/construcción con `quedaMs() + 12 s` y la inspección con
  `quedaMs() − 15 s`; la IA real no inicia una llamada si quedan < 8 s. Los carriles usan `ctx.limite`/`quedaMs`.
- **Dependencias de Windows:** ninguna (sin `\\`, `win32` ni `os.EOL`; los `\r\n` son del protocolo WHOIS).

## Arreglos hechos (archivo y porqué)

| Archivo | Cambio | Porqué |
| --- | --- | --- |
| `server/trabajos/index.ts` · `encolar` | Candado del renglón del negocio antes de buscar el pendiente | Con Postgres, encolados simultáneos creaban trabajos repetidos del mismo carril |
| `server/trabajos/index.ts` · `vigilar` | Solo re-despacha una fila quieta 10 s (`REDESPACHO_MS`) | Su freno vivía en memoria; publicado, cada sondeo mandaba hasta 5 invocaciones de más |
| `server/trabajos/index.ts` · `cuantosPuedenArrancar` | Cuenta lo que cabe en el cupo libre | Mandaba una invocación por pendiente aunque solo cupiera una |
| `server/db/index.ts` · `aplicarEsquema` | Revisión con una consulta; si falta, transacción + candado consultivo | Primer despliegue: arranques simultáneos tronaban; cada arranque tomaba candados de tabla |
| `server/db/index.ts` · `attachDatabasePool(pool)` | Atar el grupo de `pg` a la invocación (`@vercel/functions`) | Recomendación de Vercel: suelta conexiones inactivas antes de congelar la instancia; fuera de Vercel no hace nada |

## Riesgos que no se pueden probar aquí (Neon y Vercel)
- **Plan y duración en Vercel.** La función pide `maxDuration: 300` y los trabajos usan 270 s. Si el proyecto no
  tiene Fluid compute o el plan limita a 60 s, los trabajos largos morirían a la mitad: revisar en el panel de
  Vercel y, si hace falta, bajar `SEGUNDOS_TRABAJO`.
- **Llamadas internas.** Cada trabajo es una petición del servidor a sí mismo a `https://$VERCEL_PROJECT_PRODUCTION_URL`
  (o `URL_PUBLICA`). Debe poder entrar sin la protección de despliegues de Vercel (la de producción no la lleva
  por omisión). En un despliegue de vista previa los trabajos se despachan a **producción**.
- **Despacho que no alcanza a salir.** Quien despacha espera 900 ms (`ESPERA_DESPACHO_MS`) y contesta; si en ese
  tiempo la llamada no salió completa y la instancia se congela, el trabajo se queda pendiente hasta que la
  interfaz vuelva a consultar (el vigilante lo empuja a los ~10 s de fila quieta). Si el dueño cierra la página,
  espera a que vuelva. No hay tarea programada (cron) que lo empuje sola.
- **Neon:** `DATABASE_URL` debe ser la del pooler (`-pooler` en el host) para no agotar conexiones (cada
  invocación abre hasta 4). `pg` 8 trata `sslmode=require` como `verify-full` (bien con Neon; imprime un aviso
  una vez por proceso; se quita con `sslmode=verify-full`). `channel_binding=require` lo ignora `pg` (no truena).
  La primera petición tras un rato sin uso espera a que Neon despierte (~0.5–3 s; el tope de conexión es 12 s).
- **Espacio en Neon.** Los archivos (logos, PDF, imágenes) viven en la tabla `archivo` como BYTEA: ver el peso
  por negocio abajo; con el plan gratuito (0.5 GB) conviene vigilarlo.
- **Costo de `attachDatabasePool`.** Cada invocación queda viva hasta ~8 s después de su última consulta para
  soltar conexiones. Con Fluid compute casi no cuesta; sin Fluid cuenta como duración.
- No se probó con IA real ni con Apify (costo); la fila y el estado no cambian con ellos, pero sí los tiempos.
