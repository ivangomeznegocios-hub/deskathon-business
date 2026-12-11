# Carril F · Redes, Google y Publicidad (lo que el dueño publica mañana)

**Tu misión.** Construir los entregables de Redes, Visibilidad y Publicidad: contenido listo para usar,
con la marca del negocio y solo con datos reales. Dos de las 4 soluciones imprescindibles son tuyas:
**la semana 1 de redes** y **Google y reseñas**.

**Tus carpetas:** `server/entregables/redes/**`, `server/entregables/google/**`,
`server/entregables/publicidad/**` · bitácora `docs/avance/F.md` · puerto api **8788**.

## Qué exportas

`CONSTRUCTORAS_REDES`, `CONSTRUCTORAS_GOOGLE` y `CONSTRUCTORAS_PUBLICIDAD` (un `index.ts` por carpeta; no
cambies los nombres). Una `Constructora` recibe `ContextoConstruccion` y devuelve `ResultadoConstruccion`
(`server/tipos.ts`, léelo completo). La vista previa se arma con bloques `BloqueVista`
(`shared/contrato.ts`): la interfaz dibuja cualquier bloque, tú eliges los que mejor cuentan el entregable.

| Tipo | Carpeta | Prioridad | Qué entrega |
| --- | --- | --- | --- |
| `recomendacion_redes` | redes | **P0** | De 1 a 4 redes con el porqué de cada una según lo que vende y a quién (reglas de `docs/plan.md` §5). Nunca "todas por tenerlas". Qué hacer con las que ya tiene. Vista `tabla` + `texto`. |
| `semana1` | redes | **P0** | **Calendario de la semana 1 + 7 publicaciones** con imagen, texto y hashtags. Resuelve dos cámaras (`redes.contenido` y `redes.frecuencia`). Vista: `calendario` + `publicaciones`. Archivos: las 7 imágenes + un `.txt` con los textos listos para copiar. `salidas.conectar: 'pronto'`. |
| `ficha_google` | google | **P0** | Ficha lista para copiar (nombre, categorías, descripción ≤ 750 caracteres, servicios, atributos) + pasos para pegarla o para crearla si no existe. Horario, teléfono y dirección **solo** si están confirmados; si no, se le piden. Vista `campos` copiables + `pasos`. |
| `respuestas_resenas` | google | **P0** | Una respuesta redactada para **cada reseña real** de `ctx.lecturas.google.resenas` (primero las que no tienen respuesta). Cálidas, concretas, sin plantillazo; a las malas: agradecer, asumir, ofrecer solución, sin pelear. Vista `resenas`. Si no hay reseñas leídas, no inventes: explica cómo conseguirlas y remite al QR. |
| `qr_resenas` | google | **P0** | QR (`qrcode`) a la liga de escribir reseña (`https://search.google.com/local/writereview?placeid=…` si hay `placeId`; si no, a su ficha de Maps) + mensaje para WhatsApp + tarjeta imprimible con su marca (PNG y PDF). Vista `qr`. |
| `tabla_correcciones` | google | **P0** | Qué dato está distinto y dónde (nombre, teléfono, dirección, horario entre Google, redes y página), y cómo debe quedar. Solo con lo leído. Vista `tabla`. |
| `busquedas_objetivo` | google | **P0** | Las 5–8 búsquedas donde le conviene aparecer, cómo está hoy (según los hallazgos) y qué texto usar. Vista `tabla`. |
| `perfiles_redes` | redes | P1 | Biografía, foto, portada y enlace listos para cada red recomendada. |
| `usuario_sugerido` | redes | P1 | Usuario parejo sugerido + disponibilidad con `revisarUsuario` de `server/herramientas/usuario.ts` (carril C; la firma ya existe). Nunca "libre" con certeza. |
| `historias_guiones` | redes | P1 | 3 historias (imagen `historia`) y 2 guiones de video corto (bloque `guion`). |
| `texto_asistentes` | google | P1 | Texto y preguntas frecuentes para que los asistentes de IA entiendan el negocio. |
| `anuncios` | publicidad | P1 | 2–3 anuncios por plataforma con imagen, titular, texto, público y presupuesto sugeridos (bloque `anuncio`). No se paga ni se lanza nada. |

## Con qué se construye

- **Datos (solo confirmados):** `ctx.negocio` y `ctx.negocio.perfil` (qué vende, productos con su fuente,
  fotos del dueño en `perfil.fotos`, dirección, horario), `ctx.lecturas` (`instagram`, `facebook`,
  `tiktok`, `google`, `sitio`: formas en `server/tipos.ts`; pueden faltar o traer campos en `null`),
  `ctx.hallazgos` (lo que encontró la revisión), `ctx.hilo` (lo que el dueño le dijo a esa hormiguita),
  `ctx.kit` (colores, tipografías, logo, voz, eslogan), `ctx.otros` (otros entregables ya hechos: por
  ejemplo la landing, para poner su liga).
- **Textos:** `ctx.ia.generarEstructurado` (rol `constructora`, esquema zod fijo). Español de México, de
  tú, con la voz de la marca. **Nunca inventar**: precios, promociones, horarios, teléfonos, premios,
  testimonios o "10 años de experiencia" solo si están en los datos confirmados. Si falta algo que
  mejoraría el contenido, pregúntalo en `preguntas` (no detiene nada).
- **Imágenes:** `motorPlantillas.componer` de `server/render` (carril E; firmas `PeticionPlantilla` /
  `MotorPlantillas` en `server/tipos.ts`). Orden de preferencia para la foto: (1) fotos reales del dueño
  (`ctx.archivos.leer(id)` de `perfil.fotos` o `imagenId` de sus publicaciones leídas), (2)
  `motorPlantillas.arteDe(giro)` como ambientación, (3) plantilla solo de tipografía y color. Usa
  `variante: i` para que las 7 no se vean iguales. `generarFoto` solo si devuelve algo (está apagado por
  defecto) y nunca para fingir el producto real. Si usas arte de ambientación, dilo con un bloque `aviso`:
  *"Estas imágenes son de ambientación; cámbialas por fotos tuyas cuando quieras: súbelas aquí en el chat."*
  El carril E avisa en `docs/avance/E.md` cuando `componer` esté listo; mientras, arma todo lo de texto.
- **Semana 1 con oficio:** mezcla de publicaciones (mostrar producto, detrás de cámaras, prueba social
  real, consejo útil, llamado a pedir), cada una con un llamado claro (escribir por WhatsApp, apartar
  fecha, visitar la página), horarios razonables para su público, 3–6 hashtags locales y de giro (no 30).
  Las fechas arrancan el lunes siguiente al día de hoy.
- **Tiempo:** cada constructora debe terminar en ~90 s (tope duro `ctx.limite`). Genera el texto en una
  sola llamada y compón las 7 imágenes en paralelo.
- "Hazlo de nuevo": respeta `ctx.instruccion` y parte de `ctx.anterior`.
- Devuelve `miniatura` (≈ 192×144) en cada entregable y pasa siempre un `simulado` realista.

## Cómo probar

```bash
npx tsx server/entregables/redes/demo.ts       # arnés: deja tmp/F/semana1.html
npx tsx server/entregables/google/demo.ts
npx tsx --env-file=.env.local server/entregables/redes/demo.ts
```

`crearArnes({ carpeta: 'F' })` (`server/arnes.ts`) trae el negocio de ejemplo con lecturas de Instagram,
Facebook y Google (3 reseñas). **Mira el resultado** con las herramientas `preview_*` de Deska sobre el
HTML del arnés. Prueba también con un negocio sin redes ni reseñas (`lecturas: {}`): nada debe tronar ni
inventarse.

## Orden de entrega

1. **(17:30)** Todo lo de texto P0 en el arnés: `recomendacion_redes`, `ficha_google`,
   `respuestas_resenas`, `tabla_correcciones`, `busquedas_objetivo`, y `semana1` con calendario y textos.
2. `qr_resenas` (QR + tarjeta) e imágenes de `semana1` con el motor de E.
3. Pulido de calidad de contenido con negocios reales.
4. P1 en este orden: `historias_guiones`, `perfiles_redes`, `anuncios`, `usuario_sugerido`,
   `texto_asistentes`.

## Criterio de terminado

- Un dueño podría publicar la semana 1 y pegar su ficha de Google **mañana**, sin corregir nada.
- Cada reseña real tiene su respuesta; cero datos inventados.
- Todo se ve con la marca del negocio (`ctx.kit`).
- `npm run tipos:carril -- server/entregables/redes server/entregables/google server/entregables/publicidad`
  sin errores y pruebas en verde.
