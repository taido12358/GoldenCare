import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Image,
} from 'react-native';
import Video from 'react-native-video';
import {useNavigation, useRoute, RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {healthService} from '../../services/healthService';
import {logger} from '../../utils/logger';
import type {HealthStackParamList} from '../../navigation/AppNavigator';
import {useFontSizeScale} from '../../components/ElderText';
import {scaledElderFontSize} from '../../theme/typography';
import Icon from '../../components/Icon';

type ReminderRoute = RouteProp<HealthStackParamList, 'ElderMedicationReminder'>;

export default function ElderMedicationReminderScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<HealthStackParamList>>();
  const {params} = useRoute<ReminderRoute>();
  // "Cỡ chữ" đã chọn ở Cài đặt — màn nhắc thuốc phải rõ chữ nhất trong app.
  const fontSizeScale = useFontSizeScale();
  const fs = useCallback(
    (basePx: number, key: Parameters<typeof scaledElderFontSize>[2] = 'body1') =>
      scaledElderFontSize(basePx, fontSizeScale, key),
    [fontSizeScale],
  );

  const [actionTaken, setActionTaken] = useState(false);
  const [successAnim] = useState(new Animated.Value(0));
  const [voiceUrl, setVoiceUrl] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);

  // Ông bà không cần đọc chữ: mở màn nhắc là tự đọc to lời nhắc (nếu server bật TTS).
  useEffect(() => {
    let cancelled = false;
    healthService
      .getMedicationVoice(params.logId)
      .then(res => {
        const url = res.data?.data?.audio_url ?? null;
        if (!cancelled && url) {
          setVoiceUrl(url);
          setSpeaking(true);
        }
      })
      .catch(err => logger.warn('ElderMedicationReminder: không tải được giọng nói', err));
    return () => {
      cancelled = true;
    };
  }, [params.logId]);

  const handleMarkTaken = useCallback(async () => {
    setActionTaken(true);
    try {
      await healthService.updateMedicationLog(params.logId, 'taken');
    } catch (err: unknown) {
      logger.warn('ElderMedicationReminder: cập nhật thất bại', err);
    }

    Animated.sequence([
      Animated.spring(successAnim, {
        toValue: 1,
        friction: 4,
        useNativeDriver: true,
      }),
      Animated.delay(1200),
    ]).start(() => navigation.goBack());
  }, [params.logId, successAnim, navigation]);

  const handleRemindLater = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  if (actionTaken) {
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
            <Icon name="checkmark-circle" size={80} color={Colors.success} />
          </Animated.View>
          <Text style={[styles.successTitle, {fontSize: fs(30, 'headline')}]}>Đã ghi nhận!</Text>
          <Text style={[styles.successMessage, {fontSize: fs(20, 'subtitle')}]}>
            Cảm ơn Ông/Bà đã uống thuốc đúng giờ ạ!
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.centeredContent}>
        {params.photoUrl ? (
          <Image source={{uri: params.photoUrl}} style={styles.medPhoto} resizeMode="cover" />
        ) : (
          <Icon name="medkit-outline" size={80} style={styles.icon} />
        )}

        <Text style={[styles.greeting, {fontSize: fs(24, 'title')}]}>Ông/Bà ơi, đến giờ uống</Text>
        <Text style={[styles.medicationName, {fontSize: fs(28, 'headline')}]}>{params.medicationName}</Text>
        <Text style={[styles.greetingSuffix, {fontSize: fs(24, 'title')}]}>rồi ạ!</Text>

        <View style={styles.detailCard}>
          <View style={styles.detailRow}>
            <Icon name="time-outline" size={24} style={styles.detailIcon} />
            <Text style={[styles.detailLabel, {fontSize: fs(20, 'subtitle')}]}>{params.scheduledTime}</Text>
          </View>
          {params.dosage ? (
            <View style={styles.detailRow}>
              <Icon name="medkit-outline" size={24} style={styles.detailIcon} />
              <Text style={[styles.detailLabel, {fontSize: fs(20, 'subtitle')}]}>{params.dosage}</Text>
            </View>
          ) : null}
          {params.notes ? (
            <View style={styles.detailRow}>
              <Icon name="document-text-outline" size={24} style={styles.detailIcon} />
              <Text style={[styles.detailLabel, {fontSize: fs(20, 'subtitle')}]}>{params.notes}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.buttonContainer}>
          {voiceUrl ? (
            <TouchableOpacity
              style={styles.voiceButton}
              onPress={() => setSpeaking(s => !s)}
              activeOpacity={0.8}>
              <View style={styles.btnContent}>
                <Icon
                  name={speaking ? 'pause-outline' : 'volume-high-outline'}
                  size={20}
                  color={Colors.primaryDark}
                />
                <Text style={styles.voiceButtonText}>
                  {speaking ? 'DỪNG ĐỌC' : 'NGHE LẠI'}
                </Text>
              </View>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={styles.takenButton}
            onPress={handleMarkTaken}
            activeOpacity={0.8}>
            <View style={styles.btnContent}>
              <Icon name="checkmark-circle" size={22} color={Colors.white} />
              <Text style={styles.takenButtonText}>ĐÃ UỐNG RỒI</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.remindButton}
            onPress={handleRemindLater}
            activeOpacity={0.8}>
            <View style={styles.btnContent}>
              <Icon name="alarm-outline" size={20} color={Colors.textSecondary} />
              <Text style={styles.remindButtonText}>ĐỂ SAU</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Trình phát ẩn — mount khi đang đọc, đọc xong tự gỡ để "Nghe lại" phát từ đầu */}
        {speaking && voiceUrl && (
          <Video
            source={{uri: voiceUrl}}
            style={styles.hiddenPlayer}
            playInBackground={false}
            ignoreSilentSwitch="ignore"
            onEnd={() => setSpeaking(false)}
            onError={e => {
              logger.warn('ElderMedicationReminder: phát giọng nói lỗi', e);
              setSpeaking(false);
            }}
          />
        )}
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
    marginBottom: Spacing.lg,
  },
  medPhoto: {
    width: 160,
    height: 160,
    borderRadius: 24,
    marginBottom: Spacing.lg,
    backgroundColor: Colors.border,
    borderWidth: 3,
    borderColor: Colors.white,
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
  btnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  voiceButton: {
    backgroundColor: Colors.primaryLight,
    borderRadius: 20,
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 64,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  voiceButtonText: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  hiddenPlayer: {
    width: 0,
    height: 0,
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
});
