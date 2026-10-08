import React, {useCallback, useState} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, Alert} from 'react-native';
import {useNavigation, useRoute, type RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import FadeInView from '../../components/FadeInView';
import Icon from '../../components/Icon';
import {requestCameraPermission, requestNotificationPermission} from '../../services/permissionService';
import {ensurePermission as requestActivityRecognitionPermission} from '../../services/stepSensorService';

// Màn này được dùng lại ở 2 nơi khác nhau: RootStack (modal, gọi từ Cài đặt/Elder
// setup — có route.params.fromSetup=true) và AuthStack (bước "Cho phép thông báo"
// trong onboarding — không có fromSetup). Type param-list cụ thể của 2 nơi gọi khác
// nhau nên dùng kiểu chung thay vì ép về 1 ParamList cố định.
type PermissionRouteParams = {permission?: PermissionType; fromSetup?: boolean};
type GenericParamList = Record<string, object | undefined>;

type PermissionType = 'camera' | 'notification' | 'health';

interface PermissionConfig {
  icon: string;
  title: string;
  description: string;
  privacyNote: string;
  request: () => Promise<boolean>;
}

const PERMISSION_CONFIGS: Record<PermissionType, PermissionConfig> = {
  camera: {
    icon: 'camera-outline',
    title: 'Camera',
    description:
      'Để Ông/Bà chụp ảnh gửi cho con cháu, chúng con cần quyền dùng camera ạ!',
    privacyNote:
      'Ảnh Ông/Bà chụp sẽ được lưu riêng tư trong nhóm gia đình, chỉ người nhà mình xem được!',
    request: requestCameraPermission,
  },
  notification: {
    icon: 'notifications-outline',
    title: 'Thông báo',
    description:
      'Để chúng con báo cho Ông/Bà khi có ảnh mới, lời chúc từ con cháu gửi đến ạ!',
    privacyNote:
      'Ông/Bà sẽ không bỏ lỡ tin nhắn nào từ gia đình mình! ❤️',
    request: requestNotificationPermission,
  },
  health: {
    icon: 'walk-outline',
    title: 'Sức khoẻ',
    description:
      'Để đếm bước chân giúp Ông/Bà khoẻ mạnh mỗi ngày ạ!',
    privacyNote:
      'Con cháu sẽ vui lắm khi thấy Ông/Bà đi bộ đủ bước mỗi ngày!\n\n(Dữ liệu sức khoẻ chỉ để trong nhà mình, không chia sẻ ra ngoài)',
    request: requestActivityRecognitionPermission,
  },
};

export default function PermissionScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<GenericParamList>>();
  const route = useRoute<RouteProp<Record<string, PermissionRouteParams>, string>>();
  // Trước đây màn này hardcode 'camera' bất kể route.params.permission là gì —
  // khiến màn "Cho phép thông báo"/"health" hiện sai nội dung xin quyền camera.
  const currentPermission: PermissionType = route.params?.permission ?? 'camera';
  const fromSetup = route.params?.fromSetup ?? false;
  const [requesting, setRequesting] = useState(false);

  // Từ Cài đặt/Elder setup (fromSetup=true) → quay lại màn gọi tới. Từ onboarding
  // (fromSetup=false, đây là bước "Cho phép thông báo" trong AuthStack) → đi tiếp
  // sang màn Done thay vì lùi lại, vì đây là luồng tuyến tính không có "trước đó".
  const goNext = useCallback(() => {
    if (fromSetup) {
      navigation.goBack();
    } else {
      navigation.navigate('Done');
    }
  }, [fromSetup, navigation]);

  const config = PERMISSION_CONFIGS[currentPermission];

  const handleAllow = useCallback(async () => {
    setRequesting(true);
    try {
      const granted = await config.request();
      if (granted) {
        Alert.alert(
          'Cảm ơn Ông/Bà!',
          `Quyền ${config.title} đã được cấp. Con cháu cảm ơn Ông/Bà ạ! ❤️`,
          [{text: 'OK', onPress: goNext}],
        );
      } else {
        Alert.alert(
          'Chưa cấp được quyền',
          'Ông/Bà có thể bật quyền này sau trong Cài đặt điện thoại, hoặc nhờ con cháu giúp ạ.',
          [{text: 'OK', onPress: goNext}],
        );
      }
    } catch {
      Alert.alert(
        'Chưa cấp được',
        'Có lỗi khi xin cấp quyền. Ông/Bà có thể thử lại sau hoặc nhờ con cháu cấp giúp ạ.',
      );
    } finally {
      setRequesting(false);
    }
  }, [config, goNext]);

  const handleLater = useCallback(() => {
    Alert.alert(
      'Để sau cũng được ạ',
      'Con cháu có thể cấp quyền này giúp Ông/Bà qua phần Thiết lập sau.',
      [{text: 'OK', onPress: goNext}],
    );
  }, [goNext]);

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <FadeInView pop>
          <Icon name={config.icon} color={Colors.primary} size={80} style={styles.icon} />
        </FadeInView>
        <FadeInView delay={100}>
        <Text style={styles.title}>{config.description}</Text>
        <View style={styles.privacyBox}>
          <Icon name="lock-closed-outline" color={Colors.primary} size={24} style={styles.privacyIcon} />
          <Text style={styles.privacyText}>{config.privacyNote}</Text>
        </View>

        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={[styles.allowButton, requesting && styles.allowButtonDisabled]}
            onPress={handleAllow}
            disabled={requesting}
            activeOpacity={0.8}>
            <Text style={styles.allowButtonText}>{requesting ? 'ĐANG XIN QUYỀN...' : 'ĐỒNG Ý'}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.laterButton}
            onPress={handleLater}
            activeOpacity={0.8}>
            <Text style={styles.laterButtonText}>ĐỂ SAU</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.footerText}>
          Ông/Bà có thể thay đổi cài đặt này bất cứ lúc nào
        </Text>
        </FadeInView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
  },
  content: {
    padding: Spacing.xl,
    alignItems: 'center',
  },
  icon: {
    fontSize: 80,
    marginBottom: Spacing.lg,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
    textAlign: 'center',
    lineHeight: 32,
    marginBottom: Spacing.lg,
  },
  privacyBox: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    shadowColor: Colors.black,
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  privacyIcon: {
    fontSize: 24,
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  privacyText: {
    fontSize: 20,
    color: Colors.textSecondary,
    lineHeight: 28,
    flex: 1,
  },
  buttonContainer: {
    width: '100%',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  allowButton: {
    backgroundColor: Colors.success,
    borderRadius: 20,
    paddingVertical: 20,
    alignItems: 'center',
    minHeight: 72,
    shadowColor: Colors.success,
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  allowButtonDisabled: {
    opacity: 0.6,
  },
  allowButtonText: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.white,
  },
  laterButton: {
    backgroundColor: Colors.border,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    minHeight: 56,
  },
  laterButtonText: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  footerText: {
    fontSize: 16,
    color: Colors.textLight,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
});
