# Current Progress

## Phase

FEATURE_DEVELOPMENT — chi tiết: [`../../tasks/state/current-phase.md`](../../tasks/state/current-phase.md)

## Completed

- Nền tảng monorepo, auth đầy đủ, upload ảnh thật, Timeline/Calendar/Greetings/Health (nhập tay)/Subscription/Settings/chế độ Ông bà.
- Web redesign "Ấm Gia Đình" hoàn chỉnh.
- OCR đơn thuốc trên máy (ML Kit).
- Cấu hình hạ tầng deploy mini PC + Cloudflare Tunnel.
- **Hệ thống tài liệu AI-agent này** (`CLAUDE.md` index-only + `rules/` + `docs/` + `tasks/` + `logs/`) — khởi tạo 2026-08-22.
- **Review toàn dự án + vá lỗi (2026-09-05)**: 2 lỗi bảo mật backend (IDOR, JWT fallback), bug ảnh giả ở lời chúc, ADR-0005 (hợp nhất màu 2 frontend) + đồng bộ tài liệu, logger wrapper backend, dọn hardcode màu, token hoá gradient web, thêm test mobile, viết OpenAPI spec. Đã merge `master`. Chi tiết: [`../ai-agent/sessions/2026/09/2026-09-05-session-002.md`](../ai-agent/sessions/2026/09/2026-09-05-session-002.md).
- **Tìm lỗi + nâng cấp `web/` (2026-09-11)**: sửa cấu hình ESLint sai của `web/` (kế thừa nhầm config app di động), ngừng track `web/dist/`, sửa lỗi lệch ngày 0h-7h giờ VN ở 4 chỗ tính "hôm nay" (`toISOString()` quy đổi UTC), thêm animation count-up/progress-ring ở dashboard Quản trị. Đang ở branch `feature/ui-redesign-figma-goldencare`, **chưa merge `master`**. Chi tiết: [`../ai-agent/sessions/2026/09/2026-09-11-session-003.md`](../ai-agent/sessions/2026/09/2026-09-11-session-003.md).

## In Progress

- Native step counter Android (bước chân từ cảm biến thật) — xem [`../../tasks/active/current-task.md`](../../tasks/active/current-task.md). Code đã viết và **đã commit**, **chưa build/test trên thiết bị thật**.

## Blocked

Không có — xem [`../../tasks/state/blockers.md`](../../tasks/state/blockers.md) cho việc đang chờ người dùng (không phải blocker cứng).

## Next

1. Build + test native step counter trên thiết bị/emulator thật, commit khi verified.
2. Widget màn hình chính (native module).
3. Push notification thật.
