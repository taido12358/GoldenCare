# 01 — EXECUTIVE SUMMARY (GoldenCare / Golden Memories, 2026-10-05)

> **Đọc điều này trước:** đây là review **tĩnh** (đọc code, schema, cấu hình deploy). Máy audit không có Node.js, git, MySQL, Docker ⇒ **không chạy được test/build/lint/typecheck/`npm audit`/API thật**; không có finding nào được tái hiện động. Mọi trạng thái `CONFIRMED` nghĩa là "chứng minh bằng đọc code, chưa chạy". Nhật ký đầy đủ: `05_TEST_RESULTS.md`. Chi tiết lỗi + cách tái hiện: `06_FINDINGS.md`.

## 1. Tổng quan project
Nền tảng gia đình cho người cao tuổi: ký ức/ảnh/lịch âm dương, lời chúc, nhắc thuốc, check-in sức khoẻ 3 trạng thái, dashboard cho con cháu, ghép tài khoản ông bà bằng QR, dòng họ nhiều nhánh, gói trả phí (PayOS — **đang tắt** ở bản ra mắt miễn phí).
Monorepo: `server/` (Node/Express/MySQL, ~7,4k dòng, 22 route ~125 endpoint), `web/` (React/Vite PWA + web admin riêng, ~18k dòng), `src/` (React Native, ~28,7k dòng). Triển khai: VPS + Cloudflare Tunnel + Docker Compose + autodeploy. Mô hình dữ liệu 2 cấp: dòng họ → gia đình (nhánh) → thành viên (`admin|member|elder`).

## 2. Điểm số (security & cách ly dữ liệu có trọng số cao)
| Hạng mục | Điểm |
|---|---|
| **Overall** | **45 / 100** |
| Security | 42 / 100 |
| Authentication | 60 / 100 |
| Authorization / data isolation | 38 / 100 |
| Reliability | 45 / 100 |
| Code quality | 72 / 100 |
| Test coverage (đánh giá, không đo) | 35 / 100 — 137 test server nhưng dùng **DB giả**; web 0 test; không route nghiệp vụ chính nào có test |

## 3. Số lượng findings
| Mức | Số lượng |
|---|---|
| **P0** | **1** |
| **P1** | **5** |
| **P2** | **24** |
| **P3** | **17** |
| INFO | 6 |

## 4. Nếu đưa GoldenCare cho 10–50 gia đình thật dùng beta **ngay hôm nay**, rủi ro lớn nhất là gì?
1. **Sản phẩm không dùng được cho gia đình có hơn 1 người (F-001, P0).** Gói Free = 1 thành viên, mọi gia đình mới ở gói Free, thanh toán tắt ⇒ *không ai join được bằng mã mời và con cháu không thể tạo tài khoản ông bà*. Người tạo gia đình đứng một mình — đúng luồng cốt lõi bị chặn.
2. **Báo sai về an toàn sức khoẻ ông bà (F-005, F-006, F-010, P1/P2).** Ông bà bỏ lỡ liều vẫn thấy "Hôm nay ông bà đã uống đủ thuốc rồi ạ. Giỏi quá!"; trợ lý nói y hệt; dashboard của con cháu tô **xanh** khi liều bị bỏ lỡ; nút "Gọi cho tôi" có thể bị **thông báo sau thay thế im lặng** (cùng `tag`) và giao diện khẳng định "Con cháu đã nhận được" dù không có người nhận. Đây là loại lỗi gây hiểu nhầm có hệ quả thật.
3. **Cách ly dữ liệu giữa các gia đình/nhánh bị thủng (F-002, F-003, F-007, F-015, F-016).** Một thành viên có thể: xem mã mời của mọi nhánh trong dòng họ và tự join; xoá **file ảnh của gia đình khác**; thấy sự kiện riêng tư và dữ liệu sức khoẻ của ông bà đã tắt chia sẻ qua dashboard; xoá/sửa kỷ niệm, ảnh, thuốc của người khác (kể cả ông bà bấm nhầm).
4. **Một dòng dữ liệu thuốc hỏng làm tê liệt cron cảnh báo của cả hệ thống (F-004).** Chỉ cần một xác nhận đơn thuốc có `reminder_times` sai kiểu ⇒ cron sinh log/đánh dấu bỏ lỡ/báo con cháu **dừng cho mọi người** (log: `[CRON MEDICATION ERROR]`).
5. **Lệch múi giờ JS/MySQL (F-011 — cần xác minh).** Nếu đúng: OTP/magic-link hiệu lực ~7 giờ thay vì 10 phút và mốc "báo khoẻ lúc…" lệch 7 giờ; ngoài ra dashboard dùng ngày UTC nên **sai số liệu thuốc 00:00–07:00** mỗi đêm (F-008, đã chắc chắn).
6. **Vận hành mù:** không giám sát lỗi, log quay vòng chỉ ~30MB, backup chưa từng được diễn tập khôi phục, migration chạy lại toàn bộ mỗi lần khởi động (F-027–F-029).

## 5. Điều gì **bắt buộc** phải sửa trước khi cho user thật dùng?
| # | Việc | Finding |
|---|---|---|
| 1 | Quyết định & sửa giới hạn gói cho beta (nâng hạn mức khi `PAYMENTS_ENABLED=false`) rồi test "tạo gia đình → thêm ông bà → join bằng mã" | F-001 |
| 2 | Vá `DELETE …/memories/:mid` (xác thực `mid` thuộc `fid` trước khi xoá file/trừ quota) | F-002 |
| 3 | Ngừng trả `invite_code` của mọi nhánh cho thành viên thường | F-003 |
| 4 | Validate `reminder_times`/ngày ở `prescriptions/:id/confirm` + bọc try/catch **từng thuốc** trong cron | F-004 |
| 5 | Sửa thông điệp "đủ thuốc" khi có `missed`; trả `missed` ở dashboard; cho ghi nhận uống muộn | F-005 |
| 6 | Push: `tag` riêng + `renotify`/`requireInteraction` cho `call_me`; sửa SW đọc `url` | F-006 |
| 7 | Dashboard: lọc sự kiện riêng tư + `share_health`, dùng giờ VN | F-007, F-008 |
| 8 | Check-in: 400 với status lạ, báo số người nhận thật, rate-limit | F-010 |
| 9 | **Xác minh** TZ MySQL/OTP TTL (1 câu SQL) và cố định `default-time-zone` | F-011 |
| 10 | Sửa `memories/search` (cột không tồn tại) | F-012 |
| 11 | Cấu hình `EMAIL_PROVIDER=smtp` + gửi thử thật; chặn `console` ở production | F-024 |
| 12 | Gia đình mồ côi khi admin cuối rời; thu hồi `group_members` | F-014, F-015 |
| 13 | Bật sao lưu hằng ngày ra ngoài VPS + **diễn tập restore 1 lần** + giám sát lỗi tối thiểu (Sentry/GlitchTip) | F-028, F-029 |
| 14 | Test tích hợp MySQL thật cho luồng gia đình/dashboard/IDOR đa gia đình trước khi merge `master→autodeploy` | F-030 |

## 6. Điều gì có thể chấp nhận sửa **sau beta** (rủi ro thấp khi 10–50 gia đình đáng tin cậy)
Token ở `localStorage`/access 7 ngày (F-021, giảm nhẹ bằng CSP); trần brute-force OTP (F-023) nếu bật cảnh báo email; SSRF `scan-image` (F-017) nếu **không** bật `OPENROUTER_API_KEY`; cache giọng nhắc thuốc (F-025) nếu `TTS_PROVIDER=none`; tất cả P3 (F-031…F-047); tối ưu N+1; refactor file lớn; thông báo trùng/đa tab (F-022) nếu người dùng chủ yếu một thiết bị; `/static` công khai (F-020) — chấp nhận tạm thời **nhưng phải** tách ảnh đơn thuốc khỏi `/static` hoặc xoá sau khi parse.

## 7. Điểm mạnh đáng giữ
Nền tảng mật mã xác thực tốt (CSPRNG, băm refresh/pairing token, link ghép QR thiết kế cẩn thận), admin tách biệt hoàn toàn, `validateProductionEnv` fail-fast, `requireFamilyMember` phủ gần hết route, lọc sự kiện riêng tư đúng ở lịch/tìm kiếm/giọng nhắc, `SELECT … FOR UPDATE` cho log thuốc, quota upload nguyên tử, idempotency, ADR/chú thích rất kỹ.

## 8. VERDICT

# `NOT READY FOR BETA`

**Lý do:** (1) có **1 lỗi chặn P0** — gia đình không thể có >1 thành viên với cấu hình bản ra mắt hiện tại; (2) có **lỗi cách ly dữ liệu nghiêm trọng (P1)** — rò mã mời xuyên nhánh và xoá file xuyên gia đình — mà theo tiêu chí của nhiệm vụ "một lỗi authorization nghiêm trọng kéo verdict xuống NOT READY"; (3) có **báo sai an toàn sức khoẻ (P1)** ở đúng tính năng cốt lõi (uống thuốc/check-in); (4) hạ tầng vận hành (backup đã kiểm chứng, giám sát, test tích hợp) **chưa đạt** cho dữ liệu sức khoẻ của người thật; (5) toàn bộ kết luận mới ở mức đọc code, chưa có bằng chứng chạy thật.
**Đường tới `READY FOR BETA WITH CONDITIONS`:** hoàn tất mục 5 (#1–#14), chạy lại `npm test`/`tsc`/`build`/`npm audit` ở môi trường có Node, và tái hiện/đóng từng Reproduction trong `06_FINDINGS.md`. Ước lượng công sức (chủ quan): 3–5 ngày cho P0/P1 + F-007/008/010/012/014/024 + test tích hợp tối thiểu, thêm ~1–2 ngày cho vận hành (backup/giám sát).

## 9. Danh sách báo cáo
`01_EXECUTIVE_SUMMARY.md` (file này) · `02_FULL_CODE_REVIEW.md` · `03_LOGIN_SECURITY_AUDIT.md` · `04_API_SECURITY_AUDIT.md` · `05_TEST_RESULTS.md` · `06_FINDINGS.md` · `07_BETA_READINESS.md`. (Các file review cũ — `REVIEW.md`, `REVIEW_FULL_2026-09-30.md`, `FIXES-APPLIED.md`, `DOCKER-STATUS.md` — được giữ nguyên.)
