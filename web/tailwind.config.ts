/** @type {import('tailwindcss').Config} */
// ─── MÀU SẮC TẬP TRUNG ────────────────────────────────────────────────────────
// Thay đổi các giá trị hex tại đây → toàn bộ ứng dụng cập nhật.
// ──────────────────────────────────────────────────────────────────────────────
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // "Ấm Gia Đình" — cam đào (CTA/thương hiệu chính), vàng đồng (lễ/celebratory),
        // xanh lá sage (sức khoẻ/tin cậy). Nguồn: Rule/02-mau-sac-web.md.
        primary: {
          DEFAULT: '#C2410C', // Cam đào đậm — nút chính, link, nav active
          dark: '#9A3412',
          light: '#FFE4D2', // Cam đào pastel — nền/badge
          mid: '#EA580C', // Điểm sáng gradient
        },
        secondary: {
          DEFAULT: '#A66A00', // Vàng đồng — lễ tết, lời chúc, Premium
          light: '#FFEFC2',
          dark: '#7A4E00',
        },
        // Xanh lá sage — sức khoẻ, tin cậy, "kỷ niệm" trong Lịch Âm Dương
        sage: {
          DEFAULT: '#2F6B44',
          light: '#DCEEDF',
          dark: '#1F4E30',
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
        surface: '#FFFCF8', // Trắng ấm rất nhẹ — vẫn AAA, nhưng hoà cùng tông gỗ/kem thay vì trắng lạnh
        bg: '#FFF8F2', // Kem đào ấm — nền trang
        border: '#F0E2D3', // Viền ấm
        muted: '#8A7A68', // Chữ phụ ấm
        ink: {
          DEFAULT: '#2B2118', // Đen ấm — đạt AAA trên nền kem/trắng
          soft: '#5B4A3A',
          faint: '#8A7A68',
        },
        // Thang trung tính ấm — thay slate/gray trong toàn bộ web
        warm: {
          50: '#FFF8F2',
          100: '#FBEDE0',
          200: '#F0E2D3',
          300: '#DFC9AE',
          400: '#C2A688',
          500: '#A88B6C',
          900: '#3A2F22',
          950: '#2B2118',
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
        sans: ['"Be Vietnam Pro"', 'Outfit', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Baloo 2"', '"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '1.125rem',
        '3xl': '1.75rem',
        '4xl': '2.25rem',
      },
      boxShadow: {
        card: '0 1px 2px rgba(43, 33, 24, 0.05), 0 10px 24px -8px rgba(43, 33, 24, 0.09)',
        soft: '0 1px 2px rgba(43, 33, 24, 0.05), 0 10px 24px -6px rgba(43, 33, 24, 0.09), 0 24px 48px -16px rgba(194, 65, 12, 0.12)',
        md: '0 6px 24px -4px rgba(43, 33, 24, 0.11), 0 4px 12px -2px rgba(43, 33, 24, 0.06)',
        lg: '0 20px 40px -10px rgba(43, 33, 24, 0.15), 0 8px 16px -4px rgba(43, 33, 24, 0.07)',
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
