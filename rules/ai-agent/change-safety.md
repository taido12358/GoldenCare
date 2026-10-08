# Change Safety — KHÔNG ĐƯỢC LÀM

Danh sách đầy đủ (bản rút gọn nằm ở cuối `CLAUDE.md`):

- **Không dùng class component** — chỉ functional component.
- **Không hardcode màu** trong StyleSheet/Tailwind tuỳ ý — luôn từ token (`src/theme/colors.ts` hoặc `web/tailwind.config.ts`).
- **Không dùng `any`** trong TypeScript.
- **Không commit thẳng vào `master` hay `autodeploy`** — làm trên branch tính năng → merge vào `master` (nhánh chính) → chỉ khi chắc chắn không lỗi mới merge `master` vào `autodeploy` (tự deploy production). **Không tự merge/push `autodeploy` khi người dùng chưa đồng ý cho đợt đó.** Chi tiết: [`../devops/README.md`](../devops/README.md).
- **Không xoá ảnh người dùng khi downgrade gói** — chỉ khoá upload mới.
- **Không hiển thị thông báo thanh toán/dung lượng cho Ông bà** — chỉ cho Con cháu.
- **Không dùng `console.log` trong production** — dùng logger wrapper.
- **Không lưu token/secret trong code** — luôn qua `.env`.
- **Không copy màu/component thẳng giữa `src/` và `web/`** — cùng chung nhận diện "Ấm Gia Đình" nhưng mỗi bên giữ token file riêng (`src/theme/colors.ts` vs `web/tailwind.config.ts`), xem [ADR-0005](../../docs/decisions/ADR-0005-unified-warm-brand-identity.md) (thay thế [ADR-0001](../../docs/decisions/ADR-0001-two-frontend-brand-separation.md)).
- **Không dùng Redux hay Context API** cho state toàn cục — chỉ Zustand.
- **Không thêm thư viện UI native mới** cho app di động nếu không thật cần thiết.
- **Không tự ý bật integration thật** (R2, SMS/Email provider thật, MoMo thật) khi chưa có xác nhận từ người dùng — đây là hạ tầng có chi phí/rủi ro thật.
