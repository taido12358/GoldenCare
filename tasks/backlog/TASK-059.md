# TASK-059

## Title

Sửa hạn mức thành viên của gói Miễn phí: gia đình free không còn tự thành Basic, thêm người không vượt hạn mức

## Goal

Gia đình ở gói Miễn phí đúng là Miễn phí (500MB, 1 thành viên) và việc thêm ông bà / tham gia bằng mã mời chặn đúng hạn mức của từng gói, kể cả khi gửi nhiều yêu cầu cùng lúc.

## Nguyên nhân gốc (đã tái hiện trên MySQL 8 thật)

Migration chạy lại **mỗi lần API khởi động** (không có sổ ghi nhận — F-027) và hai migration cũ tự làm hỏng gói free:
1. `015_sync_plan_pricing.sql` đặt `DEFAULT storage_limit_bytes = 2GB` ⇒ mọi subscription free mới có 2GB.
2. `029_add_basic_plan.sql` (bước 4) coi "free và ≥ 2GB" là Basic đã trả tiền và `UPDATE … SET plan='basic'` ⇒ **mọi gia đình free tự thành Basic (3 thành viên, 2GB) ở lần deploy kế tiếp**; bước 6 còn ghi đè dung lượng free mỗi lần khởi động.

Kết quả: gói Free "thêm được rất nhiều". Trên production (đọc chỉ-đọc ngày 2026-10-08): 13 gia đình `basic` **không có giao dịch Basic thành công nào**, 12 gia đình `free` đang mang giới hạn 2GB (chờ bị nâng ở lần khởi động sau).

Lỗi phụ: kiểm tra hạn mức và chèn thành viên là hai bước rời nhau ⇒ bấm đúp / hai yêu cầu song song vẫn có thể vượt hạn mức.

## Đã làm (server)

- Vô hiệu hoá phần dữ liệu của `015` và bước 4–6 của `029` (giữ phần schema idempotent); thêm `047_free_plan_defaults.sql` đặt mặc định dung lượng 500MB.
- `INSERT INTO subscriptions` ở 3 nơi (`family.ts`, `familyGroups.ts`, `subscription.ts`) ghi tường minh `plan='free'` + 500MB.
- `addMemberWithinLimit` (`routes/family.ts`): kiểm hạn mức + chèn thành viên trong **một giao dịch**, khoá dòng `families`; dùng cho `POST /families/:fid/elders` (tạo user + gắn gia đình cùng giao dịch, không để lại tài khoản mồ côi) và `POST /families/join`. Lỗi trả `400` kèm `code: 'MEMBER_LIMIT'` và câu rõ gói/hạn mức/số hiện có.
- Test: `tests/freePlan.test.ts` (6 test: canh migration không còn nâng gói ngầm, mặc định 500MB, INSERT tường minh, hạn mức/commit/rollback), tổng 450/450.

## Đã làm (web — chỉ hiển thị)

`AddElderPage`: khung "Gói X: đang có N/M thành viên", khi đủ chỗ báo rõ + nút **Xem các gói** và khoá nút tạo; bắt `MEMBER_LIMIT` từ server. **Giữ nguyên ô số điện thoại ông bà** (và toàn bộ phần SĐT/SMS — chủ dự án yêu cầu giữ lại).

## Kiểm tra (MySQL 8 thật + Edge)

Gia đình mới ⇒ `free`/500MB; chạy lại migration 2 lần ⇒ vẫn `free` (trước khi sửa: thành `basic`); free: 4 yêu cầu tuần tự + 8 song song đều 400, thành viên = 1; basic (tối đa 3): 8 yêu cầu song song ⇒ đúng 2 thành công; join song song khi còn 1 chỗ ⇒ đúng 1 vào; giao diện free/basic đúng.

## Cần chủ dự án quyết định

1. **Dữ liệu production (CHƯA làm, cập nhật 2026-10-09 khi đã có người dùng thật):** 13 gia đình `basic` không có giao dịch Basic nên bị nâng nhầm, nhưng **không nên hạ về `free`** vì họ đang dùng 3 chỗ; đề xuất giữ nguyên, chỉ chặn tái diễn. 23 gia đình `free` đang có 2GB — giữ nguyên, không thu hẹp. Chi tiết và kết quả thử trên bản sao production: `docs/workflow/release-readiness-2026-10-09.md`.
2. **Chính sách (D1, F-001) — ĐÃ QUYẾT 2026-10-09: giữ Free = 1 thành viên, không đổi mã.** Nội dung cân nhắc ban đầu: gói Free = 1 thành viên = chỉ chính chủ ⇒ **không thêm được ông bà nào**. Từ khi lỗi nâng ngầm biến mất, gia đình mới ở gói free sẽ bị chặn ngay ông bà đầu tiên. Cần quyết: giữ như vậy, hay cho Free tối thiểu 2 chỗ (chủ + 1 ông/bà), hay cấp hạn mức beta. Sửa chỉ là đổi `PLAN_META.free.maxMembers` + `web/src/config/constants.ts`.
3. Deploy (có migration 047) — chờ cho phép.

## Status

IMPLEMENTED + verified (2026-10-08, nhánh `fix/free-plan-limits`). **Chưa deploy.**
