# Vuelta del dueño · encargo de todos los carriles (viernes 23:35)

Iván ya recorrió DeskANT completo con un negocio suyo, en computadora y en celular. Le gusta lo que hacen las
hormiguitas; lo que no le gusta es **cómo se vive**: se siente como un chat, pregunta demasiado y muy pronto,
todo aparece de jalón y se pierde, y hay mucho texto. Esta vuelta arregla eso. **Sus palabras están en
`tmp/coordinador/comentarios-dueno.md`** (25 puntos y notas). Léelo entero antes de empezar: es la fuente.
Ese archivo no se sube: el repo es público, así que **no copies sus frases ni el nombre del negocio con el que
probó** a nada que viva en el repo.

Donde este encargo choque con `deskant-instrucciones-visuales.md`, **gana este encargo** (es lo último que
pidió el dueño): se va el "Modo tranquilo", se va la letra de pixeles en textos y números, se va la columna de
chat fija y las hormiguitas se presentan de una en una. El pixel art de las hormiguitas y el hormiguero se queda.

Lo que ya funciona en producción (recorrido completo hasta el resumen) **no se rompe**: todo cambio de
contrato es agregado y opcional, y `pruebas/recorrido.ts` debe seguir llegando al resumen.

## 1. Cómo debe vivirse ahora (de principio a fin)

1. **Inicio.** Igual: una frase y sus enlaces. Con micrófono.
2. **La Gerenta, sin chat.** No hay columna de mensajes. La Gerenta se ve como personaje: trabajando en su
   escritorio con su frase viva ("Buscando tu negocio…") y, cuando necesita algo, voltea y muestra **una sola
   tarjeta** con una pregunta y botones grandes. Lo ya platicado no se ve como lista: queda detrás de un enlace
   "Ver lo que hemos platicado".
3. **Lo que encontró en internet = una sola lista.** Una tarjeta con renglones (página, Instagram, Facebook…),
   cada uno con "Es mío", y **un solo botón "Continuar"**. Con uno marcado basta. Lo que no marque no se usa
   y no estorba: nadie se queda esperando respuestas.
4. **Su página se lee completa.** Si confirmó su página, de ahí se saca WhatsApp, teléfonos, correo y redes
   enlazadas, y solo se le pide confirmar todo junto: "En tu página vi esto… ¿está bien?" (renglones ya
   marcados + Continuar). Nunca se le pregunta algo que está en su página.
5. **La Gerenta pregunta máximo 2 cosas generales**, solo si no las encontró y hacen falta. Nada de logo,
   registro de marca ni contraseñas en la apertura. En total, con 3 o 4 respuestas ya trabajamos.
6. **Las hormiguitas trabajan desde el principio.** En cuanto hay algo confirmado se les llama y empiezan a
   revisar, aunque el dueño todavía no las vea.
7. **Se presentan de una en una.** La Gerenta dice "te presento a mi equipo"; la vista **baja sola** al túnel
   de cada una (¡fum!, sin preguntar), y cada hormiguita se presenta en dos renglones (qué hace y qué pedirle)
   y hace **una sola pregunta** con botones, que se puede dejar para después. Mientras tanto, los túneles de las
   que faltan se ven con candado. Al terminar la última: "¡Ya las conoces!" y se desbloquea todo (¡fum!).
8. **Nunca perderse.** Siempre se entiende: quién trabaja (animación en bucle y barra de avance visible), qué
   habitación necesita algo ("?" grande), qué está lista para ver ("¿Te gusta?"), qué ya quedó (estrella grande
   y "Terminada") y qué falta. La Gerenta **ondea una bandera** cuando alguien necesita al dueño, y la píldora
   "X te hizo una pregunta → Ir con X" (que le encantó) se ve más. En el dock, cada hormiguita tiene su luz:
   parpadea si te necesita, brilla si tiene algo listo. Arriba, un **avance del equipo en porcentaje** y la
   calificación con su nombre ("Salud digital 86 de 100"), con números que se lean bien.
9. **El chat solo aparece cuando lo abres.** En computadora el hormiguero ocupa todo; al tocar una habitación,
   una hormiguita o "Pregúntale a la Gerenta" se abre el panel de la derecha (ficha + plática con esa
   hormiguita). Se cierra y vuelve el hormiguero completo.
10. **Fichas en pasos, no en texto.** Cada habitación se cuenta en 3 pasos cortos: *Lo que encontré* (una o dos
    frases y la evidencia a la vista) → *Mi propuesta* (primero lo visual) → *¿Qué hacemos?* (Me gusta ·
    Hazlo de nuevo · Después). Texto largo, plegado. Íconos de cada red. **Toda habitación se puede dar por
    terminada** con su estrella, tenga solución o no.
11. **Nada se descarga como nota.** Las recomendaciones son tareas dentro de la habitación ("Abre tu TikTok":
    Ya lo hice / No lo quiero / Después). El resumen se baja como **una sola página** que se puede imprimir.
12. **El resumen no es el final.** Desde ahí se sigue trabajando: pedirle más a cada hormiguita, hablar con
    una persona de Punto Empresarios o programar la próxima revisión.

## 2. Acuerdos entre carriles (para trabajar en paralelo sin esperarse)

**A · Lista de confirmación.** El mensaje de la Gerenta trae `tarjetas: TarjetaVerificacion[]` como hoy, con
dos campos nuevos opcionales: `marcada?: boolean` (viene ya marcada porque está enlazada desde una página que
el dueño ya confirmó) y `origen?: string | null` ("Lo vi en tu página"). La interfaz dibuja **una** tarjeta
con renglones y "Continuar". Al tocar Continuar: por cada renglón marcado manda la confirmación de siempre
(`si`); por cada uno que el dueño rechazó a propósito, `no`; los que no tocó **no se mandan** (se quedan
`pendiente` y no se usan). Después manda al hilo de la Gerenta `{ texto: 'Continuar', boton:
'identidad_continuar' }`. El servidor, al recibirlo, sigue sin esperar a nadie. Contestar tarjeta por tarjeta
(como hoy) debe seguir funcionando.

**B · Presentación.** El **primer mensaje del hilo de cada hormiguita** (autor `hormiga`) es su presentación:
máximo dos frases (qué hace y qué pedirle) y a lo más **una** pregunta con `botones` (siempre con una salida
tipo "Después"). Se guarda en cuanto se le llama. Si el dato ya se sabe, no pregunta: dice con qué se pone a
trabajar. La interfaz presenta en el `orden` en que fueron llamadas.

**C · Dar por terminada.** `AccionCamara` gana `{ accion: 'finalizar' }`: la habitación pasa a `listo`. Vale
desde `semaforo` y `esperando_visto_bueno`; si tiene solución lista para ver, equivale a "Me gusta". No cambia
el color del semáforo ni infla la calificación.

**D · Tareas del dueño.**

```ts
export type EstadoTarea = 'pendiente' | 'hecha' | 'descartada' | 'despues';
export interface Tarea {
  id: string; camaraId: string; hormiga: ClaveRama;
  titulo: string;            // "Abre tu cuenta de TikTok"
  detalle: string | null;    // una o dos frases: para qué y cómo
  red: TipoActivo | null;    // para dibujar su ícono
  pide: 'enlace' | 'texto' | null;  // qué se le pide al marcarla hecha (su usuario o enlace)
  estado: EstadoTarea; respuesta: string | null; actualizadaEn: string;
}
// EstadoNegocio.tareas: Tarea[] · evento 'tarea.guardada' · POST /api/negocios/:id/tareas/:tid { estado, respuesta? }
```

Las constructoras las entregan junto con su solución. Una habitación con tareas `pendiente` no se da por
terminada sola; `despues` la deja en espera y la guía lo recuerda una vez, sin insistir.

**E · Avance del equipo.** `avanceEquipo(estado)` en `shared/reglas.ts` → `{ total, porHormiga }` (0 a 100).
Cada hormiguita llamada pesa lo mismo; su parte es el promedio de sus habitaciones: por revisar 0 · revisando
15 · con semáforo 40 · construyendo 60 · esperando visto bueno 80 · terminada u omitida 100.

**F · Próxima revisión.** `Negocio.proximaRevision: string | null` (fecha) y
`POST /api/negocios/:id/seguimiento { proximaRevision }`.

**G · Habitaciones nuevas** (se agregan al catálogo cuando su constructora ya exista): Publicidad se parte en
`publicidad.anuncios` (anuncios activos y dónde conviene), `publicidad.meta` (Facebook e Instagram) y
`publicidad.google` (búsquedas de Google); `visibilidad.seo` (subir en Google) y `visibilidad.competencia`
(tu competencia); y `<rama>.personalizado` ("Trabajo personalizado"), que aparece en un túnel cuando todas
sus demás habitaciones están terminadas u omitidas.

Si un acuerdo no te sirve tal cual, propón el cambio en `docs/pedidos.md` (`[tu carril → carril]`) y sigue.

## 3. Carriles de esta vuelta

| Carril | Carpetas que SÍ edita | Puertos |
| --- | --- | --- |
| **K** Columna | `shared/**`, `server/{tipos,registro}.ts`, `server/{nucleo,orquesta,trabajos}/**`, `server/rutas/api.ts`, `web/src/estado/**`, `pruebas/**` | api 8787 · web 5173 |
| **B3** Gerenta y plática | `server/platica/**`, `server/ia/**` (menos `tipos.ts`, `index.ts`, `simulador.ts`) | api 8783 |
| **A4** Hormiguero y elementos fijos | `web/src/{hormiguero,dock,barra,guia}/**` y sus hojas en `web/src/estilos/` | web 5191 |
| **A5** Disposición, plática, voz y letra | `web/src/App.tsx`, `web/src/{inicio,platica,ui}/**`, `web/src/estilos/{tokens,base,disposicion,platica}.css` y `fuentes/` | web 5182 |
| **A7** Fichas | `web/src/trabajo/**`, `web/src/estilos/{ficha,bloques,tarjetas}.css` | web 5187 |
| **CF** Revisoras y soluciones de Redes, Google y Publicidad | `server/hormigas/**`, `server/herramientas/**`, `server/entregables/{redes,google,publicidad}/**` | api 8784 |
| **R** Resumen y cotizador | `web/src/resumen/**` y la hoja del resumen en `web/src/estilos/`; después `server/entregables/landing/**`, `server/rutas/publico.ts`, `recursos/landing/**` | web 5189 · api 8785 |

### K · Columna (primero el contrato: los demás dependen de ti)

1. **En tus primeros 40 minutos**, y avisando en `docs/pedidos.md` en cuanto esté: acuerdos A (campos de
   tarjeta), C (`finalizar`), D (tareas: contrato, reductor, núcleo, ruta, cliente real y simulado,
   `ResultadoConstruccion.tareas`), E (`avanceEquipo` con su prueba) y F (próxima revisión). Los estados ya
   guardados en la base no traen `tareas` ni los campos nuevos: el reductor y la lectura deben tolerarlo.
2. **La demostración** (`web/src/estado/simulado.ts`, `shared/ejemplo.ts`): que `?simulado` muestre el
   recorrido nuevo (lista de confirmación con Continuar, confirmación de lo visto en la página, presentación
   de cada hormiguita con su pregunta, tareas, dar por terminada). A4 y A5 prueban contra eso.
3. **Hormiguitas desde el principio**, junto con B3: que `activarHormigas` se pueda llamar pronto (con lo que
   se sepa) y otra vez después, que la Gerenta pueda seguir preguntando mientras las demás ya trabajan, y que
   un dato que llegue tarde lo aproveche la revisión. Deja escrito qué significa cada `etapa` después del cambio.
4. `pruebas/recorrido.ts`: que conteste con el protocolo nuevo (Continuar) y siga llegando al resumen. Solo el
   coordinador lo corre contra producción.
5. Habitaciones nuevas (acuerdo G) cuando CF o B3 avisen que su constructora existe; tipos de solución
   nuevos (`anuncios_meta`, `anuncios_google`, `seo_pagina`, `comparativa_competencia`, `encargo`) desde ya.
6. **Trabajo personalizado** (después del punto 3), con B3: la habitación aparece cuando el túnel quedó
   terminado, su hormiguita pregunta "¿En qué me pongo a trabajar ahora?" y lo que pida el dueño se construye
   como una solución `encargo` (con Inspectora y "Me gusta / Hazlo de nuevo" como las demás).
7. Mensajes a la Gerenta en cualquier etapa (ayuda) y, después del resumen, que todo siga vivo.

### B3 · Gerenta y plática

1. Apertura corta (puntos 1 a 5 del dueño): una sola lista de lo encontrado con el acuerdo A; con un "sí"
   basta; `identidad_continuar` sigue sin esperar; nada sin confirmar se usa.
2. Si confirmó su página: leerla completa (`leerPagina` de `server/herramientas/pagina.ts` ya saca redes y
   WhatsApp; si te falta correo, teléfonos u otra cosa, pídeselo a CF) y mandar **una** confirmación con todo
   ya marcado y `origen`. Lo que está en su página no se pregunta.
3. Máximo 2 preguntas generales de la Gerenta, solo de lo que no se sabe y hace falta. Fuera de la apertura:
   logo, registro de marca, contraseñas, lista de redes. Contraseñas no se pregunta más (si una habitación de
   verdad lo necesita, lo pregunta su hormiguita al final y se puede omitir).
4. Llamar a las hormiguitas pronto (con K) y guardar la **presentación** de cada una (acuerdo B): escoge para
   cada una la única pregunta que más le sirve a sus habitaciones; si ya se sabe, no pregunta.
5. La Gerenta como ayuda en cualquier momento: "¿dónde hago…?", "¿quién ve…?" → contesta corto, dice a qué
   hormiguita o habitación ir (con `camaraId` si aplica) y anota para el asesor lo que esté fuera de alcance.
6. Mini-plática de cada hormiguita: respuestas cortas, un paso a la vez, nunca un bloque de texto; el dueño
   decide y nunca se le hace sentir que hizo algo mal.
7. Con K: "¿En qué me pongo a trabajar ahora?" y la solución `encargo`. El cierre del resumen ya no dice que
   se acabó: invita a seguir (pedir más, hablar con una persona, próxima revisión).

### A4 · Hormiguero y elementos fijos

1. **En computadora no se vieron las animaciones.** Antes que nada: revisa si se apagan con la preferencia del
   sistema de "reducir movimiento" (en Windows es común tener apagados los efectos de animación) o por tamaño
   de pantalla. El dueño quiere las animaciones **siempre**: nada las apaga (se puede pausar solo cuando el
   panel de Deska está oculto). Comprueba en 1100 × 720 y 1600 × 900 con esa preferencia encendida y apagada.
2. Quitar "Modo tranquilo" de la barra (ponte de acuerdo con A5, que quita su estado en `App.tsx`).
3. **Presentación de una en una** (punto 7 de §1, acuerdo B): cola de presentaciones, la vista baja sola al
   túnel, tarjeta junto a la hormiguita (dibujo, nombre, sus dos frases, su pregunta con botones, "Siguiente" y
   "Saltar presentación"), candado en los túneles que faltan y ¡fum! al desbloquear. Si el dueño regresa a un
   negocio ya avanzado, no se repite.
4. **Estados que se entiendan de un vistazo** (punto 8 de §1): trabajo en bucle (caminan entre habitaciones,
   nunca se teletransportan), barra de avance visible en cada habitación, "?" grande donde se necesita al
   dueño, estrella grande y "Terminada", y que se note que las habitaciones se tocan (la primera vez, una
   pista "Tócala").
5. La Gerenta ondea su bandera cuando alguien te necesita o hay algo listo; tocarla hace lo mismo que la
   píldora. La píldora, más visible.
6. Dock: luz por hormiguita (parpadea "Te necesita", brilla "Lista para ver", se mueve "Trabajando", estrella
   "Terminó") y su porcentaje; al tocarla, baja a su túnel y abre lo siguiente que tiene pendiente.
7. Barra de arriba: "Avance del equipo NN %" (acuerdo E; mientras K lo entrega, calcula igual en tu carpeta) y
   "Salud digital NN de 100" con su nombre y explicación al tocarla. Fuera la casita con un número suelto.
8. Franjas de tierra para los cinco departamentos (una más oscura, otra más clara), con el nombre del
   departamento visible en cada túnel.

### A5 · Disposición, plática, voz y letra (los puntos 5 y 6 de esta lista pasan a A7)

1. **Letra legible en todo**: Plus Jakarta Sans (ya está en el proyecto) con negritas para títulos y números;
   la de pixeles deja de usarse en textos y números (`tokens.css`). Avisa a A4 y R los nombres de los tokens.
2. **Sin columna de chat** (punto 9 de §1): el hormiguero ocupa todo; el panel derecho se abre al tocar una
   habitación, una hormiguita o "Pregúntale a la Gerenta" (botón fijo nuevo), y se cierra. En celular, la hoja
   de abajo como hoy.
3. **La Gerenta sin chat** (puntos 2 a 5 de §1): tarjeta de personaje con una pregunta a la vez, la lista de
   confirmación con "Continuar" (acuerdo A, también para lo visto en su página) y el historial detrás de un
   enlace. Quitar el estado de "Modo tranquilo".
4. **Micrófono en toda caja de texto** (inicio, redactor, comentario de "Hazlo de nuevo", respuesta de
   tareas): reconocimiento de voz del navegador en español de México, solo si el navegador lo trae (si no, el
   botón no aparece; en el panel de Deska no existe). Lo dictado cae en la caja para revisarlo y se manda
   normal. Sin servicios nuestros ni de pago.
5. **Fichas en pasos** (punto 10 de §1): los tres pasos, lo visual primero, texto plegado, íconos propios de
   cada red (dibujados en el proyecto, nada remoto), evidencia a la vista (miniatura si la evidencia trae
   imagen nuestra), la semana 1 compacta (las 7 publicaciones en tira, con copiar texto y guardar imagen),
   "Dar por terminada" en toda habitación (acuerdo C) y las **tareas** (acuerdo D): Ya lo hice (pide su
   usuario o enlace si `pide`) · No lo quiero · Después.
6. La plática con cada hormiguita dentro del panel tampoco parece mensajería: su dibujo, lo que propone o
   pregunta ahora como tarjeta con botones, la caja para pedirle algo (con micrófono) y el historial plegado.

### A7 · Fichas (nuevo, 23:50)

Los puntos 5 y 6 de la lista de A5: fichas en tres pasos con lo visual primero, texto plegado, íconos propios de
cada red, evidencia a la vista, semana 1 compacta, "Dar por terminada" en toda habitación, las tareas del dueño
y la plática con cada hormiguita sin aspecto de mensajería. El micrófono lo hace A5 en `web/src/ui/` y A7 lo usa.

### CF · Revisoras y soluciones de Redes, Google y Publicidad

Primero lo que cambia lo que el dueño ve hoy; después las habitaciones nuevas.

1. **Dos teléfonos no es un error** (punto 11): se pregunta ("¿Los dos son tuyos? Uno para WhatsApp y otro
   para llamadas, o son de sucursales") y solo si el dueño dice que uno está mal va a la tabla de
   correcciones. Nunca "unifícalos". Aplica a la revisión, a la tabla y a las alertas de datos distintos.
2. **Lectura completa de su página** para B3: que `leerPagina` entregue WhatsApp, teléfonos, correos, redes,
   dirección y horario de la portada y de su página de contacto; dile a B3 en `docs/pedidos.md` el nombre y la
   forma.
3. **Redes que te convienen** (punto 14): sin archivo de texto. Tarjetas cortas por red (`red` para su ícono,
   una línea de para qué le sirve, una de qué hacer hoy), una calificación de su presencia por red hecha solo
   con lo leído (di cómo se calcula; sin lectura = "sin datos") y **tareas** (acuerdo D). `descargar: false`.
4. **Contenido y semana 1** (punto 15): miniaturas de sus publicaciones reales como evidencia (imagen guardada
   con nosotros, más "ver la fuente") y recomendaciones con sus números de verdad ("llevas N días sin
   publicar", "aprovecha tus N seguidores"); textos de la semana más cortos (máximo 5 hashtags).
5. **Mismo usuario** (punto 16): explicar en dos líneas por qué conviene, enseñar los que tiene hoy con su red,
   y **preguntar antes de proponer** (bloque `opciones`: "Así las dejo" · "Quiero unificarlas"); solo si quiere
   unificarlas se enseñan los nombres disponibles. Se queda el aviso de que nada es 100 % seguro hasta
   registrarlo.
6. **Historias y video** (punto 17): máximo 2 guiones, el formato recomendado, la pregunta "¿Quieres salir a
   cuadro?" y un aviso claro de lo que viene: "Muy pronto vas a poder grabarte aquí mismo con tu guion en
   pantalla y te entregamos el video editado con tus colores".
7. **Asistentes de IA** (punto 21): le encantó pero "se vende muy ligero": abre con por qué importa en una
   línea, enseña la prueba real del día (pregunta → qué contestó, con fuente) y 3 acciones con el contenido
   listo para pegar (preguntas frecuentes para su página, descripción, texto de la ficha).
8. **Google** (punto 22): cómo se ve hoy en bloques (estrellas, número de reseñas, lugar en cada búsqueda de
   prueba, con fecha y fuente), no en prosa; recomendaciones concretas.
9. Una sola alerta cuando dos hormiguitas ven la misma marca parecida.
10. Habitaciones nuevas (avísale a K cuando cada constructora exista): Publicidad en tres (punto 24, con el
    aviso "Muy pronto: conecta tu cuenta de anuncios y los dejamos montados"), `visibilidad.seo` (títulos,
    descripciones y preguntas frecuentes listas para pegar + "Muy pronto vas a poder conectar tu página para
    que lo hagamos por ti") y `visibilidad.competencia` (3 negocios de su misma ciudad y giro, o en línea si
    vende en línea; señales públicas con fuente, una calificación aproximada con las mismas señales y "aquí te
    gana / aquí le ganas").

### R · Resumen y cotizador

**Primero el resumen:**

"Descargar mi resumen" = **una sola página** (un archivo que abre en cualquier navegador, con botón para
imprimir o guardar como PDF, y que dice a qué hormiguita volver para pedir cada cosa); fuera el paquete de
carpetas. En lugar del archivo de calendario: seguir trabajando con mis hormiguitas · hablar con una persona de
Punto Empresarios · programar mi próxima revisión (7 días, 15 días, un mes; acuerdo F, con "Agregar a mi
calendario" como enlace). La competencia, más a la vista. El resumen no es el final.

**Después la página y el cotizador** (punto 23): entregar el cotizador con tres salidas: usarlo en la página que le hicimos, **insertarlo en su
propia página** (código listo para pegar) o **que una persona lo haga por él** (contacto del asesor); poder
simular una cotización. Más lo que dejó D4: etiquetas de "Cotizar" en servicios sin precio, escuelas con "Pide
informes" y negocios sin canal de contacto.

## 4. Reglas de esta vuelta

- `AGENTS.md` sigue valiendo entero (carpetas, sin instalar, sin git, secretos, español llano, nunca inventar).
- **La máquina tiene poca memoria** (7 GB y somos varios): nada de servidores encendidos al terminar una
  prueba, una sola cosa pesada a la vez, solo las pruebas de tu carpeta, y la interfaz se revisa con capturas
  de Chrome sin ventana, una a la vez (como A3/A4), contra `?simulado`. Hay un guardián que cierra procesos
  pesados si falta memoria: si te cierra uno, espera un minuto y repite.
- Lee `docs/pedidos.md` cada 10 minutos: ahí llegan los avisos de K y del coordinador.
- Publicaciones: **01:30, 03:30 y 05:30**; a las **06:30 se congela**. Media hora antes de cada una, tus
  carpetas deben estar con tipos limpios y pruebas en verde aunque el trabajo vaya a la mitad: entrega por
  capas, lo que el dueño ve primero va primero.
- Bitácora en `docs/avance/<carril>.md` en cada hito: si tu cuenta se queda sin sesión, otro agente retoma
  desde ahí.
- Lo que no alcance, dilo en la bitácora y deja en pantalla un "Muy pronto" honesto: el dueño lo aceptó para
  grabar video, conectar la página y conectar anuncios.

## 5. Hasta las 6 de la mañana nadie se detiene (lo pidió el dueño a las 23:45)

El dueño despierta entre 6 y 7 y quiere ver **todo** lo de su lista ya hecho, y además mejoras. Por eso:

- **Cuando termines tu lista, no pares.** Recorre tu parte como lo haría un dueño que no sabe de tecnología
  (celular y computadora), anota lo que se ve genérico, confuso o con mucho texto, y mejóralo: más visual, más
  claro, mejores animaciones, mejores textos. Deja cada mejora en tu bitácora.
- **Opciones de estilo.** Donde se genere algo con imagen (página, publicaciones, plantillas, anuncios), se le
  pregunta al dueño cómo lo prefiere antes de rehacerlo: con fotos reales, con ilustraciones o solo con sus
  colores (bloque `opciones` y la acción `elegir`, que ya existen), y se rehace en ese estilo.
- **Las páginas que hacemos se ven genéricas** (solo colores y texto): les faltan imágenes y personalidad.
  Primero las fotos del propio negocio (las que subió o las que se leyeron de su página y sus redes
  confirmadas); después fotos de uso libre con su licencia y su crédito guardados (nunca una imagen cuya
  licencia no conozcamos, ni personas reconocibles, ni marcas ajenas); y siempre ilustraciones propias como
  respaldo. Carril **D5** (página con personalidad) arranca en cuanto haya memoria en la máquina.
- **La máquina es el tope, no las cuentas.** No abras agentes ni procesos de más: cada uno cuesta memoria y
  si se acaba, se traba todo y perdemos horas. Si tu cuenta se queda sin sesión, el coordinador te releva.


## 6. Carril D5 · Página con personalidad y cotizador (lo toma R al terminar el resumen)

Carpetas: `server/entregables/landing/**`, `server/rutas/publico.ts`, `recursos/landing/**`; y, solo para
buscar y guardar fotos, un archivo nuevo propio en `server/render/` (sin tocar los demás de esa carpeta).

1. **Que la página deje de verse genérica.** Hoy es color y texto. Debe llevar imágenes en la portada y en las
   secciones, y tener carácter según el giro. Orden de dónde salen las imágenes: (a) las del propio negocio:
   las que subió el dueño y las que se leyeron de su página y sus redes **confirmadas como suyas**; (b) fotos
   de uso libre buscadas por giro en un catálogo abierto que no pida llave ni pago, **solo con licencia que
   permita uso comercial**, guardando autor, licencia y enlace, copiándolas a nuestros archivos (nada enlazado
   desde otro sitio) y poniendo el crédito al pie de la página; antes de usar una foto, la revisa la IA con
   vista: que corresponda al giro, sin personas reconocibles, sin marcas ajenas y sin texto; (c) las
   ilustraciones propias de `recursos/arte/` como respaldo. Si algo falla o tarda, la página sale con
   ilustraciones: nunca se queda sin construir (cada trabajo tiene ~270 s).
2. **Opciones de estilo.** Antes de rehacer, la solución pregunta cómo la prefiere el dueño: "Con fotos
   reales" · "Con ilustraciones" · "Solo mis colores" (bloque `opciones` + acción `elegir`), y se rehace así.
3. **Diseño con oficio.** En la máquina hay guías de diseño instaladas: léelas como referencia antes de
   rediseñar (`C:\Users\ivang\.claude\skills\better-layout\SKILL.md`, `better-typography`, `better-colors`,
   `better-ui`): jerarquía, ritmo, tipografía, contraste. La página se arma con plantillas y contenido
   escapado, como hoy: nada de HTML libre del modelo.
4. **Cotizador** (punto 23 del dueño): usarlo en la página que le hicimos, **insertarlo en su propia página**
   (código listo para copiar y pegar) o **que una persona lo haga por él** (contacto del asesor, si existe);
   que se pueda simular una cotización en la vista previa. Nunca se inventa un precio.
5. Lo que dejó D4 en `docs/avance/D.md`: "Cotizar" en servicios sin precio, escuelas con "Pide informes",
   negocios sin canal de contacto.
