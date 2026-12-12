# Carril K · avance
Actualizado: 00:12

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
  tareas → "después"; botones mandan su `valor`). Falta correrlo contra un servidor local.
- Estados viejos de la base (sin `tareas`) se leen con `normalizarEstado` (núcleo, cliente y reductor).
- "Modo tranquilo": el estado ya no lo lee y borra lo guardado; `alternarTranquilo` ya no hace nada.

## En proceso
- Correr `pruebas/recorrido.ts` contra un servidor local con IA simulada.

## Falta / bloqueado
- Tipos de solución nuevos (`anuncios_meta`, `anuncios_google`, `seo_pagina`, `comparativa_competencia`, `encargo`):
  esperan a que B3 haga `RUBRICAS` parcial (si no, sus tipos se rompen).
- Habitaciones nuevas del catálogo (acuerdo G) cuando CF/B3 avisen.
- Trabajo personalizado (`encargo`).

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
