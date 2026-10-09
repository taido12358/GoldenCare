import { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { useLocation } from 'react-router-dom'

/**
 * Chuyển cảnh nhẹ giữa các trang (docs/project/ui-ux-upgrade-plan.md mục 3.2 "Page transition"):
 * trang mới hiện dần theo route pathname — tự tắt khi người dùng bật "prefers-reduced-motion".
 *
 * Cố ý KHÔNG có hiệu ứng thoát (`AnimatePresence mode="wait"` trước đây): nó bắt trang mới đợi trang cũ
 * mờ đi xong (~0,22s) mới bắt đầu tải/hiện, nên MỖI lần đổi tab đều chậm thêm một nhịp.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const location = useLocation()
  const reduceMotion = useReducedMotion()

  return (
    <motion.div
      key={location.pathname}
      initial={reduceMotion ? undefined : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  )
}
