import { useEffect, useState } from 'react'
import { useToastStore, ToastItem, ToastVariant } from '../store/useToastStore'

const EXIT_MS = 180

const VARIANT_STYLE: Record<ToastVariant, { bg: string; icon: string }> = {
  success: { bg: 'bg-success', icon: '✓' },
  error: { bg: 'bg-danger', icon: '✕' },
  warning: { bg: 'bg-warning', icon: '!' },
  info: { bg: 'bg-info', icon: 'i' },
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
    <button
      onClick={close}
      role="alert"
      className={`${style.bg} pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl px-4 py-3.5 text-left text-white shadow-lg ${isExiting ? 'animate-fade-out' : 'animate-slide-up'}`}
    >
      <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-white/25 text-xs font-extrabold">
        {style.icon}
      </span>
      <span className="text-sm font-semibold leading-snug">{item.message}</span>
    </button>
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
