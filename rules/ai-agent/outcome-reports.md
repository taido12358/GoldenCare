# Outcome Reports — báo cáo `outcome2` phải luôn được cập nhật

Hai báo cáo tổng hợp cho chủ dự án (đồ án/đối tác đọc) **không phải tài liệu viết một lần**. Mỗi khi hiện trạng đổi, phải cập nhật lại, cùng phiên làm việc đó.

| File | Nội dung |
|---|---|
| `01_bao-cao-trang-thai-tinh-nang-va-bug-list.md` | Trạng thái từng tính năng (LIVE / LIVE-HẠN CHẾ / CODE-ONLY / TẠM DỪNG / CHƯA LÀM), dòng thời gian, bug list (đã sửa / còn mở), sự cố production, điều kiện beta, quyết định đang chờ |
| `02_tong-hop-ky-thuat.md` | Tốc độ tải, uptime, tỉ lệ lỗi, hiệu năng API/DB, traffic và hành vi người dùng, tài nguyên máy chủ, khoảng trống đo lường |

## Hai bản, một nội dung

- **Bản làm việc của chủ dự án:** `D:\taido\outcome2\` (ngoài repo). **Sửa ở đây trước.**
- **Bản có version trong repo:** `taido/outcome2/`. Sau khi sửa, **chép nguyên file sang đây** để hai bản giống hệt, rồi commit/push/merge `master` theo quy trình thường lệ (nhánh tính năng → `master`, `--no-ff`; chỉ merge `autodeploy` khi chủ dự án cho phép).

## Khi nào phải cập nhật

| Sự kiện | Cập nhật ở đâu |
|---|---|
| Thêm / đổi / gỡ tính năng, đổi cờ bật tắt, đổi trạng thái "Đã có / Chưa có" | File 01 §2 (bảng tính năng) + §3 (dòng thời gian) |
| Phát hiện, sửa hoặc đóng bug / phát hiện audit; có sự cố production hoặc deploy thất bại | File 01 §4 (bug list, §4.8 sự cố) + tổng số ở §1 |
| Deploy lên production (đổi commit đang chạy) | File 01 đầu trang (commit đang chạy), §2.6, §3; file 02 §2.2 (bộ đếm deploy) |
| Đổi hạ tầng: máy chủ, Cloudflare, sao lưu, giám sát, nhà cung cấp, mô hình AI | File 01 §2.5/§2.6; file 02 §2, §6, §7 |
| Quyết định mới của chủ dự án, hoặc kế hoạch mới được lập (ví dụ [cloudflare-storage-plan](../../docs/project/cloudflare-storage-plan.md)) | File 01 §2 (đánh dấu PLANNED) + §5.2 (quyết định chờ) |
| Số liệu đo thay đổi đáng kể, hoặc ít nhất **mỗi tuần một lần** khi hệ thống đang chạy | Chạy lại các phép đo của file 02 và ghi ngày đo |
| Thêm công cụ đo lường (probe uptime, analytics, giám sát lỗi) | File 02: đổi nhãn 🔴/🟡 thành 🟢 cho các chỉ số tương ứng, cập nhật §7 |

Việc cực nhỏ (sửa typo, đổi 1 dòng CSS) không cần cập nhật. Nhưng **luôn** cập nhật nếu thay đổi làm đổi một con số, một nhãn trạng thái hoặc một dòng trong bug list.

## Cách cập nhật số liệu (không bịa)

- Mọi số production lấy bằng truy vấn **chỉ đọc**; không trích dữ liệu cá nhân; không ghi mật khẩu, khoá, email thật, IP nội bộ vào báo cáo.
- Giữ nhãn độ tin cậy: 🟢 đo trực tiếp · 🟡 đo được nhưng có giới hạn · 🔴 không đo được/chỉ là ước lượng. Không "làm đẹp" con số; chỉ số nào chưa có công cụ đo thì giữ nguyên 🔴 và nói rõ lý do.
- Khi đọc lại trạng thái bug còn mở, **kiểm tra mã tại HEAD** thay vì chép lại báo cáo cũ.
- Mỗi lần cập nhật: sửa dòng "Thời điểm đo / Phạm vi" ở đầu file và thêm 1 dòng vào mục **"Lịch sử cập nhật"** cuối mỗi file (ngày, nội dung, lý do).
- Các nguồn đo và truy vấn mẫu đã dùng nằm trong file 02 (§0, §5.0, §7). Các phép đo lặp lại được: `curl` vào các URL công khai, Edge headless (FCP/LCP/CLS), `docker inspect` + thống kê MySQL trên VPS, `visit_logs`, log autodeploy `/home/deploy/autodeploy/autodeploy.log*`.

## Ngoại lệ

- Nếu không đo/cập nhật được ngay (VPS không truy cập được, bị chặn quyền…), **nói rõ trong báo cáo cuối phiên** phần nào chưa cập nhật và vì sao; ghi chú `⚠ chưa cập nhật <ngày>` vào chỗ tương ứng thay vì để số cũ trông như mới.
