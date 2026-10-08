# Tình trạng Docker hoá — Golden Memories

> Review nhanh theo yêu cầu: đánh giá mức độ sẵn sàng chạy toàn bộ trên Docker, lưu ý TTS là ca đặc
> biệt. Ngày: 2026-08-22.

## 1. Bức tranh hiện tại

| Service | Docker hoá? | Cách | Ghi chú |
|---|---|---|---|
| MySQL | ✅ | image chính thức `mysql:8.0` | Có healthcheck, volume bền `mysql_data` |
| API (`server/`) | ✅ | `server/Dockerfile` (multi-stage) + `docker-entrypoint.sh` tự chạy migrate rồi start | Volume bền `uploads_data` cho ảnh/audio |
| Web (`web/`) | ✅ | `web/Dockerfile` (multi-stage) build Vite → nginx | Build-arg `VITE_API_BASE_URL` (thiếu `VITE_GOOGLE_CLIENT_ID`, xem mục 3) |
| Cloudflare Tunnel | ✅ | image chính thức `cloudflare/cloudflared` | Không expose port ra ngoài — chỉ gọi nội bộ `http://api:3000` |
| **TTS (`supertonic/`)** | ⚠️ **Cố tình khác** | Không có `Dockerfile` riêng — dùng image nền `node:20-bookworm-slim` + **bind-mount** 2 thư mục, sau **Compose profile `tts`** (không tự chạy) | Xem đánh giá riêng ở mục 2 |
| DB dev nhanh (`db/`) | ✅ (chỉ dev) | `db/docker-compose.yml` riêng, không liên quan stack production | Tách biệt hợp lý, không cần gộp |

Tất cả nằm trong **1 file compose duy nhất** `server/docker-compose.cloudflared.yml` (đúng rule "không tạo file compose song song" trong `rules/docker/README.md`) — đây là điểm cộng, không có cấu hình Docker trùng lặp/xung đột ở đâu khác.

## 2. Vì sao TTS "đặc biệt" — và điều đó có hợp lý không?

**Hợp lý — đây là thiết kế có chủ đích, không phải thiếu sót:**

1. **`onnxruntime-node` có native binding theo nền tảng/kiến trúc.** Nếu bake `npm install` vào
   image lúc build trên máy dev (Windows) rồi chạy trên mini PC (Linux/ARM hoặc x86 khác), binding
   sẽ không chạy được. Cách hiện tại (bind-mount + yêu cầu chạy `npm install` **trên chính Linux
   đích**) né được vấn đề này mà không cần multi-arch build phức tạp.
2. **Engine gốc (~400MB, gồm model ONNX) nằm ở repo NGOÀI `GoldenCare/`** (`../../supertonic` so
   với `server/`) — không track trong git repo này, không bake vào image. Hợp lý cho kích thước
   image, nhưng đổi lại: server đích phải tự có sẵn repo đó + tự `npm install`, không phải chỉ
   `git clone` + `docker compose up` là xong như 4 service kia.
3. **Đứng sau Compose profile `tts`** — không tự chạy cùng stack mặc định, đúng tinh thần "tuỳ
   chọn, tốn RAM/CPU" đã ghi trong tài liệu.
4. Tài liệu (`taido/deploy/huongdandeploy.md` mục 8) đã mô tả **cả 2 đường**: chạy trong Docker
   (Cách A, bind-mount) hoặc chạy thẳng trên host (Cách B) — không ép buộc phải Docker hoá TTS.

**Kết luận:** giữ nguyên cách làm hiện tại khi "để toàn bộ chạy Docker" — *không* nên cố bake TTS
thành 1 image độc lập tự chứa trừ khi sẵn sàng đánh đổi: build multi-stage TRÊN kiến trúc đích
(không cross-build từ Windows), image nặng thêm (~400MB–1GB+ vì model), và phải rebuild image mỗi
lần đổi model/version thay vì chỉ `git pull` trong bind-mount. Nếu sau này thực sự muốn đổi hướng
này, nên ghi 1 ADR mới (giống ADR-0003) trước khi làm, vì đây là đánh đổi kiến trúc thật, không phải
chi tiết vặt.

## 3. Vấn đề cụ thể phát hiện được (đã sửa 2 mục nhỏ, còn lại liệt kê để bạn quyết định)

| # | Vấn đề | Mức độ | Trạng thái |
|---|---|---|---|
| 1 | `server/.env` (dev, đang chạy máy bạn) có `TTS_HTTP_URL=http://127.0.0.1:7788/...` — chỉ đúng khi `api` và `supertonic` chạy **cùng máy, cùng network** (dev hoặc PM2 non-Docker). Khi chuyển `api` vào container mà `tts` cũng chạy Docker (`--profile tts`), **phải đổi thành `http://tts:7788/...`** (tên service trong compose); nếu `api` chạy Docker còn `tts` chạy thẳng trên host thì dùng IP gateway Docker (`172.17.0.1`) hoặc IP LAN — đã có ghi chú đúng trong `huongdandeploy.md` mục 8 Cách B, chỉ là dễ quên khi chuyển môi trường. | 🟡 | Chưa sửa — cần bạn tự đổi `.env` đúng lúc chuyển sang Docker thật, tôi không tự đổi vì không biết bạn sẽ chọn Cách A hay B |
| 2 | Tài liệu deploy liệt kê cứng danh sách migration tới `006_email_otp` — thực tế đã có tới `012` (bao gồm migration bảo mật vừa thêm) → dễ gây hiểu lầm "chỉ chạy 6 file". | 🟢 | ✅ Đã sửa — đổi thành mô tả chung "chạy toàn bộ file trong `server/migrations/`" để không lệch nữa mỗi khi thêm migration |
| 3 | `.env.production.example` chưa có `CORS_ALLOWED_ORIGINS` (biến mới thêm ở đợt vá bảo mật trước) | 🟢 | ✅ Đã thêm vào template |
| 4 | `web/Dockerfile` thiếu build-arg `VITE_GOOGLE_CLIENT_ID` — đã tự ghi chú trong `huongdandeploy.md` mục 7 nhưng chưa fix code | 🟡 | Chưa sửa — chỉ cần khi bạn thật sự bật đăng nhập Google trên bản Docker; nói tôi làm nếu cần |
| 5 | `server/Dockerfile` chạy container ở quyền root (không có `USER` non-root) | 🟢 | Chưa sửa — hardening nhẹ, không khẩn |
| 6 | Chỉ `mysql` có `healthcheck`; `api`/`web`/`cloudflared`/`tts` không có — `depends_on` chỉ đảm bảo thứ tự khởi động, không đảm bảo đã sẵn sàng. Rủi ro thấp vì: `api` tự retry chờ MySQL (đã có trong `docker-entrypoint.sh`), `cloudflared`/nginx tự retry kết nối khi service đích chưa lên kịp. | 🟢 | Chưa sửa — chấp nhận được ở quy mô hiện tại |
| 7 | Service `tts` không giới hạn CPU/RAM (`deploy.resources.limits`) — model ONNX có thể ăn nhiều RAM lúc tổng hợp, trên mini PC dùng chung tài nguyên với `mysql`/`api` có thể ảnh hưởng lẫn nhau nếu chạy đồng thời tải cao. | 🟡 | Chưa sửa — nên thêm giới hạn nếu thấy mini PC yếu đi khi bật TTS |
| 8 | Chưa xác nhận thực tế đã deploy trên mini PC hay chưa (theo `tasks/state/current-state.md`, mục "Deploy thật lên mini PC — cấu hình xong, cần xác minh thực tế đang chạy hay chưa") | ℹ️ | Ngoài phạm vi review code — bạn xác nhận giúp nếu đã lên thật |

## 4. Tóm lại

Hạ tầng Docker cho 4 service chính (mysql/api/web/cloudflared) đã **sẵn sàng, gọn, đúng 1 nguồn sự
thật duy nhất** (không có compose/Dockerfile trùng lặp). Cách xử lý TTS "khác biệt" hiện tại (bind-
mount + profile, không bake vào image) là **lựa chọn đúng** cho ràng buộc kỹ thuật thật (native
ONNX binding + không muốn bake model 400MB) — nên giữ nguyên hướng này khi hoàn thiện phần còn lại,
chỉ cần nhớ đổi `TTS_HTTP_URL` đúng theo môi trường lúc chuyển hẳn sang Docker (mục 3, dòng 1).
