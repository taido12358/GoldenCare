# Architecture Rules

## Ranh giới module (thay cho "service boundaries")

Golden Memories là **1 repo, 4 module**, không phải microservices:

| Module | Thư mục | Được phép phụ thuộc vào |
|---|---|---|
| App di động | `src/` | `server/` qua HTTP (axios), không import trực tiếp code `web/` |
| Web app | `web/` | `server/` qua HTTP (axios), không import trực tiếp code `src/` |
| Backend API | `server/` | MySQL, R2/local storage, SMS/Email/Payment provider — không phụ thuộc ngược vào `src/`/`web/` |
| TTS server | `supertonic/` | Độc lập, gọi từ `server/` cron 08:00 |

**Luật cứng:** `src/` và `web/` **không được** import chéo code của nhau, không dùng chung theme/token màu (xem [`../frontend-mobile/design-tokens.md`](../frontend-mobile/design-tokens.md) và [`../frontend-web/design-tokens.md`](../frontend-web/design-tokens.md)). Lý do: hai nhận diện màu tách biệt đã chốt với người dùng — xem [ADR-0001](../../docs/decisions/ADR-0001-two-frontend-brand-separation.md).

## Dependency rules

- Cả `src/` và `web/` gọi backend qua lớp `services/*.ts` (axios) — không gọi `fetch()` thẳng URL trong component/screen.
- `server/` tổ chức theo `routes/` mỏng gọi `services/` — logic nghiệp vụ nằm ở `services/`, không nằm trong route handler.

## Scalability / Resilience

Chưa có yêu cầu scale ngang chính thức (dự án ở giai đoạn foundation, xem [current-state.md](../../tasks/state/current-state.md)). Khi cần, quyết định phải ghi thành ADR mới tại `docs/decisions/`, không sửa ngầm ở đây.
