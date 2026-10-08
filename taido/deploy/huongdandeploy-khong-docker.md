> ⚠️ **LỖI THỜI MỘT PHẦN (2026-09-21):** tài liệu này viết cho **mini PC/LAN + Cloudflare Tunnel + domain `taido.fun`**. Hạ tầng hiện tại là **VPS Nhân Hòa + `goldenmemories.vn`** — xem [ADR-0006](../../docs/decisions/ADR-0006-deploy-vps-nhanhoa.md) và [infrastructure.md](../../docs/architecture/infrastructure.md). VPS **vẫn dùng Cloudflare Tunnel**, nên phần Docker/PM2/`.env` và các bước Cloudflare vẫn áp dụng — chỉ cần đổi domain `taido.fun` → `goldenmemories.vn` (web: `goldenmemories.vn`, API: `api.goldenmemories.vn`) và bỏ các bước về LAN/IP nội bộ/máy Ubuntu tại nhà.

# Hướng dẫn deploy KHÔNG dùng Docker — Golden Memories

> Chạy mọi thành phần **trực tiếp trên máy** (native): MySQL + API (Node) + Web (tĩnh) + Cloudflare Tunnel (+ TTS tuỳ chọn).
> Dùng **PM2** để giữ tiến trình sống & tự bật lại khi reboot; **cloudflared** cài như dịch vụ hệ thống.
> Phù hợp khi không muốn cài Docker, hoặc deploy ngay trên máy Windows/Server có sẵn.
>
> Tên miền dùng trong tài liệu: **`taido.fun`** (API: `api.taido.fun`, Web: `app.taido.fun`).
> Các bước Cloudflare (đưa tên miền vào, lấy Tunnel token) xem mục 2 của `huongdandeploy.md`.

---

## 0. Khác biệt cốt lõi so với bản Docker

| | Docker | Không Docker (tài liệu này) |
|---|---|---|
| Chạy tiến trình | container | PM2 (node) + dịch vụ cloudflared |
| Public Hostname → API | `http://api:3000` | **`http://localhost:3000`** |
| Public Hostname → Web | `http://web:80` | **`http://localhost:8082`** |
| `DB_HOST` | `mysql` | **`127.0.0.1`** |
| `TTS_HTTP_URL` | `http://tts:7788/...` | **`http://localhost:7788/...`** |

Vì tất cả chạy chung 1 máy nên cloudflared gọi các service qua **localhost** — đơn giản hơn (không có mạng container).

---

## 1. Cài phần mềm nền (1 lần)

- **Node.js ≥ 18** — https://nodejs.org (kiểm tra: `node -v`, `npm -v`).
- **MySQL 8** — MySQL Installer (Windows) hoặc `sudo apt install mysql-server` (Ubuntu).
  - Đặt mật khẩu root, nhớ lại để điền `.env`.
  - *(Nếu máy đã có sẵn MySQL đang chạy thì bỏ qua.)*
- **PM2** (trình quản lý tiến trình Node): `npm install -g pm2`
- **serve** (server tĩnh cho web): `npm install -g serve`
- **cloudflared** — cài ở **mục 5**.

---

## 2. Backend API (`server/`)

```bash
cd server
npm install
```

Tạo `server/.env` (sửa giá trị thật — secret mạnh):

```dotenv
NODE_ENV=production
PORT=3000

# Tên miền công khai — QUYẾT ĐỊNH ảnh/audio thật hiển thị được không
PUBLIC_BASE_URL=https://api.taido.fun

# MySQL native trên cùng máy
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=golden_memories
DB_USER=root
DB_PASSWORD=<mat-khau-mysql>

JWT_SECRET=<chuoi-ngau-nhien-dai>
JWT_EXPIRES_IN=7d
REFRESH_TOKEN_EXPIRES_DAYS=30

STORAGE_PROVIDER=local
UPLOADS_DIR=./uploads
SMS_PROVIDER=console
PAYMENT_PROVIDER=mock

# Đăng nhập Google (tuỳ chọn, song song SĐT+OTP) — Client ID từ Google Cloud Console
GOOGLE_CLIENT_ID=

# Đăng nhập OTP qua email (tuỳ chọn) — console = in ra log; smtp = gửi thật (nodemailer)
EMAIL_PROVIDER=console
WEB_BASE_URL=https://app.taido.fun
# SMTP_HOST=smtp.gmail.com
# SMTP_PORT=587
# SMTP_USER=you@gmail.com
# SMTP_PASS=app-password-16-ky-tu
# SMTP_FROM=Golden Memories <you@gmail.com>

# Nhắc giọng nói (tuỳ chọn — mục 4)
TTS_PROVIDER=none
```

Build + tạo DB + nạp dữ liệu mẫu, rồi chạy bằng PM2:

```bash
npm run build                 # tsc → dist/
npm run migrate:prod          # tạo DB + bảng (001–006; 003 birth_date, 004 google_id/email, 005 sửa trùng mẫu lời chúc, 006 email_otp_codes)
npm run seed:prod             # nạp gói cước + mẫu lời chúc (1 lần)

pm2 start dist/index.js --name gc-api
pm2 logs gc-api               # xem log (OTP in ở đây khi SMS_PROVIDER=console)
```

> PM2 chạy `dist/index.js` với thư mục hiện tại là `server/` nên tự đọc `server/.env`.
> Khi cập nhật code: `git pull && npm install && npm run build && npm run migrate:prod && pm2 restart gc-api`.

---

## 3. Web app (`web/`)

```bash
cd web
# Vite nội suy các biến này LÚC BUILD:
cat > .env.production <<'EOF'
VITE_API_BASE_URL=https://api.taido.fun/v1
VITE_GOOGLE_CLIENT_ID=
EOF
npm install
npm run build                 # tsc + vite build → web/dist
```

Phục vụ thư mục `dist` (cờ `-s` = fallback SPA về index.html cho React Router):

```bash
pm2 start "serve -s dist -l 8082" --name gc-web
```

> Web tĩnh nên không cần DB/secret. Đổi `VITE_API_BASE_URL` thì phải `npm run build` lại rồi `pm2 restart gc-web`.

---

## 4. (Tuỳ chọn) Nhắc bằng giọng nói — Supertonic

Cần repo Supertonic gốc + đã cài deps (`cd ../supertonic/nodejs && npm install` một lần). Chạy server TTS:

```bash
cd supertonic
pm2 start server.mjs --name gc-tts        # nghe http://localhost:7788
```

Rồi bật trong `server/.env` và restart API:

```dotenv
TTS_PROVIDER=http
TTS_HTTP_URL=http://localhost:7788/v1/audio/speech
TTS_VOICE=M1
TTS_LANG=vi
```
```bash
pm2 restart gc-api
```

> Native nên `localhost` chạy thẳng — không vướng mạng container như bản Docker.

---

## 5. Cloudflare Tunnel (dịch vụ hệ thống)

Cần **Tunnel token** đã lấy ở mục 2 của `huongdandeploy.md`.

**Windows:**
1. Tải **cloudflared** (winget: `winget install --id Cloudflare.cloudflared`, hoặc file `.msi`/`.exe` từ Cloudflare).
2. Mở **Command Prompt (Admin)**, chạy đúng lệnh Cloudflare đưa:
   ```cmd
   cloudflared.exe service install <TUNNEL_TOKEN>
   ```
   → cài cloudflared thành **Windows Service**, tự chạy nền & khi khởi động máy.

**Linux:**
```bash
# Cài gói cloudflared (theo hướng dẫn Cloudflare cho distro), rồi:
sudo cloudflared service install <TUNNEL_TOKEN>
```

**Khai báo Public Hostname** (Cloudflare Zero Trust → Tunnels → tunnel của bạn → **Public Hostname → Add**) — vì cloudflared chạy ngay trên máy, trỏ vào **localhost**:

| Subdomain | Domain | Service | URL |
|---|---|---|---|
| `api` | `taido.fun` | HTTP | `http://localhost:3000` |
| `app` | `taido.fun` | HTTP | `http://localhost:8082` |

Sau bước này, ở dashboard tunnel sẽ chuyển **Connected/Healthy**.

---

## 6. Tự khởi động lại khi reboot

```bash
pm2 save                      # lưu danh sách tiến trình hiện tại (gc-api, gc-web, gc-tts)
```

- **Linux:** `pm2 startup systemd` rồi chạy dòng lệnh nó in ra → PM2 tự bật khi boot.
- **Windows:** PM2 không tự đăng ký service sẵn. Cách gọn:
  ```cmd
  npm install -g pm2-installer
  pm2-installer install
  ```
  (hoặc tạo **Task Scheduler** chạy `pm2 resurrect` lúc đăng nhập). `cloudflared` đã là Windows Service nên tự chạy sẵn.

---

## 7. Kiểm chứng & vận hành

```bash
# Từ máy bất kỳ (không cần chung LAN):
curl -i https://api.taido.fun/health          # mong đợi 200 (health check ở /health, KHÔNG có /v1 — /v1/health là API sức khỏe cá nhân, khác endpoint)
# Mở trình duyệt: https://app.taido.fun

pm2 status                    # xem 3 tiến trình
pm2 logs gc-api               # log API (đọc OTP)
pm2 restart gc-api            # khởi động lại
pm2 restart all
```

**Smoke test** (cài APK release dùng 4G — `.env.production` của app `API_BASE_URL=https://api.taido.fun/v1`):
OTP (đọc `pm2 logs gc-api`) → tạo gia đình → **upload + xem ảnh thật** → thêm sự kiện Lịch → thẻ "Lời nhắc hôm nay" (có ▶ Nghe đọc nếu bật TTS) → **web:** đổi ảnh đại diện (Hồ sơ hoặc trang BMI) + chọn ngày sinh, tuổi tự tính ở BMI/TDEE.

**Backup định kỳ:**
```bash
mysqldump -u root -p golden_memories > backup_$(date +%F).sql   # DB
# Sao lưu thư mục server/uploads (ảnh thật + audio)
```

---

## 8. Khắc phục sự cố

| Triệu chứng | Nguyên nhân | Xử lý |
|---|---|---|
| `health` lỗi 1033/502 | cloudflared chưa kết nối / sai URL | Kiểm tra dịch vụ cloudflared chạy; Public Hostname trỏ `http://localhost:3000` |
| Ảnh upload xong không hiện | `PUBLIC_BASE_URL` sai (còn `localhost`/IP) | Đặt `https://api.taido.fun`, `pm2 restart gc-api` |
| Web mở được nhưng gọi API lỗi | Quên set `VITE_API_BASE_URL` lúc build | Sửa `web/.env.production` → `npm run build` → `pm2 restart gc-web` |
| Web vào route con F5 bị 404 | Thiếu fallback SPA | Đảm bảo chạy `serve -s dist` (có cờ `-s`) |
| `gc-api` tắt ngay | Sai `DB_*` / MySQL chưa chạy | `pm2 logs gc-api`; kiểm tra MySQL service + mật khẩu |
| Thẻ lời nhắc không có nút Nghe đọc | `TTS_PROVIDER=none` hoặc `gc-tts` chưa chạy | `pm2 start gc-tts`; đặt `TTS_PROVIDER=http`, `pm2 restart gc-api` |
| Sau reboot dịch vụ không lên | Chưa `pm2 save` / chưa cấu hình startup | Xem mục 6 |

---

## 9. Tóm tắt nhanh (checklist)

- [ ] Cài Node + MySQL + `pm2` + `serve`.
- [ ] `server/.env`: `PUBLIC_BASE_URL=https://api.taido.fun`, `DB_HOST=127.0.0.1`, secret mạnh.
- [ ] `server`: `npm install && npm run build && npm run migrate:prod && npm run seed:prod` → `pm2 start dist/index.js --name gc-api`.
- [ ] `web`: set `VITE_API_BASE_URL` → `npm run build` → `pm2 start "serve -s dist -l 8082" --name gc-web`.
- [ ] *(tuỳ chọn)* `pm2 start supertonic/server.mjs --name gc-tts` + bật `TTS_PROVIDER=http`.
- [ ] *(tuỳ chọn)* Đăng nhập Google: `GOOGLE_CLIENT_ID` trong `server/.env` + `VITE_GOOGLE_CLIENT_ID` trong `web/.env.production` trước khi build.
- [ ] *(tuỳ chọn)* Đăng nhập OTP qua email: `EMAIL_PROVIDER=smtp` + `SMTP_*` + `WEB_BASE_URL` trong `server/.env` (để `console` thì mã/link chỉ in ra log `pm2 logs gc-api`).
- [ ] `cloudflared service install <token>` + Public Hostname `api→localhost:3000`, `app→localhost:8082`.
- [ ] `pm2 save` + cấu hình tự khởi động (mục 6).
- [ ] `curl https://api.taido.fun/health` → 200; mở `https://app.taido.fun`.

> Liên quan: `huongdandeploy.md` (bản Docker + bước Cloudflare đầy đủ), `Build.md` (build APK), `supertonic/README.md`.
