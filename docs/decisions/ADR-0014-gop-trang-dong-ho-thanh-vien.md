# ADR-0014: Gộp trang Dòng họ + Thành viên, đưa lên điều hướng chính

- **Trạng thái:** Accepted
- **Ngày:** 2026-09-23
- **Liên quan:** [ADR-0011](ADR-0011-mo-hinh-gia-dinh-2-cap.md) (mô hình gia đình 2 cấp), [ADR-0012](ADR-0012-suc-khoe-cross-nhanh.md) (tinh thần "chỉ mở rộng khi có yêu cầu rõ ràng, opt-in"), [ADR-0013](ADR-0013-hien-thi-nhanh-thong-ke.md) (thống kê dòng họ)

## Bối cảnh

"Dòng họ" (tổng quan dòng họ + danh sách nhánh + số liệu) và "Thành viên" (danh sách thành viên của đúng 1 nhánh đang xem) là 2 trang riêng, đều bị lồng bên trong menu Cài đặt, không phải mục điều hướng chính. Người dùng yêu cầu tách hẳn ra thành 1 trang riêng, dễ truy cập hơn, để xem cả "group gia đình" (dòng họ) lẫn thành viên cùng lúc. Theo yêu cầu người dùng, đã tham khảo ChatGPT về logic/kiến trúc thông tin trước khi quyết định (dùng làm 1 nguồn input, không phải quyết định cuối cùng — vẫn đối chiếu với codebase thật qua 2 Explore agent trước khi chốt).

## Quyết định

**Gộp 2 trang thành 1**, giữ tên "Dòng họ" (thuật ngữ người dùng đã quen — không đặt tên mới "Gia đình" vì dễ nhầm với "gia đình nhỏ"/nhánh đã có sẵn trong mô hình). Cấu trúc: card tổng quan dòng họ (mã mời, vai trò, nút quản trị) → danh sách nhánh (chỉ hiện khi dòng họ có >1 nhánh — progressive disclosure, tránh dư thừa khi chỉ có 1 nhánh) → section "Thành viên" (thành viên của đúng nhánh mình đang thuộc về).

**Không mở rộng quyền xem thành viên cross-nhánh.** Research thật xác nhận API thành viên hiện chỉ hoạt động đúng cho nhánh người dùng đang là thành viên thật — không có cơ chế Trưởng họ xem thành viên nhánh khác họ không thuộc về. Mở rộng việc này là 1 thay đổi quyền mới ngoài yêu cầu gốc, đi ngược tinh thần opt-in đã dùng ở ADR-0012 (sức khỏe cross-nhánh chỉ mở khi ông/bà chủ động bật, không tự động). Danh sách nhánh trong trang gộp chỉ mang tính thông tin/quản trị (tạo nhánh mới, xem thống kê) — không bấm vào nhánh khác để xem thành viên nhánh đó; việc đó thuộc phạm vi TASK-021 (family switcher), vẫn ghi backlog, chưa làm.

**Web: đưa lên sidebar chính**, ngay sau "Trang chủ" — không giới hạn theo role (Ông bà web hiện đã xem được trang Dòng họ với thanh toán bị ẩn, giữ nguyên hành vi này, không thu hẹp).

**Mobile: KHÔNG thêm tab mới** ở thanh điều hướng dưới — đã có 5 tab cho con cháu, thêm tab thứ 6 làm chật, rủi ro UX cao hơn lợi ích. Thay vào đó gộp 2 dòng menu Cài đặt hiện có thành 1 dòng nổi bật hơn. Ông bà mobile giữ nguyên không có quyền truy cập (đúng hiện trạng từ trước — không phải thu hẹp quyền, chỉ không mở rộng thêm, đúng tinh thần tối giản Rule/05-ux-ong-ba.md).

**Xoá hẳn 2 trang/màn cũ, không giữ shim/redirect** — cập nhật mọi nơi tham chiếu sang trang mới, đúng quy ước dự án "không giữ code chết".

## Alternatives Considered

- **Cho Trưởng họ xem thành viên bất kỳ nhánh nào trong dòng họ** (đúng khuyến nghị "nhánh = context chọn được" của ChatGPT): đúng về mặt UX lý tưởng hơn, nhưng đòi hỏi mở rộng quyền backend mới (route thành viên hiện chặn theo đúng 1 nhánh), không nằm trong yêu cầu gốc của người dùng, và tăng rủi ro lộ thông tin thành viên (tên, SĐT liên hệ, is_managed...) ra ngoài phạm vi nhánh mà chưa có quyết định opt-in rõ ràng như ADR-0012. Không chọn cho bản này — để dành cho TASK-021 nếu có yêu cầu cụ thể sau.
- **Thêm tab "Dòng họ" mới ở thanh điều hướng dưới mobile**: đưa lên ngang hàng các tab chính như ChatGPT gợi ý ban đầu, nhưng mobile đã có 5 tab cho con cháu (gần giới hạn thông thường 5-6 tab), thêm tab thứ 6 làm chật giao diện trên màn hình nhỏ. Không chọn — gộp menu Cài đặt nổi bật hơn là đủ, ít rủi ro layout hơn.

## Consequences

- (+) 1 trang duy nhất, dễ tìm, đúng yêu cầu người dùng — không cần nhớ "Dòng họ" và "Thành viên" là 2 chỗ khác nhau.
- (+) Không đổi API/quyền nào — thuần tái cấu trúc UI, rủi ro thấp.
- (+) Không xoá code chết — xoá hẳn 2 trang/màn cũ thay vì giữ lại không dùng.
- (−) Trưởng họ vẫn phải làm TASK-021 (family switcher) sau này nếu thực sự cần xem/quản lý thành viên nhánh khác — chưa giải quyết trong bản này.
- (−) Đổi route web (`/settings/family-group` → `/family-group`, `/settings/members` bị xoá) — không có link cũ nào bên ngoài trỏ vào (app nội bộ, không phải trang công khai) nên chấp nhận được.
