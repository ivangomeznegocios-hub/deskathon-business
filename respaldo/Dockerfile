# DeskANT · respaldo en cualquier servicio con Docker (carril L). Guía principal: docs/respaldo.md (Render, sin Docker).
#
#   Desde la RAÍZ del repositorio:  docker build -f respaldo/Dockerfile -t deskant .
#                                   docker run -p 10000:10000 -e ANTHROPIC_API_KEY=… -e RESPALDO_DATABASE_URL=… deskant
#
# Las llaves NUNCA van aquí ni en el repositorio (es público): van en los ajustes del servicio.
#   ANTHROPIC_API_KEY       la IA de verdad
#   RESPALDO_DATABASE_URL   Postgres PROPIO del respaldo (nuevo y vacío; NUNCA el publicado). Sin ella, los datos
#                           viven dentro del contenedor (PGlite, ~600 MB de memoria) y se borran al reiniciar.
#   APIFY_TOKEN             opcional (lector de redes)
#
# No probado: en la máquina donde se escribió no hay Docker (ver docs/respaldo.md).
FROM node:22-bookworm-slim

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --include=dev --no-audit --no-fund
COPY . .
# Compila la interfaz y empaqueta el servidor (scripts/local/preparar.mjs): la copia queda lista antes de arrancar.
RUN node scripts/local/preparar.mjs && mkdir -p .datos && chown -R node:node .datos

# El usuario `node` de esta imagen es el 1000 (lo que piden algunos servicios, como Hugging Face).
USER node
ENV PORT=10000
EXPOSE 10000
CMD ["node", "scripts/local/arrancar.mjs", "--nube"]
