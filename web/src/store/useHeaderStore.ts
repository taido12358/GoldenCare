import { create } from 'zustand'
import { memoryService } from '../services/memoryService'

/**
 * Ảnh gia đình dùng làm ảnh header ở chế độ "xoay theo ảnh kỷ niệm" — tải một lần cho mỗi gia đình, dùng chung
 * cho mọi PageHeader (tránh mỗi trang tự gọi API). Cùng store giữ trạng thái mở/đóng bộ chọn ảnh bìa.
 */
interface HeaderState {
  photos: string[]
  loadedFor: string | null
  pickerOpen: boolean
  loadPhotos: (familyId: string) => Promise<void>
  openPicker: () => void
  closePicker: () => void
}

let inflight: string | null = null

export const useHeaderStore = create<HeaderState>((set, get) => ({
  photos: [],
  loadedFor: null,
  pickerOpen: false,
  loadPhotos: async familyId => {
    if (get().loadedFor === familyId || inflight === familyId) return
    inflight = familyId
    try {
      const res = await memoryService.getPhotos(familyId, { limit: 30 })
      set({ photos: res.data.data.photos.map(p => p.original_url), loadedFor: familyId })
    } catch {
      // Không tải được thì dùng ảnh mặc định, lần sau mở lại sẽ thử lại.
    } finally {
      inflight = null
    }
  },
  openPicker: () => set({ pickerOpen: true }),
  closePicker: () => set({ pickerOpen: false }),
}))
