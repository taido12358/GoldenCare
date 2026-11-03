import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { StateEmpty, StateError } from '../../components/StateBlocks'
import { Skeleton, SkeletonText } from '../../components/Skeleton'
import { Icon, IconName } from '../../components/Icon'
import { notificationService, AppNotification, NotificationType } from '../../services/notificationService'
import { useNotificationStore } from '../../store/useNotificationStore'

const TYPE_ICON: Record<NotificationType, IconName> = {
  greeting: 'mail-heart',
  heart: 'heart',
  memory: 'camera',
  comment: 'chat-circle',
  subscription_expired: 'wallet',
  medication_taken: 'pill',
  medication_missed: 'clock',
  inactive_elder: 'user-circle',
  assistant_alert: 'warning',
  assistant_question: 'chat-circle',
  weekly_digest: 'file-text',
  tree_claim: 'user-plus',
  memory_deleted: 'trash',
}

export default function NotificationsPage() {
  const navigate = useNavigate()
  const [items, setItems] = useState<AppNotification[]>([])
  const [loading, setLoading] = useState(true)
  const [unread, setUnread] = useState(0)
  const [failed, setFailed] = useState(false)
  // Bug thật: trước đây unread ở đây và ở NotificationBell.tsx (chuông, hiện ở Layout trên MỌI
  // trang) là 2 state cục bộ độc lập — đọc/đánh dấu đã đọc ở trang này không hề báo cho chuông,
  // badge vẫn hiện số cũ tới tận lượt poll 60s kế tiếp. Đồng bộ qua useNotificationStore dùng chung.
  const setSharedUnread = useNotificationStore(s => s.setUnread)
  const decrementSharedUnread = useNotificationStore(s => s.decrementUnread)

  const load = useCallback(() => {
    setFailed(false)
    notificationService.list(1, 50).then(r => {
      setItems(r.data.data.notifications)
      setUnread(r.data.data.unread_count)
      setSharedUnread(r.data.data.unread_count)
    }).catch(() => setFailed(true)).finally(() => setLoading(false))
  }, [setSharedUnread])

  useEffect(() => { load() }, [load])

  const openItem = async (n: AppNotification) => {
    if (!n.is_read) {
      setItems(prev => prev.map(i => i.id === n.id ? { ...i, is_read: true } : i))
      setUnread(u => Math.max(0, u - 1))
      decrementSharedUnread()
      notificationService.markRead(n.id).catch(() => {})
    }
    // memory_id có mặt ở cả type 'memory', 'comment' và 'heart' (khi thả cảm xúc cho kỷ
    // niệm) — chỉ 'heart' từ SendHeartScreen mới không có memory_id (có greeting_id).
    const memoryId = n.data?.memory_id
    if (typeof memoryId === 'string') {
      navigate(`/memories/${memoryId}`)
    } else if (n.type === 'greeting' || n.type === 'heart') {
      // Mở thẳng cuộc trò chuyện của người gửi (hoặc luồng "Cả nhà" nếu là lời gửi chung)
      const senderId = n.data?.sender_id
      navigate(n.data?.family_thread ? '/greetings/family' : typeof senderId === 'string' ? `/greetings/${senderId}` : '/greetings')
    } else if (n.type === 'weekly_digest') {
      navigate('/digest')
    } else if (n.type === 'memory_deleted') {
      navigate('/memories') // kỷ niệm đã bị xoá nên không có trang chi tiết để mở
    } else if (n.type === 'tree_claim') {
      navigate('/family-group') // cây dòng họ: màn duyệt/nhận nút sẽ nằm trong trang cây (TASK-043/044)
    } else if (n.type === 'subscription_expired') {
      navigate('/subscription')
    } else if (n.type === 'medication_taken' || n.type === 'medication_missed' || n.type === 'inactive_elder' || n.type === 'assistant_alert' || n.type === 'assistant_question') {
      navigate('/elder-care') // vòng chăm sóc ông bà (ADR-0010)
    }
  }

  const markAllRead = () => {
    setItems(prev => prev.map(i => ({ ...i, is_read: true })))
    setUnread(0)
    setSharedUnread(0)
    notificationService.markAllRead().catch(() => {})
  }

  const groups = groupByDay(items)

  // Thiết kế `04 · Trang chủ & 2 vai` → "Thông báo": banner cam + danh sách nhóm theo thời gian.
  return (
    <div className="max-w-[860px] mx-auto px-4 md:px-8 py-6 md:py-7 space-y-6 animate-fade-in">
      <section className="bg-figma-gradient rounded-4xl px-6 md:px-8 py-6 text-white flex flex-col md:flex-row md:items-center gap-4 animate-fade-in">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.12em]">Thông báo</p>
          <h1 className="mt-1 font-display text-[26px] md:text-[32px] font-extrabold leading-tight">
            {loading ? 'Đang tải thông báo…' : failed && items.length === 0 ? 'Chưa tải được thông báo' : unread > 0 ? `Bạn có ${unread} thông báo chưa đọc` : 'Bạn đã xem hết thông báo'}
          </h1>
          <p className="mt-1 text-sm text-white/90">Lời chúc, trái tim, kỷ niệm mới và nhắc thuốc của gia đình đều hiện ở đây.</p>
        </div>
        {unread > 0 && (
          <button type="button" onClick={markAllRead} className="self-start md:self-auto flex-shrink-0 px-5 py-2.5 rounded-full bg-surface text-sm font-bold text-primary-dark hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
            Đánh dấu tất cả đã đọc
          </button>
        )}
      </section>

      {loading ? (
        <div className="bg-surface border border-border rounded-3xl divide-y divide-border" aria-busy="true">
          {[0, 1, 2].map(i => (
            <div key={i} className="flex gap-4 px-5 py-4">
              <Skeleton className="h-10 w-10 !rounded-full flex-shrink-0" />
              <div className="flex-1"><SkeletonText lines={2} /></div>
            </div>
          ))}
        </div>
      ) : failed && items.length === 0 ? (
        <StateError onRetry={() => { setLoading(true); load() }} />
      ) : items.length === 0 ? (
        <StateEmpty
          icon="bell"
          title="Chưa có thông báo nào"
          message="Lời chúc, trái tim và kỷ niệm mới của gia đình sẽ hiện ở đây."
          actionLabel="Gửi lời chúc cho ông bà"
          onAction={() => navigate('/greetings/send')}
        />
      ) : (
        groups.map((g, gi) => (
          <section key={g.label} className="space-y-2 animate-slide-up" style={{ animationDelay: `${gi * 60}ms`, opacity: 0 }}>
            <h2 className="font-sans text-xs font-extrabold uppercase tracking-[0.12em] text-ink-soft">{g.label}</h2>
            <ul className="bg-surface border border-border rounded-3xl overflow-hidden divide-y divide-border">
              {g.items.map((n, ni) => (
                <li key={n.id} className="animate-slide-right" style={{ animationDelay: `${gi * 60 + ni * 30}ms`, opacity: 0 }}>
                  <button
                    type="button"
                    onClick={() => openItem(n)}
                    className={`w-full flex items-start gap-4 px-5 py-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm ${n.is_read ? 'hover:bg-warm-50' : 'bg-primary-light hover:brightness-[0.98]'}`}
                  >
                    <span className="inline-flex h-8 w-11 flex-shrink-0 items-center justify-center rounded-full bg-surface text-primary-dark border border-border">
                      <Icon name={TYPE_ICON[n.type]} size={20} />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-[15px] font-bold text-ink">{n.title}</span>
                      {n.body && <span className="block text-sm text-ink-soft mt-0.5 line-clamp-2">{n.body}</span>}
                      <span className="block text-xs text-ink-soft mt-1">{timeLabel(n.created_at)}</span>
                    </span>
                    {!n.is_read && <span className="flex-shrink-0 px-2.5 py-0.5 rounded-full bg-primary text-on-primary text-[11px] font-bold">Chưa đọc</span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  )
}

/** Nhóm theo ngày: Hôm nay / Hôm qua / Tuần này / Cũ hơn (giữ thứ tự mới nhất trước). */
function groupByDay(items: AppNotification[]) {
  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)
  const day = 86400000
  const buckets: { label: string; items: AppNotification[] }[] = [
    { label: 'Hôm nay', items: [] }, { label: 'Hôm qua', items: [] }, { label: 'Tuần này', items: [] }, { label: 'Cũ hơn', items: [] },
  ]
  for (const n of items) {
    const t = new Date(n.created_at).getTime()
    const idx = t >= startOfToday.getTime() ? 0 : t >= startOfToday.getTime() - day ? 1 : t >= startOfToday.getTime() - 6 * day ? 2 : 3
    buckets[idx].items.push(n)
  }
  return buckets.filter(b => b.items.length > 0)
}

/** "20 phút trước" trong ngày, còn lại "Hôm qua, 20:14" / "28/10, 08:00". Không in giây. */
function timeLabel(iso: string) {
  const d = new Date(iso)
  const mins = Math.floor((Date.now() - d.getTime()) / 60000)
  if (mins < 60) return mins < 1 ? 'Vừa xong' : `${mins} phút trước`
  const hm = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  const today = new Date()
  if (d.toDateString() === today.toDateString()) return `Hôm nay, ${hm}`
  const y = new Date(today.getTime() - 86400000)
  if (d.toDateString() === y.toDateString()) return `Hôm qua, ${hm}`
  return `${d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}, ${hm}`
}
