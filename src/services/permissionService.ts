import {Platform, PermissionsAndroid} from 'react-native';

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
    return true;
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
