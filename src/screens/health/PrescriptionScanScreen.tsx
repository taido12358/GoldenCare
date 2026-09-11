import React, {useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Image,
  Alert,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useRoute, useNavigation, type RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import Card from '../../components/Card';
import Button from '../../components/Button';
import LoadingScreen from '../../components/LoadingScreen';
import FadeInView from '../../components/FadeInView';
import Icon from '../../components/Icon';
import {healthService} from '../../services/healthService';
import {toast} from '../../store/useToastStore';
import {recognizeTextFromImage} from '../../services/ocrService';
import {
  pickFromLibrary,
  takePhoto,
  uploadPrescriptionPhoto,
  type PickedPhoto,
} from '../../services/photoService';
import type {HealthStackParamList} from '../../navigation/AppNavigator';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';

export default function PrescriptionScanScreen() {
  const route = useRoute<RouteProp<HealthStackParamList, 'PrescriptionScan'>>();
  const navigation = useNavigation<NativeStackNavigationProp<HealthStackParamList>>();
  const {elderId, elderName} = route.params;
  const familyId = useFamilyStore(state => state.familyId);

  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePickPhoto = () => {
    Alert.alert('Ảnh đơn thuốc', 'Chụp rõ nét, đủ ánh sáng để đọc chính xác hơn', [
      {
        text: 'Chụp ảnh',
        onPress: async () => {
          try {
            const p = await takePhoto();
            if (p) {
              setPhoto(p);
              setError(null);
            }
          } catch (err: unknown) {
            toast.error(getFriendlyErrorMessage(err, 'Không mở được camera'));
          }
        },
      },
      {
        text: 'Chọn từ thư viện',
        onPress: async () => {
          try {
            const photos = await pickFromLibrary(1);
            if (photos[0]) {
              setPhoto(photos[0]);
              setError(null);
            }
          } catch (err: unknown) {
            toast.error(getFriendlyErrorMessage(err, 'Không mở được thư viện ảnh'));
          }
        },
      },
      {text: 'Huỷ', style: 'cancel'},
    ]);
  };

  const handleScan = async () => {
    if (!photo || !familyId) {
      return;
    }
    setScanning(true);
    setError(null);
    try {
      // Đọc chữ ngay trên máy (ML Kit, miễn phí) song song với upload ảnh lên lưu trữ.
      const [rawText, imageUrl] = await Promise.all([
        recognizeTextFromImage(photo.uri),
        uploadPrescriptionPhoto(familyId, photo),
      ]);
      if (!rawText.trim()) {
        throw new Error('Không đọc được chữ trong ảnh — hãy chụp rõ nét, đủ sáng rồi thử lại');
      }
      const res = await healthService.scanPrescription(elderId, imageUrl, rawText);
      const result = res.data?.data;
      if (!result) {
        throw new Error('Không nhận được kết quả quét');
      }
      navigation.replace('PrescriptionReview', {
        scanId: result.scan_id,
        rawText: result.raw_text,
        medications: result.medications,
        elderName,
      });
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, 'Không quét được đơn thuốc, vui lòng thử lại'));
    } finally {
      setScanning(false);
    }
  };

  if (scanning) {
    return <LoadingScreen message="Đang đọc đơn thuốc..." />;
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <FadeInView>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            accessibilityLabel="Quay lại">
            <Text style={styles.backText}>← Quay lại</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Quét đơn thuốc</Text>
          <View style={styles.backButton} />
        </View>

        <Text style={styles.subtitle}>
          Cho <Icon name="person-outline" size={13} color={Colors.textSecondary} /> {elderName} — chụp hoặc chọn ảnh đơn thuốc, hệ thống sẽ tự đọc tên thuốc,
          liều lượng và gợi ý giờ uống. Bạn luôn xem lại và sửa được trước khi lưu.
        </Text>

        <Card style={styles.photoCard}>
          {photo ? (
            <TouchableOpacity onPress={handlePickPhoto} activeOpacity={0.8}>
              <Image source={{uri: photo.uri}} style={styles.photoPreview} resizeMode="cover" />
              <Text style={styles.changePhotoText}>Chạm để đổi ảnh khác</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.photoPlaceholder}
              onPress={handlePickPhoto}
              activeOpacity={0.7}>
              <Icon name="camera-outline" size={40} color={Colors.primary} />
              <Text style={styles.photoPlaceholderText}>Chụp / chọn ảnh đơn thuốc</Text>
            </TouchableOpacity>
          )}
        </Card>

        {error && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>
              <Icon name="warning-outline" size={16} color={Colors.danger} /> {error}
            </Text>
          </View>
        )}

        <Button
          title="QUÉT ĐƠN THUỐC"
          onPress={handleScan}
          disabled={!photo}
          style={styles.scanButton}
        />
        </FadeInView>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  backButton: {
    width: 80,
  },
  backText: {
    fontSize: 15,
    color: Colors.primary,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
    marginBottom: Spacing.lg,
  },
  photoCard: {
    marginBottom: Spacing.lg,
    padding: Spacing.sm,
  },
  photoPlaceholder: {
    height: 220,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  photoPlaceholderText: {
    fontSize: 15,
    color: Colors.primary,
    fontWeight: '600',
  },
  photoPreview: {
    width: '100%',
    height: 260,
    borderRadius: 12,
  },
  changePhotoText: {
    textAlign: 'center',
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  errorContainer: {
    marginBottom: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.tintRed,
    borderRadius: 12,
  },
  errorText: {
    fontSize: 14,
    color: Colors.danger,
  },
  scanButton: {
    marginTop: Spacing.sm,
  },
});
