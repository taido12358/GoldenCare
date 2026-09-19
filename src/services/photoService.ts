import {
  launchImageLibrary,
  launchCamera,
  type Asset,
  type ImageLibraryOptions,
  type CameraOptions,
} from 'react-native-image-picker';
import ImageResizer from '@bam.tech/react-native-image-resizer';
import {memoryService} from './memoryService';
import {requestCameraPermission} from './permissionService';
import {logger} from '../utils/logger';
import {useAuthStore} from '../store/useAuthStore';

/** Ảnh người dùng đã chọn, chưa nén. */
export interface PickedPhoto {
  id: string;
  uri: string;
  fileName: string;
  fileSize: number;
}

// Theo business rule: thumbnail 200px (list/widget) + full 1080px (xem chi tiết).
const THUMBNAIL_WIDTH = 200;
const FULL_WIDTH = 1080;
const THUMBNAIL_QUALITY = 70;
const FULL_QUALITY = 85;

function assetToPicked(asset: Asset, index: number): PickedPhoto | null {
  if (!asset.uri) {return null;}
  const rand = Math.random().toString(36).slice(2, 8);
  return {
    id: `${Date.now()}-${index}-${rand}-${asset.fileName ?? 'photo'}`,
    uri: asset.uri,
    fileName: asset.fileName ?? `photo_${Date.now()}_${index}.jpg`,
    fileSize: asset.fileSize ?? 0,
  };
}

/** Mở thư viện ảnh, cho chọn tối đa `limit` ảnh. */
export async function pickFromLibrary(limit: number): Promise<PickedPhoto[]> {
  const options: ImageLibraryOptions = {
    mediaType: 'photo',
    selectionLimit: Math.max(1, limit),
    quality: 1,
  };
  const result = await launchImageLibrary(options);
  // Bug thật: trước đây result.errorCode bị bỏ qua hoàn toàn — quyền thư viện ảnh bị TỪ CHỐI (nhất
  // là trên iOS, nơi requestCameraPermission()/permissionService.ts không thật sự xin quyền trước,
  // prompt hệ điều hành chỉ hiện NGAY trong launchImageLibrary) trông giống hệt người dùng tự bấm
  // Huỷ — trả về [] im lặng, không có toast/hướng dẫn nào. Phân biệt 2 trường hợp: throw khi có lỗi
  // thật để catch ở màn gọi (đã sẵn getFriendlyErrorMessage + toast) hiện thông báo.
  if (result.errorCode) {
    throw new Error(
      result.errorCode === 'permission'
        ? 'Chưa cấp quyền truy cập thư viện ảnh. Vui lòng bật trong Cài đặt.'
        : 'Không thể mở thư viện ảnh',
    );
  }
  if (result.didCancel || !result.assets) {return [];}
  return result.assets
    .map(assetToPicked)
    .filter((p): p is PickedPhoto => p !== null);
}

/** Mở camera chụp 1 ảnh. Tự xin quyền CAMERA trên Android trước. */
export async function takePhoto(): Promise<PickedPhoto | null> {
  const granted = await requestCameraPermission();
  if (!granted) {
    throw new Error('Cần cấp quyền camera để chụp ảnh');
  }
  const options: CameraOptions = {
    mediaType: 'photo',
    quality: 1,
    saveToPhotos: false,
  };
  const result = await launchCamera(options);
  // Bug thật: cùng lỗi như pickFromLibrary — result.errorCode bị bỏ qua, quyền camera bị TỪ CHỐI
  // (nhất là prompt hệ điều hành iOS hiện ngay trong launchCamera) trông giống hệt bấm Huỷ, trả về
  // null im lặng. Phân biệt để catch ở màn gọi hiện được thông báo.
  if (result.errorCode) {
    throw new Error(
      result.errorCode === 'permission'
        ? 'Chưa cấp quyền camera. Vui lòng bật trong Cài đặt.'
        : 'Không thể mở camera',
    );
  }
  if (result.didCancel || !result.assets || !result.assets[0]) {return null;}
  return assetToPicked(result.assets[0], 0);
}

/** Nén ảnh xuống `maxWidth` (giữ tỉ lệ), trả về uri file JPEG mới. */
async function compress(
  uri: string,
  maxWidth: number,
  quality: number,
): Promise<{uri: string; size: number}> {
  const out = await ImageResizer.createResizedImage(
    uri,
    maxWidth,
    maxWidth, // maxHeight = maxWidth; thư viện giữ tỉ lệ, không méo ảnh
    'JPEG',
    quality,
    0,
    undefined,
    false,
    {mode: 'contain', onlyScaleDown: true},
  );
  return {uri: out.uri, size: out.size};
}

/**
 * PUT nội dung file (nhị phân) lên presigned upload_url.
 * Route PUT /v1/upload/:filename yêu cầu đăng nhập (đối chiếu người tạo presigned URL) — phải gửi
 * kèm access token, không dùng `apiClient` (axios) vì body là Blob nhị phân, không phải JSON.
 */
async function putToStorage(uploadUrl: string, fileUri: string): Promise<void> {
  const blob = await fetch(fileUri).then(r => r.blob());
  const token = useAuthStore.getState().accessToken;
  const res = await fetch(uploadUrl, {
    method: 'PUT',
    body: blob,
    headers: {
      'Content-Type': 'image/jpeg',
      ...(token ? {Authorization: `Bearer ${token}`} : {}),
    },
  });
  if (!res.ok) {
    throw new Error(`Tải ảnh lên thất bại (HTTP ${res.status})`);
  }
}

/**
 * Nén + upload 1 ảnh (cả thumbnail và full), rồi lưu metadata vào kỷ niệm.
 * Trả về id ảnh đã lưu phía server.
 */
export async function uploadPhotoToMemory(
  familyId: string,
  memoryId: string,
  photo: PickedPhoto,
): Promise<void> {
  // 1. Nén 2 kích thước song song.
  const [thumb, full] = await Promise.all([
    compress(photo.uri, THUMBNAIL_WIDTH, THUMBNAIL_QUALITY),
    compress(photo.uri, FULL_WIDTH, FULL_QUALITY),
  ]);

  // 2. Lấy 2 presigned URL.
  const baseName = photo.fileName.replace(/\.[^.]+$/, '');
  const [thumbPre, fullPre] = await Promise.all([
    memoryService.getPresignedUrl({
      family_id: familyId,
      file_name: `${baseName}_thumb.jpg`,
      file_size_bytes: thumb.size,
      content_type: 'image/jpeg',
    }),
    memoryService.getPresignedUrl({
      family_id: familyId,
      file_name: `${baseName}_full.jpg`,
      file_size_bytes: full.size,
      content_type: 'image/jpeg',
    }),
  ]);

  const thumbData = thumbPre.data?.data;
  const fullData = fullPre.data?.data;
  if (!thumbData?.upload_url || !fullData?.upload_url) {
    throw new Error('Không lấy được địa chỉ tải lên');
  }

  // 3. PUT cả hai file lên storage.
  await Promise.all([
    putToStorage(thumbData.upload_url, thumb.uri),
    putToStorage(fullData.upload_url, full.uri),
  ]);

  // 4. Lưu metadata (server yêu cầu URL đầy đủ, không phải file_key).
  await memoryService.savePhotoMetadata(familyId, memoryId, {
    original_url: fullData.public_url,
    thumbnail_url: thumbData.public_url,
    file_size_bytes: thumb.size + full.size,
    taken_at: new Date().toISOString(),
  });

  logger.info('photoService: uploaded photo to memory', {memoryId});
}

// Số ảnh xử lý song song cùng lúc khi upload nhiều ảnh — không phải toàn bộ cùng lúc
// (tránh nghẽn/timeout với kết nối chậm của ông bà), cũng không phải 1 ảnh/lượt (trước
// đây UploadPhotosScreen.tsx/CreateMemoryScreen.tsx đều tự viết vòng lặp for...await
// tuần tự — với tối đa 20 ảnh, mỗi ảnh ~5 lượt round-trip mạng, tổng thời gian chờ gấp
// nhiều lần không cần thiết so với chạy song song có giới hạn).
const UPLOAD_CONCURRENCY = 3;

export interface BatchUploadResult {
  succeeded: number;
  failed: number;
  // Ảnh lỗi thật (không phải chỉ đếm số) — để caller đưa đúng những ảnh này vào hàng đợi
  // thử lại (uploadQueueService.enqueueAddPhotos) thay vì thử lại toàn bộ hoặc bỏ qua.
  failedPhotos: PickedPhoto[];
}

/**
 * Upload nhiều ảnh vào 1 kỷ niệm, tối đa `UPLOAD_CONCURRENCY` ảnh cùng lúc. Lỗi 1 ảnh
 * không chặn các ảnh còn lại — trả về số ảnh thành công/thất bại để caller tự báo cho
 * người dùng (theo đúng cách UploadPhotosScreen.tsx/CreateMemoryScreen.tsx đã làm).
 */
export async function uploadPhotosToMemory(
  familyId: string,
  memoryId: string,
  photos: PickedPhoto[],
  onPhotoDone?: (completedCount: number, total: number) => void,
): Promise<BatchUploadResult> {
  let succeeded = 0;
  const failedPhotos: PickedPhoto[] = [];
  let completed = 0;
  let nextIndex = 0;

  async function worker(): Promise<void> {
    for (;;) {
      const i = nextIndex++;
      if (i >= photos.length) {return;}
      try {
        await uploadPhotoToMemory(familyId, memoryId, photos[i]);
        succeeded += 1;
      } catch (err) {
        failedPhotos.push(photos[i]);
        logger.warn('photoService: upload 1 ảnh trong batch thất bại', err);
      } finally {
        completed += 1;
        onPhotoDone?.(completed, photos.length);
      }
    }
  }

  await Promise.all(
    Array.from({length: Math.min(UPLOAD_CONCURRENCY, photos.length)}, worker),
  );

  return {succeeded, failed: failedPhotos.length, failedPhotos};
}

// Avatar nhỏ gọn — chỉ cần 1 kích thước vuông vừa phải.
const AVATAR_WIDTH = 400;
const AVATAR_QUALITY = 80;

/**
 * Nén + upload 1 ảnh đại diện lên storage, trả về public URL.
 * Dùng presigned URL hiện có (yêu cầu familyId).
 */
export async function uploadAvatar(
  familyId: string,
  photo: PickedPhoto,
): Promise<string> {
  const img = await compress(photo.uri, AVATAR_WIDTH, AVATAR_QUALITY);
  const baseName = photo.fileName.replace(/\.[^.]+$/, '');
  const pre = await memoryService.getPresignedUrl({
    family_id: familyId,
    file_name: `${baseName}_avatar.jpg`,
    file_size_bytes: img.size,
    content_type: 'image/jpeg',
  });
  const data = pre.data?.data;
  if (!data?.upload_url) {
    throw new Error('Không lấy được địa chỉ tải lên');
  }
  await putToStorage(data.upload_url, img.uri);
  logger.info('photoService: uploaded avatar');
  return data.public_url;
}

/**
 * Nén + upload 1 ảnh viên/vỉ thuốc lên storage, trả về public URL.
 * Ảnh nhỏ (400px) — chỉ để ông bà nhận diện viên thuốc, không cần nét cao.
 */
export async function uploadMedicationPhoto(
  familyId: string,
  photo: PickedPhoto,
): Promise<string> {
  const img = await compress(photo.uri, AVATAR_WIDTH, AVATAR_QUALITY);
  const baseName = photo.fileName.replace(/\.[^.]+$/, '');
  const pre = await memoryService.getPresignedUrl({
    family_id: familyId,
    file_name: `${baseName}_med.jpg`,
    file_size_bytes: img.size,
    content_type: 'image/jpeg',
  });
  const data = pre.data?.data;
  if (!data?.upload_url) {
    throw new Error('Không lấy được địa chỉ tải lên');
  }
  await putToStorage(data.upload_url, img.uri);
  logger.info('photoService: uploaded medication photo');
  return data.public_url;
}

/**
 * Nén + upload 1 ảnh đính kèm lời chúc lên storage, trả về public URL.
 * Dùng độ phân giải "full" — ảnh hiển thị nguyên khung trong GreetingCard, không phải thumbnail.
 */
export async function uploadGreetingPhoto(
  familyId: string,
  photo: PickedPhoto,
): Promise<string> {
  const img = await compress(photo.uri, FULL_WIDTH, FULL_QUALITY);
  const baseName = photo.fileName.replace(/\.[^.]+$/, '');
  const pre = await memoryService.getPresignedUrl({
    family_id: familyId,
    file_name: `${baseName}_greeting.jpg`,
    file_size_bytes: img.size,
    content_type: 'image/jpeg',
  });
  const data = pre.data?.data;
  if (!data?.upload_url) {
    throw new Error('Không lấy được địa chỉ tải lên');
  }
  await putToStorage(data.upload_url, img.uri);
  logger.info('photoService: uploaded greeting photo');
  return data.public_url;
}

/**
 * Nén + upload 1 ảnh đơn thuốc lên storage, trả về public URL để gửi cho OCR quét.
 * Dùng độ phân giải "full" (không phải thumbnail) để đọc chữ chính xác hơn.
 */
export async function uploadPrescriptionPhoto(
  familyId: string,
  photo: PickedPhoto,
): Promise<string> {
  const img = await compress(photo.uri, FULL_WIDTH, FULL_QUALITY);
  const baseName = photo.fileName.replace(/\.[^.]+$/, '');
  const pre = await memoryService.getPresignedUrl({
    family_id: familyId,
    file_name: `${baseName}_prescription.jpg`,
    file_size_bytes: img.size,
    content_type: 'image/jpeg',
  });
  const data = pre.data?.data;
  if (!data?.upload_url) {
    throw new Error('Không lấy được địa chỉ tải lên');
  }
  await putToStorage(data.upload_url, img.uri);
  logger.info('photoService: uploaded prescription photo');
  return data.public_url;
}
