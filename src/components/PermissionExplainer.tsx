import React from 'react';
import {View, Text, Modal, TouchableOpacity, StyleSheet} from 'react-native';
import {Colors} from '../theme/colors';
import {Spacing} from '../theme/spacing';
import Icon from './Icon';

type PermissionType = 'camera' | 'notification' | 'health';

interface PermissionInfo {
  icon: string;
  title: string;
  message: string;
  extra?: string;
}

const PERMISSION_INFO: Record<PermissionType, PermissionInfo> = {
  camera: {
    icon: 'camera-outline',
    title: 'Quyền chụp ảnh',
    message:
      'Để Ông/Bà chụp ảnh gửi cho con cháu, chúng con cần quyền dùng camera ạ!',
    extra: 'Ảnh Ông/Bà chụp sẽ được lưu riêng tư trong nhóm gia đình, chỉ người nhà mình xem được!',
  },
  notification: {
    icon: 'notifications-outline',
    title: 'Quyền nhận thông báo',
    message:
      'Để chúng con báo cho Ông/Bà khi có ảnh mới, lời chúc từ con cháu gửi đến ạ!',
    extra: 'Ông/Bà sẽ không bỏ lỡ tin nhắn nào từ gia đình mình! ❤️',
  },
  health: {
    icon: 'walk-outline',
    title: 'Quyền theo dõi sức khoẻ',
    message: 'Để đếm bước chân giúp Ông/Bà khoẻ mạnh mỗi ngày ạ!',
    extra: 'Con cháu sẽ vui lắm khi thấy Ông/Bà đi bộ đủ bước mỗi ngày!',
  },
};

interface PermissionExplainerProps {
  permission: PermissionType;
  visible: boolean;
  onAgree: () => void;
  onDismiss: () => void;
}

export default function PermissionExplainer({
  permission,
  visible,
  onAgree,
  onDismiss,
}: PermissionExplainerProps) {
  const info = PERMISSION_INFO[permission];

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.container}>
          <Icon name={info.icon} size={64} color={Colors.primary} style={styles.icon} />
          <Text style={styles.title}>{info.title}</Text>
          <Text style={styles.message}>{info.message}</Text>
          {info.extra && <Text style={styles.extra}>{info.extra}</Text>}

          <TouchableOpacity
            style={styles.agreeButton}
            onPress={onAgree}
            activeOpacity={0.8}>
            <Text style={styles.agreeText}>ĐỒNG Ý</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.laterButton}
            onPress={onDismiss}
            activeOpacity={0.6}>
            <Text style={styles.laterText}>ĐỂ SAU</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: Colors.overlayDark,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  container: {
    backgroundColor: Colors.white,
    borderRadius: 24,
    padding: Spacing.xl,
    alignItems: 'center',
    width: '100%',
    maxWidth: 360,
  },
  icon: {
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
    textAlign: 'center',
  },
  message: {
    fontSize: 18,
    color: Colors.textPrimary,
    textAlign: 'center',
    lineHeight: 26,
    marginBottom: Spacing.sm,
  },
  extra: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: Spacing.lg,
  },
  agreeButton: {
    backgroundColor: Colors.success,
    borderRadius: 12,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    marginBottom: Spacing.sm,
  },
  agreeText: {
    color: Colors.white,
    fontSize: 18,
    fontWeight: '700',
  },
  laterButton: {
    borderRadius: 12,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  laterText: {
    color: Colors.textSecondary,
    fontSize: 15,
  },
});
