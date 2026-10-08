# 02 — Màu sắc: WEB (React + Vite + Tailwind)

> ⚠️ **CẬP NHẬT 2026-09-21 — [ADR-0007](../docs/decisions/ADR-0007-web-figma-redesign.md):** web đã đổi nhận diện theo thiết kế Figma. Bảng màu thật nằm ở `web/src/config/theme.ts` (nguồn duy nhất) và [docs/project/figma-web-spec.md](../docs/project/figma-web-spec.md): cam `#E25C31`, hồng đào `#F9DED6`, viền `#EBD8CB`, nền `#F3F3F3`, chữ đen, badge vàng `#FEF3C7`/`#B45309` và đỏ `#FFDAD6`/`#BA1A1A`; font Montserrat Alternates; icon Phosphor; **không còn nền/khung gỗ**. Các bảng hex "Ấm Gia Đình" bên dưới là lịch sử, KHÔNG còn đúng.

Nhận diện **"Ấm Gia Đình"**: CAM ĐÀO (primary, CTA) + VÀNG ĐỒNG (secondary, lễ/celebratory) + XANH LÁ SAGE (accent, sức khoẻ/tin cậy), nền kem đào ấm.
Nguồn chân lý: `web/tailwind.config.ts`.
Dùng qua class Tailwind (`bg-primary`, `text-ink`, …). **Không hardcode mã hex tuỳ ý** — dùng thang `warm-*` thay cho `slate-*`/`gray-*`.

> App di động dùng chung nhận diện "Ấm Gia Đình" này (xem [ADR-0005](../docs/decisions/ADR-0005-unified-warm-brand-identity.md)), token cụ thể ở [01-mau-sac-app.md](01-mau-sac-app.md) — mỗi bên giữ file token riêng, không copy hex/component thẳng giữa 2 module.
>
> Cập nhật 2026-07-02 (v2 — "Ấm Gia Đình"): đổi `primary` từ xanh rừng sang **cam đào**, thêm nhóm màu mới `sage` (xanh lá — sức khoẻ/tin cậy/nav-sweep), giữ `secondary` là vàng đồng (chỉ retune hex). Thêm font `Baloo 2` (display/headline) + `Be Vietnam Pro` (body — hỗ trợ dấu tiếng Việt tốt). Lý do đổi: dự án đã tự đánh giá lại theo brief thiết kế "gia đình ấm áp" — xem phiên bản v1 (xanh rừng+mint) trong lịch sử git nếu cần đối chiếu.

---

## Thương hiệu

| Class gốc | Hex | Dùng cho |
|---|---|---|
| `primary` (DEFAULT) | `#C2410C` | Cam đào đậm — màu chủ đạo: nút chính, link, nav active |
| `primary-dark` | `#9A3412` | Hover/nhấn |
| `primary-mid` | `#EA580C` | Điểm sáng gradient |
| `primary-light` | `#FFE4D2` | Nền cam đào pastel (badge, nav active bg) |
| `secondary` (DEFAULT) | `#A66A00` | Vàng đồng (gold) — lễ tết, lời chúc, Premium |
| `secondary-dark` | `#7A4E00` | Hover/nhấn |
| `secondary-light` | `#FFEFC2` | Nền vàng nhạt |
| `sage` (DEFAULT) | `#2F6B44` | Xanh lá sage — sức khoẻ/tin cậy, danh mục "kỷ niệm" trong Lịch Âm Dương, `.nav-sweep` |
| `sage-dark` | `#1F4E30` | Hover/nhấn |
| `sage-light` | `#DCEEDF` | Nền sage nhạt |

**Quy tắc phối 3 màu:** `primary` (cam đào) luôn là điểm nhấn hành động chính (CTA, link, nav active) — không dùng `sage`/`secondary` cho nút hành động chính. `secondary` (vàng đồng) chỉ dùng cho ngữ cảnh lễ/celebratory (Premium, ngày lễ, lời chúc). `sage` dùng cho sức khoẻ/tin cậy và làm điểm nhấn phụ (không thay thế `primary`).

## Trạng thái (semantic)
| Class | Hex | Class nền nhạt | Hex |
|---|---|---|---|
| `success` | `#10b981` | `success-light` | `#ecfdf5` |
| `danger` | `#f43f5e` | `danger-light` | `#fff1f2` |
| `warning` | `#f59e0b` | `warning-light` | `#fffbeb` |
| `info` | `#0ea5e9` | `info-light` | `#f0f9ff` |

`info-mid #22d3ee` (điểm sáng gradient, nhạt hơn `info`) · `info-dark #0284c7` (đậm hơn `info`) — dùng cho gradient 2 tông của `info` (vd. thanh tiến trình uống nước, nút "Lịch sự kiện" ở trang chủ Ông bà) thay vì `sky-*`/`cyan-*` mặc định của Tailwind.

## Nền & chữ
| Class | Hex | Dùng cho |
|---|---|---|
| `bg` | `#FFF8F2` | Nền trang — kem đào ấm |
| `surface` | `#ffffff` | Nền card — trắng sạch, nổi rõ trên nền kem |
| `border` | `#F0E2D3` | Viền — ấm |
| `ink` (DEFAULT) | `#2B2118` | Chữ chính — đen ấm, đạt AAA trên `bg`/`surface` |
| `ink-soft` | `#5B4A3A` | Chữ phụ đậm |
| `ink-faint` | `#8A7A68` | Chữ mờ |
| `muted` | `#8A7A68` | Chữ phụ |

**Elder mode (Ông bà):** chỉ dùng `ink` (không dùng `ink-faint`/`muted`) cho mọi văn bản đọc — đảm bảo AAA 7:1. Màu `*-light` (pastel) chỉ làm nền khối, không bao giờ làm màu chữ.

## Thang trung tính ấm (thay `slate`/`gray`)
`warm-50 #FFF8F2` · `warm-100 #FBEDE0` · `warm-200 #F0E2D3` · `warm-300 #DFC9AE` · `warm-400 #C2A688` · `warm-500 #A88B6C` · `warm-900 #3A2F22` · `warm-950 #2B2118`.
Dùng `bg-warm-50/100/…`, `border-warm-100/200` thay cho `bg-slate-50` v.v. — **không dùng `slate-*`/`gray-*` trực tiếp trong `web/`**.

## Dark mode (token đã chuẩn bị — CHƯA bật UI)

`darkMode: 'class'` đã bật trong `tailwind.config.ts` (không có nơi nào gắn class `.dark` hay dùng `dark:` variant — chỉ mở khoá cơ chế). Token nền/chữ tối nằm ở `palette.dark`:
`dark-bg #1E160F` · `dark-surface #2B2118` · `dark-surfaceAlt #342819` · `dark-border #4A3B29` · `dark-ink #FDF6EC` · `dark-inkSoft #E4D3BC` · `dark-inkFaint #B39B7E` · `dark-primary #FB8A5C` · `dark-secondary #E8B84B` · `dark-sage #5FAE79` (2 nhóm cuối là bản sáng hơn của `primary`/`secondary`/`sage` gốc — dùng làm màu chữ/link đủ tương phản trên nền tối; giá trị ước lượng, tinh chỉnh khi thực sự nối vào UI).
Xem [docs/project/ui-ux-upgrade-plan.md](../docs/project/ui-ux-upgrade-plan.md) mục 3.2 — khi bật thật: chỉ áp cho giao diện Con cháu, **không** áp cho trang Ông bà (giữ cố định sáng theo Rule 05).

## Tint nền icon/badge
`tint-blue #eff6ff` · `tint-green #f0fdf4` · `tint-yellow #fffbeb` · `tint-red #fff1f2` · `tint-purple #faf5ff` · `tint-cyan #ecfeff`

## Bóng, bo góc & font
- Bóng: `shadow-card` (viền nhẹ, mặc định thẻ) · `shadow-soft` (nhiều lớp, mềm — card nổi bật/hover) · `shadow-md` · `shadow-lg` · `shadow-premium` (glow cam đào) · `shadow-gold` (glow vàng đồng) · `shadow-sage` (glow sage).
- Bo góc mở rộng: `rounded-2xl 1.125rem` · `rounded-3xl 1.75rem` · `rounded-4xl 2.25rem` (Card dùng mặc định `rounded-4xl`).
- Font: `font-sans` = **Be Vietnam Pro** (fallback Outfit, Inter, system-ui) cho toàn bộ body/UI text — chọn vì xử lý dấu chồng tiếng Việt tốt hơn font hình học ở cỡ nhỏ. `font-display` = **Baloo 2** (fallback Be Vietnam Pro) — dùng cho tiêu đề lớn/hero/lời chào (bo tròn, ấm, thân thiện). Cả hai preload trong `web/index.html`.
- Hiệu ứng: `.hover-lift` (nâng nhẹ + đổ bóng mềm khi hover), `.nav-sweep` (dải sáng **sage→vàng đồng** chạy dọc khi hover/active mục sidebar), `.shimmer` (hiệu ứng ánh sáng chạy qua cho khung ảnh chờ/skeleton, dùng nền `warm-100`/`warm-200`).

## Gradient hero (PageHeader tone)
`teal` → `from-primary-dark via-primary to-primary-mid` (dùng tên `teal` giữ tương thích code cũ — nay là gradient **cam đào**) · `gold` → `from-secondary-dark via-secondary to-amber-500` · `sky` → `from-info-dark via-info to-info-mid` · `rose` → `from-rose-600 via-danger to-pink-500`.

---

## Quy tắc dùng màu (web)
1. **Cấm hardcode** màu tuỳ ý — dùng class token. Ngoại lệ: stop trung gian của gradient trang trí (Tailwind không có token cho stop giữa).
2. **Tương phản ≥ WCAG AA 4.5:1** (màn hình chuẩn) · **≥ AAA 7:1 cho văn bản chính ở chế độ Ông bà** — xem quy tắc elder mode ở mục "Nền & chữ".
3. **Đúng ngữ nghĩa:** `danger` = lỗi/xoá, `success` = hoàn tất, `warning` = cảnh báo nhẹ, `secondary` (vàng đồng) = lễ/celebratory, `sage` = sức khoẻ/tin cậy.
4. **Một trang chỉ 1 nút primary nổi bật**; nút phụ/phá huỷ dùng `outline`/`danger`.
5. **Chữ trên nền brand/gradient** dùng `text-white` — không dùng chữ tối.
