# ADR-0013: Gắn nhãn nhánh cho nội dung cross-nhánh + thống kê dòng họ

- **Trạng thái:** Accepted (quyết định kiến trúc đã chốt, đang triển khai — xem tiến độ [`../project/family-hierarchy-plan.md`](../project/family-hierarchy-plan.md) mục 5)
- **Ngày:** 2026-09-22
- **Liên quan:** [ADR-0011](ADR-0011-mo-hinh-gia-dinh-2-cap.md) (mô hình gia đình 2 cấp, `visibility_scope`), [ADR-0012](ADR-0012-suc-khoe-cross-nhanh.md) (sức khỏe cross-nhánh, cùng tinh thần "không spam cả dòng họ")

## Bối cảnh

Sau ADR-0011, kỷ niệm (`memories`) và sự kiện (`calendar_events`) có thể mang `visibility_scope='group'` — hiển thị cho cả dòng họ, không chỉ nhánh tạo ra nó. Nhưng các trang danh sách (Kỷ niệm, Lịch) hiển thị các item này lẫn với item riêng nhánh mà không có nhãn nào cho biết nhánh nào đã tạo — người xem không phân biệt được. Trang Dòng họ (`FamilyGroupPage.tsx`) cũng chỉ liệt kê tên + số thành viên mỗi nhánh, không có số liệu nào khác để so sánh hoạt động giữa các nhánh. Người dùng yêu cầu nâng cấp các trang liên quan (Kỷ niệm, Lịch, Lời chúc, Trang chủ) để "làm nổi bật theo từng nhóm gia đình nhỏ" và thêm thống kê so sánh nhánh.

## Quyết định

**Chỉ gắn nhãn (badge tên nhánh) cho nội dung thực sự cross-nhánh** (`item.family_id !== currentFamily.id`) — không tổ chức lại toàn bộ danh sách thành các section theo nhánh. Lý do: không có pattern group-by-category sẵn có trong web/mobile app; xây mới sẽ đụng vào phân trang/sắp xếp/lọc-tháng đã có ở Timeline/Calendar. Với dòng họ chỉ có 1 nhánh (đa số hiện tại), không có item nào khác `family_id` nên tự nhiên không có badge nào — không cần logic ẩn/hiện theo "có nhiều nhánh hay không".

**Lời chúc: chỉ gắn nhãn, KHÔNG mở rộng quyền gửi cross-nhánh.** Giữ đúng tinh thần ADR-0012 ("không mở rộng thông báo/tương tác chủ động ra cả dòng họ để tránh làm phiền/spam") — người dùng xác nhận rõ muốn giữ backend chặn gửi trong cùng nhánh, chỉ thêm nhãn nhánh khi hiển thị (trường hợp hiếm, ví dụ tương lai 1 người thuộc nhiều nhánh).

**Thống kê nhánh: mở rộng endpoint liệt kê nhánh sẵn có (`GET /:gid/families`) thêm số liệu mỗi card**, cộng thêm 1 trang "Thống kê dòng họ" riêng (route `GET /:gid/stats` mới) gate `group_role='group_admin'` — dùng lại đúng pattern `requireGroupRole('group_admin')` đã có từ `POST /:gid/families` (ADR-0011). Số liệu tính bằng correlated subquery `COUNT(*) WHERE family_id=f.id` trực tiếp trên bảng nghiệp vụ có sẵn (`family_members`, `memories`, `calendar_events`) — không thêm bảng thống kê/cache mới, vì quy mô dòng họ trong đồ án nhỏ (tối đa vài chục nhánh).

**Trang chủ (Grandchild) chỉ thêm 1 widget nhỏ** link sang trang Dòng họ, không nhồi thêm dashboard đầy đủ — giữ trang chủ gọn. Trang chủ Ông bà (`ElderHomePage`/`ElderHomeScreen`) **không đổi** — giữ tinh thần màn Ông bà tối giản (Rule/05-ux-ong-ba.md), không thêm thông tin quản trị dòng họ mà Ông bà không cần dùng.

## Alternatives Considered

- **Group-by-section đầy đủ** (mỗi trang danh sách chia thành các nhóm theo nhánh, có header riêng): đúng yêu cầu "làm nổi bật" hơn về mặt hình thức, nhưng phá vỡ UX phân trang/sắp-xếp-theo-tháng đã có ở Timeline/Calendar, và không có pattern tái sử dụng nào trong codebase — rủi ro/công sức cao hơn nhiều so với lợi ích ở quy mô đồ án. Không chọn cho bản này; có thể cân nhắc sau nếu dòng họ thực tế có rất nhiều nhánh hoạt động song song.
- **Mở rộng Lời chúc gửi được cross-nhánh**: đúng tinh thần "kết nối cả dòng họ" hơn, nhưng đổi 1 business rule đang hoạt động đúng + tăng rủi ro spam/làm phiền — người dùng tự chọn không làm ở bản này, nhất quán với quyết định ADR-0012 về thông báo.
- **Bảng thống kê tổng hợp/cache riêng** (denormalized stats table, cập nhật qua trigger): tối ưu hơn cho dòng họ lớn, nhưng thêm độ phức tạp không cần thiết ở quy mô đồ án — correlated subquery đơn giản đủ nhanh.

## Consequences

- (+) Người xem phân biệt được nội dung nhánh mình vs nội dung chung cả họ, không cần đổi cấu trúc trang hiện có.
- (+) Trưởng họ có góc nhìn so sánh hoạt động giữa các nhánh, hữu ích khi dòng họ có nhiều nhánh.
- (+) Không đổi business rule Lời chúc đang hoạt động đúng — rủi ro thấp.
- (+) Không thêm bảng/hạ tầng thống kê mới — dễ bảo trì, phù hợp quy mô đồ án.
- (−) Danh sách Kỷ niệm/Lịch chưa thực sự "nhóm" theo nhánh (chỉ gắn nhãn từng item) — nếu 1 dòng họ có rất nhiều nhánh cùng đăng nội dung chung, danh sách vẫn xen kẽ, chưa phân khu rõ ràng. Chấp nhận được ở quy mô đồ án; có thể làm group-by-section sau nếu cần.
- (−) Lời chúc vẫn không thể gửi cross-nhánh dù đã hiện diện trong 1 dòng họ nhiều nhánh — có thể xét lại sau nếu người dùng thực tế yêu cầu.
