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
      // Font của thiết kế Figma: Montserrat Alternates cho toàn bộ giao diện.
      fontFamily: {
        sans: ['"Montserrat Alternates"', 'system-ui', 'sans-serif'],
        display: ['"Montserrat Alternates"', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '1.125rem',
        '3xl': '1.4375rem', // 23px — bo góc thẻ/card trong Figma
        '4xl': '1.4375rem', // giữ tên cũ, cùng 23px cho nhất quán với Figma
        card: '1.4375rem',
      },
      boxShadow: {
        // Đổ bóng của Figma: offset y 12, blur 2×18.35px, spread −18 (feMorphology erode 18), đen 25%.
        card: '0 12px 36.7px -18px rgba(0, 0, 0, 0.25)',
        soft: '0 12px 36.7px -18px rgba(0, 0, 0, 0.25)',
        // Banner (Figma: blur 2×10.1px, spread −6)
        md: '0 12px 20.2px -6px rgba(0, 0, 0, 0.25)',
        lg: '0 16px 40px -14px rgba(0, 0, 0, 0.3)',
        premium: '0 12px 20.2px -6px rgba(226, 92, 49, 0.35)',
        gold: '0 12px 36.7px -18px rgba(180, 83, 9, 0.35)',
        sage: '0 12px 36.7px -18px rgba(47, 107, 68, 0.3)',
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
        // Scroll-reveal animations
        'reveal-up': 'revealUp 0.65s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'reveal-fade': 'revealFade 0.55s ease-out forwards',
        'reveal-left': 'revealLeft 0.65s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'reveal-right': 'revealRight 0.65s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'reveal-scale': 'revealScale 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) forwards',
        'count-up': 'countUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards',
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
        // Scroll-reveal keyframes
        revealUp: {
          '0%': { opacity: '0', transform: 'translateY(28px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        revealFade: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        revealLeft: {
          '0%': { opacity: '0', transform: 'translateX(-32px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        revealRight: {
          '0%': { opacity: '0', transform: 'translateX(32px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        revealScale: {
          '0%': { opacity: '0', transform: 'scale(0.88)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        countUp: {
          '0%': { opacity: '0', transform: 'translateY(12px) scale(0.9)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
      },
    },
  },
  plugins: [],
}
