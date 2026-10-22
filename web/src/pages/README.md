# web/src/pages

Tất cả các trang (route) của web app.

## Cấu trúc thư mục

| Thư mục | Route | Mô tả |
|---------|-------|-------|
| `auth/` | `/login`, `/register` | Đăng nhập/đăng ký |
| `home/` | `/` | Trang chủ với tabs |
| `calendar/` | `/calendar` | Lịch âm + sự kiện |
| `photos/` | `/photos` | Album ảnh gia đình |
| `timeline/` | `/memories` | Kỷ niệm theo dòng thời gian |
| `health/` | `/health` | Sức khỏe ông bà (BMI, thuốc) |
| `greetings/` | `/greetings` | Gửi lời chúc |
| `family/` | `/family` | Quản lý nhóm gia đình |
| `settings/` | `/settings` | Cài đặt tài khoản |
| `subscription/` | `/upgrade` | Trang gói dịch vụ |
| `notifications/` | `/notifications` | Thông báo |
| `onboarding/` | `/welcome` | Hướng dẫn lần đầu |
| `assistant/` | `/assistant` | Trợ lý AI |
| `digest/` | `/digest` | Tóm tắt tuần |
| `public/` | `/p/*` | Trang public (không cần login) |
| `dev/` | `/dev/*` | Dev tools (chỉ môi trường dev) |

## Nguyên tắc

- Mỗi page là lazy-loaded qua `React.lazy()`
- Page không chứa business logic — gọi qua `services/`
- Elder pages: font size tối thiểu 18px, spacing rộng hơn
