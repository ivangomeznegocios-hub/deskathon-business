# Pruebas de la vuelta de cierre · A6 (interfaz en local)

Sábado 12 de diciembre, 09:30 – 10:40. Todo en local: interfaz en `http://127.0.0.1:5191`, mi servidor en
`8791` con `DATABASE_URL=local` (datos en memoria). Nada contra lo publicado. Capturas en `tmp/A6/`.

## Cómo se probó

| Recorrido | Tamaños | Guion |
| --- | --- | --- |
| Simulado completo (`?simulado&velocidad=5&auto`) | 1100 × 720 y 390 × 844 | `node tmp/A6/sim.mjs 1100x720 d` · `… 390x844 m` |
| Publicidad en simulado (el negocio real no la llamó) | 390 × 844 | `node tmp/A6/sim-pub.mjs 390x844 p` |
| **Un** recorrido con IA real, negocio ficticio «Pastelería Nube Lila» (Toluca, sin enlaces). El dueño de prueba contestó «No, es otro» a lo que se encontró en internet. Frase → resumen en 318 s, 22 soluciones, 26 habitaciones | — | `npx tsx tmp/A6/recorrido.ts --base=http://127.0.0.1:8791 --frase=… --confirmar=no` (copia de `pruebas/recorrido.ts` que avisa la liga al empezar) |
| Ese negocio en la interfaz: en vivo y todas sus fichas | 1100 × 720 y 390 × 844 | `node tmp/A6/real.mjs 1100x720 rv vivo` · `… rf fichas` · `… 390x844 rfm fichas` |
| Acciones del dueño con IA real: «Hazlo de nuevo» con pedido, aprobar todo Visibilidad, dos trabajos personalizados | 390 × 844 | `node tmp/A6/real.mjs 390x844 ra acciones` |
| Trabajo personalizado aprobado con tareas pendientes (estado real) | los dos | `node tmp/A6/encargo-ver.mjs 390x844 ev` · `… 1100x720 evd` |
| Página incrustada que se suelta fuera de la vista (`?encima` imita a Deska) | los dos | `node tmp/A6/encima.mjs 1100x720 e` · `… 390x844 em` |
| Sala y ficha dicen lo mismo, en todas las habitaciones | 1100 × 720 | `node tmp/A6/coherencia.mjs 1100x720 co real` |

## Resultado de lo de hoy

| Qué | Simulado | Real | Capturas |
| --- | --- | --- | --- |
| Ficha en **dos pasos**, sin «¿Qué hacemos?», botones al final de «Mi propuesta» | 22 tipos ✔ (+ 3 de Publicidad) | 20 tipos ✔ en los dos tamaños | `d-tipo-*`, `m-tipo-*`, `rf-ficha-*`, `p-cam-publicidad.*` |
| Trabajo personalizado: «Tu pedido» / «Lo que hice» | ✔ | ✔ | `d-encargo-2-paso1-a`, `ra-encargo-2-tu-pedido-a` |
| Lo pendiente a la vista: «Ya casi: te falta una cosa aquí» + «Ver mi tarea ↓» (lleva a la tarea), insignia «Te falta una tarea», sala «?» | ✔ | ✔ (después del arreglo 2) | `m-tarea-1-ya-casi`, `m-tarea-2-ver`, `ev-1-arriba`, `ev-2-tareas` |
| «Hazlo de nuevo» abre su caja; la versión nueva dice «Versión N · con lo que pediste: «…»» | ✔ | ✔ «Más cálido y cercano…» en «Eslogan y textos» | `d-rehacer-1-caja`, `d-rehacer-3-version-a`, `ra-rehacer-2-version-a` |
| Trabajo personalizado aprobado: «¿Te hago otro trabajo?», ideas, caja para pedir y «Trabajos anteriores»; sala «+ Pídeme algo»; nunca «terminado» | ✔ | ✔ | `d-encargo-4-aprobado-a`, `d-encargo-5-sala`, `ra-encargo-4-aprobado-a`, `evd-1-arriba` |
| Segundo trabajo personalizado de punta a punta; «Trabajos anteriores (2)» | ✔ (después del arreglo 3) | ✔ volante → tarjeta de presentación | `d2-encargo-9-dos-anteriores-a`, `ra-encargo-8-segundo-lo-que-hice-a`, `ra-encargo-9-anteriores-a` |
| La hormiguita se dibuja delante de las miniaturas | ✔ | ✔ | `m-tarea-1-ya-casi` (Visibilidad delante de «Ficha de Google»), `ev-1-arriba` |
| Tarjetas de opción legibles (texto a todo lo ancho, botón abajo) | ✔ | ✔ | `d-tipo-logo-a`, `rf-ficha-logo-a` |
| Página incrustada en Deska: nunca encima del dock ni del encabezado | ✔ con `?encima` (1100 y 390) | falta en el panel | `e-1-al-abrir`, `e-2-mostrarla`, `e-3-a-medias-arriba`, `em-*` |
| Sala y ficha dicen lo mismo en **las 27 habitaciones** (con una tarea regresada a pendiente) | ✔ | ✔ 0 que no cuadren | `co-hormiguero` |
| Palabras prohibidas en pantalla, consola, pedidos fallidos | ninguna | ninguna | — |

## Lo que encontré y arreglé (en mis carpetas)

1. **Trabajo personalizado aprobado con tareas escondidas** (real; el caso exacto de la queja del dueño). El
   encargo de Visibilidad dejó 3 tareas y una pregunta («Para dejarlo completo me falta tu número de WhatsApp»).
   La sala y el dock marcaban «?», pero la ficha solo decía «+ Pídeme otro» / «¿Te hago otro trabajo?» y las
   tareas quedaban en «Lo que hice». Ahora arriba va «Ya casi: te faltan 3 cosas aquí» + «Ver mis tareas ↓», luego
   la pregunta y después «¿Te hago otro trabajo?»; la insignia dice «Te faltan 3 tareas». (`web/src/trabajo/Ficha.tsx`)
2. **Sala con tarea pendiente**: se veía «?» pero su etiqueta de lectura decía «Terminada». Ahora «Ya casi: te
   falta algo por hacer aquí». (`web/src/hormiguero/Hormiguero.tsx`)
3. **Simulado: «Trabajos anteriores» se quedaba en (1)** después del segundo encargo: el simulador borraba lo que el
   dueño pidió en versiones anteriores (el servidor sí lo guarda, `server/orquesta/index.ts:791`).
   (`web/src/estado/simulado.ts`)
4. **Simulado: «Hazlo de nuevo» siempre decía «Esta versión quedó igual a la anterior»** (la demostración entrega la
   misma vista). Es la queja del dueño y lo verían los jueces en la demostración de respaldo. Ahora la versión
   rehecha trae el aviso «Esto es una demostración: con tu negocio de verdad, esta versión ya viene con lo que
   pediste («…»)». (`web/src/estado/simulado.ts`)
5. **«Con esta, Visibilidad terminó todas sus habitaciones» con tareas pendientes** (real): «Pedir reseñas»
   ofrecía «Pídele algo más» mientras el dock y la guía marcaban «?» por tareas en «Tu competencia» y en su trabajo
   personalizado. Ahora con una tarea pendiente en cualquiera de sus habitaciones no lo dice y ofrece «Sigue:
   Trabajo personalizado →» (donde está lo pendiente). (`web/src/trabajo/reglas-ficha.ts` y su prueba; captura
   `sigue-1-pedir-resenas`)
6. «con lo que pediste: «…»» con comillas latinas, como «Tu pedido» y «Trabajos anteriores». (`Ficha.tsx`)
7. **Página incrustada en el panel de Deska** (conocido): ver abajo. (`web/src/trabajo/bloques/Sitio.tsx`,
   `web/src/estilos/bloques.css`)

## Punto 3 · La página incrustada tapaba el dock en Deska

Causa (leído en `web/src/plataforma/deska.ts` y en la vista previa `scripts/panel/vista-previa/sdk.js`): Deska
dibuja la página en el recuadro del contenedor (`getBoundingClientRect`) y lo sigue al desplazar, pero nada la
recorta a la zona visible de la ficha. Arreglo, solo en Deska (en la web el marco normal ya se recorta): la página
se pone cuando su recuadro cabe completo en la zona visible de la ficha (`.panel__cuerpo` recortado a la ventana)
y lleva ¼ s ahí; se quita en cuanto se saldría. En su lugar queda «Tu página aparece aquí cuando la tienes completa
a la vista» y «Mostrarla aquí» (la acomoda al centro). En Deska el recuadro mide como mucho lo visible de la ficha
menos 24 px, para que pueda caber. En 390 × 844 la zona (294–697) termina antes de la píldora de la Gerenta (704) y del dock (762). Medido con `?encima` en 1100 × 720: zona 145–649, dock desde 650; al abrir (no
cabe) no se pone; con «Mostrarla aquí» se pone (157–637); a medias arriba, al fondo y de regreso arriba se quita;
al volver se pone otra vez. Prueba de la regla: `npx vitest run web/src/trabajo/bloques/Sitio.test.ts`.

**Falta probarlo dentro del panel** (no compilo el panel): pasos en `docs/avance/A6.md` → «Cómo probar el punto 3».

## Para otros carriles (no es de mis carpetas)

- `[A6 → coordinador]` Trabajo personalizado de Visibilidad (IA real): con «Hazme un volante…» dejó la tarea
  «Pásame tu número de WhatsApp» **y además** la pregunta «Para dejarlo completo me falta tu número de WhatsApp. ¿Me
  lo pasas?», más «Decide cómo te van a contactar tus clientes»: tres cosas que piden casi lo mismo. Ya no se
  esconden, pero son mucho para un volante. Es de `server/platica/encargo.ts` (carril B, ya cerrado).
