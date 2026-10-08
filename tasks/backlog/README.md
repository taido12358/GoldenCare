# Backlog

Việc đã xác định, chưa bắt đầu (chưa có file task riêng — tạo `TASK-XXX.md` khi bắt đầu làm thật).

> Sáng kiến lớn riêng — nâng cấp UI/UX + chức năng còn thiếu: **11/17 mục đã IMPLEMENTED** (`TASK-002` → `TASK-012`, chưa VERIFIED — xem mục "Testing" mỗi task). Xem [`../../docs/project/ui-ux-upgrade-plan.md`](../../docs/project/ui-ux-upgrade-plan.md) mục 0.1 "Tổng kết tiến độ" để biết mục nào xong, mục nào còn chặn và vì sao (cần thêm dependency mới / cần test thiết bị thật / quy mô lớn nên tách kế hoạch riêng).

> Sáng kiến lớn riêng — mô hình gia đình 2 cấp (Dòng họ → Gia đình nhỏ), theo góp ý giảng viên hướng dẫn đồ án: `TASK-013`/`014`/`015` **VERIFIED** (đã deploy production), `TASK-016` IMPLEMENTED (build/cài/chạy thật OK, chưa thao tác tay do RAM máy — người dùng chấp nhận mức này). Xem [`../../docs/project/family-hierarchy-plan.md`](../../docs/project/family-hierarchy-plan.md) mục 0.1 và [ADR-0011](../../docs/decisions/ADR-0011-mo-hinh-gia-dinh-2-cap.md).

> Sáng kiến tiếp nối — xem sức khỏe cross-nhánh trong cùng dòng họ (chỉ đọc), theo yêu cầu người dùng: `TASK-017`/`018`/`019` **VERIFIED trên production thật** (kể cả case cross-nhánh thật, xem [current-state.md](../state/current-state.md)); `TASK-020` IMPLEMENTED (chưa build/test thiết bị thật). Xem [ADR-0012](../../docs/decisions/ADR-0012-suc-khoe-cross-nhanh.md). `TASK-021` (cháu tham gia nhiều nhánh — family switcher): **chỉ ghi nhận ở đây, chưa tạo file task riêng** — backend đã hỗ trợ sẵn (`family_members` many-to-many), chỉ thiếu UI switcher; tách riêng, ưu tiên thấp hơn, làm khi có yêu cầu cụ thể.

> Sáng kiến tiếp nối — gắn nhãn nhánh cho nội dung cross-nhánh + thống kê dòng họ, theo yêu cầu người dùng: `TASK-022`/`023` **VERIFIED trên production thật**; `TASK-024` (mobile) IMPLEMENTED, chưa test thiết bị thật. Xem [ADR-0013](../../docs/decisions/ADR-0013-hien-thi-nhanh-thong-ke.md).

> Sáng kiến tiếp nối — gộp trang Dòng họ + Thành viên, đưa lên điều hướng chính, theo yêu cầu người dùng: `TASK-025` (web) **VERIFIED trên production thật**; `TASK-026` (mobile) IMPLEMENTED, chưa test thiết bị thật. Xem [ADR-0014](../../docs/decisions/ADR-0014-gop-trang-dong-ho-thanh-vien.md).
> Sáng kiến mới — **Quản lý dòng họ bằng cây dòng họ (phả hệ)**: `TASK-036` → `TASK-052` (17 task, **PLANNED — chưa code**), nhặt lại "Phương án C" đã hoãn ở ADR-0011. Quyết định đề xuất: [ADR-0016](../../docs/decisions/ADR-0016-cay-gia-pha.md); kế hoạch, thứ tự, rủi ro, ước lượng: [`family-tree-plan.md`](../../docs/project/family-tree-plan.md). MVP = 036, 037, 038, 039, 040, 042, 043, 044 (+ phần đầu 049).

Thứ tự ưu tiên giảm dần cho phần hạ tầng/kỹ thuật hiện có (theo [current-state.md](../state/current-state.md)):

1. Widget màn hình chính — native module iOS/Android (backend đã có endpoint).
2. Push notification thật — FCM/APNs + `@notifee/react-native` (backend đã lưu push token).
3. Thanh toán thật — nối ZaloPay/VNPay bên cạnh MoMo (đang `mock`).
4. Storage R2 production — **cần viết code** (`services/storage.ts`, presigned PUT thật); hiện `STORAGE_PROVIDER` không được dùng trong `server/src`, ảnh lưu ổ đĩa local. **Đã có kế hoạch (PROPOSED, chờ quyết định, chưa triển khai):** [cloudflare-storage-plan.md](../../docs/project/cloudflare-storage-plan.md), [ADR-0017](../../docs/decisions/ADR-0017-luu-tru-media-cloudflare-r2.md), [TASK-056](TASK-056.md) (R2), [TASK-057](TASK-057.md) (video).
5. SMS OTP thật (eSMS/Twilio) — **cần viết client SMS** (chưa có); Email OTP qua SMTP đã có code, chỉ cần cấu hình `.env`. Bản đầu dùng Email OTP + Google nên SMS là mục sau.
6. Mở rộng test coverage — hiện chỉ có `lunarCalendar.test.ts`.
7. Deploy thật lên VPS Nhân Hòa (`goldenmemories.vn`; mini PC đã bỏ) — xem [ADR-0006](../../docs/decisions/ADR-0006-deploy-vps-nhanhoa.md) và [`../../docs/architecture/infrastructure.md`](../../docs/architecture/infrastructure.md).

~~8. Viết OpenAPI spec chính thức cho backend~~ — **Xong 2026-09-05**, xem [`../../docs/api/openapi/openapi.yaml`](../../docs/api/openapi/openapi.yaml).
