# ─── Build stage ─────────────────────────────────────────────────────────────
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build                      # tsc → /app/dist

# ─── Runtime stage ───────────────────────────────────────────────────────────
FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
# Chỉ cài dependencies runtime (bỏ devDeps như typescript/ts-node)
COPY package*.json ./
RUN npm ci --omit=dev
# Mã đã build + SQL migrations/seeds (migrate.js/seed.js đọc theo đường dẫn này)
COPY --from=build /app/dist ./dist
COPY migrations ./migrations
COPY seeds ./seeds
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x docker-entrypoint.sh && mkdir -p uploads
# Chạy bằng user 'node' có sẵn trong image chính thức (uid 1000) thay vì root — chown TRƯỚC khi
# đổi USER để volume `uploads_data` (mount vào /app/uploads) được tạo lần đầu với đúng quyền ghi
# cho user này (Docker copy quyền/nội dung thư mục trong image vào volume mới).
RUN chown -R node:node /app
USER node
EXPOSE 3000
ENTRYPOINT ["./docker-entrypoint.sh"]
