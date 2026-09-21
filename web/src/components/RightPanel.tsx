import { createContext, ReactNode, useContext, useEffect } from 'react'
import { createPortal } from 'react-dom'

/**
 * Panel bên phải của khung Layout (Figma: cột hồng đào 316px ở màn hình rộng). Trang nào muốn hiển
 * thị nội dung riêng trong panel chỉ cần render `<RightPanel>...</RightPanel>` — nội dung được đưa
 * (portal) vào ô chứa của Layout; khi không có trang nào cung cấp, Layout tự hiện thẻ hồ sơ mặc
 * định. Panel chỉ hiển thị từ breakpoint `xl` trở lên (xem Layout.tsx).
 */
export interface RightPanelContextValue {
  slot: HTMLElement | null
  setCustom: (custom: boolean) => void
}

export const RightPanelContext = createContext<RightPanelContextValue>({ slot: null, setCustom: () => {} })

export function RightPanel({ children }: { children: ReactNode }) {
  const { slot, setCustom } = useContext(RightPanelContext)
  useEffect(() => {
    setCustom(true)
    return () => setCustom(false)
  }, [setCustom])
  return slot ? createPortal(children, slot) : null
}
