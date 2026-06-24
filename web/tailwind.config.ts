/** @type {import('tailwindcss').Config} */
// ─── MÀU SẮC TẬP TRUNG ────────────────────────────────────────────────────────
// Thay đổi các giá trị hex tại đây → toàn bộ ứng dụng cập nhật.
// ──────────────────────────────────────────────────────────────────────────────
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary:   { DEFAULT: '#2563EB', dark: '#1D4ED8', light: '#DBEAFE', mid: '#3B82F6' },
        secondary: { DEFAULT: '#F59E0B', light: '#FEF3C7' },
        success:   { DEFAULT: '#10B981', light: '#D1FAE5' },
        danger:    { DEFAULT: '#EF4444', light: '#FEE2E2' },
        warning:   { DEFAULT: '#F59E0B', light: '#FEF3C7' },
        info:      { DEFAULT: '#06B6D4', light: '#CFFAFE' },
        surface:   '#FFFFFF',
        bg:        '#F1F5F9',
        border:    '#E2E8F0',
        muted:     '#94A3B8',
        ink:       { DEFAULT: '#0F172A', soft: '#64748B', faint: '#94A3B8' },
        tint: {
          blue:   '#EFF6FF',
          green:  '#F0FDF4',
          yellow: '#FFFBEB',
          red:    '#FFF1F2',
          purple: '#F5F3FF',
          cyan:   '#ECFEFF',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
      boxShadow: {
        card: '0 1px 3px rgba(15,23,42,0.08), 0 1px 2px rgba(15,23,42,0.04)',
        md:   '0 4px 6px rgba(15,23,42,0.07), 0 2px 4px rgba(15,23,42,0.06)',
        lg:   '0 10px 15px rgba(15,23,42,0.1), 0 4px 6px rgba(15,23,42,0.05)',
      },
    },
  },
  plugins: [],
}
