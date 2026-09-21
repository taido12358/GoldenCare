import { ReactNode, useState } from 'react'

interface LazyImageProps {
  src?: string | null
  alt?: string
  /** Ảnh trong viewport ban đầu (vd. ảnh hero) — tải ngay thay vì lazy. */
  eager?: boolean
  wrapperClassName?: string
  imgClassName?: string
  /** Hiện khi chưa có src hoặc ảnh lỗi. Mặc định: khung shimmer trung tính. */
  fallback?: ReactNode
  onClick?: () => void
  /**
   * Nội dung phủ lên trên ảnh (badge, nhãn...). Đặt `wrapperClassName` mang
   * chính khung kích thước (aspect-ratio/khung bo góc) thay vì bọc thêm 1 div
   * ngoài — gộp làm 1 cấp để tránh lỗi layout khi khung nằm trong CSS Grid
   * `auto-rows-fr` kèm `border-image` (ảnh tỉ lệ quá khổ có thể phá vỡ khung).
   */
  children?: ReactNode
}

/**
 * `<img>` có lazy-load + skeleton shimmer khi đang tải + fallback êm khi lỗi
 * (thay vì để trình duyệt hiện icon ảnh vỡ). Dùng ở mọi nơi hiển thị ảnh người
 * dùng tải lên (Timeline, thư viện ảnh, avatar, lời chúc...).
 */
export function LazyImage({ src, alt = '', eager = false, wrapperClassName = '', imgClassName = '', fallback, onClick, children }: LazyImageProps) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading')
  const showFallback = !src || status === 'error'

  return (
    <div className={`relative overflow-hidden ${wrapperClassName}`} onClick={onClick}>
      {showFallback
        ? (fallback ?? <div className="absolute inset-0 shimmer" />)
        : (
          <>
            {status === 'loading' && <div className="absolute inset-0 shimmer" />}
            <img
              src={src}
              alt={alt}
              loading={eager ? 'eager' : 'lazy'}
              decoding="async"
              className={`w-full h-full transition-opacity duration-300 ${status === 'loaded' ? 'opacity-100' : 'opacity-0'} ${imgClassName}`}
              onLoad={() => setStatus('loaded')}
              onError={() => setStatus('error')}
            />
          </>
        )}
      {children}
    </div>
  )
}
