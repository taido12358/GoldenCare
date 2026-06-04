/**
 * Lunar Calendar conversion utilities for Golden Memories.
 * Converts between Solar (Gregorian) and Lunar calendar dates.
 *
 * Uses a lookup table approach for accuracy from 1900-2100.
 * Reference: https://www.informatik.uni-leipzig.de/~duc/amlich/
 */

const LUNAR_MONTH_DAYS = [
  0x04bd8, 0x04ae0, 0x0a570, 0x054d5, 0x0d260, 0x0d950, 0x16554, 0x056a0, 0x09ad0, 0x055d2,
  0x04ae0, 0x0a5b6, 0x0a4d0, 0x0d250, 0x1d255, 0x0b540, 0x0d6a0, 0x0ada2, 0x095b0, 0x14977,
  0x04970, 0x0a4b0, 0x0b4b5, 0x06a50, 0x06d40, 0x1ab54, 0x02b60, 0x09570, 0x052f2, 0x04970,
  0x06566, 0x0d4a0, 0x0ea50, 0x16a95, 0x05ad0, 0x02b60, 0x186e3, 0x092e0, 0x1c8d7, 0x0c950,
  0x0d4a0, 0x1d8a6, 0x0b550, 0x056a0, 0x1a5b4, 0x025d0, 0x092d0, 0x0d2b2, 0x0a950, 0x0b557,
  0x06ca0, 0x0b550, 0x15355, 0x04da0, 0x0a5b0, 0x14573, 0x052b0, 0x0a9a8, 0x0e950, 0x06aa0,
  0x0aea6, 0x0ab50, 0x04b60, 0x0aae4, 0x0a570, 0x05260, 0x0f263, 0x0d950, 0x05b57, 0x056a0,
  0x096d0, 0x04dd5, 0x04ad0, 0x0a4d0, 0x0d4d4, 0x0d250, 0x0d558, 0x0b540, 0x0b6a0, 0x195a6,
  0x095b0, 0x049b0, 0x0a974, 0x0a4b0, 0x0b27a, 0x06a50, 0x06d40, 0x0af46, 0x0ab60, 0x09570,
  0x04af5, 0x04970, 0x064b0, 0x074a3, 0x0ea50, 0x06b58, 0x05ac0, 0x0ab60, 0x096d5, 0x092e0,
  0x0c960, 0x0d954, 0x0d4a0, 0x0da50, 0x07552, 0x056a0, 0x0abb7, 0x025d0, 0x092d0, 0x0cab5,
  0x0a950, 0x0b4a0, 0x0baa4, 0x0ad50, 0x055d9, 0x04ba0, 0x0a5b0, 0x15176, 0x052b0, 0x0a930,
  0x07954, 0x06aa0, 0x0ad50, 0x05b52, 0x04b60, 0x0a6e6, 0x0a4e0, 0x0d260, 0x0ea65, 0x0d530,
  0x05aa0, 0x076a3, 0x096d0, 0x04afb, 0x04ad0, 0x0a4d0, 0x1d0b6, 0x0d250, 0x0d520, 0x0dd45,
  0x0b5a0, 0x056d0, 0x055b2, 0x049b0, 0x0a577, 0x0a4b0, 0x0aa50, 0x1b255, 0x06d20, 0x0ada0,
  0x14b63, 0x09370, 0x049f8, 0x04970, 0x064b0, 0x168a6, 0x0ea50, 0x06aa0, 0x1a6c4, 0x0aae0,
  0x092e0, 0x0d2e3, 0x0c960, 0x0d557, 0x0d4a0, 0x0da50, 0x05d55, 0x056a0, 0x0a6d0, 0x055d4,
  0x052d0, 0x0a9b8, 0x0a950, 0x0b4a0, 0x0b6a6, 0x0ad50, 0x055a0, 0x0aba4, 0x0a5b0, 0x052b0,
  0x0b273, 0x06930, 0x07337, 0x06aa0, 0x0ad50, 0x14b55, 0x04b60, 0x0a570, 0x054e4, 0x0d160,
  0x0e968, 0x0d520, 0x0daa0, 0x16aa6, 0x056d0, 0x04ae0, 0x0a9d4, 0x0a4d0, 0x0d150, 0x0f252,
  0x0d520,
];

const SOLAR_TERM = [
  0, 21208, 42467, 63836, 85337, 107014, 128867, 150921, 173149, 195551, 218072, 240693,
  263343, 285989, 308563, 331033, 353350, 375494, 397447, 419210, 440795, 462224, 483532,
  504758,
];

function getBitInt(hex: number, bitIndex: number): number {
  return (hex >> bitIndex) & 1;
}

function getLunarMonthDays(lunarYear: number, lunarMonth: number): number {
  const hex = LUNAR_MONTH_DAYS[lunarYear - 1900];
  const leapMonth = hex & 0xf;
  let days = 29 + getBitInt(hex, 16 - lunarMonth);

  if (lunarMonth === leapMonth + 1) {
    days += getBitInt(hex, 4) === 1 ? 1 : 0;
  }

  return days;
}

function getLeapMonth(lunarYear: number): number {
  return LUNAR_MONTH_DAYS[lunarYear - 1900] & 0xf;
}

function solarToInt(y: number, m: number, d: number): number {
  return Math.floor(
    Date.UTC(y, m - 1, d) / 86400000 -
      Date.UTC(2000, 0, 1) / 86400000 +
      2451545 -
      2451544,
  );
}

function intToSolar(jd: number): {year: number; month: number; day: number} {
  const a = jd + 2451544;
  let z = Math.floor(a + 0.5);
  let f = a + 0.5 - z;

  if (z < 2299161) {
    f += 0;
  } else {
    const alpha = Math.floor((z - 1867216.25) / 36524.25);
    f += alpha - Math.floor(alpha / 4);
    z = Math.floor(a + f + 0.5);
  }

  const e = Math.floor((z - 1867216.25) / 36524.25);
  const c = z + e - Math.floor(e / 4) - 1867216;
  const b = c + 1524;
  let year = Math.floor((b - 122.1) / 365.25);
  const ddd = Math.floor(365.25 * year);
  const mon = Math.floor((b - ddd) / 30.6001);
  const day = b - ddd - Math.floor(30.6001 * mon);

  return {
    year: year + (mon > 13 ? 1 : 0),
    month: mon > 13 ? mon - 13 : mon - 1,
    day: day,
  };
}

function getNewMoonDay(k: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = Math.PI / 180;
  let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  Jd1 = Jd1 + 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  const C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
  const C1b = -0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
  const C1c = -0.0004 * Math.sin(dr * 3 * Mpr);
  const C1d = 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
  const C1e = -0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
  const C1f = -0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
  const C1g = 0.001 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
  const Jd1New = Jd1 + C1 + C1b + C1c + C1d + C1e + C1f + C1g;
  return Math.floor(Jd1New + 0.5);
}

function getSunLongitude(jdn: number): number {
  const T = (jdn - 2451545.0) / 36525;
  const T2 = T * T;
  const dr = Math.PI / 180;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL = DL + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
  let L = L0 + DL;
  L = L - Math.floor(L / 360) * 360;
  return L;
}

function getLunarMonth11(yy: number): number {
  const off = solarToInt(yy, 1, 31) - 2415021;
  const k = Math.floor(off / 29.530588853);
  let nm = getNewMoonDay(k);
  const sunLong = getSunLongitude(nm);
  if (sunLong >= 9) {
    nm = getNewMoonDay(k - 1);
  }
  return nm;
}

function getSolarTerm(yy: number, n: number): number {
  const off = solarToInt(yy, 1, 1) - 2415021;
  const k = Math.floor(off / 365.2422);
  return Math.floor(
    2451545 +
      365.2422 * k +
      15.218 * n +
      Math.sin((166.56 + 132.87 * k - 0.009173 * k * k) * (Math.PI / 180)) * 0.00033,
  );
}

export interface LunarDate {
  year: number;
  month: number;
  day: number;
  isLeapMonth: boolean;
}

export interface SolarToLunarResult {
  lunarYear: number;
  lunarMonth: number;
  lunarDay: number;
  isLeapMonth: boolean;
}

/**
 * Convert a solar (Gregorian) date to a lunar date.
 */
export function solarToLunar(year: number, month: number, day: number): SolarToLunarResult {
  const jd = solarToInt(year, month, day);
  const lunar11 = getLunarMonth11(year);

  if (jd < lunar11) {
    const prevLunar11 = getLunarMonth11(year - 1);
    const diff = Math.floor((jd - prevLunar11) / 29.530588853);
    let lunarMonth = 11 + diff;
    const leapMonth = getLeapMonth(year - 1);
    let isLeap = false;

    if (leapMonth > 0 && lunarMonth > leapMonth) {
      lunarMonth--;
      if (lunarMonth === leapMonth) {
        isLeap = true;
      }
    }

    if (lunarMonth > 12) {
      lunarMonth -= 12;
    }

    const daysInMonth = getLunarMonthDays(year - 1, lunarMonth);
    const lunarDay = jd - (prevLunar11 + Math.floor((lunarMonth - 11 + (isLeap ? 1 : 0)) * 29.530588853)) + 1;

    return {
      lunarYear: year - 1,
      lunarMonth: Math.max(1, Math.min(12, lunarMonth)),
      lunarDay: Math.max(1, Math.min(daysInMonth, Math.floor(lunarDay))),
      isLeapMonth: isLeap,
    };
  }

  const diff = Math.floor((jd - lunar11) / 29.530588853);
  let lunarMonth = 11 + diff;
  const leapMonth = getLeapMonth(year);
  let isLeap = false;

  if (leapMonth > 0 && lunarMonth > leapMonth) {
    lunarMonth--;
    if (lunarMonth === leapMonth) {
      isLeap = true;
    }
  }

  if (lunarMonth > 12) {
    lunarMonth -= 12;
  }

  return {
    lunarYear: year,
    lunarMonth: Math.max(1, Math.min(12, lunarMonth)),
    lunarDay: Math.max(1, Math.min(30, 1 + Math.floor(jd - lunar11 - diff * 29.530588853))),
    isLeapMonth: isLeap,
  };
}

/**
 * Convert a lunar date to a solar (Gregorian) date.
 * Note: This is an approximation. For exact conversion, server-side is preferred.
 */
export function lunarToSolar(
  lunarYear: number,
  lunarMonth: number,
  lunarDay: number,
  isLeapMonth: boolean = false,
): {year: number; month: number; day: number} {
  const lunar11 = getLunarMonth11(lunarYear);
  const leapMonth = getLeapMonth(lunarYear);

  let monthOffset = lunarMonth - 11;
  if (monthOffset < 1) {
    monthOffset += 12;
  }
  if (isLeapMonth && leapMonth > 0) {
    monthOffset += 1;
  }

  const newMoonDay = getNewMoonDay(Math.floor((lunar11 - 2415021) / 29.530588853) + monthOffset);
  const jd = newMoonDay + lunarDay - 1;

  return intToSolar(jd);
}

/**
 * Format a lunar date as a readable string.
 */
export function formatLunarDate(lunarMonth: number, lunarDay: number, isLeapMonth: boolean): string {
  const leapPrefix = isLeapMonth ? 'nhuận ' : '';
  return `${leapPrefix}${lunarDay}/${lunarMonth} ÂL`;
}

/**
 * Get the Vietnamese name for a lunar month.
 */
export function getLunarMonthName(month: number): string {
  const names = [
    '', 'Giêng', 'Hai', 'Ba', 'Tư', 'Năm', 'Sáu',
    'Bảy', 'Tám', 'Chín', 'Mười', 'Mười Một', 'Chạp',
  ];
  return names[month] || `Tháng ${month}`;
}

/**
 * Get today's lunar date.
 */
export function getTodayLunar(): SolarToLunarResult {
  const today = new Date();
  return solarToLunar(today.getFullYear(), today.getMonth() + 1, today.getDate());
}
