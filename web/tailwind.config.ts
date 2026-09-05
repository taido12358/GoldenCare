import { palette } from './src/config/theme'

/** @type {import('tailwindcss').Config} */
// ─── MÀU SẮC TẬP TRUNG ────────────────────────────────────────────────────────
// Nguồn thật của mọi giá trị hex là `src/config/theme.ts` (palette) — sửa màu
// thương hiệu ở đó, KHÔNG sửa hex trực tiếp ở đây. File này chỉ ánh xạ sang
// class Tailwind (bg-primary, text-danger...).
// ──────────────────────────────────────────────────────────────────────────────
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // 'class' (không phải mặc định 'media') — dark mode bật bằng class `.dark` trên
  // <html>, để người dùng tự chọn thay vì áp theo hệ điều hành. CHƯA có nơi nào gắn
  // class này hay dùng `dark:` variant — chỉ mở khoá cơ chế, chưa bật UI. Xem
  // docs/project/ui-ux-upgrade-plan.md mục "Giai đoạn A, mục 3" + mục 3.2.
  darkMode: 'class',
  theme: {
    extend: {
      colors: {...palette},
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
        'slide-up': 'slideUp 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'slide-right': 'slideRight 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'scale-in': 'scaleIn 0.22s cubic-bezier(0.16, 1, 0.3, 1) forwards',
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
