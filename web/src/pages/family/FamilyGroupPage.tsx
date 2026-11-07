import { useAppConfig } from '../../hooks/useAppConfig'
import { FamilySwitchList, useMyFamilies } from '../../components/FamilySwitcher'
import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import axios from 'axios'
import { familyGroupService, FamilyGroup, FamilyBranch } from '../../services/familyGroupService'
import { familyService, type FamilyMember } from '../../services/familyService'
import { healthService, type TodayData } from '../../services/healthService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { Avatar } from '../../components/Avatar'
import { Skeleton } from '../../components/Skeleton'
import { StateEmpty, StateError } from '../../components/StateBlocks'
import { Icon } from '../../components/Icon'
import { ConfirmModal } from '../../components/ConfirmModal'
import { PairQr } from '../../components/PairQr'
import { toast } from '../../store/useToastStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { PLANS } from '../../config/constants'

const GROUP_ROLE_LABELS: Record<string, string> = {
  group_admin: 'Trưởng họ',
  group_elder: 'Người thân lớn tuổi (dòng họ)',
  group_member: 'Thành viên dòng họ',
}

const PAGE_SIZE = 20
const card = 'bg-surface border border-border rounded-4xl p-5 md:p-6'

/** "Dòng họ Nguyễn" giữ nguyên; "Nguyễn Đăng" → "Dòng họ Nguyễn Đăng" (không lặp chữ "Dòng họ"). */
function groupTitle(name: string): string {
  return /^\s*dòng họ\b/i.test(name) ? name : `Dòng họ ${name}`
}

function joinUrl(code: string): string {
  return `https://goldenmemories.vn/join-family?code=${code}`
}

/** Mã mời: QR + mã + Sao chép + Chia sẻ (dùng chung cho mã gia đình và mã dòng họ). */
function InviteCode({ code, qrLabel, shareTitle, stacked = false, children }: { code: string; qrLabel: string; shareTitle: string; stacked?: boolean; children?: React.ReactNode }) {
  return (
    <div className={`flex flex-col gap-5 ${stacked ? '' : 'sm:flex-row sm:items-center'}`}>
      <div className={`p-3 bg-white rounded-2xl border border-border self-center flex-shrink-0 ${stacked ? '' : 'sm:self-auto'}`}>
        <PairQr value={joinUrl(code)} size={148} label={qrLabel} />
      </div>
      <div className="flex flex-col gap-3 min-w-0">
        {children}
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-2xl font-bold tracking-[0.25em] uppercase text-ink bg-warm-50 rounded-2xl px-4 py-2">{code}</span>
          <button type="button" onClick={() => { void navigator.clipboard.writeText(code); toast.success('Đã sao chép mã mời') }} className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full bg-primary text-on-primary text-sm font-extrabold hover:bg-primary-dark btn-3d [--lip:rgb(var(--color-primary-lip))]">
            <Icon name="copy" size={16} /> Sao chép
          </button>
          {typeof navigator.share === 'function' && (
            <button type="button" onClick={() => navigator.share({ title: shareTitle, text: `Mã tham gia: ${code}`, url: joinUrl(code) }).catch(() => {})} className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full border border-border text-sm font-bold text-ink-soft hover:bg-warm-50 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
              <Icon name="share" size={16} /> Chia sẻ
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/** Thiết kế `09 · Gia đình & Gia phả` → "Gia đình — Nhà mình | Dòng họ". Không trộn family_id (nhà mình) với family_group_id (dòng họ). */
export default function FamilyGroupPage() {
  const appConfig = useAppConfig()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { currentFamily } = useFamilyStore()
  const isElder = useAuthStore(s => s.user?.role === 'elder')
  const tab = params.get('tab') === 'group' ? 'group' : 'home'
  const [members, setMembers] = useState<FamilyMember[] | null>(null)
  const switcher = useMyFamilies(!isElder)

  // Ông bà không có màn Gia đình (ràng buộc i, ii) — điều hướng của ông bà chỉ 3 mục ở Trang chủ Ông bà.
  if (isElder) return <Navigate to="/elder-home" replace />
  if (!currentFamily) return <Navigate to="/create-family" replace />

  const elderCount = members?.filter(m => m.role === 'elder').length ?? 0

  return (
    <div className="max-w-[1376px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6 animate-fade-in">
      <Link to="/join-family" className="flex items-center gap-2.5 rounded-[14px] bg-surface border border-border px-4 py-3 text-[15px] font-bold text-ink hover:bg-warm-50 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
        <Icon name="link" size={20} className="text-primary-dark flex-shrink-0" />
        <span className="flex-1">Tham gia gia đình khác</span>
        <Icon name="chevron-right" size={18} className="text-ink-soft" />
      </Link>

      {/* Ở nhiều nhà (mỗi nhà một dòng họ): chọn nhà đang xem — cả app chuyển theo. */}
      {switcher.options && switcher.options.length > 1 && (
        <section aria-labelledby="fg-switch" className="rounded-3xl border border-border bg-surface p-4 md:p-5 space-y-3">
          <h2 id="fg-switch" className="text-sm font-extrabold text-ink flex items-center gap-2"><Icon name="refresh" size={18} className="text-primary-dark" /> Chuyển gia đình · {switcher.options.length} nhà</h2>
          <FamilySwitchList options={switcher.options} currentId={switcher.currentId} onPick={switcher.switchFamily} />
        </section>
      )}

      <section className="bg-figma-gradient text-on-primary rounded-4xl px-6 md:px-8 py-6 flex flex-col md:flex-row md:items-center gap-4">
        <span className="hidden sm:inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-surface/20 flex-shrink-0"><Icon name="users" size={28} /></span>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-extrabold tracking-[0.12em] opacity-90">GIA ĐÌNH</p>
          <h1 className="font-display text-[26px] md:text-[32px] font-extrabold leading-tight break-words">{currentFamily.name}</h1>
          {members && (
            <p className="text-sm font-semibold opacity-90">{members.length} thành viên{elderCount > 0 ? ` · ${elderCount} ông bà` : ''}</p>
          )}
        </div>
        {appConfig?.family_tree && (
          <button type="button" onClick={() => navigate('/family-tree')} className="self-start md:self-auto inline-flex items-center gap-2 min-h-[44px] px-5 rounded-full bg-surface text-primary-dark text-sm font-extrabold hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
            <Icon name="share" size={18} /> Mở cây gia phả
          </button>
        )}
      </section>

      <div role="tablist" aria-label="Gia đình" className="inline-flex rounded-2xl bg-warm-100 p-1">
        {([['home', 'Nhà mình'], ['group', 'Dòng họ']] as const).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setParams(id === 'group' ? { tab: 'group' } : {}, { replace: true })}
            className={`min-h-[44px] px-5 rounded-xl text-sm font-extrabold transition-colors ${tab === id ? 'bg-surface text-primary-dark shadow-sm' : 'text-ink-soft hover:text-ink'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'home' ? <HomeTab onMembers={setMembers} /> : <GroupTab />}
    </div>
  )
}

// ───────────────────────── Nhà mình ─────────────────────────

function HomeTab({ onMembers }: { onMembers: (m: FamilyMember[]) => void }) {
  const navigate = useNavigate()
  const { currentFamily, setCurrentFamily, setMembers } = useFamilyStore()
  const me = useAuthStore(s => s.user)
  const [members, setList] = useState<FamilyMember[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [pendingLeave, setPendingLeave] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const fid = currentFamily?.id

  const load = useCallback(() => {
    if (!fid) return
    setLoading(true)
    familyService.getMembers(fid)
      .then(r => { const list = r.data.data.members; setList(list); setMembers(list); onMembers(list); setError(false) })
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [fid, setMembers, onMembers])

  useEffect(() => { load() }, [load])

  const doLeave = async () => {
    if (!currentFamily || leaving) return
    setLeaving(true)
    try {
      await familyService.leaveFamily(currentFamily.id)
      // Xóa ngay sau khi rời thành công — tránh getMyFamilies lỗi mạng khiến currentFamily
      // vẫn trỏ tới gia đình cũ dẫn đến mọi API call 403 mà không có redirect nào xảy ra.
      setCurrentFamily(null)
      let redirectTo = '/create-family'
      try {
        const res = await familyService.getMyFamilies()
        const remaining = res.data.data.families
        if (remaining.length > 0) {
          setCurrentFamily(remaining[0])
          redirectTo = '/family-group'
        }
      } catch {
        // Lỗi mạng khi kiểm tra gia đình còn lại — đã xóa ở trên, về /create-family
      }
      toast.success('Đã rời gia đình thành công')
      navigate(redirectTo)
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Không thể rời gia đình, vui lòng thử lại.'))
    } finally {
      setLeaving(false)
      setPendingLeave(false)
    }
  }

  if (!currentFamily) return null
  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-5" aria-busy="true">
        <div className="space-y-5"><Skeleton className="h-72 w-full !rounded-4xl" /><Skeleton className="h-56 w-full !rounded-4xl" /></div>
        <Skeleton className="h-64 w-full !rounded-4xl" />
      </div>
    )
  }
  if (error) return <StateError title="Chưa tải được thành viên" onRetry={load} />

  const elders = members.filter(m => m.role === 'elder')
  const roleTag = (m: FamilyMember) => m.role === 'elder'
    ? <span className="px-2.5 py-0.5 rounded-full bg-secondary-light text-secondary-dark text-[11px] font-bold">Ông bà</span>
    : m.role === 'admin'
      ? <span className="px-2.5 py-0.5 rounded-full bg-primary-light text-primary-dark text-[11px] font-bold">Quản trị</span>
      : null

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start">
      <div className="space-y-5 min-w-0">
        <section className={card} aria-labelledby="fg-members">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-3">
            <h2 id="fg-members" className="font-display text-lg font-extrabold text-ink">Thành viên trong nhà <span className="text-ink-soft font-bold">· {members.length}</span></h2>
            {currentFamily.my_role === 'admin' && (
              <Link to="/family-group/add-elder" className="inline-flex items-center gap-1 text-[13px] font-extrabold text-primary-dark hover:underline whitespace-nowrap"><Icon name="user-plus" size={16} /> Thêm ông bà</Link>
            )}
          </div>
          {members.length <= 1 ? (
            <StateEmpty icon="users" title="Nhà mình mới có bạn" message="Gửi mã mời bên dưới cho con cháu, anh chị em để cùng vào gia đình." className="!border-0 !py-6" />
          ) : null}
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {members.map((m, i) => (
              <li key={m.id} className="animate-slide-up" style={{ animationDelay: `${i * 35}ms`, opacity: 0 }}>
                <Link to={`/family-group/members/${m.user_id}`} className="flex items-center gap-3 rounded-2.5xl bg-warm-50 px-3 py-3 hover:bg-warm-100 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
                  <Avatar src={m.avatar_url} name={m.name} size="md" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-extrabold text-ink truncate">{m.name}{m.user_id === me?.id && <span className="text-ink-soft font-bold"> (bạn)</span>}</span>
                  </span>
                  {roleTag(m)}
                  <Icon name="chevron-right" size={18} className="text-ink-soft flex-shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {currentFamily.invite_code && currentFamily.my_role === 'admin' && (
          <section className={card} aria-labelledby="fg-invite">
            <h2 id="fg-invite" className="font-display text-lg font-extrabold text-ink mb-4 flex items-center gap-2"><Icon name="user-plus" size={20} className="text-primary-dark" /> Mời người thân vào nhà</h2>
            <InviteCode code={currentFamily.invite_code} qrLabel={`Mã QR tham gia gia đình ${currentFamily.name}`} shareTitle="Tham gia gia đình">
              <p className="text-sm text-ink-soft leading-relaxed">Gửi mã này cho con, cháu, anh chị em để cùng xem ảnh, lịch và gửi lời chúc trong <span className="font-semibold text-ink">{currentFamily.name}</span>.</p>
            </InviteCode>
          </section>
        )}
      </div>

      <div className="space-y-5 md:space-y-0 md:grid md:grid-cols-2 md:gap-5 md:items-start lg:block lg:space-y-5 min-w-0">
        <EldersTodayCard elders={elders} familyId={currentFamily.id} />
        <section className={card} aria-labelledby="fg-leave">
          <h2 id="fg-leave" className="font-sans text-base font-extrabold text-ink">Rời gia đình này</h2>
          <p className="text-sm text-ink-soft mt-1 mb-3">Dữ liệu gia đình không bị xoá. Bạn có thể tham gia lại bằng mã mời bất kỳ lúc nào.</p>
          <button type="button" onClick={() => setPendingLeave(true)} className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full border border-border text-sm font-bold text-ink-soft hover:bg-danger-light hover:text-danger hover:border-danger/30 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
            <Icon name="logout" size={16} /> Rời gia đình
          </button>
        </section>
      </div>

      <ConfirmModal
        open={pendingLeave}
        title="Rời gia đình này"
        message={`Bạn sẽ rời "${currentFamily.name}". Dữ liệu gia đình không bị xoá, bạn có thể tham gia lại bằng mã mời bất kỳ lúc nào.`}
        confirmLabel="Rời gia đình"
        danger
        loading={leaving}
        onConfirm={doLeave}
        onCancel={() => setPendingLeave(false)}
      />
    </div>
  )
}

/** "Ông bà hôm nay": tóm tắt 1 dòng mỗi ông bà; 403 HEALTH_SHARING_OFF là trạng thái bình thường, không phải lỗi. */
function EldersTodayCard({ elders, familyId }: { elders: FamilyMember[]; familyId: string }) {
  const [today, setToday] = useState<Record<string, TodayData | 'off' | 'failed'>>({})

  useEffect(() => {
    let alive = true
    for (const e of elders) {
      healthService.getToday(familyId, e.user_id)
        .then(r => { if (alive) setToday(t => ({ ...t, [e.user_id]: r.data.data })) })
        .catch(err => {
          const off = axios.isAxiosError(err) && err.response?.status === 403 && (err.response.data as { code?: string } | undefined)?.code === 'HEALTH_SHARING_OFF'
          if (alive) setToday(t => ({ ...t, [e.user_id]: off ? 'off' : 'failed' }))
        })
    }
    return () => { alive = false }
  }, [elders, familyId])

  return (
    <section className={card} aria-labelledby="fg-elders">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 id="fg-elders" className="font-display text-lg font-extrabold text-ink">Ông bà hôm nay</h2>
        {elders.length > 0 && <Link to="/health?tab=elders" className="inline-flex items-center gap-0.5 text-[13px] font-extrabold text-primary-dark hover:underline">Chi tiết <Icon name="chevron-right" size={16} /></Link>}
      </div>
      {elders.length === 0 ? (
        <p className="rounded-2.5xl bg-warm-50 px-4 py-4 text-sm text-ink-soft">Nhà mình chưa có ông bà trên ứng dụng.</p>
      ) : (
        <ul className="space-y-2">
          {elders.map((e, i) => {
            const t = today[e.user_id]
            const line = t === undefined ? 'Đang tải…'
              : t === 'off' ? 'Chưa bật chia sẻ sức khoẻ'
                : t === 'failed' ? 'Chưa tải được'
                  : t.medications.total === 0 ? `Uống nước ${t.water.ml.toLocaleString('vi-VN')}/${t.water.goal_ml.toLocaleString('vi-VN')} ml`
                    : `Thuốc ${t.medications.taken}/${t.medications.total} liều · nước ${t.water.ml.toLocaleString('vi-VN')} ml`
            const warn = t !== undefined && t !== 'off' && t !== 'failed' && t.medications.missed > 0
            return (
              <li key={e.id} className="animate-slide-up" style={{ animationDelay: `${i * 40}ms`, opacity: 0 }}>
                <Link to={`/family-group/members/${e.user_id}`} className="flex items-center gap-3 rounded-2.5xl bg-warm-50 px-3 py-3 hover:bg-warm-100 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
                  <Avatar src={e.avatar_url} name={e.name} size="md" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-extrabold text-ink truncate">{e.name}</span>
                    <span className={`block text-xs font-semibold ${warn ? 'text-danger' : 'text-ink-soft'}`}>{line}{warn ? ' · có liều đã lỡ' : ''}</span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

// ───────────────────────── Dòng họ ─────────────────────────

function GroupTab() {
  const navigate = useNavigate()
  const { currentFamily, setCurrentFamily } = useFamilyStore()
  const [group, setGroup] = useState<FamilyGroup | null>(null)
  const [groupRole, setGroupRole] = useState<string | null>(null)
  const [familyCount, setFamilyCount] = useState(0)
  const [memberCount, setMemberCount] = useState(0)
  const [branches, setBranches] = useState<FamilyBranch[]>([])
  const [branchesError, setBranchesError] = useState(false)
  const [branchesReload, setBranchesReload] = useState(0)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [noGroup, setNoGroup] = useState(false)
  const [creatingGroup, setCreatingGroup] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')
  const [createGroupError, setCreateGroupError] = useState('')
  const gid = currentFamily?.family_group_id

  const fetchGroup = useCallback((groupId: string) => {
    setError(false)
    familyGroupService.getDetail(groupId).then(r => {
      setGroup(r.data.data.family_group)
      setGroupRole(r.data.data.group_role)
      setFamilyCount(r.data.data.family_count)
      setMemberCount(r.data.data.member_count)
    }).catch(() => setError(true)).finally(() => setLoading(false))
  }, [])

  const init = useCallback(() => {
    if (!currentFamily) { setLoading(false); return }
    setLoading(true)
    if (currentFamily.family_group_id) { fetchGroup(currentFamily.family_group_id); return }
    familyService.getDetail(currentFamily.id)
      .then(r => {
        setCurrentFamily({ ...currentFamily, ...r.data.data.family })
        if (r.data.data.family.family_group_id) fetchGroup(r.data.data.family.family_group_id)
        else { setNoGroup(true); setLoading(false) }
      })
      .catch(() => { setError(true); setLoading(false) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gid, fetchGroup])

  useEffect(() => { init() }, [init])

  useEffect(() => {
    if (!gid || !group) return
    familyGroupService.getFamilies(gid, page, PAGE_SIZE, search || undefined).then(r => {
      setBranches(r.data.data.families)
      setTotal(r.data.data.pagination.total)
      setBranchesError(false)
    }).catch(() => setBranchesError(true))
  }, [gid, group, page, search, branchesReload])

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentFamily || !newGroupName.trim()) return
    setCreatingGroup(true)
    setCreateGroupError('')
    try {
      const res = await familyGroupService.create(newGroupName.trim())
      setCurrentFamily({ ...currentFamily, family_group_id: res.data.data.family_group.id })
      setNoGroup(false)
      fetchGroup(res.data.data.family_group.id)
    } catch (err) {
      setCreateGroupError(getFriendlyErrorMessage(err, 'Không thể tạo dòng họ, vui lòng thử lại.'))
    } finally {
      setCreatingGroup(false)
    }
  }

  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-5" aria-busy="true">
        <Skeleton className="h-80 w-full !rounded-4xl" /><Skeleton className="h-72 w-full !rounded-4xl" />
      </div>
    )
  }

  // Thiết kế: trạng thái "Chưa có dòng họ" — 2 thẻ.
  if (noGroup) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <section className="rounded-4xl bg-primary-light p-6 md:p-7 space-y-4" aria-labelledby="ng-create">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-surface text-primary-dark"><Icon name="users" size={24} /></span>
          <div>
            <h2 id="ng-create" className="font-display text-[22px] font-extrabold text-ink">Nhà mình chưa thuộc dòng họ nào</h2>
            <p className="text-sm text-ink-soft mt-1">Tạo dòng họ để nối nhiều gia đình nhỏ vào một cây gia phả chung. Bạn sẽ là Trưởng họ và mời các nhà khác bằng mã.</p>
          </div>
          <form onSubmit={handleCreateGroup} className="space-y-3">
            <Input label="Tên dòng họ" placeholder="Dòng họ Nguyễn" value={newGroupName} onChange={e => setNewGroupName(e.target.value)} maxLength={100} error={createGroupError} className="!bg-surface" />
            <Button type="submit" loading={creatingGroup} disabled={!newGroupName.trim()}><Icon name="plus" size={18} /> Tạo dòng họ mới</Button>
          </form>
        </section>
        <section className={`${card} space-y-4`} aria-labelledby="ng-join">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-warm-100 text-ink-soft"><Icon name="link" size={24} /></span>
          <div>
            <h2 id="ng-join" className="font-display text-[22px] font-extrabold text-ink">Tôi có mã dòng họ</h2>
            <p className="text-sm text-ink-soft mt-1">Nhập mã do Trưởng họ gửi để đưa nhà mình vào dòng họ.</p>
          </div>
          <Button variant="outline" onClick={() => navigate('/join-family')}>Nhập mã tham gia</Button>
        </section>
      </div>
    )
  }

  if (error || !group) return <StateError title="Chưa tải được thông tin dòng họ" onRetry={init} />

  const isGroupAdmin = groupRole === 'group_admin'
  // Dùng plan của nhánh gia đình hiện tại (currentFamily) thay vì group.subscription_plan — group
  // plan thường không được đồng bộ khi nhánh nâng cấp, dẫn đến hiển thị lệch với trang chủ.
  const planId = (currentFamily?.subscription_plan ?? 'free') as keyof typeof PLANS
  const planLabel = PLANS[planId]?.label ?? null
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start">
      <section className={`${card} space-y-4 min-w-0`} aria-labelledby="g-branches">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 id="g-branches" className="font-display text-lg font-extrabold text-ink">Các nhánh gia đình <span className="text-ink-soft font-bold">· {familyCount}</span></h2>
          {isGroupAdmin && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => navigate('/family-group/stats')}><Icon name="chart-bar" size={16} /> Thống kê dòng họ</Button>
              <Button size="sm" onClick={() => navigate('/family-group/create-branch')}><Icon name="plus" size={16} /> Thêm nhánh</Button>
            </div>
          )}
        </div>
        <Input placeholder="Tìm nhánh theo tên…" aria-label="Tìm nhánh" value={search} onChange={e => { setPage(1); setSearch(e.target.value) }} leftIcon={<Icon name="search" size={18} />} />
        {branchesError ? (
          <StateError title="Chưa tải được danh sách nhánh" onRetry={() => setBranchesReload(n => n + 1)} className="!border-0" />
        ) : branches.length === 0 ? (
          <p className="rounded-2.5xl bg-warm-50 px-4 py-6 text-center text-sm text-ink-soft">{search ? 'Không có nhánh nào khớp tìm kiếm.' : 'Dòng họ chưa có nhánh nào khác.'}</p>
        ) : (
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {branches.map((f, i) => {
              const mine = f.id === currentFamily?.id
              return (
                <li key={f.id} className={`rounded-2.5xl px-4 py-4 animate-scale-in transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm ${mine ? 'bg-primary-light border-2 border-primary/40' : 'bg-warm-50 hover:bg-warm-100'}`} style={{ animationDelay: `${i * 40}ms`, opacity: 0 }}>
                  <p className="font-extrabold text-ink truncate">{f.name}{mine && <span className="ml-2 px-2 py-0.5 rounded-full bg-primary text-on-primary text-[11px] font-bold align-middle">Nhà mình</span>}</p>
                  <p className="text-xs font-semibold text-ink-soft mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>{f.member_count} thành viên</span><span>· {f.elder_count} ông bà</span><span>· {f.memory_count} kỷ niệm</span><span>· {f.event_count} sự kiện</span>
                  </p>
                </li>
              )
            })}
          </ul>
        )}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Trước</Button>
            <span className="text-sm font-semibold text-ink-soft">Trang {page}/{totalPages}</span>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Sau</Button>
          </div>
        )}
      </section>

      <div className="space-y-5 md:space-y-0 md:grid md:grid-cols-2 md:gap-5 md:items-start lg:block lg:space-y-5 min-w-0">
        <section className={`${card} space-y-3`} aria-labelledby="g-info">
          <h2 id="g-info" className="font-display text-[22px] font-extrabold text-ink break-words">{groupTitle(group.name)}</h2>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl bg-warm-50 px-3 py-2.5"><dt className="text-xs font-semibold text-ink-soft">Nhánh</dt><dd className="font-extrabold text-ink">{familyCount}</dd></div>
            <div className="rounded-2xl bg-warm-50 px-3 py-2.5"><dt className="text-xs font-semibold text-ink-soft">Thành viên</dt><dd className="font-extrabold text-ink">{memberCount}</dd></div>
            <div className="rounded-2xl bg-warm-50 px-3 py-2.5 col-span-2"><dt className="text-xs font-semibold text-ink-soft">Vai trò của bạn</dt><dd className="font-extrabold text-ink">{groupRole ? GROUP_ROLE_LABELS[groupRole] ?? groupRole : 'Thành viên'}</dd></div>
            {planLabel && <div className="rounded-2xl bg-warm-50 px-3 py-2.5 col-span-2"><dt className="text-xs font-semibold text-ink-soft">Gói dịch vụ</dt><dd className="font-extrabold text-ink">{planLabel}</dd></div>}
          </dl>
          <Link to="/family-group/elders-today" className="inline-flex items-center gap-1.5 text-[13px] font-extrabold text-primary-dark hover:underline"><Icon name="heart-pulse" size={16} /> Ông bà cả họ hôm nay thế nào</Link>
        </section>

        {group.invite_code && isGroupAdmin && (
          <section className={card} aria-labelledby="g-code">
            <h2 id="g-code" className="font-display text-lg font-extrabold text-ink mb-4 flex items-center gap-2"><Icon name="qr-code" size={20} className="text-primary-dark" /> Mã tham gia dòng họ</h2>
            <InviteCode code={group.invite_code} qrLabel={`Mã QR tham gia ${groupTitle(group.name)}`} shareTitle="Tham gia dòng họ" stacked>
              <p className="text-sm text-ink-soft">Nhà khác quét mã hoặc nhập mã để nối vào {groupTitle(group.name)}. Mã dùng được tới khi tạo mã mới.</p>
            </InviteCode>
          </section>
        )}
      </div>
    </div>
  )
}
