# Carril R · avance
Actualizado: 00:14

## Ya funciona
- **"Descargar mi resumen" = una sola página** (`web/src/resumen/pagina.ts`, armada en el navegador y guardada con
  `plataforma.guardarArchivo` como `resumen-<negocio>.html`). Abre sin conexión a nada nuestro salvo las imágenes
  (direcciones completas a `/f/…`, o la imagen ya incrustada). Trae: calificación antes → ahora con barras por
  hormiguita, palabras de la Gerenta, "¿Qué sigue?", competencia en tarjetas, lo que conviene hacer primero (6, el
  resto abajo), lo que hizo cada hormiguita (cada habitación con su semáforo, su porqué, la miniatura y el estado de su
  solución, y sus tareas), alertas, "Esto lo ve un asesor" y la liga privada para volver. Cada cosa dice a qué
  hormiguita volver ("Pídeselo a Marca", "Vuelve con Marca…"). Botón "Imprimir o guardar como PDF" y estilos de
  impresión; se ve bien en 390 y en 1100. Todo escapado; enlaces solo http(s); el único código es el del botón de
  imprimir, permitido por su huella en la política de contenido de la misma página. Fuera el paquete de carpetas.
  Probado: `node tmp/R/resumen.mjs 390x844 c1` (descarga) y `node tmp/R/archivo.mjs <html> a2` (fotos y PDF de 10 páginas).
- **"¿Qué sigue?"** en lugar del archivo de calendario: "Seguir trabajando con mis hormiguitas" (cierra el resumen y
  vuelve al hormiguero) y por cada hormiguita llamada su fila con "Pídele más" (abre su espacio), con cuántas
  habitaciones terminó, cuántas están para ver y cuántas tareas suyas quedan; "Hablar con una persona de Punto
  Empresarios" solo si `cierre.contactoAsesor` existe; "Programar mi próxima revisión" (7 días, 15 días, un mes) →
  `acciones.programarRevision` (acuerdo F, de K) y respaldo con `plataforma.guardar`; luego "Agregar a mi calendario
  de Google" / "Agregar a Outlook" (enlaces con `plataforma.abrirEnlace`) y "Cambiar la fecha". En pantalla: "No te
  mandamos recordatorios por nuestra cuenta: la fecha queda guardada aquí y en tu calendario si la agregas."
- **Competencia más a la vista**: va justo después de "¿Qué sigue?"; una tarjeta por competidor con una frase
  ("En lo que pudimos comparar, te gana en 2 y le ganas en 1.") y cada renglón marcado "Aquí te gana" / "Aquí le
  ganas" / "Le ganas en cuanto lo apruebes", más su fuente.
- Pruebas: `npx vitest run web/src/resumen` (13). Tipos: `npm run tipos:carril -- web/src/resumen` limpio.

- **Cotizador en tres formas (punto 23)** — `server/entregables/landing/cotizador.ts`, enganchado en la ficha de
  "Tu página" (`constructora.ts`): (1) "Prueba tu cotizador como si fueras tu cliente" (vista previa del cotizador
  solo, `/s/borrador/<id>/cotizador`, con la nota "Pruébalo como si fueras tu cliente… Aquí nada se manda solo");
  (2) pasos "Úsalo en la página que te hicimos" · "Ponlo en tu propia página" + **código para pegar** (un `<iframe>`
  a `/s/<slug>/cotizador`, bloque `texto` copiable); (3) "Que una persona lo haga por ti" con el enlace del asesor,
  **solo si** hay `ASESOR_URL` https (las mismas variables que usa el cierre del resumen). Sin lista de precios:
  "no inventamos montos: llega una solicitud clara y tú contestas con tu precio". Sin canal: aviso rojo para dar
  WhatsApp, correo o teléfono antes de publicar.
- **Rutas nuevas** (`server/rutas/publico.ts`): `GET /s/:slug/cotizador` (solo publicado; es la única respuesta que
  se deja insertar en cualquier sitio: `frame-ancestors *`; la página completa sigue con `'self'`) y
  `GET /s/borrador/:id/cotizador` (vista previa, mismas reglas que el borrador). `dibujarLanding(…, { soloCotizador })`
  dibuja solo la sección del cotizador con su mismo código.
- **Pendientes de D4:** escuelas, academias, colegios, universidades, cursos y clases ya hablan de **informes**
  ("Pide informes", "Me gustaría pedir informes:", "Te mandamos la información", ceja "Informes", "Pedir informes" en
  cada curso), también en páginas ya guardadas o publicadas (se corrige al dibujarse: `modoCotizador`, `esDeInformes`,
  `contenidoAInformes`); productos sin precio dicen "Pregunta el precio" (o "Pídelo" / "Pide informes") en lugar de
  "Cotiza el tuyo"; negocio sin ningún canal: en la publicada, "Guárdala: muy pronto podrás mandárnosla desde aquí
  mismo" (antes "Se copia completa, lista para pegar", sin decir a dónde).
- Probado: `SOLO=escuela,caso-pobre,guitarras SERVIR=1 npx tsx server/entregables/landing/demo.ts` (caso nuevo
  `escuela`; índice con "Cotizador solo" y "Cotizador insertado en otra página" `/insertado/<slug>`), fotos con
  `node tmp/R/cotizador.mjs` en 390 y 1100 (`tmp/R/cot-*.png`), simulando una solicitud en cada una.
  `npx vitest run server/entregables/landing` → 127/127 (7 nuevas en `cotizador.test.ts`). Tipos limpios en
  `server/entregables/landing server/rutas web/src/resumen`.

## En proceso
- Nada a medias: resumen re-pasado a las 00:12 en 390 × 844 con la demostración (sin errores en consola, sin palabras
  prohibidas, descarga de 60 KB). Servidores apagados.

## Falta / bloqueado
- **D5 (§6 de vuelta-dueno.md): página con fotos y personalidad y opciones de estilo** — no empezado. Lo del cotizador
  (§6.4) y lo de D4 (§6.5) sí quedó.
- Las pasadas por la interfaz a veces salen en blanco cuando otro carril deja un archivo a medio escribir (pasó una vez
  a las 23:50 con `trabajo/Tareas.tsx`); repetir la pasada lo resuelve.

## Decisiones
- "Aquí te gana / aquí le ganas" se decide solo con lo que trae cada renglón (`web/src/resumen/competencia.ts`):
  Sí contra No; "En camino" cuenta como "le ganas en cuanto lo apruebes" (nunca como ganado) y contra un Sí es "te
  gana"; números (más es mejor, "8,900", "4.6 ★"); "Hace N días" con la misma unidad (menos es mejor). Precios,
  tiempos, horarios y lo que no se entienda: no se marca nada.
- La liga privada sale solo si es https (la web publicada, o el servidor del panel de Deska); en pruebas locales el
  archivo dice "Abre DeskANT en el mismo lugar donde lo usaste".
- Se borraron `web/src/resumen/ics.ts` y su prueba (ya nadie descarga calendario). `acciones.descargarPaquete` ya no
  se usa desde el resumen.
- Letra: el resumen ya no usa `--fuente-pixel`; títulos y números van en negritas con la letra normal.
