import { useEffect } from 'react'
import { familyService } from '../services/familyService'
import { useFamilyStore } from '../store/useFamilyStore'

/**
 * Làm mới `currentFamily` (lưu bền trong localStorage) từ server — gói, dung lượng, dòng họ…
 * Bug thật: usePlanGate/useCurrentPlan đọc `currentFamily.subscription_plan` từ bản lưu lúc đăng nhập/chuyển nhà;
 * nâng gói xong (hoặc admin khác nâng gói, hoặc gói hết hạn) web vẫn tưởng gói cũ — vd đã mua Premium mà Lịch vẫn
 * chặn "Tháng này đã đủ 3 ngày đặc biệt". Gộp vào bản cũ để giữ `my_role` (GET /families/:id không trả trường này).
 */
export async function refreshCurrentFamily(): Promise<void> {
  const fid = useFamilyStore.getState().currentFamily?.id
  if (!fid) return
  try {
    const r = await familyService.getDetail(fid)
    const cur = useFamilyStore.getState().currentFamily
    if (cur?.id === fid) useFamilyStore.getState().setCurrentFamily({ ...cur, ...r.data.data.family })
  } catch { /* mất mạng/hết phiên: giữ bản cũ, lần sau làm mới tiếp */ }
}

/** Làm mới gia đình đang chọn mỗi lần mở app hoặc chuyển sang nhà khác. */
export function useRefreshCurrentFamily(): void {
  const fid = useFamilyStore(s => s.currentFamily?.id)
  useEffect(() => { if (fid) void refreshCurrentFamily() }, [fid])
}
