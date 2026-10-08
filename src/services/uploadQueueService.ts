import {
  useUploadQueueStore,
  QueueItem,
  QueuedPhoto,
  MAX_QUEUE_RETRY,
} from '../store/useUploadQueueStore';
import {memoryService} from './memoryService';
import {uploadPhotoToMemory, type PickedPhoto} from './photoService';
import {persistPickedPhotos, cleanupPersistedPhoto} from '../utils/persistentPhotoStorage';
import {toast} from '../store/useToastStore';
import {logger} from '../utils/logger';

// Chỉ cần định danh cục bộ, không cần chuẩn UUID thật (không gửi lên server) — theo đúng cách
// PickedPhoto.id đã sinh ở photoService.ts (assetToPicked), tránh thêm dependency mới chỉ để này.
function genLocalId(): string {
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Thêm 1 kỷ niệm mới (kèm ảnh) vào hàng đợi khi đang offline. Copy ảnh sang lưu trữ bền vững
 * trước khi lưu vào hàng đợi (persist Zustand chỉ lưu được string/JSON, không lưu file). */
export async function enqueueCreateMemory(params: {
  familyId: string;
  title: string;
  eventDate: string;
  description?: string;
  visibilityScope?: 'family' | 'group';
  photos: PickedPhoto[];
}): Promise<void> {
  const persisted = await persistPickedPhotos(params.photos);
  useUploadQueueStore.getState().enqueue({
    kind: 'create-memory',
    localId: genLocalId(),
    familyId: params.familyId,
    title: params.title,
    eventDate: params.eventDate,
    description: params.description,
    visibilityScope: params.visibilityScope,
    photos: persisted,
    status: 'pending',
    retryCount: 0,
    createdAt: Date.now(),
  });
}

/** Thêm ảnh vào 1 kỷ niệm ĐÃ CÓ trên server, khi đang offline. */
export async function enqueueAddPhotos(params: {
  familyId: string;
  memoryId: string;
  photos: PickedPhoto[];
}): Promise<void> {
  const persisted = await persistPickedPhotos(params.photos);
  useUploadQueueStore.getState().enqueue({
    kind: 'add-photos',
    localId: genLocalId(),
    familyId: params.familyId,
    memoryId: params.memoryId,
    photos: persisted,
    status: 'pending',
    retryCount: 0,
    createdAt: Date.now(),
  });
}

// Chặn 2 lượt flushQueue chạy chồng nhau — NetInfo bắn sự kiện reconnect gần như cùng lúc với
// AppState chuyển 'active' (vd mở lại app ngay khi có mạng) có thể trigger flush 2 lần độc lập;
// nếu không có cờ này, 1 mục 'create-memory' có thể bị gọi createMemory() 2 lần trước khi lần đầu
// kịp lưu serverMemoryId — server có chống trùng riêng (xem MEMORY_CREATE_IDEMPOTENCY_WINDOW_SEC ở
// memory.ts) nhưng đây là lớp bảo vệ đầu tiên, rẻ hơn nhiều so với dựa hoàn toàn vào server.
let isFlushing = false;

/** Xử lý tuần tự các mục đang chờ trong hàng đợi. Gọi khi có mạng trở lại hoặc app foreground. */
export async function flushQueue(): Promise<void> {
  if (isFlushing) {return;}
  isFlushing = true;
  try {
    const items = useUploadQueueStore.getState().items;
    for (const item of items) {
      if (item.status === 'failed') {continue;} // chờ người dùng chạm thử lại thủ công
      await processItem(item);
    }
  } finally {
    isFlushing = false;
  }
}

/** Người dùng chạm vào 1 mục đã đánh dấu 'failed' để thử lại thủ công. */
export function retryQueueItem(localId: string): void {
  const item = useUploadQueueStore.getState().items.find(it => it.localId === localId);
  if (!item) {return;}
  useUploadQueueStore.getState().updateItem(localId, {status: 'pending', retryCount: 0});
  flushQueue();
}

async function processItem(item: QueueItem): Promise<void> {
  const {updateItem, removeItem} = useUploadQueueStore.getState();
  updateItem(item.localId, {status: 'syncing'});

  let memoryId: string;
  try {
    if (item.kind === 'create-memory') {
      if (item.serverMemoryId) {
        memoryId = item.serverMemoryId;
      } else {
        const res = await memoryService.createMemory(item.familyId, {
          title: item.title,
          event_date: item.eventDate,
          description: item.description,
          visibility_scope: item.visibilityScope,
        });
        const createdId = res.data?.data?.memory?.id;
        if (!createdId) {throw new Error('Không thể tạo kỷ niệm');}
        memoryId = createdId;
        updateItem(item.localId, {serverMemoryId: memoryId});
      }
    } else {
      memoryId = item.memoryId;
    }
  } catch (err) {
    failOrRetry(item, err, item.kind === 'create-memory' ? `kỷ niệm "${item.title}"` : 'ảnh đang chờ');
    return;
  }

  // Upload TỪNG ảnh (không dùng uploadPhotosToMemory song song ở đây) để có thể xoá đúng ảnh đã
  // thành công khỏi hàng đợi ngay sau mỗi ảnh — nếu dùng bản tóm tắt {succeeded, failed} như màn
  // hình foreground, 1 lần flush lại sau sẽ upload lại TẤT CẢ ảnh kể cả ảnh đã thành công trước đó,
  // tạo ảnh trùng trên server. Đổi lại chạy tuần tự (chậm hơn) — chấp nhận được vì đây là đồng bộ
  // nền, không phải màn hình người dùng đang chờ xem tiến độ.
  let anyFailed = false;
  for (const photo of [...item.photos]) {
    try {
      await uploadPhotoToMemory(item.familyId, memoryId, photo);
      await cleanupPersistedPhoto(photo.uri);
      removePhotoFromItem(item.localId, photo.id);
    } catch (err) {
      anyFailed = true;
      logger.warn('uploadQueueService: 1 ảnh trong hàng đợi tải lỗi', err);
    }
  }

  const latest = useUploadQueueStore.getState().items.find(it => it.localId === item.localId);
  if (!latest || latest.photos.length === 0) {
    removeItem(item.localId);
    return;
  }
  if (anyFailed) {
    failOrRetry(latest, new Error('Một số ảnh chưa tải lên được'), 'ảnh đang chờ');
  }
}

function removePhotoFromItem(localId: string, photoId: string): void {
  const current = useUploadQueueStore.getState().items.find(it => it.localId === localId);
  if (!current) {return;}
  const photos: QueuedPhoto[] = current.photos.filter(p => p.id !== photoId);
  useUploadQueueStore.getState().updateItem(localId, {photos});
}

function failOrRetry(item: QueueItem, err: unknown, label: string): void {
  const retryCount = item.retryCount + 1;
  const {updateItem} = useUploadQueueStore.getState();
  if (retryCount >= MAX_QUEUE_RETRY) {
    updateItem(item.localId, {status: 'failed', retryCount});
    toast.error(`Không thể gửi ${label}. Chạm vào mục trong Kỷ niệm để thử lại.`);
  } else {
    updateItem(item.localId, {status: 'pending', retryCount});
  }
  logger.warn('uploadQueueService: xử lý mục hàng đợi thất bại', err);
}
