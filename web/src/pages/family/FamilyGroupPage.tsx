import { useAppConfig } from '../../hooks/useAppConfig'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { familyGroupService, FamilyGroup, FamilyBranch } from '../../services/familyGroupService'
import { familyService } from '../../services/familyService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { Card } from '../../components/Card'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { PageHeader } from '../../components/PageHeader'
import { PageLoader } from '../../components/Spinner'
import { EmptyState } from '../../components/EmptyState'
import { Icon } from '../../components/Icon'
import { ConfirmModal } from '../../components/ConfirmModal'
import { Modal } from '../../components/Modal'
import { PairQr } from '../../components/PairQr'
import { toast } from '../../store/useToastStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { PLANS } from '../../config/constants'

const GROUP_ROLE_LABELS: Record<string, { label: string; color: 'blue' | 'green' | 'yellow' }> = {
  group_admin: { label: 'Trưởng họ', color: 'blue' },
  group_elder: { label: 'Người thân lớn tuổi (dòng họ)', color: 'yellow' },
  group_member: { label: 'Thành viên dòng họ', color: 'green' },
}

const PAGE_SIZE = 20

export default function FamilyGroupPage() {
  const appConfig = useAppConfig()
  const navigate = useNavigate()
  const { currentFamily, setCurrentFamily } = useFamilyStore()
  const { user } = useAuthStore()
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

  const [showQR, setShowQR] = useState(false)
  const [pendingLeave, setPendingLeave] = useState(false)
  const [leaving, setLeaving] = useState(false)

  const gid = currentFamily?.family_group_id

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

  const doLeave = async () => {
    if (!currentFamily || leaving) return
    setLeaving(true)
    try {
      await familyService.leaveFamily(currentFamily.id)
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
  // group.subscription_plan bị server cố tình bỏ khỏi response khi người xem là elder
  // (hideGroupBillingIfElder, rule bất biến #2) — không còn chắc chắn tồn tại.
  const planLabel = group.subscription_plan
    ? (Object.values(PLANS).find(p => p.id === group.subscription_plan)?.label ?? group.subscription_plan.toUpperCase())
    : null
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div className="page-container animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name="users" size={22} />}
        title="Dòng họ"
        subtitle={`${group.name} · ${familyCount} nhánh · ${memberCount} thành viên`}
        backTo="/home"
      />

      {/* Thông tin dòng họ + QR tham gia */}
      <Card padding="lg" className="bg-gradient-to-br from-primary-mid to-primary-dark text-white relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/10 rounded-full blur-3xl" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xl font-extrabold">{group.name}</p>
            {groupRole && (
              <p className="text-xs font-medium text-white/70 mt-1.5">Vai trò: {GROUP_ROLE_LABELS[groupRole]?.label ?? groupRole}</p>
            )}
            {!isElder && planLabel && (
              <p className="text-xs font-medium text-white/70 mt-0.5">Gói: {planLabel}</p>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 flex-shrink-0 flex-wrap">
            <Button onClick={() => setShowQR(true)} variant="outline" className="!bg-white !text-primary !border-white hover:!bg-white/90">
              <Icon name="qr-code" size={16} /> Mã QR tham gia
            </Button>
            {appConfig?.family_tree && (
              <Button onClick={() => navigate('/family-tree')} variant="outline" className="!bg-white/15 !text-white !border-white/30 hover:!bg-white/25">
                <Icon name="share" size={16} /> Cây gia đình
              </Button>
            )}
            {isGroupAdmin && (<>
              <Button onClick={() => navigate('/family-group/create-branch')} variant="outline" className="!bg-white/15 !text-white !border-white/30 hover:!bg-white/25">
                <Icon name="user-plus" size={16} /> Thêm nhánh mới
              </Button>
              <Button onClick={() => navigate('/family-group/stats')} variant="outline" className="!bg-white/10 !text-white !border-white/40 hover:!bg-white/20">
                <Icon name="chart-bar" size={16} /> Xem thống kê
              </Button>
            </>)}
          </div>
        </div>
      </Card>

      {/* Sức khỏe cả họ — chỉ cho con cháu */}
      {!isElder && (
        <Button onClick={() => navigate('/family-group/elders-today')} variant="outline" className="w-full sm:w-auto">
          <Icon name="heart-pulse" size={16} /> Người thân cả họ hôm nay thế nào
        </Button>
      )}

      {/* Nhánh gia đình nhỏ */}
      {familyCount > 1 && (
        <>
          <div>
            <p className="text-sm font-semibold text-ink-soft uppercase tracking-widest mb-3">Các nhánh gia đình</p>
            <Input
              placeholder="Tìm gia đình nhỏ theo tên..."
              value={search}
              onChange={e => { setPage(1); setSearch(e.target.value) }}
              leftIcon={<Icon name="search" size={18} />}
            />
          </div>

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

      {/* Hành động: tham gia gia đình khác / rời gia đình */}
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

      {/* QR tham gia dòng họ */}
      {showQR && group.invite_code && (
        <Modal open={showQR} onClose={() => setShowQR(false)} title="Mã QR tham gia dòng họ">
          <div className="flex flex-col items-center gap-5 py-2">
            <p className="text-sm text-ink-soft text-center">
              Cho thành viên quét mã QR này để tham gia dòng họ <span className="font-semibold text-ink">{group.name}</span> ngay lập tức.
            </p>
            <div className="p-4 bg-white rounded-3xl shadow-card">
              <PairQr
                value={`https://goldenmemories.vn/join-family?code=${group.invite_code}`}
                size={220}
                label={`Mã QR tham gia dòng họ ${group.name}`}
              />
            </div>
            <div className="flex items-center gap-3 bg-warm-50 rounded-2xl px-5 py-3">
              <span className="font-mono text-2xl font-bold tracking-[0.25em] uppercase text-ink">{group.invite_code}</span>
              <button
                onClick={() => { navigator.clipboard.writeText(group.invite_code ?? ''); toast.success('Đã sao chép mã mời') }}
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
