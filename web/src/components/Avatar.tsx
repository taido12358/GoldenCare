import { useState } from 'react'

interface AvatarProps {
  src?: string | null
  name?: string | null
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  ring?: boolean
  className?: string
}

const sizes = { xs: 'w-6 h-6 text-xs', sm: 'w-8 h-8 text-sm', md: 'w-10 h-10 text-base', lg: 'w-12 h-12 text-lg', xl: 'w-16 h-16 text-xl' }

function initials(name?: string | null) {
  if (!name) return '?'
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
}

export function Avatar({ src, name, size = 'md', ring = false, className = '' }: AvatarProps) {
  const [broken, setBroken] = useState(false)
  const ringClass = ring ? 'ring-2 ring-white shadow-sm' : ''
  return (
    <div
      className={`${sizes[size]} ${ringClass} rounded-full overflow-hidden flex items-center justify-center bg-gradient-to-tr from-primary/15 to-primary-mid/15 text-primary font-bold flex-shrink-0 ${className}`}
    >
      {src && !broken
        ? <img src={src} alt={name ?? ''} loading="lazy" decoding="async" className="w-full h-full object-cover" onError={() => setBroken(true)} />
        : initials(name)}
    </div>
  )
}
