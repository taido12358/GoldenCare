import {create} from 'zustand';
import {createJSONStorage, persist} from 'zustand/middleware';
import {zustandStorage} from './storage';

/** Trạng thái đồng bộ 1 mục trong hàng đợi offline. */
export type QueueItemStatus = 'pending' | 'syncing' | 'failed';

/** Ảnh đã được copy sang thư mục lưu trữ ổn định của app (xem persistentPhotoStorage.ts) — URI ở
 * đây KHÔNG phải URI gốc từ image-picker vì URI đó có thể bị hệ điều hành xoá trước khi có mạng. */
export interface QueuedPhoto {
  id: string;
  uri: string;
  fileName: string;
  fileSize: number;
}

interface QueueItemBase {
  localId: string;
  familyId: string;
  status: QueueItemStatus;
  retryCount: number;
  createdAt: number;
  photos: QueuedPhoto[];
}

/** Tạo kỷ niệm mới kèm ảnh khi offline — server chưa có `serverMemoryId` cho tới khi đồng bộ xong. */
export interface CreateMemoryQueueItem extends QueueItemBase {
  kind: 'create-memory';
  title: string;
  eventDate: string;
  description?: string;
  visibilityScope?: 'family' | 'group';
  serverMemoryId?: string;
}

/** Thêm ảnh vào 1 kỷ niệm ĐÃ CÓ trên server khi offline. */
export interface AddPhotosQueueItem extends QueueItemBase {
  kind: 'add-photos';
  memoryId: string;
}

export type QueueItem = CreateMemoryQueueItem | AddPhotosQueueItem;

// Quá số lần này mà vẫn lỗi (không phải do mất mạng, vd server trả lỗi 4xx) thì dừng tự thử lại,
// đánh dấu 'failed' để người dùng biết và có thể chạm vào thử lại thủ công — không lặp vô hạn.
export const MAX_QUEUE_RETRY = 5;

interface UploadQueueState {
  items: QueueItem[];
  enqueue: (item: QueueItem) => void;
  updateItem: (localId: string, patch: Partial<QueueItem>) => void;
  removeItem: (localId: string) => void;
}

export const useUploadQueueStore = create<UploadQueueState>()(
  persist(
    (set, get) => ({
      items: [],
      enqueue: item => set(state => ({items: [...state.items, item]})),
      updateItem: (localId, patch) =>
        set(state => ({
          items: state.items.map(it =>
            it.localId === localId ? ({...it, ...patch} as QueueItem) : it,
          ),
        })),
      removeItem: localId =>
        set({items: get().items.filter(it => it.localId !== localId)}),
    }),
    {
      name: 'upload-queue-store',
      storage: createJSONStorage(() => zustandStorage),
    },
  ),
);
