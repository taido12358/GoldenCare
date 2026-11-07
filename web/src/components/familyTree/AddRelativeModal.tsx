import { useEffect, useState } from 'react'
import { Modal } from '../Modal'
import { Button } from '../Button'
import { Input } from '../Input'
import { AddRelativeMode, ParentKind, TreePerson, TreeConflict, familyTreeService, parseConflict, lifeSpan } from '../../services/familyTreeService'
import { composeDisplayName } from '../../utils/personForm'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { toast } from '../../store/useToastStore'

interface AddRelativeModalProps {
  open: boolean
  gid: string
  anchor: TreePerson
  mode: AddRelativeMode
  onClose: () => void
  onDone: (newId: string) => void
  onOpenProfile?: (personId: string) => void
}

export const RELATIVE_LABEL: Record<AddRelativeMode, string> = {
  'add-parent': 'Cha / Mẹ',
  'add-child': 'Con',
  'add-spouse': 'Vợ / Chồng',
  'add-sibling': 'Anh / Chị / Em',
}

export function defaultGender(mode: AddRelativeMode, anchorGender: string): 'male' | 'female' | 'unknown' {
  if (mode === 'add-spouse') return anchorGender === 'male' ? 'female' : anchorGender === 'female' ? 'male' : 'unknown'
  return 'unknown'
}

export function defaultFamilyName(mode: AddRelativeMode, anchor: Pick<TreePerson, 'family_name' | 'gender'>): string {
  if (mode === 'add-sibling') return anchor.family_name
  if (mode === 'add-child') return anchor.gender === 'male' ? anchor.family_name : ''
  return ''
}

function splitName(full: string): { family: string; given: string } {
  const t = full.trim().replace(/\s+/g, ' ').split(' ').filter(Boolean)
  if (t.length === 0) return { family: '', given: '' }
  if (t.length === 1) return { family: '', given: t[0] }
  return { family: t[0], given: t.slice(1).join(' ') }
}

/**
 * Thêm người thân — đơn giản nhất có thể: Tên + Giới tính + Năm sinh (tuỳ chọn).
 * Nối với người đã có trong cây qua nút "Chọn người đã có" ở phía dưới.
 */
export function AddRelativeModal({ open, gid, anchor, mode, onClose, onDone, onOpenProfile }: AddRelativeModalProps) {
  const [name, setName] = useState('')
  const [gender, setGender] = useState<'male' | 'female' | 'unknown'>('unknown')
  const [born, setBorn] = useState('')
  const [deceased, setDeceased] = useState(false)
  const [died, setDied] = useState('')
  const [kind, setKind] = useState<ParentKind>('biological')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState<TreeConflict | null>(null)
  const [dupWarning, setDupWarning] = useState<TreePerson[]>([])
  const [dupOk, setDupOk] = useState(false)

  // Chế độ chọn người đã có
  const [pickExisting, setPickExisting] = useState(false)
  const [q, setQ] = useState('')
  const [found, setFound] = useState<TreePerson[]>([])
  const [picked, setPicked] = useState<TreePerson | null>(null)
  const canExisting = mode !== 'add-sibling'

  const reset = (): void => {
    const fam = defaultFamilyName(mode, anchor)
    setName(fam ? `${fam} ` : '')
    setGender(defaultGender(mode, anchor.gender))
    setBorn(''); setDeceased(false); setDied('')
    setKind('biological'); setError(''); setConflict(null); setDupWarning([]); setDupOk(false)
    setPickExisting(false); setQ(''); setFound([]); setPicked(null)
  }

  useEffect(() => {
    if (!open) return
    reset(); setBusy(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, anchor])

  // Tìm kiếm người đã có
  useEffect(() => {
    if (!pickExisting || q.trim().length < 2) { setFound([]); return }
    let alive = true
    const t = setTimeout(() => {
      familyTreeService.searchPersons(gid, q.trim(), 8)
        .then(r => { if (alive) setFound(r.data.data.persons.filter(p => p.id !== anchor.id)) })
        .catch(() => { if (alive) setFound([]) })
    }, 250)
    return () => { alive = false; clearTimeout(t) }
  }, [pickExisting, q, gid, anchor.id])

  const year = (v: string): string | null => (/^\d{4}$/.test(v.trim()) ? v.trim() : null)

  const buildPerson = (): Record<string, unknown> | null => {
    const { family, given } = splitName(name)
    const display = composeDisplayName(family, given)
    if (!display) { setError('Nhập tên người này nhé'); return null }
    if (born.trim() && !year(born)) { setError('Năm sinh gồm 4 chữ số, ví dụ 1950'); return null }
    if (deceased && died.trim() && !year(died)) { setError('Năm mất gồm 4 chữ số'); return null }
    const p: Record<string, unknown> = { family_name: family, given_name: given, display_name: display, gender }
    if (year(born)) p.birth_date = year(born)
    if (deceased) { p.is_deceased = true; if (year(died)) p.death_date = year(died) }
    return p
  }

  const sendExisting = async (force: boolean): Promise<void> => {
    if (!picked) { setError('Chọn một người trong danh sách'); return }
    setBusy(true); setError('')
    try {
      if (mode === 'add-parent') await familyTreeService.addParentEdge(gid, anchor.id, { parent_id: picked.id, kind, force })
      else if (mode === 'add-child') await familyTreeService.addParentEdge(gid, picked.id, { parent_id: anchor.id, kind, force })
      else await familyTreeService.addUnion(gid, anchor.id, { partner_id: picked.id, force })
      toast.success(`Đã nối với ${picked.display_name}`)
      onDone(picked.id); onClose()
    } catch (e) {
      const c = parseConflict(e)
      if (c) setConflict(c); else setError(getFriendlyErrorMessage(e, 'Không nối được hai người này'))
    } finally { setBusy(false) }
  }

  const send = async (force: boolean): Promise<void> => {
    if (pickExisting) { await sendExisting(force); return }
    const person = buildPerson(); if (!person) return
    setBusy(true); setError('')
    try {
      const r = await familyTreeService.addRelative(gid, anchor.id, mode, { person, kind: (mode === 'add-parent' || mode === 'add-child') ? kind : undefined, force })
      toast.success(`Đã thêm ${String(person.display_name)}`)
      onDone(r.data.data.id); onClose()
    } catch (e) {
      const c = parseConflict(e)
      if (c) setConflict(c); else setError(getFriendlyErrorMessage(e, 'Không thêm được người này'))
    } finally { setBusy(false) }
  }

  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setConflict(null)
    if (pickExisting) { await sendExisting(false); return }
    const person = buildPerson(); if (!person) return
    // Kiểm tra trùng (chỉ một lần; nếu đã xác nhận thì bỏ qua)
    if (!dupOk) {
      setBusy(true)
      try {
        const r = await familyTreeService.searchPersons(gid, String(person.display_name), 5)
        const by = year(born)
        const near = r.data.data.persons.filter(p => {
          if (p.display_name.toLowerCase() !== String(person.display_name).toLowerCase()) return false
          const py = p.birth_date?.slice(0, 4)
          return !by || !py || Math.abs(Number(py) - Number(by)) <= 3
        })
        if (near.length) { setDupWarning(near); setBusy(false); return }
      } catch { /* không kiểm được trùng thì vẫn cho tạo */ } finally { setBusy(false) }
    }
    await send(false)
  }

  const anchorShort = anchor.display_name.split(' ').slice(-1)[0]
  const parentMode = mode === 'add-parent'
  const needsKind = mode === 'add-parent' || mode === 'add-child'
  const sel = 'w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:ring-4 focus:ring-primary/10 focus:border-primary'

  return (
    <Modal open={open} onClose={onClose} title={`Thêm ${RELATIVE_LABEL[mode].toLowerCase()} của ${anchorShort}`} size="sm">
      <form onSubmit={e => void submit(e)} className="space-y-4">

        {/* ── Chế độ người đã có ────────────────────────────────── */}
        {pickExisting ? (
          <div className="space-y-2">
            <Input label="Tìm theo tên" value={q} onChange={e => { setQ(e.target.value); setPicked(null) }} placeholder="Gõ ít nhất 2 chữ…" autoFocus />
            {picked && <p className="text-sm font-semibold text-primary">Đã chọn: {picked.display_name} <span className="text-ink-soft font-normal">{lifeSpan(picked)}</span></p>}
            {q.trim().length >= 2 && (
              <ul className="max-h-44 overflow-auto rounded-xl border border-border divide-y divide-border">
                {found.length === 0 && <li className="px-3 py-2 text-sm text-ink-soft">Không tìm thấy</li>}
                {found.map(p => (
                  <li key={p.id}>
                    <button type="button" onClick={() => setPicked(p)} className={`w-full text-left px-3 py-2.5 text-sm hover:bg-primary-light transition-colors ${picked?.id === p.id ? 'bg-primary-light' : ''}`}>
                      <span className="font-semibold text-ink">{p.display_name}</span> <span className="text-ink-soft">{lifeSpan(p)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {needsKind && (
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-ink-soft ml-0.5">Quan hệ</span>
                <select value={kind} onChange={e => setKind(e.target.value as ParentKind)} className={sel}>
                  <option value="biological">Ruột</option>
                  <option value="adopted">Con nuôi</option>
                  <option value="step">Con riêng / kế</option>
                </select>
              </label>
            )}
            <button type="button" onClick={() => { setPickExisting(false); setConflict(null); setError('') }} className="text-sm font-semibold text-primary py-1">← Tạo người mới</button>
          </div>

        ) : (
          /* ── Chế độ tạo mới ───────────────────────────────────── */
          <>
            <Input
              id="add-relative-name"
              label="Họ và tên"
              value={name}
              onChange={e => { setName(e.target.value); setError('') }}
              maxLength={160}
              placeholder="Ví dụ: Nguyễn Văn An"
              autoFocus
              enterKeyHint="done"
            />

            <fieldset className="space-y-1.5">
              <legend className="text-sm font-semibold text-ink-soft ml-0.5">{parentMode ? 'Là cha hay mẹ?' : 'Giới tính'}</legend>
              <div className="flex gap-2">
                {([['male', parentMode ? 'Cha' : 'Nam'], ['female', parentMode ? 'Mẹ' : 'Nữ'], ['unknown', 'Chưa rõ']] as const).map(([v, l]) => (
                  <button key={v} type="button" aria-pressed={gender === v} onClick={() => setGender(v)}
                    className={`flex-1 min-h-[40px] rounded-xl border px-2 py-1.5 text-sm font-semibold transition-colors ${gender === v ? 'bg-primary text-white border-primary' : 'bg-surface border-border text-ink-soft hover:bg-primary-light'}`}>
                    {l}
                  </button>
                ))}
              </div>
            </fieldset>

            {/* Năm sinh — hiển thị luôn, không ẩn */}
            <div className="grid grid-cols-2 gap-3 items-end">
              <Input label="Năm sinh" inputMode="numeric" maxLength={4} value={born} onChange={e => { setBorn(e.target.value.replace(/\D/g, '')); setError('') }} placeholder="1950" />
              <label className="flex items-center gap-2 pb-3 text-sm font-semibold text-ink-soft">
                <input type="checkbox" checked={deceased} onChange={e => setDeceased(e.target.checked)} className="w-4 h-4 accent-primary" />
                Đã mất
              </label>
            </div>
            {deceased && (
              <Input label="Năm mất" inputMode="numeric" maxLength={4} value={died} onChange={e => { setDied(e.target.value.replace(/\D/g, '')); setError('') }} placeholder="2005" />
            )}

            {needsKind && (
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-ink-soft ml-0.5">Quan hệ</span>
                <select value={kind} onChange={e => setKind(e.target.value as ParentKind)} className={sel}>
                  <option value="biological">Ruột</option>
                  <option value="adopted">Con nuôi</option>
                  <option value="step">Con riêng / kế</option>
                </select>
              </label>
            )}
          </>
        )}

        {/* ── Cảnh báo trùng tên ──────────────────────────────────── */}
        {dupWarning.length > 0 && (
          <div role="alert" className="rounded-2xl border border-secondary/40 bg-secondary-light p-3 text-sm space-y-2">
            <p className="font-semibold text-secondary">Có thể đã có người này trong cây:</p>
            <ul className="space-y-1">
              {dupWarning.map(d => (
                <li key={d.id} className="flex items-center justify-between gap-2">
                  <span className="text-ink">{d.display_name} <span className="text-ink-soft">{lifeSpan(d)}</span></span>
                  {onOpenProfile && <button type="button" onClick={() => onOpenProfile(d.id)} className="text-primary font-semibold text-xs underline flex-shrink-0">Xem</button>}
                </li>
              ))}
            </ul>
            <Button type="button" size="sm" variant="outline" onClick={() => { setDupOk(true); setDupWarning([]); void send(false) }}>Không trùng — vẫn tạo</Button>
          </div>
        )}

        {/* ── Xung đột quan hệ ──────────────────────────────────────── */}
        {conflict && (
          <div role="alert" className="rounded-2xl border border-danger/30 bg-danger-light p-3 text-sm space-y-2">
            {conflict.conflicts.map(c => <p key={c.code} className="text-danger font-medium">{c.message}</p>)}
            {conflict.needsConfirmation
              ? <Button type="button" size="sm" variant="danger" loading={busy} onClick={() => void send(true)}>Vẫn lưu</Button>
              : <p className="text-xs text-ink-soft">Quan hệ này không thể lưu — kiểm tra lại.</p>}
          </div>
        )}

        {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}

        <div className="flex flex-wrap justify-between items-center gap-2 pt-1">
          {/* Nối với người đã có — link phụ bên trái */}
          {canExisting && !pickExisting && (
            <button type="button" onClick={() => { setPickExisting(true); setConflict(null); setError('') }} className="text-sm font-semibold text-primary py-1">
              Chọn người đã có →
            </button>
          )}
          {!canExisting && <span />}

          <div className="flex gap-2.5">
            <Button type="button" variant="ghost" onClick={onClose}>Huỷ</Button>
            <Button type="submit" loading={busy && dupWarning.length === 0 && !conflict}>Thêm</Button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
