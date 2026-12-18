# AKKAŞ İSG backend imajı (sunucuda deploy/deploy.sh ile derlenir).
# Komutlar (add-video, create-admin vb.) tsx ile çalıştığı için geliştirme paketleri de imajdadır.
FROM node:22-alpine

# ffmpeg: add-video video süresini ffprobe ile okur. openssl: Prisma'nın veritabanı geçiş aracı için.
RUN apk add --no-cache ffmpeg openssl tini

WORKDIR /app
LABEL com.akkas-isg.role="api"

COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
# Prisma istemcisi kurulumda üretilir; bu adımda veritabanına bağlanılmaz, adres yalnızca biçim içindir
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" npm ci --no-audit --no-fund \
  && npm cache clean --force

COPY . .
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" npm run build \
  && mkdir -p /data/storage /incoming \
  && chown -R node:node /data

ENV NODE_ENV=production
USER node
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health > /dev/null || exit 1

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "dist/src/server.js"]
