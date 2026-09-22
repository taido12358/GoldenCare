import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { familyGroupService, FamilyGroup, FamilyBranch } from '../../services/familyGroupService'
import { familyService } from '../../services/familyService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { Card } from '../../components/Card'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { Badge } from '../../components/Badge'
import { PageHeader } from '../../components/PageHeader'
import { PageLoader } from '../../components/Spinner'
import { EmptyState } from '../../components/EmptyState'
import { Icon } from '../../components/Icon'
import { PLANS } from '../../config/constants'

const GROUP_ROLE_LABELS: Record<string, { label: string; color: 'blue' | 'green' | 'yellow' }> = {
  group_admin: { label: 'Trưởng họ', color: 'blue' },
  group_elder: { label: 'Ông bà (dòng họ)', color: 'yellow' },
  group_member: { label: 'Thành viên dòng họ', color: 'green' },
}

const PAGE_SIZE = 20

export default function FamilyGroupPage() {
  const navigate = useNavigate()
  const { currentFamily, setCurrentFamily } = useFamilyStore()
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
    if (!gid) return
    familyGroupService.getFamilies(gid, page, PAGE_SIZE, search || undefined).then(r => {
      setBranches(r.data.data.families)
      setTotal(r.data.data.pagination.total)
    }).catch(() => {})
  }, [gid, page, search])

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
  // (hideGroupBillingIfElder, rule bất biến #2) — không còn chắc chắn tồn tại như trước. Bug thật
  // phát hiện khi test tay: elder vào thẳng URL này (không qua nav, nav đã ẩn từ SettingsPage) làm
  // `undefined.toUpperCase()` crash cả trang thay vì chỉ ẩn phần gói. isElder đã tự ẩn phần hiển thị
  // planLabel bên dưới, nhưng phép tính này chạy vô điều kiện ở mọi lần render — phải tự chịu được
  // subscription_plan vắng mặt dù không render ra.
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
        backTo="/settings"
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
          {isGroupAdmin && (
            <div className="flex flex-col sm:flex-row gap-2.5 flex-shrink-0">
              <Button onClick={() => navigate('/settings/family-group/create-branch')} variant="outline" className="!bg-white !text-primary !border-white hover:!bg-white/90">
                <Icon name="user-plus" size={16} /> Thêm nhánh mới
              </Button>
              <Button onClick={() => navigate('/settings/family-group/stats')} variant="outline" className="!bg-white/10 !text-white !border-white/40 hover:!bg-white/20">
                <Icon name="chart-bar" size={16} /> Xem thống kê
              </Button>
            </div>
          )}
        </div>
      </Card>

      {/* Chỉ Con cháu — Ông bà không cần xem tổng hợp sức khỏe của người khác (rule bất biến #2 tinh thần: giữ màn Ông bà tối giản). */}
      {!isElder && (
        <Button onClick={() => navigate('/settings/family-group/elders-today')} variant="outline" className="w-full sm:w-auto">
          <Icon name="heart-pulse" size={16} /> Ông bà cả họ hôm nay thế nào
        </Button>
      )}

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
                <p className="text-xs font-medium text-muted mt-0.5">
                  👴 {f.elder_count} ông bà · 📷 {f.memory_count} kỷ niệm · 📅 {f.event_count} sự kiện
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
    </div>
  )
}
