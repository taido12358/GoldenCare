import { useLocation } from 'react-router-dom'
import { useAutoMotion } from '../hooks/useAutoMotion'

/** Gắn lớp chuyển động tự động vào `<main>` của khung trang (con cháu + công khai). Không render gì. */
export function MotionLayer({ root = 'main' }: { root?: string }) {
  const { pathname } = useLocation()
  useAutoMotion(root, pathname)
  return null
}
