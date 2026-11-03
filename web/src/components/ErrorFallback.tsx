import type { FallbackProps } from 'react-error-boundary'
import { Button } from './Button'
import { Icon } from './Icon'

// Màn hình thay thế khi 1 component ném lỗi lúc render — thay cho trang trắng. Không dùng router hook
// vì ErrorBoundary bọc NGOÀI <BrowserRouter> (lỗi ở chính router cũng phải được bắt).
export function ErrorFallback({ resetErrorBoundary }: FallbackProps) {
  return (
    <div role="alert" className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center animate-fade-in">
      <span className="w-16 h-16 rounded-2xl bg-warning/10 flex items-center justify-center">
        <Icon name="warning" size={40} className="text-warning" />
      </span>
      <h1 className="text-xl font-extrabold text-ink">Có lỗi xảy ra</h1>
      <p className="text-sm text-ink-soft max-w-sm">
        Ứng dụng gặp sự cố ngoài ý muốn. Dữ liệu của bạn vẫn an toàn — hãy thử tải lại trang.
      </p>
      <div className="flex gap-3 mt-2">
        <Button variant="outline" onClick={resetErrorBoundary}>Thử lại</Button>
        <Button onClick={() => { window.location.href = '/' }}>Về trang chủ</Button>
      </div>
    </div>
  )
}
