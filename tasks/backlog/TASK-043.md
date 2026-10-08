# TASK-043

## Title

Web: trang Cây dòng họ — xem (kéo/thu phóng, thu gọn, tập trung, tìm kiếm, chế độ ông bà)

## Goal

Màn hình trung tâm của tính năng: nhìn thấy cả dòng họ qua nhiều đời một cách dễ hiểu trên cả máy tính và điện thoại, bấm vào người để xem hồ sơ.

## Scope

- Trang `web/src/pages/family/FamilyTreePage.tsx` (lazy route `/family-tree`, bọc `RequireAuth/RequireFamily`; đưa vào thanh điều hướng `components/Layout.tsx` và liên kết từ trang Dòng họ — chỉ khi cờ `family_tree` bật ở `/auth/config`).
- Hiển thị theo thư viện đã chọn ở TASK-037: thẻ người (ảnh, tên, năm sinh–mất, huy hiệu "đã mất"/nhánh), cặp vợ chồng gộp, đường nối cha/mẹ–con, nhiều đời vợ/chồng; **đời thứ n** hiển thị theo gốc đã chọn.
- Tương tác: kéo/thu phóng (chuột, cảm ứng, bàn phím), thu gọn/mở rộng nhánh (tải thêm từ `GET /tree` khi mở), "tập trung vào người này" (tổ tiên n đời / hậu duệ n đời / cả hai), mini-map hoặc nút "về gốc", tìm kiếm theo tên (nhảy tới + làm nổi bật), lọc theo nhánh (`family_id`).
- Tô điểm: người của tôi (nút liên kết với tài khoản) được làm nổi bật; hiển thị xưng hô với người đang chọn từ góc nhìn của tôi (khi TASK-041 xong).
- **Chế độ ông bà** (elder-first, theo ADR-0010): chữ to, chỉ hiển thị cha mẹ – con – cháu của chính ông bà (3 tầng), nút lớn, không kéo thả; bản "Cây gia đình của tôi".
- Trạng thái: đang tải, cây rỗng (kèm nút "Bắt đầu dựng cây" → TASK-045), lỗi mạng, quá nhiều nút (gợi ý dùng tập trung).
- Khả năng tiếp cận: điều hướng bằng bàn phím, nhãn ARIA, tương phản đạt AA, không phụ thuộc màu để phân biệt nam/nữ/đã mất.

## Dependencies

**Chặn bởi** TASK-037 (thư viện), TASK-040 (API cây). Phối hợp TASK-044 (hồ sơ/sửa). **Chặn** TASK-048, 050.

## Affected Modules

`web/src/pages/family/FamilyTreePage.tsx`, `web/src/components/familyTree/*` (mới: `TreeCanvas`, `PersonCard`, `TreeToolbar`), `web/src/services/familyTreeService.ts`, `web/src/App.tsx`, `web/src/components/Layout.tsx`, `web/src/services/authService.ts` (cờ).

## Acceptance Criteria

- Với dữ liệu mẫu 60 người hiển thị đúng 4 đời, tái hôn, con riêng; không chồng lấn thẻ.
- Cây 500 nút kéo/thu phóng ≥ 30 FPS trên máy trung bình; mở rộng nhánh < 1 giây.
- Dùng được trên màn hình 360 px (cuộn/kéo bằng cảm ứng, thanh công cụ gọn).
- Chế độ ông bà đọc được không cần thao tác phức tạp; người không có quyền không thấy nút sửa.
- Cờ tắt → không có mục menu, truy cập trực tiếp hiện trang "tính năng chưa mở".
- `npm run build` + `eslint` sạch.

## Testing

Chạy thật bằng trình duyệt (Edge headless chụp ảnh các trạng thái + thử cảm ứng giả lập); test logic bố cục/tìm kiếm bằng unit test; đo FPS ở 60/500 nút.

## Documentation

`docs/project/family-tree-plan.md`, ảnh chụp wireframe → màn hình thật.

## Status

IMPLEMENTED (2026-10-06) — web: trang xem cây (bố cục SVG tự dựng, không thêm thư viện); chưa kiểm thử với API thật
