# 01 — Màu sắc: APP DI ĐỘNG (React Native)

Nhận diện **"Ấm Gia Đình"** (cam đào + vàng đồng, nền kem ấm) — **dùng chung nhận diện với web**, xem [ADR-0005](../docs/decisions/ADR-0005-unified-warm-brand-identity.md). Nguồn chân lý: `src/theme/colors.ts`.
Dùng qua `import {Colors} from '../theme/colors'`. **Không hardcode mã hex trong StyleSheet.**

> Web dùng token riêng ở `web/tailwind.config.ts` (giá trị cụ thể có thể lệch nhẹ, xem [02-mau-sac-web.md](02-mau-sac-web.md)) — cùng tông nhưng **không copy hex/component thẳng giữa 2 module**, mỗi bên tự giữ token file của mình.

---

## Thương hiệu
| Token | Hex | Dùng cho |
|---|---|---|
| `Colors.primary` | `#C2410C` | Màu chủ đạo: nút chính, link, tab active, header (cam đào — mái nhà logo) |
| `Colors.primaryDark` | `#9A3412` | Trạng thái nhấn, chữ trên nền `primaryLight` |
| `Colors.primaryMid` | `#EA6A24` | Điểm sáng gradient (cam thân nhà sáng hơn) |
| `Colors.primaryLight` | `#FFEDD5` | Nền nhạt, badge, pill |
| `Colors.primarySoft` | `#FFF4E8` | Nền tint rất nhạt, trạng thái pressed, ghost button |
| `Colors.primaryGradTop` / `primaryGradBottom` | `#E8702E` / `#C2410C` | Gradient header brand (trên → dưới) |
| `Colors.primaryGlow` | `rgba(255,255,255,0.14)` | Vòng sáng trang trí trên header brand |
| `Colors.glowSoft` | `rgba(255,255,255,0.08)` | Vòng sáng trang trí thứ 2 (nhạt hơn `primaryGlow`) |
| `Colors.secondary` | `#D97706` | Vàng hổ phách — ống khói logo, nhấn phụ |
| `Colors.secondaryLight` | `#FEF3C7` | Nền vàng nhạt |

## Trạng thái (semantic)
| Token | Hex | Token nền nhạt | Hex |
|---|---|---|---|
| `success` | `#10B981` | `successLight` | `#D1FAE5` |
| `danger` | `#EF4444` | `dangerLight` | `#FEE2E2` |
| `warning` | `#F59E0B` | `warningLight` | `#FEF3C7` |
| `info` | `#0891B2` | `infoLight` | `#CFFAFE` |

## Nền & chữ
| Token | Hex | Dùng cho |
|---|---|---|
| `background` | `#FAF4EA` | Nền màn hình (kem ấm) |
| `backgroundAlt` | `#F5EDDF` | Nền phân khối nhẹ |
| `surface` | `#FFFFFF` | Nền thẻ/card |
| `surfaceAlt` / `surfaceHover` | `#FFFAF2` | Nền phụ / trạng thái hover |
| `border` | `#EEE0CC` | Viền |
| `borderLight` | `#F6ECDC` | Viền nhạt |
| `divider` | `#F1E6D4` | Đường phân cách |
| `textPrimary` | `#3B2A20` | Chữ chính (nâu ấm) |
| `textSecondary` | `#7A6455` | Chữ phụ |
| `textMuted` (= `textLight`) | `#7E6D5F` | Chữ mờ — đã tinh chỉnh để đạt WCAG AA ≥4.5:1 trên nền kem/trắng (giá trị cũ `#A8917E` chỉ ~2.7:1, KHÔNG dùng lại) |
| `textOnPrimary` | `#FFFFFF` | Chữ trên nền primary |
| `textOnDark` | `#FFF9F0` | Chữ trên nền tối/overlay |

## Tint nền icon/badge
`tintBlue #FFF1E4` · `tintGreen #F0FDF4` · `tintYellow #FFFBEB` · `tintRed #FFF1F2` · `tintPurple #F5F3FF` · `tintCyan #ECFEFF`
(Lưu ý: `tintBlue` chỉ là **tên token**, giá trị hex thực tế là cam nhạt — không phải màu xanh; giữ tên để tương thích ngược, tránh phá vỡ chỗ đang dùng.)

## Bóng đổ (mềm, ám sắc nâu/cam thương hiệu)
`shadow rgba(120,53,15,0.07)` · `shadowMd …0.10` · `shadowLg …0.14` · `shadowBrand rgba(194,65,12,0.30)` (glow dưới nút primary).

## Overlay (nền tối cho header brand / photo viewer / modal)
`overlay rgba(46,26,13,0.4)` · `overlayLight rgba(46,26,13,0.15)` · `overlayDimmer rgba(0,0,0,0.4)` · `overlayDark rgba(0,0,0,0.5)` · `overlayDarker rgba(0,0,0,0.6)` · `overlayOnDark rgba(255,255,255,0.15)` · `overlayOnDarkMid rgba(255,255,255,0.18)` · `overlayOnDarkStrong rgba(255,255,255,0.28)` · `overlayOnDarkBorder rgba(255,255,255,0.5)` — dùng cho chữ/nền phụ/viền trên nền brand tối.

→ Dùng qua preset **`Elevation`** trong `src/theme/spacing.ts` (`low/mid/high/brand`), **không tự viết shadow rời**.
→ Bo góc dùng **`Radius`** (`xs8 sm10 md14 lg18 xl24 pill999`), khoảng cách dùng **`Spacing`** (`xs4 sm8 md16 lg24 xl32 xxl48`).
→ Chuyển động dùng preset **`Duration`/`Curve`/`Spring`** trong `src/theme/motion.ts` (vd `Spring.press`/`Spring.release` cho phản hồi chạm, `Duration.fast/base/slow` cho `Animated.timing`) — **không tự đặt số `speed`/`bounciness`/`duration` rời rạc** ở từng màn hình.

---

## Quy tắc dùng màu (app)
1. **Cấm hardcode** mã hex trong StyleSheet — luôn lấy từ `Colors`. Nếu cần 1 màu overlay/rgba chưa có token tương ứng, thêm token mới vào `colors.ts` thay vì viết rời trong màn hình.
2. **Tương phản ≥ WCAG AA 4.5:1**; chế độ Ông bà bắt buộc.
3. **Đúng ngữ nghĩa:** `danger` = lỗi/xoá, `success` = hoàn tất, `warning` = cảnh báo nhẹ.
4. **Một màn hình chỉ 1 nút primary nổi bật**; nút phụ/phá huỷ dùng `outline`/`danger`.
5. **Chữ trên nền brand** dùng `white`/`textOnPrimary` — không dùng chữ tối.
