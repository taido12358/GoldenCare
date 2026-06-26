/**
 * Mẫu danh sách việc cần làm theo loại sự kiện (Commad.md #7).
 * Tạo sẵn cho người dùng các việc thường có ở từng loại sự kiện.
 */

export const TODO_TEMPLATES: Record<string, string[]> = {
  death_anniversary: ['Mua hoa', 'Mua trái cây', 'Đặt gà / mâm cỗ', 'Mời họ hàng', 'Dọn dẹp bàn thờ', 'Mua vàng mã'],
  birthday: ['Đặt bánh sinh nhật', 'Mua quà', 'Mời khách', 'Đặt tiệc / nấu ăn', 'Trang trí'],
  anniversary: ['Đặt hoa', 'Chuẩn bị quà', 'Đặt nhà hàng', 'Mời người thân'],
  holiday: ['Mua sắm đồ lễ', 'Dọn dẹp nhà cửa', 'Chuẩn bị mâm cúng', 'Gọi điện chúc người thân'],
  other: ['Lên danh sách công việc', 'Chuẩn bị đồ dùng', 'Thông báo cho mọi người'],
}

/** Lấy mẫu việc cần làm cho một loại sự kiện (mặc định 'other'). */
export function getTodoTemplate(eventType: string): string[] {
  return TODO_TEMPLATES[eventType] ?? TODO_TEMPLATES.other
}

/** Danh mục sự kiện mặc định cho gia đình mới (Commad.md #3). */
export const DEFAULT_CATEGORIES: { name: string; color: string; icon: string }[] = [
  { name: 'Giỗ', color: '#EF4444', icon: '🕯️' },
  { name: 'Sinh nhật', color: '#F59E0B', icon: '🎂' },
  { name: 'Lễ truyền thống', color: '#10B981', icon: '🎉' },
  { name: 'Khám bệnh', color: '#06B6D4', icon: '🏥' },
  { name: 'Họp mặt', color: '#8B5CF6', icon: '👨‍👩‍👧‍👦' },
  { name: 'Khác', color: '#2563EB', icon: '📅' },
]
