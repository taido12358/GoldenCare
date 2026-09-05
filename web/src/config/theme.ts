/**
 * Bảng màu "Ấm Gia Đình" — NGUỒN DUY NHẤT cho mọi giá trị hex của web.
 *
 * `tailwind.config.ts` import trực tiếp object này để sinh class Tailwind
 * (bg-primary, text-danger...). Những chỗ KHÔNG dùng được class Tailwind —
 * thuộc tính SVG (`stroke`, `fill`), `<input type="color">`, style inline —
 * cũng phải import từ đây thay vì gõ lại mã hex.
 *
 * Đổi màu thương hiệu: sửa DUY NHẤT ở file này — mọi nơi (class Tailwind lẫn
 * giá trị hex thô trong TS/TSX) tự động cập nhật theo, không phải rà từng file.
 */
export const palette = {
  // "Ấm Gia Đình" — cam đào (CTA/thương hiệu chính), vàng đồng (lễ/celebratory),
  // xanh lá sage (sức khoẻ/tin cậy). Nguồn: Rule/02-mau-sac-web.md.
  primary: {
    DEFAULT: '#C2410C', // Cam đào đậm — nút chính, link, nav active
    dark: '#9A3412',
    light: '#FFE4D2', // Cam đào pastel — nền/badge
    mid: '#EA580C', // Điểm sáng gradient
  },
  secondary: {
    DEFAULT: '#A66A00', // Vàng đồng — lễ tết, lời chúc, Premium
    light: '#FFEFC2',
    dark: '#7A4E00',
  },
  // Xanh lá sage — sức khoẻ, tin cậy, "kỷ niệm" trong Lịch Âm Dương
  sage: {
    DEFAULT: '#2F6B44',
    light: '#DCEEDF',
    dark: '#1F4E30',
  },
  success: {
    DEFAULT: '#10b981',
    light: '#ecfdf5',
  },
  danger: {
    DEFAULT: '#f43f5e',
    light: '#fff1f2',
  },
  warning: {
    DEFAULT: '#f59e0b',
    light: '#fffbeb',
  },
  info: {
    DEFAULT: '#0ea5e9',
    light: '#f0f9ff',
    mid: '#22d3ee', // Điểm sáng gradient (nhạt hơn DEFAULT) — vd. thanh tiến trình uống nước
    dark: '#0284c7', // Đậm hơn DEFAULT — vd. gradient nút "Lịch sự kiện" ở trang chủ Ông bà
  },
  surface: '#FFFCF8', // Trắng ấm rất nhẹ — vẫn AAA, nhưng hoà cùng tông gỗ/kem thay vì trắng lạnh
  bg: '#FFF8F2', // Kem đào ấm — nền trang
  border: '#F0E2D3', // Viền ấm
  // #8A7A68 (giá trị cũ) chỉ đạt ~3.9–4.1:1 trên nền bg/surface — dưới ngưỡng
  // WCAG AA 4.5:1. #7F7060 đạt ~4.5–4.7:1, giữ nguyên sắc ấm.
  muted: '#7F7060', // Chữ phụ ấm
  ink: {
    DEFAULT: '#2B2118', // Đen ấm — đạt AAA trên nền kem/trắng
    soft: '#5B4A3A',
    faint: '#7F7060', // Khớp `muted` — cùng lý do tương phản ở trên
  },
  // Thang trung tính ấm — thay slate/gray trong toàn bộ web
  warm: {
    50: '#FFF8F2',
    100: '#FBEDE0',
    200: '#F0E2D3',
    300: '#DFC9AE',
    400: '#C2A688',
    500: '#A88B6C',
    900: '#3A2F22',
    950: '#2B2118',
  },
  tint: {
    blue: '#eff6ff',
    green: '#f0fdf4',
    yellow: '#fffbeb',
    red: '#fff1f2',
    purple: '#faf5ff',
    cyan: '#ecfeff',
  },
  // Dark mode ấm (chuẩn bị token — CHƯA bật UI, xem docs/project/ui-ux-upgrade-plan.md
  // mục "Giai đoạn A, mục 3" và mục 3.2 "Web — Dark mode ấm"). Nền nâu than thay vì
  // xám lạnh, giữ đúng tinh thần "Ấm Gia Đình". Chỉ dùng cho giao diện Con cháu khi
  // dark mode thật sự được bật ở Giai đoạn C — trang Ông bà giữ nguyên cố định sáng
  // theo Rule 05. `primary`/`secondary`/`sage` được làm sáng hơn bản gốc để đủ tương
  // phản khi dùng làm màu chữ/link trên nền tối — giá trị ước lượng, tinh chỉnh bằng
  // ảnh/thiết kế thật khi thực sự nối vào UI.
  dark: {
    bg: '#1E160F',
    surface: '#2B2118', // = ink.DEFAULT hiện tại — tái dùng có chủ đích
    surfaceAlt: '#342819',
    border: '#4A3B29',
    ink: '#FDF6EC',
    inkSoft: '#E4D3BC',
    inkFaint: '#B39B7E',
    primary: '#FB8A5C',
    secondary: '#E8B84B',
    sage: '#5FAE79',
  },
} as const
