# Module Map

Cấu trúc thư mục monorepo (nguồn cập nhật hơn: root [`../../README.md`](../../README.md) mục "Cấu trúc monorepo", và [`../../taido/ChucNang.md`](../../taido/ChucNang.md) cho trạng thái chức năng).

```
GoldenCare/
├── src/          # App di động  — React Native
├── web/          # Web app      — React + Vite
├── server/       # Backend API  — Express + TypeScript + MySQL
├── supertonic/   # TTS server   — nhắc bằng giọng nói
├── Rule/         # Quy tắc thiết kế & code (màu sắc, conventions, UX)
├── db/           # Schema SQL + docker-compose cho MySQL dev nhanh
├── taido/        # Tài liệu vận hành, deploy, SRS, changelog
├── android/ ios/ # Native project của app di động
└── CLAUDE.md     # Index — xem file này trước
```

## `src/` (app di động)

`screens/` (theo domain) · `components/` · `navigation/` · `store/` (Zustand) · `services/` (axios) · `theme/` · `utils/`.

## `web/` (web app)

`pages/` (theo domain, tương đương `screens/`) · `components/` · `store/` · `services/` · `utils/` · `styles/index.css` + `tailwind.config.ts` (token màu/shadow/font).

## Cây dòng họ (ADR-0016)

- `server/src/routes/familyTree*.ts` + `memoryPersons.ts` (mỏng) → `server/src/services/familyTree/` (`access`, `redact`, `persons`, `graph`, `relations`, `kinship`, `store`, `claims`, `calendarSync`, `import`, `gedcom`, `purge`).
- `web/src/pages/family/{FamilyTreePage,PersonProfilePage,BuildTreePage}.tsx` + `web/src/components/familyTree/` + `web/src/utils/treeLayout.ts` (bố cục cây tự viết).
- Chi tiết: [family-tree-plan.md](../project/family-tree-plan.md), [OpenAPI tag `FamilyTree`](../api/openapi/openapi.yaml).

## `server/` (backend)

`src/routes/` (mỏng, theo domain: `auth`, `family`, `memory`, `calendar`, `health`, `greeting`, `subscription`, `widget`, `admin`...) · `src/services/` (logic nghiệp vụ) · `src/middleware/` · `migrations/` · `seeds/`.

Không trộn quy ước/màu sắc giữa `src/` và `web/` — xem [`../../rules/architecture/README.md`](../../rules/architecture/README.md).
