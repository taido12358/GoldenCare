/** @type {import('tailwindcss').Config} */
// ─── MÀU SẮC TẬP TRUNG ────────────────────────────────────────────────────────
// Thay đổi các giá trị hex tại đây → toàn bộ ứng dụng cập nhật.
// ──────────────────────────────────────────────────────────────────────────────
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#1f6f52', // Deep forest green — GoldenCare brand
          dark: '#154f3a',
          light: '#eaf7ef', // Warm mint-tinted light
          mid: '#2fbf85', // Mint accent
        },
        secondary: {
          DEFAULT: '#c1912b', // Antique gold — "Golden" in GoldenCare
          light: '#fbf1d9',
          dark: '#96700f',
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
        },
        surface: '#fffdf9', // Warm off-white for cards
        bg: '#faf6ee', // Warm cream/ivory page background
        border: '#e9dfc9', // Warm border
        muted: '#8a7d68', // Warm muted text
        ink: {
          DEFAULT: '#241d15', // Warm near-black
          soft: '#4a3f30', // Warm dark brown
          faint: '#a89a86', // Warm faint text
        },
        // Warm neutral scale — replaces cool slate/gray across the web app
        warm: {
          50: '#faf6ee',
          100: '#f3ecdd',
          200: '#e9dfc9',
          300: '#d8c9a8',
          400: '#b9a687',
          500: '#9c8768',
          900: '#3a2f22',
          950: '#241d15',
        },
        tint: {
          blue: '#eff6ff',
          green: '#f0fdf4',
          yellow: '#fffbeb',
          red: '#fff1f2',
          purple: '#faf5ff',
          cyan: '#ecfeff',
        },
      },
      fontFamily: {
        sans: ['Outfit', 'Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '1.125rem',
        '3xl': '1.75rem',
        '4xl': '2.25rem',
      },
      boxShadow: {
        card: '0 1px 2px rgba(58, 47, 34, 0.04), 0 10px 24px -8px rgba(58, 47, 34, 0.08)',
        soft: '0 1px 2px rgba(58, 47, 34, 0.04), 0 10px 24px -6px rgba(58, 47, 34, 0.08), 0 24px 48px -16px rgba(31, 111, 82, 0.10)',
        md: '0 6px 24px -4px rgba(58, 47, 34, 0.10), 0 4px 12px -2px rgba(58, 47, 34, 0.05)',
        lg: '0 20px 40px -10px rgba(58, 47, 34, 0.14), 0 8px 16px -4px rgba(58, 47, 34, 0.06)',
        premium: '0 10px 40px -10px rgba(31, 111, 82, 0.20)',
        gold: '0 10px 40px -10px rgba(193, 145, 43, 0.22)',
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
