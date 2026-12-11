# Segunda vuelta · carriles D2, E2 y F2 (subir los entregables a calidad de demostración)

La primera versión de estos carriles ya está construida, pasa sus pruebas y corre de punta a punta con la IA
simulada. La hizo otro agente, que ya terminó. **Tú la tomas con ojos frescos y la llevas a calidad de
entrega**: estos entregables son lo que ve el dueño del negocio y lo que califica el jurado (resultado de
punta a punta: 30 puntos; agentes que hacen trabajo real: 25). Un entregable que funciona pero se ve
genérico, flojo o descuidado no está terminado.

| Carril | Qué es tuyo (lo mismo que el carril original) | Encargo original | Bitácora que continúas | Puertos |
| --- | --- | --- | --- | --- |
| **D2** Landing | `server/entregables/landing/**`, `server/rutas/publico.ts`, `recursos/landing/**` | `docs/carriles/D-landing.md` | `docs/avance/D.md` | api 8785 · web 5185 |
| **E2** Marca e imágenes | `server/render/**`, `server/entregables/marca/**`, `recursos/fuentes/**`, `recursos/arte/**`, `recursos/wasm/**` | `docs/carriles/E-marca-e-imagenes.md` | `docs/avance/E.md` | api 8786 · web 5187 |
| **F2** Redes, Google y Publicidad | `server/entregables/{redes,google,publicidad}/**` | `docs/carriles/F-redes-google-publicidad.md` | `docs/avance/F.md` | api 8788 · web 5188 |

## Lee primero (en este orden)

1. `AGENTS.md` completo (reglas obligatorias).
2. El encargo original de tu carril y su bitácora (tabla de arriba): ahí está qué existe y cómo probarlo.
3. `docs/avance/coordinador.md`: cómo corre todo junto y **dos reglas nuevas** que te tocan:
   - Las cámaras en **gris** (no se pudo leer la red, la página o la ficha) **también reciben su solución**.
     Tu constructora debe entregar algo bueno aunque no haya lecturas: solo con el nombre, la frase, el giro
     y lo que el dueño confirmó. Nunca inventar para rellenar.
   - Lo que la hormiguita pide al dueño ya no detiene la primera versión.
4. El código de tu carril, completo. No lo reescribas por gusto: mejora lo que haga falta.

## Qué hacer, en orden

### 1. Mira los entregables con tus propios ojos
Corre el arnés de tu carril (los `demo.ts`; tu bitácora dice cómo) con **tres negocios**:
- el de ejemplo con muchos datos (Dulce Lupita, pastelería);
- uno **sin nada en internet**: solo nombre y frase ("Arreglo bicicletas en Puebla, se llama Bici Clínica"),
  sin lecturas, sin logo, sin fotos, sin WhatsApp;
- uno que le vende a empresas ("Maquila de playeras para marcas, se llama Textiles Ordaz").

Abre **cada** archivo que salga (PNG, JPG, SVG, PDF, HTML en 390 × 844 y en escritorio) y júzgalo como lo
haría un diseñador exigente y como lo haría el dueño: *¿lo usaría mañana tal cual?, ¿parece hecho por una
agencia o por una plantilla barata?* Anota lo que no pase y arréglalo. Después vuelve a mirar.

### 2. Qué buscar en tu carril

**D2 · Landing y liga única**
- En celular, la primera pantalla dice qué vende, a quién y qué hacer (un botón claro). Jerarquía tipográfica,
  aire, ritmo entre secciones; nada encimado ni cortado con nombres muy largos o muy cortos, con y sin fotos,
  con y sin reseñas, con y sin lista de precios.
- Se ve de la marca: usa el kit (colores, tipografías, logo) con contraste correcto; no parece la misma página
  para todos los giros.
- El cotizador se entiende sin explicación y arma bien el mensaje de WhatsApp. Sin WhatsApp confirmado no hay
  botón roto. Sin precios confirmados no hay montos.
- Preguntas frecuentes sensatas para ese giro, aviso de privacidad en borrador, datos estructurados, peso
  ligero. La liga única igual de cuidada.
- La vista previa del borrador se ve bien dentro de un marco angosto (así se muestra en la ficha).

**E2 · Marca e imágenes (y el motor de plantillas que usan D y F)**
- Los 3 conceptos de logo son **distintos entre sí y dignos**: nada de inicial dentro de un círculo tres
  veces. Se leen a 32 px y en blanco sobre oscuro. SVG válido, con el texto en trazos.
- La paleta es armónica y con carácter para ese giro (no gris con azul para todos), con contraste comprobado.
  Las dos tipografías combinan.
- El manual de una página se ve como manual de marca: bien compuesto, sin texto desbordado, con acentos y ñ.
- Los textos (eslogan, descripciones, voz) suenan a persona de México, no a folleto ni a traducción.
- El motor `componer`: las 8 plantillas en los 5 formatos con títulos largos, cortos, con y sin foto. Nada se
  sale, nada queda ilegible; se ven como publicaciones de una marca cuidada. Es lo que más se va a ver.

**F2 · Redes, Google y Publicidad**
- La semana 1 se ve como un perfil planeado: 7 publicaciones con variedad (no siete veces la misma plantilla),
  buena jerarquía, la marca presente. Los textos suenan naturales, con llamado claro y hashtags sensatos. El
  calendario se entiende de un vistazo.
- Ficha de Google lista para copiar, sin relleno; lo que falta (horario, teléfono) queda como pendiente claro,
  jamás inventado.
- Respuestas a reseñas concretas y cálidas, cada una distinta; a las malas, con salida digna. Sin reseñas
  leídas: se dice con honestidad y se deja algo útil (plantillas de respuesta), no un entregable vacío.
- Tarjeta con QR imprimible y bonita. Búsquedas objetivo útiles para ese giro y ciudad.
- Anuncios (P1): correctos y honestos; nada se paga ni se lanza.

### 3. Con la IA de verdad (en cuanto haya llave)
Revisa cada cierto tiempo si `.env.local` ya trae `ANTHROPIC_API_KEY` (**solo si la línea tiene valor; nunca
la imprimas**). Cuando la tenga:
- Corre tus `demo.ts` con `npx tsx --env-file=.env.local …` para los tres negocios y **lee lo que escribió el
  modelo**. Ajusta instrucciones y esquemas hasta que el resultado sea bueno a la primera.
- Mide tiempo y costo de cada constructora. Cada una debe terminar con margen: **meta < 90 s**, tope duro
  `ctx.limite` (~270 s). Si una tarda de más, pártela o baja el esfuerzo (`server/ia/tipos.ts` dice cómo).
- Que nunca truene: si la IA falla o se acaba el tiempo, entrega una versión armada por código con los datos
  confirmados (y dilo en la vista con un `aviso` suave). Un entregable imprescindible jamás se queda sin salir.

### 4. Dentro del producto
Levanta tu servidor y la interfaz en tus puertos (`PUERTO_API=… npx tsx server/dev.ts` y
`PUERTO_API=… PUERTO_WEB=… npm run dev:web`, **sin** `?simulado`) y mira **tus entregables dentro de su
ficha** en 390 × 844 y 1100 × 720 con las herramientas `preview_*`: así los ve el dueño. Si un bloque de la
vista (`BloqueVista`) no luce por culpa del dibujante de la interfaz (carril A2), no lo toques: pídelo en
`docs/pedidos.md` (`- [E2 → A2] …`) y, si puedes, usa otro bloque que sí luzca. Para correr todo el recorrido
sin tocar nada: `npx tsx pruebas/recorrido.ts --base=http://127.0.0.1:<tu puerto> --aprobar`.

### 5. Lo que encuentre el carril de pruebas
El carril H recorre el producto como dueño y reporta en `docs/pruebas/hallazgos.md` (y una línea por hallazgo
en `docs/pedidos.md`, con `[H → D]`, `[H → E]`, `[H → F]`). Revisa esos dos archivos cada 20–30 minutos y
arregla lo tuyo; anota en tu bitácora qué hallazgo cerraste.

## Reglas que no puedes romper

- Solo editas las carpetas de tu carril (tabla de arriba) y su bitácora. Nada más, aunque veas un error en
  otro lado: se pide en `docs/pedidos.md`. E2 es dueño del motor de plantillas: si D2 o F2 necesitan algo de
  él, lo piden ahí (`- [F2 → E2] …`).
- **No cambies nombres exportados ni firmas** que otros ya usan (`CONSTRUCTORAS_*`, `motorPlantillas`,
  `rutasPublicas`, `dibujarLanding`, la forma del `contenido` guardado). Si de verdad hace falta, avísalo
  antes en `docs/pedidos.md` y mantén compatibilidad.
- Prohibido `npm install` y cualquier comando de git que cambie algo. El coordinador hace los commits.
- Nada de `import.meta` ni rutas relativas al archivo en el servidor; recursos solo con `rutaRecurso()` /
  `leerRecurso()`. Nada de dependencias nativas ni recursos remotos.
- La IA solo con `ctx.ia`, siempre con un `simulado` realista. Nunca imprimas llaves ni el contenido de
  `.env.local`. Nada de servicios de pago.
- Nunca inventar datos del negocio (precios, teléfonos, horarios, reseñas, direcciones). Español de México,
  de tú, sin tecnicismos.
- Usa solo tus puertos; no mates procesos ajenos; archivos temporales en `tmp/<D2|E2|F2>/`.
- No abras otros agentes ni delegues: lo haces tú.

## Al cerrar cada mejora

Tipos de tu carril sin errores (`npm run tipos:carril -- <tus carpetas>`), tus pruebas en verde, probado de
verdad (viendo el archivo), y tu bitácora al día con una sección **"Segunda vuelta"**: qué mejoraste (antes →
después), qué mediste con IA real (tiempo, costo), qué queda pendiente.

Trabaja sin detenerte a preguntar. No termines tu turno hasta que tus entregables se vean y se lean como para
enseñarlos con orgullo, con datos ricos y con datos pobres. Tu respuesta final, en español llano: qué
mejoraste, cómo comprobarlo, qué falta y qué deben saber los demás.
