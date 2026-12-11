# Carril A1 · El hormiguero vivo en pixel art

**Tu misión.** Construir la capa 1 del documento visual: el hormiguero en corte transversal, las 6
hormiguitas, sus animaciones y los estados de cada cámara. Todo en código (sin imágenes ni sprites
externos). Es lo primero que ve el jurado: tiene que verse vivo, claro y encantador.

**Tu especificación es `deskant-instrucciones-visuales.md`** (§1, §2.2, §3, §4, §5 escenas 0–4 y 6, §6).
Se implementa tal cual: paleta, elenco, accesorios, animaciones y estados. No lo rediseñes.

**Tus carpetas:** `web/src/hormiguero/**` · bitácora `docs/avance/A1.md` · puerto web **5181**.

## Qué exportas (no cambies estos nombres; los usa el carril A2)

Desde `web/src/hormiguero/index.tsx`:

- `<Hormiguero className? />`: el lienzo completo. Lee todo por su cuenta con `useEstado()`, `useVista()` y
  `alEvento()` de `web/src/estado`. Ocupa el 100 % de su contenedor (A2 decide el tamaño: 55 % en
  escritorio y panel; pantalla completa con scroll vertical en celular).
- `<RetratoHormiga clave tamano? estado? className? />`: mini-retrato pixel (dock, encabezado de ficha,
  chat). Debe distinguirse por accesorio y color incluso a 28 px.

Puedes exportar más (íconos pixel de semáforo, etc.) y avisarlo en tu bitácora.

## De dónde salen los datos

`useEstado()` devuelve `EstadoNegocio | null` (`shared/contrato.ts`): `negocio.etapa`, `hormigas`
(activada, estado del dock, `etiqueta`, `orden`), `camaras` (estado, semáforo, `etiqueta`, `progreso`,
`orden`, `entregableId`, `necesita`), `entregables` (`miniaturaUrl`, pásala por `urlPropia()`),
`actividad.gerenta`. `alEvento(cb)` te da cada evento crudo para disparar animaciones.
`elementoDe(camara.clave)?.mobiliario` (`shared/catalogo.ts`) te dice qué mueble pixel lleva la cámara.

| Escena | Cuándo | Qué se ve |
| --- | --- | --- |
| 0 Superficie | `estado === null` | Cielo, 2 nubes lentas, pasto con flores, montículo de entrada, Gerenta saludando. A2 pone encima el título y la tarjeta de inicio: deja la escena limpia y centrada arriba. |
| 1 Plática | `etapa === 'platica'` | Superficie compacta arriba; la Gerenta asiente, anota y saca su lupita mientras `actividad.gerenta` tenga texto. |
| 2 Llamado | evento `hormiga.llamada` | Nubecita **¡fum!** y la hormiguita aparece junto a la entrada con su accesorio. `hormiga.descartada` no aparece (A2 muestra la nota). Botón pixel grande **"Bajar al hormiguero ↓"** que llama `vista.bajar()` (cuando `etapa !== 'platica'` y `!vista.bajo`). |
| 3 Descenso | `vista.bajo` pasa a `true` | Paneo vertical suave: entran los 3 estratos y el túnel central. Por cada `tunel.creado`, la hormiguita corre a su nivel y excava su ramal (**¡pum!**) con una cámara por elemento. Ojo: los `tunel.creado` pueden llegar **antes** de que el dueño baje: guárdalos y anímalos al bajar. Si entras con `vista.bajo` ya en `true` (recarga), dibuja todo directo, sin repetir animaciones. |
| 4 Hormiguero vivo | `etapa === 'trabajando'` | Cada cámara en su estado (los 9 de §4B: color + forma + ícono), micro-etiqueta viva (`camara.etiqueta`), mini barra de avance (`progreso`), globito cuando espera al dueño, miniatura real cuando está lista. La hormiguita camina a la cámara donde trabaja. |
| 6 Iluminado | `etapa === 'resumen'` o `vista.resumenAbierto` | Hormiguero encendido y hormiguitas celebrando. |

Detalles que importan:

- **Nivel de cada hormiguita:** por `hormiga.orden` (0, 1, 2…), repartidas en los 3 estratos. Con 5 ramas
  debe seguir cabiendo. Alterna ramales a izquierda y derecha del túnel central si ayuda en escritorio;
  en celular, un ramal por fila (el scroll vertical es la profundidad).
- **Cámaras compartidas:** varias cámaras pueden apuntar al mismo `entregableId` (la landing resuelve
  página, cotizador y WhatsApp). Cada una se dibuja por separado.
- **Interacción:** cada cámara y cada hormiguita es un botón real (foco visible, `aria-label` con título,
  estado y semáforo en palabras; área táctil ≥ 44 px). Cámara → `vista.abrirCamara(id)`; hormiguita →
  `vista.abrirHormiga(clave)`. Cuando `vista.hormiga` cambia, desliza suave el hormiguero hasta su túnel.
  Nunca cambies la selección por tu cuenta.
- **Los 6 estados animados** (`aparecer`, `caminar`, `excavar`, `trabajar`, `esperar_usuario`, `celebrar`)
  a 4–6 fps, con el gesto de oficio de cada una (tabla de §3).
- **Modo tranquilo:** si `vista.tranquilo` o `prefers-reduced-motion`, detén los bucles y deja poses
  expresivas e insignias claras. Pausa también cuando la pestaña o el panel se ocultan.
- **Técnica:** SVG con `shape-rendering="crispEdges"` o `<canvas>` con `imageSmoothingEnabled = false`.
  Sprites en grilla 24×24 (cuerpo base + capa de accesorio) definidos como datos en el código. Un solo
  `requestAnimationFrame` para todo; nada de un temporizador por sprite. Debe ir fluido en un celular modesto.
- **Sin texto técnico ni ruedas de carga.** Las frases vienen del servidor; tú solo las muestras.
- **Panel de Deska:** nada de recursos remotos, `localStorage`, ni WebAssembly (AGENTS.md §5).

## Orden de entrega

1. **(17:30)** Escena completa con datos simulados: superficie, estratos, túnel, ramales y cámaras con sus
   9 estados; las 6 hormiguitas reconocibles con accesorio; `RetratoHormiga` listo para A2. Estático o con
   animación mínima, pero correcto en celular (390 × 844) y en panel (≈ 605 × 660, el 55 % de 1100 × 720).
2. Animaciones: ¡fum!, ¡pum!, caminar, trabajar por oficio, globito, celebrar; descenso; micro-etiquetas.
3. Mobiliario por cámara, miniaturas reales, iluminación progresiva, escena 6, modo tranquilo.
4. Pulido fino y rendimiento.

Para revisar rápido: agrega una vista `?galeria` (dentro de tu carpeta; A2 no la monta) con todos los
sprites, estados de cámara y animaciones.

## Cómo probar

```bash
PUERTO_WEB=5181 npm run dev:web
# http://127.0.0.1:5181/?simulado&auto&velocidad=3
```

Mientras A2 no entregue la disposición real, `web/src/App.tsx` es un cascarón que ya monta tu
`<Hormiguero />` en la columna izquierda. No lo edites: es de A2.

## Criterio de terminado (checklist §7 del documento visual)

- Las 6 hormiguitas se reconocen como hormigas pixel hechas en código y se distinguen por accesorio y
  color incluso en el dock de celular.
- Siempre se ve físicamente qué hace cada hormiguita activa, sin ruedas genéricas ni tecnicismos.
- Los 9 estados de cámara se distinguen por color + forma + ícono.
- Funciona primero en celular y se adapta al 55 % del panel.
- "Modo tranquilo" detiene el movimiento y todo se sigue entendiendo.
- `npm run tipos:carril -- web/src/hormiguero` sin errores.
