# Respaldo para los jueces

Si la página publicada (Vercel) dejara de abrir, hay dos respaldos. Ninguno toca Vercel ni la base publicada.

| | Qué es | IA | Cuánto tarda en quedar | Dónde |
| --- | --- | --- | --- | --- |
| **A. Demostración** | La interfaz con el negocio de ejemplo (Dulce Lupita), sin servidor | De ejemplo | 5 min | GitHub Pages: `https://ivangomeznegocios-hub.github.io/deskathon-business/` |
| **B. Copia completa** | El producto entero, con un negocio nuevo de verdad | La de verdad | 15 min de clics + 10 de espera | Render (gratis) + una base Neon nueva (gratis) |

---

## A. Demostración estática (la publica el coordinador)

- Se arma con `node scripts/local/demo.mjs` → queda en `tmp/L/demo/` (≈ 800 KB, para la subcarpeta
  `/deskathon-business/`; trae `.nojekyll` y `404.html`). Otra subcarpeta: `--base /otra/`.
- Comprobada con `node scripts/local/probar-demo.mjs`: un hospedaje donde **solo existe la subcarpeta**;
  recorrido hasta el hormiguero, las fichas y el resumen en 390 × 844 y 1100 × 720. Nada se pide fuera de la
  subcarpeta (ni `/api`, ni `/recursos`, ni rutas absolutas), nada falta y no hay peticiones a otros sitios.
- Publicarla: subir **el contenido** de `tmp/L/demo/` (con `.nojekyll`) a la raíz de la rama que use GitHub Pages
  (por ejemplo `gh-pages`) y en GitHub: **Settings → Pages → Build and deployment → Deploy from a branch**.

---

## B. Copia completa con IA de verdad: Render + Neon

### Por qué este servicio (revisado hoy, 12 de diciembre, en la documentación oficial)

- **Hugging Face Spaces (Docker): ya no es gratis de crear.** Su documentación dice que los Spaces con Docker o
  Gradio «require a paid plan to create: PRO for personal accounts» (PRO cuesta US$9 al mes). Solo los Spaces
  estáticos siguen gratis. Además, solo deja salir por los puertos 80, 443 y 8080 (no llega a Postgres) y su disco
  se borra al reiniciar. ([docs](https://huggingface.co/docs/hub/spaces-overview))
- **Koyeb: pide tarjeta** («We require a credit card to prevent fraud and abuse») y su instancia gratis es de
  512 MB y 0.1 CPU. ([FAQ](https://www.koyeb.com/docs/faqs/pricing))
- **Render: sin tarjeta.** Servicio web gratuito con liga https fija (`https://<nombre>.onrender.com`), las
  llaves van en sus ajustes y se crea a partir de la liga pública del repositorio, sin conectar GitHub.
  ([docs](https://render.com/docs/free), [servicios web](https://render.com/docs/web-services))

Lo que hay que saber de Render gratis (de su documentación):
- **0.1 CPU y 512 MB.** Dibujar imágenes va más lento que en Vercel.
- **Se duerme** tras 15 minutos sin visitas. La siguiente visita tarda **como un minuto** en despertarlo.
- **750 horas gratis al mes** por cuenta: alcanza para tenerlo prendido todo el mes.
- **Su disco se borra** al reiniciar, redesplegar o dormirse. Por eso los datos van en una base aparte.

**Por qué una base aparte (Neon), medido aquí:** la base que vive dentro del proceso (PGlite) ocupa **~600 MB**
ella sola; el servidor completo con ella llegó a **725–830 MB** al dibujar un negocio. No cabe en 512 MB. Con una
base Postgres aparte, el proceso queda mucho más ligero y los negocios **no se borran** cuando Render se duerme.
Neon gratis no pide tarjeta ([FAQ](https://neon.com/faqs/free-plan-limits-and-quotas)).

> **Nunca uses la base de `.env.local` (`DATABASE_URL`)**: esa es la publicada. El respaldo usa una base **nueva y
> vacía**, y se pega en una variable con otro nombre (`RESPALDO_DATABASE_URL`) justo para no confundirlas.

### Antes de empezar (coordinador)

Render baja el código de GitHub. Deben estar **en `main` y subidos**: `server/local.ts`, `scripts/local/`,
`respaldo/`. Sin ellos, la construcción falla.

### Paso 1 · La base nueva en Neon (unos 3 minutos)

1. Entra a **neon.com** y crea tu cuenta (con tu correo o con Google). No pide tarjeta.
2. Crea un proyecto nuevo. Nombre: `deskant-respaldo`. Región: **AWS US East (N. Virginia)**.
3. En el proyecto, toca **Connect** y copia la dirección que empieza con `postgresql://…`
   (la que dice *pooled*, si te da a escoger). Guárdala un momento: la vas a pegar en Render.

### Paso 2 · El servicio en Render (unos 7 minutos de clics)

1. Entra a **dashboard.render.com/register** y crea tu cuenta.
2. Toca **New** → **Web Service**.
3. Elige la pestaña **Public Git Repository**, pega
   `https://github.com/ivangomeznegocios-hub/deskathon-business` y toca **Connect**.
4. Llena el formulario así:

   | Campo | Qué poner |
   | --- | --- |
   | **Name** | `deskant-respaldo` (será la liga `https://deskant-respaldo.onrender.com`; si está ocupado, Render le agrega letras) |
   | **Region** | **Virginia (US East)** (cerca de la base) |
   | **Branch** | `main` |
   | **Language** | `Node` |
   | **Build Command** | `npm ci --include=dev && node scripts/local/preparar.mjs` |
   | **Start Command** | `node scripts/local/arrancar.mjs --nube` |
   | Plan (*compute plan*) | **Free** |

5. En **Environment Variables** (o en **Advanced**), agrega una por una:

   | Nombre | Valor |
   | --- | --- |
   | `ANTHROPIC_API_KEY` | Abre `.env.local` con el Bloc de notas y copia **solo** lo que va después de `ANTHROPIC_API_KEY=` |
   | `RESPALDO_DATABASE_URL` | La dirección de Neon del paso 1 |
   | `NODE_VERSION` | `22` |
   | `APIFY_TOKEN` | (opcional) lo que va después de `APIFY_TOKEN=` en `.env.local` |
   | `TOPE_NEGOCIOS_DIA` | (opcional) `30`: cuántos negocios nuevos al día acepta, para cuidar la llave |

   En **Advanced**, si aparece la casilla de *health check path*, pon `/api/salud`.
   Las llaves solo se pegan **aquí**: nunca en GitHub, en un archivo del proyecto ni en un chat.
6. Toca **Deploy web service**. La primera vez tarda **unos 10 minutos** (instala, arma la pantalla y arranca
   con poca CPU).

### Cómo saber que quedó

- En **Logs** aparece: `DeskANT listo en 0.0.0.0:10000 · IA real · datos en la base propia del respaldo`.
- Abre `https://<tu-nombre>.onrender.com/api/salud`: debe decir `"ok":true`, `"ia":"real"` y `"datos":"postgres"`.
- Abre `https://<tu-nombre>.onrender.com/`, escribe un negocio de prueba y espera a la Gerenta.
- Si en vez de `"datos":"postgres"` dice `"local"`, falta `RESPALDO_DATABASE_URL` (y Render se quedará sin memoria).

### Antes de pasarle la liga a los jueces

Ábrela **2 minutos antes**: si estaba dormida, así ya despertó.

### Cómo actualizarlo cuando haya código nuevo

Un servicio creado con liga pública **no se actualiza solo**. En Render, entra al servicio → **Manual Deploy** →
**Deploy latest commit**. Tarda otros ~10 minutos; mientras, sigue sirviendo la versión anterior.

### Si algo sale mal

- **La construcción falla** («Cannot find module…» o «scripts/local/preparar.mjs»): el código nuevo no está
  subido a `main` (ver «Antes de empezar»).
- **Se reinicia solo o dice que se quedó sin memoria**: revisa que exista `RESPALDO_DATABASE_URL`. Si sigue,
  agrega `MAX_TRABAJOS_PARALELOS` = `2` (menos trabajos a la vez).
- **Tarda mucho en dibujar**: es la CPU gratuita (0.1). Funciona, pero más lento que lo publicado.

### Lo que NO se pudo probar (dicho claro)

- **No creé cuentas ni publiqué nada** (ni Render, ni Neon, ni GitHub Pages).
- **No probé en Render** (0.1 CPU, 512 MB) ni contra una base Neon: no sé cuánto tardará de verdad un negocio
  completo con esa CPU. Lo que sí probé aquí: el mismo arranque `--nube` (puerto de `PORT`, sin archivo de
  llaves, mensajes a la consola) con la base dentro del proceso, y el recorrido completo contra él. La conexión
  a Postgres es la misma que usa lo publicado (`server/db`).
- **`respaldo/Dockerfile` no está probado**: en esta máquina no hay Docker. Sirve para cualquier servicio con
  Docker (por ejemplo Hugging Face si algún día se paga PRO, con `app_port: 10000` en su README).
