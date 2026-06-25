# Rule — Quy tắc thiết kế & code (Golden Memories / GoldenCare)

Bộ quy tắc bắt buộc cho dự án. Đọc trước khi code UI hoặc thêm tính năng.
Mọi quy tắc ở đây **bổ sung** cho `CLAUDE.md` ở thư mục gốc (không thay thế).

## Mục lục

| File | Nội dung |
|---|---|
| [01-mau-sac.md](01-mau-sac.md) | Bảng màu & token màu cho **App (RN)** và **Web** — dùng màu thế nào, cấm gì |
| [02-quy-tac-code.md](02-quy-tac-code.md) | Quy tắc TypeScript, React Native, Web (React+Tailwind), đặt tên, state, điều hướng |
| [03-components-ui.md](03-components-ui.md) | Component dùng chung & pattern UI cho cả 2 nền tảng |
| [04-ux-ong-ba.md](04-ux-ong-ba.md) | Luật UX bắt buộc cho chế độ Ông bà (elder) |

## Hai nền tảng — hai nhận diện màu (QUAN TRỌNG)

Dự án có **2 frontend tách biệt**, mỗi cái có hệ màu riêng — **không trộn lẫn**:

- **App di động (React Native)** — thư mục `src/`
  → Nhận diện **XANH dương** (`primary #2563EB`). Token tại `src/theme/`.
- **Web (React + Vite + Tailwind)** — thư mục `web/`
  → Nhận diện **TEAL + VÀNG gold** (`primary #0d9488`, `secondary #d97706`). Token tại `web/tailwind.config.ts`.

> Quyết định đã chốt với người dùng: **App giữ tông xanh, Web giữ tông teal/gold.** Không tự ý đổi nhận diện của một trong hai.

## Nguyên tắc vàng (áp dụng mọi nơi)

1. **Luôn dùng token** — không hardcode mã hex / px màu trong component. Sửa màu = sửa file token, toàn app đổi theo.
2. **Không thêm thư viện UI native mới** cho app (linear-gradient, vector-icons, reanimated, svg) — sẽ buộc build native lại. Icon dùng emoji theo quy ước.
3. **Web không thêm dependency** trừ khi thật cần — giữ bundle gọn.
4. **Kiểm tra trước khi xong:** `npx tsc --noEmit` = 0 lỗi cho phần đang sửa; web chạy thêm `npm run build`.
