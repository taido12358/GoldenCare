# Rule — Quy tắc thiết kế & code (Golden Memories)

Bộ quy tắc bắt buộc cho dự án. Đọc trước khi code UI hoặc thêm tính năng.
Mọi quy tắc ở đây **bổ sung** cho `CLAUDE.md` ở thư mục gốc (không thay thế).

## Mục lục

| File | Nội dung |
|---|---|
| [01-mau-sac-app.md](01-mau-sac-app.md) | Bảng màu & token màu **App di động (React Native)** — "Ấm Gia Đình" (cam đào/vàng đồng) |
| [02-mau-sac-web.md](02-mau-sac-web.md) | Bảng màu & token màu **Web (Tailwind)** — "Ấm Gia Đình" (cam đào/vàng đồng/sage) |
| [03-quy-tac-code.md](03-quy-tac-code.md) | Quy tắc TypeScript, React Native, Web (React+Tailwind), đặt tên, state, điều hướng |
| [04-components-ui.md](04-components-ui.md) | Component dùng chung & pattern UI cho cả 2 nền tảng |
| [05-ux-ong-ba.md](05-ux-ong-ba.md) | Luật UX bắt buộc cho chế độ Ông bà (elder) |

## Hai nền tảng — cùng nhận diện màu, khác token file (QUAN TRỌNG)

Dự án có **2 frontend tách biệt**, cùng chung 1 nhận diện màu "Ấm Gia Đình" nhưng **mỗi bên giữ token file riêng** — không copy hex/component thẳng giữa 2 module (xem [ADR-0005](../docs/decisions/ADR-0005-unified-warm-brand-identity.md)):

- **App di động (React Native)** — thư mục `src/`
  → Nhận diện "Ấm Gia Đình" (`primary #C2410C` — cam đào). Token tại `src/theme/colors.ts`.
- **Web (React + Vite + Tailwind)** — thư mục `web/`
  → Nhận diện "Ấm Gia Đình" (`primary #C2410C` cam đào + `secondary #A66A00` vàng đồng + `sage #2F6B44`). Token tại `web/tailwind.config.ts`.

> Lịch sử: quyết định ban đầu (2026-07-02, [ADR-0001](../docs/decisions/ADR-0001-two-frontend-brand-separation.md)) là tách 2 tông màu hoàn toàn (app xanh dương / web cam đào). App sau đó đã rebrand sang cùng tông với web; [ADR-0005](../docs/decisions/ADR-0005-unified-warm-brand-identity.md) ghi nhận quyết định hiện hành. Vẫn áp dụng: không tự ý đổi nhận diện của một trong hai nếu không có ADR mới.

## Nguyên tắc vàng (áp dụng mọi nơi)

1. **Luôn dùng token** — không hardcode mã hex / px màu trong component. Sửa màu = sửa file token, toàn app đổi theo.
2. **Không thêm thư viện UI native mới** cho app (linear-gradient, vector-icons, reanimated, svg) — sẽ buộc build native lại. Icon dùng emoji theo quy ước.
3. **Web không thêm dependency** trừ khi thật cần — giữ bundle gọn.
4. **Kiểm tra trước khi xong:** `npx tsc --noEmit` = 0 lỗi cho phần đang sửa; web chạy thêm `npm run build`.
