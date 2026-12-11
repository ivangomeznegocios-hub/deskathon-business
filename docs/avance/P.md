# Carril P · avance
Actualizado: 17:40

## Ya funciona
- **Postgres de verdad en local** (Postgres 17, puerto 5544, SSL obligatorio y contraseña SCRAM, como Neon), sin
  instalar nada en el sistema: binarios del paquete `embedded-postgres` instalado solo en `tmp/P/`.
  `node pruebas/frio/base.mjs iniciar` (imprime la `DATABASE_URL`) · `vaciar` · `parar`.
- **Recorrido completo contra Postgres** (un proceso, `server/dev.ts` en 8792), ya con todos los arreglos:
  resumen en 59 s, 47 trabajos hechos, fila sin problemas. Subir y bajar archivos (BYTEA) da los mismos bytes;
  `/s/…` y `/l/…` publicados contestan 200.
- **Modo frío** (`pruebas/frio/`): la función armada con el mismo empaquetador de `build:vercel`, cada petición en
  un proceso nuevo, con disco de solo lectura, mayúsculas como en Linux, sin `node_modules` y `waitUntil` como
  Vercel. Las llamadas internas de la fila llegan al mismo servidor (`URL_PUBLICA`).
  Comando único: `node pruebas/frio/frio.mjs --limpia` (sale con 0 si todo cuadra).
  Recorrido en frío: resumen en 231 s, 160 peticiones todas 200, cero escrituras a disco, cero mayúsculas.
- **Aguante** (`node pruebas/frio/frio.mjs --limpia --aguante`, y `--modo=azar`): dos negocios a la vez llegan al
  resumen sin mezclar datos, sin trabajos atorados ni repetidos, y el trabajo matado a la mitad lo rescata el
  vigilante. En modo azar: cero 500. En modo "un proceso por petición" hubo un 500 y un proceso caído por falta
  de memoria de la máquina (Postgres local contestó `out of memory`), no del servidor.

## Corregido (columna del servidor)
1. `server/trabajos/index.ts` · `encolar`: con Postgres de verdad, encolados simultáneos del mismo carril
   creaban trabajos repetidos (6 a la vez → 4 trabajos de Gerenta). Ahora toma el renglón del negocio como
   candado, igual que `tomar`.
2. `server/trabajos/index.ts` · `vigilar`: su freno vivía en memoria; publicado, cada sondeo mandaba hasta 5
   llamadas internas de más. Ahora solo re-despacha si la fila lleva 10 s quieta (`REDESPACHO_MS`).
3. `server/trabajos/index.ts` · `cuantosPuedenArrancar`: cuenta lo que cabe en el cupo libre (antes, una llamada
   por pendiente). Con 1 y 2: de 181 llamadas internas a 79 en el recorrido en frío.
4. `server/db/index.ts` · esquema: en una base vacía 3 de 8 arranques simultáneos tronaban. Ahora se revisa con
   una consulta y solo se aplica si falta, con candado consultivo.
5. `server/db/index.ts` · `attachDatabasePool(pool)` (recomendación de Vercel para `pg`).
6. `server/db/index.ts` · `tx()`: (a) un corte de la base a media transacción tumbaba el proceso entero (nadie
   escuchaba el `error` del cliente); (b) una instancia congelada a media transacción dejaba con candado el
   renglón del negocio. Ahora escucha el error, pone `SET LOCAL idle_in_transaction_session_timeout = '30s'` y
   registra la transacción con `waitUntil`. Probado con `tmp/P/congelada.cjs`.

## En proceso
- Nada.

## Falta / bloqueado
- No se puede probar con Neon ni Vercel de verdad todavía. Riesgos y qué revisar al publicar:
  `docs/pruebas/produccion.md` (duración y Fluid, llamadas internas sin protección de despliegue, pooler de
  Neon, espacio de Neon ~3.5 MB por negocio, sin cron).
- Queda ~24 % de llamadas internas vacías (despachos simultáneos); arreglarlo pide una columna nueva en `trabajo`.
  No lo hice para no mover la fila a un día de la entrega.

## Decisiones
- Pruebas en frío solo con IA simulada (sin costo). Postgres local con `sslmode=verify-full` y su propia
  autoridad: igual de estricto que `sslmode=require` contra Neon con `pg` 8.
- El paquete se arma con lo que haya en la carpeta: un carril a medio cambio con una importación rota rompe el
  armado completo (en `tsx` solo se apaga esa pieza). Armar para producción solo con todo en verde.
- Sin pedidos a otros carriles: la revisión de `server/**` no encontró nada que falle publicado en sus carpetas.
