# 01 — Màu sắc

**Quy tắc số 1: không hardcode màu.** Luôn lấy từ token. App → `src/theme/colors.ts`. Web → `web/tailwind.config.ts`.

---

## A. APP DI ĐỘNG (React Native) — tông XANH

Nguồn chân lý: `src/theme/colors.ts`. Dùng qua `import {Colors} from '../theme/colors'`.

### Thương hiệu
| Token | Hex | Dùng cho |
|---|---|---|
| `Colors.primary` | `#2563EB` | Màu chủ đạo: nút chính, link, tab active, header |
| `Colors.primaryDark` | `#1D4ED8` | Trạng thái nhấn, chữ trên nền `primaryLight` |
| `Colors.primaryMid` | `#3B82F6` | Điểm sáng gradient |
| `Colors.primaryLight` | `#DBEAFE` | Nền nhạt, badge, pill |
| `Colors.primarySoft` | `#EFF4FF` | Nền tint rất nhạt, trạng thái pressed, ghost button |
| `Colors.primaryGlow` | `rgba(255,255,255,0.14)` | Vòng sáng trang trí trên header brand |
| `Colors.secondary` | `#F59E0B` | Nhấn phụ (amber) |
| `Colors.secondaryLight` | `#FEF3C7` | Nền amber nhạt |

### Trạng thái (semantic)
| Token | Hex | | Token nền nhạt | Hex |
|---|---|---|---|---|
| `success` | `#10B981` | | `successLight` | `#D1FAE5` |
| `danger` | `#EF4444` | | `dangerLight` | `#FEE2E2` |
| `warning` | `#F59E0B` | | `warningLight` | `#FEF3C7` |
| `info` | `#06B6D4` | | `infoLight` | `#CFFAFE` |

### Nền & chữ
| Token | Hex | Dùng cho |
|---|---|---|
| `background` | `#F4F6FB` | Nền màn hình |
| `surface` | `#FFFFFF` | Nền thẻ/card |
| `surfaceAlt` | `#F8FAFC` | Nền phân khối nhẹ |
| `border` | `#E6EAF1` | Viền |
| `textPrimary` | `#0F172A` | Chữ chính |
| `textSecondary` | `#64748B` | Chữ phụ |
| `textMuted` | `#94A3B8` | Chữ mờ |
| `textOnPrimary` | `#FFFFFF` | Chữ trên nền primary |

### Tint nền icon/badge
`tintBlue #EFF6FF` · `tintGreen #F0FDF4` · `tintYellow #FFFBEB` · `tintRed #FFF1F2` · `tintPurple #F5F3FF` · `tintCyan #ECFEFF`

### Bóng đổ (đã hiệu chỉnh mềm, ám sắc xanh)
`shadow rgba(30,58,138,0.07)` · `shadowMd …0.10` · `shadowLg …0.14` · `shadowBrand rgba(37,99,235,0.28)` (glow dưới nút primary).
→ Dùng qua preset `Elevation` trong `src/theme/spacing.ts` (`low/mid/high/brand`), **không tự viết shadow rời**.

---

## B. WEB (React + Tailwind) — tông TEAL + VÀNG GOLD

Nguồn chân lý: `web/tailwind.config.ts`. Dùng qua class Tailwind (`bg-primary`, `text-ink`, …).

### Thương hiệu
| Class gốc | Hex | Dùng cho |
|---|---|---|
| `primary` (DEFAULT) | `#0d9488` | Teal — màu chủ đạo: nút, link, nav active |
| `primary-dark` | `#0f766e` | Hover/nhấn |
| `primary-mid` | `#14b8a6` | Điểm sáng gradient |
| `primary-light` | `#f0fdfa` | Nền teal nhạt |
| `secondary` (DEFAULT) | `#d97706` | Vàng gold — nhấn "Golden Memories" |
| `secondary-dark` | `#b45309` | |
| `secondary-light` | `#fef3c7` | |

### Trạng thái
`success #10b981 / success-light #ecfdf5` · `danger #f43f5e / danger-light #fff1f2` · `warning #f59e0b / warning-light #fffbeb` · `info #0ea5e9 / info-light #f0f9ff`

### Nền & chữ
| Class | Hex | Dùng cho |
|---|---|---|
| `bg` | `#f8fafc` | Nền trang |
| `surface` | `#ffffff` | Nền card |
| `border` | `#e2e8f0` | Viền |
| `ink` (DEFAULT) | `#0f172a` | Chữ chính |
| `ink-soft` | `#334155` | Chữ phụ đậm |
| `ink-faint` | `#94a3b8` | Chữ mờ |
| `muted` | `#64748b` | Chữ phụ |

### Tint, bóng, font
- Tint nền: `tint-blue/green/yellow/red/purple/cyan`.
- Bóng: `shadow-card` (mặc định thẻ), `shadow-md`, `shadow-lg`, `shadow-premium` (glow teal), `shadow-gold` (glow vàng).
- Font: `font-sans` = **Outfit** (fallback Inter, system-ui). Đã preload trong `index.html`.

---

## Quy tắc dùng màu (cả 2 nền tảng)

1. **Cấm hardcode** mã hex/màu trong StyleSheet (app) hay class tuỳ ý (web) — dùng token. Ngoại lệ web: gradient trang trí (`from-teal-700 via-primary …`) được phép vì Tailwind không có token cho stop trung gian.
2. **Tương phản tối thiểu WCAG AA 4.5:1** cho chữ trên nền. Chế độ Ông bà bắt buộc.
3. **Màu trạng thái đúng ngữ nghĩa:** `danger` = lỗi/xoá, `success` = hoàn tất, `warning` = cảnh báo nhẹ. Không dùng `danger` cho nút trung tính.
4. **Nút chính** = `primary`. **Nút phụ/hành động phá huỷ** mới dùng `outline`/`danger`. Một màn hình chỉ nên có **1 nút primary nổi bật**.
5. **Chữ trên nền brand** dùng `white`/`textOnPrimary` (app) hoặc `text-white` (web) — không dùng chữ tối.
