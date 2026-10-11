# TASK-060

## Title

W7 — Softening ngôn ngữ: bỏ "ông bà", "GD", thay widget labels

## Goal

Thay toàn bộ ngôn ngữ cứng "ông bà"/"con cháu"/"GD" trong web bằng ngôn ngữ thân thiện hơn theo yêu cầu từ feedback người dùng thật.

## Bối cảnh / Lý do

Feedback: *"Bỏ những chữ ông bà vì quá cứng - thay bằng những từ ấm áp hơn"*, *"Thay những chữ GD thành gia đình"*.

## Danh sách thay thế chính

| Cũ | Mới |
|---|---|
| "Ông bà", "Ông/Bà" (label UI, không phải tên người) | "Người thân", "Thành viên" |
| "Con cháu" (label) | "Thành viên gia đình" |
| "Thêm kỷ niệm" (widget) | "Kỷ niệm" |
| "GD" (viết tắt) | "Gia đình" |
| Placeholder "Kể về ông bà..." | "Kể về người thân..." |
| Notification "Ông bà chưa uống thuốc" | "[Tên người] chưa uống thuốc" |

## Scope

- **Web frontend** (`web/src/`): ~30 file TSX/TS cần scan và sửa
- **Không sửa**: tên vai trò trong DB (`role: 'elder'`/`'grandchild'`), không sửa backend
- **Không sửa**: tên người dùng thật đang hiển thị (chỉ sửa label/placeholder/static text)

## Kiểm tra

- Grep toàn bộ `web/src/` tìm "ông bà", "ông/bà", " GD ", "GĐ" (không case-sensitive) → đảm bảo không còn sót
- Các màn hình: trang chủ, thêm thành viên, kỷ niệm, sức khỏe, profile đều dùng ngôn ngữ mới

## Status

PLANNED · Tuần 7 · Deadline 14/10/2026
