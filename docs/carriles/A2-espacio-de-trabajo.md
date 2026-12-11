# Carril A2 · Espacio de trabajo moderno

**Tu misión.** Construir la capa 2 del documento visual: la disposición completa de la pantalla y todas
las tarjetas modernas (inicio, plática, fichas, vistas previas de entregables, resumen). Aquí el dueño ve
su negocio real resuelto: tiene que ser nítido, cálido y facilísimo de usar con el pulgar.

**Tu especificación es `deskant-instrucciones-visuales.md`** (§1, §2 completo, §5 escenas 0, 1, 2, 5 y 6,
§6 y §7). Se implementa tal cual. No lo rediseñes.

**Tus carpetas:** `web/src/App.tsx`, `web/src/{inicio,barra,dock,guia,trabajo,platica,resumen,ui}/**`,
`web/src/estilos/**` (menos `tokens.css`) · bitácora `docs/avance/A2.md` · puerto web **5182**.

## Lo que ya existe (úsalo, no lo dupliques)

- **Estado y acciones:** `web/src/estado/index.ts` → `useEstado()`, `useSesion()`, `useVista()`,
  `acciones.*`, `vista.*`, `urlPropia()`, `ES_SIMULADO`. Lecturas derivadas en `shared/reductor.ts`
  (`camarasDe`, `entregableDe`, `hallazgosDe`, `mensajesDe`, `ordenDeAtaque`). Textos de estados en
  `shared/contrato.ts` (`TEXTO_SEMAFORO`, `TEXTO_ESTADO_CAMARA`, `TEXTO_ESTADO_HORMIGA`, `ELENCO`).
- **Plataforma:** `web/src/plataforma` → `abrirEnlace`, `guardarArchivo`, `copiar`, `incrustar`. Obligatorio
  para enlaces, descargas, portapapeles y la vista previa de la landing (AGENTS.md §5: en el panel de Deska
  no existen `window.open`, `<a download>`, `<iframe>`, `alert`, `localStorage`…).
- **Pixel art:** `<Hormiguero />` y `<RetratoHormiga />` de `web/src/hormiguero` (carril A1). Hoy son
  marcadores; A1 los reemplaza sin cambiar nombres. No edites esa carpeta.
- **Tokens:** `web/src/estilos/tokens.css` (paleta y tipografías del documento). Úsalos; no cambies valores.
  CSS propio (sin librerías de componentes ni CSS remoto).

## Qué construyes

1. **Disposición** (`App.tsx`):
   - Escritorio y panel de Deska (≥ 760 px de ancho): barra superior fija, vista dividida **55 %
     hormiguero / 45 % trabajo**, píldora guía y dock abajo. El panel abre en 1100 × 720.
   - Celular (< 760 px): barra fija, hormiguero a pantalla completa con scroll vertical, píldora guía y dock
     fijos abajo; al tocar una hormiguita o cámara sube un **cajón deslizable al 78–85 %** de alto que deja
     asomar una franja viva del hormiguero.
   - Usa el ancho del contenedor, no solo el de la ventana (el panel se puede redimensionar).
2. **Barra superior:** nombre del negocio, puntaje vivo `0–100` (`estado.puntaje.ahora`, animación sutil
   cuando sube), botón **"Modo tranquilo"** (`vista.alternarTranquilo()`), botón **"Resumen"**.
3. **Dock:** `RetratoHormiga` de cada hormiguita activada + la Gerenta, con su estado (Trabajando con mini
   progreso · Te necesita con globito ámbar que pulsa · Listo para ver con ✓ verde · Terminó todo con ★).
   Un toque → `vista.abrirHormiga(clave)`.
4. **Píldora guía:** `estado.guia` (`texto`, `boton`, `destino`). Un toque en el botón te lleva al destino.
   Se actualiza suave; nunca roba el foco.
5. **Escena 0 · Inicio** (`estado === null`): título pixel *"Vamos a ver cómo está tu negocio hoy"*,
   subtítulo, tarjeta con campo natural para describir el negocio y pegar enlaces + ejemplos de un toque
   (*"Vendo pasteles para bodas"*, *"Vendo guitarras en línea"*, *"Hago consultoría"*, *"Impresión 3D"*).
   Detecta las direcciones dentro del texto y mándalas en `enlaces`: `acciones.empezar(frase, enlaces)`.
   Al abrir, `acciones.retomar()` recupera un negocio ya empezado.
6. **Plática** (hilo `gerenta` y mini-chat de cada hormiguita, mismo componente): burbujas; botones grandes
   de respuesta rápida (`mensaje.botones`, solo en el último mensaje del hilo) →
   `acciones.enviarMensaje(hilo, boton.texto, { boton: boton.valor })`; tarjetas de verificación
   (`mensaje.tarjetas`: foto, nombre, enlace, *"Encontré esto en internet, ¿es tu negocio?"* →
   `[Sí, es el mío]` `[No, es otro]` con `acciones.confirmarActivo`); texto libre; subir fotos y capturas
   (`acciones.subirArchivo` y luego mandar con `adjuntos`); petición destacada cuando `mensaje.pide` trae
   algo. Mientras la hormiguita piensa, muestra su frase viva `estado.actividad[hilo]` (nunca una rueda).
   El borrador de cada hilo vive en `vista.borradores` (`vista.escribirBorrador`): no se pierde al cambiar.
   **Imágenes:** antes de subir, redúcelas en el navegador a máximo 1600 px y JPEG (el servidor acepta
   hasta 4 MB por archivo).
7. **Espacio de una hormiguita** (`vista.hormiga` sin cámara): sus cámaras con estado y semáforo, y su
   mini-chat. Para las que hoy no entran (`activada === false`): nota discreta con su `motivo` y opción
   **"Activarla"** (`acciones.activarHormiga`).
8. **Ficha de cámara** (`vista.camaraId`), siempre los mismos 4 bloques:
   1. Encabezado: retrato + nombre del elemento + insignia de semáforo (forma + color + texto).
   2. Qué encontramos: `hallazgos` con su evidencia (fuente en palabras, cita, enlace con
      `plataforma.abrirEnlace`, captura con `urlPropia`).
   3. Tu solución ya hecha: **un dibujante genérico para TODOS los tipos de `BloqueVista`**
      (`shared/contrato.ts`): texto, aviso, imagen, galería, opciones (elegir → `accion: 'elegir'`), paleta
      copiable, tipografías, publicaciones en carrusel, calendario, guion, tabla, pasos, campos copiables,
      reseñas con su respuesta, QR, sitio (vista previa interactiva con `plataforma.incrustar`; si devuelve
      `null`, botón "Abrir vista previa"), anuncio, archivo, enlace. Hazlos nítidos y bonitos: es lo que el
      dueño se lleva.
   4. Acciones (botones amplios): **`Me gusta ✓`** · **`Hazlo de nuevo ↻`** (con campo opcional *"¿qué le
      cambiamos?"*) · **`Dejar para después`**. Con el entregable aprobado: **`Descárgalo`**
      (`acciones.descargarEntregable`) y, según `entregable.salidas.conectar`: `publicar` →
      **`Conéctate y lo publicamos`** con confirmación final dentro de la misma ficha (no un modal) y la
      leyenda *"Nada se publica sin tu confirmación final"*; `pronto` → se ve "Muy pronto", deshabilitado.
      Ya publicado: mostrar la dirección (`entregable.publicadoUrl`) con "Abrir" y "Copiar".
   - Mini-chat con esa hormiguita abajo (mismo componente, con `camaraId`).
   - Cámara omitida: botón "Retomar". Cámara en gris con `necesita`: explica qué falta y deja subirlo.
9. **Resumen** (`vista.resumenAbierto`; disponible siempre desde la barra): calificación **Antes → Ahora**
   con desglose por hormiguita; **orden de ataque** 1, 2, 3; **3 competidores** en tarjetas; **alertas de
   riesgo** en caja coral con escudo; bloque aparte **"Esto lo ve un asesor de Punto Empresarios"** (azul
   neutro, sin semáforo); palabras de cierre (`estado.cierre`); botones **`Descargar todo mi paquete`**
   (`acciones.descargarPaquete`) y **`Programar revisión mensual`** (arma un archivo `.ics` en el navegador
   y guárdalo con `plataforma.guardarArchivo`). Al abrirlo, llama `acciones.pedirResumen()` si
   `estado.cierre` es `null`.
10. **Avisos suaves:** `sesion.error` como aviso que se cierra solo (`acciones.quitarError()`);
    `sesion.sinConexion` como franja discreta. Jamás un modal encima de lo que el dueño escribe, y jamás
    cambiarlo de hormiguita a la fuerza.

## Orden de entrega

1. **(17:30)** Disposición en celular y en panel + barra + dock + píldora + inicio + plática con la Gerenta
   funcionando con el simulador (recorrido de la escena 0 al llamado).
2. Ficha de cámara con el dibujante de bloques y las acciones; mini-chat por hormiguita.
3. Resumen completo, descargas, publicar con confirmación, activar a mano, cajón deslizable pulido.
4. Accesibilidad (teclado, foco, contraste, `aria-live` para avisos) y pulido fino.

Para revisar rápido, agrega una vista `?bloques` con un ejemplo de cada tipo de `BloqueVista`.

## Cómo probar

```bash
PUERTO_WEB=5182 npm run dev:web
# http://127.0.0.1:5182/?simulado            recorrido completo con "Dulce Lupita"
# http://127.0.0.1:5182/?simulado&auto&velocidad=5
```

El simulador (`web/src/estado/simulado.ts`) responde a todas las acciones. Si necesitas otro caso en el
guion, pídelo en `docs/pedidos.md`.

## Criterio de terminado (checklist §7 del documento visual)

- Se puede trabajar con una hormiguita mientras las otras avanzan, y cambiar entre ellas en un toque sin
  perder borradores ni sufrir cambios forzados de pantalla.
- El chat, las fichas y las vistas previas son tarjetas modernas, nítidas y fáciles de entender.
- Funciona primero en celular (scroll = profundidad + cajón + dock) y se adapta a escritorio y panel de
  Deska (55 % / 45 %).
- Botón "Modo tranquilo" visible; semáforo con color + forma + ícono + texto.
- Cuerpo ≥ 15 px, botones táctiles ≥ 44 × 44 px, cero tecnicismos, cero ruedas de carga.
- El recorrido simulado completo (inicio → resumen → descargar) se hace solo con el pulgar en 390 × 844.
- `npm run tipos:carril -- web/src/App.tsx web/src/inicio web/src/barra web/src/dock web/src/guia web/src/trabajo web/src/platica web/src/resumen web/src/ui` sin errores.
