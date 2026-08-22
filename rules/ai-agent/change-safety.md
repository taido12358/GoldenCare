# Change Safety — KHÔNG ĐƯỢC LÀM

Danh sách đầy đủ (bản rút gọn nằm ở cuối `CLAUDE.md`):

- **Không dùng class component** — chỉ functional component.
- **Không hardcode màu** trong StyleSheet/Tailwind tuỳ ý — luôn từ token (`src/theme/colors.ts` hoặc `web/tailwind.config.ts`).
- **Không dùng `any`** trong TypeScript.
- **Không commit thẳng vào `master`** — tạo branch theo tính năng.
- **Không xoá ảnh người dùng khi downgrade gói** — chỉ khoá upload mới.
- **Không hiển thị thông báo thanh toán/dung lượng cho Ông bà** — chỉ cho Con cháu.
- **Không dùng `console.log` trong production** — dùng logger wrapper.
- **Không lưu token/secret trong code** — luôn qua `.env`.
- **Không trộn màu/quy ước giữa `src/` và `web/`** — hai nhận diện tách biệt, xem [ADR-0001](../../docs/decisions/ADR-0001-two-frontend-brand-separation.md).
- **Không dùng Redux hay Context API** cho state toàn cục — chỉ Zustand.
- **Không thêm thư viện UI native mới** cho app di động nếu không thật cần thiết.
- **Không tự ý bật integration thật** (R2, SMS/Email provider thật, MoMo thật) khi chưa có xác nhận từ người dùng — đây là hạ tầng có chi phí/rủi ro thật.
