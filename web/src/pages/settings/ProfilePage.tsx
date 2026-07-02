import { useState } from 'react'
import { useAuthStore } from '../../store/useAuthStore'
import { authService } from '../../services/authService'
import { Button } from '../../components/Button'
import { Input, Select } from '../../components/Input'
import { Avatar } from '../../components/Avatar'
import { Card } from '../../components/Card'
import { PageHeader } from '../../components/PageHeader'
import { FONT_SIZES } from '../../config/constants'

export default function ProfilePage() {
  const { user, setUser } = useAuthStore()
  const [name, setName] = useState(user?.name ?? '')
  const [fontSize, setFontSize] = useState<'normal' | 'large' | 'x-large'>(user?.font_size ?? 'normal')
  const [loading, setLoading] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  const handleSave = async () => {
    if (!name.trim() || !user?.role) return
    setLoading(true)
    try {
      const res = await authService.updateProfile({ name: name.trim(), role: user.role, font_size: fontSize })
      setUser(res.data.data.user)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch { setError('Không thể lưu thông tin') }
    finally { setLoading(false) }
  }

  const fontSizeOptions = Object.entries(FONT_SIZES).map(([k, v]) => ({ value: k, label: v.label }))

  return (
    <div className="page-container max-w-xl animate-fade-in space-y-6">
      <PageHeader
        icon="👤"
        title="Hồ sơ cá nhân"
        subtitle="Cập nhật tên hiển thị và cỡ chữ phù hợp với bạn"
        backTo="/settings"
      />

      <Card padding="lg" className="bg-wood-soft space-y-5">
        <div className="flex flex-col items-center gap-3 pb-2">
          <Avatar src={user?.avatar_url} name={user?.name} size="xl" ring className="ring-4 ring-primary/10" />
          <p className="text-base font-extrabold text-ink">{user?.name}</p>
        </div>

        <Input label="Họ và tên" value={name} onChange={e => setName(e.target.value)} />

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-semibold text-ink-soft block mb-1.5 ml-0.5">Số điện thoại</label>
            <p className="text-sm font-bold text-ink-soft bg-warm-50 rounded-2xl px-4 py-3 border border-border/60">{user?.phone}</p>
          </div>
          <div>
            <label className="text-sm font-semibold text-ink-soft block mb-1.5 ml-0.5">Vai trò</label>
            <p className="text-sm font-bold text-ink-soft bg-warm-50 rounded-2xl px-4 py-3 border border-border/60">{user?.role === 'elder' ? '👵 Ông bà' : '🧑 Con cháu'}</p>
          </div>
        </div>

        <Select label="Cỡ chữ hiển thị" value={fontSize} onChange={e => setFontSize(e.target.value as 'normal' | 'large' | 'x-large')} options={fontSizeOptions} />

        {error && <p className="text-sm font-semibold text-danger">{error}</p>}
        {saved && (
          <p className="text-sm font-bold text-success bg-success-light rounded-2xl px-4 py-3 text-center animate-fade-in">
            ✓ Đã lưu thành công
          </p>
        )}

        <Button onClick={handleSave} loading={loading} size="lg" className="w-full">Lưu thay đổi</Button>
      </Card>
    </div>
  )
}
