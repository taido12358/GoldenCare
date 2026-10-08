# TASK-007

## Title

Tìm kiếm toàn cục — Giai đoạn C, mục 7 của kế hoạch nâng cấp UI/UX

## Goal

Tìm được kỷ niệm/sự kiện/thành viên/lời chúc trong 1 chỗ — trước đây chỉ có `SearchEventsScreen/Page` tìm được sự kiện lịch, dữ liệu gia đình tích luỹ nhiều năm nên không đủ. Theo [`../../docs/project/ui-ux-upgrade-plan.md`](../../docs/project/ui-ux-upgrade-plan.md) mục 5 (P1) và mục 6 Giai đoạn C, mục 7.

## Scope

- **Backend**: `GET /v1/families/:fid/search?q=...` (`server/src/routes/search.ts`) — gộp 4 nguồn trong 1 lần gọi (`Promise.all`), mỗi loại giới hạn 8 kết quả:
  - `memories`: `title`/`description LIKE`.
  - `calendar_events`: `title LIKE`, **chỉ sự kiện công khai hoặc do chính người tìm tạo** (`is_private=0 OR created_by=?`) — khớp đúng luật riêng tư đã áp dụng ở `GET /:fid/events`.
  - `family_members` JOIN `users`: `name LIKE`.
  - `greetings`: `content LIKE`, **chỉ lời chúc mà chính người tìm là người gửi hoặc người nhận** (`sender_id=? OR receiver_id=?`) — lời chúc là riêng tư giữa 2 người, không phải "cả gia đình thấy" (khớp đúng luật đã áp dụng ở `GET /greetings/received`/`/sent`). Đây là điểm dễ làm sai nhất nếu không cẩn thận (dễ lộ lời chúc riêng của người khác khi search theo `family_id` một mình).
  - Dùng `LIKE` (không phải FULLTEXT/Elasticsearch) — đủ cho quy mô dữ liệu hiện tại của 1 gia đình, đúng gợi ý "chưa cần Elasticsearch" trong kế hoạch.
- **Web**: `web/src/services/searchService.ts`, `web/src/store/useSearchModalStore.ts` (tách store khỏi component vì nút mở nằm ở 2 nơi — sidebar desktop + header mobile — trong khi modal chỉ mount 1 lần, cùng pattern với `useToastStore`), `web/src/components/GlobalSearchModal.tsx` (mount ở `App.tsx` cạnh `ToastHost`, bật bằng **⌘K/Ctrl+K** từ bất kỳ đâu hoặc bấm icon 🔍). Gắn nút 🔍 vào `Layout.tsx` (sidebar + header mobile), ẩn khi `role==='elder'`.
- **App di động**: `src/services/searchService.ts`, `src/screens/search/GlobalSearchScreen.tsx` (màn riêng, debounce 300ms). Thêm `GlobalSearch` vào `HomeStackParamList` **chỉ nhánh Con cháu**, gắn nút 🔍 vào header `GrandchildHomeScreen.tsx` (cạnh chuông thông báo).
- **KHÔNG có ở giao diện Ông bà** — đúng nguyên tắc mục 3.3 kế hoạch UI/UX và Rule 05.

## Dependencies

Không thêm dependency mới.

## Affected Modules

`server/` (route mới), `src/` (app di động), `web/` (web app).

## Acceptance Criteria

- `npx tsc --noEmit` sạch ở `server/`, root (`src/`), và `web/`.
- `npm run build` (web) chạy sạch.
- `npx eslint` trên file mới/sửa: không có lỗi/warning mới (đối chiếu bằng cách so dòng cảnh báo trước/sau).
- Tìm sự kiện riêng tư (`is_private=1`) của người khác → **không** xuất hiện trong kết quả.
- Tìm lời chúc không liên quan đến mình (mình không phải sender/receiver) → **không** xuất hiện trong kết quả.
- Web: ⌘K/Ctrl+K mở được hộp tìm kiếm từ bất kỳ trang nào (trong layout có sidebar); Esc đóng lại.
- Bấm 1 kết quả → điều hướng đúng trang/màn tương ứng và đóng hộp tìm kiếm/quay về màn trước.

## Testing

Đã chạy: `tsc --noEmit` sạch cả 3 phần, `npm run build` (web) thành công, `eslint` trên file mới/sửa không có lỗi/warning mới. **Chưa** test với dữ liệu thật (đặc biệt 2 trường hợp riêng tư nêu trên — sự kiện riêng tư và lời chúc không liên quan — cần dữ liệu thật của ≥2 người dùng để verify không bị lộ) và **chưa** chạy trên thiết bị/trình duyệt thật.

## Documentation

Đã cập nhật `docs/project/ui-ux-upgrade-plan.md` (P1 mục 5 + Giai đoạn C mục 7 → IMPLEMENTED) và `tasks/state/current-state.md`.

## Status

IMPLEMENTED — code đã viết, type-check/lint/build sạch. Chưa VERIFIED (chưa test với dữ liệu thật — đặc biệt phần lọc riêng tư — chưa chạy trên thiết bị/trình duyệt).
