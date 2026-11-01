import { useState } from 'react'

interface AvatarProps {
  src?: string | null
  name?: string | null
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  ring?: boolean
  className?: string
}

const sizes = { xs: 'w-6 h-6 text-xs', sm: 'w-8 h-8 text-sm', md: 'w-10 h-10 text-base', lg: 'w-12 h-12 text-lg', xl: 'w-16 h-16 text-2xl' }

function initials(name?: string | null) {
  if (!name) return '?'
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
}

// Nền chữ cái đầu: gradient tròn theo thiết kế `01 · Components`, chọn cố định theo tên để mỗi người luôn
// một màu. Chỉ dùng token có sẵn (thiết kế có thêm sắc hồng nhưng bảng màu hợp đồng không có token đó).
const FALLBACK_BG = [
  'bg-gradient-to-br from-primary to-primary-dark',
  'bg-gradient-to-br from-info to-info-dark',
  'bg-gradient-to-br from-secondary to-secondary-dark',
  'bg-gradient-to-br from-sage to-sage-dark',
] as const

function fallbackBg(name?: string | null) {
  if (!name) return FALLBACK_BG[0]
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return FALLBACK_BG[h % FALLBACK_BG.length]
}

/** Avatar tròn; `ring` = viền cam như ảnh thành viên trong thiết kế. */
export function Avatar({ src, name, size = 'md', ring = false, className = '' }: AvatarProps) {
  const [broken, setBroken] = useState(false)
  const ringClass = ring ? 'ring-2 ring-primary' : ''
  const showImage = !!src && !broken
  return (
    <div
      className={`${sizes[size]} ${ringClass} rounded-full overflow-hidden flex items-center justify-center font-bold flex-shrink-0 ${showImage ? 'bg-primary-light' : `${fallbackBg(name)} text-on-primary`} ${className}`}
    >
      {showImage
        ? <img src={src} alt={name ?? ''} loading="lazy" decoding="async" className="w-full h-full object-cover" onError={() => setBroken(true)} />
        : initials(name)}
    </div>
  )
}
