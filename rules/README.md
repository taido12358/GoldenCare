# Rules Index

Bộ quy tắc bắt buộc khi code trong project Golden Memories. Đọc mục liên quan tới phần code đang sửa trước khi bắt đầu — không cần đọc hết mọi rule mỗi lần.

Rule chi tiết về màu sắc & UX vẫn giữ nguyên tại [`../Rule/`](../Rule/README.md) (thư mục đã có từ trước) — các file dưới đây **trỏ tới** đó thay vì chép lại, tránh trùng lặp nguồn.

## Mục lục

| Nhóm | File |
|---|---|
| Architecture | [architecture/README.md](architecture/README.md) |
| Backend | [backend/README.md](backend/README.md) |
| Frontend di động | [frontend-mobile/README.md](frontend-mobile/README.md) |
| Frontend web | [frontend-web/README.md](frontend-web/README.md) |
| Database | [database/README.md](database/README.md) |
| API | [api/README.md](api/README.md) |
| Testing | [testing/README.md](testing/README.md) |
| Security | [security/README.md](security/README.md) |
| Docker | [docker/README.md](docker/README.md) |
| DevOps | [devops/README.md](devops/README.md) |
| AI Agent | [ai-agent/README.md](ai-agent/README.md) |

## Ghi chú phạm vi

Project này là **monorepo 2 frontend + 1 backend monolith** (không phải microservices) — xem [`../docs/architecture/overview.md`](../docs/architecture/overview.md). Vì vậy repo này **không có** `rules/microservices/`, `rules/events/`, `rules/kubernetes/` — những nhóm rule đó chỉ áp dụng khi kiến trúc thực sự chuyển sang microservices/event-driven/K8s trong tương lai.
