import { create } from 'zustand'

/**
 * Bật/tắt hộp tìm kiếm toàn cục (⌘K) — tách khỏi component vì nút mở nằm ở 2 nơi
 * khác nhau trong `Layout.tsx` (sidebar desktop + header mobile) trong khi bản thân
 * hộp thoại (`GlobalSearchModal`) chỉ mount 1 lần ở gốc app, giống cách `useToastStore`
 * tách store khỏi `ToastHost`. Xem docs/project/ui-ux-upgrade-plan.md mục 5 (P1)
 * "Tìm kiếm toàn cục".
 */
interface SearchModalState {
  isOpen: boolean
  open: () => void
  close: () => void
}

export const useSearchModalStore = create<SearchModalState>((set) => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
}))
