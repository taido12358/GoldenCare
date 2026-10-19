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
        'bounce-subtle': 'bounceSubtle 2s ease-in-out infinite',
        // Scroll-reveal animations
        'reveal-up': 'revealUp 0.65s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'reveal-fade': 'revealFade 0.55s ease-out forwards',
        'reveal-left': 'revealLeft 0.65s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'reveal-right': 'revealRight 0.65s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'reveal-scale': 'revealScale 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) forwards',
        'count-up': 'countUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        // New reveal variants
        'reveal-blur-up': 'revealBlurUp 0.7s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'reveal-zoom-fade': 'revealZoomFade 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        // Ambient background blobs
        'blob-move-1': 'blobMove1 18s ease-in-out infinite',
        'blob-move-2': 'blobMove2 22s ease-in-out infinite',
        'blob-move-3': 'blobMove3 26s ease-in-out infinite',
        // Stats counter pop
        'stat-pop': 'statPop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) forwards',
        // Connector line draw
        'line-draw': 'lineDraw 0.8s ease-out forwards',
        // Shimmer for pricing
        'shimmer': 'shimmer 2.2s linear infinite',
        // Confetti pieces
        'confetti-fall': 'confettiFall var(--dur, 2s) ease-out forwards',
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
        bounceSubtle: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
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
        revealBlurUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)', filter: 'blur(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)', filter: 'blur(0)' },
        },
        revealZoomFade: {
          '0%': { opacity: '0', transform: 'scale(0.92)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        blobMove1: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '33%': { transform: 'translate(40px, -30px) scale(1.08)' },
          '66%': { transform: 'translate(-20px, 20px) scale(0.95)' },
        },
        blobMove2: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '40%': { transform: 'translate(-50px, 30px) scale(1.05)' },
          '70%': { transform: 'translate(30px, -20px) scale(0.97)' },
        },
        blobMove3: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '50%': { transform: 'translate(20px, 40px) scale(1.06)' },
        },
        statPop: {
          '0%': { opacity: '0', transform: 'scale(0.7) translateY(12px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        lineDraw: {
          '0%': { strokeDashoffset: '1' },
          '100%': { strokeDashoffset: '0' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% center' },
          '100%': { backgroundPosition: '200% center' },
        },
        confettiFall: {
          '0%': { opacity: '1', transform: 'translateY(0) rotate(0deg)' },
          '100%': { opacity: '0', transform: 'translateY(120px) rotate(var(--spin, 360deg))' },
        },
      },
    },
  },
  plugins: [],
}
