# web/src/card

Trang thiệp chúc mừng — tách biệt hoàn toàn với app chính.

## Điểm vào

`web/src/card/main.tsx` — entry point riêng (Vite config multi-page).

Thiệp được truy cập qua subdomain: `card.goldenmemories.vn/<card-id>`

## Files chính

| File | Mô tả |
|------|-------|
| `CardApp.tsx` | Root component của thiệp app |
| `CardShell.tsx` | Shell layout thiệp (animation, envelope) |
| `templates.ts` | Danh sách template thiệp có sẵn |
| `scene/` | Components 3D scene (envelope, card mở) |
| `pages/` | Preview và share pages |
| `card.css` | Styles đặc thù cho thiệp (animation) |

## Tính năng

- Hiệu ứng mở thiệp (envelope flip + card reveal)
- Nhạc nền (Music_loop.webm)
- Responsive cho cả mobile và desktop
- Share qua link, không cần đăng nhập để xem

## Xem [ADR-0007](../../docs/decisions/ADR-0007-web-figma-redesign.md)

Quyết định về việc tách thiệp thành trang React riêng.
