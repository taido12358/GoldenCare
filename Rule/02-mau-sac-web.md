# 02 — Màu sắc: WEB (React + Vite + Tailwind)

Nhận diện **XANH RỪNG SÂU (forest green) + MINT + VÀNG ĐỒNG (gold)**, nền kem ấm.
Nguồn chân lý: `web/tailwind.config.ts`.
Dùng qua class Tailwind (`bg-primary`, `text-ink`, …). **Không hardcode mã hex tuỳ ý** — dùng thang `warm-*` thay cho `slate-*`/`gray-*`.

> App di động có hệ màu riêng (xanh dương) — xem [01-mau-sac-app.md](01-mau-sac-app.md). Không trộn lẫn hai hệ.
>
> Cập nhật 2026-07-02: đổi nền từ xám lạnh (`slate-50`) sang kem ấm, làm sâu `primary` thành xanh rừng + mint, làm sang `secondary` thành vàng đồng, bo góc lớn hơn (`3xl`/`4xl`), bóng đổ nhiều lớp (`shadow-soft`) cho card, thêm hiệu ứng "sweep" vàng/mint khi hover sidebar. Xem `web/src/styles/index.css` (`.hover-lift`, `.nav-sweep`, `.shimmer`).

---

## Thương hiệu
| Class gốc | Hex | Dùng cho |
|---|---|---|
| `primary` (DEFAULT) | `#1f6f52` | Xanh rừng sâu — màu chủ đạo: nút, link, nav active |
| `primary-dark` | `#154f3a` | Hover/nhấn |
| `primary-mid` | `#2fbf85` | Mint — điểm sáng gradient |
| `primary-light` | `#eaf7ef` | Nền mint nhạt |
| `secondary` (DEFAULT) | `#c1912b` | Vàng đồng (gold) — nhấn "Golden" trong GoldenCare |
| `secondary-dark` | `#96700f` | Hover/nhấn |
| `secondary-light` | `#fbf1d9` | Nền vàng nhạt |

## Trạng thái (semantic)
| Class | Hex | Class nền nhạt | Hex |
|---|---|---|---|
| `success` | `#10b981` | `success-light` | `#ecfdf5` |
| `danger` | `#f43f5e` | `danger-light` | `#fff1f2` |
| `warning` | `#f59e0b` | `warning-light` | `#fffbeb` |
| `info` | `#0ea5e9` | `info-light` | `#f0f9ff` |

## Nền & chữ
| Class | Hex | Dùng cho |
|---|---|---|
| `bg` | `#faf6ee` | Nền trang — kem ấm (không dùng xám lạnh) |
| `surface` | `#fffdf9` | Nền card — trắng ấm |
| `border` | `#e9dfc9` | Viền — ấm |
| `ink` (DEFAULT) | `#241d15` | Chữ chính — đen ấm |
| `ink-soft` | `#4a3f30` | Chữ phụ đậm |
| `ink-faint` | `#a89a86` | Chữ mờ |
| `muted` | `#8a7d68` | Chữ phụ |

## Thang trung tính ấm (thay `slate`/`gray`)
`warm-50 #faf6ee` · `warm-100 #f3ecdd` · `warm-200 #e9dfc9` · `warm-300 #d8c9a8` · `warm-400 #b9a687` · `warm-500 #9c8768` · `warm-900 #3a2f22` · `warm-950 #241d15`.
Dùng `bg-warm-50/100/…`, `border-warm-100/200` thay cho `bg-slate-50` v.v. — **không dùng `slate-*`/`gray-*` trực tiếp trong `web/`**.

## Tint nền icon/badge
`tint-blue #eff6ff` · `tint-green #f0fdf4` · `tint-yellow #fffbeb` · `tint-red #fff1f2` · `tint-purple #faf5ff` · `tint-cyan #ecfeff`

## Bóng & font
- Bóng: `shadow-card` (viền nhẹ, mặc định thẻ) · `shadow-soft` (nhiều lớp, mềm — dùng cho card nổi bật/hover) · `shadow-md` · `shadow-lg` · `shadow-premium` (glow xanh rừng) · `shadow-gold` (glow vàng đồng).
- Bo góc mở rộng: `rounded-2xl 1.125rem` · `rounded-3xl 1.75rem` · `rounded-4xl 2.25rem` (Card dùng mặc định `rounded-4xl`).
- Font: `font-sans` = **Outfit** (fallback Inter, system-ui) — đã preload trong `web/index.html`.
- Hiệu ứng: `.hover-lift` (nâng nhẹ + đổ bóng mềm khi hover), `.nav-sweep` (dải sáng mint→vàng chạy dọc khi hover/active mục sidebar), `.shimmer` (hiệu ứng ánh sáng chạy qua cho khung ảnh chờ/skeleton).

## Gradient hero (PageHeader tone)
`teal` → `from-primary-dark via-primary to-primary-mid` · `gold` → `from-secondary-dark via-secondary to-amber-500` · `sky` → `from-sky-600 via-info to-cyan-500` · `rose` → `from-rose-600 via-danger to-pink-500`.

---

## Quy tắc dùng màu (web)
1. **Cấm hardcode** màu tuỳ ý — dùng class token. Ngoại lệ: stop trung gian của gradient trang trí (Tailwind không có token cho stop giữa).
2. **Tương phản ≥ WCAG AA 4.5:1**.
3. **Đúng ngữ nghĩa:** `danger` = lỗi/xoá, `success` = hoàn tất, `warning` = cảnh báo nhẹ.
4. **Một trang chỉ 1 nút primary nổi bật**; nút phụ/phá huỷ dùng `outline`/`danger`.
5. **Chữ trên nền brand/gradient** dùng `text-white` — không dùng chữ tối.
