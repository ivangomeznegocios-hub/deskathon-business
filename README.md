# DeskANT

**Hormiguitas de IA que ponen al día la presencia digital de tu negocio.** De Punto Empresarios Club.

El dueño de un negocio que ya opera y no sabe de tecnología escribe a qué se dedica y pega los enlaces que
tenga. Un equipo de agentes de IA, que se ven como hormiguitas en un hormiguero pixel art:

1. **Revisa** lo que el negocio tiene y lo que le falta en internet, con un semáforo personalizado y la
   fuente de cada hallazgo.
2. **Resuelve** lo que falta con entregables ya hechos: página publicada, semana 1 de redes, kit de marca,
   ficha de Google, respuestas a reseñas y anuncios. No es consultoría: se entrega resuelto.

Nada se publica ni se conecta sin la aprobación del dueño. Nunca se inventan datos.

> **In English.** DeskANT is for owners of small businesses that already operate and are not technical. The
> owner types one sentence and pastes whatever links they have. A team of Claude agents, shown as pixel-art
> ants, audits the business's digital presence (a traffic light per item, every finding with its source) and
> then **builds** what is missing: a published landing page, a week of social posts, a brand kit, a Google
> profile, review replies and ads. Nothing is published without the owner's approval and no data is ever
> made up. It runs on the web and as a Deska community panel (**HormigIA**). The product is in Mexican Spanish.

<p>
  <img src="web/panel-base/screenshots/02-hormiguero.png" alt="El hormiguero con las hormiguitas trabajando y el avance de cada una" width="49%">
  <img src="web/panel-base/screenshots/03-logo.png" alt="Una solución lista: el logo, en dos pasos, para aprobar o pedir de nuevo" width="49%">
</p>
<p>
  <img src="web/panel-base/screenshots/04-resumen.png" alt="El resumen: la calificación antes y ahora, y por dónde seguir" width="49%">
  <img src="web/panel-base/screenshots/01-inicio.png" alt="El inicio: una frase y tus enlaces" width="49%">
</p>

## Pruébalo

| Dónde | Cómo |
| --- | --- |
| **Web** | <https://hormigia.vercel.app> — escribe a qué se dedica tu negocio y pega los enlaces que tengas. Funciona en celular y en computadora. Las hormiguitas tardan unos 5 minutos en revisar y construir todo. |
| **Demostración sin costo** | <https://hormigia.vercel.app/?simulado> — el mismo recorrido con un negocio de ejemplo, sin IA ni servidor (`&velocidad=5` lo acelera, `&auto` contesta solo). |
| **Una página hecha por las hormiguitas** | <https://hormigia.vercel.app/s/dulce-lupita-reposteria> — la página que armaron y publicaron para un negocio ficticio de prueba, con cotizador, WhatsApp y preguntas frecuentes. Su liga única: <https://hormigia.vercel.app/l/dulce-lupita-reposteria>. |
| **Panel de la comunidad de Deska** | La carpeta [`panel/`](panel/) ya está compilada (se llama **HormigIA**). En Deska: *Biblioteca de paneles → Build a panel → Load a folder* y elige esa carpeta. Es la misma interfaz, hablando con el mismo servidor. |

Para volver a compilar el panel: `VITE_API=https://hormigia.vercel.app npm run build:panel && npm run validar:panel`.

La dirección anterior, <https://deskant.vercel.app>, sigue funcionando: reenvía todo a la nueva.

## Cómo es el recorrido

1. **Una frase y tus enlaces.** Escrita o dictada. No hay registro ni contraseña: cada negocio se abre con
   su liga privada.
2. **La Gerenta te busca en internet** y te enseña lo que encontró: *"¿es tu negocio?"*. Lo que no confirmas
   no se usa. Hace pocas preguntas, con botones, y todas se pueden dejar para después.
3. **Llama solo a las hormiguitas que hacen falta**, y dice por qué entra cada una. Cada hormiguita abre su
   túnel con sus habitaciones y las revisa: verde, amarillo, rojo o gris (*"no pude leerlo"*).
4. **Cada habitación trae su solución ya hecha**, en dos pasos: qué encontramos (con su fuente) y qué te
   preparamos. Al final el dueño dice *Me gusta*, *Hazlo de nuevo* (y qué quiere distinto) o *Después*, y puede platicar con
   esa hormiguita para ajustarla (*"pruébalo en otro color"*).
5. **El resumen**: la calificación antes y ahora, por dónde seguir, la comparación con su competencia, las
   tareas que solo él puede hacer y lo que le toca ver a un asesor. Se descarga como una sola página que
   se ve sin internet y se puede imprimir o guardar como PDF.

## El equipo

Son 29 habitaciones en 5 túneles, más un **Trabajo personalizado** por hormiguita (*"hazme un volante para el
10 de mayo"*). Solo entran las que aplican al negocio.

| Hormiguita | Qué revisa | Qué entrega hecho |
| --- | --- | --- |
| **Gerenta general** | La frase, los enlaces y las respuestas del dueño | El perfil del negocio, qué es suyo, a quién llamar, tres competidores y el resumen |
| **Marca** | Nombre contra marcas conocidas, logo, colores, uso parejo | Logo en tres versiones, paleta y tipografías, eslogan y textos, manual en PDF, plantillas, pasos para registrar la marca |
| **Redes sociales** | Qué redes tiene, seguidores, qué tan seguido publica | Las redes que le convienen y por qué, semana 1 con 7 publicaciones (imagen, texto y hashtags), perfiles, usuario, historias y guiones |
| **Visibilidad** | Ficha de Google, reseñas, datos iguales en todos lados, si aparece en Google y en asistentes de IA | Ficha lista para copiar, respuesta a cada reseña, QR para pedir reseñas, búsquedas objetivo, cómo mejorar su página para Google, comparación con su competencia |
| **Infraestructura digital** | Su página y cómo carga en celular, dominio | Página publicada con cotizador y WhatsApp, liga única, tres dominios que parecen libres |
| **Publicidad** | Si ya se anuncia y dónde le conviene | Anuncios listos para Facebook e Instagram y para Google, con público y presupuesto sugeridos |

## Lo que los agentes hacen de verdad

- **Leen con código antes de opinar.** La página del negocio (título, teléfonos, WhatsApp, colores, logo, vista
  en celular), su velocidad en celular con PageSpeed, sus perfiles públicos y su ficha de Google Maps con
  reseñas (Apify), si un dominio está ocupado (RDAP, WHOIS de NIC México, DNS) y si un usuario ya existe en
  cada red. Todo eso vive en [`server/herramientas/`](server/herramientas/).
- **Sin evidencia no hay hallazgo.** El servidor rechaza cualquier hallazgo que no cite un enlace que sí se
  leyó en esa revisión, una captura del dueño, un dato que él dio o una medición con fecha
  ([`server/nucleo/evidencia.ts`](server/nucleo/evidencia.ts)). Si algo no se pudo leer, la habitación queda
  en gris y se pide una captura; no se adivina.
- **Construyen archivos reales, no texto suelto.** Logo en SVG y PNG, manual en PDF, imágenes de las
  publicaciones, código QR y una página web con su cotizador, armados con plantillas por código (el modelo
  llena el contenido; no escribe HTML libre). Un precio, un teléfono o un horario que el dueño no dio no
  aparece: el cotizador arma la solicitud por WhatsApp sin monto.
- **Una Inspectora revisa cada entregable** antes de enseñárselo al dueño: lo mira (también sus imágenes)
  contra una lista por tipo y contra los datos confirmados del negocio, para cazar cualquier dato inventado;
  si algo no cuadra, la constructora lo corrige una vez ([`server/platica/inspectora.ts`](server/platica/inspectora.ts)).
- **Ninguna hormiguita puede publicar.** Solo el botón del dueño. Las fotos que no son del negocio (de uso
  libre) van marcadas como *imágenes ilustrativas*, con sus créditos.
- **Modelos:** Claude Opus 5.5 para la Gerenta, las constructoras y la Inspectora; Claude Sonnet 5.5 para
  las que revisan; Claude Haiku 5.5 para las frases cortas de avance ([`server/ia/modelos.ts`](server/ia/modelos.ts)).

**Una corrida de verdad** (sábado 12 de diciembre, 7:25 am, en producción, con un negocio ficticio que no
tiene nada en internet y un guion que aprueba todo solo): de la frase al resumen en **5 min 24 s**; 26
habitaciones revisadas; 21 hallazgos, **ninguno sin evidencia**; 22 soluciones construidas; calificación
**4 → 98**; página y liga única publicadas; y un encargo (*"hazme un volante para el 10 de mayo"*) resuelto
en 18 segundos. Se repite con `npx tsx pruebas/recorrido.ts --base=<servidor> --aprobar`.

## El panel de Deska

**HormigIA** es la misma interfaz compilada como panel de la comunidad: una carpeta estática
([`panel/`](panel/)) que corre en el marco aislado de Deska. Ahí no existen el almacenamiento del navegador,
los marcos propios, las descargas directas ni los recursos de otros sitios, así que todo pasa por un
adaptador ([`web/src/plataforma/`](web/src/plataforma/)): los enlaces con `deska.openUrl`, los archivos con
`deska.files.save`, la vista previa de la página con `deska.embed`. Las fuentes y el pixel art van dentro de
la carpeta. `npm run validar:panel` la revisa contra las reglas de Deska. Los detalles están en
[`docs/panel.md`](docs/panel.md).

## Cómo se construyó

Con Deska, de un repositorio vacío el viernes 11 a las 2:48 pm a la entrega del sábado a las 9:00 am. Un
agente coordinador escribió el contrato (`shared/`) y abrió **carriles**: agentes en paralelo, cada uno con
su encargo, sus carpetas, su puerto y su bitácora, trabajando todos sobre la misma carpeta sin pisarse
(hormiguero, espacio de trabajo, Gerenta e IA, revisión y lectores, página, marca e imágenes, redes y
Google, panel, pruebas de integración y producción). Después vinieron una segunda vuelta de calidad y una
vuelta con los comentarios del dueño. Las reglas entre agentes están en [`AGENTS.md`](AGENTS.md), los
encargos en [`docs/carriles/`](docs/carriles/), lo que cada carril dejó dicho en
[`docs/avance/`](docs/avance/) y lo que se pidieron entre ellos en [`docs/pedidos.md`](docs/pedidos.md).

## Cómo está hecho

- **Interfaz:** React + Vite + TypeScript. Una sola base con dos salidas: sitio web (`web/dist`) y panel de
  la comunidad de Deska (`panel/`). El hormiguero es pixel art hecho 100 % en código.
- **Servidor:** Hono en funciones de Vercel, Postgres (Neon) para datos, archivos y eventos. Cada trabajo de
  una hormiguita corre en el servidor, en su propia invocación, y sigue aunque el dueño cierre el navegador.
- **Agentes:** Claude (API de Anthropic) con herramientas propias, búsqueda y lectura web.
- **Contrato único:** `shared/contrato.ts` (datos, eventos y API) y `shared/catalogo.ts` (habitaciones).
- **Lo único de pago es la API de Claude.** Lo demás corre en planes gratuitos.

```
shared/     contrato, catálogo, reglas de calificación y guía, negocio de ejemplo
web/        interfaz (hormiguero, espacio de trabajo, estado, adaptador web/Deska)
server/     columna (núcleo, trabajos, orquesta), IA, hormiguitas, entregables, sitios públicos
recursos/   fuentes, arte y plantillas que usa el servidor
panel/      el panel de Deska ya compilado, con sus capturas
pruebas/    recorrido simulado de punta a punta y candados
docs/       plan aprobado, encargos por carril y avance
```

## Correrlo en tu computadora

```bash
npm install
npm run dev            # servidor en :8787 e interfaz en :5173
# Sin llaves corre con IA simulada y base local. Recorrido de demostración sin servidor:
#   http://127.0.0.1:5173/?simulado
npm run verificar      # tipos + pruebas + compilación de web, panel y servidor
```

Las llaves van en `.env.local` (ver `.env.example`). Nunca se suben al repositorio.

## Lo que no hace (a propósito)

No publica en las redes del dueño, no abre cuentas a su nombre, no verifica su ficha de Google, no registra
su marca y no paga ni lanza anuncios: deja todo listo y le dice qué le toca a él, como tareas. Ventas,
cobros, facturación, atención a clientes, equipo y temas legales solo se anotan en *"Esto lo ve un asesor"*.

## Documentos

- [`deskant-instrucciones-visuales.md`](deskant-instrucciones-visuales.md): especificación visual y de experiencia.
- [`docs/plan.md`](docs/plan.md): plan aprobado de la fase 1.
- [`AGENTS.md`](AGENTS.md): reglas de trabajo entre los agentes que lo construyen.
- [`docs/panel.md`](docs/panel.md): el panel de Deska y cómo se publica.
