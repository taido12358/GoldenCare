export type FontSizeScale = 'normal' | 'large' | 'x-large';

export interface TypographyScale {
  caption: number;
  body2: number;
  body1: number;
  subtitle: number;
  title: number;
  headline: number;
}

const scaleMap: Record<FontSizeScale, TypographyScale> = {
  normal: {
    caption: 11,
    body2: 13,
    body1: 14,
    subtitle: 16,
    title: 18,
    headline: 22,
  },
  large: {
    caption: 13,
    body2: 15,
    body1: 16,
    subtitle: 18,
    title: 20,
    headline: 26,
  },
  'x-large': {
    caption: 15,
    body2: 17,
    body1: 18,
    subtitle: 20,
    title: 24,
    headline: 30,
  },
};

export function getTypography(scale: FontSizeScale): TypographyScale {
  return scaleMap[scale];
}

/**
 * Co giãn 1 fontSize "elder" đã tự thiết kế riêng (vd tiêu đề hero 36px, to hơn
 * cả mức `headline` chuẩn) theo đúng tỉ lệ 3 mức thật của `theme/typography.ts`,
 * mà KHÔNG đổi hình dạng màn hình đang có ở mức mặc định x-large (tỉ lệ = 1 khi
 * `tier === 'x-large'`). Dùng khi một màn elder-only có con số fontSize viết tay
 * riêng thay vì lấy thẳng từ `getTypography` — cho phép "Cỡ chữ" ở Cài đặt vẫn
 * co giãn đúng mà không phải thiết kế lại từng màn.
 */
export function scaledElderFontSize(
  basePx: number,
  tier: FontSizeScale,
  key: keyof TypographyScale = 'body1',
): number {
  const ratio = scaleMap[tier][key] / scaleMap['x-large'][key];
  return Math.round(basePx * ratio);
}

export const FontWeight = {
  regular: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
};

export const LineHeight = {
  tight: 1.2,
  normal: 1.4,
  relaxed: 1.6,
};

// Subtle letter-spacing for headings / labels to feel more refined.
export const LetterSpacing = {
  tight: -0.4,
  normal: 0,
  wide: 0.3,
  caps: 0.6,
};
