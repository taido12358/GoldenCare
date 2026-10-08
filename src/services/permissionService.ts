import {Platform, PermissionsAndroid} from 'react-native';
import notifee from '@notifee/react-native';

export async function requestCameraPermission(): Promise<boolean> {
  if (Platform.OS === 'ios') {
    return true;
  }
  try {
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.CAMERA,
      {
        title: 'Quyền chụp ảnh',
        message: 'Để Ông/Bà chụp ảnh gửi cho con cháu, chúng con cần quyền dùng camera ạ!',
        buttonPositive: 'Đồng ý',
        buttonNegative: 'Để sau',
      },
    );
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    return false;
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'ios') {
    // Bug thật: trước đây return true ngay, không thật sự xin quyền — khác iOS notification cần
    // xin quyền rõ ràng (không như camera, không có prompt hệ điều hành nào tự hiện thay). Hệ quả:
    // SettingsScreen/PermissionScreen luôn hiện "đã bật thông báo" thành công dù người dùng đã từ
    // chối ở Cài đặt hệ thống hoặc chưa từng được hỏi — thông báo thật (ảnh mới, lời chúc) không
    // bao giờ tới mà app không hề báo. medicationReminderService.ts đã dùng đúng
    // notifee.requestPermission() cho lịch nhắc thuốc — áp dụng cùng cách ở đây.
    const settings = await notifee.requestPermission();
    return settings.authorizationStatus >= 1;
  }
  try {
    if (Number(Platform.Version) >= 33) {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
        {
          title: 'Quyền nhận thông báo',
          message:
            'Để chúng con báo cho Ông/Bà khi có ảnh mới, lời chúc từ con cháu gửi đến ạ!',
          buttonPositive: 'Đồng ý',
          buttonNegative: 'Để sau',
        },
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    }
    return true;
  } catch {
    return false;
  }
}
