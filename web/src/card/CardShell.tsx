import { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useSession } from './session'

interface ShellProps {
  children: ReactNode
  /** true = nền tối của cảnh mở thiệp (trang xem thiệp). */
  scene?: boolean
  style?: CSSProperties
}

/** Khung chung: logo Golden Memories ở đầu trang + chân trang. */
export function CardShell({ children, scene = false, style }: ShellProps) {
  const { user, logout } = useSession()
  const tone = scene ? 'text-white' : 'text-ink'
  const sub = scene ? 'text-white/60' : 'text-ink-faint'

  return (
    <div
      className={scene ? 'gm-scene' : 'min-h-screen min-h-[100dvh] bg-gradient-to-b from-warm-50 via-white to-primary-light/40'}
      style={style}
    >
      <header className="relative z-10 mx-auto flex max-w-md items-center justify-between px-4 pt-5 animate-slide-down" style={{ opacity: 0 }}>
        <Link to="/" className="flex items-center gap-2.5" aria-label="Golden Memories — trang chủ thiệp">
          <img src="/gm-logo.png" alt="" className="h-9 w-auto" />
          <span className="leading-tight">
            <span className={`block text-[15px] font-extrabold ${tone}`}>Golden Memories</span>
            <span className={`block text-[10px] font-semibold uppercase tracking-[.14em] ${sub}`}>Gửi lời thương - trao thiệp vàng</span>
          </span>
        </Link>
        {user && (
          <nav className="flex items-center gap-3 text-xs font-semibold">
            <Link to="/thiep-cua-toi" className={scene ? 'text-white/80 hover:text-white' : 'text-ink-soft hover:text-primary'}>Thiệp của tôi</Link>
            <button type="button" onClick={logout} className={scene ? 'text-white/50 hover:text-white' : 'text-ink-faint hover:text-primary'}>Đăng xuất</button>
          </nav>
        )}
      </header>
      <main className={`relative z-10 mx-auto w-full px-4 pb-10 pt-4 ${scene ? 'max-w-3xl' : 'max-w-md'}`}>{children}</main>
      <footer className={`relative z-10 pb-8 text-center text-[11px] ${sub}`}>
        Bởi <a href="https://goldenmemories.vn" target="_blank" rel="noopener noreferrer" className="font-semibold underline-offset-2 hover:underline">goldenmemories.vn</a>
      </footer>
    </div>
  )
}
