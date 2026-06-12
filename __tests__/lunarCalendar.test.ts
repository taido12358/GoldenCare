import {
  solarToLunar,
  lunarToSolar,
  formatLunarDate,
  getLunarMonthName,
} from '../src/utils/lunarCalendar';

describe('getLunarMonthName', () => {
  it('trả về tên tháng Âm lịch tiếng Việt', () => {
    expect(getLunarMonthName(1)).toBe('Giêng');
    expect(getLunarMonthName(11)).toBe('Mười Một');
    expect(getLunarMonthName(12)).toBe('Chạp');
  });

  it('có fallback cho tháng ngoài khoảng', () => {
    expect(getLunarMonthName(13)).toBe('Tháng 13');
  });
});

describe('formatLunarDate', () => {
  it('định dạng ngày Âm lịch thường', () => {
    expect(formatLunarDate(1, 1, false)).toBe('1/1 ÂL');
  });

  it('thêm tiền tố "nhuận" cho tháng nhuận', () => {
    expect(formatLunarDate(2, 15, true)).toBe('nhuận 15/2 ÂL');
  });
});

describe('solarToLunar — các mốc Tết Nguyên Đán đã biết', () => {
  it('Tết 2024 (Giáp Thìn) rơi vào 10/02/2024 Dương lịch', () => {
    const r = solarToLunar(2024, 2, 10);
    expect(r.lunarMonth).toBe(1);
    expect(r.lunarDay).toBe(1);
    expect(r.isLeapMonth).toBe(false);
  });

  it('Tết 2023 (Quý Mão) rơi vào 22/01/2023 Dương lịch', () => {
    const r = solarToLunar(2023, 1, 22);
    expect(r.lunarMonth).toBe(1);
    expect(r.lunarDay).toBe(1);
  });

  it('luôn trả về tháng 1-12 và ngày 1-30', () => {
    for (const [y, m, d] of [
      [2024, 6, 15],
      [2020, 12, 31],
      [2000, 1, 1],
      [1999, 9, 9],
    ] as const) {
      const r = solarToLunar(y, m, d);
      expect(r.lunarMonth).toBeGreaterThanOrEqual(1);
      expect(r.lunarMonth).toBeLessThanOrEqual(12);
      expect(r.lunarDay).toBeGreaterThanOrEqual(1);
      expect(r.lunarDay).toBeLessThanOrEqual(30);
    }
  });
});

describe('lunarToSolar', () => {
  it('chuyển ngược Tết 2024 về xấp xỉ 10/02/2024', () => {
    const s = lunarToSolar(2024, 1, 1, false);
    expect(s.year).toBe(2024);
    expect(s.month).toBe(2);
    // Cho phép lệch ±1 ngày do đây là phép xấp xỉ phía client.
    expect(Math.abs(s.day - 10)).toBeLessThanOrEqual(1);
  });

  it('Tết 2023 (Quý Mão) đúng 22/01/2023', () => {
    const s = lunarToSolar(2023, 1, 1, false);
    expect(s).toEqual({year: 2023, month: 1, day: 22});
  });
});

describe('round-trip solar ↔ lunar (nhiều mốc)', () => {
  const samples: Array<[number, number, number]> = [
    [2024, 2, 10],
    [2023, 1, 22],
    [2025, 6, 15],
    [2000, 1, 1],
    [2010, 8, 19],
    [1999, 9, 9],
  ];
  it.each(samples)('chuyển đi-về khớp với %p-%p-%p', (y, m, d) => {
    const lunar = solarToLunar(y, m, d);
    const back = lunarToSolar(
      lunar.lunarYear,
      lunar.lunarMonth,
      lunar.lunarDay,
      lunar.isLeapMonth,
    );
    expect(back).toEqual({year: y, month: m, day: d});
  });
});

describe('tháng nhuận', () => {
  it('năm 2023 Âm lịch có nhuận tháng Hai', () => {
    // 23/03/2023 DL rơi vào tháng 2 nhuận năm 2023 ÂL.
    const r = solarToLunar(2023, 3, 23);
    expect(r.lunarMonth).toBe(2);
    expect(r.isLeapMonth).toBe(true);
  });
});
