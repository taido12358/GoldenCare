import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { familyGroupService } from '../../services/familyGroupService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { Card } from '../../components/Card'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { PageHeader } from '../../components/PageHeader'
import { PageLoader } from '../../components/Spinner'
import { EmptyState } from '../../components/EmptyState'
import { Icon } from '../../components/Icon'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'

// Chỉ group_admin (trưởng họ) tạo được nhánh mới — server đã chặn (403), nhưng tự kiểm tra trước để
// không cho vào form vô ích (route này không có guard riêng ở App.tsx, giống các trang settings khác
// dựa vào việc ẩn link điều hướng + server tự chặn hành động thật).
export default function CreateFamilyBranchPage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const gid = currentFamily?.family_group_id

  const [checking, setChecking] = useState(true)
  const [allowed, setAllowed] = useState(false)
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!gid) { setChecking(false); return }
    familyGroupService.getDetail(gid)
      .then(r => setAllowed(r.data.data.group_role === 'group_admin'))
      .catch(() => setAllowed(false))
      .finally(() => setChecking(false))
  }, [gid])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!gid || !name.trim()) return
    setLoading(true)
    setError('')
    try {
      await familyGroupService.createFamily(gid, name.trim())
      navigate('/settings/family-group')
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Không thể tạo gia đình nhỏ. Vui lòng thử lại.'))
    } finally {
      setLoading(false)
    }
  }

  if (checking) return <PageLoader />

  if (!gid || !allowed) {
    return (
      <div className="page-container max-w-xl animate-fade-in">
        <EmptyState
          icon="🔒"
          title="Bạn không có quyền tạo nhánh mới"
          message="Chỉ trưởng họ (group_admin) mới thêm được gia đình nhỏ vào dòng họ."
          action={<Button onClick={() => navigate('/settings/family-group')} variant="outline">Quay lại</Button>}
        />
      </div>
    )
  }

  return (
    <div className="page-container max-w-xl animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name="user-plus" size={22} />}
        title="Thêm gia đình nhỏ"
        subtitle="Tạo 1 nhánh mới trong dòng họ"
        backTo="/settings/family-group"
      />

      <Card padding="lg" className="bg-surface">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <Input
            label="Tên gia đình nhỏ *"
            placeholder="Gia đình chú Hùng"
            value={name}
            onChange={e => setName(e.target.value)}
            autoFocus
          />
          {error && <p className="text-sm font-semibold text-danger">{error}</p>}
          <div className="flex gap-4 pt-4">
            <Button type="button" variant="outline" onClick={() => navigate(-1)} className="flex-1">Hủy bỏ</Button>
            <Button type="submit" loading={loading} className="flex-1">Tạo gia đình nhỏ</Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
