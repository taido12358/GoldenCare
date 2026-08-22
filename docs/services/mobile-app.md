# Module: App di động (`src/`)

**Responsibility:** giao diện chính cho Con cháu (đầy đủ tính năng) và Ông bà (chế độ elder tối giản); nguồn tương tác hàng ngày qua widget màn hình chính.

**Owned Data:** không sở hữu DB riêng — toàn bộ state bền vững nằm ở `server/` (MySQL); local chỉ có MMKV cho session/cache (`useAuthStore`, `useFamilyStore`).

**API:** gọi `server/` qua `/v1` (axios, `src/services/*.ts`) — auth, family, memory, calendar, greeting, health, subscription, widget, permission.

**Dependencies:** `server/` (bắt buộc), TTS gián tiếp qua server. Không phụ thuộc `web/`.

**Scaling:** N/A — client app, không scale ngang.

**Failure Modes:** mất kết nối API → cần trạng thái offline/error rõ ràng (ErrorState component); token hết hạn → interceptor refresh, logout nếu thất bại.

**Security:** token lưu MMKV (không AsyncStorage trực tiếp), không log secret.

**Observability:** logger wrapper `src/utils/logger.ts` (no-op ở production) — không có crash reporting/analytics tích hợp (trạng thái: chưa xác nhận, kiểm tra trước khi khẳng định).

Chi tiết chức năng đã code: [`../../taido/ChucNang.md`](../../taido/ChucNang.md). Rules: [`../../rules/frontend-mobile/README.md`](../../rules/frontend-mobile/README.md).
