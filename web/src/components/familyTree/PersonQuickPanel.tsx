import { useEffect, useState } from 'react'
import { Avatar } from '../Avatar'
import { Badge } from '../Badge'
import { Button } from '../Button'
import { Spinner } from '../Spinner'
import { KinshipResult, RelationTo, TreePerson, familyTreeService, lifeSpan } from '../../services/familyTreeService'

interface PersonQuickPanelProps {
  gid: string
  person: TreePerson
  myPersonId: string | null
  branchName?: string
  onFocus: (personId: string) => void
  onClose: () => void
}

const lunarText = (d: number | null, m: number | null, leap: boolean): string | null => (d && m ? `${d}/${m}${leap ? ' nhuận' : ''} âm lịch` : null)

function relationLine(who: 'Bạn' | 'Người này', k: KinshipResult, other: string): string | null {
  if (k.status === 'ok' && k.term) return `${who} gọi ${other} là “${k.term}”`
  if (k.status === 'insufficient') return null
  return null
}

/** Ngăn thông tin nhanh khi chọn một người trên cây (hồ sơ đầy đủ ở TASK-044). */
export function PersonQuickPanel({ gid, person, myPersonId, branchName, onFocus, onClose }: PersonQuickPanelProps) {
  const [rel, setRel] = useState<RelationTo | null>(null)
  const [relBusy, setRelBusy] = useState(false)

  useEffect(() => {
    setRel(null)
    if (!myPersonId || myPersonId === person.id) return
    let alive = true
    setRelBusy(true)
    familyTreeService.relationTo(gid, myPersonId, person.id)
      .then(r => { if (alive) setRel(r.data.data) })
      .catch(() => { /* không có xưng hô cũng không sao */ })
      .finally(() => { if (alive) setRelBusy(false) })
    return () => { alive = false }
  }, [gid, myPersonId, person.id])

  const birthLunar = lunarText(person.birth_lunar_day, person.birth_lunar_month, person.birth_lunar_is_leap)
  const deathLunar = lunarText(person.death_lunar_day, person.death_lunar_month, person.death_lunar_is_leap)
  const mine = rel ? relationLine('Bạn', rel.a_calls_b, person.display_name) : null
  const theirs = rel ? relationLine('Người này', rel.b_calls_a, 'bạn') : null

  return (
    <aside aria-label={`Thông tin ${person.display_name}`} className="bg-surface border border-border rounded-2xl shadow-card p-4 space-y-3">
      <div className="flex items-start gap-3">
        <Avatar src={person.avatar_url} name={person.display_name} size="xl" ring={person.is_me} />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold text-ink leading-tight">{person.display_name}</h2>
          {person.alias_names.length > 0 && <p className="text-xs text-muted">Tên gọi khác: {person.alias_names.join(', ')}</p>}
          <div className="mt-1 flex flex-wrap gap-1.5">
            {person.is_me && <Badge color="blue">Bạn</Badge>}
            {person.is_deceased && <Badge color="gray">† Đã mất</Badge>}
            {person.has_account && <Badge color="green">Có tài khoản</Badge>}
            {branchName && <Badge color="yellow">{branchName}</Badge>}
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label="Đóng" className="text-ink-faint hover:text-ink text-xl leading-none px-1">×</button>
      </div>

      <dl className="text-sm grid grid-cols-[auto,1fr] gap-x-3 gap-y-1">
        {lifeSpan(person) && (<><dt className="text-muted">Năm</dt><dd className="font-medium text-ink">{lifeSpan(person)}</dd></>)}
        {person.birth_date && person.birth_date.length > 4 && (<><dt className="text-muted">Ngày sinh</dt><dd className="text-ink">{person.birth_date}{birthLunar ? ` (${birthLunar})` : ''}</dd></>)}
        {person.death_date && (<><dt className="text-muted">Ngày mất</dt><dd className="text-ink">{person.death_date}{deathLunar ? ` (${deathLunar})` : ''}</dd></>)}
        {deathLunar && person.is_deceased && (<><dt className="text-muted">Ngày giỗ</dt><dd className="font-medium text-ink">{deathLunar}</dd></>)}
        {person.burial_place && (<><dt className="text-muted">Nơi an táng</dt><dd className="text-ink">{person.burial_place}</dd></>)}
      </dl>

      {person.bio && <p className="text-sm text-ink-soft whitespace-pre-line line-clamp-6">{person.bio}</p>}
      {person.redacted && <p className="text-xs text-muted">Một số thông tin của người đang sống được ẩn theo cài đặt riêng tư của dòng họ.</p>}

      {myPersonId && myPersonId !== person.id && (
        <div className="rounded-xl bg-warm-50 px-3 py-2 text-sm" aria-live="polite">
          {relBusy && <span className="inline-flex items-center gap-2 text-muted"><Spinner className="w-4 h-4" /> Đang xác định cách gọi…</span>}
          {!relBusy && rel && (mine || theirs) && (
            <div className="space-y-0.5 text-ink">
              {mine && <p>{mine}</p>}
              {theirs && <p>{theirs}</p>}
            </div>
          )}
          {!relBusy && rel && !mine && !theirs && (
            <p className="text-muted">{rel.a_calls_b.status === 'insufficient' ? rel.a_calls_b.explanation : 'Chưa xác định được cách gọi giữa hai người.'}</p>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => onFocus(person.id)}>Tập trung vào người này</Button>
      </div>
    </aside>
  )
}
