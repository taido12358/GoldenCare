// MMKV là native module — không khởi tạo được trong Jest, phải mock trước khi
// useUploadQueueStore (qua store/storage.ts) được import.
jest.mock('react-native-mmkv', () => ({
  MMKV: jest.fn().mockImplementation(() => ({
    set: jest.fn(),
    getString: jest.fn(() => null),
    delete: jest.fn(),
  })),
}));

jest.mock('../src/services/memoryService', () => ({
  memoryService: {createMemory: jest.fn()},
}));

jest.mock('../src/services/photoService', () => ({
  uploadPhotoToMemory: jest.fn(),
}));

jest.mock('../src/utils/persistentPhotoStorage', () => ({
  persistPickedPhotos: jest.fn(async (photos: unknown[]) => photos),
  cleanupPersistedPhoto: jest.fn(async () => undefined),
}));

import {useUploadQueueStore, MAX_QUEUE_RETRY, CreateMemoryQueueItem} from '../src/store/useUploadQueueStore';
import {memoryService} from '../src/services/memoryService';
import {uploadPhotoToMemory} from '../src/services/photoService';
import {flushQueue} from '../src/services/uploadQueueService';
import {toast} from '../src/store/useToastStore';

const createMemoryMock = memoryService.createMemory as jest.Mock;
const uploadPhotoMock = uploadPhotoToMemory as jest.Mock;

function makeItem(overrides: Partial<CreateMemoryQueueItem> = {}): CreateMemoryQueueItem {
  return {
    kind: 'create-memory',
    localId: 'local-1',
    familyId: 'fam-1',
    title: 'Sinh nhật Bà',
    eventDate: '2026-01-01',
    photos: [],
    status: 'pending',
    retryCount: 0,
    createdAt: Date.now(),
    ...overrides,
  };
}

beforeEach(() => {
  useUploadQueueStore.setState({items: []});
  jest.clearAllMocks();
});

describe('flushQueue — chống gọi createMemory 2 lần khi chạy chồng (mutex)', () => {
  it('chỉ gọi memoryService.createMemory 1 lần dù flushQueue được gọi đồng thời', async () => {
    let resolveCreate: (v: unknown) => void = () => {};
    createMemoryMock.mockReturnValue(
      new Promise(resolve => {
        resolveCreate = resolve;
      }),
    );

    useUploadQueueStore.getState().enqueue(makeItem());

    const flush1 = flushQueue();
    const flush2 = flushQueue(); // gọi chồng ngay lập tức — phải bị chặn bởi cờ isFlushing

    resolveCreate({data: {data: {memory: {id: 'server-mem-1'}}}});
    await Promise.all([flush1, flush2]);

    expect(createMemoryMock).toHaveBeenCalledTimes(1);
    expect(useUploadQueueStore.getState().items).toHaveLength(0); // không ảnh -> xong ngay, xoá khỏi hàng đợi
  });
});

describe('flushQueue — đánh dấu failed sau khi vượt quá MAX_QUEUE_RETRY lần lỗi', () => {
  it('giữ pending để thử lại cho tới lần cuối thì chuyển sang failed và báo toast', async () => {
    createMemoryMock.mockRejectedValue(new Error('network down'));
    const toastErrorSpy = jest.spyOn(toast, 'error');

    useUploadQueueStore.getState().enqueue(makeItem());

    for (let i = 1; i <= MAX_QUEUE_RETRY; i++) {
      await flushQueue();
      const item = useUploadQueueStore.getState().items[0];
      expect(item.retryCount).toBe(i);
      if (i < MAX_QUEUE_RETRY) {
        expect(item.status).toBe('pending');
      } else {
        expect(item.status).toBe('failed');
      }
    }

    expect(toastErrorSpy).toHaveBeenCalledTimes(1);
  });
});

describe('flushQueue — không upload lại ảnh đã thành công khi thử lại', () => {
  it('chỉ gọi lại uploadPhotoToMemory cho ảnh còn lỗi, không gọi lại ảnh đã xong', async () => {
    createMemoryMock.mockResolvedValue({data: {data: {memory: {id: 'server-mem-2'}}}});
    uploadPhotoMock.mockImplementation(async (_fid: string, _mid: string, photo: {id: string}) => {
      if (photo.id === 'p2-fails-once' && uploadPhotoMock.mock.calls.length <= 2) {
        throw new Error('lỗi mạng khi upload p2');
      }
    });

    useUploadQueueStore.getState().enqueue(
      makeItem({
        photos: [
          {id: 'p1-ok', uri: 'file://p1.jpg', fileName: 'p1.jpg', fileSize: 100},
          {id: 'p2-fails-once', uri: 'file://p2.jpg', fileName: 'p2.jpg', fileSize: 100},
        ],
      }),
    );

    await flushQueue(); // p1 thành công, p2 lỗi lần đầu -> còn lại trong hàng đợi
    let item = useUploadQueueStore.getState().items[0];
    expect(item.photos.map(p => p.id)).toEqual(['p2-fails-once']);
    expect(item.status).toBe('pending');

    await flushQueue(); // lần 2: chỉ còn p2 trong item.photos -> chỉ upload lại đúng ảnh này
    expect(useUploadQueueStore.getState().items).toHaveLength(0);

    const p1Calls = uploadPhotoMock.mock.calls.filter(c => c[2].id === 'p1-ok');
    expect(p1Calls).toHaveLength(1); // KHÔNG bị upload lại lần 2
  });
});
