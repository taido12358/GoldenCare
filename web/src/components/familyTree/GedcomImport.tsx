import { useRef, useState } from 'react'
import { Button } from '../Button'
import { Badge } from '../Badge'
import { ImportResult, familyTreeService } from '../../services/familyTreeService'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { toast } from '../../store/useToastStore'
import { ImportConfirmBox } from './ImportConfirmBox'

interface BranchOpt { id: string; name: string }
interface GedcomImportProps {
  gid: string
  branches: BranchOpt[]
  defaultFamilyId?: string
  onDone: (r: ImportResult) => void
}

const MAX_BYTES = 5_000_000

/**
 * Nhập tệp GEDCOM (.ged) từ phần mềm gia phả khác. Luôn kiểm tra trước (dry_run) và báo từng vấn đề; chỉ lưu khi không còn lỗi
 * (một giao dịch). Người trùng tên + năm sinh với người đã có trong cây được GỘP (không tạo bản mới). Tệp cần mã hoá UTF-8.
 */
export function GedcomImport({ gid, branches, defaultFamilyId, onDone }: GedcomImportProps) {
  const [text, setText] = useState('')
  const [fileName, setFileName] = useState('')
  const [familyId, setFamilyId] = useState(defaultFamilyId ?? '')
  const [result, setResult] = useState<ImportResult | null>(null)
  const [busy, setBusy] = useState<'check' | 'save' | null>(null)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const run = async (dry: boolean, force = false, body = text): Promise<void> => {
    setBusy(dry ? 'check' : 'save'); setError('')
    try {
      const r = await familyTreeService.importGedcom(gid, { text: body, family_id: familyId || undefined, dry_run: dry, force })
      const data = r.data.data
      if (data) setResult(data)
      if (!dry && r.status === 201) { toast.success(`Đã thêm ${data.summary.people} người từ tệp GEDCOM`); onDone(data); setText(''); setFileName(''); setResult(null) }
      else if (!data) setError((r.data as unknown as { error?: string }).error ?? 'Không nhập được tệp này')
    } catch (e) { setError(getFriendlyErrorMessage(e, 'Không nhập được tệp. Kiểm tra lại định dạng.')) } finally { setBusy(null) }
  }

  const pick = (f: File | undefined): void => {
    if (!f) return
    if (f.size > MAX_BYTES) { setError('Tệp quá lớn (tối đa 5 MB).'); return }
    const reader = new FileReader()
    reader.onload = () => { const t = String(reader.result ?? ''); setText(t); setFileName(`${f.name} (${Math.round(f.size / 1024)} KB)`); setResult(null); void run(true, false, t) }
    reader.readAsText(f, 'utf-8')
  }

  const errors = result?.issues.filter(i => i.level === 'error') ?? []
  // Server trả 409 kèm `ok: false` + `needs_confirmation` khi chỉ còn quan hệ bất thường cần xác nhận —
  // đó KHÔNG phải lỗi: hiện hộp "Cần bạn xác nhận" rồi mới gửi lại với force=true.
  const needsConfirm = !!result?.needs_confirmation && errors.length === 0
  const valid = !!result && errors.length === 0
  const warnings = [...(result?.issues.filter(i => i.level === 'warning') ?? []), ...(result?.confirmations ?? [])]

  return (
    <div className="space-y-3 animate-slide-up" style={{ opacity: 0 }}>
      <p className="text-sm text-ink-soft">Chọn tệp <strong>.ged</strong> (GEDCOM 5.5.1, mã hoá UTF-8) xuất từ phần mềm gia phả khác. Hệ thống kiểm tra trước, báo vấn đề, rồi mới lưu. Người trùng tên và năm sinh với người đã có trong cây sẽ được gộp, không tạo trùng.</p>
      <div className="flex flex-wrap items-center gap-2">
        <input ref={fileRef} type="file" accept=".ged,.gedcom,.txt" className="sr-only" aria-label="Chọn tệp GEDCOM" onChange={e => pick(e.target.files?.[0])} />
        <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}>Chọn tệp .ged…</Button>
        {fileName && <span className="text-sm text-muted">{fileName}</span>}
      </div>
      {branches.length > 0 && (
        <label className="flex items-center gap-2 text-sm text-ink-soft">Gắn người mới vào nhánh
          <select value={familyId} onChange={e => { setFamilyId(e.target.value); setResult(null) }} className="rounded-lg border border-border bg-surface py-1.5 pl-2 pr-6 text-sm">
            <option value="">Chưa gắn nhánh</option>{branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
      )}
      <div className="flex gap-2">
        <Button type="button" variant="outline" loading={busy === 'check'} disabled={!text} onClick={() => void run(true)}>Kiểm tra lại</Button>
        <Button type="button" loading={busy === 'save'} disabled={!valid || needsConfirm} onClick={() => void run(false)}>Lưu vào cây</Button>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {result && (
        <div className="space-y-2" aria-live="polite">
          <p className="text-sm font-semibold text-ink">
            {errors.length > 0 ? `Có ${errors.length} lỗi — chưa lưu được.` : `Hợp lệ: thêm ${result.summary.people} người, ${result.summary.parents} quan hệ cha/mẹ, ${result.summary.unions} cặp vợ chồng.`}
          </p>
          {(errors.length > 0 || warnings.length > 0) && (
            <ul className="max-h-60 overflow-auto rounded-xl border border-border divide-y divide-border text-sm">
              {[...errors, ...warnings].slice(0, 200).map((i, k) => (
                <li key={k} className="flex items-start gap-2 px-3 py-2"><Badge color={i.level === 'error' ? 'red' : 'yellow'}>{i.line ? `Dòng ${i.line}` : 'Chung'}</Badge><span className="text-ink-soft">{i.message}</span></li>
              ))}
            </ul>
          )}
          {needsConfirm && <ImportConfirmBox source="file" busy={busy === 'save'} onConfirm={() => void run(false, true)} />}
        </div>
      )}
    </div>
  )
}
