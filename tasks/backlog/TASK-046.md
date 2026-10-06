# TASK-046

## Title

Tích hợp cây ↔ lịch ↔ kỷ niệm: ngày giỗ/sinh nhật tự động (âm lịch), gắn kỷ niệm với người, dòng thời gian từng người

## Goal

Cây không đứng riêng: ngày giỗ của người đã mất (âm lịch) và sinh nhật của người sống tự vào Lịch, kỷ niệm/ảnh gắn được vào người, và hồ sơ mỗi người có dòng thời gian của họ.

## Scope

- Giỗ/sinh nhật: khi người có `death_lunar_*` (hoặc `death_date`) → tạo/cập nhật sự kiện `death_anniversary` lặp âm lịch hằng năm (`lunar_yearly`) trong `calendar_events`, gắn `person_id` (thêm cột `calendar_events.person_id` NULL, FK `ON DELETE SET NULL`); người sống có ngày sinh → sinh nhật (`birthday`, lặp dương/âm theo lựa chọn). Phạm vi `group` (cả họ thấy) hay `family` (riêng nhánh) theo cấu hình. Sửa/xoá người → đồng bộ sự kiện; **không tạo trùng** với sự kiện giỗ người dùng đã tự nhập tay (phát hiện theo tên + ngày, hỏi gộp).
- Kỷ niệm ↔ người: bảng `memory_persons(memory_id, person_id)`; chọn người khi tạo/sửa kỷ niệm (`CreateMemoryPage`, `MemoryEditCard`); lọc Dòng thời gian theo người; chỉ gắn người cùng dòng họ với kỷ niệm. Hiển thị thẻ người trên `MemoryDetailPage`.
- Hồ sơ người: tab "Kỷ niệm" (ảnh/kỷ niệm có người này), "Sự kiện" (giỗ/sinh nhật/sự kiện đã gắn), "Lời chúc" (nếu là tài khoản liên kết, chỉ của chính họ).
- Gợi ý nhắc: trang Hôm nay/Trang chủ hiển thị "Sắp đến giỗ <tên> (còn n ngày — mùng x tháng y âm lịch)" từ dữ liệu cây (tái dùng widget sự kiện sắp tới).
- Migration `045_family_tree_links.sql` (idempotent, thử trên MySQL tạm).

## Dependencies

**Chặn bởi** TASK-039, 044. Dùng `server/src/utils/lunarCalendar.ts`, `server/src/utils/recurrence.ts`, `server/src/routes/calendar.ts`, `server/src/routes/memory.ts`.

## Affected Modules

`server/migrations/045_family_tree_links.sql`, `server/src/services/familyTree/calendarSync.ts`, `server/src/routes/memory.ts`, `server/src/routes/calendar.ts`, `web/src/pages/timeline/CreateMemoryPage.tsx`, `MemoryDetailPage.tsx`, `web/src/components/MemoryEditCard.tsx`, `web/src/pages/family/PersonProfilePage.tsx`.

## Acceptance Criteria

- Đặt ngày mất âm lịch 15/7 (có/không nhuận) → sự kiện giỗ xuất hiện đúng ngày dương mỗi năm trong ≥ 5 năm tới (đối chiếu bảng lịch âm); sửa ngày → sự kiện cập nhật, không nhân đôi.
- Không đồng bộ sự kiện cho người đã xoá mềm; khôi phục → đồng bộ lại.
- Gắn người vào kỷ niệm của dòng họ khác bị chặn (A-vs-B); lọc theo người cho kết quả đúng.
- Sự kiện riêng tư của người dùng không bị lộ qua hồ sơ người.

## Testing

Test đồng bộ lịch (mock DB + so với `lunarCalendar` đã có test), MySQL tạm cho migration + truy vấn lọc theo người; chạy thật trên trình duyệt.

## Documentation

OpenAPI; `docs/project/family-tree-plan.md`; `docs/project/requirements.md` mục lịch/kỷ niệm.

## Status

IMPLEMENTED (2026-10-06) — migration 045, đồng bộ giỗ/sinh nhật (calendarSync), kỷ niệm ↔ người (memoryPersons), tab Kỷ niệm/Sự kiện trên hồ sơ, lọc dòng thời gian theo người; kiểm thử đầu-cuối trên MySQL tạm + trình duyệt thật. Chưa làm: hỏi gộp khi trùng sự kiện nhập tay (hiện bỏ qua không tạo trùng)
