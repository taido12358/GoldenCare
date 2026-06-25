# 02 — Màu sắc: WEB (React + Vite + Tailwind)

Nhận diện **TEAL + VÀNG GOLD**. Nguồn chân lý: `web/tailwind.config.ts`.
Dùng qua class Tailwind (`bg-primary`, `text-ink`, …). **Không hardcode mã hex tuỳ ý.**

> App di động có hệ màu riêng (xanh dương) — xem [01-mau-sac-app.md](01-mau-sac-app.md). Không trộn lẫn hai hệ.

---

## Thương hiệu
| Class gốc | Hex | Dùng cho |
|---|---|---|
| `primary` (DEFAULT) | `#0d9488` | Teal — màu chủ đạo: nút, link, nav active |
| `primary-dark` | `#0f766e` | Hover/nhấn |
| `primary-mid` | `#14b8a6` | Điểm sáng gradient |
| `primary-light` | `#f0fdfa` | Nền teal nhạt |
| `secondary` (DEFAULT) | `#d97706` | Vàng gold — nhấn "Golden Memories" |
| `secondary-dark` | `#b45309` | Hover/nhấn |
| `secondary-light` | `#fef3c7` | Nền vàng nhạt |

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
| `bg` | `#f8fafc` | Nền trang |
| `surface` | `#ffffff` | Nền card |
| `border` | `#e2e8f0` | Viền |
| `ink` (DEFAULT) | `#0f172a` | Chữ chính |
| `ink-soft` | `#334155` | Chữ phụ đậm |
| `ink-faint` | `#94a3b8` | Chữ mờ |
| `muted` | `#64748b` | Chữ phụ |

## Tint nền icon/badge
`tint-blue #eff6ff` · `tint-green #f0fdf4` · `tint-yellow #fffbeb` · `tint-red #fff1f2` · `tint-purple #faf5ff` · `tint-cyan #ecfeff`

## Bóng & font
- Bóng: `shadow-card` (mặc định thẻ) · `shadow-md` · `shadow-lg` · `shadow-premium` (glow teal) · `shadow-gold` (glow vàng).
- Bo góc mở rộng: `rounded-2xl 1rem` · `rounded-3xl 1.5rem` · `rounded-4xl 2rem`.
- Font: `font-sans` = **Outfit** (fallback Inter, system-ui) — đã preload trong `web/index.html`.

## Gradient hero (PageHeader tone)
`teal` → `from-teal-700 via-primary to-emerald-600` · `gold` → `from-amber-600 via-secondary to-amber-500` · `sky` → `from-sky-600 via-info to-cyan-500` · `rose` → `from-rose-600 via-danger to-pink-500`.

---

## Quy tắc dùng màu (web)
1. **Cấm hardcode** màu tuỳ ý — dùng class token. Ngoại lệ: stop trung gian của gradient trang trí (Tailwind không có token cho stop giữa).
2. **Tương phản ≥ WCAG AA 4.5:1**.
3. **Đúng ngữ nghĩa:** `danger` = lỗi/xoá, `success` = hoàn tất, `warning` = cảnh báo nhẹ.
4. **Một trang chỉ 1 nút primary nổi bật**; nút phụ/phá huỷ dùng `outline`/`danger`.
5. **Chữ trên nền brand/gradient** dùng `text-white` — không dùng chữ tối.
