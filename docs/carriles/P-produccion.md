# Carril P · Listo para producción

Todavía no podemos publicar (falta que el dueño apruebe la sesión de Vercel), y todo lo probado hasta hoy
corrió en **un solo proceso local, en Windows, con la base de datos dentro del mismo proceso (PGlite)**. En
producción es distinto, y esas diferencias solo se verían al publicar, cuando ya no hay tiempo:

- El servidor es una función sin estado: **cada petición y cada trabajo corre en su propia invocación**, quizá
  en otra máquina. Nada que se guarde en memoria (variables de módulo, mapas, cachés) sobrevive.
- La base es **Postgres de verdad** (Neon) con el controlador `pg`: nunca se ha probado ese camino.
- Disco de solo lectura (salvo la carpeta temporal del sistema), Linux (mayúsculas y minúsculas importan en
  las rutas) y máximo ~270 s por invocación.

Tu trabajo: **encontrar y corregir ahora lo que fallaría publicado.**

## Lee primero

`AGENTS.md` → este archivo → `docs/avance/coordinador.md` completo → `server/db/index.ts`,
`server/trabajos/index.ts` (cómo se despacha cada trabajo como su propia invocación), `server/vercel.ts`,
`server/app.ts`, `server/registro.ts`, `scripts/construir-vercel.mjs` y `tmp/coordinador/probar-funcion.cjs`
(sirve la función empaquetada en un solo proceso: es tu punto de partida).

## Qué puedes editar

- Tuyo: `pruebas/frio/**`, `tmp/P/**`, `docs/pruebas/produccion.md`, `docs/avance/P.md` y líneas nuevas al
  final de `docs/pedidos.md`.
- **Por encargo del coordinador**, correcciones mínimas y puntuales (nunca reescribas un archivo entero) en
  `server/{db,nucleo,trabajos,orquesta,rutas}/**`, `server/{app,vercel,registro}.ts`, `scripts/construir-*.mjs`,
  `server/ia/**` (menos `tipos.ts`) y `server/platica/**`. Cada cambio va anotado en tu bitácora con su porqué.
- **No edites** las carpetas de los carriles vivos: `server/hormigas/**`, `server/herramientas/**` (C),
  `server/entregables/**`, `server/render/**`, `server/rutas/publico.ts` (D2, E2, F2), ni nada de `web/`. Lo
  que encuentres ahí va como línea en `docs/pedidos.md` con el arreglo exacto: `- [P → C] …`, `[P → D] …`,
  `[P → E] …`, `[P → F] …` (ellos leen ese archivo cada 20–30 minutos).
- Excepción a la regla de no instalar: puedes instalar herramientas de prueba **solo dentro de `tmp/P/`**, con
  su propio `package.json` (nunca en la raíz ni en el `node_modules` del proyecto). Todo gratis.

## Tareas, en este orden

1. **Postgres de verdad en tu máquina.** Levanta uno local sin instalar nada en el sistema: de preferencia el
   paquete `embedded-postgres` dentro de `tmp/P/` (trae los binarios), puerto 5544. Si en 20 minutos no
   arranca, usa `@electric-sql/pglite-socket` como servidor, y si tampoco, sáltate a la tarea 3 y dilo.
   Con `DATABASE_URL` apuntando ahí, corre `npx tsx server/dev.ts` (puerto 8792) y
   `npx tsx pruebas/recorrido.ts --base=http://127.0.0.1:8792 --aprobar`: debe llegar al resumen. Corrige las
   diferencias entre `pg` y PGlite (números grandes y conteos que `pg` devuelve como texto, fechas, JSON,
   binarios, arreglos, transacciones y `FOR UPDATE` con varias conexiones, tamaño del grupo de conexiones,
   SSL). Después de cada cambio: `npx vitest run pruebas shared` (PGlite) debe seguir en verde.
2. **Modo frío.** Arma en `pruebas/frio/` un servidor de prueba que sirva la función empaquetada
   (`npm run build:vercel`) atendiendo **cada petición en un proceso nuevo** (o repartida al azar entre varios
   procesos que no comparten memoria), con las variables que hacen que la fila despache cada trabajo como una
   invocación aparte hacia ese mismo servidor (puerto 8793). Si hace falta una variable para indicar la
   dirección local de esas llamadas, agrégala en `server/trabajos/index.ts`. Corre el recorrido completo
   contra él. Lo que funcione en un proceso y falle aquí es estado en memoria: corrígelo si es de la columna
   del servidor, de `server/ia/**` o de `server/platica/**`; si es de otro carril, pedido con el arreglo exacto.
   Deja un comando único documentado (`node pruebas/frio/…`) para repetirlo.
3. **Revisión leyendo el código de todo `server/**`:** escrituras a disco fuera de la carpeta temporal del
   sistema; `import.meta` o rutas relativas al archivo; nombres de archivos de `recursos/**` que no coincidan
   exactamente en mayúsculas y minúsculas con lo que pide el código; llamadas de red sin tiempo límite;
   trabajos que puedan pasar de 270 s o que no revisen `ctx.quedaMs()`; cosas que dependan de Windows.
4. **Prueba de aguante corta:** dos negocios al mismo tiempo en modo frío; que no se mezclen datos, que no
   haya trabajos duplicados ni atorados y que el vigilante (`vigilar`) recupere uno interrumpido a la mitad.

## Reglas

No uses git para cambiar nada (el coordinador hace los commits). No mates procesos de otros carriles (puertos
tuyos: 8792, 8793 y 5544). Nunca imprimas el contenido de `.env.local`. No abras otros agentes.

## Entrega

`docs/pruebas/produccion.md`: qué probaste, qué falló, qué corregiste (archivo y porqué) y qué queda como
riesgo sin probar (por ejemplo, lo propio de Neon y de Vercel). Bitácora `docs/avance/P.md` al día. Al
terminar cada tarea: `npm run tipos:carril -- server pruebas` y `npx vitest run pruebas shared` en verde.
Trabaja de corrido hasta terminar las cuatro tareas; lo que no puedas resolver, anótalo y sigue.
