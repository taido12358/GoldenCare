# Documentation Rules — Không trùng lặp

Mỗi loại thông tin có **một nơi chính** (source of truth). Nếu cần tham chiếu, link tới nguồn — không copy lại nội dung:

| Loại | Nguồn chính |
|---|---|
| Rules | `rules/` |
| Màu sắc/UX chi tiết | `Rule/` (thư mục gốc, có trước hệ thống này) |
| Architecture | `docs/architecture/` |
| Architecture Decisions | `docs/decisions/` |
| API | route thật `server/src/routes/` (spec chính thức: PLANNED) |
| Database | `db/README.md` + `server/migrations/` |
| Danh sách chức năng đã code | `taido/ChucNang.md` |
| Hướng dẫn deploy | `taido/deploy/` |
| Tasks | `tasks/` |
| Current State | `tasks/state/` |
| Progress | `logs/progress/` |
| AI Sessions | `logs/ai-agent/` |
| Báo cáo tổng hợp cho chủ dự án (trạng thái tính năng, bug list, số liệu kỹ thuật) | `D:\taido\outcome2\` (+ bản chép `taido/outcome2/`) — quy tắc cập nhật: [`outcome-reports.md`](outcome-reports.md) |

Ví dụ **sai**: chép lại bảng màu web vào `CLAUDE.md` lẫn `rules/frontend-web/design-tokens.md` lẫn `docs/architecture/overview.md`.
Ví dụ **đúng**: cả 3 chỗ đều link tới `Rule/02-mau-sac-web.md`.

Khi phát hiện một file trong `CLAUDE.md` chứa nội dung dài (rule, architecture, progress, task detail) — chuyển nội dung đó sang file chuyên trách, thay bằng đường dẫn.
