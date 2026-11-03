import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAppConfig } from '../../hooks/useAppConfig'
import { familyGroupService, FamilyBranch } from '../../services/familyGroupService'
import { AddRelativeMode, TreeHealth, TreePerson, familyTreeService } from '../../services/familyTreeService'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { toast } from '../../store/useToastStore'
import { SubPageHeader } from '../../components/SubPageHeader'
import { PageLoader } from '../../components/Spinner'
import { EmptyState } from '../../components/EmptyState'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { Icon } from '../../components/Icon'
import { BulkPasteImport } from '../../components/familyTree/BulkPasteImport'
import { GedcomImport } from '../../components/familyTree/GedcomImport'
import { AddRelativeModal } from '../../components/familyTree/AddRelativeModal'

const STEPS = ['Thành viên', 'Nối quan hệ', 'Nhập thêm', 'Rà soát'] as const

/**
 * Trình hướng dẫn dựng cây (TASK-045). Trạng thái nằm trong dữ liệu (không có bản nháp riêng): rời đi rồi quay lại vẫn thấy đúng
 * những gì đã làm; mỗi bước tự cập nhật số liệu từ "sức khoẻ cây".
 */
export default function BuildTreePage() {
  const navigate = useNavigate()
  const cfg = useAppConfig()
  const currentFamily = useFamilyStore(s => s.currentFamily)
  const gid = currentFamily?.family_group_id
  const [step, setStep] = useState(0)
  const [health, setHealth] = useState<TreeHealth | null>(null)
  const [branches, setBranches] = useState<FamilyBranch[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [importKind, setImportKind] = useState<'paste' | 'gedcom'>('paste')
  const [link, setLink] = useState<{ person: TreePerson; mode: AddRelativeMode } | null>(null)

  const refresh = useCallback(async () => {
    if (!gid) return
    try { const r = await familyTreeService.getTreeHealth(gid); setHealth(r.data.data); setError('') }
    catch (e) { setError((e as { response?: { status?: number } })?.response?.status === 403 ? 'Chỉ quản trị mới dùng được trình dựng cây.' : getFriendlyErrorMessage(e, 'Không tải được tình trạng cây')) }
  }, [gid])
  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => { if (gid) familyGroupService.getFamilies(gid, 1, 50).then(r => setBranches(r.data.data.families)).catch(() => {}) }, [gid])

  const bootstrap = async (): Promise<void> => {
    if (!gid) return
    setBusy(true)
    try {
      const r = await familyTreeService.bootstrap(gid)
      toast.success(r.data.data.created ? `Đã đưa ${r.data.data.created} thành viên vào cây` : 'Mọi thành viên đã có trên cây')
      await refresh()
    } catch (e) { toast.error(getFriendlyErrorMessage(e, 'Không tạo được từ danh sách thành viên')) } finally { setBusy(false) }
  }

  const openLink = async (id: string, mode: AddRelativeMode): Promise<void> => {
    if (!gid) return
    try { const p = await familyTreeService.getPerson(gid, id); setLink({ person: p.data.data, mode }) } catch { toast.error('Không mở được người này') }
  }

  if (cfg && !cfg.family_tree) return <EmptyState icon={<Icon name="users" size={36} className="text-primary" />} title="Cây gia đình sắp ra mắt" message="Tính năng này chưa được mở cho dòng họ của bạn." />
  if (!gid) return <EmptyState icon={<Icon name="users" size={36} className="text-primary" />} title="Chưa có dòng họ" message="Hãy tạo hoặc tham gia một gia đình trước." />
  if (error) return <EmptyState icon={<Icon name="users" size={36} className="text-primary" />} title="Chưa dùng được trình dựng cây" message={error} action={<Button onClick={() => navigate('/family-tree')}>Về cây dòng họ</Button>} />
  if (!health) return <PageLoader message="Đang kiểm tra cây…" />

  const connected = health.persons - health.isolated_total

  return (
    <div className="max-w-[960px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-5 animate-fade-in">
      <SubPageHeader backTo="/family-tree" backLabel="Quay lại Cây gia phả" icon="users" title="Xây dựng cây" subtitle={`${health.persons} người trong cây · ${health.isolated_total} người chưa nối với ai`} />

      <ol className="grid grid-cols-4 gap-2" aria-label="Các bước">
        {STEPS.map((s, i) => (
          <li key={s} className="animate-scale-in" style={{ animationDelay: `${i * 50}ms`, opacity: 0 }}>
            <button type="button" aria-current={step === i ? 'step' : undefined} onClick={() => setStep(i)}
              className={`w-full rounded-xl border px-2 py-2 text-xs font-bold transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm ${step === i ? 'bg-primary text-white border-primary' : i < step ? 'bg-primary-light text-primary border-primary/30' : 'bg-surface text-ink-soft border-border'}`}>
              {i + 1}. {s}
            </button>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <Card padding="lg" className="space-y-3">
          <h2 className="text-lg font-bold text-ink">Đưa những người đang dùng ứng dụng vào cây</h2>
          <p className="text-sm text-ink-soft">Mỗi thành viên của dòng họ sẽ có một ô trên cây (tên, ngày sinh, giới tính, ảnh lấy từ hồ sơ của họ) và được liên kết với tài khoản. Chạy lại không tạo trùng.</p>
          <Button loading={busy} onClick={() => void bootstrap()}>Đưa thành viên vào cây</Button>
          <p className="text-sm text-muted">Hiện có {health.persons} người trên cây.</p>
        </Card>
      )}

      {step === 1 && (
        <Card padding="lg" className="space-y-3">
          <h2 className="text-lg font-bold text-ink">Nối quan hệ</h2>
          <p className="text-sm text-ink-soft">Những người dưới đây chưa nối với ai. Chọn “Cha/mẹ” hoặc “Vợ/chồng” để nối với người đã có trong cây (hoặc thêm mới).</p>
          {health.isolated.length === 0 && <p className="text-sm font-semibold text-success">Mọi người đều đã được nối. {connected > 1 ? 'Tuyệt!' : ''}</p>}
          <ul className="space-y-2">
            {health.isolated.map((p, pi) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2 animate-slide-up hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" style={{ animationDelay: `${pi * 40}ms`, opacity: 0 }}>
                <Link to={`/family-tree/people/${p.id}`} className="text-sm font-semibold text-ink hover:text-primary">{p.display_name}</Link>
                <span className="flex gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => void openLink(p.id, 'add-parent')}>+ Cha/Mẹ</Button>
                  <Button size="sm" variant="outline" onClick={() => void openLink(p.id, 'add-spouse')}>+ Vợ/Chồng</Button>
                  <Button size="sm" variant="outline" onClick={() => void openLink(p.id, 'add-child')}>+ Con</Button>
                </span>
              </li>
            ))}
          </ul>
          {health.isolated_total > health.isolated.length && <p className="text-xs text-muted">Còn {health.isolated_total - health.isolated.length} người nữa — nối bớt rồi làm mới để thấy tiếp.</p>}
        </Card>
      )}

      {step === 2 && (
        <Card padding="lg" className="space-y-3">
          <h2 className="text-lg font-bold text-ink">Nhập thêm</h2>
          <div className="inline-flex rounded-xl border border-border bg-surface p-0.5" role="group" aria-label="Cách nhập">
            {([['paste', 'Dán bảng'], ['gedcom', 'Tệp GEDCOM']] as const).map(([k, l]) => (
              <button key={k} type="button" aria-pressed={importKind === k} onClick={() => setImportKind(k)} className={`px-3 py-1.5 text-xs font-semibold rounded-[10px] ${importKind === k ? 'bg-primary text-white' : 'text-ink-soft hover:bg-primary-light'}`}>{l}</button>
            ))}
          </div>
          {importKind === 'paste'
            ? <BulkPasteImport gid={gid} branches={branches.map(b => ({ id: b.id, name: b.name }))} defaultFamilyId={currentFamily?.id} onDone={() => void refresh()} />
            : <GedcomImport gid={gid} branches={branches.map(b => ({ id: b.id, name: b.name }))} defaultFamilyId={currentFamily?.id} onDone={() => void refresh()} />}
        </Card>
      )}

      {step === 3 && (
        <Card padding="lg" className="space-y-4">
          <h2 className="text-lg font-bold text-ink">Rà soát</h2>
          <section className="space-y-1">
            <h3 className="text-sm font-bold text-ink">Cha/mẹ nhỏ tuổi hơn con ({health.age_warnings_total})</h3>
            {health.age_warnings.length === 0 && <p className="text-sm text-muted">Không có.</p>}
            <ul className="text-sm text-ink-soft space-y-1">{health.age_warnings.map((a, ai) => (
              <li key={`${a.child_id}-${a.parent_id}`} className="animate-slide-right" style={{ animationDelay: `${ai * 30}ms`, opacity: 0 }}><Link className="font-semibold text-primary hover:underline" to={`/family-tree/people/${a.child_id}`}>{a.child_name}</Link> — cha/mẹ <strong>{a.parent_name}</strong> chỉ hơn {Math.max(0, a.years)} tuổi</li>
            ))}</ul>
          </section>
          <section className="space-y-1">
            <h3 className="text-sm font-bold text-ink">Có thể bị trùng người ({health.possible_duplicates.length})</h3>
            {health.possible_duplicates.length === 0 && <p className="text-sm text-muted">Không có.</p>}
            <ul className="text-sm text-ink-soft space-y-1">{health.possible_duplicates.map((d, di) => (
              <li key={d.name} className="animate-slide-right" style={{ animationDelay: `${di * 30}ms`, opacity: 0 }}><strong>{d.name}</strong>: {d.people.map((p, i) => <span key={p.id}>{i ? ', ' : ''}<Link className="text-primary hover:underline" to={`/family-tree/people/${p.id}`}>{p.birth_year ?? 'chưa rõ năm sinh'}</Link></span>)}</li>
            ))}</ul>
          </section>
          <div className="flex gap-2"><Button variant="outline" onClick={() => void refresh()}>Làm mới</Button><Button onClick={() => navigate('/family-tree')}>Hoàn tất — xem cây</Button></div>
        </Card>
      )}

      <div className="flex justify-between">
        <Button variant="ghost" disabled={step === 0} onClick={() => setStep(s => Math.max(0, s - 1))}>Quay lại</Button>
        <Button variant="outline" disabled={step === STEPS.length - 1} onClick={() => setStep(s => Math.min(STEPS.length - 1, s + 1))}>Bước tiếp</Button>
      </div>

      {link && (
        <AddRelativeModal open gid={gid} anchor={link.person} mode={link.mode} onClose={() => setLink(null)} onDone={() => void refresh()} onOpenProfile={id => { setLink(null); navigate(`/family-tree/people/${id}`) }} />
      )}
    </div>
  )
}
