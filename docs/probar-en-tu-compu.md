# Probar DeskANT en tu compu

Sirve para usar DeskANT completo **sin gastar nada de Vercel** y **sin tocar lo publicado**. Corre en esta
computadora: la IA es la de verdad (con tu llave), y tus negocios de prueba se guardan aquí mismo.

## Abrirlo

1. Abre la carpeta del proyecto (`Deskathon`).
2. Dale **doble clic** a **`Probar en mi compu`** (el archivo con el engrane; se llama `Probar en mi compu.cmd`).
3. Se abre una ventana negra que te va diciendo qué pasa. En unos segundos se abre solo tu navegador en
   **http://127.0.0.1:8800**. Si no se abre, escribe esa dirección en tu navegador.

La primera vez tarda uno o dos minutos más (prepara su copia). Las siguientes, unos segundos.

## Apagarlo

**Cierra la ventana negra.** Con eso se apaga. Tus negocios de prueba se quedan guardados para la próxima vez.

## Bueno saber

- **No se gasta Vercel.** Nada sale a la página publicada ni a su base de datos.
- **La IA sí es la de verdad**: cada negocio que pruebes la usa (cuesta lo mismo que en la página publicada).
  Si la ventana dice «modo de práctica», es que no encontró tus llaves (el archivo `.env.local`).
- **Los negocios de prueba solo viven en esta compu.** No aparecen en la página publicada, y lo publicado
  no aparece aquí. Las páginas «publicadas» desde aquí solo se ven en esta compu.
- **Si le das doble clic otra vez** con la ventana abierta, no se abre otra copia: solo te abre el navegador.
- **Es una copia congelada**: no cambia mientras el equipo trabaja. Cuando el coordinador integra lo nuevo,
  prepara otra copia; para verla, cierra la ventana y vuelve a abrir `Probar en mi compu`. La ventana te dice
  de cuándo es la copia que estás usando.
- Si la ventana dice que **otro programa usa el lugar 8800**, cierra ese programa o reinicia la compu.
- Si algo falla, la ventana se queda abierta con el mensaje: mándale una foto al equipo.

## Desde tu celular (mismo Wi‑Fi)

1. Cierra la ventana de `Probar en mi compu` si la tienes abierta.
2. Dale doble clic a **`Probar desde mi celular`**.
3. La primera vez, Windows pregunta si dejas que **Node.js** use la red: elige **Permitir** (redes privadas).
4. La ventana te dice una dirección como `http://192.168.1.65:8800`: escríbela en el navegador de tu celular
   (conectado al **mismo Wi‑Fi** que la compu).

Úsalo solo en el Wi‑Fi de tu casa u oficina: quien esté en esa misma red podría abrirlo y usar tu IA.

## Para el equipo (técnico)

- Preparar una copia nueva (en cada integración): `node scripts/local/preparar.mjs` (~20 s). Compila la
  interfaz y empaqueta `server/local.ts` en `.datos/mi-compu/copias/<fecha-hora>/`; `.datos/mi-compu/actual.txt`
  apunta a la vigente. No toca `web/dist`, `panel/` ni `.vercel/`. Una copia abierta no se toca.
- Datos del dueño: `.datos/mi-compu/datos` (PGlite en disco). Mensajes técnicos: `.datos/mi-compu/registro.txt`.
- `server/local.ts` quita `DATABASE_URL`, `POSTGRES_*` y `VERCEL*` antes de cargar la app; del `.env.local`
  solo toma llaves y ajustes de IA. Lo que ya trae el ambiente gana.
- Probar sin ensuciar los datos del dueño: `DATOS_LOCALES=<otra carpeta>`, `DESKANT_SIN_NAVEGADOR=1`,
  `IA_SIMULADA=1`, `LOCAL_PUERTO=<n>` (se pueden poner antes de abrir el lanzador).
- Recorrido automático (Chrome sin ventana, IA de práctica): `node scripts/local/probar.mjs [--url …]`.
- Celular: `Probar desde mi celular.cmd` = `arrancar.mjs --celular` (escucha en `0.0.0.0:8800` y muestra las
  direcciones de la red). Probado solo el texto de la ventana (escuchando en 127.0.0.1, para no disparar el aviso
  del firewall en esta máquina); falta probarlo con un celular de verdad.
- Respaldo en la nube: `arrancar.mjs --nube` (ver `docs/respaldo.md`).
