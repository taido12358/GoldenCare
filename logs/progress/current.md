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
- **Tìm lỗi + nâng cấp `web/` (2026-09-11)**: sửa cấu hình ESLint sai của `web/` (kế thừa nhầm config app di động), ngừng track `web/dist/`, sửa lỗi lệch ngày 0h-7h giờ VN ở 4 chỗ tính "hôm nay" (`toISOString()` quy đổi UTC), thêm animation count-up/progress-ring ở dashboard Quản trị. Chi tiết: [`../ai-agent/sessions/2026/09/2026-09-11-session-003.md`](../ai-agent/sessions/2026/09/2026-09-11-session-003.md).
- **Tìm lỗi mở rộng sang app di động + server (2026-09-11)**: 7 bug thật — cùng lỗi lệch ngày UTC ở app (`CreateMemoryScreen`), dung lượng mặc định không nhất quán giữa 2 API gia đình, bước chân không cập nhật UI, dữ liệu widget không xoá khi đăng xuất, animation đóng ảnh bị kẹt, **Ông bà tự tạo gia đình có thể thấy thông báo thanh toán/dung lượng** (vi phạm rule bất biến #2, đã sửa), thiếu rollback khi API lỗi ở màn chi tiết sự kiện, UI chết ở màn sự kiện sắp tới (không bấm được, nút xoá không chạm tới). Phát hiện thêm: màn "Thiết lập cho Ông Bà" là mockup chưa hoạt động — đã ghi vào [`../../tasks/state/current-state.md`](../../tasks/state/current-state.md) mục Scaffolded, chưa tạo task riêng. Đang ở branch `feature/ui-redesign-figma-goldencare`, **chưa merge `master`**. Chi tiết: [`../ai-agent/sessions/2026/09/2026-09-11-session-004.md`](../ai-agent/sessions/2026/09/2026-09-11-session-004.md).

## In Progress

- Native step counter Android (bước chân từ cảm biến thật) — xem [`../../tasks/active/current-task.md`](../../tasks/active/current-task.md). Code đã viết và **đã commit**, **chưa build/test trên thiết bị thật**.

## Blocked

Không có — xem [`../../tasks/state/blockers.md`](../../tasks/state/blockers.md) cho việc đang chờ người dùng (không phải blocker cứng).

## Next

1. Build + test native step counter trên thiết bị/emulator thật, commit khi verified.
2. Widget màn hình chính (native module).
3. Push notification thật.
4. **Mô hình gia đình 2 cấp** (Dòng họ → Gia đình nhỏ, theo góp ý giảng viên hướng dẫn đồ án) — cả 4 task `TASK-013`→`TASK-016` đã IMPLEMENTED (2026-09-22), chưa VERIFIED (không có MySQL/emulator/trình duyệt thật trong môi trường làm việc lúc code). Việc còn lại: chạy `npm run migrate` thật (kể cả bản sao DB production), test tay API, verify UI web/mobile. Xem [`../../docs/project/family-hierarchy-plan.md`](../../docs/project/family-hierarchy-plan.md), [ADR-0011](../../docs/decisions/ADR-0011-mo-hinh-gia-dinh-2-cap.md), task `TASK-013`→`TASK-016` ở `tasks/backlog/`.
