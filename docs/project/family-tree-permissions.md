# Cây dòng họ — ma trận quyền & riêng tư

Nguồn sự thật: `server/src/services/familyTree/{access,redact}.ts` và các route trong `server/src/routes/familyTree*.ts`.
Kiểm thử: `server/tests/familyTreeAccess.test.ts` (quét tự động mọi route), `familyTreePersons.test.ts`, `familyTreeRelations.test.ts`, `familyTreeClaims.test.ts`.

## Chuỗi bảo vệ (mọi route, theo thứ tự)

`treeGate` (cờ `FAMILY_TREE_ENABLED` / danh sách beta `FAMILY_TREE_GROUP_ALLOWLIST` — dòng họ chưa được bật → 404; route kỷ niệm theo `:fid` dùng `treeGateAny` + `treeGateByFamily`) → `requireAuth` (401) → `requireGroupAccess` (không thuộc dòng họ → 403, **kể cả khi id không tồn tại**, nên không dò được) → `loadTreeViewer` (nạp nhánh + vai trò) → `treeWriteLimit` (≤ 300 thao tác ghi/10 phút/người/dòng họ → 429). Mọi truy vấn người luôn kèm `family_group_id = :gid` nên id của dòng họ khác trả 404.
Test tự động bắt buộc: route mới thêm mà không có đủ chuỗi trên, hoặc chưa được thêm vào danh sách rà soát, làm test đỏ.

## Ma trận quyền

| Hành động | Người ngoài dòng họ | Thành viên thường | Chính chủ (nút liên kết) | Quản trị nhánh X | `group_admin` | Admin hệ thống (chỉ xem) |
|---|---|---|---|---|---|---|
| Xem cây / danh sách / hồ sơ | ❌ 403 | ✅ (đã che người sống) | ✅ | ✅ | ✅ | ❌ (không có route) |
| Xem ngày sinh đầy đủ/âm lịch/tiểu sử người **sống** | ❌ | ❌ (chỉ năm) | ✅ của mình | ✅ người nhánh X | ✅ | ❌ |
| Xem người đã mất đầy đủ | ❌ | ✅ (trừ `visibility` hạn chế) | ✅ | ✅ | ✅ | ❌ |
| Thêm người | ❌ | ❌ | ❌ | ✅ vào nhánh X | ✅ mọi nhánh / không nhánh | ❌ |
| Sửa thông tin | ❌ | ❌ | ✅ chỉ tiểu sử + ảnh của mình | ✅ người nhánh X | ✅ | ❌ |
| Chuyển nhánh | ❌ | ❌ | ❌ | ✅ nếu có quyền cả nhánh cũ và mới | ✅ | ❌ |
| Xoá mềm / khôi phục | ❌ | ❌ | ❌ | ✅ người nhánh X | ✅ | ❌ |
| Nối/gỡ cha mẹ–con, đổi loại | ❌ | ❌ | ❌ | ✅ khi **người con** thuộc nhánh X | ✅ | ❌ |
| Nối/gỡ/kết thúc vợ chồng | ❌ | ❌ | ❌ | ✅ khi một trong hai thuộc nhánh X | ✅ | ❌ |
| Xin nhận nút ("đây là tôi") | ❌ | ✅ (nút chưa có tài khoản; tối đa 3 yêu cầu chờ) | — | ✅ | ✅ | ❌ |
| Duyệt/từ chối yêu cầu nhận nút | ❌ | ❌ | ❌ | ✅ nút nhánh X | ✅ | ❌ |
| Liên kết/gỡ liên kết tài khoản | ❌ | ❌ | ❌ | ✅ nút nhánh X | ✅ | ❌ |
| Mời người chưa có tài khoản | ❌ | ❌ | ❌ | ✅ nút nhánh X | ✅ | ❌ |
| Tạo nút từ danh sách thành viên (bootstrap) | ❌ | ❌ | ❌ | ❌ | ✅ (≤ 5 lần/giờ) | ❌ |
| Xem nhật ký chỉnh sửa của một người | ❌ | ❌ | ✅ của mình | ✅ nút nhánh X | ✅ | ❌ |
| Xem xưng hô / đường nối | ❌ | ✅ | ✅ | ✅ | ✅ | ❌ |

Ghi chú: "ông bà" (`users.role='elder'`) có cùng quyền xem như thành viên thường nhưng giao diện chỉ cho xem 3 tầng quanh mình, không có thao tác sửa. Người đã bị khoá tài khoản (`is_locked`) bị chặn ở `requireAuth`.

## Che dữ liệu người đang sống (`redactPerson`)

Áp dụng ở **mọi** đầu ra có dữ liệu người: danh sách/tìm kiếm, hồ sơ, `/tree`, `/relatives`, kết quả sau khi tạo/sửa/khôi phục. Người ngoài nhánh (không phải chính chủ/quản trị) chỉ thấy: tên, ảnh, giới tính, **năm** sinh, quan hệ. Ẩn: ngày/tháng sinh, âm lịch, tiểu sử, nơi an táng, tên gọi khác. `user_id` **không bao giờ** trả ra (chỉ `has_account`/`is_me`). Đầu ra chỉ có tên (`/tree/path`, `/relation-to`, danh sách yêu cầu) dùng `display_name` — là phần tối thiểu cả dòng họ được thấy.
Xuất in/PDF (`/export/tree`) dùng cùng hàm này; xuất GEDCOM đầy đủ (không che) chỉ dành cho `group_admin`.

## Nhật ký và dữ liệu

- `person_audit_log` ghi ai/khi nào/hành động + chi tiết tối thiểu (tên cột đổi, id; tiểu sử chỉ ghi độ dài). Chỉ quản trị nhánh/dòng họ và chính chủ đọc được (30 mục gần nhất). Log ứng dụng (`logger`) **không** ghi dữ liệu người trên cây (test tự động quét).
- Xoá mềm giữ nguyên cạnh quan hệ để khôi phục; chưa có tác vụ xoá hẳn tự động — **cần quyết định thời hạn giữ** trước khi mở rộng (đề xuất 90 ngày rồi xoá hẳn qua cron).
- Khi tài khoản bị xoá: `persons.user_id` được gỡ, nút giữ tên đã nhập. Khi rời hết gia đình trong dòng họ: gỡ liên kết, giữ nút.
- Người sống yêu cầu ẩn/xoá: qua quản trị dòng họ (xoá mềm / đổi `visibility`) hoặc liên hệ hỗ trợ — ghi trong Chính sách quyền riêng tư (mục 7 của trang công khai, mục 7 của trang trong app), cam kết xử lý trong 7 ngày.
- Admin hệ thống (`/v1/admin/*`): không có route nào đọc bảng cây (test quét `admin.ts`); thống kê tổng hợp (nếu cần) chỉ nên là số lượng.

## Còn lại trước khi mở cho người dùng thật

1. Rà soát thủ công bằng 3 tài khoản thật trên môi trường thử (admin dòng họ, thành viên nhánh khác, người ngoài).
2. Quyết định thời hạn giữ bản ghi xoá mềm + job dọn dẹp.
3. Xuất PDF/GEDCOM và nhập hàng loạt (TASK-045/047) phải dùng `redactPerson` và giới hạn kích thước/số lượng (đề xuất ≤ 5 MB, ≤ 5000 người, hạn mức theo giờ).
4. Cờ `FAMILY_TREE_ENABLED` hiện áp dụng toàn hệ thống; cân nhắc danh sách dòng họ được phép khi beta.
