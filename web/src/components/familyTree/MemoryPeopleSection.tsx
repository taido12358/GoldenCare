import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../Button'
import { Avatar } from '../Avatar'
import { PersonPicker } from './PersonPicker'
import { memoryPeopleService, PersonBrief } from '../../services/familyTreeService'
import { useAppConfig } from '../../hooks/useAppConfig'
import { toast } from '../../store/useToastStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'

interface Props { familyId: string; groupId?: string; memoryId: string; canEdit: boolean }

/** "Có mặt trong kỷ niệm": thẻ người (bấm sang hồ sơ) + gắn/bỏ người khi có quyền sửa. Chỉ hiện khi cây dòng họ đã mở. */
export function MemoryPeopleSection({ familyId, groupId, memoryId, canEdit }: Props) {
  const cfg = useAppConfig()
  const [people, setPeople] = useState<PersonBrief[]>([])
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<PersonBrief[]>([])
  const [saving, setSaving] = useState(false)

  const load = useCallback(() => {
    memoryPeopleService.getMemoryPersons(familyId, memoryId).then(r => setPeople(r.data.data.people)).catch(() => setPeople([]))
  }, [familyId, memoryId])
  useEffect(() => { if (cfg?.family_tree) load() }, [cfg?.family_tree, load])

  if (!cfg?.family_tree || !groupId) return null
  if (people.length === 0 && !canEdit) return null

  const save = async (): Promise<void> => {
    setSaving(true)
    try { await memoryPeopleService.setMemoryPersons(familyId, memoryId, draft.map(p => p.id)); toast.success('Đã lưu người có mặt'); setEditing(false); load() }
    catch (e) { toast.error(getFriendlyErrorMessage(e, 'Không lưu được. Chỉ gắn được người trong cùng dòng họ.')) } finally { setSaving(false) }
  }

  return (
    <section aria-label="Người có mặt trong kỷ niệm" className="space-y-2 animate-slide-up" style={{ opacity: 0 }}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-ink">Có mặt trong kỷ niệm</h2>
        {canEdit && !editing && <button type="button" onClick={() => { setDraft(people); setEditing(true) }} className="text-xs font-semibold text-primary hover:underline">{people.length ? 'Sửa' : 'Gắn người'}</button>}
      </div>
      {!editing && (
        <ul className="flex flex-wrap gap-2">
          {people.map((p, i) => (
            <li key={p.id} className="animate-scale-in" style={{ animationDelay: `${i * 40}ms`, opacity: 0 }}>
              <Link to={`/family-tree/people/${p.id}`} className="inline-flex items-center gap-2 rounded-full border border-border bg-surface pl-1 pr-3 py-1 text-sm font-semibold text-ink hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-sm transition-all duration-150">
                <Avatar src={p.avatar_url} name={p.display_name} size="xs" />{p.is_deceased ? '† ' : ''}{p.display_name}
              </Link>
            </li>
          ))}
          {people.length === 0 && <li className="text-sm text-muted">Chưa gắn ai.</li>}
        </ul>
      )}
      {editing && (
        <div className="space-y-3 rounded-2xl border border-border bg-surface p-3">
          <PersonPicker gid={groupId} value={draft} onChange={setDraft} label="Chọn người trong cây" />
          <div className="flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Huỷ</Button><Button size="sm" loading={saving} onClick={() => void save()}>Lưu</Button></div>
        </div>
      )}
    </section>
  )
}
