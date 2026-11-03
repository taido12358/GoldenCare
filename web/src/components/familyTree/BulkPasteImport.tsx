import { useRef, useState } from 'react'
import { Button } from '../Button'
import { Badge } from '../Badge'
import { ImportResult, familyTreeService } from '../../services/familyTreeService'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { toast } from '../../store/useToastStore'
import { ImportConfirmBox } from './ImportConfirmBox'

interface BranchOpt { id: string; name: string }
interface BulkPasteImportProps {
  gid: string
  branches: BranchOpt[]
  defaultFamilyId?: string
  /** gọi sau khi lưu thành công */
  onDone: (r: ImportResult) => void
}

const EXAMPLE = [
  'Họ tên\tGiới tính\tNăm sinh\tNăm mất\tCha\tMẹ\tVợ/chồng',
  'Nguyễn Văn Tổ\tNam\t1920\t1990\t\t\tTrần Thị Hoa',
  'Trần Thị Hoa\tNữ\t1925\t2005',
  'Nguyễn Văn Cả\tNam\t1950\t\tNguyễn Văn Tổ\tTrần Thị Hoa\tLê Thị Lan',
  'Lê Thị Lan\tNữ\t1952',
  'Nguyễn Văn Đức\tNam\t1975\t\tNguyễn Văn Cả\tLê Thị Lan',
].join('\n')

/**
 * Nhập hàng loạt bằng cách dán bảng (Excel/Google Sheets/CSV): họ tên, giới tính, năm sinh, năm mất, tên cha, tên mẹ, tên vợ/chồng.
 * Luôn "Kiểm tra" trước: báo lỗi từng dòng; chỉ lưu khi không còn lỗi (một giao dịch — lỗi thì không lưu gì). Không gửi dữ liệu ra ngoài.
 */
export function BulkPasteImport({ gid, branches, defaultFamilyId, onDone }: BulkPasteImportProps) {
  const [text, setText] = useState('')
  const [familyId, setFamilyId] = useState(defaultFamilyId ?? '')
  const [result, setResult] = useState<ImportResult | null>(null)
  const [busy, setBusy] = useState<'check' | 'save' | null>(null)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const run = async (dry: boolean, force = false): Promise<void> => {
    setBusy(dry ? 'check' : 'save'); setError('')
    try {
      const r = await familyTreeService.importPersons(gid, { text, family_id: familyId || undefined, dry_run: dry, force })
      const data = r.data.data
      if (data) setResult(data)
      if (!dry && r.status === 201) { toast.success(`Đã thêm ${data.summary.people} người vào cây`); onDone(data); setText(''); setResult(null) }
      else if (!data) setError((r.data as unknown as { error?: string }).error ?? 'Không nhập được')
    } catch (e) { setError(getFriendlyErrorMessage(e, 'Không nhập được. Kiểm tra lại nội dung.')) } finally { setBusy(null) }
  }

  const readFile = (f: File | undefined): void => {
    if (!f) return
    const reader = new FileReader()
    reader.onload = () => { setText(String(reader.result ?? '')); setResult(null) }
    reader.readAsText(f, 'utf-8')
  }

  const errors = result?.issues.filter(i => i.level === 'error') ?? []
  // Server trả 409 kèm `ok: false` + `needs_confirmation` khi chỉ còn quan hệ bất thường cần xác nhận —
  // đó KHÔNG phải lỗi: hiện hộp "Cần bạn xác nhận" rồi mới gửi lại với force=true.
  const needsConfirm = !!result?.needs_confirmation && errors.length === 0
  const valid = !!result && errors.length === 0
  const warnings = [...(result?.issues.filter(i => i.level === 'warning') ?? []), ...(result?.confirmations ?? [])]

  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">Dán bảng vào ô bên dưới, mỗi người một dòng. <strong>Chỉ cần nhập những người bạn biết</strong>; năm sinh/mất, cha, mẹ, vợ/chồng có thể để trống. Tên cha/mẹ/vợ/chồng phải trùng với tên ở một dòng khác (hoặc người đã có trong cây); nếu trùng tên, viết kèm năm sinh, ví dụ <em>Nguyễn Văn A (1950)</em>.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" onClick={() => { setText(EXAMPLE); setResult(null) }}>Chèn ví dụ</Button>
        <input ref={fileRef} type="file" accept=".csv,.tsv,.txt" className="sr-only" aria-label="Chọn tệp CSV" onChange={e => readFile(e.target.files?.[0])} />
        <Button type="button" size="sm" variant="ghost" onClick={() => fileRef.current?.click()}>Mở tệp CSV…</Button>
      </div>
      <textarea value={text} onChange={e => { setText(e.target.value); setResult(null) }} rows={9} spellCheck={false} aria-label="Bảng người cần nhập"
        placeholder={'Họ tên [Tab] Giới tính [Tab] Năm sinh [Tab] Năm mất [Tab] Cha [Tab] Mẹ [Tab] Vợ/chồng'}
        className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-xs font-mono text-ink focus:ring-4 focus:ring-primary/10 focus:border-primary whitespace-pre" />
      {branches.length > 0 && (
        <label className="flex items-center gap-2 text-sm text-ink-soft">Gắn vào nhánh
          <select value={familyId} onChange={e => setFamilyId(e.target.value)} className="rounded-lg border border-border bg-surface py-1.5 pl-2 pr-6 text-sm">
            <option value="">Chưa gắn nhánh</option>{branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
      )}
      <div className="flex gap-2">
        <Button type="button" variant="outline" loading={busy === 'check'} disabled={!text.trim()} onClick={() => void run(true)}>Kiểm tra</Button>
        <Button type="button" loading={busy === 'save'} disabled={!valid || needsConfirm} onClick={() => void run(false)}>Lưu vào cây</Button>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      {result && (
        <div className="space-y-2" aria-live="polite">
          <p className="text-sm font-semibold text-ink">
            {errors.length > 0 ? `Có ${errors.length} lỗi — chưa lưu được. Sửa các dòng bên dưới rồi bấm Kiểm tra lại.` : `Hợp lệ: ${result.summary.people} người, ${result.summary.parents} quan hệ cha/mẹ, ${result.summary.unions} cặp vợ chồng.`}
          </p>
          {(errors.length > 0 || warnings.length > 0) && (
            <ul className="max-h-60 overflow-auto rounded-xl border border-border divide-y divide-border text-sm">
              {[...errors, ...warnings].map((i, k) => (
                <li key={k} className="flex items-start gap-2 px-3 py-2 animate-slide-up" style={{ animationDelay: `${k * 30}ms`, opacity: 0 }}>
                  <Badge color={i.level === 'error' ? 'red' : 'yellow'}>{i.line ? `Dòng ${i.line}` : 'Chung'}</Badge>
                  <span className="text-ink-soft">{i.message}</span>
                </li>
              ))}
            </ul>
          )}
          {needsConfirm && <ImportConfirmBox source="list" busy={busy === 'save'} onConfirm={() => void run(false, true)} />}
        </div>
      )}
    </div>
  )
}
