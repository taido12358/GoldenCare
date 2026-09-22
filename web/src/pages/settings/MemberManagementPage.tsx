import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { familyService, FamilyMember, type PairingLink } from '../../services/familyService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { Avatar } from '../../components/Avatar'
import { Badge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { PageLoader } from '../../components/Spinner'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'
import { EngagementInsightCard } from '../../components/EngagementInsightCard'
import { Icon } from '../../components/Icon'
import { ConfirmModal } from '../../components/ConfirmModal'
import { Modal } from '../../components/Modal'
import { PairingShare } from '../../components/PairingShare'
import { toast } from '../../store/useToastStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'

const ROLE_LABELS: Record<string, { label: string; color: 'blue' | 'green' | 'yellow' }> = {
  admin: { label: 'Quản trị', color: 'blue' },
  member: { label: 'Thành viên', color: 'green' },
  elder: { label: 'Ông bà', color: 'yellow' },
}

// ADR-0011: role tách 2 cấp (dòng họ vs gia đình nhỏ). GET /families/:id/members chỉ trả role cấp
// gia đình nhỏ cho MỖI thành viên (không có group_role theo từng người) — nên ở đây chỉ hiện badge
// role cấp dòng họ của CHÍNH người xem (currentFamily.group_role, có sẵn từ GET /families), không
// phải của từng thành viên khác. Muốn xem role dòng họ của người khác: trang "Dòng họ" riêng
// (FamilyGroupPage) — chưa có API liệt kê role-per-member ở cấp đó.
const GROUP_ROLE_LABELS: Record<string, { label: string; color: 'blue' | 'green' | 'yellow' }> = {
  group_admin: { label: 'Trưởng họ', color: 'blue' },
  group_elder: { label: 'Ông bà (dòng họ)', color: 'yellow' },
  group_member: { label: 'Thành viên dòng họ', color: 'green' },
}

export default function MemberManagementPage() {
  const navigate = useNavigate()
  const { currentFamily, setCurrentFamily, setMembers } = useFamilyStore()
  const { user } = useAuthStore()
  const [members, setLocalMembers] = useState<FamilyMember[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [regenerating, setRegenerating] = useState(false)
  const [copied, setCopied] = useState(false)
  const [pendingRemoveId, setPendingRemoveId] = useState<string | null>(null)
  const [removing, setRemoving] = useState(false)
  const [showRegenerateConfirm, setShowRegenerateConfirm] = useState(false)
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Cấp lại mã đăng nhập cho ông bà do con cháu tạo hộ (mất máy / mã hết hạn)
  const [reissue, setReissue] = useState<{ member: FamilyMember; pairing: PairingLink | null; revoke: boolean; loading: boolean } | null>(null)

  // Bug thật: setTimeout(() => setCopied(false), 1500) không hề dọn dẹp khi unmount — bấm "Sao
  // chép mã" rồi rời trang (quay lại Cài đặt) trong vòng 1.5s khiến setCopied gọi trên component
  // đã unmount, cùng lỗi rò rỉ timer vừa sửa ở PhotoViewerScreen.tsx (mobile).
  useEffect(() => () => {
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current)
  }, [])

  const fetchMembers = () => {
    if (!currentFamily) { setLoading(false); return }
    setError(false)
    familyService.getMembers(currentFamily.id).then(r => {
      setLocalMembers(r.data.data.members)
      setMembers(r.data.data.members)
    }).catch(() => setError(true)).finally(() => setLoading(false))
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

  if (error) {
    return (
      <div className="page-container animate-fade-in">
        <EmptyState
          icon="⚠️"
          title="Không tải được danh sách thành viên"
          message="Có lỗi xảy ra, vui lòng thử lại."
          action={<Button onClick={fetchMembers} variant="outline">Thử lại</Button>}
        />
      </div>
    )
  }

  const isAdmin = currentFamily?.my_role === 'admin'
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
        title="Thành viên gia đình"
        subtitle={`${currentFamily?.name ?? ''} · ${members.length} thành viên`}
        backTo="/settings"
      />

      {currentFamily?.group_role && (
        <div className="flex items-center gap-2 text-sm font-semibold text-ink-soft">
          <span>Vai trò của bạn trong dòng họ:</span>
          <Badge color={GROUP_ROLE_LABELS[currentFamily.group_role]?.color ?? 'gray'}>
            {GROUP_ROLE_LABELS[currentFamily.group_role]?.label ?? currentFamily.group_role}
          </Badge>
        </div>
      )}

      {isAdmin && (
        <Card padding="lg" className="bg-gradient-to-br from-primary-mid to-primary-dark text-white relative overflow-hidden">
          <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/10 rounded-full blur-3xl" />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-white/70 mb-1.5">Mã mời tham gia</p>
              <p className="text-3xl font-extrabold tracking-[0.2em]">{currentFamily?.invite_code ?? '------'}</p>
              <p className="text-xs font-medium text-white/70 mt-2">Gửi mã này cho người thân để họ tham gia gia đình</p>
            </div>
            <div className="flex gap-2 flex-shrink-0">
              <Button onClick={copyCode} variant="outline" className="!bg-white/15 !text-white !border-white/30 hover:!bg-white/25">
                <Icon name={copied ? 'check' : 'copy'} size={16} /> {copied ? 'Đã sao chép' : 'Sao chép mã'}
              </Button>
              <Button onClick={() => setShowRegenerateConfirm(true)} disabled={regenerating} loading={regenerating} variant="outline" className="!bg-white/15 !text-white !border-white/30 hover:!bg-white/25">
                Tạo mã mới
              </Button>
              <Button onClick={() => navigate('/settings/members/add-elder')} variant="outline" className="!bg-white !text-primary !border-white hover:!bg-white/90">
                <Icon name="user-plus" size={16} /> Thêm ông bà
              </Button>
            </div>
          </div>
        </Card>
      )}

      {isAdmin && currentFamily && <EngagementInsightCard familyId={currentFamily.id} />}

      <div className="grid gap-3.5 stagger-list">
        {members.map(m => (
          <div key={m.id} className="bg-surface rounded-3xl border border-border/70 p-4 shadow-card flex items-center gap-4 hover-lift">
            <Avatar name={m.name} src={m.avatar_url} size="md" ring className="ring-2 ring-primary/10" />
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <p className="font-extrabold text-ink truncate">{m.name}</p>
                {m.user_id === user?.id && <span className="text-xs font-bold text-muted">(bạn)</span>}
              </div>
              <Badge color={ROLE_LABELS[m.role]?.color ?? 'gray'}>{ROLE_LABELS[m.role]?.label ?? m.role}</Badge>
            </div>
            {isAdmin && m.user_id !== user?.id && (
              <div className="flex items-center gap-2 flex-shrink-0">
                {!!m.is_managed && (
                  <button onClick={() => setReissue({ member: m, pairing: null, revoke: false, loading: false })}
                    className="text-xs font-bold text-primary border border-primary/30 rounded-xl px-2.5 py-2 hover:bg-primary-light transition-colors">
                    Mã đăng nhập
                  </button>
                )}
                <select value={m.role} onChange={e => handleRoleChange(m.id, e.target.value)}
                  className="text-xs font-bold border border-border rounded-xl px-2.5 py-2 bg-surface text-ink-soft cursor-pointer transition-[border-color,box-shadow] focus:ring-4 focus:ring-primary/10 focus:border-primary">
                  <option value="admin">Quản trị</option>
                  <option value="member">Thành viên</option>
                  <option value="elder">Ông bà</option>
                </select>
                <button onClick={() => setPendingRemoveId(m.id)} aria-label={`Xoá ${m.name} khỏi nhóm`} className="w-8 h-8 rounded-xl bg-warm-50 hover:bg-danger-light text-muted hover:text-danger flex items-center justify-center transition-colors font-bold flex-shrink-0">✕</button>
              </div>
            )}
          </div>
        ))}
      </div>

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
    </div>
  )
}
