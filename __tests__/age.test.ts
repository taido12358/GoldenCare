import {calcAge} from '../src/utils/age';

describe('calcAge', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-06-15T00:00:00'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('tính đúng tuổi khi đã qua sinh nhật năm nay', () => {
    expect(calcAge('2000-03-10')).toBe(26);
  });

  it('trừ 1 tuổi khi chưa tới sinh nhật năm nay', () => {
    expect(calcAge('2000-12-25')).toBe(25);
  });

  it('tính đúng tuổi khi đúng ngày sinh nhật hôm nay', () => {
    expect(calcAge('2000-06-15')).toBe(26);
  });

  it('trả về null cho chuỗi ngày không hợp lệ', () => {
    expect(calcAge('không phải ngày')).toBeNull();
    expect(calcAge('')).toBeNull();
  });

  it('trả về null cho ngày sinh trong tương lai', () => {
    expect(calcAge('2030-01-01')).toBeNull();
  });
});
