# Backlog

Việc đã xác định, chưa bắt đầu (chưa có file task riêng — tạo `TASK-XXX.md` khi bắt đầu làm thật).

> Sáng kiến lớn riêng — nâng cấp UI/UX + chức năng còn thiếu: **11/17 mục đã IMPLEMENTED** (`TASK-002` → `TASK-012`, chưa VERIFIED — xem mục "Testing" mỗi task). Xem [`../../docs/project/ui-ux-upgrade-plan.md`](../../docs/project/ui-ux-upgrade-plan.md) mục 0.1 "Tổng kết tiến độ" để biết mục nào xong, mục nào còn chặn và vì sao (cần thêm dependency mới / cần test thiết bị thật / quy mô lớn nên tách kế hoạch riêng).

> Sáng kiến lớn riêng — mô hình gia đình 2 cấp (Dòng họ → Gia đình nhỏ), theo góp ý giảng viên hướng dẫn đồ án: **PLANNED, chưa code**, 4 task `TASK-013` → `TASK-016`, thứ tự bắt buộc 013 → 014 → (015, 016 song song). Xem [`../../docs/project/family-hierarchy-plan.md`](../../docs/project/family-hierarchy-plan.md) mục 0.1 và [ADR-0011](../../docs/decisions/ADR-0011-mo-hinh-gia-dinh-2-cap.md).

Thứ tự ưu tiên giảm dần cho phần hạ tầng/kỹ thuật hiện có (theo [current-state.md](../state/current-state.md)):

1. Widget màn hình chính — native module iOS/Android (backend đã có endpoint).
2. Push notification thật — FCM/APNs + `@notifee/react-native` (backend đã lưu push token).
3. Thanh toán thật — nối ZaloPay/VNPay bên cạnh MoMo (đang `mock`).
4. Storage R2 production — **cần viết code** (`services/storage.ts`, presigned PUT thật); hiện `STORAGE_PROVIDER` không được dùng trong `server/src`, ảnh lưu ổ đĩa local.
5. SMS OTP thật (eSMS/Twilio) — **cần viết client SMS** (chưa có); Email OTP qua SMTP đã có code, chỉ cần cấu hình `.env`. Bản đầu dùng Email OTP + Google nên SMS là mục sau.
6. Mở rộng test coverage — hiện chỉ có `lunarCalendar.test.ts`.
7. Deploy thật lên VPS Nhân Hòa (`goldenmemories.vn`; mini PC đã bỏ) — xem [ADR-0006](../../docs/decisions/ADR-0006-deploy-vps-nhanhoa.md) và [`../../docs/architecture/infrastructure.md`](../../docs/architecture/infrastructure.md).

~~8. Viết OpenAPI spec chính thức cho backend~~ — **Xong 2026-09-05**, xem [`../../docs/api/openapi/openapi.yaml`](../../docs/api/openapi/openapi.yaml).
