# DeskANT

**Hormiguitas de IA que ponen al día la presencia digital de tu negocio.** De Punto Empresarios Club.

El dueño de un negocio que ya opera y no sabe de tecnología escribe a qué se dedica y pega los enlaces que
tenga. Un equipo de agentes de IA, que se ven como hormiguitas en un hormiguero pixel art:

1. **Revisa** lo que el negocio tiene y lo que le falta en internet, con un semáforo personalizado y la
   fuente de cada hallazgo.
2. **Resuelve** lo que falta con entregables ya hechos: página publicada, semana 1 de redes, kit de marca,
   ficha de Google y respuestas a reseñas. No es consultoría: se entrega resuelto.

Nada se publica ni se conecta sin la aprobación del dueño. Nunca se inventan datos.

## Pruébalo

| Dónde | Cómo |
| --- | --- |
| **Web** | <https://deskant.vercel.app> — escribe a qué se dedica tu negocio y pega los enlaces que tengas. Funciona en celular y en computadora. |
| **Demostración sin costo** | <https://deskant.vercel.app/?simulado> — el mismo recorrido con un negocio de ejemplo, sin IA ni servidor (`&velocidad=5` lo acelera, `&auto` contesta solo). |
| **Panel de la comunidad de Deska** | La carpeta [`panel/`](panel/) ya está compilada (se llama **HormigIA**). En Deska: *Biblioteca de paneles → Build a panel → Load a folder* y elige esa carpeta. Es la misma interfaz, hablando con el mismo servidor. |

Para volver a compilar el panel: `VITE_API=https://deskant.vercel.app npm run build:panel && npm run validar:panel`.

## El equipo

| Hormiguita | Qué hace |
| --- | --- |
| Gerenta general | Platica con el dueño, confirma qué es suyo y llama solo a quien hace falta |
| Marca | Logo, colores, tipografías, eslogan, manual |
| Redes sociales | Qué redes convienen, calendario y publicaciones |
| Visibilidad | Google Maps, reseñas, aparecer en buscadores y asistentes |
| Publicidad | Anuncios listos con público y presupuesto |
| Infraestructura digital | Página con cotizador y WhatsApp, liga única, dominio |

## Cómo está hecho

- **Interfaz:** React + Vite + TypeScript. Una sola base con dos salidas: sitio web (`web/dist`) y panel de
  la comunidad de Deska (`panel/`). El hormiguero es pixel art hecho 100 % en código.
- **Servidor:** Hono en funciones de Vercel, Postgres (Neon) para datos, archivos y eventos.
- **Agentes:** Claude (API de Anthropic) con herramientas propias, búsqueda y lectura web.
- **Contrato único:** `shared/contrato.ts` (datos, eventos y API) y `shared/catalogo.ts` (cámaras).

```
shared/     contrato, catálogo, reglas de calificación y guía, negocio de ejemplo
web/        interfaz (hormiguero, espacio de trabajo, estado, adaptador web/Deska)
server/     columna (núcleo, trabajos, orquesta), IA, hormiguitas, entregables, sitios públicos
recursos/   fuentes, arte y plantillas que usa el servidor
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

## Documentos

- [`deskant-instrucciones-visuales.md`](deskant-instrucciones-visuales.md): especificación visual y de experiencia.
- [`docs/plan.md`](docs/plan.md): plan aprobado de la fase 1.
- [`AGENTS.md`](AGENTS.md): reglas de trabajo entre los agentes que lo construyen.
