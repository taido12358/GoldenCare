import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { notificationService } from '../services/notificationService'

const POLL_MS = 60_000

interface Props {
  className?: string
}

/**
 * Chuông thông báo + badge số chưa đọc — Trung tâm thông báo trong app (Giai đoạn B,
 * mục 5). Chỉ dùng ở giao diện Con cháu (gắn trong `Layout.tsx`, tự ẩn cho Ông bà) —
 * xem docs/project/ui-ux-upgrade-plan.md mục 3.3. Không có push thật (FCM/APNs chưa
 * nối — xem tasks/backlog/README.md) nên poll nhẹ mỗi 60s thay vì chờ đẩy.
 */
export function NotificationBell({ className = '' }: Props) {
  const navigate = useNavigate()
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    let alive = true
    const load = () => {
      notificationService.unreadCount()
        .then(r => { if (alive) setUnread(r.data.data.unread_count) })
        .catch(() => {})
    }
    load()
    const timer = setInterval(load, POLL_MS)
    return () => { alive = false; clearInterval(timer) }
  }, [])

  return (
    <button
      onClick={() => navigate('/notifications')}
      className={`relative p-2 rounded-xl text-ink-soft hover:bg-primary-light/40 hover:text-primary active:scale-90 transition-[background-color,color,transform] ${className}`}
      aria-label="Thông báo"
    >
      <span className="text-xl leading-none">🔔</span>
      {unread > 0 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-danger text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-surface animate-scale-in">
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </button>
  )
}
