import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { familyService, FamilyMember } from '../../services/familyService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { Avatar } from '../../components/Avatar'
import { Badge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { Modal } from '../../components/Modal'
import { PageLoader } from '../../components/Spinner'

const ROLE_LABELS: Record<string, { label: string; color: 'blue' | 'green' | 'yellow' }> = {
  admin: { label: 'Quản trị', color: 'blue' },
  member: { label: 'Thành viên', color: 'green' },
  elder: { label: 'Ông bà', color: 'yellow' },
}

export default function MemberManagementPage() {
  const navigate = useNavigate()
  const { currentFamily, setMembers } = useFamilyStore()
  const { user } = useAuthStore()
  const [members, setLocalMembers] = useState<FamilyMember[]>([])
  const [loading, setLoading] = useState(true)
  const [showInvite, setShowInvite] = useState(false)

  useEffect(() => {
    if (!currentFamily) { setLoading(false); return }
    familyService.getMembers(currentFamily.id).then(r => {
      setLocalMembers(r.data.data.members)
      setMembers(r.data.data.members)
    }).catch(() => {}).finally(() => setLoading(false))
  }, [currentFamily, setMembers])

  const handleRemove = async (mid: string) => {
    if (!currentFamily || !confirm('Xoá thành viên này khỏi nhóm?')) return
    await familyService.removeMember(currentFamily.id, mid)
    setLocalMembers(prev => prev.filter(m => m.id !== mid))
  }

  const handleRoleChange = async (mid: string, role: string) => {
    if (!currentFamily) return
    await familyService.updateMemberRole(currentFamily.id, mid, role)
    setLocalMembers(prev => prev.map(m => m.id === mid ? { ...m, role: role as 'admin' | 'member' | 'elder' } : m))
  }

  if (loading) return <PageLoader />

  const isAdmin = currentFamily?.my_role === 'admin'

  return (
    <div className="page-container">
      <button onClick={() => navigate('/settings')} className="flex items-center gap-2 text-sm text-muted hover:text-ink mb-6">← Quay lại</button>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-ink">Thành viên gia đình</h1>
        {isAdmin && <Button size="sm" onClick={() => setShowInvite(true)}>Mã mời</Button>}
      </div>

      <div className="flex flex-col gap-3">
        {members.map(m => (
          <div key={m.id} className="bg-surface rounded-2xl border border-border p-4 shadow-card flex items-center gap-3">
            <Avatar name={m.name} src={m.avatar_url} size="md" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="font-medium text-ink truncate">{m.name}</p>
                {m.user_id === user?.id && <span className="text-xs text-muted">(bạn)</span>}
              </div>
              <Badge color={ROLE_LABELS[m.role]?.color ?? 'gray'}>{ROLE_LABELS[m.role]?.label ?? m.role}</Badge>
            </div>
            {isAdmin && m.user_id !== user?.id && (
              <div className="flex items-center gap-2 flex-shrink-0">
                <select value={m.role} onChange={e => handleRoleChange(m.id, e.target.value)}
                  className="text-xs border border-border rounded-lg px-2 py-1 bg-white text-ink focus:outline-none focus:ring-1 focus:ring-primary">
                  <option value="admin">Quản trị</option>
                  <option value="member">Thành viên</option>
                  <option value="elder">Ông bà</option>
                </select>
                <button onClick={() => handleRemove(m.id)} className="text-muted hover:text-danger text-sm">✕</button>
              </div>
            )}
          </div>
        ))}
      </div>

      <Modal open={showInvite} onClose={() => setShowInvite(false)} title="Mã mời tham gia">
        <div className="text-center space-y-4">
          <div className="text-5xl font-bold text-primary tracking-widest bg-primary-light rounded-xl py-4">
            {currentFamily?.invite_code ?? '------'}
          </div>
          <p className="text-sm text-muted">Chia sẻ mã này với thành viên muốn tham gia. Mã không giới hạn thời gian.</p>
          <Button onClick={() => navigator.clipboard.writeText(currentFamily?.invite_code ?? '')} variant="outline" className="w-full">
            📋 Sao chép mã
          </Button>
        </div>
      </Modal>
    </div>
  )
}
