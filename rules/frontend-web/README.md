# Frontend Web Rules (`web/`)

React 18 + Vite + Tailwind + React Router + Zustand.

- Cùng quy ước TypeScript/Zustand/naming với app di động — xem [`../frontend-mobile/conventions.md`](../frontend-mobile/conventions.md) và [`state-management.md`](../frontend-mobile/state-management.md) (áp dụng chung cho cả 2 frontend, chỉ khác token màu).
- Không thêm dependency mới trừ khi thật cần — giữ bundle gọn.
- Trước khi coi là xong: `npx tsc --noEmit && npm run build` phải sạch.

| File | Nội dung |
|---|---|
| [design-tokens.md](design-tokens.md) | Trỏ tới bảng màu web (tông "Ấm Gia Đình") |

Rule UX Ông bà cho web: [`../../Rule/05-ux-ong-ba.md`](../../Rule/05-ux-ong-ba.md) mục "Web".
