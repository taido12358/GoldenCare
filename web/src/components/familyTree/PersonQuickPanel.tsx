import { useEffect, useState } from 'react'
import { Avatar } from '../Avatar'
import { Badge } from '../Badge'
import { Button } from '../Button'
import { Spinner } from '../Spinner'
import { AddRelativeMode, KinshipResult, RelationTo, TreePerson, familyTreeService, lifeSpan } from '../../services/familyTreeService'
import { AddRelativeMenu } from './AddRelativeMenu'

interface PersonQuickPanelProps {
  gid: string
  person: TreePerson
  myPersonId: string | null
  branchName?: string
  onFocus: (personId: string) => void
  onClose: () => void
  /** mở hồ sơ đầy đủ */
  onOpenProfile?: (personId: string) => void
  /** có cha/mẹ trên cây? (để bật nút thêm anh/chị/em) */
  hasParents?: boolean
  /** quyền sửa đã biết (do trang cha tra một lần); bỏ trống thì tự hỏi máy chủ */
  canEdit?: boolean
  /** bấm một nút thêm người thân (hộp thoại do trang cha mở) */
  onAdd?: (mode: AddRelativeMode) => void
  /** dạng gọn (ngăn kéo thu nhỏ trên điện thoại): chỉ tên + nút chính */
  compact?: boolean
  /** đổi giá trị này (vd. dữ liệu cây vừa tải lại) để làm mới xưng hô */
  version?: unknown
}

const lunarText = (d: number | null, m: number | null, leap: boolean): string | null => (d && m ? `${d}/${m}${leap ? ' nhuận' : ''} âm lịch` : null)

function relationLine(who: 'Bạn' | 'Người này', k: KinshipResult, other: string): string | null {
  if (k.status === 'ok' && k.term) return `${who} gọi ${other} là “${k.term}”`
  if (k.status === 'insufficient') return null
  return null
}

/** Ngăn thông tin nhanh khi chọn một người trên cây (hồ sơ đầy đủ ở TASK-044). */
export function PersonQuickPanel({ gid, person, myPersonId, branchName, onFocus, onClose, onOpenProfile, hasParents = false, canEdit: canEditExt, onAdd, compact = false, version }: PersonQuickPanelProps) {
  const [rel, setRel] = useState<RelationTo | null>(null)
  const [relBusy, setRelBusy] = useState(false)
  const [canEditFetched, setCanEditFetched] = useState(false)
  const canEdit = canEditExt ?? canEditFetched

  // Quyền sửa do server quyết định (chỉ dùng để ẩn/hiện nút).
  useEffect(() => {
    if (canEditExt !== undefined) return
    setCanEditFetched(false)
    if (gid === 'dev') return
    let alive = true
    familyTreeService.getPerson(gid, person.id).then(r => { if (alive) setCanEditFetched(!!r.data.data.can_edit) }).catch(() => {})
    return () => { alive = false }
  }, [gid, person.id, canEditExt])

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
  }, [gid, myPersonId, person.id, version])

  const birthLunar = lunarText(person.birth_lunar_day, person.birth_lunar_month, person.birth_lunar_is_leap)
  const deathLunar = lunarText(person.death_lunar_day, person.death_lunar_month, person.death_lunar_is_leap)
  const mine = rel ? relationLine('Bạn', rel.a_calls_b, person.display_name) : null
  const theirs = rel ? relationLine('Người này', rel.b_calls_a, 'bạn') : null

  return (
    <aside aria-label={`Thông tin ${person.display_name}`} className="bg-surface border border-border rounded-2xl shadow-card p-4 space-y-3 animate-scale-in" style={{ opacity: 0 }}>
      <div className="flex items-start gap-3">
        <Avatar src={person.avatar_url} name={person.display_name} size="xl" ring={person.is_me} />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold text-ink leading-tight animate-slide-down" style={{ animationDelay: '40ms', opacity: 0 }}>{person.display_name}</h2>
          {person.alias_names.length > 0 && <p className="text-xs text-muted">Tên gọi khác: {person.alias_names.join(', ')}</p>}
          <div className="mt-1 flex flex-wrap gap-1.5">
            {person.is_me && <Badge color="blue">Bạn</Badge>}
            {person.is_deceased && <Badge color="gray">† Đã mất</Badge>}
            {person.has_account && <Badge color="green">Có tài khoản</Badge>}
            {branchName && <Badge color="yellow">{branchName}</Badge>}
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label="Đóng" className="w-11 h-11 -mr-2 -mt-1 rounded-full text-ink-faint hover:text-ink hover:bg-warm-100 hover:scale-105 text-2xl leading-none flex items-center justify-center flex-shrink-0 transition-all duration-200">×</button>
      </div>

      {!compact && <dl className="text-sm grid grid-cols-[auto,1fr] gap-x-3 gap-y-1">
        {lifeSpan(person) && (<><dt className="text-muted">Năm</dt><dd className="font-medium text-ink">{lifeSpan(person)}</dd></>)}
        {person.birth_date && person.birth_date.length > 4 && (<><dt className="text-muted">Ngày sinh</dt><dd className="text-ink">{person.birth_date}{birthLunar ? ` (${birthLunar})` : ''}</dd></>)}
        {person.death_date && (<><dt className="text-muted">Ngày mất</dt><dd className="text-ink">{person.death_date}{deathLunar ? ` (${deathLunar})` : ''}</dd></>)}
        {deathLunar && person.is_deceased && (<><dt className="text-muted">Ngày giỗ</dt><dd className="font-medium text-ink">{deathLunar}</dd></>)}
        {person.burial_place && (<><dt className="text-muted">Nơi an táng</dt><dd className="text-ink">{person.burial_place}</dd></>)}
      </dl>}

      {!compact && person.bio && <p className="text-sm text-ink-soft whitespace-pre-line line-clamp-6">{person.bio}</p>}
      {!compact && person.redacted && <p className="text-xs text-muted">Một số thông tin của người đang sống được ẩn theo cài đặt riêng tư của gia đình.</p>}

      {!compact && myPersonId && myPersonId !== person.id && (
        <div className="rounded-xl bg-warm-50 px-3.5 py-3 text-[15px] leading-relaxed" aria-live="polite">
          {relBusy && <span className="inline-flex items-center gap-2 text-muted"><Spinner className="w-4 h-4" /> Đang tìm cách gọi nhau…</span>}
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

      <div className="flex flex-wrap gap-2 animate-slide-up" style={{ animationDelay: '80ms', opacity: 0 }}>
        {onOpenProfile && <Button onClick={() => onOpenProfile(person.id)}>Xem hồ sơ</Button>}
        <Button variant="outline" onClick={() => onFocus(person.id)}>Xem quanh người này</Button>
      </div>
      {!compact && canEdit && onAdd && (
        <div className="space-y-1.5">
          <p className="text-sm font-semibold text-ink-soft">Thêm người thân của {person.display_name.split(' ').slice(-1)[0]}</p>
          <AddRelativeMenu hasParents={hasParents} onPick={onAdd} />
        </div>
      )}
    </aside>
  )
}
