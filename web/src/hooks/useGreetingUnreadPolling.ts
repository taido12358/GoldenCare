import { useCallback, useEffect } from 'react'
import { useAuthStore } from '../store/useAuthStore'
import { useFamilyStore } from '../store/useFamilyStore'
import { useGreetingUnreadStore } from '../store/useGreetingUnreadStore'
import { greetingService } from '../services/greetingService'
import { usePolling } from './usePolling'

/**
 * Giữ số "tin chưa đọc" ở menu luôn mới (trước đây chỉ cập nhật khi mở Trang chủ): hỏi danh sách trò chuyện mỗi
 * 60 giây khi tab đang mở và ngay khi quay lại tab. Gắn một lần ở khung Layout.
 */
export function useGreetingUnreadPolling() {
  const authed = useAuthStore(s => s.isAuthenticated)
  const familyId = useFamilyStore(s => s.currentFamily?.id)
  const setCount = useGreetingUnreadStore(s => s.setCount)

  const refresh = useCallback(async () => {
    if (!familyId) return
    try {
      const r = await greetingService.getConversations(familyId)
      const { conversations, family_thread } = r.data.data
      setCount(conversations.reduce((s, c) => s + c.unread, 0) + family_thread.unread)
    } catch { /* giữ số cũ, lần sau thử lại */ }
  }, [familyId, setCount])

  useEffect(() => { if (authed && familyId) void refresh() }, [authed, familyId, refresh]) // lần đầu ngay khi vào
  usePolling(refresh, 60_000, authed && !!familyId)
}
