import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {healthService} from '../../services/healthService';
import Button from '../../components/Button';
import LoadingScreen from '../../components/LoadingScreen';

interface ReminderData {
  logId: string;
  medicationName: string;
  dosage: string;
  scheduledTime: string;
  notes: string | null;
}

export default function ElderMedicationReminderScreen() {
  const [reminder, setReminder] = useState<ReminderData | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionTaken, setActionTaken] = useState(false);
  const [successAnim] = useState(new Animated.Value(0));

  useEffect(() => {
    const timer = setTimeout(() => {
      setReminder({
        logId: 'log-1',
        medicationName: 'Thuốc huyết áp Amlodipine',
        dosage: '5mg — 1 viên',
        scheduledTime: '07:00',
        notes: 'Uống sau bữa ăn',
      });
      setLoading(false);
    }, 500);

    return () => clearTimeout(timer);
  }, []);

  const handleMarkTaken = useCallback(async () => {
    if (!reminder) {
      return;
    }
    setActionTaken(true);
    try {
      await healthService.updateMedicationLog(reminder.logId, 'taken');
    } catch (err: unknown) {
      void err;
    }

    Animated.sequence([
      Animated.spring(successAnim, {
        toValue: 1,
        friction: 4,
        useNativeDriver: true,
      }),
      Animated.delay(1500),
    ]).start();
  }, [reminder, successAnim]);

  const handleRemindLater = useCallback(() => {
    setActionTaken(true);
  }, []);

  if (loading) {
    return <LoadingScreen message="Đang tải nhắc nhở..." />;
  }

  if (actionTaken && !reminder) {
    return (
      <View style={styles.container}>
        <View style={styles.centeredContent}>
          <Animated.View
            style={[
              styles.checkmarkContainer,
              {
                transform: [
                  {
                    scale: successAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.5, 1],
                    }),
                  },
                ],
              },
            ]}>
            <Text style={styles.checkmark}>✅</Text>
          </Animated.View>
          <Text style={styles.successTitle}>Đã ghi nhận!</Text>
          <Text style={styles.successMessage}>
            Cảm ơn Ông/Bà đã uống thuốc đúng giờ ạ!
          </Text>
        </View>
      </View>
    );
  }

  if (!reminder) {
    return (
      <View style={styles.container}>
        <View style={styles.centeredContent}>
          <Text style={styles.emptyIcon}>💊</Text>
          <Text style={styles.emptyTitle}>Không có nhắc nhở nào</Text>
          <Text style={styles.emptyMessage}>
            Hẹn giờ uống thuốc tiếp theo nhé Ông/Bà!
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.centeredContent}>
        <Text style={styles.icon}>💊</Text>

        <Text style={styles.greeting}>
          Ông ơi, đến giờ uống
        </Text>
        <Text style={styles.medicationName}>
          {reminder.medicationName}
        </Text>
        <Text style={styles.greetingSuffix}>rồi ạ!</Text>

        <View style={styles.detailCard}>
          <View style={styles.detailRow}>
            <Text style={styles.detailIcon}>🕐</Text>
            <Text style={styles.detailLabel}>{reminder.scheduledTime}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailIcon}>💊</Text>
            <Text style={styles.detailLabel}>{reminder.dosage}</Text>
          </View>
          {reminder.notes && (
            <View style={styles.detailRow}>
              <Text style={styles.detailIcon}>📝</Text>
              <Text style={styles.detailLabel}>{reminder.notes}</Text>
            </View>
          )}
        </View>

        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.takenButton}
            onPress={handleMarkTaken}
            activeOpacity={0.8}>
            <Text style={styles.takenButtonText}>✅ ĐÃ UỐNG RỒI</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.remindButton}
            onPress={handleRemindLater}
            activeOpacity={0.8}>
            <Text style={styles.remindButtonText}>⏰ NHẮC LẠI 15 PHÚT</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  centeredContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  icon: {
    fontSize: 80,
    marginBottom: Spacing.lg,
  },
  greeting: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  medicationName: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.danger,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  greetingSuffix: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
  },
  detailCard: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: Spacing.lg,
    width: '100%',
    marginBottom: Spacing.xl,
    shadowColor: Colors.black,
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  detailIcon: {
    fontSize: 24,
    marginRight: Spacing.md,
  },
  detailLabel: {
    fontSize: 20,
    color: Colors.textPrimary,
    fontWeight: '500',
  },
  buttonContainer: {
    width: '100%',
    gap: Spacing.md,
  },
  takenButton: {
    backgroundColor: Colors.success,
    borderRadius: 20,
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 72,
    shadowColor: Colors.success,
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  takenButtonText: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.white,
  },
  remindButton: {
    backgroundColor: Colors.border,
    borderRadius: 20,
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 64,
  },
  remindButtonText: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  checkmarkContainer: {
    marginBottom: Spacing.lg,
  },
  checkmark: {
    fontSize: 80,
  },
  successTitle: {
    fontSize: 30,
    fontWeight: '700',
    color: Colors.success,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  successMessage: {
    fontSize: 20,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 28,
  },
  emptyIcon: {
    fontSize: 72,
    marginBottom: Spacing.lg,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  emptyMessage: {
    fontSize: 18,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 26,
  },
});
