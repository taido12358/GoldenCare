import { useState } from 'react'
import { Modal } from '../Modal'
import { Button } from '../Button'
import { familyTreeService } from '../../services/familyTreeService'
import { buildBookHtml, buildDiagramHtml, openBlankWindow, writeToWindow } from '../../utils/printTree'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { toast } from '../../store/useToastStore'

interface ExportDialogProps { open: boolean; gid: string; isGroupAdmin: boolean; onClose: () => void }

const today = (): string => new Date().toLocaleDateString('vi-VN')

/** Xuất/in cây: sổ gia phả theo đời, sơ đồ cây, tệp GEDCOM (chỉ quản trị). In/PDF sinh ngay trên máy bạn — dữ liệu không đi đâu khác. */
export function ExportDialog({ open, gid, isGroupAdmin, onClose }: ExportDialogProps) {
  const [busy, setBusy] = useState<'book' | 'diagram' | 'gedcom' | null>(null)

  const print = async (kind: 'book' | 'diagram'): Promise<void> => {
    // Cửa sổ phải mở ngay trong lúc bấm nút (trước khi chờ mạng) để không bị chặn pop-up.
    const w = openBlankWindow()
    if (!w) { toast.error('Trình duyệt đã chặn cửa sổ mới. Hãy cho phép cửa sổ bật lên rồi thử lại.'); return }
    setBusy(kind)
    try {
      const r = await familyTreeService.getExportTree(gid)
      const d = r.data.data
      const data = { group_name: d.group_name, persons: d.persons, parents: d.parents, unions: d.unions }
      const html = kind === 'book' ? buildBookHtml(data, today()) : buildDiagramHtml(data, today())
      writeToWindow(w, html)
    } catch (e) { w.close(); toast.error(getFriendlyErrorMessage(e, 'Không chuẩn bị được bản in')) } finally { setBusy(null) }
  }

  const download = async (): Promise<void> => {
    setBusy('gedcom')
    try {
      const r = await familyTreeService.exportGedcom(gid)
      const url = URL.createObjectURL(r.data)
      const a = document.createElement('a'); a.href = url; a.download = 'gia-pha.ged'; document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success('Đã tải tệp gia-pha.ged')
    } catch (e) { toast.error(getFriendlyErrorMessage(e, 'Không tải được tệp GEDCOM')) } finally { setBusy(null) }
  }

  return (
    <Modal open={open} onClose={onClose} title="Xuất / in gia phả" size="md">
      <div className="space-y-4">
        <section className="space-y-1.5 animate-slide-up" style={{ animationDelay: '60ms', opacity: 0 }}>
          <h3 className="text-sm font-bold text-ink">Sổ gia phả (theo đời)</h3>
          <p className="text-sm text-ink-soft">Danh sách từng đời, mỗi người kèm cha mẹ và vợ/chồng. Bấm “In / Lưu PDF” ở trang mở ra.</p>
          <Button variant="outline" loading={busy === 'book'} onClick={() => void print('book')}>Mở bản in sổ gia phả</Button>
        </section>
        <section className="space-y-1.5 animate-slide-up" style={{ animationDelay: '110ms', opacity: 0 }}>
          <h3 className="text-sm font-bold text-ink">Sơ đồ cây</h3>
          <p className="text-sm text-ink-soft">Cả dòng họ trên một trang khổ A3 ngang (nên chọn “Lưu thành PDF”).</p>
          <Button variant="outline" loading={busy === 'diagram'} onClick={() => void print('diagram')}>Mở bản in sơ đồ</Button>
        </section>
        {isGroupAdmin && (
          <section className="space-y-1.5">
            <h3 className="text-sm font-bold text-ink">Tệp GEDCOM</h3>
            <p className="text-sm text-ink-soft">Chuẩn trao đổi gia phả (.ged) để mở bằng phần mềm khác hoặc lưu trữ. Chứa đầy đủ thông tin người sống — hãy giữ cẩn thận.</p>
            <Button variant="outline" loading={busy === 'gedcom'} onClick={() => void download()}>Tải tệp .ged</Button>
          </section>
        )}
        <p className="text-xs text-muted">Người đang sống chỉ hiện đúng phần bạn được phép xem (ví dụ chỉ năm sinh nếu họ ở nhánh khác).</p>
      </div>
    </Modal>
  )
}
