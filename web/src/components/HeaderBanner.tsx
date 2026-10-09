import { ReactNode } from 'react'
import { Icon } from './Icon'
import { useHeaderImage } from '../hooks/useHeaderImage'
import { useHeaderStore } from '../store/useHeaderStore'

interface HeaderBannerProps {
  children: ReactNode
  /** compact = thanh tiêu đề thấp cho trang con; hero = banner cao cho trang chính. */
  size?: 'hero' | 'compact'
  /** Hiện nút máy ảnh để đổi ảnh bìa ngay tại đây. */
  editable?: boolean
  className?: string
  /** Gắn vào `data-tour` để hướng dẫn lần đầu chỉ vào được. */
  tourId?: string
}

/** Khung ảnh bìa dùng chung: ảnh của người dùng + lớp phủ ấm để chữ trắng luôn đọc được. */
export function HeaderBanner({ children, size = 'hero', editable = false, className = '', tourId }: HeaderBannerProps) {
  const src = useHeaderImage()
  const openPicker = useHeaderStore(s => s.openPicker)
  const pad = size === 'hero' ? 'px-6 md:px-[37px] py-7 md:py-[31px]' : 'px-5 md:px-7 py-4 md:py-5'

  return (
    <div data-tour={tourId} className={`relative overflow-hidden rounded-3xl shadow-md text-white animate-fade-in bg-primary ${className}`}>
      <img src={src} alt="" aria-hidden decoding="async" className="absolute inset-0 w-full h-full object-cover" />
      <div
        aria-hidden
        className="absolute inset-0"
        style={{ backgroundImage: 'linear-gradient(90deg, rgba(58,22,8,0.66) 0%, rgba(58,22,8,0.34) 58%, rgba(58,22,8,0.12) 100%)' }}
      />
      <div className={`relative ${pad}`}>{children}</div>
      {editable && (
        <button
          type="button"
          onClick={openPicker}
          aria-label="Đổi ảnh bìa"
          className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/35 hover:bg-black/55 backdrop-blur px-3 py-2 text-xs font-bold text-white transition-colors"
        >
          <Icon name="camera" size={16} /> Đổi ảnh bìa
        </button>
      )}
    </div>
  )
}
