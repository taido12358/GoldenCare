import { ReactNode } from 'react'
import { Logo } from './Logo'

interface AuthSplitLayoutProps {
  /** Dòng nhỏ phía trên tiêu đề panel trái, vd "Bạn có thể dễ dàng". */
  eyebrow: string
  /** Câu tiêu đề lớn panel trái — mô tả giá trị sản phẩm cho màn hình này. */
  headline: string
  children: ReactNode
}

/**
 * Layout 2 cột dùng chung cho toàn bộ luồng xác thực (đăng nhập/đăng ký, OTP,
 * thiết lập hồ sơ, tạo/tham gia gia đình) — theo bản thiết kế lại trên Figma:
 * panel trái cam gradient với câu chủ đề đổi theo từng bước, panel phải nền
 * trắng chứa form thật. Dưới `md` chỉ hiện panel phải (điện thoại không đủ
 * chỗ cho bố cục 2 cột), giữ đúng hành vi responsive đã dùng ở Layout.tsx.
 */
export function AuthSplitLayout({ eyebrow, headline, children }: AuthSplitLayoutProps) {
  return (
    <div className="min-h-screen flex bg-surface">
      {/* Panel trái — chỉ hiện từ md trở lên */}
      <div className="hidden md:flex md:w-[42%] lg:w-[38%] relative overflow-hidden bg-gradient-to-br from-primary-mid to-primary-dark flex-shrink-0">
        <div className="absolute -right-16 -top-16 w-72 h-72 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute left-1/4 bottom-0 w-56 h-56 bg-secondary/20 rounded-full blur-3xl" />
        <div className="relative z-10 flex flex-col justify-between p-10 lg:p-12 w-full animate-fade-in">
          <div className="flex items-center gap-2.5">
            <Logo sizeClass="w-9 h-9" boxClass="text-sm" />
            <p className="font-display font-bold text-white text-lg tracking-tight">Golden Memories</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white/70 mb-3">{eyebrow}</p>
            <h1 className="font-display text-3xl lg:text-4xl font-bold text-white leading-tight tracking-tight">
              {headline}
            </h1>
          </div>
          <p className="text-xs font-medium text-white/60">© {new Date().getFullYear()} Golden Memories</p>
        </div>
      </div>

      {/* Panel phải — form thật */}
      <div className="flex-1 flex items-center justify-center p-4 md:p-10 overflow-y-auto">
        <div className="w-full max-w-md animate-slide-up">
          {/* Logo — chỉ hiện khi panel trái bị ẩn (mobile) */}
          <div className="md:hidden text-center mb-8">
            <Logo sizeClass="w-16 h-16" rounded="rounded-3xl" boxClass="text-3xl mx-auto mb-3 shadow-lg" />
            <p className="font-display font-bold text-ink text-gradient-primary text-lg">Golden Memories</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}
