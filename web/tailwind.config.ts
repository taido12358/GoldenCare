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
          DEFAULT: '#0d9488', // Warm Emerald Teal for health and growth
          dark: '#0f766e',
          light: '#f0fdfa',
          mid: '#14b8a6',
        },
        secondary: {
          DEFAULT: '#d97706', // Warm Amber Gold for Golden Memories
          light: '#fef3c7',
          dark: '#b45309',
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
        surface: '#ffffff',
        bg: '#f8fafc', // Clean slate-50 background
        border: '#e2e8f0',
        muted: '#64748b',
        ink: {
          DEFAULT: '#0f172a', // Deep slate-900
          soft: '#334155', // Slate-700
          faint: '#94a3b8', // Slate-400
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
        '2xl': '1rem',
        '3xl': '1.5rem',
        '4xl': '2rem',
      },
      boxShadow: {
        card: '0 4px 20px -2px rgba(15, 23, 42, 0.05), 0 2px 8px -1px rgba(15, 23, 42, 0.03)',
        md: '0 6px 24px -4px rgba(15, 23, 42, 0.08), 0 4px 12px -2px rgba(15, 23, 42, 0.04)',
        lg: '0 20px 32px -8px rgba(15, 23, 42, 0.12), 0 8px 16px -4px rgba(15, 23, 42, 0.06)',
        premium: '0 10px 40px -10px rgba(13, 148, 136, 0.15)',
        gold: '0 10px 40px -10px rgba(217, 119, 6, 0.15)',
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
