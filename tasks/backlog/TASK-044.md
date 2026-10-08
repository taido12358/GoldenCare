# TASK-044

## Title

Web: hồ sơ người + thêm/sửa/gỡ quan hệ (thêm nhanh cha/mẹ/con/vợ chồng/anh chị em)

## Goal

Cho phép quản trị dựng và chỉnh cây bằng thao tác ngắn gọn ngay trên cây/hồ sơ, không cần hiểu mô hình dữ liệu.

## Scope

- Trang/hộp hồ sơ `PersonProfilePage` (lazy route `/family-tree/people/:pid`) hoặc ngăn trượt trên trang cây: ảnh, tên (họ + tên + tên húy/hiệu), giới tính, ngày sinh/mất (hỗ trợ **chỉ năm**, **âm lịch**, năm nhuận), nơi sinh/mộ phần, tiểu sử, nhánh, liên kết tài khoản (nhận nút/duyệt — TASK-042), cha mẹ/vợ chồng/con/anh chị em (liên kết bấm được), xưng hô với tôi (TASK-041), nhật ký chỉnh sửa gần đây.
- Biểu mẫu thêm/sửa người (kiểm tra ngày thiếu, âm lịch), tải ảnh qua luồng presigned có sẵn (`uploadService`), nút xoá mềm/khôi phục có xác nhận (`ConfirmModal`).
- **Thêm nhanh theo ngữ cảnh**: trên thẻ người có menu "+ Cha/Mẹ · + Con · + Vợ/Chồng · + Anh/Chị/Em" → mở biểu mẫu rút gọn (tên, giới tính, năm sinh/mất) gọi các lối tắt `add-*` của TASK-040; gợi ý giới tính theo vai ("Mẹ" → nữ), điền sẵn họ theo cha.
- Cảnh báo ràng buộc hiển thị rõ (cha nhỏ tuổi hơn con, vòng lặp, trùng người) với lựa chọn "vẫn lưu" khi API cho phép `force`; **cảnh báo trùng** (cùng tên + năm sinh gần nhau trong dòng họ) trước khi tạo.
- Gỡ quan hệ (không xoá người) và đổi loại (ruột ↔ nuôi/kế); kết thúc quan hệ vợ chồng (ly hôn/mất) có ngày.
- Ẩn mọi nút sửa với người không có quyền (server vẫn là nơi quyết định).

## Dependencies

**Chặn bởi** TASK-039, 040, 042; dùng UI cây của TASK-043.

## Affected Modules

`web/src/pages/family/PersonProfilePage.tsx` (mới), `web/src/components/familyTree/PersonForm.tsx`, `AddRelativeMenu.tsx`, `web/src/services/familyTreeService.ts`, `web/src/App.tsx`, `web/src/utils/dateInput.ts` (nhập ngày thiếu/âm).

## Acceptance Criteria

- Dựng được từ một người trắng thành cây 3 đời (ông bà → cha mẹ → con, có vợ/chồng) chỉ bằng menu thêm nhanh, ≤ 6 thao tác/người.
- Ngày chỉ-năm và ngày giỗ âm lịch nhập/hiển thị đúng; năm nhuận chọn được.
- Cảnh báo trùng xuất hiện khi tạo người trùng tên + năm sinh; vẫn tạo được khi người dùng xác nhận.
- Thành viên thường thấy hồ sơ nhưng không thấy nút sửa; thao tác sai quyền bị server từ chối và giao diện báo thân thiện.

## Testing

Chạy thật trên trình duyệt (luồng thêm 3 đời), kiểm thử A-vs-B bằng hai tài khoản; unit test cho phần nhập ngày/âm lịch.

## Documentation

`docs/project/family-tree-plan.md`.

## Status

IMPLEMENTED (2026-10-06) — hồ sơ, thêm nhanh, nối người đã có, quản lý quan hệ, liên kết tài khoản; kiểm thử đầu-cuối trên trình duyệt thật + API thật + MySQL tạm
