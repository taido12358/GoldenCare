# TASK-031

## Title

Web: hiện tiến độ "đang tải X/Y ảnh" khi tải nhiều ảnh lên kỷ niệm

## Goal

Theo khuyến nghị "Trust & Reliability" của ChatGPT (Giai đoạn E, mục "Upload ảnh có progress + trạng thái thành công/thất bại"): `MemoryDetailPage.tsx` trước đây chỉ có 1 spinner boolean (`uploading`) khi tải nhiều ảnh — người dùng không biết đang tải ảnh thứ mấy/còn bao nhiêu, đặc biệt khó chịu khi mạng chậm và tải nhiều ảnh cùng lúc (upload tuần tự từng ảnh, không phải song song).

## Scope

- `web/src/pages/timeline/MemoryDetailPage.tsx`: thêm state `uploadProgress: {current, total} | null`, cập nhật sau mỗi ảnh xử lý xong (thành công hoặc lỗi) trong `handleUpload`. Hiện dòng chữ "Đang tải X/Y ảnh..." cạnh nút "Tải ảnh lên" khi đang tải.
- Không đổi logic upload/lỗi đã có (mỗi ảnh vẫn xử lý độc lập, toast tổng kết cuối vẫn giữ nguyên) — chỉ thêm phần hiển thị tiến độ.

## Dependencies

Không phụ thuộc task nào. Không đổi API/backend.

## Affected Modules

`web/src/pages/timeline/MemoryDetailPage.tsx`.

## Acceptance Criteria

- Chọn nhiều ảnh (≥2) để tải lên → thấy "Đang tải 1/N ảnh...", "Đang tải 2/N ảnh..." cập nhật theo từng ảnh, biến mất khi xong.
- Không đổi hành vi toast thành công/lỗi cuối cùng đã có.
- `npx tsc --noEmit`, `npm run build`, `npm run lint` sạch.

## Testing

Verify qua Chrome trên production — tải thử ≥2 ảnh vào 1 kỷ niệm thật, quan sát dòng tiến độ.

## Documentation

Cập nhật `tasks/state/current-state.md` sau khi verify.

## Status

**VERIFIED trên production thật** (2026-09-23). Deploy xong (commit `5f9d713`). Test tay thật qua Chrome: tải 2 ảnh cùng lúc vào 1 kỷ niệm thật, thấy đúng "Đang tải 1/2 ảnh..." rồi tự biến mất khi xong, thư viện ảnh cập nhật đúng số lượng. Đã dọn sạch 2 ảnh test sau khi verify (xem TASK-032 — lúc xoá ảnh test phát hiện luôn bug `confirm()` gốc trình duyệt).
