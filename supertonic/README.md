# Supertonic TTS Server — Golden Memories

Server tổng hợp giọng nói tiếng Việt cho tính năng **Nhắc bằng giọng nói** (Commad.md #8).
Backend GoldenCare gọi sang server này để tạo file WAV, lưu vào `server/uploads` và phát trên web.

## Cách hoạt động
- Tái sử dụng engine + model ONNX trong repo Supertonic gốc (`../../supertonic`) — **không sao chép** ~400MB.
- `server.mjs` nạp `nodejs/helper.js` của repo gốc; Node tự dùng `node_modules` của repo đó.

## Yêu cầu (một lần)
Đảm bảo bản Node của Supertonic đã cài phụ thuộc và có model:
```bash
cd ../../supertonic/nodejs && npm install      # onnxruntime-node, fft.js, js-yaml
# Model ONNX phải có trong ../../supertonic/assets/onnx (đã có sẵn nếu repo dùng Git LFS đã pull)
```

## Chạy server
```bash
cd GoldenCare/supertonic
node server.mjs            # nghe http://127.0.0.1:7788  (nạp model mất ~10–30s)
```
Kiểm tra:
```bash
curl http://127.0.0.1:7788/health
curl -X POST http://127.0.0.1:7788/v1/audio/speech \
  -H "Content-Type: application/json" \
  -d "{\"input\":\"Hôm nay là ngày giỗ ông.\",\"voice\":\"M1\",\"language\":\"vi\"}" \
  --output test.wav
```

## Nối với backend GoldenCare
Trong `GoldenCare/server/.env`:
```
TTS_PROVIDER=http
TTS_HTTP_URL=http://127.0.0.1:7788/v1/audio/speech
TTS_VOICE=M1
TTS_LANG=vi
```
Khởi động lại `server` (`npm run dev`). Khi đó:
- Thẻ "Lời nhắc hôm nay" trên web/app sẽ có nút **▶ Nghe đọc** (audio do Supertonic tạo, phục vụ qua `/static`).
- Cron 08:00 mỗi sáng tự dựng sẵn audio cho từng gia đình.

Nếu không bật (`TTS_PROVIDER=none`), tính năng vẫn chạy nhưng chỉ hiện **văn bản** lời nhắc.

## Biến môi trường (đều có mặc định)
| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `SUPERTONIC_DIR` | `../../supertonic` | Thư mục repo Supertonic gốc |
| `TTS_PORT` | `7788` | Cổng |
| `TTS_HOST` | `127.0.0.1` | Host |
| `TTS_VOICE` | `M1` | Giọng (M1–M5, F1–F5) |
| `TTS_TOTAL_STEP` | `8` | Số bước khử nhiễu (cao = hay hơn, chậm hơn) |
| `TTS_SPEED` | `1.05` | Tốc độ đọc |
