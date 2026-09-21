import { Link } from 'react-router-dom'

// Route "*" — trước đây chuyển thẳng về "/" (rồi /login) nên URL gõ sai không báo gì cho người dùng.
export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-6xl font-black text-primary">404</p>
      <h1 className="text-xl font-extrabold text-ink">Không tìm thấy trang này</h1>
      <p className="text-sm text-ink-soft max-w-sm">Đường dẫn có thể đã bị đổi hoặc không tồn tại.</p>
      <Link to="/" className="mt-2 px-6 py-3 rounded-2xl bg-primary text-white font-bold active:scale-95">
        Về trang chủ
      </Link>
    </div>
  )
}
