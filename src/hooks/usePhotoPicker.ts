import {useState} from 'react';
import {Alert} from 'react-native';
import {pickFromLibrary, takePhoto, type PickedPhoto} from '../services/photoService';
import {toast} from '../store/useToastStore';
import {getFriendlyErrorMessage} from '../utils/errorMessage';

interface UsePhotoPickerOptions {
  maxPhotos: number;
  /** Toast khi đã chọn đủ `maxPhotos` ảnh. Mặc định: "Đã đủ ảnh — tối đa N ảnh." */
  limitReachedMessage?: (max: number) => string;
  /** Nội dung dialog chọn nguồn ảnh. Mặc định: "Bạn có thể thêm tối đa N ảnh". */
  pickerPromptMessage?: (remaining: number) => string;
}

/**
 * Logic chọn nhiều ảnh (camera hoặc thư viện) dùng chung giữa UploadPhotosScreen và
 * CreateMemoryScreen — trước đây 2 màn tự lặp lại y hệt logic này, sửa 1 nơi dễ quên nơi kia.
 */
export function usePhotoPicker({maxPhotos, limitReachedMessage, pickerPromptMessage}: UsePhotoPickerOptions) {
  const [selectedPhotos, setSelectedPhotos] = useState<PickedPhoto[]>([]);
  const remainingSlots = maxPhotos - selectedPhotos.length;

  const handleAddPhotos = () => {
    if (remainingSlots <= 0) {
      toast.info(limitReachedMessage?.(maxPhotos) ?? `Đã đủ ảnh — tối đa ${maxPhotos} ảnh.`);
      return;
    }
    Alert.alert(
      'Chọn ảnh',
      pickerPromptMessage?.(remainingSlots) ?? `Bạn có thể thêm tối đa ${remainingSlots} ảnh`,
      [
        {
          text: 'Chụp ảnh',
          onPress: async () => {
            try {
              const photo = await takePhoto();
              if (photo) {setSelectedPhotos(prev => [...prev, photo]);}
            } catch (err: unknown) {
              toast.error(getFriendlyErrorMessage(err, 'Không mở được camera'));
            }
          },
        },
        {
          text: 'Chọn từ thư viện',
          onPress: async () => {
            try {
              const photos = await pickFromLibrary(remainingSlots);
              if (photos.length > 0) {
                setSelectedPhotos(prev => [...prev, ...photos].slice(0, maxPhotos));
              }
            } catch (err: unknown) {
              toast.error(getFriendlyErrorMessage(err, 'Không mở được thư viện ảnh'));
            }
          },
        },
        {text: 'Huỷ', style: 'cancel'},
      ],
    );
  };

  const handleRemovePhoto = (photoId: string) => {
    setSelectedPhotos(prev => prev.filter(p => p.id !== photoId));
  };

  return {selectedPhotos, setSelectedPhotos, remainingSlots, handleAddPhotos, handleRemovePhoto};
}
