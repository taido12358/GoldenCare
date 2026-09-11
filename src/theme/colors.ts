/**
 * Bảng màu "Ấm Gia Đình" — lấy từ logo (nhà cam ấm, ống khói vàng hổ phách, nền kem),
 * đồng bộ nhận diện với web (cam đào #C2410C + vàng đồng). Chữ trắng trên `primary`
 * đạt tương phản ≥ 4.5:1 (WCAG AA) — bắt buộc theo luật UX ông bà trong CLAUDE.md.
 */
export const Colors = {
  // Brand — cam đào (mái nhà logo); primaryMid là cam thân nhà sáng hơn
  primary: '#C2410C',
  primaryDark: '#9A3412',
  primaryLight: '#FFEDD5',
  primaryMid: '#EA6A24',
  // Faux-gradient stops for brand headers (top → bottom)
  primaryGradTop: '#E8702E',
  primaryGradBottom: '#C2410C',
  // Soft brand wash for tinted surfaces / pressed states
  primarySoft: '#FFF4E8',
  primaryGlow: 'rgba(255,255,255,0.14)',
  // Glow trang trí nhạt hơn primaryGlow — dùng cho hoạ tiết vòng tròn thứ 2 trên header brand.
  glowSoft: 'rgba(255,255,255,0.08)',

  // Vàng hổ phách — ống khói logo
  secondary: '#D97706',
  secondaryDark: '#92400E',
  secondaryLight: '#FEF3C7',

  success: '#10B981',
  successLight: '#D1FAE5',
  danger: '#EF4444',
  dangerLight: '#FEE2E2',
  warning: '#F59E0B',
  warningLight: '#FEF3C7',
  info: '#0891B2',
  infoLight: '#CFFAFE',

  // Neutrals — nền kem ấm như nền logo, viền nâu nhạt
  white: '#FFFFFF',
  black: '#2A1A10',
  background: '#FAF4EA',
  backgroundAlt: '#F5EDDF',
  surface: '#FFFFFF',
  surfaceAlt: '#FFFAF2',
  surfaceHover: '#FFFAF2',
  border: '#EEE0CC',
  borderLight: '#F6ECDC',
  divider: '#F1E6D4',

  // Text — nâu ấm thay xám xanh (đọc êm trên nền kem)
  textPrimary: '#3B2A20',
  textSecondary: '#7A6455',
  // #A8917E (giá trị cũ) chỉ đạt ~2.7:1 trên nền kem/trắng — dưới ngưỡng
  // WCAG AA 4.5:1 bắt buộc theo luật UX ông bà. #7E6D5F đạt ~4.5–5:1.
  textMuted: '#7E6D5F',
  textOnPrimary: '#FFFFFF',
  textOnDark: '#FFF9F0',

  // Semantic tints (for icon backgrounds, badges)
  tintBlue: '#FFF1E4',
  tintGreen: '#F0FDF4',
  tintYellow: '#FFFBEB',
  tintRed: '#FFF1F2',
  tintPurple: '#F5F3FF',
  tintCyan: '#ECFEFF',

  // Aliases for backward compatibility — giữ khớp textMuted (xem lý do ở trên)
  textLight: '#7E6D5F',
  cardShadow: 'rgba(194,65,12,0.10)',

  // Shadows — softer, slightly brand-tinted for a cohesive depth
  shadow: 'rgba(120,53,15,0.07)',
  shadowMd: 'rgba(120,53,15,0.10)',
  shadowLg: 'rgba(120,53,15,0.14)',
  shadowBrand: 'rgba(194,65,12,0.30)',

  // Overlay (dark surfaces — e.g. brand header, photo viewer)
  overlay: 'rgba(46,26,13,0.4)',
  overlayLight: 'rgba(46,26,13,0.15)',
  // Dark overlays for full-screen photo / modal backdrops
  overlayDimmer: 'rgba(0,0,0,0.4)',
  overlayDark: 'rgba(0,0,0,0.5)',
  overlayDarker: 'rgba(0,0,0,0.6)',
  // White overlays for elements sitting on top of primary/brand backgrounds
  overlayOnDark: 'rgba(255,255,255,0.15)',
  overlayOnDarkMid: 'rgba(255,255,255,0.18)',
  overlayOnDarkStrong: 'rgba(255,255,255,0.28)',
  overlayOnDarkBorder: 'rgba(255,255,255,0.5)',
};
