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
  /** gọi sau khi tạo xong (id người mới) */
  onDone: (newId: string) => void
  onOpenProfile?: (personId: string) => void
}

export const RELATIVE_LABEL: Record<AddRelativeMode, string> = { 'add-parent': 'Cha / Mẹ', 'add-child': 'Con', 'add-spouse': 'Vợ / Chồng', 'add-sibling': 'Anh / Chị / Em' }

const field = 'w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:ring-4 focus:ring-primary/10 focus:border-primary'

/** Gợi ý giới tính theo vai: vợ/chồng → ngược giới người gốc; cha/mẹ, con, anh chị em → để người dùng chọn. */
export function defaultGender(mode: AddRelativeMode, anchorGender: string): 'male' | 'female' | 'unknown' {
  if (mode === 'add-spouse') return anchorGender === 'male' ? 'female' : anchorGender === 'female' ? 'male' : 'unknown'
  return 'unknown'
}
/** Điền sẵn họ: con và anh chị em theo họ của người gốc nếu là nam (họ cha); vợ/chồng, cha/mẹ để trống. */
export function defaultFamilyName(mode: AddRelativeMode, anchor: Pick<TreePerson, 'family_name' | 'gender'>): string {
  if (mode === 'add-sibling') return anchor.family_name
  if (mode === 'add-child') return anchor.gender === 'male' ? anchor.family_name : ''
  return ''
}

/** Thêm nhanh người thân từ một người trên cây: tên, giới tính, năm sinh/mất; cảnh báo trùng + xác nhận khi quan hệ bất thường. */
export function AddRelativeModal({ open, gid, anchor, mode, onClose, onDone, onOpenProfile }: AddRelativeModalProps) {
  const [family, setFamily] = useState('')
  const [given, setGiven] = useState('')
  const [gender, setGender] = useState<'male' | 'female' | 'unknown'>('unknown')
  const [born, setBorn] = useState('')
  const [deceased, setDeceased] = useState(false)
  const [died, setDied] = useState('')
  const [kind, setKind] = useState<ParentKind>('biological')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [dups, setDups] = useState<TreePerson[]>([])
  const [dupOk, setDupOk] = useState(false)
  const [conflict, setConflict] = useState<TreeConflict | null>(null)
  // Nối với người ĐÃ CÓ trong cây (vd. sau khi tạo cây từ danh sách thành viên, các thành viên chưa nối với nhau)
  const [source, setSource] = useState<'new' | 'existing'>('new')
  const [q, setQ] = useState('')
  const [found, setFound] = useState<TreePerson[]>([])
  const [picked, setPicked] = useState<TreePerson | null>(null)
  const canExisting = mode !== 'add-sibling'

  useEffect(() => {
    if (!open) return
    setFamily(defaultFamilyName(mode, anchor)); setGiven(''); setGender(defaultGender(mode, anchor.gender)); setBorn(''); setDeceased(false); setDied('')
    setKind('biological'); setBusy(false); setError(''); setDups([]); setDupOk(false); setConflict(null)
    setSource('new'); setQ(''); setFound([]); setPicked(null)
  }, [open, mode, anchor])

  useEffect(() => {
    if (source !== 'existing' || q.trim().length < 2) { setFound([]); return }
    let alive = true
    const t = setTimeout(() => {
      familyTreeService.searchPersons(gid, q.trim(), 8).then(r => { if (alive) setFound(r.data.data.persons.filter(p => p.id !== anchor.id)) }).catch(() => { if (alive) setFound([]) })
    }, 250)
    return () => { alive = false; clearTimeout(t) }
  }, [source, q, gid, anchor.id])

  const year = (v: string): string | null => (/^\d{4}$/.test(v.trim()) ? v.trim() : null)

  const buildPerson = (): Record<string, unknown> | null => {
    const name = composeDisplayName(family, given)
    if (!name) { setError('Hãy nhập tên'); return null }
    if (born.trim() && !year(born)) { setError('Năm sinh gồm 4 chữ số, ví dụ 1950'); return null }
    if (deceased && died.trim() && !year(died)) { setError('Năm mất gồm 4 chữ số'); return null }
    const p: Record<string, unknown> = { family_name: family.trim(), given_name: given.trim(), display_name: name, gender }
    if (year(born)) p.birth_date = year(born)
    if (deceased) { p.is_deceased = true; if (year(died)) p.death_date = year(died) }
    return p
  }

  const sendExisting = async (force: boolean): Promise<void> => {
    if (!picked) { setError('Hãy chọn một người trong danh sách'); return }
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
    if (source === 'existing') { await sendExisting(force); return }
    const person = buildPerson(); if (!person) return
    setBusy(true); setError('')
    try {
      const r = await familyTreeService.addRelative(gid, anchor.id, mode, { person, kind: mode === 'add-parent' || mode === 'add-child' ? kind : undefined, force })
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
    if (source === 'existing') { await sendExisting(false); return }
    const person = buildPerson(); if (!person) return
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
        if (near.length) { setDups(near); setBusy(false); return }
      } catch { /* không kiểm được trùng thì vẫn cho tạo */ }
      setBusy(false)
    }
    await send(false)
  }

  return (
    <Modal open={open} onClose={onClose} title={`Thêm ${RELATIVE_LABEL[mode].toLowerCase()} của ${anchor.display_name}`} size="md">
      <form onSubmit={e => void submit(e)} className="space-y-3.5">
        {canExisting && (
          <div className="inline-flex rounded-xl border border-border bg-surface p-0.5" role="group" aria-label="Cách thêm">
            {([['new', 'Tạo người mới'], ['existing', 'Chọn người đã có trong cây']] as const).map(([v, l]) => (
              <button key={v} type="button" aria-pressed={source === v} onClick={() => { setSource(v); setConflict(null); setError('') }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-[10px] ${source === v ? 'bg-primary text-white' : 'text-ink-soft hover:bg-primary-light'}`}>{l}</button>
            ))}
          </div>
        )}
        {source === 'existing' ? (
          <div className="space-y-2">
            <Input label="Tìm theo tên" value={q} onChange={e => { setQ(e.target.value); setPicked(null) }} placeholder="Gõ ít nhất 2 chữ…" autoFocus />
            {picked && <p className="text-sm font-semibold text-primary">Đã chọn: {picked.display_name} <span className="text-muted font-normal">{lifeSpan(picked)}</span></p>}
            <ul className="max-h-48 overflow-auto rounded-xl border border-border divide-y divide-border">
              {q.trim().length >= 2 && found.length === 0 && <li className="px-3 py-2 text-sm text-muted">Không có người nào khớp</li>}
              {found.map(p => (
                <li key={p.id}><button type="button" onClick={() => setPicked(p)} className={`w-full text-left px-3 py-2 text-sm hover:bg-primary-light ${picked?.id === p.id ? 'bg-primary-light' : ''}`}>
                  <span className="font-semibold text-ink">{p.display_name}</span> <span className="text-muted">{lifeSpan(p)}</span></button></li>
              ))}
            </ul>
          </div>
        ) : (<>
        <div className="grid grid-cols-2 gap-3">
          <Input label="Họ" value={family} onChange={e => setFamily(e.target.value)} maxLength={60} />
          <Input label="Tên đệm và tên" value={given} onChange={e => setGiven(e.target.value)} maxLength={100} autoFocus />
        </div>
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-semibold text-ink-soft ml-0.5">{mode === 'add-parent' ? 'Là cha hay mẹ?' : 'Giới tính'}</legend>
          <div className="flex gap-2">
            {([['male', mode === 'add-parent' ? 'Cha' : 'Nam'], ['female', mode === 'add-parent' ? 'Mẹ' : 'Nữ'], ['unknown', 'Chưa rõ']] as const).map(([v, l]) => (
              <button key={v} type="button" aria-pressed={gender === v} onClick={() => setGender(v)}
                className={`flex-1 rounded-xl border px-3 py-2 text-sm font-semibold ${gender === v ? 'bg-primary text-white border-primary' : 'bg-surface border-border text-ink-soft hover:bg-primary-light'}`}>{l}</button>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <Input label="Năm sinh" inputMode="numeric" maxLength={4} value={born} onChange={e => setBorn(e.target.value.replace(/\D/g, ''))} placeholder="1950" />
          <label className="flex items-end gap-2 pb-3 text-sm font-semibold text-ink-soft"><input type="checkbox" checked={deceased} onChange={e => setDeceased(e.target.checked)} /> Đã mất</label>
        </div>
        {deceased && <Input label="Năm mất" inputMode="numeric" maxLength={4} value={died} onChange={e => setDied(e.target.value.replace(/\D/g, ''))} placeholder="2005" />}
        </>)}
        {(mode === 'add-parent' || mode === 'add-child') && (
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-ink-soft ml-0.5">Quan hệ</span>
            <select value={kind} onChange={e => setKind(e.target.value as ParentKind)} className={field}>
              <option value="biological">Ruột</option><option value="adopted">Con nuôi</option><option value="step">Con riêng / kế</option>
            </select>
          </label>
        )}

        {dups.length > 0 && (
          <div role="alert" className="rounded-2xl border border-secondary/40 bg-secondary-light p-3 text-sm space-y-2">
            <p className="font-semibold text-secondary">Có thể đã có người này trong cây:</p>
            <ul className="space-y-1">
              {dups.map(d => (
                <li key={d.id} className="flex items-center justify-between gap-2">
                  <span>{d.display_name} <span className="text-muted">{lifeSpan(d)}</span></span>
                  {onOpenProfile && <button type="button" onClick={() => onOpenProfile(d.id)} className="text-primary font-semibold underline">Xem hồ sơ</button>}
                </li>
              ))}
            </ul>
            <Button type="button" size="sm" variant="outline" onClick={() => { setDupOk(true); setDups([]); void send(false) }}>Không trùng — vẫn tạo mới</Button>
          </div>
        )}

        {conflict && (
          <div role="alert" className="rounded-2xl border border-danger/30 bg-danger-light p-3 text-sm space-y-2">
            {conflict.conflicts.map(c => <p key={c.code} className="text-danger font-medium">{c.message}</p>)}
            {conflict.needsConfirmation
              ? <Button type="button" size="sm" variant="danger" loading={busy} onClick={() => void send(true)}>Vẫn lưu</Button>
              : <p className="text-xs text-ink-soft">Quan hệ này không thể lưu. Hãy kiểm tra lại người được chọn.</p>}
          </div>
        )}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-2.5 pt-1">
          <Button type="button" variant="ghost" onClick={onClose}>Huỷ</Button>
          <Button type="submit" loading={busy && dups.length === 0 && !conflict}>Thêm</Button>
        </div>
      </form>
    </Modal>
  )
}
