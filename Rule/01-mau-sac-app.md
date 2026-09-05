# 01 — Màu sắc: APP DI ĐỘNG (React Native)

Nhận diện **XANH dương**. Nguồn chân lý: `src/theme/colors.ts`.
Dùng qua `import {Colors} from '../theme/colors'`. **Không hardcode mã hex trong StyleSheet.**

> Web có hệ màu riêng (teal/gold) — xem [02-mau-sac-web.md](02-mau-sac-web.md). Không trộn lẫn hai hệ.

---

## Thương hiệu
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

## Trạng thái (semantic)
| Token | Hex | Token nền nhạt | Hex |
|---|---|---|---|
| `success` | `#10B981` | `successLight` | `#D1FAE5` |
| `danger` | `#EF4444` | `dangerLight` | `#FEE2E2` |
| `warning` | `#F59E0B` | `warningLight` | `#FEF3C7` |
| `info` | `#06B6D4` | `infoLight` | `#CFFAFE` |

## Nền & chữ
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

## Tint nền icon/badge
`tintBlue #EFF6FF` · `tintGreen #F0FDF4` · `tintYellow #FFFBEB` · `tintRed #FFF1F2` · `tintPurple #F5F3FF` · `tintCyan #ECFEFF`

## Bóng đổ (mềm, ám sắc xanh)
`shadow rgba(30,58,138,0.07)` · `shadowMd …0.10` · `shadowLg …0.14` · `shadowBrand rgba(37,99,235,0.28)` (glow dưới nút primary).

→ Dùng qua preset **`Elevation`** trong `src/theme/spacing.ts` (`low/mid/high/brand`), **không tự viết shadow rời**.
→ Bo góc dùng **`Radius`** (`xs8 sm10 md14 lg18 xl24 pill999`), khoảng cách dùng **`Spacing`** (`xs4 sm8 md16 lg24 xl32 xxl48`).
→ Chuyển động dùng preset **`Duration`/`Curve`/`Spring`** trong `src/theme/motion.ts` (vd `Spring.press`/`Spring.release` cho phản hồi chạm, `Duration.fast/base/slow` cho `Animated.timing`) — **không tự đặt số `speed`/`bounciness`/`duration` rời rạc** ở từng màn hình.

---

## Quy tắc dùng màu (app)
1. **Cấm hardcode** mã hex trong StyleSheet — luôn lấy từ `Colors`.
2. **Tương phản ≥ WCAG AA 4.5:1**; chế độ Ông bà bắt buộc.
3. **Đúng ngữ nghĩa:** `danger` = lỗi/xoá, `success` = hoàn tất, `warning` = cảnh báo nhẹ.
4. **Một màn hình chỉ 1 nút primary nổi bật**; nút phụ/phá huỷ dùng `outline`/`danger`.
5. **Chữ trên nền brand** dùng `white`/`textOnPrimary` — không dùng chữ tối.
