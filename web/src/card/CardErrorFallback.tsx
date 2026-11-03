import type { FallbackProps } from 'react-error-boundary'

/** Màn hình lỗi gọn cho trang thiệp (không dùng ErrorFallback của web chính để không kéo theo bộ icon lớn). */
export function CardErrorFallback({ resetErrorBoundary }: FallbackProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-warm-50 px-6 text-center animate-fade-in">
      <img src="/gm-logo.png" alt="" className="w-20 animate-scale-in" style={{ opacity: 0 }} />
      <p className="text-base font-bold text-ink animate-slide-up" style={{ animationDelay: '80ms', opacity: 0 }}>Có lỗi xảy ra khi mở trang.</p>
      <button
        type="button" onClick={resetErrorBoundary}
        className="rounded-2xl bg-primary px-6 py-3 text-sm font-semibold text-white shadow-md"
      >Thử lại</button>
    </div>
  )
}
