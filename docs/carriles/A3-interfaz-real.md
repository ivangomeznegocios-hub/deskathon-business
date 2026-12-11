# Carril A3 · La interfaz con el servidor de verdad

Los carriles A1 (hormiguero) y A2 (espacio de trabajo) ya terminaron su encargo, pero lo probaron con el
servidor **simulado** del navegador (`?simulado`). Tú tomas sus carpetas. Tu trabajo: que esa misma interfaz
funcione **de punta a punta contra el servidor real** (el que va a producción), en celular y en el panel, y
arreglar lo que no cuadre. No se rediseña nada: `deskant-instrucciones-visuales.md` manda.

## Lee primero

`AGENTS.md` → este archivo → `docs/avance/A1.md`, `docs/avance/A2.md` y la sección *Decisiones* de
`docs/avance/coordinador.md` → `deskant-instrucciones-visuales.md` → `shared/contrato.ts` y `shared/reglas.ts`.

## Qué puedes editar

- `web/src/hormiguero/**`, `web/src/App.tsx`, `web/src/{inicio,barra,dock,guia,trabajo,platica,resumen,ui}/**`,
  `web/src/estilos/**` (menos `tokens.css`).
- Por encargo del coordinador, además `web/src/estado/simulado.ts` y `shared/ejemplo.ts`, **solo** para la
  tarea 5. Nada más de `web/src/estado/**` ni de `shared/**`.
- `docs/avance/A3.md`, `tmp/A3/**` y líneas nuevas al final de `docs/pedidos.md`.

## Cómo correr (tus puertos: api 8791 · web 5191)

```bash
PUERTO_API=8791 npx tsx server/dev.ts                 # servidor real, IA simulada si no hay llave (~20 s en arrancar)
PUERTO_API=8791 PUERTO_WEB=5191 npm run dev:web       # http://127.0.0.1:5191/   (SIN ?simulado: habla con el 8791)
npx tsx pruebas/recorrido.ts --base=http://127.0.0.1:8791 --aprobar   # un "dueño de prueba" que recorre todo por la API
```

Mira la interfaz con las herramientas `preview_*` de Deska en 390 × 844 y en 1100 × 720. El carril H (pruebas)
usa los puertos 8789 / 5189: no los toques.

## Tareas, en este orden

1. **Recorrido completo como dueño contra el servidor real**, de la tarjeta de inicio al resumen, dos veces:
   con "Vendo pasteles para bodas, se llama Dulce Lupita" sin enlaces, y con un negocio con enlaces reales
   públicos (una página cualquiera de un negocio; no publiques su landing). Arregla lo que se rompa.
2. **Lo que el servidor real hace y el simulado no** (aquí están casi todos los fallos; pruébalos uno por uno):
   - Cámaras **en gris con una petición** (`necesita`: captura, foto o dato). Es el caso más común cuando una
     red no se deja leer. La ficha muestra la petición; "Después" manda `accionCamara omitir`, que **solo
     quita la petición** (no omite la cámara) y la hormiguita le construye su solución igual. Reglas exactas
     en `docs/avance/coordinador.md`.
   - Entregables con **archivos de verdad** (`archivos` con PNG, PDF, SVG): vista previa, miniatura en la
     cámara, "Descárgalo" y "Descargar todo mi paquete".
   - Eventos que llegan **de golpe y en otro orden** que el guion (el sondeo trae muchos juntos), segunda
     versión tras "Hazlo de nuevo", nueva revisión después de que el dueño manda una captura, hormiguitas en
     `te_necesita` y la píldora guía.
   - **Recargar la página a medio recorrido** y volver a entrar con la liga privada: todo debe quedar igual.
   - Esperas largas: nada debe verse congelado ni con ruedita; siempre una hormiguita trabajando y su frase.
   - Servidor caído o sin red: mensaje humano y reintento, nunca pantalla en blanco ni palabras prohibidas.
3. Si la causa está en el servidor o en el contrato, no lo parches en la interfaz: una línea en
   `docs/pedidos.md` (`- [A3 → coordinador] qué pasa, cómo repetirlo`) y sigue con lo demás.
4. **Hallazgos del carril H:** cada 20–30 minutos lee `docs/pruebas/hallazgos.md` y las líneas `[H → A1]` y
   `[H → A2]` de `docs/pedidos.md`. Atiende primero los graves y contesta en la misma línea:
   `→ **A3 HH:MM:** hecho` o `no aplica porque…`.
5. **Demostración más completa** (después de 1–4): agrega al guion simulado una cámara en gris con petición y
   entregables con `archivos` (imágenes propias con `urlPropia()` o datos en línea, nada remoto), para que
   esos dos caminos también se puedan probar sin servidor. `npx vitest run pruebas/simulador.test.ts` debe
   seguir en verde.
6. Al final, repasa los puntos del checklist de `deskant-instrucciones-visuales.md` (§7) contra el servidor
   real y anota en tu bitácora cuáles se cumplen y cuáles no.

## Al terminar cada hito

`npm run tipos:carril -- web/src` sin errores · `npx vitest run web` en verde · probado en el navegador contra
el servidor real · bitácora `docs/avance/A3.md` al día (formato de `AGENTS.md` §6). Trabaja de corrido hasta
terminar las seis tareas: no te detengas a preguntar; lo que no puedas resolver, anótalo y sigue.
