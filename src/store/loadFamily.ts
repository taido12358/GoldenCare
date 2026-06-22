import {familyService} from '../services/familyService';
import {useFamilyStore} from './useFamilyStore';
import {logger} from '../utils/logger';

/**
 * Nạp gia đình của người dùng từ server vào family store.
 * Gọi sau khi đăng nhập / khi mở app nếu store còn rỗng.
 *
 * @returns true nếu người dùng thuộc ít nhất một gia đình.
 */
export async function loadMyFamily(): Promise<boolean> {
  try {
    const res = await familyService.getMyFamilies();
    const families = res.data?.data?.families ?? [];
    if (families.length === 0) {
      return false;
    }

    // Hiện tại dùng gia đình đầu tiên (mặc định). Hỗ trợ nhiều nhóm sẽ thêm bộ chọn sau.
    const family = families[0];
    const store = useFamilyStore.getState();
    store.setFamily(family.id, family.name, family.invite_code);
    store.setMyRole(family.my_role);

    // Nạp danh sách thành viên (cho màn hình sức khoẻ ông bà, quản lý thành viên).
    try {
      const membersRes = await familyService.getMembers(family.id);
      store.setMembers(membersRes.data?.data?.members ?? []);
    } catch (membersErr: unknown) {
      logger.warn('loadMyFamily: không lấy được danh sách thành viên', membersErr);
    }

    return true;
  } catch (err: unknown) {
    logger.warn('loadMyFamily failed', err);
    return false;
  }
}
