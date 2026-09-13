import { palette } from './src/config/theme'

/** @type {import('tailwindcss').Config} */
// ─── MÀU SẮC TẬP TRUNG ────────────────────────────────────────────────────────
// Nguồn thật của mọi giá trị hex là `src/config/theme.ts` (palette) — sửa màu
// thương hiệu ở đó, KHÔNG sửa hex trực tiếp ở đây. File này chỉ ánh xạ sang
// class Tailwind (bg-primary, text-danger...).
// ──────────────────────────────────────────────────────────────────────────────

// Token "lõi" (nền/chữ/viền/3 màu thương hiệu + warm-50/100, 2 sắc dùng làm nền chip/track
// phổ biến nhất) đổi theo dark mode — định nghĩa bằng CSS variable (xem `:root`/`.dark` trong
// src/styles/index.css) thay vì hex tĩnh, để vẫn hỗ trợ modifier độ trong suốt (`bg-primary/20`)
// qua cú pháp `rgb(var(...) / <alpha-value>)` chuẩn của Tailwind. Token còn lại (status:
// success/danger/warning/info, các biến thể light/dark/mid, warm-200 trở lên, tint-*) CHƯA có
// giá trị dark chuẩn bị sẵn (palette.dark chỉ định nghĩa 9 token lõi) nên giữ nguyên hex tĩnh —
// không tự đoán giá trị, để chúng luôn giữ màu sắc thật kể cả ở dark mode (chấp nhận được cho
// badge/accent/viền, xem docs/project/ui-ux-upgrade-plan.md mục 3.2).
function withOpacity(cssVar: string) {
  return ({opacityValue}: {opacityValue?: string}) =>
    opacityValue === undefined ? `rgb(var(${cssVar}))` : `rgb(var(${cssVar}) / ${opacityValue})`
}

const adaptiveColors = {
  bg: withOpacity('--color-bg'),
  surface: withOpacity('--color-surface'),
  border: withOpacity('--color-border'),
  muted: withOpacity('--color-muted'),
  ink: {
    DEFAULT: withOpacity('--color-ink'),
    soft: withOpacity('--color-ink-soft'),
    faint: withOpacity('--color-ink-faint'),
  },
  primary: {
    ...palette.primary,
    DEFAULT: withOpacity('--color-primary'),
  },
  secondary: {
    ...palette.secondary,
    DEFAULT: withOpacity('--color-secondary'),
  },
  sage: {
    ...palette.sage,
    DEFAULT: withOpacity('--color-sage'),
  },
  warm: {
    ...palette.warm,
    50: withOpacity('--color-warm-50'),
    100: withOpacity('--color-warm-100'),
  },
}

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // 'class' (không phải mặc định 'media') — dark mode bật bằng class `.dark` trên <html>
  // (xem src/store/useThemeStore.ts), để người dùng Con cháu tự chọn thay vì áp theo hệ điều
  // hành; trang Ông bà luôn bị ép sáng bất kể lựa chọn đã lưu (Rule/05-ux-ong-ba.md).
  darkMode: 'class',
  theme: {
    extend: {
      colors: {...palette, ...adaptiveColors},
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'Outfit', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Baloo 2"', '"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '1.125rem',
        '3xl': '1.75rem',
        '4xl': '2.25rem',
      },
      boxShadow: {
        // Đổ bóng nâu đậm (tông `ink` #2B2118) — làm các box nội dung nổi bật hẳn khỏi nền gỗ phía sau.
        card: '0 2px 6px rgba(43, 33, 24, 0.16), 0 16px 36px -10px rgba(43, 33, 24, 0.30)',
        soft: '0 2px 6px rgba(43, 33, 24, 0.16), 0 22px 44px -12px rgba(43, 33, 24, 0.34), 0 32px 64px -18px rgba(194, 65, 12, 0.18)',
        md: '0 8px 28px -6px rgba(43, 33, 24, 0.22), 0 4px 14px -2px rgba(43, 33, 24, 0.12)',
        lg: '0 24px 48px -12px rgba(43, 33, 24, 0.28), 0 10px 20px -4px rgba(43, 33, 24, 0.14)',
        premium: '0 10px 40px -10px rgba(194, 65, 12, 0.22)',
        gold: '0 10px 40px -10px rgba(166, 106, 0, 0.24)',
        sage: '0 10px 40px -10px rgba(47, 107, 68, 0.22)',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out forwards',
        'fade-out': 'fadeOut 0.18s ease-in forwards',
        'slide-up': 'slideUp 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'slide-right': 'slideRight 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'scale-in': 'scaleIn 0.22s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'scale-out': 'scaleOut 0.18s cubic-bezier(0.4, 0, 1, 1) forwards',
        'pop-in': 'popIn 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) 0.15s both',
        'shake': 'shake 0.4s cubic-bezier(0.36, 0.07, 0.19, 0.97)',
        'float-slow': 'floatSlow 6s ease-in-out infinite',
        'pulse-subtle': 'pulseSubtle 2s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideRight: {
          '0%': { opacity: '0', transform: 'translateX(-24px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.94) translateY(8px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        fadeOut: {
          '0%': { opacity: '1' },
          '100%': { opacity: '0' },
        },
        scaleOut: {
          '0%': { opacity: '1', transform: 'scale(1) translateY(0)' },
          '100%': { opacity: '0', transform: 'scale(0.96) translateY(6px)' },
        },
        popIn: {
          '0%': { opacity: '0', transform: 'scale(0.3)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '20%, 60%': { transform: 'translateX(-6px)' },
          '40%, 80%': { transform: 'translateX(6px)' },
        },
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        pulseSubtle: {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.96', transform: 'scale(0.98)' },
        },
      },
    },
  },
  plugins: [],
}
