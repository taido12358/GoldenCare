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
// success/danger/warning/info + light, secondary/sage light/dark, warm-200/300, tint-*) có bản tối từ bước 10
// (thiết kế `12 · Giao diện tối`, xem src/styles/index.css). Còn lại (mid, warm-400+, info.dark/mid…) giữ hex tĩnh.
function withOpacity(cssVar: string) {
  return ({opacityValue}: {opacityValue?: string}) =>
    opacityValue === undefined ? `rgb(var(${cssVar}))` : `rgb(var(${cssVar}) / ${opacityValue})`
}

const adaptiveColors = {
  bg: withOpacity('--color-bg'),
  surface: withOpacity('--color-surface'),
  border: withOpacity('--color-border'),
  muted: withOpacity('--color-muted'),
  'on-primary': withOpacity('--color-on-primary'),
  ink: {
    DEFAULT: withOpacity('--color-ink'),
    soft: withOpacity('--color-ink-soft'),
    faint: withOpacity('--color-ink-faint'),
  },
  primary: {
    ...palette.primary,
    DEFAULT: withOpacity('--color-primary'),
    dark: withOpacity('--color-primary-dark'),
    light: withOpacity('--color-primary-light'),
  },
  secondary: {
    ...palette.secondary,
    DEFAULT: withOpacity('--color-secondary'),
    light: withOpacity('--color-secondary-light'),
    dark: withOpacity('--color-secondary-dark'),
  },
  sage: {
    ...palette.sage,
    DEFAULT: withOpacity('--color-sage'),
    light: withOpacity('--color-sage-light'),
    dark: withOpacity('--color-sage-dark'),
  },
  // Bước 10: trạng thái + tint thích ứng giao diện tối (giá trị sáng không đổi — xem src/styles/index.css).
  success: { ...palette.success, DEFAULT: withOpacity('--color-success'), light: withOpacity('--color-success-light') },
  danger: { ...palette.danger, DEFAULT: withOpacity('--color-danger'), light: withOpacity('--color-danger-light') },
  warning: { ...palette.warning, DEFAULT: withOpacity('--color-warning'), light: withOpacity('--color-warning-light') },
  info: { ...palette.info, DEFAULT: withOpacity('--color-info'), light: withOpacity('--color-info-light') },
  tint: {
    blue: withOpacity('--color-tint-blue'),
    green: withOpacity('--color-tint-green'),
    yellow: withOpacity('--color-tint-yellow'),
    red: withOpacity('--color-tint-red'),
    purple: withOpacity('--color-tint-purple'),
    cyan: withOpacity('--color-tint-cyan'),
  },
  warm: {
    ...palette.warm,
    50: withOpacity('--color-warm-50'),
    100: withOpacity('--color-warm-100'),
    200: withOpacity('--color-warm-200'),
    300: withOpacity('--color-warm-300'),
  },
  tree: {
    male: withOpacity('--color-tree-male'),
    female: withOpacity('--color-tree-female'),
    unknown: withOpacity('--color-tree-unknown'),
    deceased: withOpacity('--color-tree-deceased'),
    edge: withOpacity('--color-tree-edge'),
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
        // Thiết kế đã nghiệm thu: Nunito cho chữ thân, Baloo 2 cho tiêu đề.
        sans: ['Nunito', 'system-ui', 'sans-serif'],
        display: ['"Baloo 2"', 'Nunito', 'system-ui', 'sans-serif'],
      },
      // Thang bo góc của thiết kế: 8/12/16/20/24/28/32 + 999 (nút bo tròn = rounded-full).
      // lg 8 · xl 12 · 2xl 16 · [20] · 3xl 24 · 4xl 28 · 5xl 32. Thẻ dùng 24.
      borderRadius: {
        '2xl': '1rem',
        '2.5xl': '1.25rem',
        '3xl': '1.5rem',
        '4xl': '1.75rem',
        '5xl': '2rem',
        card: '1.5rem',
      },
      boxShadow: {
        // Đổ bóng của Figma: offset y 12, blur 2×18.35px, spread −18 (feMorphology erode 18), đen 25%.
        card: '0 12px 36.7px -18px rgba(0, 0, 0, 0.25)',
        soft: '0 12px 36.7px -18px rgba(0, 0, 0, 0.25)',
        // Banner (Figma: blur 2×10.1px, spread −6)
        md: '0 12px 20.2px -6px rgba(0, 0, 0, 0.25)',
        lg: '0 16px 40px -14px rgba(0, 0, 0, 0.3)',
        premium: '0 12px 20.2px -6px rgba(244, 123, 32, 0.35)',
        gold: '0 12px 36.7px -18px rgba(180, 83, 9, 0.35)',
        sage: '0 12px 36.7px -18px rgba(47, 107, 68, 0.3)',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out forwards',
        'fade-out': 'fadeOut 0.18s ease-in forwards',
        'slide-up': 'slideUp 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'slide-right': 'slideRight 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'scale-in': 'scaleIn 0.22s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'drawer-in': 'drawerIn 0.42s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'drawer-out': 'drawerOut 0.28s cubic-bezier(0.4, 0, 1, 1) forwards',
        'backdrop-in': 'backdropIn 0.28s ease-out forwards',
        'scale-out': 'scaleOut 0.18s cubic-bezier(0.4, 0, 1, 1) forwards',
        'pop-in': 'popIn 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) 0.15s both',
        'shake': 'shake 0.4s cubic-bezier(0.36, 0.07, 0.19, 0.97)',
        'float-slow': 'floatSlow 6s ease-in-out infinite',
        'pulse-subtle': 'pulseSubtle 2s ease-in-out infinite',
        // Banner 20/10 trên trang giới thiệu (chuyển động liên tục để thu hút chú ý)
        'bg-shift': 'bgShift 14s ease-in-out infinite',
        'petal-fall': 'petalFall 9s linear infinite',
        'sheen': 'sheen 2.8s ease-in-out infinite',
        'ring-pulse': 'ringPulse 1.8s ease-out infinite',
        'env-bob': 'envBob 3.6s ease-in-out infinite',
        'flap-open': 'flapOpen 3.6s ease-in-out infinite',
        'card-rise': 'cardRise 3.6s ease-in-out infinite',
        'glow-pulse': 'glowPulse 3s ease-in-out infinite',
        'marquee': 'marquee 26s linear infinite',
        'heart-beat': 'heartBeat 1.6s ease-in-out infinite',
        // Scroll-reveal animations
        'reveal-up': 'revealUp 0.65s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'reveal-fade': 'revealFade 0.55s ease-out forwards',
        'reveal-left': 'revealLeft 0.65s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'reveal-right': 'revealRight 0.65s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'reveal-scale': 'revealScale 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) forwards',
        'count-up': 'countUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        // Admin micro-interactions
        'row-flash': 'rowFlash 0.7s ease-out forwards',
        'ripple-out': 'rippleOut 0.55s cubic-bezier(0, 0.2, 0.8, 1) forwards',
        'check-draw': 'checkDraw 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'number-pop': 'numberPop 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) forwards',
        'slide-down': 'slideDown 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'bounce-in': 'bounceIn 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) forwards',
      },
      keyframes: {
        drawerIn: {
          '0%':   { opacity: '0.5', transform: 'translateX(100%)' },
          '100%': { opacity: '1',   transform: 'translateX(0)' },
        },
        drawerOut: {
          '0%':   { opacity: '1', transform: 'translateX(0)' },
          '100%': { opacity: '0', transform: 'translateX(100%)' },
        },
        backdropIn: {
          '0%':   { opacity: '0' },
          '100%': { opacity: '1' },
        },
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
        bgShift: {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        petalFall: {
          '0%': { transform: 'translate3d(0,-12vh,0) rotate(0deg)', opacity: '0' },
          '8%': { opacity: '0.9' },
          '50%': { transform: 'translate3d(var(--drift, 30px),40%,0) rotate(200deg)' },
          '92%': { opacity: '0.8' },
          '100%': { transform: 'translate3d(calc(var(--drift, 30px) * -0.6),110%,0) rotate(420deg)', opacity: '0' },
        },
        sheen: {
          '0%': { transform: 'translateX(-130%) skewX(-20deg)' },
          '55%, 100%': { transform: 'translateX(260%) skewX(-20deg)' },
        },
        ringPulse: {
          '0%': { transform: 'scale(1)', opacity: '0.55' },
          '100%': { transform: 'scale(1.5)', opacity: '0' },
        },
        envBob: {
          '0%, 100%': { transform: 'translateY(0) rotate(-2deg)' },
          '50%': { transform: 'translateY(-12px) rotate(2deg)' },
        },
        flapOpen: {
          // z-index đổi theo: nắp đóng nằm trên thiệp; nắp lật lên thì nằm dưới thiệp để thiệp trồi ra không bị che
          '0%, 12%, 100%': { transform: 'scaleY(1)', zIndex: '5' },
          '38%, 70%': { transform: 'scaleY(-0.9)', zIndex: '1' },
        },
        cardRise: {
          '0%, 14%, 100%': { transform: 'translateY(26%)' },
          '42%, 68%': { transform: 'translateY(-34%)' },
        },
        glowPulse: {
          '0%, 100%': { opacity: '0.55', transform: 'scale(1)' },
          '50%': { opacity: '0.95', transform: 'scale(1.12)' },
        },
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        heartBeat: {
          '0%, 100%': { transform: 'scale(1)' },
          '14%': { transform: 'scale(1.22)' },
          '28%': { transform: 'scale(1)' },
          '42%': { transform: 'scale(1.16)' },
          '70%': { transform: 'scale(1)' },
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
        // Admin micro-interaction keyframes
        rowFlash: {
          '0%':   { backgroundColor: 'rgb(var(--color-primary) / 0.12)' },
          '60%':  { backgroundColor: 'rgb(var(--color-primary) / 0.06)' },
          '100%': { backgroundColor: 'transparent' },
        },
        rippleOut: {
          '0%':   { transform: 'scale(0)', opacity: '0.5' },
          '100%': { transform: 'scale(2.5)', opacity: '0' },
        },
        checkDraw: {
          '0%':   { strokeDashoffset: '24', opacity: '0' },
          '40%':  { opacity: '1' },
          '100%': { strokeDashoffset: '0', opacity: '1' },
        },
        strokeDraw: {
          '0%':   { strokeDashoffset: '1200' },
          '100%': { strokeDashoffset: '0' },
        },
        numberPop: {
          '0%':   { transform: 'scale(1.4)', opacity: '0' },
          '60%':  { transform: 'scale(0.95)' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        slideDown: {
          '0%':   { opacity: '0', transform: 'translateY(-10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        bounceIn: {
          '0%':   { opacity: '0', transform: 'scale(0.5)' },
          '60%':  { transform: 'scale(1.1)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
      },
    },
  },
  plugins: [],
}
