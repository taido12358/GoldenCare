import {Colors} from './colors';

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

// Corner radius scale — consistent rounding across the app.
export const Radius = {
  xs: 8,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
};

// Reusable elevation presets (iOS shadow + Android elevation in one object).
// Spread into a StyleSheet entry: {...Elevation.low}
export const Elevation = {
  none: {
    shadowColor: 'transparent',
    shadowOpacity: 0,
    elevation: 0,
  },
  low: {
    shadowColor: Colors.shadow,
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 3,
  },
  mid: {
    shadowColor: Colors.shadowMd,
    shadowOffset: {width: 0, height: 6},
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 6,
  },
  high: {
    shadowColor: Colors.shadowLg,
    shadowOffset: {width: 0, height: 10},
    shadowOpacity: 1,
    shadowRadius: 24,
    elevation: 10,
  },
  // Coloured glow under primary CTAs.
  brand: {
    shadowColor: Colors.shadowBrand,
    shadowOffset: {width: 0, height: 6},
    shadowOpacity: 1,
    shadowRadius: 14,
    elevation: 6,
  },
} as const;
