/** Tính tuổi (năm tròn) từ ngày sinh 'YYYY-MM-DD'. Trả `null` nếu chuỗi không hợp lệ. */
export function calcAge(birthDateStr: string): number | null {
  const bd = new Date(birthDateStr);
  if (isNaN(bd.getTime())) {
    return null;
  }
  const now = new Date();
  let years = now.getFullYear() - bd.getFullYear();
  const beforeBirthdayThisYear =
    now.getMonth() < bd.getMonth() ||
    (now.getMonth() === bd.getMonth() && now.getDate() < bd.getDate());
  if (beforeBirthdayThisYear) {
    years--;
  }
  return years >= 0 ? years : null;
}
