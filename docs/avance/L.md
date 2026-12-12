# Carril L · avance
Actualizado: 10:11

## Ya funciona
- **«Probar en mi compu» (Parte 1).** Doble clic en `Probar en mi compu.cmd` (raíz) → corre la copia congelada en
  `http://127.0.0.1:8800` y abre el navegador. Guía: `docs/probar-en-tu-compu.md`.
  - Con IA de práctica, desde el lanzador (09:44–09:50): arranca en ~5 s; `/api/salud` dice `datos: local`
    aunque `.env.local` trae `DATABASE_URL` (se filtra); `node scripts/local/probar.mjs` crea un negocio, avanza
    la plática, llega a 22 cámaras y 18 entregables con imágenes dibujadas (`/f/…` 200), abre hormiguitas,
    recarga y el negocio sigue; 390 × 844 y 1100 × 720; **ninguna petición sale de la compu**.
  - Con IA real (09:47): `/api/salud` → `ia: real, datos: local`; un turno de plática (la Gerenta buscó en
    internet y contestó en ~9 s). ≈ US$0.17; apagada enseguida.
  - Doble clic con la copia ya abierta: no abre otra sobre los mismos datos (abre el navegador y se cierra sola).
  - Apagar y volver a abrir: el negocio sigue (PGlite en disco).
- **Preparar (coordinador, en cada integración):** `node scripts/local/preparar.mjs` (~10–25 s). Deja
  `.datos/mi-compu/copias/<fecha-hora>/` (interfaz + `servidor.cjs` + `recursos/`) y apunta
  `.datos/mi-compu/actual.txt` a ella; guarda las dos más nuevas. No toca `web/dist`, `panel/` ni `.vercel/`.
  Una copia abierta no se toca: la nueva se usa al reabrir. La vigente es de las 10:07.
- **Desde el celular (P1):** `Probar desde mi celular.cmd` (`--celular`, escucha en `0.0.0.0:8800` y muestra
  la dirección de la red). Probado solo el texto de la ventana; falta con un celular de verdad.
- **Demostración estática (Parte 2a):** `node scripts/local/demo.mjs` → `tmp/L/demo/` (≈ 800 KB, base
  `/deskathon-business/`, `.nojekyll` y `404.html`). `node scripts/local/probar-demo.mjs`: hospedaje donde solo
  existe la subcarpeta; hasta hormiguero, fichas y resumen en los dos tamaños; nada fuera de la subcarpeta,
  nada faltante, nada a otros sitios, sin errores.
- **Respaldo completo (Parte 2b): Render gratis + base Neon nueva**, guía paso a paso en `docs/respaldo.md`;
  archivos en `respaldo/` (`Dockerfile` genérico, sin probar). Modo `arrancar.mjs --nube` probado aquí
  (puerto de `PORT`, sin archivo de llaves, mensajes a la consola; con `RESPALDO_DATABASE_URL` usa Postgres).
- Tipos: `npm run tipos:carril -- server/local.ts scripts/local` sin errores (10:09).

## Falta / bloqueado
- Respaldo en Render: no creé cuentas ni publiqué (así se pidió). No probado en Render (0.1 CPU) ni con Neon.
  Requiere que `server/local.ts`, `scripts/local/**` y `respaldo/**` estén en `main` (pedido en `docs/pedidos.md`).
- `respaldo/Dockerfile`: sin probar (no hay Docker en esta máquina).

## Decisiones
- **Servicio: Render + Neon.** Hugging Face Spaces con Docker ya pide plan PRO (US$9) para crearlo; Koyeb pide
  tarjeta; Render no pide tarjeta. **PGlite sola ocupa ~600 MB** (medido) y el servidor con ella llegó a
  725–830 MB al dibujar: no cabe en los 512 MB gratis de Render, por eso los datos van en una base Neon nueva
  (gratis, sin tarjeta), que además no se borra cuando Render se duerme.
- La base del respaldo va en `RESPALDO_DATABASE_URL` (otro nombre, solo vale en modo nube) para que nadie pegue
  la publicada; `DATABASE_URL`, `POSTGRES_*` y `VERCEL*` se borran SIEMPRE del ambiente en `server/local.ts`.
- Del `.env.local` solo entran llaves y ajustes de IA; lo que ya trae el ambiente gana (así se prueba con
  `IA_SIMULADA=1`). La interfaz de la copia se compila con `VITE_SIMULADO=''` y `VITE_API=''`.
- Datos del dueño: `.datos/mi-compu/datos`; registro técnico: `.datos/mi-compu/registro.txt` (la ventana solo
  muestra frases llanas). Para probar sin ensuciar: `DATOS_LOCALES=<otra carpeta>`, `DESKANT_SIN_NAVEGADOR=1`.
