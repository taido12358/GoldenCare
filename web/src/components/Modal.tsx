import { ReactNode, useEffect } from 'react'
import { useMountTransition } from '../hooks/useMountTransition'

interface ModalProps {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
  size?: 'sm' | 'md' | 'lg'
}

const sizes = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg' }

export function Modal({ open, onClose, title, children, size = 'md' }: ModalProps) {
  const { shouldRender, isExiting } = useMountTransition(open, 180)

  useEffect(() => {
    // Khoá scroll nền tới khi modal biến mất HẲN (kể cả lúc đang chạy animation đóng) — tránh
    // nội dung phía sau nhảy/scroll trong lúc modal còn đang mờ dần.
    if (shouldRender) document.body.style.overflow = 'hidden'
    else document.body.style.overflow = ''
    return () => { document.body.style.overflow = '' }
  }, [shouldRender])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!shouldRender) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className={`absolute inset-0 bg-ink/50 backdrop-blur-sm ${isExiting ? 'animate-fade-out' : 'animate-fade-in'}`} />
      <div
        className={`relative bg-surface/95 backdrop-blur-xl border border-white/40 rounded-3xl shadow-lg w-full ${sizes[size]} max-h-[90vh] overflow-y-auto ${isExiting ? 'animate-scale-out' : 'animate-scale-in'}`}
        onClick={e => e.stopPropagation()}
      >
        {title && (
          <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 border-b border-border/70 bg-surface/80 backdrop-blur-md rounded-t-3xl">
            <h2 className="font-bold text-ink tracking-tight">{title}</h2>
            <button
              onClick={onClose}
              aria-label="Đóng"
              className="text-muted hover:text-ink p-1.5 bg-warm-100 hover:bg-warm-200 rounded-xl transition-colors active:scale-95"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
        )}
        <div className="p-6">{children}</div>
      </div>
    </div>
  )
}
