# Hướng dẫn triển khai THẬT — Golden Memories (GoldenCare)

> Mục tiêu: đưa app chạy thật, **upload được ảnh thật**, cho **người dùng thật** dùng được trên điện thoại của họ ở bất cứ đâu (không cần chung mạng LAN).
>
> Hạ tầng của bạn: **tên miền riêng** + **server Ubuntu trong mạng LAN** + tài khoản **Cloudflare**.
> → Dùng **Cloudflare Tunnel**: không cần mở cổng router, không cần IP tĩnh, chạy được cả khi nhà mạng dùng CGNAT, có sẵn HTTPS.

Trong tài liệu này, thay các giá trị mẫu sau bằng của bạn:
- `api.tenmien.com` → subdomain API thật của bạn (ví dụ `api.goldenmemories.vn`).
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

## 2. Tạo Cloudflare Tunnel

Có 2 cách. **Cách A (Dashboard)** dễ nhất, khuyến nghị.

### Cách A — Tạo tunnel qua Cloudflare Zero Trust Dashboard

1. Vào **Cloudflare Dashboard → Zero Trust → Networks → Tunnels → Create a tunnel**.
2. Chọn loại **Cloudflared**, đặt tên (ví dụ `goldencare`), bấm **Save**.
3. Màn hình hiện **Tunnel token** dạng `eyJ...` rất dài → **copy lại**, sẽ dán vào `.env` ở bước 3.
4. Sang tab **Public Hostname → Add a public hostname**:
   - **Subdomain:** `api`
   - **Domain:** chọn `tenmien.com` (tên miền của bạn đã đưa vào Cloudflare)
   - **Path:** để trống
   - **Service Type:** `HTTP`
   - **URL:** `api:3000`  ← tên service `api` trong docker compose, cổng 3000
5. Bấm **Save hostname**.

> Vì `cloudflared` chạy chung mạng Docker với `api`, nó gọi thẳng `http://api:3000` — không cần expose cổng ra ngoài.

### Cách B — Tạo tunnel bằng CLI (tuỳ chọn)

```bash
cloudflared tunnel login
cloudflared tunnel create goldencare
cloudflared tunnel route dns goldencare api.tenmien.com
# Lấy token để dùng cho Docker:
cloudflared tunnel token goldencare
```

Dù dùng cách nào, kết quả cần có là: **một Tunnel token** + **public hostname `api.tenmien.com` trỏ vào `http://api:3000`**.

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
JWT_REFRESH_SECRET=<chuoi-ngau-nhien-dai-khac>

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
```

Sinh secret ngẫu nhiên nhanh:

```bash
openssl rand -hex 32   # chạy vài lần, lấy cho JWT_SECRET, JWT_REFRESH_SECRET, mật khẩu DB
```

> Gợi ý nâng cấp sau này: muốn ảnh có CDN + độ bền cao → đổi sang **Cloudflare R2** bằng cách set `STORAGE_PROVIDER=r2` cộng các biến `R2_*`. **Chỉ đổi `.env`, không phải sửa code.** Giai đoạn đầu cứ dùng `local` cho đơn giản.

---

## 4. Khởi chạy server

```bash
cd ~/goldencare/server

docker compose -f docker-compose.cloudflared.yml --env-file .env up -d --build
```

Lệnh này dựng 3 container: `mysql`, `api`, `cloudflared`. `docker-entrypoint.sh` tự chạy **migrate** khi `api` khởi động (tạo DB + bảng).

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
curl -i https://api.tenmien.com/v1/health
```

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

## 7. Nghiệm thu luồng thật (smoke test)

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

Nếu cả 5 bước chạy → hệ thống đã sẵn sàng cho người dùng thật.

---

## 8. Vận hành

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

## 9. Khắc phục sự cố

| Triệu chứng | Nguyên nhân | Cách xử lý |
|---|---|---|
| `curl https://api.tenmien.com/v1/health` lỗi **1033 / 502** | `cloudflared` chưa kết nối hoặc sai service URL | `docker compose logs cloudflared`; kiểm tra Public Hostname trỏ đúng `http://api:3000` |
| Ảnh upload xong nhưng **không hiển thị** | `PUBLIC_BASE_URL` sai (còn `localhost`/IP LAN) | Sửa `.env` thành `https://api.tenmien.com`, `up -d` lại |
| App **không gọi được API** (timeout) | `API_BASE_URL` trong `.env.production` sai, hoặc quên rebuild | Đúng `https://api.tenmien.com/v1`, build lại release |
| App gọi API nhưng **vẫn vào URL cũ** | APK debug cũ, hoặc cache build | `gradlew clean` rồi `assembleRelease` lại |
| `api` khởi động rồi **tắt ngay** | Sai mật khẩu DB / DB chưa sẵn sàng | `docker compose logs api`; kiểm tra `DB_*` khớp, chờ `mysql` healthy |
| OTP không tới | Đang ở `SMS_PROVIDER=console` | Đọc OTP trong log API; chỉ có SMS thật khi đổi sang `esms`/`twilio` + key |
| Người dùng **không cài được APK** | Android chặn nguồn lạ | Bật "Cài ứng dụng không xác định" cho trình duyệt/Zalo; hoặc phát hành qua Google Play |

---

## 10. Tóm tắt nhanh (checklist)

- [ ] Cài Docker + Compose trên Ubuntu, đưa thư mục `server/` lên.
- [ ] Tạo Cloudflare Tunnel → lấy **token** + Public Hostname `api.tenmien.com → http://api:3000`.
- [ ] `server/.env`: đặt `PUBLIC_BASE_URL=https://api.tenmien.com`, `TUNNEL_TOKEN`, mật khẩu DB, `JWT_SECRET`, `STORAGE_PROVIDER=local`.
- [ ] `docker compose -f docker-compose.cloudflared.yml --env-file .env up -d --build` + `seed:prod` (1 lần).
- [ ] `curl https://api.tenmien.com/v1/health` → 200.
- [ ] `.env.production` của app: `API_BASE_URL=https://api.tenmien.com/v1`.
- [ ] Tạo keystore + `gradlew assembleRelease` → phát APK.
- [ ] Smoke test trên 4G: OTP → tạo gia đình → **upload + xem ảnh thật**.

> Tài liệu liên quan: `Build.md` (build app), `CLAUDE.md` mục 8–9 (business rules + trạng thái dự án).
