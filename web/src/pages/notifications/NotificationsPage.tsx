import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { Card } from '../../components/Card'
import { Button } from '../../components/Button'
import { PageLoader } from '../../components/Spinner'
import { EmptyState } from '../../components/EmptyState'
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
  // Bug thật: trước đây unread ở đây và ở NotificationBell.tsx (chuông, hiện ở Layout trên MỌI
  // trang) là 2 state cục bộ độc lập — đọc/đánh dấu đã đọc ở trang này không hề báo cho chuông,
  // badge vẫn hiện số cũ tới tận lượt poll 60s kế tiếp. Đồng bộ qua useNotificationStore dùng chung.
  const setSharedUnread = useNotificationStore(s => s.setUnread)
  const decrementSharedUnread = useNotificationStore(s => s.decrementUnread)

  const load = useCallback(() => {
    notificationService.list(1, 50).then(r => {
      setItems(r.data.data.notifications)
      setUnread(r.data.data.unread_count)
      setSharedUnread(r.data.data.unread_count)
    }).catch(() => {}).finally(() => setLoading(false))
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

  if (loading) return <PageLoader />

  return (
    <div className="page-container max-w-2xl space-y-6 animate-fade-in">
      <PageHeader
        icon={<Icon name="bell" size={22} />}
        title="Thông báo"
        subtitle={unread > 0 ? `Bạn có ${unread} thông báo chưa đọc` : 'Bạn đã xem hết thông báo'}
        backTo="/home"
        backLabel="Quay lại Trang chủ"
        actions={unread > 0 ? <Button variant="outline" size="sm" onClick={markAllRead}>Đánh dấu tất cả đã đọc</Button> : undefined}
      />

      {items.length === 0 ? (
        <EmptyState icon={<Icon name="bell" size={36} />} title="Chưa có thông báo nào" message="Lời chúc, trái tim và kỷ niệm mới của gia đình sẽ hiện ở đây." />
      ) : (
        <div className="space-y-3 stagger-list">
          {items.map(n => (
            <Card
              key={n.id}
              padding="md"
              hoverLift
              onClick={() => openItem(n)}
              // Theo góp ý Gemini UI/UX: dấu hiệu "chưa đọc" trước đây chỉ là 1 chấm nhỏ ở góc PHẢI
              // xa — mắt đọc trái→phải dễ bỏ qua, nhất là khi nền thẻ "hơi nhấn màu" khó phân biệt.
              // Thêm viền trái đậm màu — tín hiệu đầu tiên mắt chạm vào khi lướt danh sách.
              className={`flex items-start gap-3.5 cursor-pointer ${!n.is_read ? 'bg-primary-light/25 border-primary/20 border-l-4 !border-l-primary' : ''}`}
            >
              <div className="w-11 h-11 rounded-2xl bg-warm-50 flex items-center justify-center flex-shrink-0">
                <Icon name={TYPE_ICON[n.type]} size={20} className="text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm ${!n.is_read ? 'font-extrabold text-ink' : 'font-bold text-ink-soft'}`}>{n.title}</p>
                {n.body && <p className="text-sm text-muted mt-0.5 line-clamp-2">{n.body}</p>}
                {/* Bỏ giây — toLocaleString('vi-VN') mặc định in cả giây (vd "14:30:00"), rối mắt và
                    không cần thiết cho 1 thông báo, đặc biệt khó đọc nhanh với người lớn tuổi. */}
                <p className="text-xs font-semibold text-ink-faint mt-1.5">
                  {new Date(n.created_at).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
              {!n.is_read && <span className="w-2.5 h-2.5 rounded-full bg-primary flex-shrink-0 mt-1.5" />}
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
