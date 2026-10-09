# Hồ sơ sẵn sàng phát hành — master chưa deploy (2026-10-09)

> Production đang chạy `d019387` (autodeploy). `master` có thêm 2 tính năng/sửa lỗi cần migration. **Chưa merge `autodeploy`** — chờ chủ dự án cho phép. Hiện đã có người dùng thật nên mọi thay đổi phải được thử trên dữ liệu giống production trước.

## 1. Có gì trong bản chờ deploy

| Mục | Nội dung | Migration | Rủi ro với người dùng thật |
|---|---|---|---|
| TASK-058 | "Nhiệm vụ hôm nay" ở Trang chủ web chạy thật (thuốc mọi ông bà, báo "cần gọi/mệt", việc cần làm; tích "đã nhắc" dùng chung) | `046_task_acks` (bảng mới, chỉ thêm) | Thấp: chỉ thẻ trên Trang chủ; lỗi chỉ hiện "Không tải được" + thử lại, không chặn phần còn lại |
| TASK-059 | Gói Miễn phí không còn tự thành Basic mỗi lần deploy; hạn mức thành viên kiểm trong giao dịch (chống vượt khi gửi song song); trang Thêm ông bà hiện N/M thành viên | `047_free_plan_defaults` (đổi DEFAULT cột) + vô hiệu hoá câu UPDATE dữ liệu ở `015`/`029` | **Trung bình — xem mục 3** (đổi hành vi gói Free) |
| Tài liệu | Kế hoạch R2/video, rule outcome2, báo cáo | — | Không |

## 2. Đã thử trên bản sao dữ liệu production (không chạm production)

Bản sao = bản sao lưu `db-20261009-020001` nạp vào MySQL 8 tạm trên VPS (127.0.0.1), mã mới chạy bên trong VPS (dữ liệu không rời máy chủ); chỉ in số đếm; đã xoá toàn bộ sau khi thử.

| Kiểm tra | Kết quả |
|---|---|
| Migration mã mới chạy 2 lần liên tiếp trên 44 bảng thật | Sạch; **+1 bảng** (`task_acks`), mặc định dung lượng 2GB → 500MB; **không dòng dữ liệu nào đổi** (gói free 23 / basic 13 / premium 1 / family_plus 3 giữ nguyên) |
| So với mã cũ | Mã cũ sẽ nâng **cả 23 gia đình free** lên `basic` ở lần khởi động đó |
| 320 lệnh GET (8 màn × 40 gia đình thật, kể cả `tasks/today`, dashboard, members, memories, subscription…) | **320/320 HTTP 200** (1 lệnh `tasks/today` của tài khoản ông bà → 403 đúng thiết kế); p50 10 ms, p95 19 ms, max 354 ms |
| Thêm ông bà ở 23 gia đình free | 23/23 bị chặn đúng (400 `MEMBER_LIMIT`) |
| Thêm ông bà ở gia đình Basic còn chỗ + **SĐT liên hệ** | Tạo được, SĐT lưu (chuẩn hoá); ghép QR → phiên ông bà (200); dùng lại mã → 401; ông bà gọi `tasks/today` → 403 |
| Test tự động | 450/450; 12 lần chạy liên tiếp không lỗi (1 lần đơn lẻ từng fail không tái hiện) |

## 3. Chính sách gói Free — **ĐÃ QUYẾT (2026-10-09): giữ Free = 1 thành viên (phương án A)**

Không đổi mã vì quyết định này. Hệ quả cần biết khi deploy: 23 gia đình Free hiện có sẽ **tiếp tục** không thêm được ông bà (như production hôm nay) và phải nâng gói; trang Thêm ông bà đã giải thích rõ "Gói Miễn phí: 1/1 thành viên" kèm nút "Xem các gói". Bảng cân nhắc ban đầu giữ lại bên dưới để tham khảo.

### Bối cảnh quyết định (lưu lại)

Hiện trạng thật (bản sao 2026-10-09): **23 gia đình Free, mỗi nhà đúng 1 thành viên**, và gói Free = tối đa 1 thành viên ⇒ **không nhà Free nào thêm được ông bà** — chính trên production hiện tại cũng vậy. Trước đây "mẹo" duy nhất là lần deploy kế tiếp tự nâng họ lên Basic (lỗi). Sau khi deploy bản sửa, họ **ở lại Free** và vẫn bị chặn.

| Lựa chọn | Tác động |
|---|---|
| A. Giữ Free = 1 thành viên | Đúng bảng giá hiện hành; người dùng Free chưa thêm được ông bà → phải nâng gói (đã có PayOS) |
| **B. Free = 2 thành viên (chủ + 1 ông/bà)** — đề xuất | Cho trải nghiệm lõi (1 ông/bà) miễn phí; Basic vẫn mở thêm. Sửa 2 chỗ: `PLAN_META.free.maxMembers` (server) + `PLANS.free` (`web/src/config/constants.ts`) + dòng quảng cáo |
| C. Beta: mọi nhà được hạn mức cao khi chưa thu phí | `PAYMENTS_ENABLED=0` (nhưng tắt luôn thanh toán PayOS đang chạy) |

## 4. Dữ liệu production — đề xuất KHÔNG tự động sửa

- 13 gia đình `basic` không có giao dịch Basic (nâng nhầm). **Không nên hạ về Free:** người dùng thật đã có 3 chỗ; hạ sẽ làm mất quyền họ đang dùng. Đề xuất giữ nguyên ("cũ vẫn giữ"), chỉ chặn tái diễn (đã làm).
- 23 gia đình `free` đang có giới hạn dung lượng 2GB (không phải 500MB): **giữ nguyên**, không thu hẹp.

## 5. Các bước deploy khi được cho phép

1. `BACKUP_DIR=/home/deploy/backups bash server/scripts/backup.sh` trên VPS (DB + uploads).
2. Merge `master` → `autodeploy` (autodeploy tự build, chạy migration 046/047, healthcheck, rollback mã nếu lỗi).
3. Kiểm: `/health`, `/v1/auth/config`, đăng nhập thử bằng tài khoản quản trị `analysis` (chỉ xem), `GET tasks/today` bằng token thử, log API không lỗi; số gói trong DB không đổi (free 23 / basic 13 / …).
4. Đường lui: revert merge trên `autodeploy` (migration 046/047 chỉ thêm bảng/đổi mặc định, không phá dữ liệu; mã cũ vẫn chạy với bảng `task_acks` dư).
5. Cập nhật `STATUS.md`, log vận hành, báo cáo `outcome2`.
