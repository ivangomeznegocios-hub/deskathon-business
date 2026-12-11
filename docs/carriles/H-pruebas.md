# Carril H · Pruebas de integración (hacer de dueño y encontrar lo que no cuadra)

**Tú no construyes: pruebas.** Los otros carriles ya entregaron sus piezas y el coordinador ya las unió. Tu
trabajo es recorrer el producto completo **como lo haría el dueño de un negocio que no sabe de tecnología**,
en el navegador, contra el servidor de verdad, y dejar por escrito cada cosa que no funcione, se vea rota o
rompa una regla. Lo que encuentres lo arregla el dueño de ese código, no tú.

## Qué puedes tocar

- Escribir: `docs/pruebas/**` (tu reporte), `docs/avance/H.md` (tu bitácora), `tmp/H/**` (capturas y
  registros) y **líneas nuevas al final** de `docs/pedidos.md`.
- **Nada más.** No edites código de nadie aunque el arreglo sea de una línea. No instales nada. Nada de git
  que cambie algo. No abras otros agentes (salvo los tres que te pide tu arranque). (Reglas completas: `AGENTS.md`.)
- Puertos: servidor **8789**, interfaz **5189**. No uses ni mates los de otros.

## Lee primero

1. `AGENTS.md` (reglas y, sobre todo, §4 "Reglas del producto").
2. `deskant-instrucciones-visuales.md` completo: es la especificación de la interfaz. Su checklist final
   (§7) es tu lista de aceptación.
3. `docs/avance/coordinador.md` (cómo corre todo y las reglas vigentes) y, por encima, `docs/avance/A1.md`,
   `A2.md`, `B.md` (qué dice cada quien que ya funciona: eso es justo lo que vas a comprobar).
4. `shared/contrato.ts` (solo para entender nombres de estados cuando reportes).

## Cómo levantar el producto

```bash
PUERTO_API=8789 PAUSA_SIMULADA_MS=400 npx tsx server/dev.ts          # servidor (IA simulada si no hay llave)
PUERTO_API=8789 PUERTO_WEB=5189 npm run dev:web                      # interfaz
```

Abre `http://127.0.0.1:5189/` (**sin** `?simulado`: quieres el servidor de verdad) con las herramientas de
navegador de Deska (`preview_open`, etc.). El servidor tarda ~20 s en levantar; `GET /api/salud` debe decir
`ok: true` y `piezas.sinCargar: []`. Los datos viven en memoria: si reinicias el servidor, empiezas de cero.

Para comparar contra lo que el servidor manda (cuando dudes si el error es de pantalla o de datos):
`npx tsx pruebas/recorrido.ts --base=http://127.0.0.1:8789` imprime cada evento del recorrido.

Si `.env.local` ya tiene `ANTHROPIC_API_KEY` (revisa solo si la línea tiene valor, **sin imprimirlo**), repite
al final un recorrido con IA real: `PUERTO_API=8789 npx tsx --env-file=.env.local server/dev.ts`, con un
negocio real pequeño y público de México que elijas (su nombre y su Instagram o su página). Con IA real
**no publiques** ninguna landing (no toques "Publicar"): no tenemos permiso de ese negocio.

## Qué recorrer (dos tamaños: celular 390 × 844 y panel 1100 × 720)

Haz el recorrido completo en cada tamaño, tocando todo lo que un dueño tocaría:

1. **Inicio**: escribir la frase ("Vendo pasteles para bodas, se llama Dulce Lupita"), con y sin enlaces.
2. **Plática con la Gerenta**: contestar con botones y con texto libre; tarjetas "¿es tu negocio?" (di que
   sí a unas y que no a otra); "Dejar para después"; subir una foto cuando la pida.
3. **El llamado**: que aparezcan las hormiguitas llamadas, que se explique la que no entra y que se pueda
   activar a mano. Bajar al hormiguero.
4. **Revisión**: cámaras cambiando de estado, frases vivas, semáforos con su porqué y **su fuente** (cada
   hallazgo debe abrir su evidencia). Cámaras en gris que piden una captura: sube una imagen cualquiera
   en una, toca "Después" en otra.
5. **Soluciones**: abre la ficha de **cada** entregable que salga (logo, paleta, manual, textos, semana 1,
   ficha de Google, respuestas a reseñas, QR, búsquedas, landing, y los demás). En cada una: ¿se ve bien la
   vista previa?, "Me gusta", "Hazlo de nuevo" con un comentario, "Dejar para después" y retomarlo,
   "Descárgalo" (¿baja un archivo real y se abre?), copiar un texto, elegir una de las 3 opciones de logo.
6. **Mini-chat** de cada hormiguita: pídele un cambio ("pruébalo en otro color") y mándale una foto.
7. **Landing**: vista previa dentro de la ficha, "Publicar" con su confirmación, abrir `/s/<negocio>` en
   otra pestaña: cotizador, botón de WhatsApp, menú en celular.
8. **Resumen**: calificación antes → ahora, orden de ataque, competidores, alertas, "Esto lo ve un asesor",
   "Descargar todo mi paquete" (abre el ZIP: ¿trae los archivos?).
9. **Recargar la página a media revisión y al final**: debe volver al mismo punto, sin repetir animaciones
   ni perder nada. **Modo tranquilo**: nada debe quedar invisible ni moviéndose.
10. Casos raros: frase de 3 palabras, negocio sin nada en internet ("Solo uso WhatsApp"), mandar un mensaje
    vacío, tocar dos veces rápido el mismo botón, dejar todo "para después".

## Qué cuenta como hallazgo

- Algo no funciona, se traba, no avisa, o deja al dueño sin saber qué sigue.
- Algo se ve roto: encimado, cortado, fuera de pantalla, ilegible, sin contraste, botón menor a 44 px.
- Rompe una regla del producto (`AGENTS.md` §4): tecnicismos en pantalla (*scraping, prompt, pipeline, API,
  deploy, token, backend, render, bug, error 500*), una ruedita de "cargando", un dato inventado, un hallazgo
  sin fuente, algo que se publica sin confirmación, un paso que no se puede omitir, texto que regaña o
  insiste, texto que no es español de México de tú.
- No cumple un punto del checklist §7 del documento visual.
- Un error en la consola del navegador o un pedido que falla (revísalos en cada pantalla).

## Cómo reportar

`docs/pruebas/hallazgos.md`, una entrada por hallazgo, la más grave arriba:

```
### H-07 · [GRAVE | MEDIO | DETALLE] Título corto en una línea
- Dónde: pantalla y tamaño (ej. ficha del logo, 390 × 844)
- Pasos: 1… 2… 3…
- Esperaba: …        Pasó: …
- Evidencia: tmp/H/h07.png (y el texto del error de consola, si hay)
- De quién es: A1 hormiguero · A2 espacio de trabajo · B plática/IA · C revisión · D landing · E marca ·
  F redes/Google/publicidad · G panel · Coordinador (servidor, estado). Si dudas, di por qué.
  (D, E y F los atienden ahora los carriles D2, E2 y F2: en `docs/pedidos.md` escribe `[H → D]`, `[H → E]`, `[H → F]`.)
```

GRAVE = el dueño no puede terminar el recorrido o ve algo falso. MEDIO = estorba o confunde. DETALLE = pulido.

Por cada hallazgo GRAVE o MEDIO agrega además **una línea** al final de `docs/pedidos.md`:
`- [H → A2] H-07: título corto (ver docs/pruebas/hallazgos.md)`.

Cuando vuelvas a probar algo ya reportado y esté arreglado, márcalo en su entrada: `**Arreglado HH:MM.**`

## Ritmo

- Primera pasada completa en celular y deja el reporte **en cuanto tengas los primeros hallazgos graves**
  (no esperes a terminar todo). Después panel 1100 × 720, luego casos raros, luego vuelve a empezar: los
  carriles siguen cambiando cosas toda la noche y lo que hoy sirve puede romperse.
- Bitácora `docs/avance/H.md` con el formato de `AGENTS.md` §6 y, arriba, un tablero de una línea:
  `Graves abiertos: n · Medios: n · Detalles: n · Última pasada completa: HH:MM (celular / panel)`.

## Terminado significa

Reporte al día, cada hallazgo con pasos y evidencia, y tu respuesta final en español llano: cuántos
hallazgos por gravedad, los 5 más importantes, y qué partes del recorrido no pudiste probar y por qué. Sin
dar por bueno lo que no viste funcionar con tus propios ojos.
