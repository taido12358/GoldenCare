import RNFS from 'react-native-fs';
import type {PickedPhoto} from '../services/photoService';
import {logger} from './logger';

// URI ảnh trả về từ react-native-image-picker chỉ trỏ vào cache/tmp (Caches trên iOS,
// content:// hoặc cache file:// trên Android) — hệ điều hành có thể xoá bất kỳ lúc nào để giải
// phóng dung lượng, và không đảm bảo còn tồn tại sau nhiều giờ offline. Khi đưa ảnh vào hàng đợi
// offline (uploadQueueService.ts), phải copy sang thư mục tài liệu riêng của app (không phải
// cache) để ảnh chắc chắn còn khi có mạng trở lại, dù offline bao lâu.
const PENDING_UPLOADS_DIR = `${RNFS.DocumentDirectoryPath}/pending-uploads`;

async function ensureDir(): Promise<void> {
  const exists = await RNFS.exists(PENDING_UPLOADS_DIR);
  if (!exists) {
    await RNFS.mkdir(PENDING_UPLOADS_DIR);
  }
}

/** Copy 1 ảnh đã chọn sang lưu trữ bền vững của app, trả về ảnh mới trỏ vào đó. */
export async function persistPickedPhoto(photo: PickedPhoto): Promise<PickedPhoto> {
  await ensureDir();
  const ext = photo.fileName.match(/\.[^.]+$/)?.[0] ?? '.jpg';
  const destPath = `${PENDING_UPLOADS_DIR}/${photo.id}${ext}`;
  await RNFS.copyFile(photo.uri, destPath);
  return {...photo, uri: `file://${destPath}`};
}

/** Copy nhiều ảnh cùng lúc — dùng khi đưa cả 1 lượt ảnh vào hàng đợi. */
export async function persistPickedPhotos(photos: PickedPhoto[]): Promise<PickedPhoto[]> {
  return Promise.all(photos.map(persistPickedPhoto));
}

/** Xoá bản copy cục bộ sau khi đã upload thành công (hoặc khi người dùng bỏ mục khỏi hàng đợi). */
export async function cleanupPersistedPhoto(uri: string): Promise<void> {
  const localPath = uri.replace(/^file:\/\//, '');
  try {
    if (await RNFS.exists(localPath)) {
      await RNFS.unlink(localPath);
    }
  } catch (err) {
    logger.warn('persistentPhotoStorage: không xoá được file tạm', err);
  }
}
