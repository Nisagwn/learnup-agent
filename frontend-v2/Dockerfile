# LearnUp arayüz: Bun ile derle, nginx ile servis et. Derleme bağlamı DEPO KÖKÜ (nginx ayarı deploy/ altında).
#
# Vite VITE_* değerlerini derlerken pakete gömer; bunlar tarayıcıya iner. Buraya yalnız herkese
# açık değerler girer, service_role / sb_secret ASLA.
FROM oven/bun:1.4.5-alpine AS build
WORKDIR /app
COPY frontend-v2/package.json frontend-v2/bun.lock ./
RUN bun install --frozen-lockfile

ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY
# Boş değerle derlenen site açılır ama hiç giriş yapılamaz: burada dur.
RUN test -n "$VITE_SUPABASE_URL" && test -n "$VITE_SUPABASE_ANON_KEY" \
  || (echo "HATA: kök .env içinde VITE_SUPABASE_URL ve VITE_SUPABASE_ANON_KEY dolu olmalı" && exit 1)

COPY frontend-v2/ ./
RUN bun run build && find dist -name '*.map' -delete

FROM nginx:1.30-alpine
COPY deploy/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
