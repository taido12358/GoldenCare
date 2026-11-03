import { Icon } from './Icon'
import { useAuthStore } from '../store/useAuthStore'
import { useSearchModalStore } from '../store/useSearchModalStore'

/**
 * Thanh tiêu đề đầu trang theo Figma: tên trang màu cam (Montserrat Alternates SemiBold ~26px) bên
 * trái; bên phải là dòng chữ cam "Tìm kiếm" + ô tìm kiếm 49×49 nền hồng đào. Bấm vào
 * đó mở hộp tìm kiếm toàn cục. Ông bà không có tìm kiếm (Rule 05) nên phần này bị ẩn.
 */
export function TopBar({ title }: { title: string }) {
  const openSearch = useSearchModalStore(s => s.open)
  const role = useAuthStore(s => s.user?.role)
  return (
    <div className="flex items-center justify-between gap-4 pb-1.5">
      <h1 className="text-[26px] leading-tight font-display font-extrabold text-primary tracking-tight animate-slide-down" style={{ opacity: 0 }}>{title}</h1>
      {role !== 'elder' && (
        <button
          type="button"
          onClick={openSearch}
          className="flex items-center gap-4 group animate-fade-in"
          style={{ animationDelay: '80ms', opacity: 0 }}
          aria-label="Tìm kiếm"
        >
          <span className="hidden sm:inline text-sm font-medium text-primary group-hover:text-primary-dark transition-colors">Tìm kiếm</span>
          <span className="w-[49px] h-[49px] rounded-lg bg-primary/20 text-primary flex items-center justify-center group-hover:bg-primary/30 group-hover:scale-105 transition-all duration-200">
            <Icon name="search" size={20} />
          </span>
        </button>
      )}
    </div>
  )
}
