# 07 — BETA READINESS (GoldenCare, 2026-10-05 · cập nhật 2026-10-05 sau khi áp bản vá)

# Quyết định cuối cùng: `CONDITIONALLY READY — CHỜ XÁC MINH`

> **Cập nhật 2026-10-05:** 17 findings (xem `06_FINDINGS.md`; F-027 nằm ở nhánh riêng chưa merge) đã được sửa trong code. Đã chạy thật: server `tsc` + 141 test xanh, web build xanh (khi chạy còn bắt thêm 3 lỗi biên dịch/test do chính bản vá gây ra và đã sửa). Chưa có test tích hợp MySQL. Verdict thay đổi từ `NOT READY` thành **`CONDITIONALLY READY — CHỜ XÁC MINH`** với điều kiện:
> 1. Chạy `tsc` + `npm test` + `npm run build` (server + web) ở môi trường có Node và xanh cả hai.
> 2. Chạy test tích hợp MySQL thật cho F-001/F-002/F-003 (tạo gia đình → thêm thành viên → join, IDOR delete, invite_code access).
> 3. Xác minh F-011 (timezone MySQL) bằng 1 câu SQL: `SELECT @@global.time_zone, NOW(), UTC_TIMESTAMP()`.
> 4. Cấu hình `EMAIL_PROVIDER=smtp` + gửi email thử thật.
> 5. Bật backup hằng ngày ra ngoài VPS + diễn tập restore 1 lần.
>
> **Nếu tất cả điều kiện trên đạt → chuyển thành `READY FOR BETA WITH CONDITIONS`.**

---

# Verdict gốc (2026-10-05, trước bản vá): `NOT READY`

Lý do ngắn gọn: 1 lỗi chặn P0 (F-001), 5 lỗi P1 (cách ly dữ liệu F-002/F-003, cron bị đầu độc F-004, báo sai an toàn thuốc F-005, cảnh báo "Gọi cho tôi" có thể bị nuốt F-006), cùng hạ tầng vận hành chưa được kiểm chứng. Điểm tổng 45/100 (Security 42, Authentication 60, Authorization 38, Reliability 45, Code quality 72).
**Lưu ý trung thực:** toàn bộ kết luận dựa trên đọc code; **không** có test/build/lint/audit nào được chạy vì máy audit không có Node/MySQL/Docker (`05_TEST_RESULTS.md`). Vì thế **không ô nào dưới đây được tích ✅** — ô `[x]` chỉ dành cho thứ đã *xác minh bằng chạy thật*. Cột "Đánh giá từ code" cho biết dự đoán.

## Checklist

| ☐/☑ | Hạng mục | Đánh giá từ code | Finding liên quan |
|---|---|---|---|
| [ ] | Login secure | **Khá** (60/100) nhưng chưa xác minh: TTL OTP theo múi giờ, cấu hình email production | F-011, F-023, F-024 |
| [ ] | OTP secure | CSPRNG ✔, đếm sai bền ✔; **plaintext + trần brute-force yếu + TTL cần xác minh** | F-011, F-023 |
| [ ] | Session secure | Access 7 ngày không thu hồi; token ở `localStorage`; refresh không nguyên tử | F-021, F-022 |
| [ ] | Authorization secure | **Không đạt** (38/100) | F-002, F-003, F-007, F-015, F-016 |
| [ ] | Family isolation | **Không đạt** — mã mời lộ xuyên nhánh, xoá file xuyên gia đình | F-002, F-003 |
| [ ] | Medication isolation | Một phần: log chỉ chủ sửa ✔; **ai cùng gia đình cũng sửa/xoá thuốc người khác** | F-016, F-004 |
| [ ] | Dashboard isolation | **Không đạt** — lộ sự kiện riêng tư, bỏ `share_health` | F-007 |
| [ ] | No critical vulnerabilities | **Không đạt** — P0 F-001 (chặn chức năng) + P1 ×5 | F-001…F-006 |
| [ ] | No high-risk data leakage | **Không đạt** — `/static` công khai gồm ảnh đơn thuốc; mã mời; sự kiện riêng tư | F-020, F-003, F-007 |
| [ ] | Build passes | **NOT VERIFIED** (không chạy được) | `05` |
| [ ] | Tests pass | **NOT VERIFIED**; và bộ test hiện có không bao phủ các lỗi trên | `05`, F-030 |
| [ ] | Production config reviewed | Đã đọc: `validateProductionEnv`, compose, nginx, `.env.production.example` — còn rủi ro F-024, F-027, F-036, F-037; **chưa** đối chiếu cấu hình thật trên VPS | |
| [ ] | Backup/restore reviewed | Đã đọc `backup.sh`/`restore.md`; **`NOT VERIFIED`** — chưa diễn tập, mặc định chỉ cục bộ, chưa thấy lịch chạy định kỳ | F-028 |

## Điều kiện để chuyển thành `READY WITH CONDITIONS`
**Bắt buộc (blocker):**
1. F-001 — bản ra mắt miễn phí phải cho phép nhiều thành viên (đổi hạn mức khi thanh toán tắt) + test tích hợp.
2. F-002, F-003 — vá cách ly xuyên gia đình/nhánh.
3. F-004 — validate `reminder_times` + cô lập lỗi theo từng thuốc trong cron.
4. F-005, F-006, F-010 — sửa thông điệp an toàn thuốc/check-in, `tag`/`renotify`/`requireInteraction` cho cảnh báo khẩn.
5. F-007, F-008, F-012 — dashboard riêng tư/múi giờ, sửa cột `photo_count`.
6. F-011 — chạy 1 truy vấn xác minh múi giờ MySQL; cố định `default-time-zone`.
7. F-024 — `EMAIL_PROVIDER=smtp` bắt buộc ở production, gửi thử thật tới hộp thư ngoài.
8. Bật **backup hằng ngày ra ngoài VPS + diễn tập restore** và giám sát lỗi tối thiểu (F-028, F-029).
9. Chạy `tsc` + `npm test` + `npm run build` (server/web) + `npm audit --omit=dev` ở môi trường có Node; ghi kết quả vào `05_TEST_RESULTS.md`.

**Nên có trước beta:** F-014, F-015, F-016 (phân quyền theo vai trò/chủ sở hữu cho thao tác xoá), F-013, F-020 (tách ảnh đơn thuốc), F-021/F-022.

**Phạm vi beta khuyến nghị sau khi đóng blocker:** 10 gia đình quen biết trước (có người hỗ trợ trực tiếp), tắt `OPENROUTER_API_KEY` & `TTS` nếu chưa duyệt (giảm F-017/F-025), không bật thanh toán, theo dõi log hằng ngày, kênh báo lỗi nhanh cho người dùng.
