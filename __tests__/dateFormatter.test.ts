import {formatShort, formatMedium, formatFull, toYMD, todayYMD} from '../src/utils/dateFormatter';

describe('formatShort', () => {
  it('trả về "D/M" không đệm số 0', () => {
    expect(formatShort('2025-03-05')).toBe('5/3');
  });

  it('không đệm 0 kể cả ngày/tháng 2 chữ số', () => {
    expect(formatShort('2025-11-23')).toBe('23/11');
  });
});

describe('formatMedium', () => {
  it('trả về "DD/MM" có đệm số 0', () => {
    expect(formatMedium('2025-03-05')).toBe('05/03');
  });

  it('không đệm thêm khi ngày/tháng đã 2 chữ số', () => {
    expect(formatMedium('2025-11-23')).toBe('23/11');
  });
});

describe('formatFull', () => {
  it('trả về "DD/MM/YYYY" có đệm số 0', () => {
    expect(formatFull('2025-03-05')).toBe('05/03/2025');
  });
});

describe('toYMD', () => {
  it('trả về "YYYY-MM-DD" theo giờ địa phương, có đệm số 0', () => {
    expect(toYMD(new Date(2025, 2, 5))).toBe('2025-03-05'); // tháng 2 (0-index) = Tháng 3
  });

  it('không lệch ngày khi giờ địa phương gần nửa đêm (khác toISOString UTC)', () => {
    const nearMidnight = new Date(2025, 5, 1, 0, 30); // 00:30 ngày 1/6 giờ địa phương
    expect(toYMD(nearMidnight)).toBe('2025-06-01');
  });
});

describe('todayYMD', () => {
  it('khớp với toYMD(new Date()) tại cùng thời điểm', () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 0, 15, 10, 0));
    expect(todayYMD()).toBe('2026-01-15');
    jest.useRealTimers();
  });
});
