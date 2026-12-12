# Coordinador · avance
Actualizado: sábado 11:05

## Sábado 10:58 · los relevos entre trabajos ya no se quedan esperando
- **Qué pasaba (visto en el registro de Vercel):** cada trabajo arranca al siguiente con una llamada del servidor
  a sí mismo. Vercel protege contra llamadas en cadena y contesta **508** a la cuarta seguida (sondeo → trabajo →
  trabajo → trabajo → 508). Ese relevo se perdía y lo rescataba el sondeo de la interfaz, pero tarde: 10 s de fila
  quieta más una vigilancia cada 8 s. Medido en dos negocios: relevos de 12 a 24 s, alrededor de un minuto perdido
  por recorrido. Con la pestaña cerrada, la fila esperaba hasta que el dueño volviera a abrir su liga. Ya pasaba en
  la cuenta anterior; no lo causó la mudanza.
- **Arreglo** (`server/trabajos/index.ts`): la fila quieta con algo listo se empuja a los 2.5 s (`REDESPACHO_MS`) y
  se vigila cada 2 s (`VIGILAR_CADA_MS`). No se toca la protección de Vercel: el rescate lo sigue haciendo el
  sondeo, que empieza una cadena nueva. En la interfaz (`web/src/estado/ritmo.ts`), con la pantalla oculta se
  sigue preguntando cada 8 s mientras hubo novedades en los últimos 3 minutos (entre un trabajo y el siguiente
  puede no haber nada «vivo» y es esa pregunta la que empuja la fila).
- **Medido en lo publicado** con un negocio inventado y la IA de verdad: los relevos lentos bajaron a ~4 s cada
  uno (antes 12 a 24 s). Guion: `tmp/coordinador/relevos.cjs`.
- **Sigue igual:** si el dueño cierra la pestaña a media construcción, lo pendiente espera a que vuelva a abrir su
  liga (no hay tarea programada que lo empuje). Al abrirla, sigue sola.

## Sábado 10:46 · vuelta de cierre publicada en la dirección nueva
- **Integrado y subido** (`bf75a80`): los carriles AH, AH2, L, D6, F6, E4, A6 y B4 (ver sus bitácoras). Antes de
  subir: `tsc` del proyecto completo sin errores, `npx vitest run` completo (72 archivos, 857 pruebas) en verde y dos
  recorridos en local sobre la copia congelada (`scripts/local/preparar.mjs` + `probar.mjs`): con IA de práctica
  (22 habitaciones, 18 soluciones) y con IA de verdad (26 habitaciones, 22 soluciones listas, ninguna falla).
- **Publicado a las 10:46** en `https://hormigia.vercel.app`. Después: salud en verde (IA real, Postgres, 26
  constructoras, nada sin cargar) y las dos direcciones abren sin iniciar sesión.
- **Panel HormigIA 1.0.2**: compilado con `VITE_API=https://hormigia.vercel.app` (ya no depende de la dirección
  anterior), validado, y probado en la vista previa con el marco aislado y la CSP de Deska abriendo el negocio
  ficticio: 46 llamadas al servidor, todas 200; «Mostrarla aquí» pone la página incrustada sin tapar el dock y se
  quita al desplazar. Sin probar: dentro de la app de Deska de verdad (solo el dueño puede cargarlo y enviarlo).

## Sábado 10:06 · DeskANT se mudó a otra cuenta de Vercel
- **Por qué:** la cuenta original casi agotaba su cómputo gratuito de 30 días y, si se acaba, Vercel pausa la
  cuenta entera. El dueño abrió una cuenta nueva para que los jueces no dependan de ese límite.
- **Dónde vive ahora:** `https://hormigia.vercel.app` (proyecto `hormigia`), con la misma base de datos y las
  mismas llaves. La dirección anterior, `https://deskant.vercel.app`, quedó con una publicación **sin funciones**
  que reenvía todo a la nueva (una sola regla en su `config.json`): las ligas ya compartidas siguen sirviendo y no
  gasta cómputo de la cuenta original.
- **Comprobado al mudar:** salud, interfaz, un negocio que ya existía, la página publicada de ejemplo, archivos,
  permisos entre sitios (CORS) y dos trabajos reales (rehacer textos: 25 s directo y 47 s por la dirección
  anterior). En la base, ningún trabajo a medias.
- **Cómo se publica desde ahora** (solo el coordinador): `npm run build:vercel`; copiar `.vercel/output` a
  `tmp/coordinador/vercel-nueva/app/.vercel/output`; `npx --yes vercel@48 deploy --prebuilt --prod --yes
  --global-config tmp/coordinador/vercel-nueva/config --cwd tmp/coordinador/vercel-nueva/app`. La sesión de esa
  cuenta vive en `tmp/coordinador/vercel-nueva/config` (fuera de git). Al proyecto anterior ya no se le publican
  funciones.
- **Si la cuenta original se pausara**, la dirección anterior dejaría de reenviar: por eso el README, el panel y lo
  que se entrega usan ya la dirección nueva.

## Sábado 09:00 · la página cambia de estilo cuando el dueño lo pide (publicado 09:00)
- Al rehacer la página, "más oscura", "más elegante", "más sencilla", "más cálida" o "industrial" ya cambian de verdad el fondo y la composición (`estiloPedidoPorElDueno`, `paletaOscura` y `formaDeEstilo` en `server/entregables/landing/estilo.ts`). Lo pedido se guarda en el contenido (`tema`, `estilo`) y se conserva en las siguientes versiones.
- Antes de publicar: tipos de todo el proyecto sin errores, `server/entregables/landing` 159 de 159 y `pruebas/` 39 de 39. Capturas clara y oscura en `tmp/coordinador/landing-estilo/`. `/api/salud` en verde después de publicar.
- No probado con IA real en producción (solo con el arnés en local). Pendiente menor que ya existía: el botón verde "Enviar por WhatsApp" queda en contraste 4.31 (tema claro y oscuro).

## Sábado 08:25–08:50 · lo que el dueño encontró probando (publicado 08:36 y 08:44)
- **«Hazlo de nuevo» entregaba lo mismo.** Causa: el pedido sí llegaba al servidor (`trabajo.datos.instruccion`), pero varias
  constructoras no lo pasaban a la IA; la del logo, además, solo podía escoger dibujos de un catálogo fijo.
  Arreglo general en `server/orquesta/index.ts` (`iaConPedido`): al rehacer, el pedido acompaña TODA llamada a la
  IA de esa construcción.
- **Logo a la medida** (`server/entregables/marca/logo.ts`, `dibujoLogo.ts`): recibe el pedido y lo que ya vio; puede
  dibujar lo que le pidan con figuras sencillas que el servidor LIMPIA (solo geometría y los dos colores de la
  marca; sin texto, estilos ni enlaces), acepta colores pedidos para el logo y no repite dibujos. Desde la primera
  propuesta lleva al menos un dibujo propio del negocio. Probado con IA real en local (castillo con forma de I, en
  cafés) y en producción sobre el negocio ficticio (pastel con corazón, en morados: 42 s).
- **Ficha en dos pasos** («Lo que encontré» / «Mi propuesta») con los botones al final y lo pendiente a la vista;
  la tarjeta «¡Terminada!» ya no sale si falta una tarea. **Hormiguita delante del cuadro.** **Trabajo
  personalizado** nunca se muestra terminado y lista los trabajos anteriores. (Dos forks; visto en capturas.)
- **Más personalización:** la página busca fotos de uso libre para cualquier giro (antes, un giro fuera de la
  tabla salía sin fotos) y al rehacer trae otras; colores y letras parten del negocio y cambian al rehacer.
- **Panel HormigIA 1.0.1** reconstruido y validado con la interfaz nueva.
- Antes de cada publicación: `tsc` salida 0; `vitest` de pruebas + marca 67/67; página y rutas 159/159 (fork).
- **Pendiente al cierre:** que el ESTILO de la página (claro/oscuro, familia) obedezca al pedido; un fork lo
  trabaja con captura obligatoria antes de entregar.

## Sábado 08:20 · el panel, listo para enviarse a Deska
- **Reglas vigentes de Deska leídas** (deska.dev/docs): publicar ya no es por invitación; se envía desde la app
  (*Submit for review*) y piden de 1 a 5 capturas junto al manifiesto. Capturas nuevas en
  `web/panel-base/screenshots/` (5, de la interfaz de hoy). Dentro de Deska la barra dice **HormigIA**.
- **Panel de producción probado en la vista previa con el marco aislado y la CSP de Deska**, abriendo un negocio
  que ya existía (`tmp/coordinador/panel-produccion.mjs`): 49 llamadas al servidor de verdad, todas 200; imágenes
  completas; vista dividida; sin bloqueos.
- **Arreglo publicado a las 08:19:** la página ya publicada no se veía dentro del panel (recuadro gris) porque
  mandaba `frame-ancestors 'self'`. Ahora la página y su borrador no mandan esa regla (ver `docs/panel.md`).
  Antes de publicar: `tsc` salida 0, `vitest` de la página y rutas 159/159, `pruebas` 39/39, ningún trabajo
  corriendo en producción. Después: salud bien, la página publicada sin esa cabecera y visible en el panel.
- **Publicidad probada en producción** (08:00, activada a mano en el negocio ficticio): se presenta, hace una
  pregunta con botones y deja listos sus anuncios para Facebook e Instagram y para Google, con dos tareas.
- **README** reescrito para quien evalúa (capturas, recorrido, qué entrega cada hormiguita, una corrida real).
- **Sin probar:** el panel dentro de la app de Deska de verdad (solo el dueño puede cargarlo y enviarlo).

## Sábado 07:30 · publicación de la vuelta del dueño
- **En producción desde las 07:24** (<https://deskant.vercel.app>, commit `4a04a61`): todo lo que los carriles
  K, B3, A4, A5, R, CF/CF2 y D5 dejaron en el disco hasta las 03:37. Antes de publicar: tipos limpios en todo el
  proyecto (`tsc` salida 0) y `npx vitest run pruebas` 39/39.
- **Panel reconstruido y validado** a las 07:24 contra producción (HormigIA 1.0.0). La carpeta `panel/` ya va
  dentro del repositorio.
- **Visto en el navegador contra producción:** la pantalla de inicio (con micrófono), la demostración
  (`?simulado`: Gerenta en una tarjeta, presentación de Marca, "Avance del equipo", "Salud digital") y un negocio
  creado ANTES de esta versión (abre bien con la interfaz nueva: estrellas "Terminada", avance 100 %). Sin
  errores en la consola.
- **Lo que falló en la noche (mío):** mi tarea se detuvo cerca de la 1:00 y no volvió a correr hasta las 07:10.
  No salieron las publicaciones de 1:30, 3:30 y 5:30, ni hubo guardián de memoria después de la 1:22. Windows se
  reinició a las 03:39 (sin memoria); los carriles volvieron a las 07:05, pasado el congelado, y no cambiaron código.
- **Disco:** C: llegó a 0.7 GB libres. Causa: 163 perfiles de navegador de prueba en `tmp/A4` (11.7 GB), ya
  borrados, y el archivo de paginación de Windows (15 GB, lo maneja el sistema). Quedaron 12 GB libres.
- **Recorrido completo en producción (07:25–07:30, IA de verdad, negocio inventado):** de la frase al resumen en
  5 min 24 s, calificación 4 → 98, 22 soluciones (entre ellas las nuevas "Tu competencia" y "Que tu página salga en
  Google"), página y liga publicadas con foto de uso libre y créditos, y un trabajo personalizado (volante) con 2
  tareas. Salida 0. Publicidad no entró en ese negocio (no tenía dónde recibir clientes), así que los anuncios de
  Meta y de Google no se probaron en producción.
- **Botón del asesor:** `ASESOR_URL=https://puntoempresarios.club` en Vercel (07:32) y segundo despliegue del
  mismo paquete. Comprobado: el resumen ya trae "Hablar con un asesor de Punto Empresarios".
- **Sin integrar:** el arreglo que B3 dejó listo en `tmp/B3/` (en "Tu competencia", una respuesta que empieza con
  "No sé, creo que…" no rehace la comparación). No inventa ni rompe nada; se quedó fuera por el congelado.

## Viernes 21:38 (lo de abajo es la bitácora anterior)

## Ya funciona (probado)
- **La columna del servidor completa**: base de datos, núcleo, fila de trabajos, orquesta, rutas de la API,
  archivos y sitios públicos. `npm run dev:api` (puerto 8787) o `PUERTO_API=87xx npx tsx server/dev.ts`.
- **Recorrido completo con las piezas reales de TODOS los carriles** (IA simulada): frase → plática →
  llamado → revisión → 19 soluciones → visto bueno → landing y liga publicadas → resumen, en ~140–180 s.
  - Contra tu servidor: `npx tsx pruebas/recorrido.ts --base=http://127.0.0.1:87xx --aprobar`
    (hace de dueño: contesta, confirma, toca "Después" en lo que le piden, aprueba y publica; imprime cada
    evento). Sin `--aprobar` solo revisa y pide el resumen. `--callado` imprime solo el cierre.
  - Automático: `npx vitest run pruebas` (11 en verde; `pruebas/servidor.test.ts` corre la columna sola).
- **Paquete para Vercel**: `npm run build:vercel` arma `.vercel/output` (una función para `/api`, `/s`, `/l`
  y `/f` + el sitio). Probado en mi máquina sirviendo ese paquete tal cual: mismo recorrido, en verde.
- `GET /api/salud` dice qué piezas cargaron (`piezas.sinCargar` lista el carril cuyo archivo tronó al
  cargar: el servidor sigue de pie y esa pieza entra provisional).
- Subido a GitHub (`main`, 15:59).

## En proceso
- Publicar en Vercel: falta que Iván confirme el inicio de sesión y pegue las llaves. En cuanto haya
  dirección pública la anoto aquí (el carril G la necesita para `VITE_API`).
- Prueba con IA real en cuanto haya `ANTHROPIC_API_KEY` en `.env.local`.

## Falta / bloqueado
- `ANTHROPIC_API_KEY` y `APIFY_TOKEN` siguen vacías (16:05). Sin ellas todo corre simulado.

## Decisiones (LÉANLAS: cambian cosas que les tocan)

### 1. Las cámaras en gris TAMBIÉN reciben su solución (cambio de regla, 15:45)
Antes una cámara en gris no disparaba su entregable. Con redes que no se pueden leer se perdían el kit de
marca y la semana 1, que son imprescindibles. Ahora (`shared/reglas.ts`):
- `camaraEsperaConstruccion`: amarillo, rojo **o gris**, con solución en el catálogo. Lo que la hormiguita
  le pidió al dueño (`necesita`) **ya no detiene** la primera versión.
- La constructora de una cámara en gris trabaja solo con datos confirmados (como siempre: nada inventado).
  Revisen `ctx.camaras[n].semaforo === 'gris'` si quieren avisar "no pude leer X, lo armé con lo que me
  contaste".
- Calificación: una cámara en gris no cuenta en "Antes"; si su solución se aprueba (cámara `listo`) cuenta
  completa en "Ahora".
- **Carril C**: sigan usando gris solo cuando de verdad no se pudo leer; ya no hace falta "cuidarlo" para
  que salga el entregable. Una segunda vuelta (con captura) sobre una cámara que ya tiene solución solo
  cambia su color y su porqué: no le quita la solución.

### 2. "Después" sobre una petición solo salta la petición (15:45)
- `POST /camaras/:id/accion {accion:'omitir'}` cuando la cámara tiene `necesita`, o cuando el último mensaje
  de esa hormiguita es una petición (`pide`) de esa cámara: se limpian los `necesita` de esa rama y queda en
  el hilo un mensaje del dueño "Lo dejo para después." (no se llama a la hormiguita). La cámara sigue su
  camino. Sin petición de por medio, `omitir` sí deja la cámara en `omitido`, como dice el contrato.
- Si el dueño contesta por escrito (sin archivo) a una petición, los `necesita` de esa rama también se
  limpian: ya respondió. Con archivo decide la hormiguita (volver a revisar).
- **Carril A2**: no cambia nada en pantalla; solo que tras "Dejar para después" la cámara puede seguir
  viva (construyendo o con su solución) en vez de pasar a `omitido`. Píntenla según su `estado`.

### 3. Cómo corren los trabajos
- Tipos: `gerenta`, `platica` (mini-chat), `revisar`, `construir`, `resumen`. Nunca dos a la vez del mismo
  carril (`tipo:hormiga:objetivo`); si llega otro igual mientras uno espera, se juntan sus datos.
- Lo pesado: máximo 3 a la vez (`MAX_TRABAJOS_PARALELOS`). **Revisiones: de 2 en 2 cuando hay
  `APIFY_TOKEN`** (`MAX_REVISIONES`), en este orden: redes, visibilidad, marca, infraestructura, publicidad
  (las últimas reutilizan `ctx.lecturas` que ya guardaron las primeras). La plática va por su propia vía.
- Cada trabajo tiene ~270 s (`ctx.limite`). Si falla se reintenta una vez; a la segunda, la revisión deja
  en gris lo que faltó y la construcción deja la cámara para después con un aviso suave.
- Inspección: si la Inspectora pide correcciones y quedan más de 110 s, la constructora corre otra vez con
  `ctx.instruccion` = sus correcciones (una sola vuelta).

### 4. Nombres exactos de la columna (por si importan algo)
- `import { nucleo } from '../nucleo'` y `import { orquesta } from '../orquesta'` (firmas `Nucleo` y
  `Orquesta` de `server/tipos.ts`, sin cambios).
- `orquesta.solicitarConstruccion(id, camara, { instruccion?, opcion? })` acepta **id o clave** de cámara.
- `orquesta.solicitarRevision(id, rama, { camaras?, capturas? })`: `camaras` son claves; `capturas`, ids de
  archivo.
- Variables de entorno: `PAUSA_LLAMADO_MS` (550), `ALCANCE=P0`, `MAX_TRABAJOS_PARALELOS`, `MAX_REVISIONES`,
  `SEGUNDOS_TRABAJO` (270), `TOPE_NEGOCIOS_DIA` (60), `ASESOR_URL`, `ASESOR_TEXTO`, `PIEZAS=provisionales`
  (corre la columna sin cargar carriles), `SILENCIO=1`, `DATOS_LOCALES=.datos/pg` (datos en disco).

### 5. Interfaz contra el servidor real
- `PUERTO_API=87xx npx tsx server/dev.ts` + `PUERTO_API=87xx PUERTO_WEB=51xx npm run dev:web` y abrir
  `http://127.0.0.1:51xx/` **sin** `?simulado`. Con la IA simulada las revisoras del carril C dejan muchas
  cámaras en gris con petición: sirve para probar capturas, "Después" y soluciones sobre gris.

## Producción (viernes 17:45)

- **Dirección pública: https://deskant.vercel.app** (proyecto `deskant` en Vercel, equipo `ivangomezveras-projects`).
  `GET /api/salud` contesta `ia: real`, `datos: postgres` y las 5 revisoras, 21 constructoras y 4 piezas de
  plática cargadas. La otra dirección (`deskant-ivangomezveras-projects.vercel.app`) pide sesión de Vercel: no se usa.
- **Publicar (solo el coordinador):** `npm run build:vercel && npx vercel@48 deploy --prebuilt --prod --yes`.
  Variables en Vercel (producción): `ANTHROPIC_API_KEY`, `APIFY_TOKEN`, `SECRETO_INTERNO`, `DATABASE_URL`.
- **Base de datos: Neon "instantánea", sin cuenta.** Se creó con `npx neon-new` porque aceptar las condiciones
  de la integración de Neon en Vercel exige clics en el navegador. **Caduca el lunes 14 de diciembre ~17:40 si
  nadie la reclama.** El enlace para reclamarla (y la dirección) están en `tmp/coordinador/respaldo-base-de-datos.env`
  (fuera de git). Pendiente: reclamarla con una cuenta de Neon del dueño, o pasar a la integración de Vercel.
- **Panel:** `VITE_API=https://deskant.vercel.app npm run build:panel && npm run validar:panel` → `panel/` listo
  (HormigIA 1.0.0, validado). Falta cargarlo en la app de Deska (lo hace el dueño; pasos en `docs/panel.md`).
- **Nadie corra recorridos contra producción** salvo el coordinador y H: ahí la IA es de verdad y cuesta.
- **Cuidado con la CLI de Vercel:** `vercel link` (y `vercel env pull`) **sobrescriben `.env.local`**. Pasó a las
  17:31 y borró las llaves; se recuperaron de la memoria de un proceso vivo. `.env.local` quedó de solo lectura y
  hay respaldo en `tmp/coordinador/respaldo-llaves.env`. Los comandos de Vercel que tocan variables se corren
  desde `tmp/coordinador/vercel-cwd/`.
- Carriles a las 17:45: C, H (Club) · A3, E2 (Equipo) · B3 (Club, releva a B2) · D2 y F2 siguen en OpenCode con la
  API de Anthropic (T-22 y T-23), porque las cuentas Igv y Claude Code se quedaron sin sesión hasta las 19:10.
  P terminó (ver `docs/pruebas/produccion.md`).

## Segunda publicación (viernes 18:04)

- **Publicado de nuevo a las 18:04** con lo que llevaban los carriles (tipos de todo el proyecto sin errores y `npx vitest run pruebas shared` 12 de 12 justo antes). `/api/salud` en verde. Panel reconstruido y validado contra producción (630 KB).
- **Arreglo de la columna:** `crearNegocio` ya no repite en el primer mensaje del dueño los enlaces que escribió en su frase (pedido de A3). Prueba nueva en `pruebas/servidor.test.ts`.
- **Carril P (terminó 17:40):** sus 6 arreglos en `server/trabajos` y `server/db` están publicados. Reporte en `docs/pruebas/produccion.md`. Pendiente conocido: si el dueño cierra la página, sus trabajos esperan a que vuelva (no hay tarea programada).
- **Base de datos (ojo):** la base instantánea de Neon, mientras no se reclame, tiene tope de **100 MB y 1 GB de transferencia** y caduca el lunes 14 dic ~17:40. Cada negocio completo pesa ~5.5 MB (a las 18:02 iban 13 MB con 1 negocio). Hay que reclamarla con una cuenta gratis de Neon (página de reclamo en `tmp/coordinador/db/.env`, `PUBLIC_POSTGRES_CLAIM_URL`) antes de que el dueño y los jueces prueben en serio. Usa la dirección con pooler (correcto).
- **Agentes a las 18:03 (7 vivos):** C (T-7), H (T-14), B3 (T-21) en Club · A3 (T-18), E2 (T-16) en Equipo · D3 (T-22), F4 (T-24) en OpenCode con la API. B2, D2, F2 se detuvieron por el límite de 5 horas (cuentas Igv y Claude Code, se rellenan 19:10); F3 se cortó cuando se cerró todo sin querer.
- **Regla para publicar:** solo el coordinador, y solo después de tipos de todo el proyecto + pruebas en verde (un carril a media edición rompe la compilación del paquete).

## Bloqueo de la máquina y reparto nuevo (viernes 20:45)

- **Qué pasó:** a las 18:08 la máquina (7.3 GB) se trabó por falta de memoria y se reinició de golpe a las 20:22 (evento 41 de Windows). Todos los agentes estuvieron parados 2 h 15 min. Deska los recuperó solos; los comandos en segundo plano del coordinador murieron (el recorrido sobre producción de las 18:05 quedó a medias en el segundo 188, sin errores hasta ahí).
- **Candados nuevos (coordinador):** `scripts/turno.mjs` (turnos entre agentes), `npm run tipos:carril` con turno e incremental (una revisión a la vez; 24 s la primera, ~9 s las siguientes), vitest con `fileParallelism: false` y máximo dos corridas juntas (`scripts/turno-pruebas.mjs`), y `scripts/guardian-memoria.ps1` (cierra pruebas, tipos y compilaciones, y luego servidores de prueba, si la memoria se acaba; nunca a un agente; bitácora en `tmp/coordinador/guardian.log`). El coordinador lo relanza cada 30 min y esa es también su alarma para revisar.
- **Reparto de cuentas (20:32):** C2 (T-25) en Igv · D4 (T-26) y F5 (T-27) en Claude Code · A3 (T-18) y E2 (T-16) en Equipo · B3 (T-21) y H (T-14) en Club. Ya nadie trabaja con la API (OpenCode): gastaba el mismo saldo que usa el producto. Club se rellena 21:18; Equipo y Comunidad a la 01:17.
- **Hallazgo grave de identidad (visto en producción):** Visibilidad dio por suya una ficha de Google de otro negocio por puro parecido de nombre (`fichaCoincide`), y de ahí salieron un QR de reseñas ajeno, "reclama tu ficha" y una dirección de CDMX en la página. Encargado a C2 (causa), F5 y D4 (defensas) y H (caso de prueba). **No se vuelve a publicar un ejemplo para enseñar hasta que C2 lo cierre.**
- **Arreglos de la columna:** el aviso de actividad que llegaba tarde ya no deja a la Gerenta "Escribiendo tu resumen…" después del cierre (`actividadFijada` en `server/nucleo`, prueba en `pruebas/actividad.test.ts`); `bajar()` convierte los `data:` sin red para la demostración dentro del panel.
- **Base de datos:** sigue sin reclamarse (100 MB, caduca lunes 14 ~17:40). La página de inicio de sesión de Neon se abrió en el navegador de Deska; falta que el dueño entre.

## Tercera publicación (viernes 21:11)

- Antes de publicar: tipos de todo el proyecto sin errores y 43 de 43 pruebas (columna, contrato y los tres casos nuevos de identidad). `/api/salud` en verde. Panel reconstruido y validado.
- Entra: identidad de la ficha de Google (C2 `fichaCoincide` ya no acepta por nombre; F5 `fichaPropia.ts`; D4 `ubicacion.ts`), aviso de actividad ordenado, `marca.textos` después de la paleta, descarga de la demostración en el panel.
- El recorrido de prueba (`pruebas/recorrido.ts`) ya no omite logo, manual y plantillas, y elige un logo antes de aprobar.
- El dueño eligió **quedarse con Neon para la entrega**; está iniciando sesión para reclamar la base.
- Se cerró la aplicación de ChatGPT del dueño (seguía por detrás con 800 MB); el compromiso de memoria bajó de 91 % a 82 %.

## Cuarta publicación (21:36) y base de datos reclamada
- **Base de datos:** la de Neon quedó reclamada a las 21:21 en la organización "Punto Empresarios" (plan gratuito, 0.5 GB, sin caducidad). La dirección de conexión no cambió; producción siguió contestando. Existe otra base vacía ("deskapp") que creó la integración de Vercel con variables `STORAGE_*`: no se usa.
- **Recorridos en producción con la versión de las 21:11:** 21:12 (403 s, 25 cámaras, 21 hallazgos, 0 sin evidencia, 24 → 99) y 21:25 (320 s, 24 cámaras, 23 hallazgos, 0 sin evidencia, 8 → 98, Publicidad no entra "primero los cimientos"). La Gerenta ya no se queda "trabajando" tras el cierre.
- **Error mío corregido:** el recorrido decía "sí, es mío" a las cuentas reales que la Gerenta encontraba para el negocio inventado; la página de prueba quedó pública con el Facebook y el Instagram de otro negocio. Retiré las 4 páginas de prueba (`publicado` quedó en 0 y luego 2 con el ejemplo limpio) y el recorrido ahora contesta "no, es otro" con IA de verdad (`--confirmar=si` para forzar).
- **Alertas repetidas:** el resumen traía 5 alertas del mismo Instagram. Núcleo: una sola por sitio para `cuenta_ajena` y `datos_distintos` (`pruebas/alertas.test.ts`).
- **Cuentas:** "Claude Code" e "Igv" son la misma suscripción (mismos porcentajes y misma recarga). Gasto real ~15 % de sesión por agente y hora. Reparto desde las 21:30: B3 en Club; D4 y F5 en Igv/Claude Code (se les acaba hacia las 23:15; recarga 01:29); E3 nuevo en Equipo. H y C2 en pausa hasta ~01:30. A3 y E2 terminaron.
- **Publicación 21:36:** tipos limpios en todo el proyecto, `pruebas/` 16/16, salud bien, panel recompilado y validado (631 KB). Recorrido de comprobación en `tmp/coordinador/recorrido-prod-2137.log`.
- **Pendiente con Iván:** cargar `panel/` en Deska, probar con un negocio real, enlace del asesor.
