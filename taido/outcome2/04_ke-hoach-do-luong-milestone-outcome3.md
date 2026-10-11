# Kế hoạch Đo lường & Milestone — Outcome 3

> **Lập bởi:** Đỗ Tiến Tài · **Ngày:** 2026-10-11  
> **Sản phẩm:** Golden Memories (goldenmemories.vn)  
> **Giai đoạn:** Tuần 7–10 (12/10 – 12/11/2026) → báo cáo cuối môn EXE  
> **Baseline đo ngày 2026-10-08:** 30 tài khoản (đa số demo), 17 gia đình, 0đ doanh thu thật, WAU 14, bounce rate 53.9%

---

## 1. Khung đo lường — 5 nhóm chỉ số

### 1.1 Tăng trưởng người dùng (Growth)

| Chỉ số | Cách đo | Baseline (10-10) | Mục tiêu W7 | Mục tiêu W8 | Mục tiêu W9 | Mục tiêu W10 |
|---|---|:-:|:-:|:-:|:-:|:-:|
| Tổng tài khoản thật | DB: `users` (loại demo) | 30 | 40 | 60 | 80 | 100 |
| Tổng gia đình thật | DB: `families` | 17 | 22 | 30 | 40 | 50 |
| WAU (hoạt động 7 ngày) | DB: `visit_logs` | 14 | 18 | 25 | 35 | 45 |
| New users/tuần | DB: `users.created_at` | ~2–3 | 5 | 8 | 12 | 15 |
| 7-ngày retention | Users quay lại trong 7 ngày / new users | ~33% | 40% | 45% | 50% | 55% |

### 1.2 Gắn kết người dùng (Engagement)

| Chỉ số | Cách đo | Baseline | Mục tiêu W10 |
|---|---|:-:|:-:|
| Bounce rate (web) | `visit_logs` — phiên chỉ 1 lượt | 53.9% | < 40% |
| % truy cập chưa đăng nhập | `visit_logs.user_id IS NULL` | 59% | < 45% |
| Kỷ niệm tạo mới / tuần | DB: `memories.created_at` | ~3 | ≥ 15 |
| Ảnh upload / tuần | DB: `photos.created_at` | ~10 | ≥ 40 |
| Thuốc logged / tuần | DB: `medication_logs` | ~50 (nhiều demo) | ≥ 30 thật |
| Sự kiện lịch tạo mới / tuần | DB: `calendar_events` | ~2 | ≥ 10 |
| Lời chúc gửi / tuần | DB: `greetings` | ~1–2 | ≥ 5 |
| Onboarding completion rate | `onboarding_done` flag | 0% (chưa có guide) | ≥ 70% |

### 1.3 Chất lượng sản phẩm (Product Quality)

| Chỉ số | Cách đo | Baseline | Mục tiêu W10 |
|---|---|:-:|:-:|
| Uptime (tính từ go-live) | VPS + Cloudflare Tunnel; container uptime | ~99.9% ước lượng | ≥ 99.5% (đo thật) |
| API error rate (5xx) | Server logs — hiện không đo được | Không có | < 0.1% |
| LCP mobile (trang chủ) | Lighthouse / PageSpeed | 4.1s (kém) | < 2.5s (tốt) |
| CLS mobile | Lighthouse | 0.59 (kém) | < 0.1 (tốt) |
| Lighthouse Performance Score | Lighthouse desktop + mobile | Chưa đo đủ | ≥ 85 mobile |
| Test coverage (server) | `npm test` coverage | 450/450 (100% pass) | 100% pass + không regression |
| Critical bug mở | Bug list §4 bảo mật | 28 còn (11 P2 + 17 P3) | ≤ 10 P3 còn |

### 1.4 Thương mại hóa (Business / Revenue)

| Chỉ số | Cách đo | Baseline | Mục tiêu W10 |
|---|---|:-:|:-:|
| Doanh thu thật | DB: `transactions.status='success'` | 0đ (7 test ~20k) | ≥ 500.000đ |
| Gia đình trả phí | DB: `subscriptions.expires_at IS NOT NULL` | 0 | ≥ 3 |
| Tỷ lệ chuyển đổi free → paid | Paid / total families | 0% | ≥ 5% |
| CAC (cost per acquisition) | Chi phí marketing / new users | Không đo | < 50.000đ/user |

### 1.5 Xác thực thị trường (Market Validation)

| Chỉ số | Cách đo | Baseline | Mục tiêu W10 |
|---|---|:-:|:-:|
| NPS (Net Promoter Score) | Khảo sát Google Form sau dùng thử | Chưa đo | ≥ 7/10 |
| User feedback tích cực | Ghi nhận phỏng vấn 5 người | 0 phỏng vấn chính thức | ≥ 3 positive quotes |
| Feature adoption (core) | % users dùng ≥ 3 tính năng cốt lõi | ~30% ước lượng | ≥ 60% |
| Referral (giới thiệu) | Tài khoản đăng ký từ link người dùng khác | 0 | ≥ 5 |

---

## 2. Milestone theo tuần

### Milestone W7 (12–19/10): "UX hoàn thiện, ngôn ngữ ấm áp"
- [ ] 6 tính năng feedback đã deploy lên production
- [ ] 40 tài khoản thật (tăng 10)
- [ ] Bounce rate < 50%
- [ ] Onboarding guide hoạt động, completion rate có thể đo
- [ ] Tích hợp kỷ niệm vào lịch hoàn chỉnh

**Bằng chứng (evidence):** commit hash + admin dashboard screenshot + số liệu DB

### Milestone W8 (20–27/10): "AI-assist, ít thao tác hơn"
- [ ] 60 tài khoản thật
- [ ] Batch upload hoạt động (≥ 5 user dùng tính năng mới)
- [ ] FAB quick-add giảm trung bình 2 bước so với trước
- [ ] Smart suggest hoạt động (đo qua % lần gợi ý được chọn ≥ 30%)

**Bằng chứng:** demo video 2 phút + analytics event (nếu đã setup)

### Milestone W9 (28/10–4/11): "Giao diện sống động, thân thiện"
- [ ] 80 tài khoản thật
- [ ] Page transitions hoạt động trên tất cả navigation chính
- [ ] Empty states có illustration trên 5 trang trống
- [ ] CLS mobile < 0.3 (cải thiện từ 0.59 baseline)
- [ ] 7-day retention ≥ 45%

**Bằng chứng:** Lighthouse report trước/sau + screen recording

### Milestone W10 (5–12/11): "Demo-ready, traction thật"
- [ ] 100 tài khoản thật
- [ ] ≥ 3 gia đình trả phí (≥ 500.000đ doanh thu thật)
- [ ] LCP mobile < 2.5s
- [ ] Hoàn thành user testing với ≥ 5 người dùng ngoài nhóm
- [ ] NPS ≥ 7/10 từ khảo sát
- [ ] Pitch deck + demo script hoàn chỉnh
- [ ] Báo cáo Outcome 3 đầy đủ evidence

---

## 3. Hệ thống thu thập số liệu

### 3.1 Đã có (có thể truy vấn ngay)
- `visit_logs` — lưu lượng, bounce, unauthenticated
- `users`, `families` — số tài khoản, tăng trưởng
- `memories`, `photos`, `calendar_events`, `greetings` — engagement nội dung
- `medication_logs` — adherence thuốc
- `transactions` — doanh thu
- **Admin dashboard** (adminexe.goldenmemories.vn) — tất cả số trên theo realtime

### 3.2 Cần thiết lập trong W7-W8
| Công cụ | Mục đích | Deadline |
|---|---|---|
| Google Analytics 4 hoặc Plausible | Funnel đăng ký → tạo gia đình → kỷ niệm đầu | W8 |
| Uptime monitor (UptimeRobot free) | Đo uptime thật từ bên ngoài — hiện chỉ ước lượng | W7 |
| Google Form khảo sát NPS | Thu thập feedback sau user testing | W9 |
| Sentry (free tier) hoặc server log cố định | Đo error rate thật (hiện log mất sau mỗi deploy) | W8 |

### 3.3 Dashboard đo lường
Trang admin (`/admin/overview`) đã có:
- Tổng users, WAU, visits/ngày
- Bounce rate + unauthenticated %  
- Nội dung (kỷ niệm, ảnh, sự kiện, thuốc)
- Sức khỏe (hồ sơ, BMI)
- **Nút "Xuất PDF"** để chụp báo cáo tức thì

---

## 4. Kế hoạch báo cáo Outcome 3

### 4.1 Cấu trúc báo cáo (gợi ý theo format EXE)

```
I. Tóm tắt sản phẩm (1 trang)
   - Vấn đề giải quyết
   - Giải pháp & USP
   - Trạng thái sản phẩm hiện tại

II. Traction & Số liệu (2 trang)
   - Growth chart (users theo tuần)
   - Engagement metrics
   - Screenshot admin dashboard
   - Testimonial từ user testing

III. Business Model (1 trang)
   - Mô hình freemium (Free / Basic / Premium)
   - Doanh thu thực tế
   - Unit economics dự kiến

IV. Technical Milestone (1 trang)
   - Commits, features, test coverage
   - Hiệu suất: LCP, CLS trước/sau
   - Security audit đã sửa

V. Roadmap tới (1 trang)
   - Q1/2027: mobile app, 500 users
   - Q2/2027: 2000 users, breakeven
```

### 4.2 Evidence template

Mỗi chỉ số quan trọng cần **3 lớp bằng chứng**:
1. **Screenshot** từ admin dashboard tại thời điểm báo cáo
2. **SQL query** + kết quả (để giảng viên verify được)
3. **Nhận xét / quote** từ người dùng thật

---

## 5. Rủi ro đo lường & phương án

| Rủi ro | Xác suất | Phương án |
|---|:-:|---|
| Không đủ 100 user thật vào W10 | Cao | Mục tiêu thực tế = 50 user thật + số liệu tăng trưởng theo tuần có hướng đi lên |
| Doanh thu thật không đạt 500k | Cao | Thay thế = proof-of-concept payment: 1–2 giao dịch thật + kế hoạch pricing rõ ràng |
| User testing không đủ 5 người | Trung bình | Fallback = 3 người + 1 survey Google Form anonymous |
| Analytics không setup kịp | Thấp | Dùng `visit_logs` hiện có — đã có API trên admin dashboard |
