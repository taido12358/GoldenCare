# ─── Build stage ─────────────────────────────────────────────────────────────
FROM node:20-alpine AS build
WORKDIR /app
# Vite nội suy biến VITE_* lúc BUILD → phải truyền qua build arg
ARG VITE_API_BASE_URL
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
# Đăng nhập Google (tuỳ chọn) — cùng Client ID với GOOGLE_CLIENT_ID bên server/.env. Để trống thì
# nút đăng nhập Google tự ẩn (LoginPage.tsx/GoogleSignInButton.tsx), không lỗi.
ARG VITE_GOOGLE_CLIENT_ID
ENV VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID
# Email hỗ trợ/quyền riêng tư hiển thị trên trang Chính sách, Điều khoản, Hỗ trợ (tuỳ chọn).
ARG VITE_SUPPORT_EMAIL
ENV VITE_SUPPORT_EMAIL=$VITE_SUPPORT_EMAIL
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build                      # tsc + vite build → /app/dist

# ─── Serve stage (nginx tĩnh) ────────────────────────────────────────────────
FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY security-headers.conf /etc/nginx/security-headers.conf
EXPOSE 80
