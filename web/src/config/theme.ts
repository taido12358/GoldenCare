/**
 * Bảng màu web theo thiết kế Figma "GoldenMemories-Web" — NGUỒN DUY NHẤT cho mọi giá trị hex của web.
 *
 * Giá trị trích trực tiếp từ file Figma (fileKey KkoGGoXYq7HKpiYCTr0fMh): cam thương hiệu #E25C31,
 * nền hồng đào #F9DED6 (= cam 20% trên nền trắng), viền/đường kẻ #EBD8CB & #F4C4B5, nền trang
 * #F3F3F3, chữ đen, badge vàng #FEF3C7/#B45309 và đỏ #FFDAD6/#BA1A1A. Xem
 * docs/project/figma-web-spec.md và ADR-0007.
 *
 * `tailwind.config.ts` import trực tiếp object này để sinh class Tailwind
 * (bg-primary, text-danger...). Những chỗ KHÔNG dùng được class Tailwind —
 * thuộc tính SVG (`stroke`, `fill`), `<input type="color">`, style inline —
 * cũng phải import từ đây thay vì gõ lại mã hex.
 *
 * Đổi màu thương hiệu: sửa DUY NHẤT ở file này (và bộ biến CSS tương ứng trong
 * src/styles/index.css cho các token thích ứng dark mode).
 */
export const palette = {
  // Cam thương hiệu của Figma — CTA, link, nav, banner. `light` = hồng đào panel/tile icon.
  primary: {
    DEFAULT: '#E25C31',
    dark: '#C14A24', // hover/pressed (Figma không định nghĩa — sắc đậm hơn ~15%)
    light: '#F9DED6', // Hồng đào — nền tile icon, panel phải, track tiến độ
    mid: '#F4C4B5', // Hồng đào đậm — viền tile, điểm sáng gradient
  },
  // Vàng — badge "sắp tới" (Figma: nền #FEF3C7, chữ #B45309)
  secondary: {
    DEFAULT: '#B45309',
    light: '#FEF3C7',
    dark: '#92400E',
  },
  // Xanh lá — trạng thái thành công/sức khoẻ (Figma không có; giữ sắc trung tính dễ đọc)
  sage: {
    DEFAULT: '#2F6B44',
    light: '#DCEEDF',
    dark: '#1F4E30',
  },
  success: {
    DEFAULT: '#027A48',
    light: '#D1FADF',
  },
  danger: {
    DEFAULT: '#BA1A1A', // Figma: chữ badge "gấp"
    light: '#FFDAD6', // Figma: nền badge "gấp"
  },
  warning: {
    DEFAULT: '#B45309',
    light: '#FEF3C7',
  },
  info: {
    DEFAULT: '#0ea5e9',
    light: '#f0f9ff',
    mid: '#22d3ee',
    dark: '#0284c7',
  },
  surface: '#FFFFFF', // Thẻ/card trắng (Figma)
  bg: '#F3F3F3', // Nền trang (Figma: vùng nội dung giữa)
  border: '#EBD8CB', // Viền/đường kẻ (Figma)
  muted: '#4C4C4C', // Chữ phụ
  ink: {
    DEFAULT: '#000000', // Chữ chính — Figma dùng đen thuần
    soft: '#343434',
    faint: '#4C4C4C',
  },
  // Thang trung tính "hồng đào" — thay slate/gray. 100 = hồng đào Figma, 200 = viền Figma.
  warm: {
    50: '#FCEFEA',
    100: '#F9DED6',
    200: '#EBD8CB',
    300: '#F4C4B5',
    400: '#D9A08E',
    500: '#A9705C',
    900: '#343434',
    950: '#000000',
  },
  tint: {
    blue: '#eff6ff',
    green: '#f0fdf4',
    yellow: '#FEF3C7',
    red: '#FFDAD6',
    purple: '#faf5ff',
    cyan: '#ecfeff',
  },
  // Dark mode (token chuẩn bị, giữ tinh thần cam đào — nền nâu than thay vì xám lạnh). Trang Ông bà
  // luôn ép sáng (Rule 05). Giá trị ước lượng — Figma chưa có bản tối.
  dark: {
    bg: '#1B1210',
    surface: '#2A1D18',
    surfaceAlt: '#3A2A23',
    border: '#4E3B32',
    ink: '#FBF3EE',
    inkSoft: '#E6D3C8',
    inkFaint: '#B79A8B',
    primary: '#F27E58',
    secondary: '#E0A03B',
    sage: '#5FAE79',
  },
} as const
