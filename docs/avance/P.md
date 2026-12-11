# Carril P · avance
Actualizado: 17:05

## Ya funciona
- **Postgres de verdad en local** (Postgres 17, puerto 5544, SSL obligatorio y contraseña SCRAM, como Neon), sin
  instalar nada en el sistema: binarios del paquete `embedded-postgres` instalado solo en `tmp/P/`.
  `node pruebas/frio/base.mjs iniciar` (imprime la `DATABASE_URL`) · `vaciar` · `parar`.
- **Recorrido completo contra Postgres** (un proceso, `server/dev.ts` en 8792): llegó al resumen en 53 s, 43
  trabajos sin fallas, sin encimados, eventos sin huecos. Subir y bajar archivos (BYTEA) da los mismos bytes;
  `/s/…` y `/l/…` publicados contestan 200.
- **Modo frío** (`pruebas/frio/`): la función armada con el mismo empaquetador de `build:vercel`, cada petición en
  un proceso nuevo, con disco de solo lectura, mayúsculas como en Linux, sin `node_modules` y `waitUntil` como
  Vercel. Las llamadas internas de la fila llegan al mismo servidor (`URL_PUBLICA`).
  Comando único: `node pruebas/frio/frio.mjs --limpia` (y `--aguante` para dos negocios + vigilante).

## Corregido (columna del servidor)
1. `server/trabajos/index.ts` · `encolar`: con Postgres de verdad, encolados simultáneos del mismo carril
   creaban trabajos repetidos (6 a la vez → 4 trabajos de Gerenta; PGlite los formaba solo). Ahora toma el
   renglón del negocio como candado, igual que `tomar`.
2. `server/trabajos/index.ts` · `vigilar`: su freno vivía en memoria; en Vercel cada sondeo de la interfaz
   (cada 1.5 s) puede caer en otra invocación y mandaba hasta 5 llamadas internas de más. Ahora solo vuelve a
   despachar si la fila del negocio lleva 10 s quieta (`REDESPACHO_MS`) con algo listo para arrancar.
3. `server/db/index.ts` · esquema: en una base vacía (primer despliegue) 3 de 8 arranques simultáneos tronaban
   con `duplicate key … pg_type_typname_nsp_index`. Ahora se revisa con una consulta y solo se aplica si falta,
   dentro de una transacción con candado consultivo. Y ya no toma candados de tabla en cada arranque en frío.
4. `server/db/index.ts` · `attachDatabasePool(pool)` de `@vercel/functions` (recomendación de Vercel para `pg`):
   suelta conexiones inactivas antes de congelar la instancia. Fuera de Vercel no hace nada.

## En proceso
- Recorrido completo en modo frío con los arreglos; después, prueba de aguante (dos negocios + vigilante).

## Falta / bloqueado
- La máquina es compartida y anda casi sin memoria virtual: el modo frío limita a 5 procesos vivos (lo demás
  espera turno, nada se pierde). Con eso la corrida en frío es lenta (cada petición arranca un proceso).

## Decisiones
- Pruebas en frío solo con IA simulada (sin costo). Postgres local con `sslmode=verify-full` y su propia
  autoridad: igual de estricto que `sslmode=require` contra Neon con `pg` 8.
- Detalle y riesgos en `docs/pruebas/produccion.md`.
