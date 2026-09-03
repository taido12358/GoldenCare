# Backlog

Việc đã xác định, chưa bắt đầu (chưa có file task riêng — tạo `TASK-XXX.md` khi bắt đầu làm thật).

> Sáng kiến lớn riêng — nâng cấp UI/UX + chức năng còn thiếu (PROPOSED, chưa tách task): xem [`../../docs/project/ui-ux-upgrade-plan.md`](../../docs/project/ui-ux-upgrade-plan.md) mục 6 "Lộ trình triển khai" để lấy thứ tự làm khi bắt đầu.

Thứ tự ưu tiên giảm dần cho phần hạ tầng/kỹ thuật hiện có (theo [current-state.md](../state/current-state.md)):

1. Widget màn hình chính — native module iOS/Android (backend đã có endpoint).
2. Push notification thật — FCM/APNs + `@notifee/react-native` (backend đã lưu push token).
3. Thanh toán thật — nối ZaloPay/VNPay bên cạnh MoMo (đang `mock`).
4. Storage R2 production — chỉ đổi `.env` (`STORAGE_PROVIDER=r2`), không cần sửa code.
5. SMS/Email provider thật cho production (ESMS/Twilio, SMTP) — chỉ đổi `.env`.
6. Mở rộng test coverage — hiện chỉ có `lunarCalendar.test.ts`.
7. Xác minh + hoàn tất deploy thật lên mini PC (nếu chưa chạy) — xem [`../../docs/architecture/infrastructure.md`](../../docs/architecture/infrastructure.md).
8. Viết OpenAPI spec chính thức cho backend (hiện: PLANNED, xem [`../../docs/api/README.md`](../../docs/api/README.md)).
