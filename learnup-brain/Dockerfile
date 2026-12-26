# LearnUp beyin: API ve worker aynı imaj, farklı komut. Bun TypeScript'i doğrudan çalıştırır, derleme yok.
#
# Bun sürümü üç yerde AYNI olmalı: burası, frontend-v2/Dockerfile, .github/workflows/ci.yml.
# 1.4'ün altına İNME: 1.3'te istemcinin bağlantıyı kapattığı sunucuya bildirilmiyor, öğrenci
# sohbeti kapatsa da model yazmayı (ve ücreti) sürdürüyor (routes/chat.routes.test.ts).
FROM oven/bun:1.4.5-alpine AS deps
WORKDIR /app
COPY package.json bun.lock ./
# --production: test ve lint araçları çalışma imajına girmez.
RUN bun install --frozen-lockfile --production

FROM oven/bun:1.4.5-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json tsconfig.json ./
COPY src ./src
USER bun
EXPOSE 8080
CMD ["bun", "src/server.ts"]
