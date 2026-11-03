import { useEffect, useState } from 'react'
import { useToastStore, ToastItem, ToastVariant } from '../store/useToastStore'
import { Icon, type IconName } from './Icon'

const EXIT_MS = 180

// Thiết kế `01 · Components`: nền nhạt, viền và chữ cùng sắc đậm, icon line + nút đóng.
const VARIANT_STYLE: Record<ToastVariant, { box: string; icon: IconName }> = {
  success: { box: 'bg-sage-light border-sage text-sage-dark', icon: 'check-circle' },
  error: { box: 'bg-danger-light border-danger text-danger', icon: 'warning' },
  warning: { box: 'bg-warning-light border-warning text-warning', icon: 'clock' },
  info: { box: 'bg-info-light border-info text-info-dark', icon: 'info' },
}

// Lỗi/cảnh báo cần đọc lâu hơn thông báo thành công thoáng qua.
const DURATION_MS: Record<ToastVariant, number> = {
  success: 2600,
  info: 2800,
  warning: 3400,
  error: 4000,
}

function ToastCard({ item }: { item: ToastItem }) {
  const dismiss = useToastStore((s) => s.dismiss)
  const style = VARIANT_STYLE[item.variant]
  const [isExiting, setIsExiting] = useState(false)

  // Chờ animation "đóng" (fade-out) chạy xong 180ms rồi mới thật sự bỏ khỏi mảng `toasts` —
  // biến mất đột ngột (unmount ngay khi dismiss) trông giật, đặc biệt khi vài toast xếp
  // chồng và 1 cái rớt khỏi danh sách làm các cái còn lại nhảy vị trí ngay lập tức.
  const close = () => {
    setIsExiting(true)
    setTimeout(() => dismiss(item.id), EXIT_MS)
  }

  useEffect(() => {
    const t = setTimeout(close, DURATION_MS[item.variant])
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, item.variant])

  return (
    <div
      role="alert"
      className={`${style.box} pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl border-2 px-4 py-3 shadow-md ${isExiting ? 'animate-fade-out' : 'animate-slide-up'}`}
    >
      <Icon name={style.icon} size={22} className="flex-shrink-0" />
      <span className="flex-1 text-sm font-bold leading-snug">{item.message}</span>
      <button type="button" onClick={close} aria-label="Đóng thông báo" className="flex-shrink-0 rounded-full p-1 hover:bg-ink/5 hover:scale-110 transition-all duration-150">
        <Icon name="x" size={18} />
      </button>
    </div>
  )
}

/** Mount 1 lần ở gốc app (`App.tsx`) — gọi `toast.success/error/...` từ bất kỳ đâu để hiện. */
export function ToastHost() {
  const toasts = useToastStore((s) => s.toasts)
  if (toasts.length === 0) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[100] flex flex-col items-center gap-2 p-4 sm:items-end">
      {toasts.map((t) => (
        <ToastCard key={t.id} item={t} />
      ))}
    </div>
  )
}
