# Bộ tài liệu đầu vào cho thiết kế lại toàn bộ UX/UI — Golden Memories

> Tạo ngày 2026-10-17. Mục đích: liệt kê **mọi trang, mọi API và dữ liệu** của sản phẩm hiện tại để đội thiết kế (và AI) có đủ thông tin vẽ lại giao diện mà không phải đọc code. Phần danh sách API/lời gọi/bảng DB/kiểu dữ liệu được **trích tự động từ code** (không chép tay); phần mô tả trang, luồng và ràng buộc được viết tay từ việc đọc code và tài liệu dự án. Nguồn sự thật vẫn là code — nếu lệch, code đúng.

## Quy mô (đo từ code)

- **Web chính:** 60 route (`web/src/App.tsx`) · **Admin:** 4 trang · **Thiệp:** 6 trang.
- **API:** 197 endpoint `/v1` · **DB:** 47 bảng (migration 001–052).
- Người dùng: **Con cháu/Bố mẹ** (giao diện đầy đủ), **Ông bà** (giao diện tối giản), **Quản trị gia đình**, **Trưởng họ**, **Quản trị hệ thống**, **Khách** (trang công khai, người nhận thiệp).

## Mục lục

| File | Nội dung | Dùng khi |
|---|---|---|
| [01-so-do-trang-va-luong.md](01-so-do-trang-va-luong.md) | Khung ứng dụng (sidebar, panel, thanh dưới…), bản đồ route theo nhóm, 10 luồng người dùng chính | Vẽ sitemap, luồng, điều hướng |
| [02-chi-tiet-tung-trang.md](02-chi-tiet-tung-trang.md) | **Từng trang web chính**: ai vào được, mục đích, dữ liệu hiển thị, thao tác, **API gọi**, store, chuỗi giao diện hiện có | Vẽ từng màn hình |
| [03-admin-va-trang-thiep.md](03-admin-va-trang-thiep.md) | Web quản trị (4 trang) và trang thiệp (6 trang) | Vẽ hai ứng dụng phụ |
| [04-api-tham-chieu.md](04-api-tham-chieu.md) | **Toàn bộ 197 API** theo miền: quyền, body, query, dạng trả về, lỗi, trang nào dùng | Biết dữ liệu có sẵn / cần thêm |
| [05-mo-hinh-du-lieu.md](05-mo-hinh-du-lieu.md) | 47 bảng + cột + khoá ngoại + sơ đồ quan hệ | Hiểu thực thể và quan hệ |
| [06-kieu-du-lieu-client.md](06-kieu-du-lieu-client.md) | Kiểu TypeScript của dữ liệu API mà giao diện nhận | Biết trường nào có ở mỗi màn |
| [07-quy-tac-va-rang-buoc.md](07-quy-tac-va-rang-buoc.md) | Ma trận quyền, luật UX ông bà, gói/giới hạn, cờ tính năng, riêng tư, token màu hiện có, hiện trạng cần chú ý, **câu hỏi mở** | Trước khi quyết định thiết kế |

## Cách đọc nhanh

1. Đọc **07** (ràng buộc + câu hỏi mở) để biết cái gì không đổi được.
2. Đọc **01** để nắm khung và luồng.
3. Với mỗi màn cần vẽ: tìm trong **02** (mục đích + dữ liệu), tra **04** (API → trường dữ liệu) và **06** (kiểu).
4. Muốn biết một API đang phục vụ trang nào: mục "Trang dùng" trong **04**.

## Tài liệu liên quan trong repo

- Tổng quan & nghiệp vụ: `docs/project/overview.md`, `docs/project/requirements.md`; SRS gốc `taido/doc/SRS/SRS.md`; danh sách chức năng `taido/ChucNang.md` (cập nhật 2026-07-02, đã cũ hơn code).
- Luật UX/màu: `Rule/05-ux-ong-ba.md`, `Rule/02-mau-sac-web.md` (một phần đã cũ — token thật ở `web/src/config/theme.ts`), `docs/project/figma-web-spec.md`, ADR-0007 (Figma), ADR-0010 (ông bà), ADR-0011 (2 cấp), ADR-0014, ADR-0016 (cây).
- Kế hoạch UI/UX trước đây: `docs/project/ui-ux-upgrade-plan.md`; ý tưởng chất liệu gỗ: `taido/updateFrontend/ytuong.md`.
- Spec API cũ (lỗi thời, 93 thao tác): `docs/api/openapi/openapi.yaml`.

## Cách tạo lại bộ tài liệu này

Các số liệu/danh sách tự động sinh bằng các script trích xuất đọc `server/src/routes`, `server/migrations`, `web/src/services`, `web/src/App.tsx` và các trang. Khi code đổi (route/API/bảng mới), nên sinh lại thay vì sửa tay các file 02 (phần API), 04, 05, 06.

## Giới hạn của bộ tài liệu

- "API gọi" của mỗi trang lấy từ phân tích tĩnh (tên hàm dịch vụ → endpoint, đi sâu tối đa 2 cấp component/hook); lời gọi động hoặc qua hàm tiện ích tự viết có thể sót.
- "Trả về" trong file 04 là biểu thức `res.json(...)` đầu tiên trích từ mã, không phải schema đầy đủ — xem file 06 để biết hình dạng thật phía client.
- Chưa thử trên thiết bị thật; không bao gồm ứng dụng di động, supertonic (TTS) hay hạ tầng.
