# Imagen de la tienda para la nube (Render u otro servicio que corra Docker).
# 1) arma la página web  2) deja el servidor con Python para recortar fotos nuevas.
FROM node:24-bookworm-slim AS web
WORKDIR /app/web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM node:24-bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-pil python3-numpy python3-scipy \
 && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production PYTHON=python3
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev
COPY server/ ./
COPY tools/ /app/tools/
COPY --from=web /app/web/dist /app/web/dist
RUN chown -R node:node /app
USER node
EXPOSE 4000
CMD ["node", "src/index.js"]
