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
  // Cam thương hiệu Figma mới (Tango orange #f47b20) — CTA, hero banner, nav active.
  // dark = Flame Pea #e2603a (active nav text, hover). light = Peach Cream #fff0dc (nav pill bg, badge bg).
  primary: {
    DEFAULT: '#f47b20',
    dark: '#e2603a',    // Flame Pea — active nav text, pressed state
    light: '#fff0dc',   // Peach Cream — nav active pill bg, icon tile bg
    mid: '#ffdba8',     // warm gold mid — track, highlight
  },
  // Vàng — badge "sắp tới"
  secondary: {
    DEFAULT: '#B45309',
    light: '#FEF3C7',
    dark: '#92400E',
  },
  // Xanh lá — trạng thái thành công/sức khoẻ
  sage: {
    DEFAULT: '#2F6B44',
    light: '#DCEEDF',
    dark: '#1F4E30',
  },
  success: {
    DEFAULT: '#3bc36b', // Emerald — Figma health/done state
    light: '#D1FADF',
  },
  danger: {
    DEFAULT: '#BA1A1A',
    light: '#FFDAD6',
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
  surface: '#FFFFFF',
  bg: '#f8f5f1',      // Figma: warm cream page background
  border: '#e8ddd6',  // Figma: warm card border
  muted: '#85705e',   // Cement — Figma muted/secondary text
  ink: {
    DEFAULT: '#1f1712', // Oil — Figma dark text
    soft: '#85705e',    // Cement — secondary text
    faint: '#b9aea4',   // Silk — placeholder/disabled
  },
  // Thang ấm — 50/100 dùng cho nav pill, badge, track nền.
  warm: {
    50: '#fff9f1',
    100: '#fff0dc',   // Peach Cream — active nav pill bg
    200: '#e8ddd6',   // card border
    300: '#f8c17c',
    400: '#d9860a',
    500: '#a06d36',
    900: '#3a2a20',
    950: '#1f1712',
  },
  tint: {
    blue: '#eff6ff',
    green: '#f0fdf4',
    yellow: '#FEF3C7',
    red: '#FFDAD6',
    purple: '#faf5ff',
    cyan: '#ecfeff',
  },
  // Dark mode — tinh thần cam vàng ấm, nền nâu than. Trang Ông bà luôn ép sáng.
  dark: {
    bg: '#201a14',
    surface: '#2e2318',
    surfaceAlt: '#3d2e20',
    border: '#4e3b2a',
    ink: '#fdf6ee',
    inkSoft: '#e8d5be',
    inkFaint: '#b09070',
    primary: '#f5902e',
    secondary: '#E0A03B',
    sage: '#5FAE79',
  },
} as const
