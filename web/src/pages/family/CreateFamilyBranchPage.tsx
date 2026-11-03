import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { familyGroupService } from '../../services/familyGroupService'
import { familyService } from '../../services/familyService'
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
  const { currentFamily, setCurrentFamily } = useFamilyStore()
  const [gid, setGid] = useState(currentFamily?.family_group_id)

  const [checking, setChecking] = useState(true)
  const [allowed, setAllowed] = useState(false)
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Bug thật (cùng lớp lỗi đã vá ở FamilyGroupPage.tsx/GroupEldersTodayPage.tsx): cache
  // `currentFamily` (persist, zustand) từ TRƯỚC khi ADR-0011 deploy thiếu field `family_group_id` —
  // trang này trước đây không tự làm mới, nên Trưởng họ thật vẫn bị báo nhầm "Bạn không có quyền
  // tạo nhánh mới" chỉ vì cache cũ thiếu field, không phải vì thật sự thiếu quyền.
  useEffect(() => {
    if (gid || !currentFamily) { return }
    familyService.getDetail(currentFamily.id)
      .then(r => {
        setCurrentFamily({ ...currentFamily, ...r.data.data.family })
        setGid(r.data.data.family.family_group_id)
      })
      .catch(() => setChecking(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
      navigate('/family-group')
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
          icon={<Icon name="lock" size={36} className="text-muted" />}
          title="Bạn không có quyền tạo nhánh mới"
          message="Chỉ trưởng họ (group_admin) mới thêm được gia đình nhỏ vào dòng họ."
          action={<Button onClick={() => navigate('/family-group')} variant="outline">Quay lại</Button>}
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
        backTo="/family-group"
      />

      <Card padding="lg" className="bg-surface animate-scale-in" style={{ animationDelay: '60ms', opacity: 0 }}>
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <Input
            label="Tên gia đình nhỏ *"
            placeholder="Gia đình chú Hùng"
            value={name}
            onChange={e => setName(e.target.value)}
            autoFocus
          />
          {error && <p className="text-sm font-semibold text-danger">{error}</p>}
          <div className="flex gap-4 pt-4 animate-slide-up" style={{ animationDelay: '120ms', opacity: 0 }}>
            <Button type="button" variant="outline" onClick={() => navigate(-1)} className="flex-1 hover:-translate-y-0.5 transition-all duration-200">Hủy bỏ</Button>
            <Button type="submit" loading={loading} className="flex-1 hover:-translate-y-0.5 transition-all duration-200">Tạo gia đình nhỏ</Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
