import React, {useState, useEffect, useRef, useCallback} from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Animated,
  Linking,
  ActivityIndicator,
} from 'react-native';
import {useNavigation, useRoute, RouteProp} from '@react-navigation/native';
import type {AuthScreenNavigationProp} from '../../navigation/types';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Button from '../../components/Button';
import Card from '../../components/Card';
import FadeInView from '../../components/FadeInView';
import {familyService, Family} from '../../services/familyService';
import {useFamilyStore} from '../../store/useFamilyStore';
import {useAuthStore} from '../../store/useAuthStore';
import Icon from '../../components/Icon';
import {uploadAvatar, type PickedPhoto} from '../../services/photoService';
import {authService} from '../../services/authService';
import {toast} from '../../store/useToastStore';
import {logger} from '../../utils/logger';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import {launchCamera} from 'react-native-image-picker';
import BarcodeScanning, {BarcodeFormat} from '@react-native-ml-kit/barcode-scanning';

const INVITE_CODE_LENGTH = 6;

/** Xem ghi chú giống hệt ở CreateFamilyScreen — chỉ có familyId sau khi tham gia thành công. */
async function uploadPendingAvatar(
  familyId: string,
  photo: PickedPhoto,
  setUser: ReturnType<typeof useAuthStore.getState>['setUser'],
): Promise<void> {
  try {
    const publicUrl = await uploadAvatar(familyId, photo);
    setUser({avatar_url: publicUrl});
    const user = useAuthStore.getState().user;
    if (user?.name && user.role) {
      await authService.updateProfile({
        name: user.name,
        role: user.role,
        font_size: user.font_size,
        avatar_url: publicUrl,
      });
    }
  } catch (err: unknown) {
    logger.warn('JoinFamilyScreen: upload ảnh đại diện thất bại', err);
    toast.warning('Chưa lưu được ảnh đại diện — bạn có thể đổi lại sau ở Hồ sơ cá nhân.');
  }
}

export default function JoinFamilyScreen() {
  const navigation = useNavigation<AuthScreenNavigationProp>();
  const route = useRoute<
    RouteProp<Record<string, {deepLinkCode?: string; pendingAvatar?: PickedPhoto} | undefined>, string>
  >();
  const {setFamily, setMyRole} = useFamilyStore();
  const user = useAuthStore(state => state.user);
  const setUser = useAuthStore(state => state.setUser);
  const isElder = user?.role === 'elder';

  const deepLinkCode = route.params?.deepLinkCode;
  const pendingAvatar = route.params?.pendingAvatar;
  const deepLinkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    return () => {
      mountedRef.current = false;
      if (deepLinkTimerRef.current) {
        clearTimeout(deepLinkTimerRef.current);
      }
    };
  }, []);

  const [inviteCode, setInviteCode] = useState<string[]>(() => {
    if (deepLinkCode && deepLinkCode.length === INVITE_CODE_LENGTH) {
      return deepLinkCode.toUpperCase().split('');
    }
    return Array(INVITE_CODE_LENGTH).fill('');
  });
  const [isJoining, setIsJoining] = useState(false);
  const [familyInfo, setFamilyInfo] = useState<Family | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [joinedSuccessfully, setJoinedSuccessfully] = useState(false);
  const [isScanningQR, setIsScanningQR] = useState(false);

  const inputRefs = useRef<(TextInput | null)[]>([]);
  const shakeAnimation = useRef(new Animated.Value(0)).current;
  const welcomeAnimation = useRef(new Animated.Value(0)).current;

  // Ref luôn trỏ tới bản `handleJoin` mới nhất — listener deep-link (đăng ký 1 lần lúc mount, xem
  // dưới) trước đây đóng gói `handleJoin` cũ với state isJoining/joinedSuccessfully lúc mount, nên
  // guard "chặn gọi trùng" bị vô hiệu hoá nếu sự kiện 'url' bắn ra lần 2 (Android redeliver intent,
  // bấm lại link mời trong lúc request đầu đang chạy hoặc sau khi đã join xong). Gọi qua ref để luôn
  // thấy state mới nhất — cùng pattern đã dùng ở OTPVerifyScreen.
  const handleJoinRef = useRef<(code: string) => void>(() => {});

  // Deep link listener
  useEffect(() => {
    const handleDeepLink = (event: {url: string}) => {
      const url = event.url;
      const match = url.match(/[?&]code=([A-Za-z0-9]{6})/);
      if (match && match[1]) {
        const code = match[1].toUpperCase().split('');
        setInviteCode(code);
        // Auto-submit if all 6 chars filled — store ID so it can be cleared on unmount.
        deepLinkTimerRef.current = setTimeout(() => {
          if (mountedRef.current && code.every(c => c !== '')) {
            handleJoinRef.current(code.join(''));
          }
        }, 500);
      }
    };

    const subscription = Linking.addEventListener('url', handleDeepLink);

    // Check initial URL
    Linking.getInitialURL().then(url => {
      if (url) {
        handleDeepLink({url});
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  // Welcome animation on success
  useEffect(() => {
    if (joinedSuccessfully) {
      Animated.sequence([
        Animated.timing(welcomeAnimation, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ]).start();

      const timer = setTimeout(() => {
        navigation.navigate('NotificationPermission', {permission: 'notification'});
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, [joinedSuccessfully, navigation, welcomeAnimation]);

  const triggerShake = useCallback(() => {
    Animated.sequence([
      Animated.timing(shakeAnimation, {
        toValue: 10,
        duration: 50,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnimation, {
        toValue: -10,
        duration: 50,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnimation, {
        toValue: 10,
        duration: 50,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnimation, {
        toValue: 0,
        duration: 50,
        useNativeDriver: true,
      }),
    ]).start();
  }, [shakeAnimation]);

  const handleCodeChange = useCallback(
    (index: number, value: string) => {
      if (isJoining || joinedSuccessfully) {
        return;
      }

      const char = value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(-1);
      const newCode = [...inviteCode];
      newCode[index] = char;
      setInviteCode(newCode);
      setError(null);

      // Auto-focus next input
      if (char && index < INVITE_CODE_LENGTH - 1) {
        inputRefs.current[index + 1]?.focus();
      }

      // Auto-submit when all 6 characters filled
      if (newCode.every(c => c !== '')) {
        const fullCode = newCode.join('');
        setTimeout(() => handleJoin(fullCode), 300);
      }
    },
    // handleJoin định nghĩa bên dưới; thêm vào deps sẽ tạo vòng lặp không cần thiết.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inviteCode, isJoining, joinedSuccessfully],
  );

  const handleKeyPress = useCallback(
    (index: number, key: string) => {
      if (key === 'Backspace' && !inviteCode[index] && index > 0) {
        inputRefs.current[index - 1]?.focus();
      }
    },
    [inviteCode],
  );

  const handleJoin = useCallback(
    async (code: string) => {
      if (isJoining || joinedSuccessfully) {
        return;
      }

      setIsJoining(true);
      setError(null);

      try {
        const response = await familyService.join(code);
        if (response.data.success) {
          const {family, member_role} = response.data.data;
          setFamilyInfo(family);
          setFamily(family.id, family.name, family.invite_code || '');
          setMyRole(member_role as 'admin' | 'member' | 'elder');
          setJoinedSuccessfully(true);
          if (pendingAvatar) {
            void uploadPendingAvatar(family.id, pendingAvatar, setUser);
          }
        }
      } catch (err: unknown) {
        // Bug thật: server trả 404 cho mã mời sai và 400 (không phải 409) cho "đã là thành viên
        // rồi" — nhánh status===409 ở đây không bao giờ khớp nên "đã là thành viên" luôn rơi vào
        // else, và else lại đọc sai tên field (`data.message` thay vì `data.error` — server dùng
        // {success, error}, xem convention chung ở utils/errorMessage.ts). Kết quả: thông điệp cụ
        // thể của server (đã là thành viên, gia đình đã đạt tối đa thành viên, thử mã quá nhiều
        // lần bị chặn tạm thời) đều bị mất, chỉ còn "Có lỗi xảy ra. Vui lòng thử lại." chung chung.
        // Dùng getFriendlyErrorMessage (đã dùng đúng ở các màn khác trong app) thay vì tự parse
        // theo status code dễ lệch với server.
        triggerShake();
        setInviteCode(Array(INVITE_CODE_LENGTH).fill(''));
        inputRefs.current[0]?.focus();
        setError(getFriendlyErrorMessage(err, 'Mã mời không tồn tại. Vui lòng kiểm tra lại.'));
      } finally {
        setIsJoining(false);
      }
    },
    [isJoining, joinedSuccessfully, setFamily, setMyRole, triggerShake, pendingAvatar, setUser],
  );

  useEffect(() => {
    handleJoinRef.current = handleJoin;
  }, [handleJoin]);

  const handleScanQR = useCallback(async () => {
    setIsScanningQR(true);
    setError(null);
    try {
      const result = await launchCamera({ mediaType: 'photo', cameraType: 'back', saveToPhotos: false });
      if (!result.assets?.[0]?.uri) { setIsScanningQR(false); return; }
      const barcodes = await BarcodeScanning.scan(result.assets[0].uri);
      const qr = barcodes.find(b => b.format === BarcodeFormat.QR_CODE);
      if (!qr) {
        setError('Không tìm thấy mã QR trong ảnh. Hãy thử lại và chụp rõ hơn nhé!');
        setIsScanningQR(false);
        return;
      }
      const match = qr.value.match(/[?&]code=([A-Za-z0-9]{6})/);
      if (!match) {
        setError('Mã QR này không phải mã mời Golden Memories.');
        setIsScanningQR(false);
        return;
      }
      const code = match[1].toUpperCase();
      setInviteCode(code.split(''));
      setIsScanningQR(false);
      setTimeout(() => handleJoinRef.current(code), 300);
    } catch (err) {
      logger.warn('JoinFamilyScreen: QR scan failed', err);
      setError('Không quét được mã QR. Bạn thử lại hoặc nhập mã thủ công nhé.');
      setIsScanningQR(false);
    }
  }, []);

  const allDigitsFilled = inviteCode.every(c => c !== '');

  // ---- WELCOME SUCCESS STATE ----
  if (joinedSuccessfully && familyInfo) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.successContainer}>
          <Animated.View
            style={[
              styles.successContent,
              {
                opacity: welcomeAnimation,
                transform: [
                  {
                    scale: welcomeAnimation.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.8, 1],
                    }),
                  },
                ],
              },
            ]}>
            <Icon name="heart" color={Colors.primary} size={72} style={styles.successEmoji} />
            <Text style={styles.successTitle}>
              {isElder
                ? `Chào mừng ${user?.name || 'Ông/Bà'} đến với`
                : 'Chào mừng đến với'}
            </Text>
            <Text style={styles.successFamilyName}>
              {familyInfo.name}!
            </Text>
            <Text style={styles.successMessage}>
              {isElder
                ? 'Con cháu đang chờ Ông/Bà khám phá những kỷ niệm đẹp!'
                : 'Cùng nhau lưu giữ những kỷ niệm đẹp nhé!'}
            </Text>
          </Animated.View>
        </View>
      </SafeAreaView>
    );
  }

  // ---- INPUT STATE ----
  return (
    <SafeAreaView style={styles.safe}>
      <FadeInView style={styles.container}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}>
          <Text style={[styles.backText, isElder && styles.backTextLarge]}>
            ← Quay lại
          </Text>
        </TouchableOpacity>

        <Text style={[styles.title, isElder && styles.titleLarge]}>
          Tham gia nhóm gia đình
        </Text>
        <Text style={[styles.subtitle, isElder && styles.subtitleLarge]}>
          Nhập mã 6 ký tự con cháu gửi cho{'\n'}
          {isElder ? 'Ông/Bà nhé!' : 'bạn nhé!'}
        </Text>

        <Animated.View
          style={[
            styles.codeRow,
            {transform: [{translateX: shakeAnimation}]},
          ]}>
          {inviteCode.map((char, index) => (
            <TextInput
              key={index}
              ref={ref => {
                inputRefs.current[index] = ref;
              }}
              style={[
                styles.codeInput,
                isElder && styles.codeInputLarge,
                char !== '' && styles.codeInputFilled,
              ]}
              value={char}
              onChangeText={text => handleCodeChange(index, text)}
              onKeyPress={({nativeEvent}) =>
                handleKeyPress(index, nativeEvent.key)
              }
              keyboardType="default"
              maxLength={1}
              editable={!isJoining && !joinedSuccessfully}
              selectTextOnFocus
              autoCapitalize="characters"
              caretHidden
            />
          ))}
        </Animated.View>

        {error !== null && (
          <View style={styles.errorContainer}>
            <Text style={[styles.errorText, isElder && styles.errorTextLarge]}>
              {error}
            </Text>
          </View>
        )}

        {/* QR scan button */}
        <TouchableOpacity
          style={[styles.qrButton, isElder && styles.qrButtonLarge, (isJoining || joinedSuccessfully) && styles.qrButtonDisabled]}
          onPress={handleScanQR}
          disabled={isScanningQR || isJoining || joinedSuccessfully}
          activeOpacity={0.75}
        >
          {isScanningQR ? (
            <ActivityIndicator size="small" color={Colors.primary} />
          ) : (
            <Icon name="qr-code" size={isElder ? 24 : 20} color={Colors.primary} />
          )}
          <Text style={[styles.qrButtonText, isElder && styles.qrButtonTextLarge]}>
            {isScanningQR ? 'Đang quét…' : 'Quét mã QR'}
          </Text>
        </TouchableOpacity>

        <Card style={[styles.hintCard, isElder && styles.hintCardLarge]}>
          <Text style={[styles.hintText, isElder && styles.hintTextLarge]}>
            Hoặc camera điện thoại quét mã QR{'\n'}sẽ tự mở và điền mã cho bạn!
          </Text>
        </Card>

        <View style={styles.buttonContainer}>
          <Button
            title="THAM GIA NHÓM"
            onPress={() => handleJoin(inviteCode.join(''))}
            disabled={!allDigitsFilled}
            loading={isJoining}
            variant="primary"
          />
        </View>
      </FadeInView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  backButton: {
    alignSelf: 'flex-start',
    marginBottom: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  backText: {
    fontSize: 16,
    color: Colors.primary,
    fontWeight: '500',
  },
  backTextLarge: {
    fontSize: 22,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  titleLarge: {
    fontSize: 34,
    marginBottom: Spacing.md,
  },
  subtitle: {
    fontSize: 15,
    color: Colors.textSecondary,
    lineHeight: 22,
    marginBottom: Spacing.xl,
  },
  subtitleLarge: {
    fontSize: 20,
    lineHeight: 28,
    marginBottom: Spacing.xxl,
  },
  codeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  codeInput: {
    width: 48,
    height: 56,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 12,
    backgroundColor: Colors.white,
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  codeInputLarge: {
    width: 56,
    height: 64,
    fontSize: 28,
    borderRadius: 16,
  },
  codeInputFilled: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight + '30',
  },
  errorContainer: {
    backgroundColor: Colors.danger + '15',
    padding: Spacing.md,
    borderRadius: 8,
    marginBottom: Spacing.md,
  },
  errorText: {
    color: Colors.danger,
    fontSize: 14,
    textAlign: 'center',
  },
  errorTextLarge: {
    fontSize: 18,
  },
  hintCard: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
    backgroundColor: Colors.primaryLight + '30',
    borderRadius: 12,
    borderWidth: 0,
    elevation: 0,
    shadowOpacity: 0,
  },
  hintCardLarge: {
    paddingVertical: Spacing.lg,
  },
  hintText: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  hintTextLarge: {
    fontSize: 18,
    lineHeight: 26,
  },
  qrButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: Spacing.md,
    marginBottom: Spacing.md,
    backgroundColor: Colors.primaryLight + '20',
  },
  qrButtonLarge: {
    paddingVertical: Spacing.lg,
    borderRadius: 18,
    marginBottom: Spacing.lg,
  },
  qrButtonDisabled: {
    opacity: 0.5,
  },
  qrButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.primary,
  },
  qrButtonTextLarge: {
    fontSize: 20,
  },
  buttonContainer: {
    marginTop: Spacing.sm,
  },

  // Success state
  successContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    backgroundColor: Colors.background,
  },
  successContent: {
    alignItems: 'center',
  },
  successEmoji: {
    fontSize: 72,
    marginBottom: Spacing.lg,
  },
  successTitle: {
    fontSize: 22,
    fontWeight: '600',
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  successFamilyName: {
    fontSize: 32,
    fontWeight: '800',
    color: Colors.primary,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  successMessage: {
    fontSize: 16,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
});
