import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { useAppConfig } from '../../hooks/useAppConfig'
import { familyGroupService, FamilyBranch } from '../../services/familyGroupService'
import { familyService, FamilyMember } from '../../services/familyService'
import {
  AddRelativeMode, ClaimItem, HistoryItem, ParentKind, PersonEventItem, PersonMemoryItem, RelationTo, Relatives, TreePerson, familyTreeService, lifeSpan, memoryPeopleService,
} from '../../services/familyTreeService'
import { formatViDate } from '../../utils/dateInput'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { toast } from '../../store/useToastStore'
import { PageHeader } from '../../components/PageHeader'
import { PageLoader } from '../../components/Spinner'
import { EmptyState } from '../../components/EmptyState'
import { Avatar } from '../../components/Avatar'
import { Badge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { Icon } from '../../components/Icon'
import { Modal } from '../../components/Modal'
import { ConfirmModal } from '../../components/ConfirmModal'
import { PersonForm } from '../../components/familyTree/PersonForm'
import { AddRelativeModal } from '../../components/familyTree/AddRelativeModal'
import { AddRelativeMenu } from '../../components/familyTree/AddRelativeMenu'

const KIND_LABEL: Record<string, string> = { biological: 'ruột', adopted: 'nuôi', step: 'kế / con riêng' }
const ACTION_LABEL: Record<string, string> = {
  'person.create': 'Tạo hồ sơ', 'person.update': 'Sửa thông tin', 'person.delete': 'Xoá khỏi cây', 'person.restore': 'Khôi phục',
  'person.add-parent': 'Được thêm làm cha/mẹ', 'person.add-child': 'Được thêm làm con', 'person.add-spouse': 'Được thêm làm vợ/chồng', 'person.add-sibling': 'Được thêm làm anh/chị/em',
  'relation.parent.add': 'Nối cha/mẹ', 'relation.parent.remove': 'Gỡ cha/mẹ', 'relation.parent.kind': 'Đổi loại quan hệ cha/mẹ',
  'relation.union.add': 'Nối vợ/chồng', 'relation.union.update': 'Sửa quan hệ vợ/chồng', 'relation.union.remove': 'Gỡ vợ/chồng',
  'claim.create': 'Gửi yêu cầu nhận hồ sơ', 'claim.approve': 'Duyệt nhận hồ sơ', 'claim.reject': 'Từ chối nhận hồ sơ', 'person.link': 'Liên kết tài khoản', 'person.unlink': 'Gỡ liên kết tài khoản',
}

const lunar = (d: number | null, m: number | null, leap: boolean): string | null => (d && m ? `${d}/${m}${leap ? ' nhuận' : ''} âm lịch` : null)

/** Hồ sơ một người trên cây (TASK-044): thông tin, người thân, thêm nhanh, liên kết tài khoản, nhật ký. */
export default function PersonProfilePage() {
  const { pid = '' } = useParams()
  const navigate = useNavigate()
  const isElder = useAuthStore(s => s.user?.role === 'elder')
  const cfg = useAppConfig()
  const currentFamily = useFamilyStore(s => s.currentFamily)
  const gid = currentFamily?.family_group_id

  const [person, setPerson] = useState<TreePerson | null>(null)
  const [rel, setRel] = useState<Relatives | null>(null)
  const [myId, setMyId] = useState<string | null>(null)
  const [myPending, setMyPending] = useState<string[]>([])
  const [claims, setClaims] = useState<ClaimItem[]>([])
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [relation, setRelation] = useState<RelationTo | null>(null)
  const [pMemories, setPMemories] = useState<PersonMemoryItem[]>([])
  const [pEvents, setPEvents] = useState<PersonEventItem[]>([])
  const [branches, setBranches] = useState<FamilyBranch[]>([])
  const [members, setMembers] = useState<FamilyMember[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [deleted, setDeleted] = useState(false)
  const [edit, setEdit] = useState(false)
  const [addMode, setAddMode] = useState<AddRelativeMode | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [removeParent, setRemoveParent] = useState<TreePerson | null>(null)
  const [removeUnion, setRemoveUnion] = useState<string | null>(null)
  const [endUnion, setEndUnion] = useState<{ id: string; name: string } | null>(null)
  const [invite, setInvite] = useState<{ code: string; path: string; family: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!gid || !pid) return
    setLoading(true); setError('')
    try {
      const [p, me] = await Promise.all([familyTreeService.getPerson(gid, pid), familyTreeService.getMyPerson(gid)])
      const isDeleted = !!p.data.data.deleted
      const r = isDeleted
        ? await Promise.resolve({ data: { data: { parents: [], spouses: [], children: [], siblings: [] } } })
        : await familyTreeService.getRelatives(gid, pid)
      setPerson(p.data.data); setRel(r.data.data); setMyId(me.data.data.person_id); setMyPending(me.data.data.pending_claims)
      setDeleted(isDeleted)
      if (currentFamily?.id) {
        memoryPeopleService.getPersonMemories(currentFamily.id, pid).then(x => setPMemories(x.data.data.memories)).catch(() => setPMemories([]))
        memoryPeopleService.getPersonEvents(currentFamily.id, pid).then(x => setPEvents(x.data.data.events)).catch(() => setPEvents([]))
      }
      const canEdit = !!p.data.data.can_edit
      familyTreeService.listClaims(gid).then(c => setClaims(c.data.data.claims.filter(x => x.person_id === pid && x.status === 'pending'))).catch(() => setClaims([]))
      if (canEdit || p.data.data.is_me) familyTreeService.getHistory(gid, pid).then(h => setHistory(h.data.data.history)).catch(() => setHistory([]))
      else setHistory([])
      if (me.data.data.person_id && me.data.data.person_id !== pid) familyTreeService.relationTo(gid, me.data.data.person_id, pid).then(x => setRelation(x.data.data)).catch(() => setRelation(null))
      else setRelation(null)
    } catch (e) {
      const st = (e as { response?: { status?: number } })?.response?.status
      setError(st === 404 ? 'Không tìm thấy người này (có thể đã bị xoá khỏi cây).' : getFriendlyErrorMessage(e, 'Không tải được hồ sơ'))
    } finally { setLoading(false) }
  }, [gid, pid, currentFamily?.id])

  useEffect(() => { void load() }, [load])
  useEffect(() => {
    if (!gid) return
    familyGroupService.getFamilies(gid, 1, 50).then(r => setBranches(r.data.data.families)).catch(() => {})
  }, [gid])
  useEffect(() => {
    if (!currentFamily?.id || !person?.can_edit || person.has_account) return
    familyService.getMembers(currentFamily.id).then(r => setMembers(r.data.data.members)).catch(() => {})
  }, [currentFamily?.id, person?.can_edit, person?.has_account])

  const act = async (fn: () => Promise<unknown>, ok: string): Promise<void> => {
    setBusy(true)
    try { await fn(); toast.success(ok); await load() } catch (e) { toast.error(getFriendlyErrorMessage(e, 'Thao tác không thành công')) } finally { setBusy(false) }
  }

  const branchName = useMemo(() => branches.find(b => b.id === person?.family_id)?.name, [branches, person?.family_id])
  const canEdit = !!person?.can_edit

  if (cfg && !cfg.family_tree) return <EmptyState icon={<Icon name="users" size={36} className="text-primary" />} title="Cây gia đình sắp ra mắt" message="Tính năng này chưa được mở cho dòng họ của bạn." />
  if (!gid) return <EmptyState icon={<Icon name="users" size={36} className="text-primary" />} title="Chưa có dòng họ" message="Hãy tạo hoặc tham gia một gia đình trước." />
  if (loading && !person) return <PageLoader />
  if (error || !person || !rel) {
    return <EmptyState icon={<Icon name="users" size={36} className="text-primary" />} title="Không mở được hồ sơ" message={error || 'Có lỗi xảy ra.'} action={<Button onClick={() => navigate('/family-tree')}>Về cây dòng họ</Button>} />
  }

  const birthLunar = lunar(person.birth_lunar_day, person.birth_lunar_month, person.birth_lunar_is_leap)
  const deathLunar = lunar(person.death_lunar_day, person.death_lunar_month, person.death_lunar_is_leap)
  const kinTerm = relation?.a_calls_b.status === 'ok' ? relation.a_calls_b.term : null
  const kinBack = relation?.b_calls_a.status === 'ok' ? relation.b_calls_a.term : null
  const iHaveNode = !!myId
  const myClaimPending = myPending.includes(person.id)

  const personLink = (p: TreePerson, extra?: string): JSX.Element => (
    <Link to={`/family-tree/people/${p.id}`} className="flex items-center gap-2.5 rounded-xl border border-border bg-surface px-3 py-2 hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 min-w-0">
      <Avatar src={p.avatar_url} name={p.display_name} size="sm" />
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-ink truncate">{p.display_name}</span>
        <span className="block text-xs text-muted truncate">{[lifeSpan(p), extra].filter(Boolean).join(' · ')}</span>
      </span>
    </Link>
  )

  return (
    <div className="page-container max-w-3xl space-y-5 animate-fade-in">
      <PageHeader title={person.display_name} subtitle={lifeSpan(person) || undefined} backTo="/family-tree" backLabel="Cây gia đình" icon={<Icon name="user" size={26} />} />

      {deleted && (
        <div role="status" className="rounded-2xl bg-secondary-light px-4 py-3 text-sm flex items-center justify-between gap-3">
          <span className="font-semibold text-secondary">Người này đã được xoá khỏi cây.</span>
          <span className="flex gap-2">
            <Button size="sm" variant="outline" loading={busy} onClick={() => void act(() => familyTreeService.restorePerson(gid, person.id), 'Đã khôi phục')}>Khôi phục</Button>
            <Button size="sm" variant="ghost" onClick={() => navigate('/family-tree')}>Về cây</Button>
          </span>
        </div>
      )}

      <Card padding="lg" className="space-y-4 animate-slide-up" style={{ animationDelay: '60ms', opacity: 0 }}>
        <div className="flex items-start gap-4">
          <Avatar src={person.avatar_url} name={person.display_name} size="xl" ring={person.is_me} />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {person.is_me && <Badge color="blue">Đây là bạn</Badge>}
              {person.is_deceased && <Badge color="gray">† Đã mất</Badge>}
              {person.has_account && <Badge color="green">Có tài khoản</Badge>}
              {branchName && <Badge color="yellow">{branchName}</Badge>}
              {person.generation !== undefined && <Badge color="purple">Đời {person.generation + 1}</Badge>}
            </div>
            {person.alias_names.length > 0 && <p className="text-sm text-ink-soft">Tên gọi khác: {person.alias_names.join(', ')}</p>}
            {(kinTerm || kinBack) && (
              <p className="text-sm text-ink bg-warm-50 rounded-xl px-3 py-2">
                {kinTerm && <>Bạn gọi người này là <strong>{kinTerm}</strong>. </>}
                {kinBack && <>Người này gọi bạn là <strong>{kinBack}</strong>.</>}
              </p>
            )}
            {relation && !kinTerm && relation.a_calls_b.status === 'insufficient' && <p className="text-xs text-muted">{relation.a_calls_b.explanation}</p>}
          </div>
          <div className="flex flex-col gap-2 flex-shrink-0">
            <Button size="sm" variant="outline" onClick={() => navigate('/family-tree', { state: { focus: person.id } })}>Xem trên cây</Button>
            {(canEdit || person.is_me) && <Button size="sm" onClick={() => setEdit(true)}><Icon name="edit" size={14} /> Sửa</Button>}
          </div>
        </div>

        <dl className="grid grid-cols-[auto,1fr] gap-x-4 gap-y-1.5 text-sm">
          <dt className="text-muted">Giới tính</dt><dd className="text-ink">{person.gender === 'male' ? 'Nam' : person.gender === 'female' ? 'Nữ' : 'Chưa rõ'}</dd>
          {person.birth_date && (<><dt className="text-muted">Ngày sinh</dt><dd className="text-ink">{formatViDate(person.birth_date)}{birthLunar ? ` (${birthLunar})` : ''}</dd></>)}
          {person.is_deceased && (<><dt className="text-muted">Ngày mất</dt><dd className="text-ink">{person.death_date ? formatViDate(person.death_date) : 'chưa rõ'}</dd></>)}
          {deathLunar && person.is_deceased && (<><dt className="text-muted">Ngày giỗ</dt><dd className="font-semibold text-ink">{deathLunar}</dd></>)}
          {person.burial_place && (<><dt className="text-muted">Nơi an táng</dt><dd className="text-ink">{person.burial_place}</dd></>)}
        </dl>
        {person.bio && <p className="text-sm text-ink-soft whitespace-pre-line">{person.bio}</p>}
        {person.redacted && <p className="text-xs text-muted">Một số thông tin của người đang sống được ẩn theo cài đặt riêng tư.</p>}
      </Card>

      {canEdit && (
        <Card padding="md" className="space-y-2">
          <p className="text-sm font-bold text-ink">Thêm người thân nhanh</p>
          <AddRelativeMenu hasParents={rel.parents.length > 0} onPick={setAddMode} />
        </Card>
      )}

      <Card padding="lg" className="space-y-5">
        <section aria-labelledby="rel-parents" className="space-y-2">
          <h2 id="rel-parents" className="text-sm font-bold text-ink">Cha mẹ</h2>
          {rel.parents.length === 0 && <p className="text-sm text-muted">Chưa có thông tin cha mẹ.</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            {rel.parents.map((x, pi) => (
              <div key={x.person.id} className="space-y-1 animate-scale-in" style={{ animationDelay: `${pi * 40}ms`, opacity: 0 }}>
                {personLink(x.person, x.kind !== 'biological' ? KIND_LABEL[x.kind ?? ''] : undefined)}
                {canEdit && (
                  <details className="text-sm">
                    <summary className="cursor-pointer list-none min-h-[44px] inline-flex items-center px-2 font-semibold text-ink-soft hover:text-primary">⋯ Sửa quan hệ</summary>
                    <div className="flex flex-wrap items-center gap-3 pb-2 pl-2">
                      <select aria-label={`Loại quan hệ với ${x.person.display_name}`} value={x.kind ?? 'biological'} disabled={busy}
                        onChange={e => void act(() => familyTreeService.setParentKind(gid, person.id, x.person.id, e.target.value as ParentKind), 'Đã đổi loại quan hệ')}
                        className="min-h-[44px] rounded-lg border border-border bg-surface py-1 pl-2.5 pr-7 text-sm">
                        <option value="biological">Con ruột</option><option value="adopted">Con nuôi</option><option value="step">Con riêng / kế</option>
                      </select>
                      <button type="button" onClick={() => setRemoveParent(x.person)} className="min-h-[44px] px-3 text-danger font-semibold hover:underline">Gỡ quan hệ này</button>
                    </div>
                  </details>
                )}
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="rel-spouses" className="space-y-2">
          <h2 id="rel-spouses" className="text-sm font-bold text-ink">Vợ / chồng</h2>
          {rel.spouses.length === 0 && <p className="text-sm text-muted">Chưa có vợ/chồng trên cây.</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            {rel.spouses.map(x => {
              const u = x.union
              const note = u.end_reason === 'divorce' ? 'đã ly hôn' : u.end_reason === 'death' ? 'đã mất' : u.started_at ? `từ ${formatViDate(u.started_at)}` : undefined
              return (
                <div key={u.id} className="space-y-1">
                  {personLink(x.person, note)}
                  {canEdit && (
                    <details className="text-sm">
                      <summary className="cursor-pointer list-none min-h-[44px] inline-flex items-center px-2 font-semibold text-ink-soft hover:text-primary">⋯ Sửa quan hệ</summary>
                      <div className="flex flex-wrap items-center gap-3 pb-2 pl-2">
                        {!u.end_reason && <button type="button" onClick={() => setEndUnion({ id: u.id, name: x.person.display_name })} className="min-h-[44px] px-3 text-primary font-semibold hover:underline">Đã ly hôn / đã mất</button>}
                        <button type="button" onClick={() => setRemoveUnion(u.id)} className="min-h-[44px] px-3 text-danger font-semibold hover:underline">Gỡ quan hệ này</button>
                      </div>
                    </details>
                  )}
                </div>
              )
            })}
          </div>
        </section>

        <section aria-labelledby="rel-children" className="space-y-2">
          <h2 id="rel-children" className="text-sm font-bold text-ink">Con</h2>
          {rel.children.length === 0 && <p className="text-sm text-muted">Chưa có con trên cây.</p>}
          <div className="grid gap-2 sm:grid-cols-2">{rel.children.map((x, ci) => <div key={x.person.id} className="animate-scale-in" style={{ animationDelay: `${ci * 40}ms`, opacity: 0 }}>{personLink(x.person, x.kind !== 'biological' ? KIND_LABEL[x.kind ?? ''] : undefined)}</div>)}</div>
        </section>

        {rel.siblings.length > 0 && (
          <section aria-labelledby="rel-sibs" className="space-y-2">
            <h2 id="rel-sibs" className="text-sm font-bold text-ink">Anh chị em</h2>
            <div className="grid gap-2 sm:grid-cols-2">{rel.siblings.map((x, si) => <div key={x.person.id} className="animate-scale-in" style={{ animationDelay: `${si * 40}ms`, opacity: 0 }}>{personLink(x.person, x.half ? 'cùng cha/mẹ khác' : undefined)}</div>)}</div>
          </section>
        )}
      </Card>

      {(pEvents.length > 0 || pMemories.length > 0) && (
        <Card padding="lg" className="space-y-4">
          {pEvents.length > 0 && (
            <section aria-labelledby="p-events" className="space-y-2">
              <h2 id="p-events" className="text-sm font-bold text-ink">Sự kiện</h2>
              <ul className="text-sm text-ink-soft space-y-1">
                {pEvents.map((e, ei) => (
                  <li key={e.id} className="flex justify-between gap-3 animate-slide-right" style={{ animationDelay: `${ei * 35}ms`, opacity: 0 }}>
                    {isElder
                      ? <span className="font-semibold text-ink">{e.title}</span>
                      : <Link to={`/calendar/event/${e.id}`} className="font-semibold text-primary hover:underline">{e.title}</Link>}
                    <span className="text-xs text-muted">{e.recurrence === 'lunar_yearly' && e.lunar_day && e.lunar_month ? `${e.lunar_day}/${e.lunar_month}${e.is_leap_month ? ' nhuận' : ''} âm lịch hằng năm` : e.solar_date ? `${formatViDate(e.solar_date.slice(5))} hằng năm`.replace(/^(\d{2})-(\d{2})/, '$2/$1') : ''}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {pMemories.length > 0 && (
            <section aria-labelledby="p-memories" className="space-y-2">
              <div className="flex items-center justify-between"><h2 id="p-memories" className="text-sm font-bold text-ink">Kỷ niệm có {person.display_name}</h2><Link to={`/memories?person=${person.id}`} className="text-xs font-semibold text-primary hover:underline">Xem tất cả</Link></div>
              <ul className="grid gap-2 sm:grid-cols-2">
                {pMemories.slice(0, 6).map((m, mi) => (
                  <li key={m.id} className="animate-scale-in" style={{ animationDelay: `${mi * 40}ms`, opacity: 0 }}><Link to={`/memories/${m.id}`} className="block rounded-xl border border-border bg-surface px-3 py-2 hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200"><span className="block text-sm font-semibold text-ink truncate">{m.title}</span><span className="block text-xs text-muted">{formatViDate(m.event_date)}</span></Link></li>
                ))}
              </ul>
            </section>
          )}
        </Card>
      )}

      <Card padding="lg" className="space-y-3">
        <h2 className="text-sm font-bold text-ink">Tài khoản liên kết</h2>
        {person.has_account && <p className="text-sm text-ink-soft">{person.is_me ? 'Hồ sơ này gắn với tài khoản của bạn.' : 'Người này đã có tài khoản trong dòng họ.'}</p>}
        {person.has_account && canEdit && !person.is_me && (
          <Button size="sm" variant="outline" loading={busy} onClick={() => void act(() => familyTreeService.unlinkUser(gid, person.id), 'Đã gỡ liên kết (hồ sơ vẫn giữ trên cây)')}>Gỡ liên kết tài khoản</Button>
        )}
        {!person.has_account && !person.is_deceased && !iHaveNode && (
          myClaimPending
            ? <p className="text-sm text-muted">Yêu cầu nhận hồ sơ của bạn đang chờ quản trị duyệt.</p>
            : <Button size="sm" loading={busy} onClick={() => void act(() => familyTreeService.claim(gid, person.id), 'Đã gửi yêu cầu. Quản trị sẽ xem và duyệt.')}>Đây là tôi</Button>
        )}
        {!person.has_account && !person.is_deceased && iHaveNode && !person.is_me && <p className="text-xs text-muted">Bạn đã có hồ sơ riêng trên cây nên không nhận thêm hồ sơ khác.</p>}
        {canEdit && claims.length > 0 && (
          <ul className="space-y-2">
            {claims.map(c => (
              <li key={c.id} className="rounded-xl bg-warm-50 px-3 py-2 text-sm flex flex-wrap items-center justify-between gap-2">
                <span><strong>{c.user_name ?? 'Một thành viên'}</strong> xin nhận hồ sơ này{c.message ? `: “${c.message}”` : ''}</span>
                <span className="flex gap-2">
                  <Button size="sm" loading={busy} onClick={() => void act(() => familyTreeService.decideClaim(gid, c.id, true), 'Đã duyệt')}>Duyệt</Button>
                  <Button size="sm" variant="ghost" loading={busy} onClick={() => void act(() => familyTreeService.decideClaim(gid, c.id, false), 'Đã từ chối')}>Từ chối</Button>
                </span>
              </li>
            ))}
          </ul>
        )}
        {canEdit && !person.has_account && !person.is_deceased && (
          <div className="flex flex-wrap items-center gap-2">
            {members.length > 0 && (
              <select aria-label="Liên kết với thành viên" defaultValue="" disabled={busy}
                onChange={e => { const v = e.target.value; if (v) void act(() => familyTreeService.linkUser(gid, person.id, v), 'Đã liên kết tài khoản') }}
                className="rounded-xl border border-border bg-surface py-2 pl-3 pr-8 text-sm max-w-[16rem]">
                <option value="">Liên kết với thành viên…</option>
                {members.map(m => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}
              </select>
            )}
            <Button size="sm" variant="outline" onClick={() => { familyTreeService.getInvite(gid, person.id).then(r => setInvite({ code: r.data.data.invite_code, path: r.data.data.join_path, family: r.data.data.family_name })).catch(e => toast.error(getFriendlyErrorMessage(e, 'Không tạo được lời mời'))) }}>Mời người này</Button>
          </div>
        )}
      </Card>

      {history.length > 0 && (
        <Card padding="lg" className="space-y-2">
          <h2 className="text-sm font-bold text-ink">Nhật ký chỉnh sửa gần đây</h2>
          <ul className="text-sm text-ink-soft space-y-1">
            {history.slice(0, 10).map((h, i) => (
              <li key={i} className="flex justify-between gap-3"><span>{ACTION_LABEL[h.action] ?? h.action}</span><span className="text-xs text-muted">{h.actor_name ?? ''} {h.created_at ? new Date(h.created_at).toLocaleDateString('vi-VN') : ''}</span></li>
            ))}
          </ul>
        </Card>
      )}

      {canEdit && !deleted && (
        <div className="flex justify-end"><Button variant="ghost" size="sm" className="!text-danger" onClick={() => setConfirmDelete(true)}><Icon name="trash" size={14} /> Xoá khỏi cây</Button></div>
      )}

      <PersonForm
        open={edit} gid={gid} person={person} branches={branches.map(b => ({ id: b.id, name: b.name }))} uploadFamilyId={currentFamily?.id}
        onClose={() => setEdit(false)} onSaved={() => void load()}
      />
      {addMode && (
        <AddRelativeModal open gid={gid} anchor={person} mode={addMode} onClose={() => setAddMode(null)} onDone={() => void load()} onOpenProfile={id => { setAddMode(null); navigate(`/family-tree/people/${id}`) }} />
      )}

      <ConfirmModal open={confirmDelete} danger loading={busy} title="Xoá khỏi cây?" confirmLabel="Xoá"
        message={`“${person.display_name}” sẽ biến mất khỏi cây nhưng các quan hệ được giữ lại; bạn có thể khôi phục ngay sau đó. Tài khoản liên kết (nếu có) không bị xoá.`}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => { setBusy(true); familyTreeService.deletePerson(gid, person.id).then(() => { setDeleted(true); setConfirmDelete(false) }).catch(e => toast.error(getFriendlyErrorMessage(e, 'Không xoá được'))).finally(() => setBusy(false)) }} />
      <ConfirmModal open={!!removeParent} loading={busy} title="Gỡ quan hệ cha/mẹ?" confirmLabel="Gỡ quan hệ"
        message={`Chỉ gỡ mối nối giữa “${person.display_name}” và “${removeParent?.display_name ?? ''}”; không xoá ai khỏi cây.`}
        onCancel={() => setRemoveParent(null)}
        onConfirm={() => { const p = removeParent; setRemoveParent(null); if (p) void act(() => familyTreeService.removeParentEdge(gid, person.id, p.id), 'Đã gỡ quan hệ') }} />
      <ConfirmModal open={!!removeUnion} loading={busy} title="Gỡ quan hệ vợ/chồng?" confirmLabel="Gỡ"
        message="Chỉ gỡ mối nối vợ/chồng; không xoá ai khỏi cây. Muốn ghi nhận ly hôn hoặc người đã mất, hãy chọn “Đã ly hôn / đã mất” thay vì gỡ."
        onCancel={() => setRemoveUnion(null)}
        onConfirm={() => { const id = removeUnion; setRemoveUnion(null); if (id) void act(() => familyTreeService.removeUnion(gid, id), 'Đã gỡ quan hệ') }} />
      <EndUnionModal open={!!endUnion} name={endUnion?.name ?? ''} onClose={() => setEndUnion(null)}
        onSubmit={(date, reason) => { const u = endUnion; setEndUnion(null); if (u) void act(() => familyTreeService.updateUnion(gid, u.id, { ended_at: date || null, end_reason: reason }), 'Đã ghi nhận') }} />
      <Modal open={!!invite} onClose={() => setInvite(null)} title="Mời người này tham gia" size="sm">
        {invite && (
          <div className="space-y-3 text-sm">
            <p>Gửi mã hoặc đường dẫn này để họ vào gia đình “{invite.family}”. Sau khi họ vào, hãy liên kết tài khoản với hồ sơ này.</p>
            <p className="text-3xl font-extrabold tracking-[0.2em] text-center">{invite.code}</p>
            <Button className="w-full" variant="outline" onClick={() => { void navigator.clipboard?.writeText(`${window.location.origin}${invite.path}`); toast.success('Đã chép đường dẫn') }}>Chép đường dẫn mời</Button>
          </div>
        )}
      </Modal>
    </div>
  )
}

function EndUnionModal({ open, name, onClose, onSubmit }: { open: boolean; name: string; onClose: () => void; onSubmit: (date: string, reason: 'divorce' | 'death') => void }) {
  const [date, setDate] = useState('')
  const [reason, setReason] = useState<'divorce' | 'death'>('divorce')
  useEffect(() => { if (open) { setDate(''); setReason('divorce') } }, [open])
  return (
    <Modal open={open} onClose={onClose} title={`Kết thúc quan hệ với ${name}`} size="sm">
      <div className="space-y-3">
        <fieldset className="flex gap-2">
          {([['divorce', 'Ly hôn'], ['death', 'Một người đã mất']] as const).map(([v, l]) => (
            <button key={v} type="button" aria-pressed={reason === v} onClick={() => setReason(v)}
              className={`flex-1 rounded-xl border px-3 py-2 text-sm font-semibold ${reason === v ? 'bg-primary text-white border-primary' : 'bg-surface border-border text-ink-soft'}`}>{l}</button>
          ))}
        </fieldset>
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-ink-soft">Ngày (nếu nhớ)</span>
          <input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm" />
        </label>
        <div className="flex justify-end gap-2.5"><Button variant="ghost" onClick={onClose}>Huỷ</Button><Button onClick={() => onSubmit(date, reason)}>Lưu</Button></div>
      </div>
    </Modal>
  )
}
