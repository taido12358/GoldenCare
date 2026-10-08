# TASK-035

## Title

Web: thêm trang giới thiệu công khai (`/`) + dùng từ thân thiện hơn + sắp lại Trang chủ theo thứ tự ưu tiên

## Goal

Theo `/goal` mới của người dùng: khách chưa đăng nhập ghé `goldenmemories.vn` trước đây bị đá thẳng
sang `/login` (route `/` nằm trong cây yêu cầu `RequireAuth`) — không có bất kỳ trang giới thiệu nào,
không giải thích sản phẩm là gì trước khi bắt đăng nhập, đúng kiểu "rời rạc" người dùng phản ánh. Đã
hỏi ChatGPT qua Claude in Chrome (2 vòng, xem `tasks/state/current-state.md`) về (1) cách dùng từ thân
thiện hơn cho cả người trẻ lẫn người lớn tuổi, (2) cấu trúc trang giới thiệu, (3) thứ tự ưu tiên các
widget ở Trang chủ Con cháu — rồi xây theo đúng gợi ý, sau đó hỏi lại ChatGPT review kết quả cuối và áp
2 chỉnh sửa nhỏ ChatGPT đề xuất.

## Scope

- `web/src/pages/LandingPage.tsx` (mới): trang giới thiệu công khai — Hero → vấn đề cảm xúc → 4 tính
  năng cốt lõi → dành cho mọi thế hệ → riêng tư & an toàn → CTA cuối → footer. Nội dung lấy từ
  `docs/project/overview.md`, `docs/project/requirements.md`, `taido/ChucNang.md` — không dùng ảnh
  chụp màn hình giả (không có ảnh thật để nhúng trung thực).
- `web/src/App.tsx`: route `/` chuyển ra NGOÀI `RequireAuth` (component `RootRoute` mới) — khách chưa
  đăng nhập thấy `LandingPage`, đã đăng nhập tự điều hướng đúng như `HomeRedirect` cũ (đã xoá, gộp vào
  `RootRoute`).
- `web/src/pages/home/GrandchildHomePage.tsx`: sắp lại thứ tự các khối ở cột chính theo đúng gợi ý
  ChatGPT — banner chào → Sự kiện sắp tới + Thành viên → Nhiệm vụ hôm nay (mobile) → Nhắc giọng nói →
  Thao tác nhanh → Kỷ niệm mới nhất → Ngày này năm xưa → Kết nối (lời chúc) → Dòng họ. Không đổi logic
  fetch/state, chỉ đổi vị trí JSX.

## Dependencies

Không phụ thuộc task nào. Không đổi API/backend.

## Affected Modules

`web/src/pages/LandingPage.tsx`, `web/src/App.tsx`, `web/src/pages/home/GrandchildHomePage.tsx`.

## Acceptance Criteria

- Khách chưa đăng nhập vào `/` thấy trang giới thiệu, không bị đá sang `/login`.
- Người đã đăng nhập vào `/` vẫn tự điều hướng đúng vai trò/trạng thái gia đình như trước (không đổi
  hành vi).
- Trang chủ Con cháu hiển thị đúng thứ tự mới, không mất/trùng widget nào.
- `npx tsc --noEmit`, `npm run build`, `npm run lint` sạch (đã chạy, sạch — chỉ còn 1 warning có từ
  trước, không liên quan).

## Testing

Đã kiểm bằng Chrome trên `localhost` (dev server): trang giới thiệu render đủ section, nút "Đăng nhập"
điều hướng đúng sang `/login`, không lỗi console rõ ràng. Chưa test được luồng đăng nhập thật trên
local (token phiên đăng nhập trên `goldenmemories.vn` bị chặn đọc vì lý do bảo mật — đúng, không tìm
cách lách). Đổi thứ tự Trang chủ là di chuyển cơ học JSX nguyên khối (không đổi logic điều kiện hiển
thị từng widget) — rủi ro thấp, xác nhận qua build + type-check sạch.

## Documentation

Cập nhật `tasks/state/current-state.md`.

## Status

**Deploy production thành công** (commit `3031323`, xác nhận qua `autodeploy.log`: "THÀNH CÔNG: đang
chạy 3031323", người dùng đã đồng ý merge `autodeploy` qua câu hỏi xác nhận). **VERIFIED trên
production thật** qua Chrome: khách chưa đăng nhập vào `goldenmemories.vn` (đã xoá `localStorage` để
mô phỏng đúng trạng thái chưa đăng nhập) thấy trang giới thiệu đầy đủ, nút "Đăng nhập" hoạt động; tài
khoản test đã đăng nhập vào `/` tự điều hướng đúng sang Trang chủ với thứ tự widget mới (banner → sự
kiện sắp tới + thành viên → nhắc giọng nói → thao tác nhanh → kỷ niệm mới nhất), không lỗi.
