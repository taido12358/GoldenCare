import {NativeModules, PermissionsAndroid, Platform} from 'react-native';
import {storage} from '../store/storage';
import {todayYMD} from '../utils/dateFormatter';
import {logger} from '../utils/logger';

/**
 * Đếm bước chân TỰ ĐỘNG từ cảm biến phần cứng (TYPE_STEP_COUNTER) — không cần
 * Google Fit hay app ngoài. Cảm biến đếm liên tục ở tầng OS kể cả khi app đóng;
 * app đọc "tổng số bước từ lần bật máy" mỗi khi mở lên rồi quy ra bước hôm nay.
 *
 * Cách quy đổi (lưu trạng thái trong MMKV):
 *   - Cùng ngày:  todaySteps += (counter mới − counter lần đọc trước)
 *   - Máy vừa khởi động lại (counter mới < counter cũ): cộng toàn bộ counter mới
 *     (bước đi được sau khi bật máy).
 *   - Sang ngày mới: reset todaySteps = 0, bỏ phần bước dồn từ hôm qua chưa đọc
 *     (không chia được chính xác trước/sau nửa đêm — thà thiếu còn hơn đếm khống).
 *
 * iOS chưa hỗ trợ (cần HealthKit) — mọi hàm trả về null êm, app rơi về nhập tay.
 */

interface StepCounterNative {
  isAvailable(): Promise<boolean>;
  getStepsSinceBoot(): Promise<number>;
}

const native: StepCounterNative | undefined = NativeModules.StepCounter;

const KEY = 'step-sensor-state';

interface SensorState {
  date: string; // YYYY-MM-DD của todaySteps
  lastCounter: number; // giá trị counter ở lần đọc gần nhất
  todaySteps: number; // số bước đã quy cho hôm nay
}

function loadState(): SensorState | null {
  const raw = storage.getString(KEY);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as SensorState;
  } catch {
    return null;
  }
}

function saveState(state: SensorState): void {
  storage.set(KEY, JSON.stringify(state));
}

/** Xin quyền ACTIVITY_RECOGNITION (Android 10+). Trả về false nếu bị từ chối. */
export async function ensurePermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return false;
  }
  if (Platform.Version < 29) {
    return true; // Android 9 trở xuống không cần quyền runtime
  }
  const permission = PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION;
  const has = await PermissionsAndroid.check(permission);
  if (has) {
    return true;
  }
  const result = await PermissionsAndroid.request(permission, {
    title: 'Đếm bước chân tự động',
    message:
      'Cho phép ứng dụng đọc cảm biến bước chân để tự động ghi lại số bước đi hàng ngày — không cần nhập tay.',
    buttonPositive: 'Đồng ý',
    buttonNegative: 'Để sau',
  });
  return result === PermissionsAndroid.RESULTS.GRANTED;
}

/**
 * Đọc số bước HÔM NAY từ cảm biến. Trả về null nếu máy không có cảm biến,
 * người dùng từ chối quyền, hoặc bất kỳ lỗi nào — caller rơi về dữ liệu server/nhập tay.
 */
export async function readTodayStepsFromSensor(): Promise<number | null> {
  if (Platform.OS !== 'android' || !native) {
    return null;
  }
  try {
    if (!(await native.isAvailable())) {
      return null;
    }
    if (!(await ensurePermission())) {
      return null;
    }
    const counter = Math.floor(await native.getStepsSinceBoot());
    const today = todayYMD();
    const prev = loadState();

    let todaySteps: number;
    if (!prev || prev.date !== today) {
      // Ngày mới (hoặc lần đầu): bắt đầu đếm từ 0, bỏ phần dồn từ hôm qua.
      todaySteps = 0;
    } else if (counter >= prev.lastCounter) {
      todaySteps = prev.todaySteps + (counter - prev.lastCounter);
    } else {
      // Máy vừa khởi động lại — counter reset về ~0, toàn bộ là bước mới.
      todaySteps = prev.todaySteps + counter;
    }

    saveState({date: today, lastCounter: counter, todaySteps});
    return todaySteps;
  } catch (err: unknown) {
    logger.warn('stepSensor: đọc cảm biến thất bại', err);
    return null;
  }
}
