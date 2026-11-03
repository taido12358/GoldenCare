import { Button } from '../Button'
import { Icon } from '../Icon'

/**
 * Hộp "Cần bạn xác nhận (409)" khi nhập nhiều người (dán danh sách / GEDCOM) — thiết kế `09 · Gia đình & Gia phả` →
 * "Xây dựng cây". Server trả 409 + `needs_confirmation` khi có quan hệ bất thường; chỉ lưu khi người dùng bấm "Vẫn lưu"
 * (gửi lại với force=true). Không gộp 409 thành lỗi chung.
 */
export function ImportConfirmBox({ busy, onConfirm, source }: { busy: boolean; onConfirm: () => void; source: 'list' | 'file' }) {
  return (
    <div role="region" aria-labelledby="import-confirm-title" className="rounded-2xl bg-secondary-light px-4 py-4 text-sm space-y-2.5 animate-scale-in" style={{ opacity: 0 }}>
      <p id="import-confirm-title" className="font-extrabold text-secondary-dark flex items-center gap-2">
        <Icon name="warning" size={18} /> Cần bạn xác nhận
      </p>
      <p className="text-ink">
        Có quan hệ bất thường (ví dụ cha/mẹ nhỏ tuổi hơn con) — xem các dòng màu vàng ở trên.
        Nếu {source === 'file' ? 'tệp' : 'danh sách'} đúng như vậy, bạn có thể vẫn lưu.
      </p>
      <ul className="space-y-1 text-ink-soft">
        <li className="flex items-start gap-2"><Icon name="info" size={16} className="flex-shrink-0 mt-0.5" /> Chưa có gì được lưu.</li>
        <li className="flex items-start gap-2"><Icon name="info" size={16} className="flex-shrink-0 mt-0.5" /> Không ai bị xoá khi nhập — chỉ thêm người và quan hệ mới.</li>
      </ul>
      <Button type="button" size="sm" loading={busy} onClick={onConfirm}>Vẫn lưu</Button>
    </div>
  )
}
