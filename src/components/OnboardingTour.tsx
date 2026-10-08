import React, {useState} from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Colors} from '../theme/colors';
import {Spacing, Radius} from '../theme/spacing';
import {storage} from '../store/storage';
import Icon from './Icon';

const SEEN_KEY = 'onboarding_tour_seen_v1';

/** Đã xem tour giới thiệu lần đầu chưa — gọi trước khi mount `OnboardingTour`. */
export function hasSeenOnboardingTour(): boolean {
  return storage.getBoolean(SEEN_KEY) ?? false;
}

interface Step {
  icon: string;
  title: string;
  description: string;
}

const STEPS: Step[] = [
  {
    icon: 'hand-left-outline',
    title: 'Chào mừng đến với Golden Memories',
    description: 'Nơi cả gia đình cùng lưu giữ kỷ niệm, nhắc nhau ngày giỗ và gửi yêu thương mỗi ngày.',
  },
  {
    icon: 'camera-outline',
    title: 'Dòng thời gian kỷ niệm',
    description: 'Chụp và lưu ảnh gia đình theo từng sự kiện — ai cũng xem lại được, mọi lúc.',
  },
  {
    icon: 'calendar-outline',
    title: 'Lịch Âm thông minh',
    description: 'Tự động nhớ ngày giỗ, lễ Tết theo Âm lịch và nhắc trước để không bao giờ bỏ lỡ.',
  },
  {
    icon: 'mail-outline',
    title: 'Lời chúc & Sức khỏe',
    description: 'Gửi lời chúc, thả tim cho Ông bà, và theo dõi bước chân, uống thuốc mỗi ngày.',
  },
];

/**
 * Tour giới thiệu 4 tính năng lõi khi mở app lần đầu — chỉ hiện 1 lần (lưu cờ MMKV),
 * chỉ dùng ở giao diện Con cháu (Ông bà đã có luồng riêng: `ElderSetupScreen` +
 * `PermissionScreen`, dùng ngôn ngữ ấm áp trực tiếp với Ông bà). Xem
 * docs/project/ui-ux-upgrade-plan.md mục 6 Giai đoạn D, mục 12 "Onboarding tour".
 */
export default function OnboardingTour({onDone}: {onDone: () => void}) {
  const [index, setIndex] = useState(0);
  const step = STEPS[index];
  const isLast = index === STEPS.length - 1;

  const finish = () => {
    storage.set(SEEN_KEY, true);
    onDone();
  };

  return (
    <SafeAreaView style={styles.container}>
      <TouchableOpacity style={styles.skipBtn} onPress={finish} hitSlop={12}>
        <Text style={styles.skipText}>Bỏ qua</Text>
      </TouchableOpacity>

      <View style={styles.content}>
        <View style={styles.iconCircle}>
          <Icon name={step.icon} size={56} color={Colors.primary} />
        </View>
        <Text style={styles.title}>{step.title}</Text>
        <Text style={styles.description}>{step.description}</Text>
      </View>

      <View style={styles.dots}>
        {STEPS.map((_, i) => (
          <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
        ))}
      </View>

      <TouchableOpacity
        style={styles.nextBtn}
        activeOpacity={0.85}
        onPress={() => (isLast ? finish() : setIndex(i => i + 1))}>
        <Text style={styles.nextText}>{isLast ? 'Bắt đầu' : 'Tiếp theo'}</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.surface,
    zIndex: 999,
    justifyContent: 'space-between',
    paddingBottom: Spacing.xl,
  },
  skipBtn: {alignSelf: 'flex-end', padding: Spacing.lg},
  skipText: {fontSize: 14, fontWeight: '700', color: Colors.textMuted},
  content: {flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.xl},
  iconCircle: {
    width: 120, height: 120, borderRadius: 60,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: Spacing.xl,
  },
  title: {fontSize: 22, fontWeight: '800', color: Colors.textPrimary, textAlign: 'center', marginBottom: Spacing.sm},
  description: {fontSize: 15, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22, paddingHorizontal: Spacing.md},
  dots: {flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: Spacing.lg},
  dot: {width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.border},
  dotActive: {backgroundColor: Colors.primary, width: 22},
  nextBtn: {
    marginHorizontal: Spacing.xl,
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    paddingVertical: 15,
    alignItems: 'center',
  },
  nextText: {color: Colors.white, fontSize: 16, fontWeight: '800'},
});
