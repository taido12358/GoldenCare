import { useAppConfig } from '../../hooks/useAppConfig'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { familyGroupService, FamilyGroup, FamilyBranch } from '../../services/familyGroupService'
import { familyService, FamilyMember, type PairingLink } from '../../services/familyService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { Avatar } from '../../components/Avatar'
import { Card } from '../../components/Card'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { Badge } from '../../components/Badge'
import { PageHeader } from '../../components/PageHeader'
import { PageLoader } from '../../components/Spinner'
import { EmptyState } from '../../components/EmptyState'
import { EngagementInsightCard } from '../../components/EngagementInsightCard'
import { Icon } from '../../components/Icon'
import { ConfirmModal } from '../../components/ConfirmModal'
import { Modal } from '../../components/Modal'
import { PairingShare } from '../../components/PairingShare'
import { PairQr } from '../../components/PairQr'
import { toast } from '../../store/useToastStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { PLANS } from '../../config/constants'

const GROUP_ROLE_LABELS: Record<string, { label: string; color: 'blue' | 'green' | 'yellow' }> = {
  group_admin: { label: 'Trưởng họ', color: 'blue' },
  group_elder: { label: 'Người thân lớn tuổi (dòng họ)', color: 'yellow' },
  group_member: { label: 'Thành viên dòng họ', color: 'green' },
}

const ROLE_LABELS: Record<string, { label: string; color: 'blue' | 'green' | 'yellow' }> = {
  admin: { label: 'Quản trị', color: 'blue' },
  member: { label: 'Thành viên', color: 'green' },
  elder: { label: 'Người thân lớn tuổi', color: 'yellow' },
}

const PAGE_SIZE = 20

// ADR-0014: gộp trang "Dòng họ" (tổng quan + danh sách nhánh) và "Thành viên" (thành viên nhánh
// đang xem) thành 1 trang — trước đây 2 trang riêng lồng trong Cài đặt, khó tìm. Thành viên hiển thị
// vẫn CHỈ của nhánh người dùng đang thuộc về — KHÔNG cho chọn xem thành viên nhánh khác (mở quyền đó
// cần thay đổi backend mới, ngoài phạm vi yêu cầu gốc, xem ADR-0014 mục Alternatives).
export default function FamilyGroupPage() {
  const appConfig = useAppConfig()
  const navigate = useNavigate()
  const { currentFamily, setCurrentFamily, setMembers } = useFamilyStore()
  const { user } = useAuthStore()
  // Ông bà (bất kỳ cấp nào) không bao giờ thấy thanh toán/dung lượng — rule bất biến #2. FamilyGroup
  // mang subscription_plan/storage_quota_bytes/subscription_owner_id từ API, phải tự ẩn ở đây (giống
  // hideStorageIfElder() bên server, không có helper dùng chung phía web nên lặp lại điều kiện).
  const isElder = user?.role === 'elder'

  const [group, setGroup] = useState<FamilyGroup | null>(null)
  const [groupRole, setGroupRole] = useState<string | null>(null)
  const [familyCount, setFamilyCount] = useState(0)
  const [memberCount, setMemberCount] = useState(0)
  const [branches, setBranches] = useState<FamilyBranch[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const [members, setLocalMembers] = useState<FamilyMember[]>([])
  const [membersLoading, setMembersLoading] = useState(true)
  const [membersError, setMembersError] = useState(false)
  const [regenerating, setRegenerating] = useState(false)
  const [copied, setCopied] = useState(false)
  const [pendingRemoveId, setPendingRemoveId] = useState<string | null>(null)
  const [removing, setRemoving] = useState(false)
  const [showRegenerateConfirm, setShowRegenerateConfirm] = useState(false)
  const [pendingLeave, setPendingLeave] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [reissue, setReissue] = useState<{ member: FamilyMember; pairing: PairingLink | null; revoke: boolean; loading: boolean } | null>(null)
  const [showQR, setShowQR] = useState(false)
  const [onboardingDismissed, setOnboardingDismissed] = useState(() => {
    try { return localStorage.getItem('gm-family-onboarding') === 'done' } catch { return false }
  })

  useEffect(() => () => {
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current)
  }, [])

  const gid = currentFamily?.family_group_id
  // Cache localStorage (persist, zustand) có thể còn từ TRƯỚC khi ADR-0011 deploy — object cũ không
  // có family_group_id/group_role (field mới). App không có cơ chế tự làm mới currentFamily nào khác
  // sau khi đăng nhập (chỉ set 1 lần lúc tạo/tham gia gia đình) — phát hiện lúc verify thật với tài
  // khoản production thật: "Không tải được thông tin dòng họ" dù dữ liệu/API hoàn toàn đúng, chỉ vì
  // cache cũ thiếu field. Tự chữa: gọi lại GET /families/:id lấy field mới, giữ nguyên my_role cũ
  // (route đó không trả my_role — chỉ có ở GET /families danh sách).

  const fetchGroup = (groupId: string) => {
    setError(false)
    familyGroupService.getDetail(groupId).then(r => {
      setGroup(r.data.data.family_group)
      setGroupRole(r.data.data.group_role)
      setFamilyCount(r.data.data.family_count)
      setMemberCount(r.data.data.member_count)
    }).catch(() => setError(true)).finally(() => setLoading(false))
  }

  const init = () => {
    if (!currentFamily) { setLoading(false); return }
    if (currentFamily.family_group_id) { fetchGroup(currentFamily.family_group_id); return }
    setLoading(true)
    familyService.getDetail(currentFamily.id)
      .then(r => {
        setCurrentFamily({ ...currentFamily, ...r.data.data.family })
        if (r.data.data.family.family_group_id) fetchGroup(r.data.data.family.family_group_id)
        else { setError(true); setLoading(false) }
      })
      .catch(() => { setError(true); setLoading(false) })
  }

  useEffect(init, [gid])

  useEffect(() => {
    if (!gid || familyCount <= 1) return
    familyGroupService.getFamilies(gid, page, PAGE_SIZE, search || undefined).then(r => {
      setBranches(r.data.data.families)
      setTotal(r.data.data.pagination.total)
    }).catch(() => {})
  }, [gid, familyCount, page, search])

  const fetchMembers = () => {
    if (!currentFamily) { setMembersLoading(false); return }
    setMembersError(false)
    familyService.getMembers(currentFamily.id).then(r => {
      setLocalMembers(r.data.data.members)
      setMembers(r.data.data.members)
    }).catch(() => setMembersError(true)).finally(() => setMembersLoading(false))
  }

  useEffect(fetchMembers, [currentFamily, setMembers])

  const doRemove = async () => {
    if (!currentFamily || !pendingRemoveId) return
    setRemoving(true)
    try {
      await familyService.removeMember(currentFamily.id, pendingRemoveId)
      setLocalMembers(prev => prev.filter(m => m.id !== pendingRemoveId))
      setPendingRemoveId(null)
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Không thể xoá thành viên, vui lòng thử lại.'))
    } finally {
      setRemoving(false)
    }
  }

  const handleRoleChange = async (mid: string, role: string) => {
    if (!currentFamily) return
    try {
      await familyService.updateMemberRole(currentFamily.id, mid, role)
      setLocalMembers(prev => prev.map(m => m.id === mid ? { ...m, role: role as 'admin' | 'member' | 'elder' } : m))
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Không thể cập nhật vai trò, vui lòng thử lại.'))
    }
  }

  const doLeave = async () => {
    if (!currentFamily || leaving) return
    setLeaving(true)
    try {
      await familyService.leaveFamily(currentFamily.id)
      // Tải lại danh sách gia đình, chọn gia đình khác nếu có
      const res = await familyService.getMyFamilies()
      const remaining = res.data.data.families
      if (remaining.length > 0) {
        setCurrentFamily(remaining[0])
        navigate('/family-group')
      } else {
        setCurrentFamily(null)
        navigate('/create-family')
      }
      toast.success('Đã rời gia đình thành công')
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Không thể rời gia đình, vui lòng thử lại.'))
    } finally {
      setLeaving(false)
      setPendingLeave(false)
    }
  }

  const doReissue = async () => {
    if (!currentFamily || !reissue || reissue.loading) return
    setReissue({ ...reissue, loading: true })
    try {
      const res = await familyService.reissueElderPairing(currentFamily.id, reissue.member.user_id, reissue.revoke)
      setReissue({ ...reissue, pairing: res.data.data.pairing, loading: false })
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Không thể tạo mã đăng nhập mới, vui lòng thử lại.'))
      setReissue({ ...reissue, loading: false })
    }
  }

  const doRegenerateCode = async () => {
    if (!currentFamily || regenerating) return
    setRegenerating(true)
    try {
      const res = await familyService.regenerateInviteCode(currentFamily.id)
      setCurrentFamily({ ...currentFamily, invite_code: res.data.data.invite_code })
      setShowRegenerateConfirm(false)
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Không thể tạo mã mời mới, vui lòng thử lại.'))
    } finally {
      setRegenerating(false)
    }
  }

  if (loading) return <PageLoader />

  if (!gid || error || !group) {
    return (
      <div className="page-container animate-fade-in">
        <EmptyState
          icon="🌳"
          title="Không tải được thông tin dòng họ"
          message="Có lỗi xảy ra, vui lòng thử lại."
          action={<Button onClick={init} variant="outline">Thử lại</Button>}
        />
      </div>
    )
  }

  const isGroupAdmin = groupRole === 'group_admin'
  const isAdmin = currentFamily?.my_role === 'admin'
  const hasElder = members.some(m => m.role === 'elder')
  const hasOtherMember = members.some(m => m.user_id !== user?.id)
  const onboardingComplete = hasElder && hasOtherMember
  const showOnboarding = isAdmin && !membersLoading && !onboardingDismissed && !onboardingComplete

  const dismissOnboarding = () => {
    try { localStorage.setItem('gm-family-onboarding', 'done') } catch { /* ignore */ }
    setOnboardingDismissed(true)
  }
  // group.subscription_plan bị server cố tình bỏ khỏi response khi người xem là elder
  // (hideGroupBillingIfElder, rule bất biến #2) — không còn chắc chắn tồn tại như trước. Bug thật
  // phát hiện khi test tay: elder vào thẳng URL này (không qua nav, nav đã ẩn từ SettingsPage) làm
  // `undefined.toUpperCase()` crash cả trang thay vì chỉ ẩn phần gói. isElder đã tự ẩn phần hiển thị
  // planLabel bên dưới, nhưng phép tính này chạy vô điều kiện ở mọi lần render — phải tự chịu được
  // subscription_plan vắng mặt dù không render ra.
  const planLabel = group.subscription_plan
    ? (Object.values(PLANS).find(p => p.id === group.subscription_plan)?.label ?? group.subscription_plan.toUpperCase())
    : null
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const familyPlan = (currentFamily?.subscription_plan ?? 'free') as keyof typeof PLANS
  const maxMembers = PLANS[familyPlan]?.maxMembers ?? PLANS.basic.maxMembers
  const atMemberLimit = members.length >= maxMembers
  const copyCode = () => {
    navigator.clipboard.writeText(currentFamily?.invite_code ?? '')
    setCopied(true)
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current)
    copiedTimerRef.current = setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="page-container animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name="users" size={22} />}
        title="Dòng họ"
        subtitle={`${group.name} · ${familyCount} nhánh · ${memberCount} thành viên`}
        backTo="/home"
      />

      <Card padding="lg" className="bg-gradient-to-br from-primary-mid to-primary-dark text-white relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/10 rounded-full blur-3xl" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white/70 mb-1.5">Mã mời dòng họ</p>
            <p className="text-3xl font-extrabold tracking-[0.2em]">{group.invite_code}</p>
            {groupRole && (
              <p className="text-xs font-medium text-white/70 mt-2">Vai trò của bạn: {GROUP_ROLE_LABELS[groupRole]?.label ?? groupRole}</p>
            )}
            {/* Gói/dung lượng chỉ hiện cho Con cháu — không bao giờ cho Ông bà (rule bất biến #2). */}
            {!isElder && planLabel && (
              <p className="text-xs font-medium text-white/70 mt-1">Gói: {planLabel}</p>
            )}
          </div>
          {(isGroupAdmin || appConfig?.family_tree) && (
            <div className="flex flex-col sm:flex-row gap-2.5 flex-shrink-0">
              {appConfig?.family_tree && (
                <Button onClick={() => navigate('/family-tree')} variant="outline" className="!bg-white !text-primary !border-white hover:!bg-white/90">
                  <Icon name="share" size={16} /> Cây gia đình
                </Button>
              )}
              {isGroupAdmin && (<>
              <Button onClick={() => navigate('/family-group/create-branch')} variant="outline" className="!bg-white !text-primary !border-white hover:!bg-white/90">
                <Icon name="user-plus" size={16} /> Thêm nhánh mới
              </Button>
              <Button onClick={() => navigate('/family-group/stats')} variant="outline" className="!bg-white/10 !text-white !border-white/40 hover:!bg-white/20">
                <Icon name="chart-bar" size={16} /> Xem thống kê
              </Button>
              </>)}
            </div>
          )}
        </div>
      </Card>

      {/* Onboarding checklist — chỉ hiện với admin, chưa onboard xong, chưa dismiss */}
      {showOnboarding && (
        <Card padding="lg" className="border-2 border-primary/25 bg-primary-light/40 relative overflow-hidden">
          <button
            onClick={dismissOnboarding}
            className="absolute top-3 right-3 w-6 h-6 rounded-full bg-white/60 hover:bg-white flex items-center justify-center text-ink-soft hover:text-ink transition-colors"
            title="Ẩn hướng dẫn"
          >
            <Icon name="x" size={12} />
          </button>
          <div className="space-y-4 pr-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-primary mb-1">Bắt đầu kết nối</p>
              <p className="font-extrabold text-ink text-lg">Gia đình đã được tạo! 🎉</p>
              <p className="text-sm text-ink-soft mt-1">
                Hoàn thành {hasElder ? '1 bước' : '2 bước'} nữa để bắt đầu kết nối.
              </p>
            </div>
            <div className="space-y-2.5">
              {[
                { label: 'Tạo gia đình', done: true },
                { label: 'Thêm người thân', done: hasElder },
                { label: 'Mời người thân tham gia', done: hasOtherMember },
              ].map(step => (
                <div key={step.label} className="flex items-center gap-2.5">
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 border-2 ${step.done ? 'bg-primary border-primary' : 'border-border bg-white'}`}>
                    {step.done && <Icon name="check" size={11} className="text-white" />}
                  </div>
                  <span className={`text-sm font-semibold ${step.done ? 'text-ink-soft line-through' : 'text-ink'}`}>
                    {step.label}
                  </span>
                </div>
              ))}
            </div>
            {!hasElder ? (
              <Button onClick={() => navigate('/family-group/add-elder')} size="lg" className="w-full">
                <Icon name="user-plus" size={16} /> Thêm người thân ngay
              </Button>
            ) : (
              <Button onClick={() => setShowQR(true)} size="lg" className="w-full">
                <Icon name="qr-code" size={16} /> Mời người thân tham gia
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* Chỉ Con cháu — Ông bà không cần xem tổng hợp sức khỏe của người khác (rule bất biến #2 tinh thần: giữ màn Ông bà tối giản). */}
      {!isElder && (
        <Button onClick={() => navigate('/family-group/elders-today')} variant="outline" className="w-full sm:w-auto">
          <Icon name="heart-pulse" size={16} /> Người thân cả họ hôm nay thế nào
        </Button>
      )}

      {/* Danh sách nhánh chỉ hiện khi dòng họ có >1 nhánh — chỉ 1 nhánh thì chính là nhánh đang xem
          thành viên bên dưới, liệt kê lại là dư thừa (ADR-0014, progressive disclosure). */}
      {familyCount > 1 && (
        <>
          <Input
            placeholder="Tìm gia đình nhỏ theo tên..."
            value={search}
            onChange={e => { setPage(1); setSearch(e.target.value) }}
            leftIcon={<Icon name="search" size={18} />}
          />

          {branches.length === 0 ? (
            <EmptyState icon="🌱" title="Chưa có gia đình nhỏ nào khớp tìm kiếm" />
          ) : (
            <div className="grid gap-3.5 stagger-list">
              {branches.map(f => (
                <Card key={f.id} padding="md" className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-extrabold text-ink truncate">{f.name}</p>
                    <p className="text-xs font-medium text-muted mt-1">{f.member_count} thành viên</p>
                    <p className="text-xs font-medium text-muted mt-0.5 inline-flex items-center flex-wrap gap-x-1">
                      <Icon name="user" size={12} /> {f.elder_count} người thân · <Icon name="camera" size={12} /> {f.memory_count} kỷ niệm · <Icon name="calendar" size={12} /> {f.event_count} sự kiện
                    </p>
                  </div>
                  <Badge color="gray">{f.invite_code}</Badge>
                </Card>
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Trước</Button>
              <span className="text-sm font-semibold text-muted">Trang {page}/{totalPages}</span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Sau</Button>
            </div>
          )}
        </>
      )}

      <div className="pt-2">
        <h2 className="text-lg font-extrabold text-ink mb-4">Thành viên {currentFamily?.name ? `· ${currentFamily.name}` : ''}</h2>

        {membersLoading ? (
          <PageLoader />
        ) : membersError ? (
          <EmptyState
            icon="⚠️"
            title="Không tải được danh sách thành viên"
            message="Có lỗi xảy ra, vui lòng thử lại."
            action={<Button onClick={fetchMembers} variant="outline">Thử lại</Button>}
          />
        ) : (
          <div className="space-y-6">
            {isAdmin && (
              <Card padding="lg" className="bg-gradient-to-br from-primary-mid to-primary-dark text-white relative overflow-hidden">
                <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/10 rounded-full blur-3xl" />
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-white/70 mb-1.5">Mã mời tham gia nhánh</p>
                    <p className="font-mono text-3xl font-bold tracking-[0.25em] uppercase">{currentFamily?.invite_code ?? '------'}</p>
                    <p className="text-xs font-medium text-white/70 mt-2">
                      Thành viên: {members.length}/{maxMembers} · {atMemberLimit ? 'Đã đủ thành viên' : 'Gửi mã này cho người thân'}
                    </p>
                  </div>
                  <div className="flex gap-2 flex-shrink-0 flex-wrap">
                    {/* Thêm ông bà là CTA chính — nổi bật nhất để guide người dùng mới */}
                    <Button onClick={() => navigate('/family-group/add-elder')} disabled={atMemberLimit} variant="outline" className="!bg-white !text-primary !border-white hover:!bg-white/90">
                      <Icon name="user-plus" size={16} /> Thêm người thân
                    </Button>
                    {atMemberLimit ? (
                      <button
                        onClick={() => navigate('/subscription')}
                        className="text-xs font-bold bg-white/20 text-white border border-white/40 rounded-xl px-4 py-2"
                      >
                        Nâng cấp để mời thêm
                      </button>
                    ) : (
                      <>
                        <Button onClick={() => setShowQR(true)} variant="outline" className="!bg-white/15 !text-white !border-white/30 hover:!bg-white/25">
                          <Icon name="qr-code" size={16} /> Mã QR
                        </Button>
                        <Button onClick={copyCode} variant="outline" className="!bg-white/15 !text-white !border-white/30 hover:!bg-white/25">
                          <Icon name={copied ? 'check' : 'copy'} size={16} /> {copied ? 'Đã sao chép' : 'Sao chép mã'}
                        </Button>
                        <Button onClick={() => setShowRegenerateConfirm(true)} disabled={regenerating} loading={regenerating} variant="outline" className="!bg-white/15 !text-white !border-white/30 hover:!bg-white/25">
                          Tạo mã mới
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </Card>
            )}

            {isAdmin && currentFamily && <EngagementInsightCard familyId={currentFamily.id} />}

            {/* Empty state khi chưa có ông bà — guide người dùng mới */}
            {isAdmin && !hasElder && (
              <div className="bg-warm-50 rounded-3xl p-6 text-center space-y-3">
                <p className="text-4xl">👴👵</p>
                <p className="font-extrabold text-ink">Chưa có người thân được kết nối</p>
                <p className="text-sm text-ink-soft max-w-xs mx-auto">
                  Thêm người thân để bắt đầu theo dõi sức khỏe, nhắc thuốc và lưu giữ những kỷ niệm cùng gia đình.
                </p>
                <Button onClick={() => navigate('/family-group/add-elder')} className="mx-auto">
                  <Icon name="user-plus" size={16} /> Thêm người thân ngay
                </Button>
              </div>
            )}

            <div className="grid gap-3.5 stagger-list">
              {members.map(m => (
                <div key={m.id} className="bg-surface rounded-3xl border border-border/70 p-4 shadow-card flex items-center gap-4 hover-lift">
                  <button
                    type="button"
                    onClick={() => navigate(`/family-group/members/${m.user_id}`)}
                    className="flex items-center gap-4 flex-1 min-w-0 text-left"
                  >
                    <Avatar name={m.name} src={m.avatar_url} size="md" ring className="ring-2 ring-primary/10" />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <p className="font-extrabold text-ink truncate">{m.name}</p>
                        {m.user_id === user?.id && <span className="text-xs font-bold text-muted">(bạn)</span>}
                      </div>
                      <Badge color={ROLE_LABELS[m.role]?.color ?? 'gray'}>{ROLE_LABELS[m.role]?.label ?? m.role}</Badge>
                    </div>
                  </button>
                  {isAdmin && m.user_id !== user?.id && (
                    <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                      {!!m.is_managed && (
                        <button onClick={() => setReissue({ member: m, pairing: null, revoke: false, loading: false })}
                          className="text-xs font-bold text-primary border border-primary/30 rounded-xl px-2.5 py-1 hover:bg-primary-light transition-colors">
                          Mã đăng nhập
                        </button>
                      )}
                      <div className="flex items-center gap-1.5">
                        <select value={m.role} onChange={e => handleRoleChange(m.id, e.target.value)}
                          className="text-xs font-bold border border-border rounded-xl px-2.5 py-2 bg-surface text-ink-soft cursor-pointer transition-[border-color,box-shadow] focus:ring-4 focus:ring-primary/10 focus:border-primary">
                          <option value="admin">Quản trị</option>
                          <option value="member">Thành viên</option>
                          <option value="elder">Người thân lớn tuổi</option>
                        </select>
                        <button onClick={() => setPendingRemoveId(m.id)} aria-label={`Xoá ${m.name} khỏi nhóm`} className="w-8 h-8 rounded-xl bg-warm-50 hover:bg-danger-light text-muted hover:text-danger flex items-center justify-center transition-colors flex-shrink-0"><Icon name="x" size={14} /></button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Hành động nhanh: tham gia gia đình khác / rời gia đình */}
      {!isElder && (
        <div className="mt-4 pt-4 border-t border-warm-100 flex flex-col sm:flex-row gap-2">
          <button
            onClick={() => navigate('/join-family')}
            className="flex-1 flex items-center justify-center gap-2 text-sm font-bold text-primary border border-primary/30 rounded-2xl px-4 py-2.5 hover:bg-primary-light transition-colors"
          >
            <Icon name="link" size={15} /> Tham gia gia đình khác
          </button>
          <button
            onClick={() => setPendingLeave(true)}
            className="flex-1 flex items-center justify-center gap-2 text-sm font-bold text-muted border border-border rounded-2xl px-4 py-2.5 hover:bg-danger-light hover:text-danger hover:border-danger/30 transition-colors"
          >
            <Icon name="logout" size={15} /> Rời gia đình này
          </button>
        </div>
      )}

      <Modal open={reissue !== null} onClose={() => setReissue(null)} title={reissue ? `Mã đăng nhập của ${reissue.member.name}` : ''} size="md">
        {reissue && (reissue.pairing ? (
          <PairingShare url={reissue.pairing.url} expiresAt={reissue.pairing.expires_at} elderName={reissue.member.name} />
        ) : (
          <div className="space-y-4">
            <p className="text-sm font-medium text-ink-soft">Tạo mã QR mới để {reissue.member.name} đăng nhập trên điện thoại mới hoặc khi mã cũ hết hạn. Mã cũ chưa dùng sẽ ngừng hoạt động.</p>
            <label className="flex items-start gap-2.5 text-sm font-semibold text-ink cursor-pointer">
              <input type="checkbox" checked={reissue.revoke} onChange={e => setReissue({ ...reissue, revoke: e.target.checked })} className="mt-0.5 w-4 h-4" />
              <span>Đăng xuất khỏi điện thoại đang dùng (nếu bị mất hoặc cho người khác mượn)</span>
            </label>
            <Button onClick={doReissue} loading={reissue.loading} size="lg" className="w-full">Tạo mã mới</Button>
          </div>
        ))}
      </Modal>
      <ConfirmModal
        open={pendingRemoveId !== null}
        title="Xoá thành viên"
        message="Xoá thành viên này khỏi nhóm? Bạn có thể mời lại bằng mã mời bất kỳ lúc nào."
        confirmLabel="Xoá thành viên"
        danger
        loading={removing}
        onConfirm={doRemove}
        onCancel={() => setPendingRemoveId(null)}
      />
      <ConfirmModal
        open={showRegenerateConfirm}
        title="Tạo mã mời mới"
        message="Mã mời cũ sẽ ngừng hoạt động ngay lập tức. Bạn cần gửi mã mới cho người thân chưa tham gia."
        confirmLabel="Tạo mã mới"
        loading={regenerating}
        onConfirm={doRegenerateCode}
        onCancel={() => setShowRegenerateConfirm(false)}
      />

      <ConfirmModal
        open={pendingLeave}
        title="Rời gia đình này"
        message={`Bạn sẽ rời "${currentFamily?.name ?? 'gia đình này'}". Dữ liệu gia đình không bị xoá, bạn có thể tham gia lại bằng mã mời bất kỳ lúc nào.`}
        confirmLabel="Rời gia đình"
        danger
        loading={leaving}
        onConfirm={doLeave}
        onCancel={() => setPendingLeave(false)}
      />

      {/* QR Modal */}
      {showQR && currentFamily?.invite_code && (
        <Modal open={showQR} onClose={() => setShowQR(false)} title="Mã QR tham gia gia đình">
          <div className="flex flex-col items-center gap-5 py-2">
            <p className="text-sm text-ink-soft text-center">
              Cho người thân quét mã QR này để tham gia <span className="font-semibold text-ink">{currentFamily.name}</span> ngay lập tức — không cần gõ mã.
            </p>
            <div className="p-4 bg-white rounded-3xl shadow-card">
              <PairQr
                value={`https://goldenmemories.vn/join-family?code=${currentFamily.invite_code}`}
                size={220}
                label={`Mã QR tham gia gia đình ${currentFamily.name}`}
              />
            </div>
            <div className="flex items-center gap-3 bg-warm-50 rounded-2xl px-5 py-3">
              <span className="font-mono text-2xl font-bold tracking-[0.25em] uppercase text-ink">{currentFamily.invite_code}</span>
              <button
                onClick={() => { navigator.clipboard.writeText(currentFamily.invite_code ?? ''); toast.success('Đã sao chép mã mời') }}
                className="p-1.5 rounded-lg hover:bg-white/70 transition-colors"
                title="Sao chép mã"
              >
                <Icon name="copy" size={16} className="text-ink-soft" />
              </button>
            </div>
            <p className="text-xs text-ink-faint text-center max-w-xs">
              Người quét sẽ được chuyển thẳng vào trang tham gia. Mã này không hết hạn cho đến khi bạn tạo mã mới.
            </p>
            <Button variant="outline" onClick={() => setShowQR(false)} className="w-full">Đóng</Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
