# ADR-0011: Mô hình gia đình 2 cấp — Dòng họ (Family Group) chứa nhiều Gia đình nhỏ (Family)

- **Trạng thái:** Proposed (quyết định kiến trúc đã chốt hướng, **chưa code** — xem kế hoạch triển khai ở [`../project/family-hierarchy-plan.md`](../project/family-hierarchy-plan.md))
- **Ngày:** 2026-09-22
- **Liên quan:** `docs/project/requirements.md` mục "Nhóm gia đình" (sẽ cập nhật khi TASK-013/014 IMPLEMENTED, chưa sửa ở ADR này để tránh tài liệu "nguồn chính thức" nói sai hiện trạng code)

## Bối cảnh

Giảng viên hướng dẫn đồ án chê hệ thống phân vai (role) và cách chia gia đình hiện tại không ổn. Model hiện tại (`families` + `family_members.role` enum `admin`/`member`/`elder`, mọi nội dung — ảnh, sự kiện — gắn thẳng 1 `family_id`) **hoàn toàn phẳng**: không biểu diễn được thực tế 1 dòng họ có ông bà tổ + nhiều người con, mỗi người con lập 1 gia đình riêng (gia đình nhỏ), nhưng tất cả vẫn cần xem chung giỗ tổ/họp mặt của cả dòng họ.

`families` hiện bị tham chiếu FK bởi rất nhiều bảng nghiệp vụ (`memories`, `events`, `health_*`, `subscriptions`, `wishes`...) — bất kỳ phương án nào đổi tên/khoá của `families` đều kéo theo sửa hàng loạt route. DB production đã có dữ liệu thật (xem `server/STATUS.md`), nên migration phải **an toàn, không phá dữ liệu cũ**.

## Quyết định

Chọn kiến trúc **2 cấp, giữ nguyên `families` = "gia đình nhỏ"**, chỉ thêm 1 tầng phía trên — không đổi FK nào ở các bảng nghiệp vụ hiện có:

```
family_groups (MỚI — "dòng họ")
  id, name, invite_code, subscription_plan, storage_quota, subscription_owner_id, created_at

families (bảng CŨ, giữ nguyên vai trò "gia đình nhỏ")
  ... các cột cũ ...
  + family_group_id FK -> family_groups.id   -- MỚI, nullable lúc đầu, backfill xong thì NOT NULL
  + status ENUM('active','archived')          -- MỚI, tách nhánh không xoá dữ liệu cũ

group_members (MỚI — role cấp dòng họ, tách khỏi family_members.role)
  group_id, user_id, role ENUM('group_admin','group_elder','group_member'), joined_at

family_members (bảng CŨ, giữ nguyên — role cấp gia đình nhỏ)
  ... các cột cũ (role: admin/member/elder) ...
  + status ENUM('active','left')              -- MỚI
  + left_at TIMESTAMP NULL                    -- MỚI, rời nhóm/ly hôn không xoá lịch sử
```

**Role tách theo phạm vi** — không nhét mọi role vào 1 cột:
- Cấp dòng họ (`group_members.role`): `group_admin` (trưởng họ), `group_elder` (ông/bà tổ — gốc của cả dòng họ), `group_member`.
- Cấp gia đình nhỏ (`family_members.role`, giữ nguyên tên hiện có): `admin`, `member`, `elder` (ông/bà chỉ của 1 nhánh).
- 1 user có thể là `group_admin` ở dòng họ, `admin` ở gia đình mình, và `member` ở gia đình khác (qua hôn nhân) cùng lúc — không xung đột vì 2 bảng độc lập.

**Visibility scope cho nội dung** (thêm sau, ở TASK-014 — không bắt buộc cho migration ban đầu): thêm `visibility_scope ENUM('family','group')` + `family_group_id` nullable vào `memories`/`events`. Ảnh/sự kiện riêng của 1 nhà = `family`; giỗ tổ/họp mặt cả họ = `group`. Quy tắc truy cập: user thấy được nội dung `family` của mọi `families` mình là thành viên, cộng nội dung `group` của mọi `family_groups` mà `families` đó thuộc về — **không** được suy ra quyền chỉ vì 2 `families` có chung 1 user.

**Billing** đặt ở `family_groups` (1 dòng họ mua 1 gói, các nhánh dùng chung quota) — dễ giải thích hơn kiểu mỗi nhà tự trả, và khớp cấu trúc cột `subscription_plan`/`storage_quota` hiện đã có sẵn ở `families`.

**Backfill dữ liệu thật:** mỗi `families` hiện có tạo 1 `family_groups` tương ứng (1-1 mặc định), gán `family_group_id`; `admin` hiện tại của gia đình cũng trở thành `group_admin` của group mới. Không mất dữ liệu, không đổi hành vi hiển thị hiện tại.

## Alternatives Considered

- **Phương án C — thêm bảng `relationships`** (quan hệ cha-con/vợ-chồng thật, cây phả hệ đầy đủ, `from_user_id`/`to_user_id`/`relationship_type`): đúng bản chất genealogy hơn, xử lý được hôn nhân/con cái thật, nhưng độ phức tạp tăng mạnh (duplicate relationship, cycle, privacy, UI cây phả hệ) — dễ biến đồ án thành 1 dự án riêng. **Không chọn cho bản đầu** — kiến trúc 2 cấp ở trên vẫn mở đường thêm `relationships` sau mà không phải phá `family_members`/`group_members`.
- **Đổi tên `families` thành `family_groups` và tạo bảng `families` mới bên dưới làm "gia đình nhỏ"**: đúng ngữ nghĩa tên gọi hơn nhưng bắt buộc sửa lại toàn bộ FK ở `memories`/`events`/`health_*`/`subscriptions`/`wishes` — rủi ro cao hơn hẳn trên DB đã có dữ liệu thật, không cần thiết vì chỉ là vấn đề đặt tên. **Không chọn.**
- **Role gộp chung 1 bảng `family_members` với cột `scope_type`** (thay vì 2 bảng `group_members`/`family_members` riêng): giảm 1 bảng nhưng query phải luôn lọc thêm theo `scope_type`, dễ nhầm lẫn khi 1 user có 2 row cho cùng 1 gia đình (nếu tách sai). Giữ 2 bảng riêng biệt rõ ràng hơn cho quy mô đồ án. **Không chọn.**

## Consequences

- (+) Migration an toàn: chỉ thêm bảng/cột mới, không đổi FK bảng nghiệp vụ hiện có, không phá dữ liệu production đang có.
- (+) Trả lời đúng góp ý giảng viên: phân vai theo đúng phạm vi (dòng họ vs gia đình nhỏ), dòng họ chứa nhiều gia đình nhỏ.
- (+) Vẫn mở đường thêm `relationships`/cây phả hệ ở bản sau nếu đồ án cần, không phải thiết kế lại.
- (−) Chưa biểu diễn được quan hệ huyết thống/hôn nhân thật (A là con của B) — chỉ dừng ở "cùng thuộc 1 dòng họ/gia đình nhỏ".
- (−) Cần thêm logic phân trang/search khi liệt kê thành viên dòng họ lớn (vài trăm người) — không được load hết 1 lần.
- (−) `docs/project/requirements.md` mục "Nhóm gia đình" sẽ lỗi thời cho tới khi TASK-013/014 xong — cần nhớ cập nhật cùng lúc, không tách rời.
