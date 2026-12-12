# Carril K · avance
Actualizado: 01:24 (tipos limpios en todo el proyecto a las 01:23; `npx vitest run pruebas` 39/39; recorridos
locales 3 y 4 en verde)

Columna de la vuelta del dueño: contrato, núcleo, orquesta, rutas, estado de la interfaz, demostración y pruebas.
Carpetas: `shared/**`, `server/{tipos,registro}.ts`, `server/{nucleo,orquesta,trabajos}/**`, `server/rutas/api.ts`,
`web/src/estado/**`, `pruebas/**`.

## Ya funciona
- **Contrato A, C, D, E, F** (23:53, aviso `[K → todos]` en `docs/pedidos.md`). Todo agregado y opcional; tipos limpios
  en TODO el proyecto (`npm run tipos:carril -- server shared web pruebas scripts api`, 00:11).
  - A: `TarjetaVerificacion.marcada?`, `.origen?`, `.dato?` (tarjetas de dato "dato-…", la respuesta queda en la
    tarjeta), `BOTON_CONTINUAR`, `MensajeVisible.boton?` (lo guarda la ruta de mensajes), ruta de activos con
    `turno: false`, `acciones.continuarLista(respuestas)`. Tarjeta por tarjeta sigue funcionando (solo cuenta la
    última lista: lo que no marcó en una lista anterior no detiene).
  - B: `MensajeVisible.presentacion?`; la orquesta guarda la presentación al llamar (la de la decisión, o
    `presentacionDe` de B3 conectada en `server/registro.ts`, o `PRESENTACION_DE_RESPALDO`); `presentacionDe(estado, hilo)`
    en `shared/reductor.ts` devuelve solo el mensaje marcado.
  - C: `AccionCamara { accion: 'finalizar' }`, `Camara.finalizada?`; con solución lista para ver = "Me gusta"; 409 si
    se está construyendo; `retomar` lo deshace; `acciones.finalizarCamara`.
  - D: `Tarea`, `EstadoTarea`, `CambioTarea`, `TEXTO_ESTADO_TAREA`, `EstadoNegocio.tareas`, evento `tarea.guardada`, ruta
    `POST /api/negocios/:id/tareas/:tid`, `ResultadoConstruccion.tareas?` (`TareaNueva`), `ContextoConstruccion.tareas?`,
    `nucleo.guardarTareas?`, `acciones.cambiarTarea` / `acciones.tarea`, `tareasDe`. "Ya lo hice" con `pide: 'enlace'`
    y un @usuario o enlace deja esa cuenta como suya.
  - E: `avanceEquipo`, `avanceDeCamara`, `AVANCE_POR_ESTADO` en `shared/reglas.ts`.
  - F: `Negocio.proximaRevision?`, `POST /api/negocios/:id/seguimiento`, `acciones.programarRevision`.
- **Llamado temprano** (para B3): `activarHormigas(id, decisiones, { temprano: true })` (o `{ cerrarApertura: false }`),
  `orquesta.cerrarApertura?.(id)`, `orquesta.refrescarRevisiones?.(id)`. Mientras la etapa es `platica` no se construye
  nada; al cerrar se presentan las que faltan y se revisa otra vez solo lo que cambió (huella por rama en
  `interno.huellas`); tampoco se construye lo que tiene una revisión esperando turno. Un activo confirmado después del
  cierre vuelve a revisar solo lo que le toca.
- **Demostración `?simulado`** con el recorrido nuevo: lista con Continuar (página, Instagram, Maps, Facebook), lo visto
  en su página ya marcado (tarjetas de dato + redes enlazadas), llamado temprano con presentaciones marcadas (Marca y
  Visibilidad preguntan, Redes e Infraestructura dicen con qué trabajan), 1 pregunta de la Gerenta, cierre "Te
  presento a mi equipo", tareas en Redes y Google, `finalizar`, `programarRevision`. `?auto` contesta todo solo.
- **Pruebas** (00:08): `npx vitest run pruebas` → `vuelta-dueno.test.ts` (11), `simulador-apertura.test.ts` (2),
  `simulador.test.ts`, `servidor.test.ts`, `actividad`, `alertas`, `evidencia`: todas en verde.
- `pruebas/recorrido.ts` con el protocolo nuevo (lista con `turno: false` + Continuar; lo marcado de su página = sí;
  tareas → "después"; botones mandan su `valor`; sin `--aprobar` termina cuando llega el resumen que pidió).
  **Corrido local a las 00:12** (servidor en 8787 con IA simulada y todas las piezas reales, `--aprobar`): llegó al
  resumen en 38 s, 4 de 4 presentaciones, 1 pregunta de la Gerenta con botones, 5 tareas. Log en
  `tmp/K/recorrido-1.log`. **Otra vez a las 00:52** con el llamado temprano de B3 (`tmp/K/recorrido-2.log`): las 4
  entran al segundo 1 (etapa `platica`), revisan, se presentan al cierre (9 s) antes de que la etapa salga de la
  plática, lo que cambió se revisa otra vez ("le vende a personas" ya sale en Redes) y solo entonces se construye;
  aparecen los 4 "Trabajo personalizado" y llega al resumen en 37 s. Servidor apagado al terminar.
- **Tipos de solución nuevos** (00:28): `anuncios_meta`, `anuncios_google`, `seo_pagina`, `comparativa_competencia`,
  `encargo` en `TipoEntregable`, con título, rama y salidas por defecto.
- **Publicidad en tres** (00:30, constructoras de CF): `publicidad.anuncios` (solo revisión), `publicidad.meta`,
  `publicidad.google`; con datos en la demostración.
- **Trabajo personalizado** (00:28): `<rama>.personalizado` en `CATALOGO_AL_TERMINAR` (`alTerminar`), aparece solo al
  terminar el túnel (después de la apertura y si hay constructora de `encargo`), su hormiguita pregunta
  `PREGUNTA_PERSONALIZADO`; lo que el dueño pide (con `camaraId` de la habitación o contestando esa pregunta) se
  construye por regla en la ruta de mensajes (`pedirEncargo`, `noEsEncargo`), un entregable por habitación. En la
  demo funciona (`encargoDemo`). Falta la constructora real de B3.
- **Un dato que llega tarde lo aprovecha la revisión**: al cerrar la apertura, al terminar cada revisión y al
  confirmar un activo después de la apertura se revisa otra vez lo que cambió (`planDeRefresco` + `marcarRefresco` +
  `encolarRefresco`, y `refrescarRevisiones`); la huella no cuenta lo que las revisoras escriben en el perfil, para no
  pedirse otra vuelta a sí mismas. El "Antes" de la calificación no se congela durante la apertura (`calcularPuntaje`
  con `congelar`), solo en `trabajando`/`resumen`, y si una segunda vuelta empieza antes de que el dueño apruebe algo,
  se vuelve a congelar al terminarla (sin parpadeo: se marca en el mismo cambio que cierra).
- `construirEncargo` de B3 registrada (`CONSTRUCTORAS_PLATICA`); el texto de respaldo del resumen ya invita a seguir.
- Al cerrar la apertura: las que ya trabajaban se presentan en el mismo cambio que pone `llamado` (la interfaz ya
  encuentra su presentación) y toman el motivo del cierre; `TEXTO_ESTADO_CAMARA.listo` = "Terminada"; la píldora
  final invita a pedir más y recuerda una vez las tareas para después.
- `visibilidad.seo` ("Que tu página salga en Google", `seo_pagina` de CF) en el catálogo y en la demo (00:56), y
  `visibilidad.competencia` ("Tu competencia", `comparativa_competencia` de CF) a las 01:05: **acuerdo G completo**.
  `TITULO_ENTREGABLE.encargo` = "Lo que pediste" (se lee bien en la voz de la Gerenta).
- **Lista con "Continuar" en una sola llamada**: `POST /api/negocios/:id/lista` (`RespuestaLista`,
  `ClienteApi.continuarLista`, `confirmarVarios` en el núcleo); `acciones.continuarLista` y `pruebas/recorrido.ts`
  ya la usan.
- **Tareas que piden un dato** (`pide: 'texto'`): la respuesta queda dicha en la plática de su hormiguita (de ahí la
  leen las soluciones) y corre su turno; en un trabajo personalizado rehace el encargo.
- Recorrido local 3 (00:58, `tmp/K/recorrido-3.log`): con `/lista`, `visibilidad.seo` y las tareas de D5; resumen en
  32 s. Servidor apagado.
- **Recordatorio de tareas una sola vez** (punto 14): al terminar lo básico de un túnel (antes de su "¿En qué me
  pongo a trabajar ahora?") o al llegar al resumen, la hormiguita recuerda lo que el dueño dejó para después, sin
  botones (no la pone en "Te necesita") y sin repetirse (`interno.tareasRecordadas`). Igual en la demo.
- `pruebas/recorrido.ts --encargo`: al llegar al resumen pide un volante al primer trabajo personalizado y espera su
  solución. Corrido local 4 (01:12, `tmp/K/recorrido-4.log`): resumen en 36 s, seo y competencia construidas, 4
  trabajos personalizados, encargo listo. Servidor apagado.
- **Preferencia de estilo de imágenes**: `elegir` con `fotos|ilustraciones|colores` (o `estilo_…`) guarda
  `perfil.notas.estilo_imagenes` para que las demás soluciones la usen por defecto (aviso a D5, CF y Marca).
- El aviso cuando falla un encargo ya no dice "lo dejé para después" (la habitación vuelve a esperar el pedido).
- **Una sola pregunta por solución**: de `ResultadoConstruccion.preguntas` solo se publica la primera (lo demás, como
  tareas); la bitácora del servidor avisa si una constructora trae más.
- Negocios de antes del catálogo nuevo: "Hazlo de nuevo" en los anuncios de `publicidad.anuncios` sigue funcionando
  (se usa la solución que ya tenía la habitación), con prueba.
- **Tareas que rehacen su solución** (`TareaNueva.rehacer` / `Tarea.rehacer`, solo con `pide: 'texto'`): al marcarla
  hecha con su dato, la solución de su habitación se rehace con él y la hormiguita lo dice; sin `rehacer`, el dato
  solo queda en la plática. Con prueba.
- La Gerenta de la demo contesta como ayuda: dice a qué hormiguita y habitación ir (`camaraId`), o que lo ve un asesor.
- Estados viejos de la base (sin `tareas`) se leen con `normalizarEstado` (núcleo, cliente y reductor).
- "Modo tranquilo": el estado ya no lo lee y borra lo guardado; `alternarTranquilo` ya no hace nada.

## En proceso
- Nada a medias (01:40). Todo lo de la lista de K está hecho y probado; lo que siga son ajustes que pidan los demás
  carriles en `docs/pedidos.md`.

## Cómo probar lo de K
- `npx vitest run pruebas` (39 pruebas: contrato nuevo, llamado temprano, trabajo personalizado, demostración).
- Demostración: `npm run dev:web` y `http://127.0.0.1:5173/?simulado&velocidad=3` → en la lista marca solo "Tu página"
  y toca Continuar; confirma lo visto en tu página; contesta "¿Dónde atiendes?"; mira las presentaciones; aprueba o
  da por terminado todo Marca para ver su "Trabajo personalizado". Con `&auto` se contesta solo.
- Servidor local con IA simulada: `PUERTO_API=8787 IA_SIMULADA=1 npx tsx server/dev.ts` y en otra terminal
  `npx tsx pruebas/recorrido.ts --aprobar --encargo` (apágalo al terminar).

## Falta / bloqueado
- Nada de mi lista. `server/provisional.ts` (del coordinador) todavía cierra el resumen con "Ya quedó lo principal…"
  (solo sale sin la plática cargada).

## Qué significa cada etapa (después de la vuelta del dueño; también en `shared/contrato.ts`, tipo `Etapa`)
- `platica`: la Gerenta abre (lista con "Continuar", lo visto en su página, ≤2 preguntas). YA puede haber hormiguitas
  llamadas temprano (`activada: true`) con túnel y revisando; nada se construye y el "Antes" no se congela. La
  interfaz no las enseña todavía (el dock solo trae a la Gerenta; la píldora no sale).
- `llamado`: la Gerenta cerró la apertura (momentáneo). Las que ya trabajaban quedan presentadas en ese mismo cambio;
  las nuevas se presentan al llamarlas. La interfaz presenta de una en una en el `orden` de `estado.hormigas`.
- `trabajando`: revisión (y segunda vuelta de lo que cambió) y soluciones en paralelo; la Gerenta es ayuda.
- `resumen`: todas terminaron lo básico y se pidió el cierre. NO es el final: se sigue pidiendo (trabajo
  personalizado, "Hazlo de nuevo", activar a mano —vuelve a `trabajando`—, dar por terminada, tareas).

## Decisiones
- `EstadoNegocio.tareas` es obligatorio en el tipo (como dice el acuerdo D y como ya lo usa R); lo viejo se normaliza.
- `Negocio.proximaRevision` y los campos nuevos de tarjetas, mensajes y cámaras son opcionales.
- `finalizar` sin solución deja `listo` + `finalizada: true`: cuenta como terminada para el dock y el avance, pero en la
  calificación vale lo de su color (no infla).
- Tareas: id estable por cámara + clave (o título); al rehacer se conserva lo decidido. Una tarea `pendiente` detiene
  su habitación solo cuando ya no espera visto bueno (primero se ve la solución). `despues` no detiene; la píldora final
  lo recuerda una vez.
- Un "no" en un llamado temprano se ignora (descartar es cosa del cierre). Temprano sin presentación = se presenta
  al cierre (pedido de B3).
- Huella de revisión por rama: activos confirmados que le importan + datos básicos; solo se rehace lo que sigue en
  `semaforo` sin solución.
- En la demo, "Las redes que te convienen" ya no se descarga (`descargar: false`): sus recomendaciones son tareas.
- Los tipos se revisan rápido con `npx tsc -p tmp/K/tsconfig.json` (server, shared, pruebas, estado) y
  `tmp/K/tsconfig-web.json` (toda la web) cuando el script de tipos del proyecto está ocupado.
