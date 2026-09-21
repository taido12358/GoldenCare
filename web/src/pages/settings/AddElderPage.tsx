import { FormEvent, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { Icon } from '../../components/Icon'
import { Input } from '../../components/Input'
import { PageHeader } from '../../components/PageHeader'
import { PairingShare } from '../../components/PairingShare'
import { EmptyState } from '../../components/EmptyState'
import { familyService, type PairingLink } from '../../services/familyService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'

/** "Thêm ông bà": con cháu tạo hộ tài khoản (tên + SĐT liên hệ), nhận link/QR để ông bà mở 1 lần trên máy của họ. */
export default function AddElderPage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ name: string; pairing: PairingLink } | null>(null)

  if (!currentFamily || currentFamily.my_role !== 'admin') {
    return (
      <div className="page-container animate-fade-in">
        <EmptyState
          icon="🔒"
          title="Chỉ quản trị viên gia đình mới thêm được ông bà"
          message="Hãy nhờ người quản trị của gia đình thực hiện."
          action={<Button variant="outline" onClick={() => navigate('/settings/members')}>Quay lại</Button>}
        />
      </div>
    )
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (loading || !name.trim()) return
    setLoading(true)
    setError('')
    try {
      const res = await familyService.createElder(currentFamily.id, {
        name: name.trim(),
        ...(phone.trim() ? { contact_phone: phone.trim() } : {}),
      })
      setResult({ name: res.data.data.elder.name, pairing: res.data.data.pairing })
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Không thể tạo tài khoản, vui lòng thử lại.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page-container animate-fade-in space-y-6 max-w-2xl">
      <PageHeader
        icon={<Icon name="user-plus" size={22} />}
        title="Thêm ông bà"
        subtitle="Tạo sẵn tài khoản — ông bà chỉ cần quét mã, không cần email hay mật khẩu"
        backTo="/settings/members"
      />

      {result ? (
        <Card padding="lg" className="space-y-5">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-full bg-success-light text-success flex items-center justify-center"><Icon name="check" size={20} weight="bold" /></span>
            <div>
              <p className="font-bold text-ink">Đã tạo tài khoản cho {result.name}</p>
              <p className="text-sm text-ink-soft font-medium">Đưa mã bên dưới cho ông bà để đăng nhập trên điện thoại của họ.</p>
            </div>
          </div>
          <PairingShare url={result.pairing.url} expiresAt={result.pairing.expires_at} elderName={result.name} />
          <Button onClick={() => navigate('/settings/members')} variant="dark" size="lg" className="w-full">Xong</Button>
        </Card>
      ) : (
        <Card padding="lg">
          <form onSubmit={submit} className="space-y-5" noValidate>
            <Input
              label="Tên ông bà"
              placeholder="Ví dụ: Bà Lan"
              value={name}
              onChange={e => setName(e.target.value)}
              maxLength={100}
              required
              autoFocus
            />
            <Input
              label="Số điện thoại ông bà (không bắt buộc)"
              hint="Để con cháu gọi nhanh khi cần. Không dùng để đăng nhập."
              placeholder="0901 234 567"
              inputMode="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
            />
            {error && <p role="alert" className="text-sm font-semibold text-danger bg-danger-light rounded-xl px-4 py-3">{error}</p>}
            <Button type="submit" size="lg" className="w-full" loading={loading} disabled={!name.trim()}>
              Tạo tài khoản và lấy mã QR
            </Button>
          </form>
        </Card>
      )}
    </div>
  )
}
