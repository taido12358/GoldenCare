interface AvatarProps {
  src?: string | null
  name?: string | null
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}

const sizes = { xs: 'w-6 h-6 text-xs', sm: 'w-8 h-8 text-sm', md: 'w-10 h-10 text-base', lg: 'w-12 h-12 text-lg', xl: 'w-16 h-16 text-xl' }

function initials(name?: string | null) {
  if (!name) return '?'
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
}

export function Avatar({ src, name, size = 'md', className = '' }: AvatarProps) {
  return (
    <div className={`${sizes[size]} rounded-full overflow-hidden flex items-center justify-center bg-primary-light text-primary font-semibold flex-shrink-0 ${className}`}>
      {src ? <img src={src} alt={name ?? ''} className="w-full h-full object-cover" /> : initials(name)}
    </div>
  )
}
