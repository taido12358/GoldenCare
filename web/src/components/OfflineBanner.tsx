import { useEffect, useState } from 'react'

// Báo mất mạng ngay trên đầu trang — trước đây mọi lỗi mạng chỉ hiện dưới dạng toast lỗi chung chung
// và người dùng (nhất là ông bà) không biết nguyên nhân là do đường truyền.
export function OfflineBanner() {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])
  if (online) return null
  return (
    <div role="status" className="fixed top-0 inset-x-0 z-[100] bg-danger text-white text-center text-sm font-bold py-2 px-4 animate-slide-down">
      Không có kết nối mạng — một số tính năng tạm thời không dùng được.
    </div>
  )
}
