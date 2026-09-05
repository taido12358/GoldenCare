# ADR-0001: Hai frontend, hai nhận diện màu tách biệt

Date: 2026-07-02 (redesign web, chốt lại với người dùng)
Status: Superseded by [ADR-0005](ADR-0005-unified-warm-brand-identity.md) — app di động đã rebrand sang tông "Ấm Gia Đình" giống web, xem ADR-0005 để biết quyết định hiện hành. Giữ file này làm lịch sử.

## Context

Golden Memories có 2 frontend trong cùng monorepo: app di động (`src/`) và web app (`web/`). Ban đầu web dùng tông teal/gold; sau đó redesign sang "Ấm Gia Đình" (cam đào + vàng đồng + sage, nền vân gỗ thật).

## Decision

- App di động giữ tông **xanh dương** (`primary #2563EB`).
- Web giữ tông **"Ấm Gia Đình"** (cam đào `#C2410C` + vàng đồng `#A66A00` + sage).
- Hai hệ màu **không được trộn lẫn** — mỗi bên có token riêng (`src/theme/colors.ts` vs `web/tailwind.config.ts`), quy tắc chi tiết tại `Rule/01-mau-sac-app.md` và `Rule/02-mau-sac-web.md`.

## Alternatives Considered

- Dùng chung 1 bảng màu cho cả 2 frontend — bị loại vì 2 nền tảng phục vụ ngữ cảnh khác nhau (app: dùng hàng ngày, đơn giản; web: không gian duyệt/quản lý gia đình, muốn cảm giác "ấm" gần gũi hơn).

## Consequences

- Không được import/copy component có màu hardcode giữa `src/` và `web/`.
- Mọi PR đổi màu phải sửa đúng token file của module đang sửa, không sửa "tiện tay" cả hai.
