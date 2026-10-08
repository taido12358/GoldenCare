# Testing Rules

Trạng thái thật: test coverage còn hẹp — chỉ có `__tests__/lunarCalendar.test.ts` (app di động). Xem [current-state.md](../../tasks/state/current-state.md) mục backlog test.

- Chạy test app di động: `npm test` (Jest).
- Trước khi coi bất kỳ thay đổi nào là xong: `npx tsc --noEmit` phải sạch (cả `src/`, `web/`, `server/`).
- Không thêm framework test mới (Cypress, Playwright...) khi chưa bàn với người dùng — hiện dự án chỉ dùng Jest.
- Khi thêm logic thuần (util, tính toán — như `lunarCalendar.ts`) nên có unit test đi kèm theo mẫu `__tests__/lunarCalendar.test.ts`.
