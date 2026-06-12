import {useAuthStore} from './useAuthStore';
import {useFamilyStore, FamilyMember} from './useFamilyStore';

/**
 * Đăng nhập DEV — CHỈ dùng khi phát triển/không có backend.
 *
 * Tạo một phiên đăng nhập giả + một gia đình giả để duyệt thử giao diện mà
 * không cần OTP/server. Lưu ý: các màn dữ liệu vẫn gọi API thật, nên khi
 * không có backend chúng sẽ hiển thị trạng thái trống/lỗi — đây là điều bình
 * thường ở chế độ này. Mục tiêu của hàm này là mở khoá điều hướng để xem UI.
 */

const DEV_FAMILY_ID = 'dev-family-0001';
const DEV_FAMILY_NAME = 'Gia đình Test (DEV)';
const DEV_INVITE_CODE = 'DEV123';

// Một ông/bà giả để màn Con cháu có người để hiển thị (thẻ sức khoẻ, lời chúc).
const DEV_ELDER: FamilyMember = {
  id: 'dev-member-elder',
  user_id: 'dev-user-elder',
  name: 'Bà Nội (DEV)',
  avatar_url: null,
  role: 'elder',
  joined_at: new Date().toISOString(),
};

const DEV_GRANDCHILD: FamilyMember = {
  id: 'dev-member-grandchild',
  user_id: 'dev-user-grandchild',
  name: 'Người test (DEV)',
  avatar_url: null,
  role: 'admin',
  joined_at: new Date().toISOString(),
};

export type DevRole = 'grandchild' | 'elder';

export function devLogin(role: DevRole): void {
  const isElder = role === 'elder';

  useAuthStore.getState().login(
    {
      id: isElder ? DEV_ELDER.user_id : DEV_GRANDCHILD.user_id,
      name: isElder ? DEV_ELDER.name : DEV_GRANDCHILD.name,
      phone: isElder ? '0900000002' : '0900000001',
      avatar_url: null,
      role,
      font_size: isElder ? 'large' : 'normal',
    },
    'dev-access-token',
    'dev-refresh-token',
  );

  const familyStore = useFamilyStore.getState();
  familyStore.setFamily(DEV_FAMILY_ID, DEV_FAMILY_NAME, DEV_INVITE_CODE);
  familyStore.setMembers([DEV_GRANDCHILD, DEV_ELDER]);
  familyStore.setMyRole(isElder ? 'elder' : 'admin');
}
