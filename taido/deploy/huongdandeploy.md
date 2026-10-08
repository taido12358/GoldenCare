> ⚠️ **LỖI THỜI MỘT PHẦN (2026-09-21):** tài liệu này viết cho **mini PC/LAN + Cloudflare Tunnel + domain `taido.fun`**. Hạ tầng hiện tại là **VPS Nhân Hòa + `goldenmemories.vn`** — xem [ADR-0006](../../docs/decisions/ADR-0006-deploy-vps-nhanhoa.md) và [infrastructure.md](../../docs/architecture/infrastructure.md). VPS **vẫn dùng Cloudflare Tunnel**, nên phần Docker/PM2/`.env` và các bước Cloudflare vẫn áp dụng — chỉ cần đổi domain `taido.fun` → `goldenmemories.vn` (web: `goldenmemories.vn`, API: `api.goldenmemories.vn`) và bỏ các bước về LAN/IP nội bộ/máy Ubuntu tại nhà.

# Hướng dẫn triển khai THẬT — Golden Memories (GoldenCare)

> Mục tiêu: đưa app chạy thật, **upload được ảnh thật**, cho **người dùng thật** dùng được trên điện thoại của họ ở bất cứ đâu (không cần chung mạng LAN).
>
> Hạ tầng của bạn: **tên miền riêng** + **server Ubuntu trong mạng LAN** + tài khoản **Cloudflare**.
> → Dùng **Cloudflare Tunnel**: không cần mở cổng router, không cần IP tĩnh, chạy được cả khi nhà mạng dùng CGNAT, có sẵn HTTPS.
>
> 🟢 **Tài liệu này dùng Docker.** Không muốn cài Docker (chạy native bằng PM2 trên Windows/Linux) → xem [`huongdandeploy-khong-docker.md`](huongdandeploy-khong-docker.md). Bước Cloudflare (mục 2) dùng chung cho cả hai.

**Phạm vi tài liệu:** Backend API (mục 1–5) → App di động (mục 6) → **Web app** (mục 7) → **Nhắc giọng nói/TTS, tuỳ chọn** (mục 8) → nghiệm thu & vận hành (mục 9–12).

Tài liệu này dùng tên miền thật của bạn: **`taido.fun`**. Quy ước thay giá trị mẫu:
- `api.tenmien.com` → **`api.taido.fun`** (subdomain API).
- `app.tenmien.com` → **`app.taido.fun`** (subdomain Web app).
- `<UBUNTU_LAN_IP>` → IP nội bộ của server Ubuntu (ví dụ `192.168.1.50`).

---

## 0. Bức tranh tổng thể

```
Điện thoại người dùng (4G/5G/Wi-Fi bất kỳ)
        │  HTTPS  https://api.tenmien.com/v1
        ▼
Cloudflare Edge  ──(đường hầm mã hoá, server tự quay ra)──►  cloudflared (Docker)
                                                                   │
                                                                   ▼
                                                          api (Express, cổng 3000)
                                                                   │
                                              ┌────────────────────┼───────────────────┐
                                              ▼                    ▼                   ▼
                                          mysql (DB)         uploads/ (ảnh thật)   /static (serve ảnh)
                                        volume bền          volume bền
```

Điểm mấu chốt để **ảnh thật hiển thị được**: server phải biết tên miền công khai của nó qua biến `PUBLIC_BASE_URL=https://api.tenmien.com`. Server dùng giá trị này để sinh link tải lên (presigned) và link xem ảnh `/static/...`. Nếu để `localhost` hay IP LAN, điện thoại 4G sẽ không tải/xem được ảnh.

---

## 1. Chuẩn bị trên server Ubuntu

SSH vào server, cài Docker + Docker Compose plugin:

```bash
# Cài Docker theo script chính thức
curl -fsSL https://get.docker.com | sh

# Cho user hiện tại chạy docker không cần sudo (đăng xuất/đăng nhập lại sau lệnh này)
sudo usermod -aG docker $USER

# Kiểm tra
docker --version
docker compose version
```

Lấy mã nguồn backend lên server (thư mục `server/` — Express + TypeScript + MySQL):

```bash
# Ví dụ clone từ Git, hoặc scp/rsync thư mục server lên
git clone <repo-cua-ban> goldencare
cd goldencare/server
```

> Thư mục `server/` đã có sẵn: `Dockerfile`, `docker-entrypoint.sh` (tự chạy migrate khi khởi động), `docker-compose.cloudflared.yml`, và `.env.production.example`. Nếu bạn chỉ có repo app (React Native), hãy đưa thư mục `server/` lên server trước.

---

## 2. Đưa tên miền vào Cloudflare & tạo Tunnel

> Trong mục này dùng tên miền thật của bạn: **`taido.fun`** (API sẽ là `api.taido.fun`, Web là `app.taido.fun`). Ở các mục khác trong tài liệu, chỗ nào ghi `tenmien.com` thì hiểu là `taido.fun`.

### 2.0 — Đưa `taido.fun` vào Cloudflare (👈 BẠN ĐANG Ở ĐÂY)

Bạn đang ở màn **DNS records for taido.fun · DNS Setup: Full**. Đây là bước Cloudflare nhận quản lý tên miền — **làm xong trước rồi mới tạo tunnel**.

1. **"Full" nghĩa là** Cloudflare quản lý toàn bộ DNS của `taido.fun` qua nameserver của họ. Cuối quá trình thêm site, Cloudflare cấp cho bạn **2 nameserver** dạng:
   ```
   xxxx.ns.cloudflare.com
   yyyy.ns.cloudflare.com
   ```
2. **Đổi nameserver tại nhà cung cấp tên miền** (nơi bạn mua `taido.fun` — ví dụ Namecheap/GoDaddy/Mắt Bão…): xoá nameserver cũ, dán 2 nameserver Cloudflare vào, lưu lại.
3. Quay lại Cloudflare, đợi trạng thái tên miền chuyển sang **Active** (thường vài phút–vài giờ; có thể bấm *Check nameservers now*). Khi **Active** mới sang bước 2.1.

> ⚠️ **Quan trọng — KHÔNG cần tự thêm bản ghi DNS lúc này.** Trang "DNS records" có thể đang **trống**, hoàn toàn bình thường. Vì dùng **Cloudflare Tunnel**, bản ghi cho `api.taido.fun` / `app.taido.fun` sẽ được **tạo tự động** (dạng CNAME ẩn trỏ vào tunnel) khi bạn thêm *Public Hostname* ở bước 2.1. Đừng tạo bản ghi `A` trỏ về IP nhà bạn — không cần và dễ lộ IP.

Khi tên miền đã **Active**, làm tiếp một trong hai cách dưới. **Cách A (Dashboard)** dễ nhất, khuyến nghị.

### 2.1 Cách A — Tạo tunnel qua Cloudflare Zero Trust Dashboard

1. Vào **Cloudflare Dashboard → Zero Trust → Networks → Tunnels → Create a tunnel**.
2. Chọn loại **Cloudflared**, đặt tên (ví dụ `GoldenMemory`), bấm **Save**.
3. Màn **Install connector** hiện lệnh `cloudflared.exe service install eyJ...` → **chỉ cần copy TOKEN** (chuỗi `eyJ...`, bấm nút copy để lấy đầy đủ; phần `****` chỉ là che hiển thị). Token này = `TUNNEL_TOKEN` dán vào `.env` ở mục 3.
   - ⚠️ **Bỏ qua phần chọn Operating System / Architecture và lệnh cài đặt** — bạn chạy cloudflared **trong Docker trên server Ubuntu**, không cài lên máy Windows. Chọn OS nào cũng **không đổi token**.
   - **"Waiting for your Tunnel to connect" là bình thường:** tunnel đã được lưu; trạng thái chỉ chuyển **Connected/Healthy** sau khi container `cloudflared` chạy với token (mục 4). Cứ bấm **Next** để sang Public Hostname.
4. Sang tab **Public Hostname → Add a public hostname**:
   - **Subdomain:** `api`
   - **Domain:** chọn `taido.fun`
   - **Path:** để trống
   - **Service Type:** `HTTP`
   - **URL:** `api:3000`  ← tên service `api` trong docker compose, cổng 3000
5. Bấm **Save hostname**. → Cloudflare **tự tạo bản ghi DNS** cho `api.taido.fun` (lúc này quay lại trang DNS records sẽ thấy 1 dòng CNAME trỏ vào tunnel — bạn không phải gõ tay).
6. (Nếu deploy Web — mục 7) lặp lại bước 4–5 với **Subdomain:** `app`, **URL:** `web:80` để có `app.taido.fun`.

> Vì `cloudflared` chạy chung mạng Docker với `api`, nó gọi thẳng `http://api:3000` — không cần expose cổng ra ngoài.

### 2.2 Cách B — Tạo tunnel bằng CLI (tuỳ chọn)

```bash
cloudflared tunnel login
cloudflared tunnel create goldencare
cloudflared tunnel route dns goldencare api.taido.fun
# Lấy token để dùng cho Docker:
cloudflared tunnel token goldencare
```

Dù dùng cách nào, kết quả cần có là: **một Tunnel token** + **public hostname `api.taido.fun` trỏ vào `http://api:3000`**.

---

## 3. Cấu hình biến môi trường server (`server/.env`)

```bash
cd ~/goldencare/server
cp .env.production.example .env
nano .env
```

Điền các giá trị **bắt buộc** (đặt mật khẩu/secret mạnh, đừng để mặc định):

```dotenv
NODE_ENV=production
PORT=3000

# --- Tên miền công khai: QUYẾT ĐỊNH ảnh thật có hiển thị được không ---
PUBLIC_BASE_URL=https://api.tenmien.com

# --- Cloudflare Tunnel ---
TUNNEL_TOKEN=eyJ...dán-token-ở-bước-2...

# --- MySQL (container tự tạo theo các biến này) ---
DB_HOST=mysql
DB_PORT=3306
DB_NAME=golden_memories
DB_USER=goldencare
DB_PASSWORD=<mat-khau-DB-manh>
MYSQL_ROOT_PASSWORD=<root-password-manh>

# --- Bảo mật token đăng nhập ---
JWT_SECRET=<chuoi-ngau-nhien-dai>

# --- Lưu trữ ảnh ---
# Giai đoạn đầu dùng 'local': ảnh lưu vào volume bền của server (uploads/), serve qua /static.
# Đây là cấu hình cho phép UPLOAD ẢNH THẬT mà không cần thuê dịch vụ ngoài.
STORAGE_PROVIDER=local

# --- OTP/SMS ---
# 'console' = mã OTP in ra log server (đọc bằng `docker compose logs api`).
# Khi có nhà cung cấp thật, đổi sang esms/twilio và điền key.
SMS_PROVIDER=console

# --- Thanh toán: mock cho tới khi nối MoMo thật ---
PAYMENT_PROVIDER=mock

# --- Đăng nhập Google — TUỲ CHỌN (song song SĐT+OTP, không bắt buộc) ---
# Tạo tại https://console.cloud.google.com/apis/credentials (OAuth client ID, Web
# application), Authorized JavaScript origins = domain web thật (vd https://app.taido.fun).
# Bỏ trống thì nút đăng nhập Google tự ẩn, không ảnh hưởng luồng SĐT+OTP.
GOOGLE_CLIENT_ID=

# --- Đăng nhập OTP qua email — TUỲ CHỌN (song song SĐT+OTP) ---
# console = in mã + link ra log (dev); smtp = gửi email thật (nodemailer).
# WEB_BASE_URL = domain web thật, dùng dựng magic link trong email.
EMAIL_PROVIDER=console
WEB_BASE_URL=https://app.taido.fun
# Khi EMAIL_PROVIDER=smtp (vd Gmail — bật 2FA rồi tạo App Password 16 ký tự):
# SMTP_HOST=smtp.gmail.com
# SMTP_PORT=587
# SMTP_USER=you@gmail.com
# SMTP_PASS=app-password-16-ky-tu
# SMTP_FROM=Golden Memories <you@gmail.com>

# --- Nhắc bằng giọng nói (TTS Supertonic) — TUỲ CHỌN ---
# 'none' (mặc định): chỉ hiện văn bản lời nhắc, không có audio.
# 'http': bật audio — cần chạy server Supertonic (xem mục 8).
TTS_PROVIDER=none
# Khi bật, trỏ tới server Supertonic (sửa host cho phù hợp mạng — xem mục 8):
# TTS_PROVIDER=http
# TTS_HTTP_URL=http://tts:7788/v1/audio/speech
# TTS_VOICE=M1
# TTS_LANG=vi
```

Sinh secret ngẫu nhiên nhanh:

```bash
openssl rand -hex 32   # chạy vài lần, lấy cho JWT_SECRET, mật khẩu DB
```

> Gợi ý nâng cấp sau này: muốn ảnh có CDN + độ bền cao → đổi sang **Cloudflare R2** bằng cách set `STORAGE_PROVIDER=r2` cộng các biến `R2_*`. **Chỉ đổi `.env`, không phải sửa code.** Giai đoạn đầu cứ dùng `local` cho đơn giản.

---

## 4. Khởi chạy server

```bash
cd ~/goldencare/server

docker compose -f docker-compose.cloudflared.yml --env-file .env up -d --build
```

> Muốn kèm TTS (nhắc giọng nói, mục 8): thêm `--profile tts`.

Lệnh này dựng **4 container**: `mysql`, `api`, `cloudflared`, **`web`** (web chạy mặc định cùng stack). `docker-entrypoint.sh` tự chạy **migrate** khi `api` khởi động — chạy **toàn bộ file** trong `server/migrations/` theo thứ tự (hiện tới `012_security_hardening.sql` — xem danh sách mới nhất tại chính thư mục đó, tài liệu này không liệt kê từng file để khỏi lệch mỗi khi thêm migration). Migration **idempotent** nên cập nhật code mới rồi khởi động lại là tự áp schema mới, an toàn.

Nạp dữ liệu mẫu (gói cước + mẫu lời chúc) — **chạy 1 lần duy nhất**:

```bash
docker compose -f docker-compose.cloudflared.yml exec api npm run seed:prod
```

Kiểm tra trạng thái + log:

```bash
docker compose -f docker-compose.cloudflared.yml ps
docker compose -f docker-compose.cloudflared.yml logs -f api          # log API
docker compose -f docker-compose.cloudflared.yml logs -f cloudflared  # log đường hầm
```

`cloudflared` log có dòng `Registered tunnel connection` là đường hầm đã thông.

---

## 5. Kiểm chứng backend đã sống trên Internet

Từ **máy bất kỳ** (không cần chung LAN), gọi health check:

```bash
curl -i https://api.tenmien.com/health
```

> Lưu ý: health check nằm ở `/health` (không có `/v1`) — `/v1/health` là API sức khỏe cá nhân (BMI/bước chân/thuốc), sẽ trả 404 nếu gọi không kèm route con.

Mong đợi: `HTTP/2 200`. Nếu thấy 200 → Cloudflare Tunnel + API + DB đã chạy. Nếu lỗi 502/1033 → xem mục **Khắc phục sự cố** ở cuối.

---

## 6. Build APK cho người dùng thật

Việc này làm trên **máy dev** (Windows/macOS/Linux có Android SDK), không phải trên server.

### 6.1 Trỏ app vào tên miền thật

Tạo/sửa file `.env.production` ở thư mục gốc app (cùng cấp `package.json`):

```dotenv
APP_ENV=production
APP_VERSION=1.0.0
API_BASE_URL=https://api.tenmien.com/v1
API_TIMEOUT_MS=15000
SENTRY_DSN=
```

> App đọc `API_BASE_URL` qua `react-native-config` (`src/config/env.ts`). Build release dùng `.env.production` (đã khai báo `envConfigFiles release=.env.production` trong `android/app/build.gradle`).

### 6.2 Tạo keystore release (chỉ làm 1 lần, GIỮ KỸ file này)

```bash
keytool -genkeypair -v -storetype PKCS12 \
  -keystore goldencare-release.keystore \
  -alias goldencare -keyalg RSA -keysize 2048 -validity 10000
```

Đặt file vào `android/app/` và khai báo trong `android/gradle.properties`:

```properties
GOLDENCARE_RELEASE_STORE_FILE=goldencare-release.keystore
GOLDENCARE_RELEASE_KEY_ALIAS=goldencare
GOLDENCARE_RELEASE_STORE_PASSWORD=<mat-khau-store>
GOLDENCARE_RELEASE_KEY_PASSWORD=<mat-khau-key>
```

> **Không commit** keystore và mật khẩu lên Git. `signingConfig` release đọc 4 biến `GOLDENCARE_RELEASE_*` này.

### 6.3 Build APK (hoặc AAB)

```bash
# Windows
cd android
.\gradlew.bat clean
.\gradlew.bat assembleRelease

# macOS/Linux
cd android
./gradlew clean
./gradlew assembleRelease
```

- APK: `android/app/build/outputs/apk/release/app-release.apk`
- AAB (nếu lên Google Play): `./gradlew bundleRelease` → `android/app/build/outputs/bundle/release/app-release.aab`

### 6.4 Phân phối cho người dùng

- **Nhanh, ít người:** gửi thẳng file `app-release.apk` (Zalo/Drive). Người dùng bật "Cài từ nguồn không xác định" để cài.
- **Chuyên nghiệp:** upload AAB lên **Google Play Console** (cần tài khoản nhà phát triển $25 một lần) → người dùng tải qua CH Play.

> iOS không build được trên Windows (cần macOS + Xcode + tài khoản Apple Developer $99/năm). Xem `Build.md` mục build iOS.

---

## 7. Triển khai Web app (`web/`)

Web là **SPA tĩnh** (React + Vite), build bằng nginx. App đọc API qua biến **`VITE_API_BASE_URL`** — Vite **nội suy lúc build**, nên đổi URL phải `--build` lại.

**Cách A — Dựng kèm Docker Compose (đang dùng, web chạy mặc định):**

Service `web` đã nằm **mặc định** trong `docker-compose.cloudflared.yml` (cùng mysql/api/cloudflared), build Vite → phục vụ nginx (có fallback SPA về `index.html`).

1. Đặt URL API web sẽ build vào, trong `server/.env`:
   ```dotenv
   WEB_API_BASE_URL=https://api.taido.fun/v1
   ```
2. Dựng (web tự lên cùng stack ở mục 4):
   ```bash
   docker compose -f docker-compose.cloudflared.yml --env-file .env up -d --build
   ```
3. Trong Cloudflare Tunnel thêm **Public Hostname** thứ hai: `app` · domain `taido.fun` · Service `HTTP` · URL `http://web:80` (lặp lại bước 4–5 mục 2.1).
4. Truy cập `https://app.taido.fun`.

> Đổi `WEB_API_BASE_URL` thì phải build lại service web: `docker compose ... up -d --build web`.

> ⚠️ **Đăng nhập Google trên bản Docker (Cách A):** `web/Dockerfile` hiện mới có build-arg `VITE_API_BASE_URL`, **chưa có** `VITE_GOOGLE_CLIENT_ID`. Muốn bật đăng nhập Google khi deploy bằng Cách A, cần tự thêm `ARG VITE_GOOGLE_CLIENT_ID` + `ENV VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID` vào `web/Dockerfile`, và truyền build-arg tương ứng trong `docker-compose.cloudflared.yml` (giống cách `WEB_API_BASE_URL` đang làm). Nếu bỏ qua, nút đăng nhập Google tự ẩn trên web (không lỗi) — SĐT+OTP vẫn hoạt động bình thường. Cách B (Cloudflare Pages) không có giới hạn này vì set env trực tiếp trên dashboard.

**Cách B — Cloudflare Pages (thay thế, không cần server cho web):**
1. Cloudflare Dashboard → **Workers & Pages → Create → Pages** → kết nối Git repo (hoặc kéo-thả `web/dist` sau khi `npm run build`).
2. Build settings: **Framework preset** = Vite · **Build command** = `npm run build` · **Output** = `dist` · **Root directory** = `web`.
3. **Environment variables** → `VITE_API_BASE_URL = https://api.taido.fun/v1` (+ `VITE_GOOGLE_CLIENT_ID = <client-id>` nếu bật đăng nhập Google).
4. Gán domain `app.taido.fun`. Pages tự có HTTPS + CDN, miễn phí. (Nếu dùng Pages thì **bỏ** service `web` trong compose để khỏi trùng.)

> Đổi `WEB_API_BASE_URL` thì phải `--build` lại service web (Vite nội suy biến lúc build).

> SPA cần fallback về `index.html` cho mọi route (React Router). Cloudflare Pages tự xử lý; nếu tự dựng nginx thì thêm `try_files $uri /index.html;`.

---

## 8. (Tuỳ chọn) Server nhắc bằng giọng nói — Supertonic (`supertonic/`)

Bật tính năng **▶ Nghe đọc** cho thẻ "Lời nhắc hôm nay". Nếu bỏ qua, lời nhắc vẫn hiện **văn bản** bình thường (`TTS_PROVIDER=none`).

Yêu cầu: **Node ≥ 16** + repo Supertonic gốc (engine `helper.js` + `node_modules` + model ONNX ~400MB). Tốn RAM/CPU khi tổng hợp.

**Cách A — Service `tts` trong Docker Compose (khuyến nghị):**

`docker-compose.cloudflared.yml` có service `tts` (profile `tts`) dùng **bind-mount** (không bake model 400MB vào image). Chuẩn bị trên server Ubuntu:

```bash
# 1. Có repo Supertonic gốc cạnh GoldenCare (mặc định ../../supertonic so với server/)
#    Cài deps engine TRÊN LINUX để onnxruntime-node đúng native binary:
cd ../../supertonic/nodejs && npm install && cd -
```

Bật trong `server/.env`:
```dotenv
TTS_PROVIDER=http
TTS_HTTP_URL=http://tts:7788/v1/audio/speech
TTS_VOICE=M1            # M1–M5 (nam), F1–F5 (nữ)
TTS_LANG=vi
# Nếu repo Supertonic ở nơi khác:
# SUPERTONIC_ENGINE_DIR=/duong/dan/toi/supertonic
```

Dựng kèm:
```bash
docker compose -f docker-compose.cloudflared.yml --profile tts --env-file .env up -d --build
```

**Cách B — Chạy thẳng trên host (không Docker):**
```bash
cd supertonic && node server.mjs     # nghe 7788
```
Khi đó `api` (trong Docker) gọi TTS qua **IP gateway Docker** (`http://172.17.0.1:7788/...`) hoặc IP LAN server — **không** dùng `127.0.0.1` (đó là bên trong container).

Backend lưu file WAV vào volume `uploads/`, phục vụ qua `PUBLIC_BASE_URL/static/...` nên web/app phát được audio từ Internet. Cron **08:00** tự dựng sẵn lời nhắc mỗi sáng. Chi tiết: `supertonic/README.md`.

---

## 9. Nghiệm thu luồng thật (smoke test)

Cài APK release lên 1 điện thoại thật **dùng 4G (tắt Wi-Fi)** để chắc chắn đi qua Internet, rồi kiểm tra:

1. **Đăng ký / OTP:** nhập số điện thoại → đọc mã OTP trong log server:
   ```bash
   docker compose -f docker-compose.cloudflared.yml logs api | grep -i otp
   ```
   (Khi nối SMS thật thì OTP sẽ về tin nhắn, không cần đọc log.)
2. **Tạo gia đình** → vào được màn hình chính.
3. **Upload ảnh thật:** vào Dòng thời gian → nút **+** → chọn ảnh → đăng. Ảnh được nén client (thumbnail 200px + full 1080px) rồi upload qua presigned URL.
4. **Xem lại ảnh:** ảnh hiển thị trong Timeline ⇒ link `/static/...` qua `PUBLIC_BASE_URL` hoạt động ⇒ **upload ảnh thật OK**.
5. **Đa thiết bị:** đăng nhập tài khoản đó trên máy khác → thấy lại gia đình + ảnh (nhờ `GET /families` khôi phục).
6. **Lịch & sự kiện:** thêm 1 sự kiện (giỗ Âm lịch, lặp hằng năm) → thấy trên lịch; thử **tìm kiếm "giỗ"**; mở chi tiết → thêm **việc cần làm** + **người mời**. Ngày lễ VN (Tết, Trung Thu…) tự xuất hiện.
7. **Nhắc giọng nói:** mở trang chủ → thẻ **"Lời nhắc hôm nay"** hiện văn bản; nếu đã bật TTS (mục 8) thì có nút **▶ Nghe đọc** phát audio.
8. **Web (nếu deploy):** mở `https://app.tenmien.com` trên trình duyệt → đăng nhập OTP → kiểm tra lịch (nút Âm/Dương, thêm sự kiện tự chuyển đổi ngày).
9. **Ảnh đại diện + BMI (web):** vào **Hồ sơ cá nhân** hoặc **Sức khỏe → BMI** → chạm avatar → chọn ảnh mới → ảnh cập nhật ngay (xác nhận thêm lần nữa link `/static/...` hoạt động cho ảnh nén ~400px). Chọn **ngày sinh** → tuổi tự hiện, tính BMI/TDEE không cần nhập tuổi tay.

Nếu các bước trên chạy → hệ thống đã sẵn sàng cho người dùng thật.

---

## 10. Vận hành

```bash
# Xem log
docker compose -f docker-compose.cloudflared.yml logs -f api

# Cập nhật code mới
git pull
docker compose -f docker-compose.cloudflared.yml up -d --build

# Backup database (chạy định kỳ — nên đặt cron)
docker compose -f docker-compose.cloudflared.yml exec mysql \
  mysqldump -u root -p"$MYSQL_ROOT_PASSWORD" golden_memories > backup_$(date +%F).sql

# Backup ảnh: sao lưu volume uploads/ (rsync sang ổ ngoài / NAS)
```

**Tự khởi động lại khi mất điện:** compose đã có `restart: unless-stopped`; Docker tự bật lại container khi server reboot. Đảm bảo dịch vụ Docker chạy lúc boot: `sudo systemctl enable docker`.

---

## 11. Khắc phục sự cố

| Triệu chứng | Nguyên nhân | Cách xử lý |
|---|---|---|
| `curl https://api.tenmien.com/health` lỗi **1033 / 502** | `cloudflared` chưa kết nối hoặc sai service URL | `docker compose logs cloudflared`; kiểm tra Public Hostname trỏ đúng `http://api:3000` |
| Ảnh upload xong nhưng **không hiển thị** | `PUBLIC_BASE_URL` sai (còn `localhost`/IP LAN) | Sửa `.env` thành `https://api.tenmien.com`, `up -d` lại |
| App **không gọi được API** (timeout) | `API_BASE_URL` trong `.env.production` sai, hoặc quên rebuild | Đúng `https://api.tenmien.com/v1`, build lại release |
| App gọi API nhưng **vẫn vào URL cũ** | APK debug cũ, hoặc cache build | `gradlew clean` rồi `assembleRelease` lại |
| `api` khởi động rồi **tắt ngay** | Sai mật khẩu DB / DB chưa sẵn sàng | `docker compose logs api`; kiểm tra `DB_*` khớp, chờ `mysql` healthy |
| OTP không tới | Đang ở `SMS_PROVIDER=console` | Đọc OTP trong log API; chỉ có SMS thật khi đổi sang `esms`/`twilio` + key |
| Người dùng **không cài được APK** | Android chặn nguồn lạ | Bật "Cài ứng dụng không xác định" cho trình duyệt/Zalo; hoặc phát hành qua Google Play |
| **Web** tải được nhưng gọi API lỗi | Quên set `VITE_API_BASE_URL` lúc build (còn `localhost`) | Set env rồi `npm run build` lại; deploy lại `dist` |
| **Web** vào route con bị 404 (F5) | Thiếu fallback SPA về `index.html` | Cloudflare Pages tự xử lý; nếu nginx thêm `try_files $uri /index.html;` |
| Thẻ lời nhắc **không có nút Nghe đọc** | `TTS_PROVIDER=none` hoặc API không tới được server TTS | Bật `TTS_PROVIDER=http`; sửa `TTS_HTTP_URL` (không dùng `127.0.0.1` từ trong container — xem mục 8) |

---

## 12. Tóm tắt nhanh (checklist)

- [ ] Cài Docker + Compose trên Ubuntu, đưa thư mục `server/` lên.
- [ ] Tạo Cloudflare Tunnel → lấy **token** + Public Hostname `api.tenmien.com → http://api:3000`.
- [ ] `server/.env`: đặt `PUBLIC_BASE_URL=https://api.tenmien.com`, `TUNNEL_TOKEN`, mật khẩu DB, `JWT_SECRET`, `STORAGE_PROVIDER=local`.
- [ ] `docker compose -f docker-compose.cloudflared.yml --env-file .env up -d --build` + `seed:prod` (1 lần).
- [ ] `curl https://api.tenmien.com/health` → 200.
- [ ] `.env.production` của app: `API_BASE_URL=https://api.tenmien.com/v1`.
- [ ] Tạo keystore + `gradlew assembleRelease` → phát APK.
- [ ] **(Web — chạy mặc định)** Đặt `WEB_API_BASE_URL=https://api.taido.fun/v1` trong `server/.env`; thêm Public Hostname `app.taido.fun → http://web:80`. Web tự lên cùng `docker compose up`.
- [ ] **(Tuỳ chọn)** Bật nhắc giọng nói: `--profile tts` + đặt `TTS_PROVIDER=http` & `TTS_HTTP_URL=http://tts:7788/v1/audio/speech` trong `server/.env`.
- [ ] **(Tuỳ chọn)** Bật đăng nhập Google: `GOOGLE_CLIENT_ID` trong `server/.env` + `VITE_GOOGLE_CLIENT_ID` khi build web (xem mục 3 & 7 — bản Docker cần sửa thêm `web/Dockerfile`).
- [ ] **(Tuỳ chọn)** Bật đăng nhập OTP qua email: đặt `EMAIL_PROVIDER=smtp` + `SMTP_*` + `WEB_BASE_URL` (domain web thật) trong `server/.env`. Để `console` thì mã/link chỉ in ra log (dev). Không cần build lại web (UI email luôn có sẵn).
- [ ] Smoke test trên 4G: OTP → tạo gia đình → **upload + xem ảnh thật** → thêm sự kiện Lịch → lời nhắc.

> Tài liệu liên quan: `Build.md` (build app), `README.md` (tổng quan & chạy), `taido/ChucNang.md` (danh sách chức năng), `supertonic/README.md` (server giọng nói), `CLAUDE.md` mục 8–9 (business rules + trạng thái dự án).
