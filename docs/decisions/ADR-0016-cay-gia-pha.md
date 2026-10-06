# ADR-0016: Cây dòng họ (phả hệ) — mô hình "người" + quan hệ cha/mẹ–con và vợ/chồng

- **Trạng thái:** Accepted (2026-10-06) — chủ dự án yêu cầu bắt đầu code; các quyết định D-TREE-1…4, 7 chưa được trả lời riêng nên **áp dụng đúng khuyến nghị trong bảng cuối ADR** (có thể đổi sau; mô hình dữ liệu cho phép). Tiến độ: xem [family-tree-plan.md](../project/family-tree-plan.md).
- **Ngày:** 2026-10-06
- **Liên quan:** [ADR-0011](ADR-0011-mo-hinh-gia-dinh-2-cap.md) (Phương án C đã hoãn — nay được nhặt lại), [`../project/family-tree-plan.md`](../project/family-tree-plan.md), TASK-036 → TASK-052

## Bối cảnh

ADR-0011 cố ý **hoãn** việc biểu diễn quan hệ huyết thống/hôn nhân thật ("Phương án C — bảng `relationships`") vì độ phức tạp (trùng lặp quan hệ, vòng lặp, riêng tư, UI cây). Nay cần quản lý dòng họ **bằng cây dòng họ**: biết ai là cha/mẹ/con/vợ/chồng của ai, xem cây qua nhiều đời, tính cách xưng hô, gắn ngày giỗ/sinh nhật, kỷ niệm với từng người.

Hiện trạng dữ liệu (đã kiểm tra trong code):
- `users` chỉ là **tài khoản đăng nhập** (có `birth_date`, `gender`, `avatar_url`); người đã mất, người chưa có tài khoản, tổ tiên **không có chỗ để tồn tại**.
- `family_members`/`group_members` chỉ nói "ai thuộc nhà/dòng họ nào, vai trò gì" — **không có quan hệ giữa người với người**.
- Lịch có sẵn sự kiện `death_anniversary` + lịch âm (`lunar_*`) nhưng gắn tay vào gia đình, không gắn với một "người".

## Quyết định (đề xuất)

**Tách "người trong gia phả" khỏi "tài khoản"** và thêm ba bảng, không đổi bảng cũ nào:

```
persons (MỚI — một nút trên cây; thuộc 1 dòng họ)
  id, family_group_id, family_id NULL (nhánh hiển thị), user_id NULL (liên kết tài khoản, UNIQUE theo dòng họ)
  family_name, given_name, display_name, gender ENUM('male','female','unknown'), avatar_url
  birth_date NULL + birth_precision ('day','month','year','unknown'), birth_lunar_day/month/is_leap NULL
  is_deceased, death_date NULL + death_precision, death_lunar_day/month/is_leap NULL, burial_place NULL
  alias_names JSON (tên húy/tự/hiệu), bio TEXT, visibility ENUM('group','branch','private_details')
  created_by, created_at, updated_at, deleted_at NULL (xoá mềm)

person_parents (MỚI — cạnh cha/mẹ → con)
  child_id, parent_id, kind ENUM('biological','adopted','step'), PRIMARY KEY (child_id, parent_id)
  -- tối đa 2 cha/mẹ 'biological' cho 1 người (kiểm ở service); không cho vòng lặp; cùng 1 dòng họ

person_unions (MỚI — cạnh vợ/chồng)
  id, person_a_id, person_b_id (chuẩn hoá a < b), kind ENUM('marriage','partnership'),
  started_at NULL, ended_at NULL, end_reason ENUM('divorce','death') NULL
  -- một người có thể có nhiều lần kết hôn (tái hôn)

person_claims (MỚI — tài khoản xin nhận một nút, chờ duyệt)
memory_persons (MỚI — gắn kỷ niệm với người, ở giai đoạn tích hợp)
```

Nguyên tắc:
1. **Cây thuộc DÒNG HỌ** (`family_groups`), không thuộc một nhánh; `persons.family_id` chỉ là nhãn nhánh để lọc/hiển thị.
2. **Đời (generation) KHÔNG lưu** — tính từ cây (khoảng cách tới tổ/gốc được chọn), để không phải cập nhật hàng loạt khi sửa quan hệ.
3. **Quyền** (đề xuất): xem = mọi thành viên dòng họ (qua `requireGroupAccess`); sửa = `group_admin` + quản trị gia đình (`family_members.role='admin'`) của nhánh chứa người đó; thành viên thường "đề xuất sửa" (giai đoạn sau). Người sống: chỉ hiện tên/ảnh/quan hệ cho cả họ, ngày sinh đầy đủ + liên lạc chỉ hiện trong cùng nhánh hoặc chính chủ.
4. **Ngày không đầy đủ + âm lịch** là chuẩn (gia phả thường chỉ biết năm; ngày giỗ ghi âm lịch) — tái dùng thư viện lịch âm hiện có.
5. **Tính xưng hô tiếng Việt** (bác/chú/cô/dì/cậu/mợ/thím/dượng; nội/ngoại; anh/chị/em theo thứ tự) bằng module thuần có bộ test ma trận — là điểm khác biệt của sản phẩm so với phả hệ chung.
6. **Tích hợp với cái đã có** thay vì làm song song: ngày giỗ/sinh nhật tự sinh sự kiện lịch (lunar_yearly), kỷ niệm gắn người, "mời người này" dùng luồng ghép ông bà/tài khoản sẵn có.
7. **Tính năng AN TOÀN theo cờ** `FAMILY_TREE_ENABLED` (mặc định tắt), triển khai beta cho 1–2 dòng họ trước.

## Alternatives Considered

- **Dùng thẳng `users` làm nút cây:** đơn giản nhưng tổ tiên đã mất/trẻ chưa có tài khoản không biểu diễn được; buộc tạo tài khoản "ma" — nhiễm bẩn dữ liệu đăng nhập và thống kê admin. Không chọn.
- **Một bảng cạnh duy nhất `relationships(type)`:** ít bảng hơn nhưng ràng buộc (≤2 cha mẹ, không vòng, chuẩn hoá cặp vợ chồng, thời gian hôn nhân) khó diễn đạt/kiểm tra. Chọn 2 bảng cạnh theo bản chất khác nhau.
- **Lưu `generation` trên từng người:** truy vấn nhanh nhưng dễ sai lệch khi sửa quan hệ ở giữa cây. Không chọn; tính khi cần (có cache theo dòng họ).
- **Dùng GEDCOM làm định dạng lưu trữ gốc:** quá nặng cho nhu cầu; chỉ hỗ trợ **nhập/xuất** GEDCOM ở giai đoạn sau.
- **Đồ thị chuyên dụng (Neo4j):** thừa cho quy mô vài trăm–vài nghìn người/dòng họ; MySQL + CTE đệ quy đủ.

## Consequences

- (+) Biểu diễn được tổ tiên đã mất, người chưa có tài khoản, tái hôn, con nuôi; mở đường cho giỗ/sinh nhật/xưng hô/kỷ niệm theo người.
- (+) Không đổi/phá bảng nghiệp vụ hiện có; migration chỉ thêm bảng; tính năng tắt được bằng cờ.
- (−) Gánh nặng nhập liệu → cần onboarding dựng cây nhanh (nhập từ thành viên có sẵn, thêm nhanh theo ngữ cảnh) và nhập GEDCOM.
- (−) Dữ liệu người sống là dữ liệu cá nhân của **cả người không dùng app** → cần chính sách hiển thị tối thiểu, ghi vào Chính sách quyền riêng tư và nhật ký sửa.
- (−) Bố cục cây có hôn nhân/tái hôn là đồ thị (không phải cây thuần) → cần spike thư viện bố cục và chế độ "tập trung" để chịu được vài trăm nút.
- (−) Rủi ro dữ liệu sai/đối nghịch (cha nhỏ tuổi hơn con, vòng lặp, trùng người) → cần kiểm tra ràng buộc + cảnh báo trùng + khôi phục từ xoá mềm.

## Quyết định cần chốt (kèm khuyến nghị)

| # | Câu hỏi | Khuyến nghị |
|---|---|---|
| D-TREE-1 | Cây theo dòng họ (nhiều nhánh) hay theo từng gia đình nhỏ? | Theo **dòng họ**, nhánh chỉ là nhãn |
| D-TREE-2 | Ai được sửa cây? | `group_admin` + quản trị nhánh; thành viên thường chỉ xem (giai đoạn sau: đề xuất sửa) |
| D-TREE-3 | Người còn sống hiển thị đến đâu với cả họ? | Tên + ảnh + quan hệ; ngày sinh đầy đủ/liên lạc chỉ trong nhánh hoặc chính chủ |
| D-TREE-4 | Có hỗ trợ ngày thiếu (chỉ năm) và âm lịch? | **Có** (bắt buộc cho gia phả thật) |
| D-TREE-5 | Bản đầu có app di động? | Web trước; di động **chỉ xem** sau (TASK-048) |
| D-TREE-6 | GEDCOM? | Nhập + xuất ở giai đoạn 3 (TASK-047) |
| D-TREE-7 | Tên người: một ô hay tách họ/tên đệm/tên + tên húy/hiệu? | Tách họ + tên, thêm `alias_names`; hiển thị `display_name` |
| D-TREE-8 | Thư viện bố cục cây | **Đã chọn (2026-10-06): tự dựng** — thuật toán cây gọn theo bề rộng trong `web/src/utils/treeLayout.ts` (đơn vị gia đình = người + các vợ/chồng; thẻ mờ cho người xuất hiện 2 lần), thẻ HTML + một SVG đường nối, kéo/thu phóng tự viết; không thêm phụ thuộc (bundle trang cây 12 kB gzip). Đo trên máy dev: bố cục 500 nút < 300 ms, 2000 nút < 800 ms (test `treeLayout.test.ts`), không chồng lấn ở 500 nút. Di động (TASK-048): dùng lại hàm bố cục (thuần TS) + `react-native-svg`. Chưa đo FPS trên Android thật. |
