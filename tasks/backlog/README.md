# Backlog

Việc đã xác định, chưa bắt đầu (chưa có file task riêng — tạo `TASK-XXX.md` khi bắt đầu làm thật).

> Sáng kiến lớn riêng — nâng cấp UI/UX + chức năng còn thiếu: **11/17 mục đã IMPLEMENTED** (`TASK-002` → `TASK-012`, chưa VERIFIED — xem mục "Testing" mỗi task). Xem [`../../docs/project/ui-ux-upgrade-plan.md`](../../docs/project/ui-ux-upgrade-plan.md) mục 0.1 "Tổng kết tiến độ" để biết mục nào xong, mục nào còn chặn và vì sao (cần thêm dependency mới / cần test thiết bị thật / quy mô lớn nên tách kế hoạch riêng).

Thứ tự ưu tiên giảm dần cho phần hạ tầng/kỹ thuật hiện có (theo [current-state.md](../state/current-state.md)):

1. Widget màn hình chính — native module iOS/Android (backend đã có endpoint).
2. Push notification thật — FCM/APNs + `@notifee/react-native` (backend đã lưu push token).
3. Thanh toán thật — nối ZaloPay/VNPay bên cạnh MoMo (đang `mock`).
4. Storage R2 production — chỉ đổi `.env` (`STORAGE_PROVIDER=r2`), không cần sửa code.
5. SMS/Email provider thật cho production (ESMS/Twilio, SMTP) — chỉ đổi `.env`.
6. Mở rộng test coverage — hiện chỉ có `lunarCalendar.test.ts`.
7. Xác minh + hoàn tất deploy thật lên mini PC (nếu chưa chạy) — xem [`../../docs/architecture/infrastructure.md`](../../docs/architecture/infrastructure.md).

~~8. Viết OpenAPI spec chính thức cho backend~~ — **Xong 2026-09-05**, xem [`../../docs/api/openapi/openapi.yaml`](../../docs/api/openapi/openapi.yaml).
